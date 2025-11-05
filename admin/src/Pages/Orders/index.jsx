import React, { useEffect, useMemo, useState, useRef } from 'react';
import { io as socketClient } from 'socket.io-client';
import Toasts from '../../Components/Toasts';
import ConfirmModal from '../../Components/ConfirmModal';
import { FiSearch, FiRefreshCw, FiTruck, FiCheck, FiXCircle, FiEye, FiFileText, FiRotateCw } from 'react-icons/fi';
import { useAuth } from '../../context/AuthContext';
import { useDarkMode } from '../../context/DarkModeContext';

const STORAGE_KEY = 'gw_orders';

const sampleOrders = [
  { id: 'SO-1001', customer: 'Alice Reyes', phone: '+63 912 345 6789', address: '123 Main St, Manila', total: 3200, date: '2025-10-08', status: 'Pending', paymentMethod: 'cod', items: [{ name: 'Whole Wheat Bread', qty: 2, price: 45 }], note: '' },
  { id: 'SO-1002', customer: 'Miguel Santos', phone: '+63 987 654 3210', address: '456 Rizal Ave, Quezon City', total: 1200, date: '2025-10-07', status: 'Shipped', paymentMethod: 'paypal', items: [{ name: 'Fresh Apples', qty: 3, price: 120 }], note: '' },
  { id: 'SO-0999', customer: 'Karen Dela Cruz', phone: '+63 945 678 1234', address: '789 BGC St, Taguig', total: 800, date: '2025-10-06', status: 'Delivered', paymentMethod: 'card', items: [{ name: 'Organic Oats', qty: 1, price: 80 }], note: '' },
  { id: 'SO-0998', customer: 'John Doe', phone: '+63 956 789 0123', address: '321 Cebu St, Cebu City', total: 450, date: '2025-10-05', status: 'Canceled', paymentMethod: 'cod', items: [{ name: 'Piatos Cheese 80g', qty: 5, price: 49 }], note: 'Customer requested cancellation' },
];

const STATUSES = ['Pending', 'Processing', 'Shipped', 'Delivered', 'Canceled'];

