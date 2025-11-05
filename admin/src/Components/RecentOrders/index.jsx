import React, { useEffect, useState, useRef } from "react";
import { io as socketClient } from 'socket.io-client';

function statusColor(status) {
  if (!status) return "bg-gray-100 text-gray-700";
  if (String(status).toLowerCase() === "delivered") return "bg-emerald-100 text-emerald-700";
  if (String(status).toLowerCase() === "processing") return "bg-yellow-100 text-yellow-700";
  if (String(status).toLowerCase() === "pending") return "bg-orange-100 text-orange-700";
  if (String(status).toLowerCase() === "cancelled") return "bg-red-100 text-red-700";
  return "bg-gray-100 text-gray-700";
}

function timeAgo(ts) {
  if (!ts) return '';
  const d = new Date(ts);
  if (isNaN(d)) return '';
  const sec = Math.floor((Date.now() - d.getTime()) / 1000);
  if (sec < 60) return `${sec}s ago`;
  const m = Math.floor(sec / 60);
  if (m < 60) return `${m}m ago`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h}h ago`;
  const days = Math.floor(h / 24);
  return `${days}d ago`;
}

const RecentOrders = ({ max = 6 }) => {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const mountedRef = useRef(true);

  useEffect(() => {
    mountedRef.current = true;
    return () => { mountedRef.current = false; };
  }, []);

  const fetchOrders = async () => {
    try {
      setLoading(true);
      setError(null);
      const base = window?.__GW_API_BASE__ || import.meta.env.VITE_API_BASE || import.meta.env.VITE_API_URL || '';
      const token = (() => { try { return localStorage.getItem('admin.token'); } catch { return null; } })();
      const headers = {};
      if (token) headers.Authorization = `Bearer ${token}`;
      const res = await fetch(`${base}/api/admin/orders?page=1&limit=${max}`, { credentials: 'include', headers });
      if (!mountedRef.current) return;
      if (!res.ok) {
        setError(res.status === 401 || res.status === 403 ? 'Not authenticated' : `Failed to load orders (status ${res.status})`);
        setItems([]);
        return;
      }
      const d = await res.json();
      const list = (d && Array.isArray(d.data) ? d.data : []);
      setItems(list.slice(0, max));
    } catch (e) {
      console.warn('RecentOrders: fetch failed', e);
      setError('Failed to load recent orders');
      setItems([]);
    } finally {
      if (mountedRef.current) setLoading(false);
    }
  };

  useEffect(() => {
    fetchOrders();

    // connect to socket and listen for order events to refresh recent orders
    try {
      const serverUrl = import.meta.env.VITE_API_BASE || import.meta.env.VITE_API_URL || 'http://localhost:8000';
      const token = (() => { try { return localStorage.getItem('admin.token'); } catch { return null; } })();
      const sockOpts = { transports: ['websocket'], withCredentials: true };
      if (token) sockOpts.auth = { token };
      const sock = socketClient(serverUrl, sockOpts);

      const debounced = (() => {
        let t = null;
        return () => {
          if (t) clearTimeout(t);
          t = setTimeout(() => { fetchOrders(); t = null; }, 500);
        };
      })();

      sock.on('order:created', () => debounced());
      sock.on('order:updated', () => debounced());
      // keep for future compatibility if server emits order:deleted
      sock.on('order:deleted', () => debounced());

      return () => { try { sock.off('order:created'); sock.off('order:updated'); sock.off('order:deleted'); sock.close(); } catch (e) {} };
    } catch (e) {
      // ignore socket init errors
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [max]);

  return (
    <div className="p-4 bg-white dark:bg-slate-800 rounded-lg shadow-sm">
      <div className="flex items-center justify-between mb-4">
        <div>
          <h3 className="text-lg font-semibold">Recent Orders</h3>
          <p className="text-sm text-gray-500 dark:text-slate-400">Latest purchases from your store</p>
        </div>
        <div>
          <button className="text-sm text-blue-600" onClick={() => window.location.href = 'http://localhost:5174/orders'}>View all</button>
        </div>
      </div>

      <div className="space-y-3">
        {loading && <div className="p-3 text-sm text-slate-500">Loading recent orders…</div>}
        {!loading && error && <div className="p-3 text-sm text-red-500">{error}</div>}
        {!loading && !error && items.length === 0 && (
          <div className="p-3 text-sm text-slate-500">No recent orders found.</div>
        )}

        {items.map((it) => {
          const id = it.orderNumber || it.orderId || it._id || '—';
          const customer = (it.shippingAddress && (it.shippingAddress.name || it.shippingAddress.fullname)) || (it.userEmail) || (it.customerName) || 'Guest';
          const total = (it.totalAmount !== undefined && it.totalAmount !== null) ? `₱${Number(it.totalAmount).toLocaleString()}` : (it.total ? String(it.total) : '—');
          const status = it.orderStatus || it.status || '—';
          const when = timeAgo(it.createdAt || it.updatedAt || Date.now());
          const avatarInitial = (customer && String(customer).split(' ')[0] && String(customer).split(' ')[0][0]) || '?';
          return (
            <div key={String(id)} className="flex items-center gap-3 p-3 rounded-md hover:bg-gray-50 dark:hover:bg-slate-700 transition-colors">
              <div className="w-10 h-10 rounded-full bg-gray-100 dark:bg-slate-700 flex items-center justify-center"> 
                <span className="text-sm font-semibold">{avatarInitial}</span>
              </div>

              <div className="flex-1">
                <div className="flex items-center justify-between">
                  <div>
                    <div className="text-sm font-medium text-slate-900 dark:text-slate-100">{customer}</div>
                    <div className="text-xs text-gray-400 dark:text-slate-400">Order {id}</div>
                  </div>
                  <div className="text-sm font-semibold">{total}</div>
                </div>
                <div className="mt-2 flex items-center gap-2">
                  <span className={`text-xs px-2 py-1 rounded-full ${statusColor(status)} dark:bg-opacity-70`}>{status}</span>
                  <span className="text-xs text-gray-400 dark:text-slate-400">{when}</span>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};

export default RecentOrders;
