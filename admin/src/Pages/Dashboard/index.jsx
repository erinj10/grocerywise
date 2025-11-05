import React, { useState, useEffect, useRef } from "react";
import { useNavigate } from 'react-router-dom';
import "swiper/css";
import DashboardBoxes from "../../Components/DashboardBoxes";
import PerformanceChart from "../../Components/PerformanceChart";
import RecentOrders from "../../Components/RecentOrders";
import ReportsPanel from "../../Components/ReportsPanel";
import { MdFrontHand } from "react-icons/md";
import { FiSearch, FiPlus, FiEdit, FiTrash2 } from "react-icons/fi";
import { HiOutlineCheckCircle, HiOutlineExclamationCircle, HiOutlineBan } from "react-icons/hi";
import { useAuth } from '../../context/AuthContext';
import { io as socketClient } from 'socket.io-client';
import { deleteProduct as apiDeleteProduct } from '../../utils/api';

const Dashboard = () => {
  const navigate = useNavigate();
  const { user } = useAuth();

  const goToCustomers = (action) => {
    let url = '/users/customers';
    if (action === 'add') url = '/users/customers?openAdd=1';
    if (action === 'import') url = '/users/customers?openImport=1';
    if (action === 'logs') url = '/users/customers?openLogs=1';
    navigate(url);
  };

  const goToProducts = (openAdd = false, editId = null) => {
    let url = '/products';
    if (editId) url = `/products?openEdit=${encodeURIComponent(editId)}`;
    else if (openAdd) url = '/products?openAdd=1';
    navigate(url);
  };

  // Inventory summary state for real-time dashboard updates
  const [inventory, setInventory] = useState({ total: 0, low: 0, out: 0, nearing: [], outList: [], nearOut: [] });
  const [inventoryLoading, setInventoryLoading] = useState(true);
  const [inventoryUpdatedAt, setInventoryUpdatedAt] = useState(null);
  const inventoryDebounceRef = useRef(null);
  const [inventoryError, setInventoryError] = useState(null);
  const [manageProducts, setManageProducts] = useState([]);
  const [manageLoading, setManageLoading] = useState(true);
  const [manageError, setManageError] = useState(null);
  const [manageQuery, setManageQuery] = useState('');
  const [manageFilter, setManageFilter] = useState('all'); // all | low | out

  useEffect(() => {
    let mounted = true;

  const LOW_THRESHOLD = 10; // assumption: <=10 is considered 'low stock'
  const NEAR_OUT_THRESHOLD = 3; // <=3 considered nearing out-of-stock
    const fetchInventorySummary = async () => {
      try {
        setInventoryLoading(true);
        const base = window?.__GW_API_BASE__ || import.meta.env.VITE_API_BASE || import.meta.env.VITE_API_URL || '';
        const token = (() => { try { return localStorage.getItem('admin.token'); } catch { return null; } })();
        const headers = {};
        if (token) headers.Authorization = `Bearer ${token}`;

        const res = await fetch(`${base}/api/product/getProducts?page=1&perPage=1000`, {
          credentials: 'include',
          headers
        });
        if (!mounted) return;
        let products = [];
        if (res.ok) {
          const d = await res.json();
          if (d && Array.isArray(d.data)) products = d.data;
        } else {
          // set an error so UI can show a helpful message
          setInventoryError(res.status === 401 || res.status === 403 ? 'Not authenticated. Please sign in.' : `Failed to load inventory (status ${res.status})`);
        }

        const total = products.length;
  const outList = products.filter(p => !p || (p.stock === undefined ? false : (p.stock <= 0)) ).slice(0, 50);
  const nearing = products.filter(p => p && (p.stock > 0) && (p.stock <= LOW_THRESHOLD)).sort((a,b) => (a.stock || 0) - (b.stock || 0)).slice(0, 50);
  const nearOut = products.filter(p => p && (p.stock > 0) && (p.stock <= NEAR_OUT_THRESHOLD)).sort((a,b) => (a.stock || 0) - (b.stock || 0)).slice(0, 50);
  const low = nearing.length;
  const out = outList.length;

  setInventory({ total, low, out, nearing: nearing.slice(0,5), outList: outList.slice(0,5), nearOut: nearOut.slice(0,5) });
        setInventoryUpdatedAt(new Date().toLocaleString());
      } catch (e) {
        console.warn('Failed to fetch inventory summary', e);
        setInventoryError('Failed to load inventory');
      } finally {
        if (mounted) setInventoryLoading(false);
      }
    };

    fetchInventorySummary();

    // connect to socket to refresh inventory summary when relevant events happen
    try {
      const serverUrl = import.meta.env.VITE_API_BASE || import.meta.env.VITE_API_URL || 'http://localhost:8000';
      const token = (() => { try { return localStorage.getItem('admin.token'); } catch { return null; } })();
      const sockOpts = { transports: ['websocket'], withCredentials: true };
      if (token) sockOpts.auth = { token };
      const sock = socketClient(serverUrl, sockOpts);

      const debouncedFetch = (() => {
        let t = null;
        return () => {
          if (t) clearTimeout(t);
          t = setTimeout(() => { fetchInventorySummary(); t = null; }, 500);
        };
      })();

      sock.on('products:changed', () => debouncedFetch());
      sock.on('order:created', () => debouncedFetch());
      sock.on('order:updated', () => debouncedFetch());
      sock.on('product:stockChanged', () => debouncedFetch());
      sock.on('inventory:updated', () => debouncedFetch());

      return () => { mounted = false; try { sock.off('products:changed'); sock.close(); } catch (e) {} };
    } catch (e) {
      // ignore socket init errors
      return () => { mounted = false; };
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Best Selling (fetch real top products)
  const [bestSelling, setBestSelling] = useState([]);
  const [bestLoading, setBestLoading] = useState(true);
  const [bestError, setBestError] = useState(null);

  useEffect(() => {
    let mounted = true;
    const fetchBest = async () => {
      try {
        setBestLoading(true);
        setBestError(null);
        const base = window?.__GW_API_BASE__ || import.meta.env.VITE_API_BASE || import.meta.env.VITE_API_URL || '';
        const token = (() => { try { return localStorage.getItem('admin.token'); } catch { return null; } })();
        const headers = {};
        if (token) headers.Authorization = `Bearer ${token}`;
        const res = await fetch(`${base}/api/product/top?metric=orders&limit=5`, { credentials: 'include', headers });
        if (!mounted) return;
        if (res.ok) {
          const d = await res.json();
          // d.data or d.products or d? adapt defensively
          const list = (d && (d.data || d.products || d)) || [];
          setBestSelling(Array.isArray(list) ? list : []);
        } else {
          setBestError(res.status === 401 || res.status === 403 ? 'Not authenticated' : `Failed to load best selling (status ${res.status})`);
        }
      } catch (e) {
        console.warn('Failed to fetch best selling', e);
        setBestError('Failed to load best selling');
      } finally {
        if (mounted) setBestLoading(false);
      }
    };

    fetchBest();

    // subscribe to socket events to refresh best-selling list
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
          t = setTimeout(() => { fetchBest(); t = null; }, 500);
        };
      })();
      sock.on('products:changed', () => debounced());
      sock.on('order:created', () => debounced());
      sock.on('order:updated', () => debounced());
      sock.on('metrics:updated', () => debounced());

      return () => { mounted = false; try { sock.off('products:changed'); sock.close(); } catch (e) {} };
    } catch (e) {
      // ignore socket errors
      return () => { mounted = false; };
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Fetch products for Manage Products card
  useEffect(() => {
    let mounted = true;
    const fetchManageProducts = async () => {
      try {
        setManageLoading(true);
        const base = window?.__GW_API_BASE__ || import.meta.env.VITE_API_BASE || import.meta.env.VITE_API_URL || '';
        const token = (() => { try { return localStorage.getItem('admin.token'); } catch { return null; } })();
        const headers = {};
        if (token) headers.Authorization = `Bearer ${token}`;

        const res = await fetch(`${base}/api/product/getProducts?page=1&perPage=8`, {
          credentials: 'include',
          headers
        });
        if (!mounted) return;
        if (res.ok) {
          const d = await res.json();
          if (d && Array.isArray(d.data)) {
            setManageProducts(d.data);
            return;
          }
        } else {
          setManageError(res.status === 401 || res.status === 403 ? 'Not authenticated. Please sign in.' : `Failed to load products (status ${res.status})`);
        }
      } catch (e) {
        console.warn('Failed to fetch manage products', e);
      } finally {
        if (mounted) setManageLoading(false);
      }
    };

    fetchManageProducts();
    return () => { mounted = false; };
  }, []);

  return (
    <div className="min-h-screen bg-white dark:bg-slate-900 transition-all duration-300 text-slate-900 dark:text-slate-100">
      <div className="w-full bg-gradient-to-r from-white/60 to-white/80 dark:from-slate-800 dark:to-slate-800 rounded-lg shadow-lg p-6 mb-6">
        <div className="flex flex-col lg:flex-row items-center lg:items-start justify-between gap-6">
          <div className="flex items-center gap-4">
            <div className="w-16 h-16 rounded-full overflow-hidden bg-gray-200 dark:bg-slate-700 flex items-center justify-center ring-2 ring-indigo-200 dark:ring-indigo-700">
              <img src={user?.avatar || "https://preview.redd.it/2xyfigyspxl51.jpg?width=640&crop=smart&auto=webp&s=eda480cd9b3c233cd6eee008b0505f06782be925"} alt={user?.name || "Admin"} className="w-full h-full object-cover" />
            </div>

              <div>
              <div className="flex items-center gap-3">
                <h1 className="text-3xl font-extrabold leading-tight text-slate-900 dark:text-white">Hello, {user?.name || 'Admin'}</h1>
                <span title="Role: Administrator" className="inline-flex items-center gap-2 text-xs bg-indigo-50 text-indigo-700 px-3 py-1 rounded-full font-medium dark:bg-indigo-900/30 dark:text-indigo-200">
                  <svg xmlns="http://www.w3.org/2000/svg" className="h-3 w-3" viewBox="0 0 20 20" fill="currentColor">
                    <path fillRule="evenodd" d="M10 2a1 1 0 00-.894.553L7.382 5H4a1 1 0 00-.832 1.555l3.2 4.8a1 1 0 00.832.445h4.8a1 1 0 00.832-.445l3.2-4.8A1 1 0 0016 5h-3.382l-1.724-2.447A1 1 0 0010 2zM4 13a2 2 0 012-2h8a2 2 0 012 2v1a3 3 0 01-3 3H7a3 3 0 01-3-3v-1z" clipRule="evenodd" />
                  </svg>
                  Admin
                </span>
              </div>
              <p className="text-gray-500 dark:text-slate-400 mt-1">Nice to see you — here's a quick summary of your store today.</p>
              <div className="mt-3"></div>
            </div>
          </div>

            <div className="flex items-center gap-3">
            <button className="flex items-center gap-2 bg-white dark:bg-slate-700 border border-gray-200 dark:border-slate-600 px-4 py-2 rounded shadow-sm text-slate-800 dark:text-slate-100">Contact Support</button>
            <button className="flex items-center gap-2 bg-indigo-600 text-white px-4 py-2 rounded shadow">Generate Report</button>
          </div>
        </div>
      </div>

      <DashboardBoxes />


      {/* Inventory + Best selling row (improved design) */}
      <div className="mt-6 grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2">

          {/* Reports panel moved to left column */}
          <div className="mb-6">
            <ReportsPanel />
          </div>

          {/* Total Sales chart moved above Manage Products */}
          <div className="mt-0 mb-6">
            <PerformanceChart />
          </div>

          {/* Manage Products card moved here (left column) */}
          <div className="p-4 bg-white dark:bg-slate-800 rounded-md shadow-sm mb-6">
            <div className="flex items-start justify-between mb-4">
              <div>
                <h4 className="font-semibold text-lg">Manage Products</h4>
                <p className="text-xs text-gray-500">Quick actions and product overview</p>

                <div className="mt-3 flex items-center gap-4">
                  <div className="flex items-center gap-2">
                    <div className="text-sm text-gray-500">Total</div>
                    <div className="text-2xl font-bold">{inventoryLoading ? '—' : inventory.total}</div>
                  </div>
                  <div className="flex items-center gap-2">
                    <div className="text-sm text-gray-500">Low stock</div>
                    <div className="px-2 py-0.5 bg-yellow-100 text-yellow-800 rounded text-sm font-medium">{inventoryLoading ? '—' : inventory.low}</div>
                  </div>
                  <div className="flex items-center gap-2">
                    <div className="text-sm text-gray-500">Out</div>
                    <div className="px-2 py-0.5 bg-red-100 text-red-800 rounded text-sm font-medium">{inventoryLoading ? '—' : inventory.out}</div>
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <button onClick={() => goToProducts(false)} className="text-sm text-gray-600 dark:text-slate-300 border px-3 py-1 rounded dark:border-slate-600">View all</button>
                <button onClick={() => goToProducts(true)} className="text-sm bg-green-600 text-white px-4 py-2 rounded shadow">Add Product</button>
              </div>
            </div>

            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-3 w-full">
                <div className="relative w-full">
                  <FiSearch className="w-4 h-4 absolute left-3 top-2.5 text-gray-400 dark:text-slate-500" />
                  <input
                    value={manageQuery}
                    onChange={(e) => setManageQuery(e.target.value)}
                    placeholder="Search SKU or product name"
                    className="pl-10 pr-3 py-2 border rounded w-full text-sm bg-white dark:bg-slate-700 text-slate-900 dark:text-slate-100 border-gray-200 dark:border-slate-600"
                  />
                </div>

                <div className="ml-3 inline-flex rounded-md shadow-sm" role="group">
                  <button
                    onClick={() => setManageFilter('all')}
                    className={`px-3 py-2 text-sm ${manageFilter === 'all' ? 'bg-gray-200 dark:bg-slate-600' : 'bg-gray-100 dark:bg-slate-700 dark:text-slate-100'}`}
                  >All</button>
                  <button
                    onClick={() => setManageFilter('low')}
                    className={`px-3 py-2 text-sm ${manageFilter === 'low' ? 'bg-yellow-200 dark:bg-yellow-800' : 'bg-yellow-50 dark:bg-yellow-900/20'}`}
                  >Low stock</button>
                  <button
                    onClick={() => setManageFilter('out')}
                    className={`px-3 py-2 text-sm ${manageFilter === 'out' ? 'bg-red-200 dark:bg-red-800' : 'bg-red-50 dark:bg-red-900/20'}`}
                  >Out</button>
                </div>
              </div>
            </div>

            <div className="divide-y divide-gray-100 dark:divide-slate-700 mt-3">
              {manageLoading && (
                <div className="py-6 text-center text-sm text-slate-500">Loading products…</div>
              )}

              {!manageLoading && manageError && (
                <div className="py-6 text-center text-sm text-red-500">{manageError}</div>
              )}

              {!manageLoading && !manageError && manageProducts && manageProducts.length > 0 ? (
                // apply client-side search + filter for quick actions
                (() => {
                  const q = (manageQuery || '').trim().toLowerCase();
                  let filtered = manageProducts.slice();
                  if (q) {
                    filtered = filtered.filter(p => ((p.name || '') + ' ' + (p.sku || '')).toLowerCase().includes(q));
                  }
                  if (manageFilter === 'low') filtered = filtered.filter(p => typeof p.stock === 'number' && p.stock > 0 && p.stock <= 10);
                  if (manageFilter === 'out') filtered = filtered.filter(p => typeof p.stock === 'number' && p.stock <= 0);
                  return filtered.map((p) => {
                  const stock = (p.stock === undefined || p.stock === null) ? '—' : p.stock;
                  const status = (p.stock === undefined || p.stock === null) ? 'unknown' : (p.stock <= 0 ? 'out' : (p.stock <= 10 ? 'low' : 'ok'));
                  return (
                    <div key={p._id || p.id || p.sku || p.name} className="py-3 flex items-center justify-between text-sm">
                      <div className="flex items-center gap-3">
                        <img src={(p.images && p.images[0]) || '/logo.png'} alt={p.name} className="w-10 h-10 rounded object-cover" />
                        <div>
                          <div className="font-medium text-slate-900 dark:text-slate-100">{p.name}</div>
                          <div className="text-xs text-gray-400 dark:text-slate-400">SKU: {p.sku || (p._id || '').slice(0,8)}</div>
                        </div>
                      </div>

                      <div className="flex items-center gap-3">
                        <div className="text-xs px-2 py-1 rounded-full font-medium flex items-center gap-1" style={{ background: status === 'low' ? '#fffbeb' : status === 'out' ? '#fff1f2' : '#ecfeff', color: status === 'low' ? '#92400e' : status === 'out' ? '#9f1239' : '#0f172a' }}>
                          {status === 'low' ? <HiOutlineExclamationCircle className="w-4 h-4" /> : status === 'out' ? <HiOutlineBan className="w-4 h-4" /> : <HiOutlineCheckCircle className="w-4 h-4" />}
                          <span>{status === 'low' ? 'Low stock' : status === 'out' ? 'Out' : 'Available'}</span>
                        </div>
                        <div className="text-sm text-gray-600 dark:text-slate-300">{stock === '—' ? '—' : `${stock} pcs`}</div>
                        <div className="flex items-center gap-2">
                          <button onClick={() => goToProducts(false, p._id || p.id)} className="text-xs text-indigo-600 dark:text-indigo-300 inline-flex items-center gap-1"><FiEdit className="w-3 h-3" /> Edit</button>
                          <button
                            onClick={async () => {
                              // confirm then optimistic delete
                              const ok = window.confirm(`Delete product "${p.name}"? This action cannot be undone.`);
                              if (!ok) return;
                              try {
                                // optimistic UI update
                                const prev = manageProducts.slice();
                                setManageProducts(prev.filter(x => String(x._id || x.id) !== String(p._id || p.id)));
                                await apiDeleteProduct(p._id || p.id);
                              } catch (err) {
                                console.error('Failed to delete product', err);
                                // revert on failure and show alert
                                try { setManageProducts(await (async () => { const base = window?.__GW_API_BASE__ || import.meta.env.VITE_API_BASE || import.meta.env.VITE_API_URL || ''; const token = (() => { try { return localStorage.getItem('admin.token'); } catch { return null; } })(); const headers = {}; if (token) headers.Authorization = `Bearer ${token}`; const res = await fetch(`${base}/api/product/getProducts?page=1&perPage=8`, { credentials: 'include', headers }); const d = await res.json(); return (d && Array.isArray(d.data)) ? d.data : []; })()); } catch(e){}
                                window.alert('Failed to delete product. Please try again.');
                              }
                            }}
                            className="text-xs text-red-600 dark:text-red-300 inline-flex items-center gap-1"
                          ><FiTrash2 className="w-3 h-3" /> Delete</button>
                        </div>
                      </div>
                    </div>
                  );
                  });
                })()
              ) : (!manageLoading && !manageError && (
                <div className="py-6 text-center text-sm text-slate-500">No products found</div>
              ))}
            </div>
          </div>

          
        </div>

        <div className="lg:col-span-1">
          <div className="space-y-6">
            <div>
              {/* Inventory Status moved to right column */}
              <div className="p-4 bg-white dark:bg-slate-800 rounded-md shadow-sm">
                <div className="flex items-center justify-between mb-3">
                  <div>
                    <h4 className="font-semibold">Inventory Status</h4>
                    <p className="text-xs text-gray-500">Low stock alerts & out-of-stock</p>
                  </div>
                  <div className="text-sm text-gray-600 dark:text-slate-400">{inventoryUpdatedAt ? `Updated ${inventoryUpdatedAt}` : 'Updated just now'}</div>
                </div>

                <div className="space-y-4">
                  {/* Low stock highlighted item */}
                  {(() => {
                    const lowAlert = (inventory && inventory.nearing && inventory.nearing.length) ? inventory.nearing[0] : null;
                    if (!lowAlert) {
                      return (
                        <div className="p-3 text-sm text-slate-500">No low-stock alerts at the moment.</div>
                      );
                    }
                    const name = lowAlert?.name || 'Item';
                    const qty = lowAlert?.stock ?? '—';
                    const progress = lowAlert ? `${Math.min(100, Math.round(((lowAlert.stock || 0) / 50) * 100))}%` : '0%';
                    return (
                      <div className="flex items-center gap-3 p-3 rounded-md bg-yellow-50 dark:bg-yellow-900/20 border border-yellow-100 dark:border-yellow-800">
                        <div className="w-12 h-12 rounded-full bg-yellow-100 dark:bg-yellow-800 text-yellow-700 dark:text-yellow-300 flex items-center justify-center font-bold">!</div>
                        <div className="flex-1">
                          <div className="flex items-center justify-between">
                            <div className="font-medium">{name}</div>
                            <div className="text-sm text-gray-500 dark:text-slate-400">{inventoryLoading ? '—' : `${qty} left`}</div>
                          </div>
                          <div className="mt-2 flex items-center gap-3">
                            <div className="w-full bg-yellow-100 dark:bg-yellow-900/10 h-2 rounded overflow-hidden">
                              <div className="bg-yellow-500 h-2 rounded" style={{ width: progress }} />
                            </div>
                            <button className="text-sm text-yellow-700 dark:text-yellow-300 bg-yellow-200 dark:bg-yellow-800/20 px-2 py-1 rounded">Reorder</button>
                          </div>
                        </div>
                      </div>
                    );
                  })()}

                  {/* Out of stock highlighted item */}
                  {(() => {
                    const outAlert = (inventory && inventory.outList && inventory.outList.length) ? inventory.outList[0] : null;
                    if (!outAlert) {
                      return (
                        <div className="p-3 text-sm text-slate-500">No out-of-stock items.</div>
                      );
                    }
                    const name = outAlert?.name || 'Item';
                    return (
                      <div className="flex items-center gap-3 p-3 rounded-md bg-red-50 dark:bg-red-900/20 border border-red-100 dark:border-red-800">
                        <div className="w-12 h-12 rounded-full bg-red-100 dark:bg-red-800 text-red-700 dark:text-red-300 flex items-center justify-center font-bold">×</div>
                        <div className="flex-1">
                          <div className="flex items-center justify-between">
                            <div className="font-medium">{name}</div>
                            <div className="text-sm text-gray-500">{inventoryLoading ? '—' : 'Out of stock'}</div>
                          </div>
                          <div className="mt-2 text-xs text-gray-500 dark:text-slate-400">Consider restocking or hiding from storefront</div>
                        </div>
                      </div>
                    );
                  })()}

                  <div>
                    <h5 className="text-sm font-medium mb-2">Products nearing low stock</h5>
                    <div className="divide-y divide-gray-100 dark:divide-slate-700 rounded-md border border-gray-50 dark:border-slate-700 overflow-hidden">
                      {inventory && inventory.nearing && inventory.nearing.length > 0 ? (
                        inventory.nearing.map((p) => (
                          <div key={p._id || p.id || p.name} className="p-3 flex items-center justify-between bg-white dark:bg-slate-800">
                            <div className="flex items-center gap-3">
                              <img src={p.images?.[0] || '/logo.png'} alt={p.name} className="w-9 h-9 rounded object-cover" />
                              <div>
                                <div className="text-sm text-slate-900 dark:text-slate-100">{p.name}</div>
                                <div className="text-xs text-gray-400 dark:text-slate-400">{p.supplier ? `Supplier: ${p.supplier}` : (p.vendor ? `Supplier: ${p.vendor}` : '')}</div>
                              </div>
                            </div>
                            <div className="text-sm text-gray-500 dark:text-slate-400">{p.stock} left</div>
                          </div>
                        ))
                      ) : (
                        <div className="p-3 text-sm text-slate-500">No products nearing low stock.</div>
                      )}
                    </div>
                  </div>
                  <div>
                    <h5 className="text-sm font-medium mt-3 mb-2">Nearing out of stock</h5>
                    <div className="divide-y divide-gray-100 dark:divide-slate-700 rounded-md border border-gray-50 dark:border-slate-700 overflow-hidden">
                      {inventory && inventory.nearOut && inventory.nearOut.length > 0 ? (
                        inventory.nearOut.map((p) => (
                          <div key={(p._id || p.id || p.name) + '-nearout'} className="p-3 flex items-center justify-between bg-white dark:bg-slate-800">
                            <div className="flex items-center gap-3">
                              <img src={p.images?.[0] || '/logo.png'} alt={p.name} className="w-9 h-9 rounded object-cover" />
                              <div>
                                <div className="text-sm text-slate-900 dark:text-slate-100">{p.name}</div>
                                <div className="text-xs text-gray-400 dark:text-slate-400">{p.supplier ? `Supplier: ${p.supplier}` : (p.vendor ? `Supplier: ${p.vendor}` : '')}</div>
                              </div>
                            </div>
                            <div className="text-sm text-gray-500 dark:text-slate-400">{p.stock} left</div>
                          </div>
                        ))
                      ) : (
                        <div className="p-3 text-sm text-slate-500">No products nearing out of stock.</div>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            </div>

            <div>
              {/* Best Selling moved to right column */}
              <div className="p-4 bg-white dark:bg-slate-800 rounded-md shadow-sm">
                <div className="flex items-center justify-between mb-3">
                  <div>
                    <h4 className="font-semibold text-slate-900 dark:text-slate-100">Best Selling</h4>
                    <p className="text-xs text-gray-500 dark:text-slate-400">Top products by units sold</p>
                  </div>
                  <div>
                    <button onClick={() => navigate('/product/top')} className="text-sm text-indigo-600 dark:text-indigo-300">View full report</button>
                  </div>
                </div>

                <div className="space-y-3">
                  {bestLoading && <div className="p-3 text-sm text-slate-500">Loading best selling…</div>}
                  {bestError && <div className="p-3 text-sm text-red-500">{bestError}</div>}
                  {!bestLoading && !bestError && bestSelling && bestSelling.length === 0 && (
                    <div className="p-3 text-sm text-slate-500">No top products found.</div>
                  )}
                  {!bestLoading && !bestError && bestSelling && bestSelling.length > 0 && bestSelling.map((p, i) => {
                    // defensive mapping for various possible server metric keys
                    const sold = (
                      // common explicit fields
                      p.orderCount ?? p.unitsSold ?? p.sales ?? p.orders ?? p.sold ?? p.count ??
                      // nested metric shapes e.g. p.metrics?.orders or p.metrics?.unitsSold
                      (p.metrics && (p.metrics.orderCount ?? p.metrics.unitsSold ?? p.metrics.orders ?? p.metrics.sold)) ??
                      // sometimes server returns nested product: { product: {...}, metric: 123 }
                      p.metric ?? p.quantitySold ?? null
                    );
                    const soldText = (typeof sold === 'number' && !isNaN(sold)) ? `${sold} sold` : '';
                    return (
                      <div key={(p._id || p.id || p.name) + '-best'} className="flex items-center gap-3 p-2 rounded-md hover:bg-gray-50 dark:hover:bg-slate-700">
                        <div className="w-10 text-center font-semibold text-sm text-slate-900 dark:text-slate-100">#{i+1}</div>
                        <img src={(p.images && p.images[0]) || p.image || '/logo.png'} alt={p.name} className="w-12 h-12 rounded object-cover" />
                        <div className="flex-1">
                          <div className="font-medium text-slate-900 dark:text-slate-100">{p.name}</div>
                          <div className="text-xs text-gray-400 dark:text-gray-400">{soldText}</div>
                        </div>
                        <div className="text-sm font-semibold text-slate-900 dark:text-slate-100">{soldText || '—'}</div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>

            <div className="space-y-6">
              <div className="mt-0">
                <RecentOrders />
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Dashboard;