export default function Orders() {
  const { isLogin, token, logout } = useAuth();
  const { isDarkMode } = useDarkMode();

  // state & refs (must be declared before any early returns to satisfy React hooks rules)
  const [orders, setOrders] = useState(() => {
    try { const s = localStorage.getItem(STORAGE_KEY); return s ? JSON.parse(s) : sampleOrders; } catch { return sampleOrders; }
  });
  const [selectedIds, setSelectedIds] = useState(new Set());
  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('All');
  const [sortBy, setSortBy] = useState('date_desc');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [toasts, setToasts] = useState([]);
  const [selected, setSelected] = useState(null);
  const [showDetail, setShowDetail] = useState(false);
  const [page, setPage] = useState(0);
  const PAGE_SIZE = 6;
  const [logs, setLogs] = useState(() => {
    try { const s = localStorage.getItem('gw_order_audit'); return s ? JSON.parse(s) : []; } catch { return []; }
  });
  const [confirm, setConfirm] = useState({ open: false, title: '', message: '', payload: null });
  const [showLogs, setShowLogs] = useState(false);
  const sockRef = useRef(null);
  const [debugInfo, setDebugInfo] = useState(null);

  if (!isLogin) {
    return (
      <div className="p-6 bg-gray-50 dark:bg-slate-900 min-h-screen flex items-center justify-center">
        <div className="bg-white dark:bg-slate-800 rounded-xl shadow-sm p-6 border border-gray-200 dark:border-slate-700 text-center">
          <h1 className="text-2xl font-bold text-gray-900 dark:text-white mb-2">Access Denied</h1>
          <p className="text-gray-600 dark:text-slate-300">Please log in to access the admin orders panel.</p>
        </div>
      </div>
    );
  }

  // Helper to normalize payment method labels from various stored values
  const formatPaymentMethod = (raw) => {
    // normalize null/undefined to empty string, trim and lowercase for matching
    const pm = String(raw ?? '').trim().toLowerCase();
    if (!pm) return 'Other';
    // broad matching to handle variants stored in DB
    if (pm.includes('paypal') || pm.includes('pay')) return 'PayPal';
    if (pm.includes('cod') || pm.includes('cash') || pm.includes('cashon') || pm.includes('cash_on')) return 'COD';
    if (pm.includes('card') || pm.includes('credit') || pm.includes('debit') || pm.includes('visa') || pm.includes('master')) return 'Card';
    // common gateways
    if (pm.includes('stripe') || pm.includes('razor') || pm.includes('braintree')) return 'Card';
    // fallback: title-case the raw token
    return pm.charAt(0).toUpperCase() + pm.slice(1);
  };

  useEffect(() => { localStorage.setItem(STORAGE_KEY, JSON.stringify(orders)); }, [orders]);
  useEffect(() => { localStorage.setItem('gw_order_audit', JSON.stringify(logs)); }, [logs]);
  // Try to load real orders from backend admin API when available
  useEffect(() => {
    if (!isLogin) return;
    let mounted = true;
    const base = window?.__GW_API_BASE__ || import.meta.env.VITE_API_BASE || import.meta.env.VITE_API_URL || '';
    const fetchAdminOrders = async () => {
      try {
        const headers = {};
        if (token) headers.Authorization = `Bearer ${token}`;
        // Request server-side date filtering so Orders view matches Reports and is efficient for large datasets
        const params = new URLSearchParams();
        params.set('page', '1');
        params.set('limit', '1000'); // large page to include all orders for the selected range
        if (fromDate) params.set('startDate', fromDate);
        if (toDate) params.set('endDate', toDate);
        const url = `${base}/api/admin/orders?${params.toString()}`;
        const res = await fetch(url, { credentials: 'include', headers });
        if (!mounted) return;
        if (!res.ok) return;
        const d = await res.json();
        if (Array.isArray(d?.data) && d.data.length) {
          // map to local shape if needed
          const mapped = d.data.map(o => ({
            id: o._id.toString(),
            customer: o.shippingAddress?.name || '',
            phone: o.shippingAddress?.phone || '',
            address: o.shippingAddress?.full || '',
            total: o.totalAmount || 0,
            date: o.createdAt ? new Date(o.createdAt).toISOString() : '',
            status: (o.orderStatus || '').charAt(0).toUpperCase() + (o.orderStatus || '').slice(1),
            items: o.items || [],
            note: o.adminNotes || '',
            // use actual paymentMethod from database
            paymentMethod: o.paymentMethod || 'cod'
          }));
          setOrders(mapped);
          pushToast('Loaded orders from server', 'success');
        } else {
          // If no server data, keep sample orders for demo
          setOrders(sampleOrders);
        }
      } catch (err) {
        // On error, keep sample orders for demo
        setOrders(sampleOrders);
      }
    };
    fetchAdminOrders();

    // connect to socket for real-time updates (new orders and updates)
      try {
      const serverUrl = import.meta.env.VITE_API_BASE || import.meta.env.VITE_API_URL || 'http://localhost:8000';
      // include bearer token from auth context when available so server can authenticate socket connections
      let sockOpts = { transports: ['websocket'], withCredentials: true };
      try {
        if (token) sockOpts.auth = { token };
      } catch (e) {}
      // ensure any previous socket is disconnected before creating new one
      try { if (sockRef.current && typeof sockRef.current.disconnect === 'function') sockRef.current.disconnect(); } catch (e) {}
      sockRef.current = socketClient(serverUrl, sockOpts);
      sockRef.current.on('connect', () => { pushToast('Connected to realtime order feed', 'info'); });
      sockRef.current.on('order:created', (o) => {
        try {
          // map server order doc into local UI shape
            const mapped = {
              id: o._id.toString(),
              customer: o.shippingAddress?.name || '',
              phone: o.shippingAddress?.phone || '',
              address: o.shippingAddress?.full || '',
              total: o.totalAmount || 0,
              date: o.createdAt ? new Date(o.createdAt).toISOString() : '',
              status: (o.orderStatus || '').charAt(0).toUpperCase() + (o.orderStatus || '').slice(1),
              items: o.items || [],
              note: o.adminNotes || '',
              paymentMethod: o.paymentMethod || 'cod'
            };
          setOrders(prev => {
            // avoid duplicate
            if (prev.find(p => p.id === mapped.id)) return prev;
            return [mapped, ...prev];
          });
          addAudit({ type: 'realtime_new_order', id: mapped.id, at: new Date().toISOString() });
          pushToast(`New order ${mapped.id} received`, 'success');
        } catch (e) { console.warn('Failed mapping realtime order', e); }
      });
      sockRef.current.on('order:updated', (u) => {
        try {
          const mapped = {
            id: u._id.toString(),
            customer: u.shippingAddress?.name || '',
            phone: u.shippingAddress?.phone || '',
            address: u.shippingAddress?.full || '',
            total: u.totalAmount || 0,
            date: u.createdAt ? new Date(u.createdAt).toISOString() : '',
            status: (u.orderStatus || '').charAt(0).toUpperCase() + (u.orderStatus || '').slice(1),
            items: u.items || [],
            note: u.adminNotes || '',
            paymentMethod: u.paymentMethod || 'cod'
          };
          setOrders(prev => prev.map(p => p.id === mapped.id ? { ...p, ...mapped } : p));
          addAudit({ type: 'realtime_update_order', id: mapped.id, at: new Date().toISOString() });
          pushToast(`Order ${mapped.id} updated`, 'info');
        } catch (e) { console.warn('Failed to map realtime update', e); }
      });
    } catch (e) {
      // ignore socket errors
    }

    return () => { mounted = false; if (sockRef.current) try { sockRef.current.disconnect(); } catch (e) {} };
  }, [isLogin, fromDate, toDate]);

  const runDebugRequest = async () => {
    try {
      const base = window?.__GW_API_BASE__ || import.meta.env.VITE_API_BASE || import.meta.env.VITE_API_URL || '';
      const res = await fetch(`${base}/api/user/debug-request`, { credentials: 'include' });
      const d = await res.json();
      setDebugInfo(d);
      pushToast('Fetched server debug info', 'info');
    } catch (err) {
      setDebugInfo({ error: String(err) });
      pushToast('Debug request failed', 'error');
    }
  };

  const reconnectSocket = () => {
    try {
      if (sockRef.current && typeof sockRef.current.disconnect === 'function') sockRef.current.disconnect();
    } catch (e) {}
    // trigger the effect by re-running fetchAdminOrders? Simpler: directly re-init here
    try {
      const serverUrl = import.meta.env.VITE_API_BASE || import.meta.env.VITE_API_URL || 'http://localhost:8000';
      let sockOpts = { transports: ['websocket'], withCredentials: true };
      try { const t = localStorage.getItem('admin.token'); if (t) sockOpts.auth = { token: t }; } catch (e) {}
      sockRef.current = socketClient(serverUrl, sockOpts);
      sockRef.current.on('connect', () => { pushToast('Reconnected to realtime order feed', 'info'); });
      sockRef.current.on('order:created', (o) => { /* handled by existing listeners in effect */ pushToast('Realtime order event (reconnect)', 'info'); });
    } catch (e) {
      pushToast('Reconnect failed', 'error');
    }
  };
  const pushToast = (msg, type = 'info', timeout = 3500) => {
    const id = Date.now() + Math.floor(Math.random()*10000);
    setToasts(prev => [{ id, message: msg, type }, ...prev]);
    setTimeout(() => setToasts(prev => prev.filter(t => t.id !== id)), timeout);
  };

  const filtered = useMemo(() => {
    const q = (query||'').trim().toLowerCase();
    return orders.filter(o => {
      if (statusFilter !== 'All' && o.status !== statusFilter) return false;
      if (fromDate && new Date(o.date) < new Date(fromDate)) return false;
      if (toDate && new Date(o.date) > new Date(toDate)) return false;
      if (!q) return true;
      return o.id.toLowerCase().includes(q) || (o.customer||'').toLowerCase().includes(q) || String(o.total).includes(q);
    }).sort((a,b) => new Date(b.date) - new Date(a.date));
  }, [orders, query, statusFilter]);

  const sorted = useMemo(() => {
    const arr = [...filtered];
    if (sortBy === 'date_asc') arr.sort((a,b) => new Date(a.date) - new Date(b.date));
    if (sortBy === 'date_desc') arr.sort((a,b) => new Date(b.date) - new Date(a.date));
    if (sortBy === 'total_asc') arr.sort((a,b) => a.total - b.total);
    if (sortBy === 'total_desc') arr.sort((a,b) => b.total - a.total);
    return arr;
  }, [filtered, sortBy]);

  const pageCount = Math.max(1, Math.ceil(sorted.length / PAGE_SIZE));
  useEffect(() => { if (page >= pageCount) setPage(Math.max(0, pageCount - 1)); }, [pageCount]);
  const paged = useMemo(() => sorted.slice(page * PAGE_SIZE, (page + 1) * PAGE_SIZE), [sorted, page]);

  const updateStatus = (id, status) => {
    // optimistic UI update (capture previous state to allow rollback on failure)
    const prevState = [...orders];
    setOrders(prev => prev.map(o => o.id === id ? { ...o, status } : o));
    pushToast(`Order ${id} marked ${status}`, 'success');
    addAudit({ type: 'status_change', id, status, at: new Date().toISOString() });
    // Attempt to persist change to server (best-effort). Include admin bearer token when available.
    (async () => {
      try {
        const base = import.meta.env.VITE_API_BASE || import.meta.env.VITE_API_URL || '';
        const headers = { 'Content-Type': 'application/json' };
        try {
          const stored = localStorage.getItem('admin.token');
          if (stored) headers.Authorization = `Bearer ${stored}`;
        } catch (e) {}
        const res = await fetch(`${base}/api/admin/orders/${encodeURIComponent(id)}`, {
          method: 'PATCH', credentials: 'include', headers, body: JSON.stringify({ orderStatus: status.toLowerCase() })
        });
        if (!res.ok) {
          let msg = `Status update failed (${res.status})`;
          try { const text = await res.text(); msg = text || msg; } catch (e) {}
          console.warn('Failed to persist status change', res.status, msg);
          // if 403, session probably expired or token invalid -> force logout and notify
          if (res.status === 403) {
            pushToast('Session expired or insufficient permissions — please login again', 'error');
            try { logout(); } catch (e) {}
          }
          // rollback optimistic update
          setOrders(prevState);
          // show user-friendly error
          pushToast(`Failed to persist status change (${res.status})`, 'error');
        }
      } catch (err) {
        console.warn('Failed to call admin API', err);
        setOrders(prevState);
        pushToast('Failed to persist status change (network)', 'error');
      }
    })();
  };

  const openDetail = (order) => { setSelected(order); setShowDetail(true); };
  const closeDetail = () => { setSelected(null); setShowDetail(false); };

  const processOrder = (id) => {
    // example process: mark as Processing from Pending
    const ord = orders.find(o => o.id === id);
    if (!ord) return pushToast('Order not found', 'error');
    if (ord.status === 'Pending') updateStatus(id, 'Processing');
    else pushToast('Order not in Pending state', 'info');
  };

  const requestReturn = (id, reason = 'Customer requested refund') => {
    setOrders(prev => prev.map(o => o.id === id ? { ...o, status: 'Pending', note: `Return/Refund requested: ${reason}` } : o));
    pushToast(`Return/refund requested for ${id}`, 'success');
  };

  const exportOrders = () => {
    const json = JSON.stringify(orders, null, 2);
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a'); a.href = url; a.download = 'orders.json'; document.body.appendChild(a); a.click(); a.remove(); URL.revokeObjectURL(url);
    pushToast('Orders exported', 'success');
  };

  const exportSelected = () => {
    const sel = orders.filter(o => selectedIds.has(o.id));
    if (!sel.length) return pushToast('No orders selected', 'info');
    const json = JSON.stringify(sel, null, 2);
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a'); a.href = url; a.download = 'orders-selected.json'; document.body.appendChild(a); a.click(); a.remove(); URL.revokeObjectURL(url);
    pushToast(`Exported ${sel.length} orders`, 'success');
  };

  const addAudit = (entry) => {
    setLogs(prev => [{ id: Date.now() + Math.floor(Math.random()*1000), ...entry }, ...prev].slice(0,200));
  };

  const toggleSelect = (id) => {
    setSelectedIds(prev => {
      const s = new Set(prev);
      if (s.has(id)) s.delete(id); else s.add(id);
      return s;
    });
  };

  const selectAllOnPage = () => {
    setSelectedIds(prev => {
      const s = new Set(prev);
      paged.forEach(o => s.add(o.id));
      return s;
    });
  };

  const clearSelection = () => setSelectedIds(new Set());

  const bulkUpdateStatus = (ids, status) => {
    setOrders(prev => prev.map(o => ids.includes(o.id) ? { ...o, status } : o));
    pushToast(`Updated ${ids.length} orders`, 'success');
    addAudit({ type: 'bulk_status', ids, status, at: new Date().toISOString() });
    // remove from selection
    setSelectedIds(prev => { const s = new Set(prev); ids.forEach(id => s.delete(id)); return s; });
  };

  const handleConfirm = (payload) => {
    // payload shape: { action: 'cancel'|'ship'|'deliver'|'bulk', ids:[], id }
    if (!payload) return setConfirm({ open: false });
    const { action, ids, id } = payload;
    if (action === 'export') { exportSelected(); setConfirm({ open: false }); return; }
    if (action === 'bulk_cancel') { bulkUpdateStatus(ids, 'Canceled'); setConfirm({ open: false }); return; }
    if (action === 'bulk_ship') { bulkUpdateStatus(ids, 'Shipped'); setConfirm({ open: false }); return; }
    if (action === 'single_cancel') { updateStatus(id, 'Canceled'); setConfirm({ open: false }); return; }
  };

  const importOrders = (text) => {
    try {
      const arr = JSON.parse(text);
      if (!Array.isArray(arr)) throw new Error('Invalid');
      setOrders(arr);
      pushToast(`Imported ${arr.length} orders`, 'success');
    } catch (err) { pushToast('Import failed', 'error'); }
  };

  const handleFileImport = (e) => {
    const file = e.target.files?.[0]; if (!file) return; const reader = new FileReader();
    reader.onload = () => importOrders(reader.result);
    reader.readAsText(file);
    e.target.value = '';
  };

  return (
    <div className="p-6 bg-gray-50 dark:bg-slate-900 min-h-screen">
      {/* Header Section */}
      <div className="bg-white dark:bg-slate-800 rounded-xl shadow-sm p-6 mb-6 border border-gray-200 dark:border-slate-700">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div>
            <h1 className="text-3xl font-bold text-gray-900 dark:text-white mb-2">Order Management</h1>
            <p className="text-gray-600 dark:text-slate-300">Manage and track all customer orders efficiently</p>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <button onClick={exportOrders} className="inline-flex items-center gap-2 px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg transition-colors">
              <FiFileText className="w-4 h-4" /> Export All
            </button>
            <button onClick={runDebugRequest} className="inline-flex items-center gap-2 px-4 py-2 bg-yellow-500 hover:bg-yellow-600 text-white rounded-lg transition-colors">
              Debug Server
            </button>
            <button onClick={reconnectSocket} className="inline-flex items-center gap-2 px-4 py-2 bg-indigo-500 hover:bg-indigo-600 text-white rounded-lg transition-colors">
              Reconnect Socket
            </button>
            <label className="inline-flex items-center gap-2 px-4 py-2 bg-gray-100 hover:bg-gray-200 dark:bg-slate-700 dark:hover:bg-slate-600 text-gray-700 dark:text-slate-200 rounded-lg cursor-pointer transition-colors">
              <FiRotateCw className="w-4 h-4" /> Import
              <input type="file" accept="application/json" onChange={handleFileImport} className="hidden" />
            </label>
            <button onClick={() => setShowLogs(s => !s)} className="inline-flex items-center gap-2 px-4 py-2 bg-gray-100 hover:bg-gray-200 dark:bg-slate-700 dark:hover:bg-slate-600 text-gray-700 dark:text-slate-200 rounded-lg transition-colors">
              <FiFileText className="w-4 h-4" /> {showLogs ? 'Hide' : 'Show'} Audit
            </button>
          </div>
        </div>
      </div>

        {/* Server debug info (shows result of Debug Server) */}
        {debugInfo && (
          <div className="bg-white dark:bg-slate-800 rounded-xl shadow-sm p-4 mb-6 border border-gray-200 dark:border-slate-700">
            <h4 className="text-sm font-semibold text-gray-900 dark:text-white mb-2">Server debug info</h4>
            <pre className="text-xs text-gray-700 dark:text-slate-200 overflow-auto max-h-40">{JSON.stringify(debugInfo, null, 2)}</pre>
          </div>
        )}

      {/* Filters and Search */}
      <div className="bg-white dark:bg-slate-800 rounded-xl shadow-sm p-6 mb-6 border border-gray-200 dark:border-slate-700">
        <div className="flex flex-col lg:flex-row gap-4">
          {/* Search */}
          <div className="flex-1">
            <div className="relative">
              <FiSearch className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 w-5 h-5" />
              <input
                placeholder="Search by order number, customer name, or amount..."
                value={query}
                onChange={e => setQuery(e.target.value)}
                className="w-full pl-10 pr-4 py-3 border border-gray-300 dark:border-slate-600 rounded-lg bg-white dark:bg-slate-700 text-gray-900 dark:text-slate-100 placeholder-gray-500 dark:placeholder-slate-400 focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-colors"
              />
            </div>
          </div>

          {/* Filters */}
          <div className="flex flex-wrap items-center gap-3">
            <div className="flex items-center gap-2">
              <span className="text-sm font-medium text-gray-700 dark:text-slate-300">Status:</span>
              <select value={statusFilter} onChange={e => setStatusFilter(e.target.value)} className="px-3 py-2 border border-gray-300 dark:border-slate-600 rounded-lg bg-white dark:bg-slate-700 text-gray-900 dark:text-slate-100 focus:ring-2 focus:ring-blue-500 focus:border-transparent">
                <option>All</option>
                {STATUSES.map(s => <option key={s}>{s}</option>)}
              </select>
            </div>

            <div className="flex items-center gap-2">
              <span className="text-sm font-medium text-gray-700 dark:text-slate-300">Sort:</span>
              <select value={sortBy} onChange={e => setSortBy(e.target.value)} className="px-3 py-2 border border-gray-300 dark:border-slate-600 rounded-lg bg-white dark:bg-slate-700 text-gray-900 dark:text-slate-100 focus:ring-2 focus:ring-blue-500 focus:border-transparent">
                <option value="date_desc">Date ▼</option>
                <option value="date_asc">Date ▲</option>
                <option value="total_desc">Total ▼</option>
                <option value="total_asc">Total ▲</option>
              </select>
            </div>

            <div className="flex items-center gap-2">
              <span className="text-sm font-medium text-gray-700 dark:text-slate-300">From:</span>
              <input type="date" value={fromDate} onChange={e => setFromDate(e.target.value)} className="px-3 py-2 border border-gray-300 dark:border-slate-600 rounded-lg bg-white dark:bg-slate-700 text-gray-900 dark:text-slate-100 focus:ring-2 focus:ring-blue-500 focus:border-transparent" />
              <span className="text-sm font-medium text-gray-700 dark:text-slate-300">To:</span>
              <input type="date" value={toDate} onChange={e => setToDate(e.target.value)} className="px-3 py-2 border border-gray-300 dark:border-slate-600 rounded-lg bg-white dark:bg-slate-700 text-gray-900 dark:text-slate-100 focus:ring-2 focus:ring-blue-500 focus:border-transparent" />
            </div>
          </div>
        </div>
      </div>

      {/* Bulk Actions */}
      <div className="bg-white dark:bg-slate-800 rounded-xl shadow-sm p-4 mb-6 border border-gray-200 dark:border-slate-700">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <span className="text-sm font-medium text-gray-700 dark:text-slate-300">
              {selectedIds.size} of {filtered.length} orders selected
            </span>
            <div className="flex items-center gap-2">
              <button onClick={selectAllOnPage} className="text-sm text-blue-600 hover:text-blue-700 dark:text-blue-400 dark:hover:text-blue-300 font-medium">Select all on page</button>
              <button onClick={clearSelection} className="text-sm text-gray-600 hover:text-gray-700 dark:text-slate-400 dark:hover:text-slate-300 font-medium">Clear selection</button>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <button
              onClick={() => setConfirm({ open: true, title: 'Confirm bulk ship', message: `Mark ${selectedIds.size} selected orders as Shipped?`, payload: { action: 'bulk_ship', ids: Array.from(selectedIds) } })}
              disabled={selectedIds.size === 0}
              className="inline-flex items-center gap-2 px-4 py-2 bg-green-600 hover:bg-green-700 disabled:bg-gray-300 dark:disabled:bg-slate-600 disabled:cursor-not-allowed text-white rounded-lg transition-colors"
            >
              <FiTruck className="w-4 h-4" /> Bulk Ship
            </button>
            <button
              onClick={() => setConfirm({ open: true, title: 'Confirm bulk cancel', message: `Cancel ${selectedIds.size} selected orders?`, payload: { action: 'bulk_cancel', ids: Array.from(selectedIds) } })}
              disabled={selectedIds.size === 0}
              className="inline-flex items-center gap-2 px-4 py-2 bg-red-600 hover:bg-red-700 disabled:bg-gray-300 dark:disabled:bg-slate-600 disabled:cursor-not-allowed text-white rounded-lg transition-colors"
            >
              <FiXCircle className="w-4 h-4" /> Bulk Cancel
            </button>
            <button
              onClick={exportSelected}
              disabled={selectedIds.size === 0}
              className="inline-flex items-center gap-2 px-4 py-2 bg-blue-600 hover:bg-blue-700 disabled:bg-gray-300 dark:disabled:bg-slate-600 disabled:cursor-not-allowed text-white rounded-lg transition-colors"
            >
              <FiFileText className="w-4 h-4" /> Export Selected
            </button>
          </div>
        </div>
      </div>

      {/* Orders Table */}
      <div className="bg-white dark:bg-slate-800 rounded-xl shadow-sm border border-gray-200 dark:border-slate-700 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead className="bg-gray-50 dark:bg-slate-700 border-b border-gray-200 dark:border-slate-600">
              <tr>
                <th className="px-6 py-4 text-left">
                  <input
                    type="checkbox"
                    checked={paged.length > 0 && paged.every(o => selectedIds.has(o.id))}
                    onChange={(e) => {
                      if (e.target.checked) {
                        setSelectedIds(prev => new Set([...prev, ...paged.map(o => o.id)]));
                      } else {
                        setSelectedIds(prev => {
                          const s = new Set(prev);
                          paged.forEach(o => s.delete(o.id));
                          return s;
                        });
                      }
                    }}
                    className="rounded border-gray-300 dark:border-slate-600 text-blue-600 focus:ring-blue-500"
                  />
                </th>
                <th className="px-6 py-4 text-left text-xs font-semibold text-gray-600 dark:text-slate-300 uppercase tracking-wider">Order Details</th>
                <th className="px-6 py-4 text-left text-xs font-semibold text-gray-600 dark:text-slate-300 uppercase tracking-wider">Customer</th>
                <th className="px-6 py-4 text-left text-xs font-semibold text-gray-600 dark:text-slate-300 uppercase tracking-wider">Phone</th>
                <th className="px-6 py-4 text-left text-xs font-semibold text-gray-600 dark:text-slate-300 uppercase tracking-wider">Address</th>
                <th className="px-6 py-4 text-left text-xs font-semibold text-gray-600 dark:text-slate-300 uppercase tracking-wider">Status</th>
                <th className="px-6 py-4 text-left text-xs font-semibold text-gray-600 dark:text-slate-300 uppercase tracking-wider">Payment Method</th>
                <th className="px-6 py-4 text-left text-xs font-semibold text-gray-600 dark:text-slate-300 uppercase tracking-wider">Total</th>
                <th className="px-6 py-4 text-left text-xs font-semibold text-gray-600 dark:text-slate-300 uppercase tracking-wider">Date</th>
                <th className="px-6 py-4 text-left text-xs font-semibold text-gray-600 dark:text-slate-300 uppercase tracking-wider">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-200 dark:divide-slate-600">
              {paged.map((o, index) => (
                <tr key={o.id} className={`hover:bg-gray-50 dark:hover:bg-slate-700 transition-colors ${index % 2 === 0 ? 'bg-white dark:bg-slate-800' : 'bg-gray-50 dark:bg-slate-700/50'}`}>
                  <td className="px-6 py-4">
                    <input
                      type="checkbox"
                      checked={selectedIds.has(o.id)}
                      onChange={() => toggleSelect(o.id)}
                      className="rounded border-gray-300 dark:border-slate-600 text-blue-600 focus:ring-blue-500"
                  />
                  </td>
                  <td className="px-6 py-4">
                    <div>
                      <div className="text-lg font-semibold text-gray-900 dark:text-white">{o.id}</div>
                      <div className="text-sm text-gray-500 dark:text-slate-400">
                        {o.items?.length || 0} item{o.items?.length !== 1 ? 's' : ''}
                      </div>
                    </div>
                  </td>
                  <td className="px-6 py-4">
                    <div className="text-sm font-medium text-gray-900 dark:text-white">{o.customer}</div>
                  </td>
                  <td className="px-6 py-4">
                    <div className="text-sm text-gray-900 dark:text-white">{o.phone}</div>
                  </td>
                  <td className="px-6 py-4">
                    <div className="text-sm text-gray-900 dark:text-white max-w-xs truncate" title={o.address}>{o.address}</div>
                  </td>
                  <td className="px-6 py-4">
                    <span className={`inline-flex px-3 py-1 rounded-full text-xs font-semibold ${
                      o.status === 'Pending' ? 'bg-yellow-100 text-yellow-800 dark:bg-yellow-900 dark:text-yellow-200' :
                      o.status === 'Processing' ? 'bg-blue-100 text-blue-800 dark:bg-blue-900 dark:text-blue-200' :
                      o.status === 'Shipped' ? 'bg-indigo-100 text-indigo-800 dark:bg-indigo-900 dark:text-indigo-200' :
                      o.status === 'Delivered' ? 'bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200' :
                      'bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-200'
                    }`}>
                      {o.status}
                    </span>
                    {o.note && (
                      <div className="text-xs text-gray-500 dark:text-slate-400 mt-1 max-w-xs truncate" title={o.note}>
                        {o.note}
                      </div>
                    )}
                  </td>
                  <td className="px-6 py-4">
                    <div className="text-sm font-medium text-gray-900 dark:text-white">{formatPaymentMethod(o.paymentMethod)}</div>
                  </td>
                  <td className="px-6 py-4">
                    <div className="text-lg font-semibold text-gray-900 dark:text-white">₱{o.total}</div>
                  </td>
                  <td className="px-6 py-4">
                    <div className="text-sm text-gray-900 dark:text-white">{new Date(o.date).toLocaleDateString()}</div>
                    <div className="text-xs text-gray-500 dark:text-slate-400">{new Date(o.date).toLocaleTimeString()}</div>
                  </td>
                  <td className="px-6 py-4">
                    <div className="flex items-center gap-2">
                      <button
                        title="View Order Details"
                        onClick={() => openDetail(o)}
                        className="inline-flex items-center gap-1 px-3 py-1.5 text-sm font-medium text-blue-700 bg-blue-50 border border-blue-200 rounded-md hover:bg-blue-100 hover:border-blue-300 transition-colors"
                      >
                        <FiEye className="w-3.5 h-3.5" />
                        View
                      </button>
                      {o.status === 'Pending' && (
                        <button
                          title="Process Order"
                          onClick={() => processOrder(o.id)}
                          className="inline-flex items-center gap-1 px-3 py-1.5 text-sm font-medium text-purple-700 bg-purple-50 border border-purple-200 rounded-md hover:bg-purple-100 hover:border-purple-300 transition-colors"
                        >
                          <FiRotateCw className="w-3.5 h-3.5" />
                          Process
                        </button>
                      )}
                      {o.status === 'Processing' && (
                        <button
                          title="Mark as Ready for Shipping"
                          onClick={() => updateStatus(o.id, 'Shipped')}
                          className="inline-flex items-center gap-1 px-3 py-1.5 text-sm font-medium text-orange-700 bg-orange-50 border border-orange-200 rounded-md hover:bg-orange-100 hover:border-orange-300 transition-colors"
                        >
                          <FiTruck className="w-3.5 h-3.5" />
                          To Ship
                        </button>
                      )}
                      {o.status === 'Shipped' && (
                        <button
                          title="Your Order is On the Way"
                          onClick={() => updateStatus(o.id, 'Delivered')}
                          className="inline-flex items-center gap-1 px-3 py-1.5 text-sm font-medium text-indigo-700 bg-indigo-50 border border-indigo-200 rounded-md hover:bg-indigo-100 hover:border-indigo-300 transition-colors"
                        >
                          <FiTruck className="w-3.5 h-3.5" />
                          To Receive
                        </button>
                      )}
                      {o.status === 'Shipped' && (
                        <button
                          title="Mark as Delivered and Completed"
                          onClick={() => updateStatus(o.id, 'Delivered')}
                          className="inline-flex items-center gap-1 px-3 py-1.5 text-sm font-medium text-green-700 bg-green-50 border border-green-200 rounded-md hover:bg-green-100 hover:border-green-300 transition-colors"
                        >
                          <FiCheck className="w-3.5 h-3.5" />
                          Completed
                        </button>
                      )}
                      {o.status !== 'Delivered' && o.status !== 'Cancelled' && (
                        <button
                          title="Cancel Order"
                          onClick={() => setConfirm({ open: true, title: 'Confirm cancel', message: `Cancel order ${o.id}?`, payload: { action: 'single_cancel', id: o.id } })}
                          className="inline-flex items-center gap-1 px-3 py-1.5 text-sm font-medium text-red-700 bg-red-50 border border-red-200 rounded-md hover:bg-red-100 hover:border-red-300 transition-colors"
                        >
                          <FiXCircle className="w-3.5 h-3.5" />
                          Cancel
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Empty State */}
        {paged.length === 0 && (
          <div className="text-center py-12">
            <FiFileText className="mx-auto h-12 w-12 text-gray-400" />
            <h3 className="mt-2 text-sm font-medium text-gray-900 dark:text-white">No orders found</h3>
            <p className="mt-1 text-sm text-gray-500 dark:text-slate-400">
              {query || statusFilter !== 'All' || fromDate || toDate ? 'Try adjusting your filters' : 'Orders will appear here when placed by customers'}
            </p>
          </div>
        )}

        {/* Pagination */}
        {pageCount > 1 && (
          <div className="bg-gray-50 dark:bg-slate-700 px-6 py-3 border-t border-gray-200 dark:border-slate-600">
            <div className="flex items-center justify-between">
              <div className="text-sm text-gray-700 dark:text-slate-300">
                Showing {page * PAGE_SIZE + 1} to {Math.min((page + 1) * PAGE_SIZE, sorted.length)} of {sorted.length} orders
              </div>
              <div className="flex items-center gap-2">
                <button
                  onClick={() => setPage(p => Math.max(0, p-1))}
                  disabled={page === 0}
                  className="px-3 py-1 text-sm border border-gray-300 dark:border-slate-600 rounded-md bg-white dark:bg-slate-700 text-gray-700 dark:text-slate-300 hover:bg-gray-50 dark:hover:bg-slate-600 disabled:opacity-50 disabled:cursor-not-allowed disabled:bg-gray-300 dark:disabled:bg-slate-600 transition-colors"
                >
                  Previous
                </button>
                <span className="text-sm text-gray-700 dark:text-slate-300">
                  Page {page + 1} of {pageCount}
                </span>
                <button
                  onClick={() => setPage(p => Math.min(pageCount - 1, p + 1))}
                  disabled={page === pageCount - 1}
                  className="px-3 py-1 text-sm border border-gray-300 dark:border-slate-600 rounded-md bg-white dark:bg-slate-700 text-gray-700 dark:text-slate-300 hover:bg-gray-50 dark:hover:bg-slate-600 disabled:opacity-50 disabled:cursor-not-allowed disabled:bg-gray-300 dark:disabled:bg-slate-600 transition-colors"
                >
                  Next
                </button>
              </div>
            </div>
          </div>
        )}
      </div>

      {showDetail && selected && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="bg-white dark:bg-slate-800 w-full max-w-2xl rounded p-4 border border-gray-200 dark:border-slate-700">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="text-lg font-semibold text-gray-900 dark:text-white">Order {selected.id}</h3>
                <div className="text-sm text-gray-500 dark:text-slate-400">{selected.customer} • {new Date(selected.date).toLocaleString()}</div>
                <div className="text-xs text-slate-400 mt-1">Phone: {selected.phone}</div>
                <div className="text-xs text-slate-400 mt-1">Address: {selected.address}</div>
                <div className="text-xs text-slate-400 mt-1">Payment: {formatPaymentMethod(selected.paymentMethod)}</div>
              </div>
              <div className="text-right">
                <div className="text-sm text-gray-500 dark:text-slate-400">Total</div>
                <div className="font-medium text-gray-900 dark:text-white">₱{selected.total}</div>
              </div>
            </div>
            <div className="mt-4">
              <h4 className="font-medium text-gray-900 dark:text-white">Items</h4>
              <ul className="mt-2 space-y-2">
                {selected.items.map((it, i) => (
                  <li key={i} className="flex items-center justify-between border border-gray-200 dark:border-slate-600 rounded p-2 bg-gray-50 dark:bg-slate-700">
                    <div>
                      <div className="font-medium text-gray-900 dark:text-white">{it.name}</div>
                      <div className="text-xs text-gray-500 dark:text-slate-400">Qty: {it.qty}</div>
                    </div>
                    <div className="text-gray-900 dark:text-white">₱{it.price}</div>
                  </li>
                ))}
              </ul>
            </div>
            <div className="mt-4 flex items-center justify-end gap-2">
              <button onClick={() => { updateStatus(selected.id, 'Shipped'); closeDetail(); }} className="px-3 py-2 border border-gray-300 dark:border-slate-600 rounded bg-gray-100 dark:bg-slate-700 text-gray-700 dark:text-slate-200 hover:bg-gray-200 dark:hover:bg-slate-600">Mark Shipped</button>
              <button onClick={() => { updateStatus(selected.id, 'Delivered'); closeDetail(); }} className="px-3 py-2 border border-gray-300 dark:border-slate-600 rounded bg-gray-100 dark:bg-slate-700 text-gray-700 dark:text-slate-200 hover:bg-gray-200 dark:hover:bg-slate-600">Mark Delivered</button>
              <button onClick={() => { updateStatus(selected.id, 'Canceled'); closeDetail(); }} className="px-3 py-2 border border-red-300 dark:border-red-600 rounded bg-red-100 dark:bg-red-900 text-red-700 dark:text-red-200 hover:bg-red-200 dark:hover:bg-red-800">Cancel</button>
              <button onClick={closeDetail} className="px-3 py-2 border border-gray-300 dark:border-slate-600 rounded bg-gray-100 dark:bg-slate-700 text-gray-700 dark:text-slate-200 hover:bg-gray-200 dark:hover:bg-slate-600">Close</button>
            </div>
          </div>
        </div>
      )}

      {/* confirm modal for destructive/bulk actions */}
      <ConfirmModal open={confirm.open} title={confirm.title} message={confirm.message} confirmText="Yes" cancelText="No" onConfirm={() => handleConfirm(confirm.payload)} onCancel={() => setConfirm({ open: false })} />

      {/* audit logs panel */}
      {showLogs && (
        <div className="bg-white dark:bg-slate-800 rounded p-4 shadow mt-4 border border-gray-200 dark:border-slate-700">
          <h3 className="font-semibold mb-2 text-gray-900 dark:text-white">Audit Logs</h3>
          {logs.length === 0 ? <div className="text-sm text-gray-500 dark:text-slate-400">No audit entries yet</div> : (
            <ul className="space-y-2 max-h-72 overflow-auto">
              {logs.map(l => (
                <li key={l.id} className="text-sm border border-gray-200 dark:border-slate-600 rounded p-2 bg-gray-50/50 dark:bg-slate-700 text-gray-900 dark:text-slate-100">
                  <div className="text-xs text-gray-500 dark:text-slate-400">{new Date(l.at).toLocaleString()}</div>
                  <div className="font-medium">{l.type}</div>
                  <div className="text-xs text-gray-600 dark:text-slate-300">{JSON.stringify(l, null, 2)}</div>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}

      <Toasts toasts={toasts} onClose={(id) => setToasts(prev => prev.filter(t => t.id !== id))} />
    </div>
  );
}
