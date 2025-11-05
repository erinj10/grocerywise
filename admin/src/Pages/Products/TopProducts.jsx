import React from 'react';
import { io as socketClient } from 'socket.io-client';
import PRODUCT_CATALOG from '../../../../src/data/productCatalog';
import Toasts from '../../Components/Toasts';
import { FiPlus, FiTrash2, FiDownload, FiSearch, FiUpload, FiX, FiStar, FiMove, FiSettings, FiFilter, FiEye, FiBarChart2, FiTrendingUp, FiGrid, FiList } from 'react-icons/fi';

const STORAGE_KEY = 'gw_top_products';
const DEFAULT_SEED = 12; // number of items to auto-seed on first load
const MAX_ITEMS = 24;

// Data-URL SVG placeholder used when product images are missing or fail to load.
// This avoids depending on a physical file under /public and prevents broken/black image boxes.
const DEFAULT_PLACEHOLDER = "data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='400' height='300'><rect fill='%23e5e7eb' width='100%25' height='100%25'/><text x='50%25' y='50%25' dominant-baseline='middle' text-anchor='middle' fill='%23737477' font-size='20' font-family='Arial, Helvetica, sans-serif'>No%20Image</text></svg>";

function salesMetric(p) {
  // prefer explicit sales field from server data; fall back to ratingCount or rating as proxies
  return (p.sales || p.salesCount || p.ratingCount || Math.round((p.rating || 0) * 10)) || 0;
}

export default function TopProducts() {
  const [top, setTop] = React.useState(() => {
    try { const s = localStorage.getItem(STORAGE_KEY); return s ? JSON.parse(s) : []; } catch { return []; }
  });
  // server-side top products metadata (ids and metrics) for annotating catalog cards
  const [serverTopIds, setServerTopIds] = React.useState(() => new Set());
  const [serverTopMetrics, setServerTopMetrics] = React.useState(() => ({}));
  const [query, setQuery] = React.useState('');
  const [toasts, setToasts] = React.useState([]);
  const [selectedIds, setSelectedIds] = React.useState([]);
  const [maxItems, setMaxItems] = React.useState(MAX_ITEMS);
  const [seedCount, setSeedCount] = React.useState(DEFAULT_SEED);
  const [filterCategory, setFilterCategory] = React.useState('');
  const [filterPriceMin, setFilterPriceMin] = React.useState('');
  const [filterPriceMax, setFilterPriceMax] = React.useState('');
  const [showFilters, setShowFilters] = React.useState(false);
  const [showPreview, setShowPreview] = React.useState(null);
  const [loading, setLoading] = React.useState(false);
  const [viewMode, setViewMode] = React.useState('grid'); // 'grid' or 'table'
  const dragIdx = React.useRef(null);
  const fileInputRef = React.useRef(null);

  React.useEffect(() => { localStorage.setItem(STORAGE_KEY, JSON.stringify(top)); }, [top]);

  const pushToast = (message, type = 'info', timeout = 3500) => {
    const id = Date.now() + Math.floor(Math.random()*10000);
    setToasts(prev => [{ id, message, type }, ...prev]);
    setTimeout(() => setToasts(prev => prev.filter(t => t.id !== id)), timeout);
  };

  const [catalog, setCatalog] = React.useState([]);
  const [catalogLoading, setCatalogLoading] = React.useState(true);

  // Fetch actual products from database instead of sample data
  React.useEffect(() => {
    const fetchCatalogFromServer = async () => {
      try {
        setCatalogLoading(true);
        const base = window?.__GW_API_BASE__ || import.meta.env.VITE_API_BASE || import.meta.env.VITE_API_URL || '';
        const token = (() => { try { return localStorage.getItem('admin.token'); } catch { return null; } })();

        const headers = {};
        if (token) headers.Authorization = `Bearer ${token}`;

        const res = await fetch(`${base}/api/product/getProducts?page=1&perPage=1000`, {
          credentials: 'include',
          headers
        });

        if (res.ok) {
          const data = await res.json();
          if (data && data.data && Array.isArray(data.data)) {
            // Map server products to catalog format
            const mappedProducts = data.data.map(p => ({
              id: p._id,
              name: p.name,
              price: p.price,
              images: p.images,
              category: p.catName,
              description: p.description,
              rating: p.rating,
              sales: p.sales,
              stock: p.stock,
              isBestSeller: p.isBestSeller
            }));
            setCatalog(mappedProducts);
            setCatalogLoading(false);
            return;
          }
        }
      } catch (e) {
        console.warn('Failed to fetch products from server, falling back to sample data', e);
      }

      // Fallback to sample data if server fetch fails
      setCatalog(Array.isArray(PRODUCT_CATALOG) ? PRODUCT_CATALOG : []);
      setCatalogLoading(false);
    };

    fetchCatalogFromServer();
  }, []);
  const filtered = React.useMemo(() => {
    const q = (query||'').trim().toLowerCase();
    let filtered = catalog;
    if (q) {
      filtered = filtered.filter(p => (p.name||'').toLowerCase().includes(q) || (p.category||'').toLowerCase().includes(q) || (p.keywords||[]).join(' ').includes(q));
    }
    if (filterCategory) {
      filtered = filtered.filter(p => (p.category||'').toLowerCase() === filterCategory.toLowerCase());
    }
    if (filterPriceMin) {
      filtered = filtered.filter(p => p.price >= parseFloat(filterPriceMin));
    }
    if (filterPriceMax) {
      filtered = filtered.filter(p => p.price <= parseFloat(filterPriceMax));
    }
    return filtered.slice(0, 80);
  }, [catalog, query, filterCategory, filterPriceMin, filterPriceMax]);

  const categories = React.useMemo(() => [...new Set(catalog.map(p => p.category).filter(Boolean))], [catalog]);

  const stats = React.useMemo(() => {
    const totalProds = catalog.length;
    const featured = catalog.filter(p => p.isFeatured).length;
    const avg = totalProds > 0 ? (catalog.reduce((sum, p) => sum + p.price, 0) / totalProds).toFixed(2) : 0;
    const totalVal = catalog.reduce((sum, p) => sum + p.price, 0).toFixed(2);
    return {
      totalProducts: totalProds,
      featuredCount: featured,
      avgPrice: avg,
      totalValue: totalVal
    };
  }, [catalog]);
  
  // try to fetch top products from server on first load; fallback to local auto-seed
  React.useEffect(() => {
    let mounted = true;
    const base = window?.__GW_API_BASE__ || import.meta.env.VITE_API_BASE || import.meta.env.VITE_API_URL || '';
    const token = (() => { try { return localStorage.getItem('admin.token'); } catch { return null; } })();

    const fetchTop = async () => {
      try {
        setLoading(true);
        const headers = {};
        if (token) headers.Authorization = `Bearer ${token}`;
  // request top products by orders (most ordered) from server by default
  // NOTE: server mounts product routes at /api/product (singular)
  const res = await fetch(`${base}/api/product/top?metric=orders&limit=${seedCount}`, { credentials: 'include', headers });
        if (!mounted) return;
        if (!res.ok) {
          // If unauthorized, show a specific message and do NOT auto-seed demo data.
          if (res.status === 401 || res.status === 403) {
            pushToast('Unable to load canonical top products: admin not authenticated. Please sign in.', 'error', 6000);
            // Do not overwrite any locally curated top list on auth failures — preserve localStorage state
            return;
          }
          // For other non-OK responses, fallback to auto-seed from local catalog
          const seeded = [...catalog]
            .sort((a,b) => salesMetric(b) - salesMetric(a))
            .slice(0, seedCount)
            .map((p,i) => ({ id: p.id, name: p.name, image: p.images?.[0], price: p.price, featured: !!p.isBestSeller, rank: i+1 }));
          if (seeded.length) {
            setTop(seeded);
            pushToast(`Auto-seeded top ${seeded.length} products by sales metric (local fallback)`, 'success');
          }
          return;
        }
        const d = await res.json();
        if (d && Array.isArray(d.data)) {
          if (d.data.length) {
            const mapped = d.data.slice(0, MAX_ITEMS).map((p,i) => ({
              id: p._id || p.id,
              name: p.name,
              image: (p.images && p.images[0]) || '',
              price: p.price,
              featured: !!p.isFeatured,
              rank: i+1,
              orderCount: p.orderCount || 0,
              unitsSold: p.unitsSold || 0
            }));
            // build quick lookup maps for catalog annotation
            let idSet = new Set();
            let metrics = {};
            try {
              mapped.forEach(item => {
                if (item.id) idSet.add(String(item.id));
                metrics[String(item.id)] = { orderCount: item.orderCount || 0, unitsSold: item.unitsSold || 0, name: item.name };
                // also index by name for demo catalog matching
                if (item.name) metrics[`name:${item.name.toLowerCase()}`] = metrics[String(item.id)];
              });
              setServerTopIds(idSet);
              setServerTopMetrics(metrics);
            } catch (e) {}

            // If the admin has a locally saved curated top list, preserve it and merge server metrics
            try {
              const storedRaw = localStorage.getItem(STORAGE_KEY);
              const stored = storedRaw ? JSON.parse(storedRaw) : null;
              if (Array.isArray(stored) && stored.length > 0) {
                const merged = stored.map((item, idx) => {
                  const id = String(item.id);
                  const byId = metrics[id];
                  const byName = metrics[`name:${(item.name||'').toLowerCase()}`];
                  const m = byId || byName || {};
                  return {
                    ...item,
                    rank: item.rank || (idx + 1),
                    orderCount: (item.orderCount !== undefined ? item.orderCount : (m.orderCount || 0)),
                    unitsSold: (item.unitsSold !== undefined ? item.unitsSold : (m.unitsSold || 0))
                  };
                });
                setTop(merged);
                try { localStorage.setItem(STORAGE_KEY, JSON.stringify(merged)); } catch (e) {}
                pushToast(`Loaded server metrics and preserved your local top list (${merged.length} items)`, 'success');
              } else {
                setTop(mapped);
                pushToast(`Loaded ${mapped.length} top products from server (by actual orders)`, 'success');
              }
            } catch (err) {
              // If parsing localStorage fails, just use server mapping
              setTop(mapped);
              pushToast(`Loaded ${mapped.length} top products from server (by actual orders)`, 'success');
            }
          } else {
            // server returned empty list — do not overwrite local curated list; if none, show empty
            try {
              const storedRaw = localStorage.getItem(STORAGE_KEY);
              const stored = storedRaw ? JSON.parse(storedRaw) : null;
              if (Array.isArray(stored) && stored.length > 0) {
                setTop(stored);
                pushToast('Server returned no top products; preserved your local curated list', 'info');
              } else {
                setTop([]);
                pushToast('No top products found on server', 'info');
              }
            } catch (err) {
              setTop([]);
              pushToast('No top products found on server', 'info');
            }
          }
        } else {
          // fallback to auto-seed from catalog (only when server response malformed)
          const seeded = [...catalog]
            .sort((a,b) => salesMetric(b) - salesMetric(a))
            .slice(0, seedCount)
            .map((p,i) => ({ id: p.id, name: p.name, image: p.images?.[0], price: p.price, featured: !!p.isBestSeller, rank: i+1, orderCount: p.sales || 0, unitsSold: p.sales || 0 }));
          if (seeded.length) {
            setTop(seeded);
            pushToast(`Auto-seeded top ${seeded.length} products by sales metric (local fallback)`, 'success');
          }
        }
      } catch (e) {
        // on error fallback to local seed
          const seeded = [...catalog]
            .sort((a,b) => salesMetric(b) - salesMetric(a))
            .slice(0, seedCount)
            .map((p,i) => ({ id: p.id, name: p.name, image: p.images?.[0], price: p.price, featured: !!p.isBestSeller, rank: i+1, orderCount: p.sales || 0, unitsSold: p.sales || 0 }));
        if (seeded.length) {
          setTop(seeded);
          // clear server top metadata when falling back to seeded demo
          setServerTopIds(new Set());
          setServerTopMetrics({});
          pushToast(`Auto-seeded top ${seeded.length} products by sales metric (on error)`, 'success');
        }
      } finally {
        setLoading(false);
      }
    };

  fetchTop();

    // connect to socket to refresh top list when products change
    try {
      const serverUrl = import.meta.env.VITE_API_BASE || import.meta.env.VITE_API_URL || 'http://localhost:8000';
      const sockOpts = { transports: ['websocket'], withCredentials: true };
      if (token) sockOpts.auth = { token };
  const sock = socketClient(serverUrl, sockOpts);
      const debouncedFetch = (() => {
        let t = null;
        return () => {
          if (t) clearTimeout(t);
          t = setTimeout(() => { fetchTop(); t = null; }, 500);
        };
      })();
      // Re-fetch top products when relevant server-side events happen.
      // We listen to product updates, order events, and metrics updates so the admin
      // Top Products list reflects canonical order data quickly.
      sock.on('products:changed', (payload) => {
        debouncedFetch();
      });
      sock.on('order:created', (payload) => {
        // an order was created; top products (by orders) may change
        debouncedFetch();
      });
      sock.on('order:updated', (payload) => {
        // order status changed (e.g., cancelled) — recompute top products
        debouncedFetch();
      });
      sock.on('metrics:updated', (payload) => {
        // metrics updated (optional) — refresh view
        debouncedFetch();
      });
      // cleanup on unmount
      return () => { mounted = false; try { sock.off('products:changed'); sock.close(); } catch (e) {} };
    } catch (e) {
      // ignore socket init errors
      return () => { mounted = false; };
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);



  const addProduct = (p) => {
    if (top.find(x => String(x.id) === String(p.id))) return pushToast('Product already in top list', 'error');
    if (top.length >= maxItems) return pushToast(`Max ${maxItems} items reached`, 'error');
    // compute new top list and persist immediately to localStorage for reliability
    const newItem = { id: p.id, name: p.name, image: p.images?.[0], price: p.price, featured: !!p.isBestSeller, rank: (top.length || 0) + 1 };
    const newTop = [...top, newItem];
    setTop(newTop);
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(newTop)); } catch (e) { /* ignore storage failures */ }
    pushToast('Added to top products', 'success');
    // Auto-publish updated curated list to live site
    setTimeout(() => {
      const currentTopIds = top.map(p => String(p.id).trim()).filter(id => id);
      publishToLive(currentTopIds, true);
    }, 100);
  };

  const remove = (id) => {
    setTop(prev => prev.filter(p => p.id !== id).map((p,i) => ({ ...p, rank: i+1 })));
    setSelectedIds(prev => prev.filter(x => x !== id));
    pushToast('Removed', 'success');
    // Auto-publish updated curated list to live site
    setTimeout(() => {
      const currentTopIds = top.map(p => String(p.id).trim()).filter(id => id);
      publishToLive(currentTopIds, true);
    }, 100);
  };

  const removeSelected = () => {
    if (!selectedIds.length) return pushToast('No items selected', 'error');
    setTop(prev => prev.filter(p => !selectedIds.includes(p.id)).map((p,i) => ({ ...p, rank: i+1 })));
    setSelectedIds([]);
    pushToast('Removed selected items', 'success');
    // Auto-publish updated curated list to live site
    setTimeout(() => {
      const currentTopIds = top.map(p => String(p.id).trim()).filter(id => id);
      publishToLive(currentTopIds, true);
    }, 100);
  };

  const move = (from, toIndex) => {
    setTop(prev => {
      const arr = [...prev];
      if (from < 0 || from >= arr.length || toIndex < 0 || toIndex >= arr.length) return prev;
      const [item] = arr.splice(from,1);
      arr.splice(toIndex,0,item);
      return arr.map((p,i) => ({ ...p, rank: i+1 }));
    });
  };

  const onDragStart = (e, idx) => { dragIdx.current = idx; e.dataTransfer.effectAllowed = 'move'; };
  const onDragOver = (e, idx) => { e.preventDefault(); e.dataTransfer.dropEffect = 'move'; };
  const onDrop = (e, idx) => { e.preventDefault(); const from = dragIdx.current; if (from == null) return; move(from, idx); dragIdx.current = null; };

  const toggleFeatured = (id) => {
    setTop(prev => prev.map(p => p.id === id ? { ...p, featured: !p.featured } : p));
    pushToast('Toggled featured', 'success');
  };

  const toggleSelect = (id) => {
    setSelectedIds(prev => prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id]);
  };

  const bulkToggleFeatured = () => {
    if (!selectedIds.length) return pushToast('No items selected', 'error');
    setTop(prev => prev.map(p => selectedIds.includes(p.id) ? { ...p, featured: !p.featured } : p));
    setSelectedIds([]);
    pushToast('Toggled featured on selected', 'success');
  };

  const exportJSON = (downloadFile = true) => {
    const json = JSON.stringify(top, null, 2);
    if (downloadFile) {
      const blob = new Blob([json], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'top-products.json';
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      pushToast('Top products downloaded', 'success');
      return;
    }
    navigator.clipboard?.writeText(json);
    pushToast('Top products copied to clipboard (JSON)', 'success');
  };

  const publishToLive = async (productIds = null, silent = false) => {
    // Extract IDs safely, ensuring they're strings and not objects
    let idsToPublish;
    if (productIds !== null && Array.isArray(productIds)) {
      idsToPublish = productIds.map(id => String(id).trim()).filter(id => id);
    } else {
      idsToPublish = top.map(p => String(p.id).trim()).filter(id => id);
    }

    if (idsToPublish.length === 0) {
      if (!silent) pushToast('No top products to publish', 'error');
      return;
    }

    if (!silent) setLoading(true);
    try {
      const base = window?.__GW_API_BASE__ || import.meta.env.VITE_API_BASE || import.meta.env.VITE_API_URL || '';
      const token = (() => { try { return localStorage.getItem('admin.token'); } catch { return null; } })();

      const headers = { 'Content-Type': 'application/json' };
      if (token) headers.Authorization = `Bearer ${token}`;

      const res = await fetch(`${base}/api/product/publishCuratedTop`, {
        method: 'POST',
        credentials: 'include',
        headers,
        body: JSON.stringify({ productIds: idsToPublish })
      });

      if (res.ok) {
        const data = await res.json();
        if (!silent) pushToast(`Published ${data.count} top products to live site`, 'success');
      } else {
        const error = await res.json();
        if (!silent) pushToast(`Failed to publish: ${error.message}`, 'error');
      }
    } catch (e) {
      if (!silent) pushToast('Failed to publish curated top products', 'error');
      console.error('Publish error:', e);
    } finally {
      if (!silent) setLoading(false);
    }
  };

  const importJSON = (text) => {
    try {
      const arr = JSON.parse(text);
      if (!Array.isArray(arr)) throw new Error('Invalid format');
      const validated = arr.map(item => {
        // try to find in catalog
        const found = catalog.find(c => c.id === item.id) || item;
        return { id: found.id, name: found.name || item.name, image: found.images?.[0] || item.image, price: found.price || item.price, featured: !!item.featured, rank: 0 };
      }).slice(0, maxItems);
      setTop(validated.map((p,i) => ({ ...p, rank: i+1 })));
      pushToast(`Imported ${validated.length} items`, 'success');
    } catch (err) {
      pushToast('Failed to import JSON', 'error');
    }
  };

  const handleFileImport = (e) => {
    const f = e.target.files?.[0];
    if (!f) return; const reader = new FileReader();
    reader.onload = () => importJSON(reader.result);
    reader.readAsText(f);
    e.target.value = '';
  };

  const autoSeed = async (n = DEFAULT_SEED) => {
    setLoading(true);
    try {
      // Simulate async operation for better UX
      await new Promise(resolve => setTimeout(resolve, 500));
      const seeded = [...catalog].sort((a,b) => salesMetric(b) - salesMetric(a)).slice(0, n).map((p,i) => ({ id: p.id, name: p.name, image: p.images?.[0], price: p.price, featured: !!p.isBestSeller, rank: i+1 }));
      setTop(seeded);
      pushToast(`Seeded top ${seeded.length} products by sales metric`, 'success');
    } catch (error) {
      pushToast('Failed to auto-seed products', 'error');
    } finally {
      setLoading(false);
    }
  };

  const clearFilters = () => {
    setFilterCategory('');
    setFilterPriceMin('');
    setFilterPriceMax('');
  };

  const openPreview = (product) => {
    setShowPreview(product);
  };

  const closePreview = () => {
    setShowPreview(null);
  };

  // Function to clear all top products
  const clearAll = () => {
    setTop([]);
    setSelectedIds([]);
    pushToast('Cleared all top products', 'success');
    // Auto-publish empty curated list to live site (this will clear all featured products)
    setTimeout(() => publishToLive([], true), 100);
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 to-slate-100 dark:from-slate-900 dark:to-slate-800 p-6 text-slate-900 dark:text-slate-100">
      {/* Header Section */}
      <div className="bg-white dark:bg-slate-800 rounded-2xl shadow-xl p-6 mb-6 border border-gray-100 dark:border-slate-700 backdrop-blur-sm bg-opacity-95">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-6">
          <div className="flex items-center gap-4">
            <div className="p-3 bg-gradient-to-br from-amber-400 to-orange-500 rounded-xl shadow-lg">
              <FiTrendingUp className="text-white text-2xl" />
            </div>
            <div>
              <h2 className="text-3xl font-bold bg-gradient-to-r from-slate-800 to-slate-600 dark:from-slate-100 dark:to-slate-300 bg-clip-text text-transparent">
                Top Products Management
              </h2>
              <p className="text-slate-600 dark:text-slate-400 mt-1">
                Curate your best-selling products with advanced analytics and smart filtering
              </p>
            </div>
          </div>

          {/* Statistics Cards */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-gradient-to-br from-blue-50 to-indigo-100 dark:from-blue-900/20 dark:to-indigo-900/20 rounded-xl p-4 text-center">
              <div className="text-2xl font-bold text-indigo-600 dark:text-indigo-400">{stats.totalProducts}</div>
              <div className="text-sm text-slate-600 dark:text-slate-400">Total Products</div>
            </div>
            <div className="bg-gradient-to-br from-amber-50 to-orange-100 dark:from-amber-900/20 dark:to-orange-900/20 rounded-xl p-4 text-center">
              <div className="text-2xl font-bold text-amber-600 dark:text-amber-400">{stats.featuredCount}</div>
              <div className="text-sm text-slate-600 dark:text-slate-400">Featured</div>
            </div>
            <div className="bg-gradient-to-br from-emerald-50 to-green-100 dark:from-emerald-900/20 dark:to-green-900/20 rounded-xl p-4 text-center">
              <div className="text-2xl font-bold text-emerald-600 dark:text-emerald-400">₱{stats.avgPrice}</div>
              <div className="text-sm text-slate-600 dark:text-slate-400">Avg Price</div>
            </div>
            <div className="bg-gradient-to-br from-purple-50 to-violet-100 dark:from-purple-900/20 dark:to-violet-900/20 rounded-xl p-4 text-center">
              <div className="text-2xl font-bold text-purple-600 dark:text-purple-400">₱{stats.totalValue}</div>
              <div className="text-sm text-slate-600 dark:text-slate-400">Total Value</div>
            </div>
          </div>
        </div>

        {/* Action Buttons */}
        <div className="flex flex-wrap items-center gap-3 mt-6 pt-6 border-t border-slate-200 dark:border-slate-700">
          <div className="flex items-center gap-2">
            <label className="text-sm font-medium text-slate-700 dark:text-slate-300">Seed Count:</label>
            <input
              type="number"
              min={1}
              max={MAX_ITEMS}
              value={seedCount}
              onChange={e => setSeedCount(Number(e.target.value))}
              className="w-20 px-3 py-2 border border-slate-300 dark:border-slate-600 rounded-lg bg-white dark:bg-slate-700 focus:ring-2 focus:ring-indigo-500 focus:border-transparent transition-colors"
            />
          </div>
          <button
            onClick={() => autoSeed(seedCount)}
            disabled={loading}
            className="inline-flex items-center gap-2 px-4 py-2 bg-gradient-to-r from-indigo-600 to-purple-600 hover:from-indigo-700 hover:to-purple-700 text-white rounded-lg font-medium shadow-lg hover:shadow-xl transform hover:-translate-y-0.5 transition-all duration-200 disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {loading ? <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white"></div> : <FiMove className="text-sm" />}
            Auto-seed
          </button>
          <button
            onClick={() => exportJSON(true)}
            className="inline-flex items-center gap-2 px-4 py-2 border border-slate-300 dark:border-slate-600 rounded-lg bg-white dark:bg-slate-700 hover:bg-slate-50 dark:hover:bg-slate-600 text-slate-700 dark:text-slate-300 font-medium transition-colors shadow-sm hover:shadow-md"
          >
            <FiDownload className="text-sm" /> Export
          </button>
          <button
            onClick={publishToLive}
            disabled={loading || top.length === 0}
            className="inline-flex items-center gap-2 px-4 py-2 bg-gradient-to-r from-green-600 to-emerald-600 hover:from-green-700 hover:to-emerald-700 text-white rounded-lg font-medium shadow-lg hover:shadow-xl transform hover:-translate-y-0.5 transition-all duration-200 disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {loading ? <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white"></div> : <FiUpload className="text-sm" />}
            Publish to Live
          </button>
          <button
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex items-center gap-2 px-4 py-2 border border-slate-300 dark:border-slate-600 rounded-lg bg-white dark:bg-slate-700 hover:bg-slate-50 dark:hover:bg-slate-600 text-slate-700 dark:text-slate-300 font-medium transition-colors shadow-sm hover:shadow-md"
          >
            <FiUpload className="text-sm" /> Import
          </button>
          <input ref={fileInputRef} type="file" accept="application/json" onChange={handleFileImport} className="hidden" />
        </div>
      </div>

      {/* Main Content Grid */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
        {/* Product Catalog Section */}
        <section className="xl:col-span-2 bg-white dark:bg-slate-800 rounded-2xl shadow-xl p-6 border border-gray-100 dark:border-slate-700 backdrop-blur-sm bg-opacity-95">
          <div className="flex flex-col gap-4 mb-6">
            {/* Search Bar */}
            <div className="flex items-center gap-3">
              <div className="relative flex-1">
                <FiSearch className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400 h-5 w-5" />
                <input
                  value={query}
                  onChange={e => setQuery(e.target.value)}
                  placeholder="Search products by name, category, or keywords..."
                  className="w-full pl-12 pr-4 py-3 border border-slate-300 dark:border-slate-600 rounded-xl bg-white dark:bg-slate-700 focus:ring-2 focus:ring-indigo-500 focus:border-transparent transition-all duration-200 text-slate-900 dark:text-slate-100 placeholder-slate-500 dark:placeholder-slate-400"
                />
              </div>
              <button
                onClick={() => setShowFilters(!showFilters)}
                className={`p-3 border rounded-xl transition-all duration-200 ${
                  showFilters
                    ? 'bg-indigo-100 dark:bg-indigo-900 border-indigo-300 dark:border-indigo-600 text-indigo-600 dark:text-indigo-400'
                    : 'border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-700 text-slate-600 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-600'
                }`}
              >
                <FiFilter className="h-5 w-5" />
              </button>
              <div className="flex items-center border border-slate-300 dark:border-slate-600 rounded-xl overflow-hidden">
                <button
                  onClick={() => setViewMode('grid')}
                  className={`p-3 transition-all duration-200 ${
                    viewMode === 'grid'
                      ? 'bg-indigo-100 dark:bg-indigo-900 text-indigo-600 dark:text-indigo-400'
                      : 'text-slate-600 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-700'
                  }`}
                >
                  <FiGrid className="h-5 w-5" />
                </button>
                <button
                  onClick={() => setViewMode('table')}
                  className={`p-3 transition-all duration-200 ${
                    viewMode === 'table'
                      ? 'bg-indigo-100 dark:bg-indigo-900 text-indigo-600 dark:text-indigo-400'
                      : 'text-slate-600 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-700'
                  }`}
                >
                  <FiList className="h-5 w-5" />
                </button>
              </div>
            </div>

            {/* Advanced Filters */}
            {showFilters && (
              <div className="bg-slate-50 dark:bg-slate-700/50 rounded-xl p-4 border border-slate-200 dark:border-slate-600 animate-in slide-in-from-top-2 duration-300">
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-2">Category</label>
                    <select
                      value={filterCategory}
                      onChange={e => setFilterCategory(e.target.value)}
                      className="w-full px-3 py-2 border border-slate-300 dark:border-slate-600 rounded-lg bg-white dark:bg-slate-700 focus:ring-2 focus:ring-indigo-500 focus:border-transparent transition-colors"
                    >
                      <option value="">All Categories</option>
                      {categories.map(cat => (
                        <option key={cat} value={cat}>{cat}</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-2">Min Price</label>
                    <input
                      type="number"
                      value={filterPriceMin}
                      onChange={e => setFilterPriceMin(e.target.value)}
                      placeholder="0"
                      className="w-full px-3 py-2 border border-slate-300 dark:border-slate-600 rounded-lg bg-white dark:bg-slate-700 focus:ring-2 focus:ring-indigo-500 focus:border-transparent transition-colors"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-2">Max Price</label>
                    <input
                      type="number"
                      value={filterPriceMax}
                      onChange={e => setFilterPriceMax(e.target.value)}
                      placeholder="9999"
                      className="w-full px-3 py-2 border border-slate-300 dark:border-slate-600 rounded-lg bg-white dark:bg-slate-700 focus:ring-2 focus:ring-indigo-500 focus:border-transparent transition-colors"
                    />
                  </div>
                </div>
                <div className="flex justify-end mt-4">
                  <button
                    onClick={clearFilters}
                    className="px-4 py-2 text-sm text-slate-600 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200 transition-colors"
                  >
                    Clear Filters
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Product Grid/Table View */}
          {viewMode === 'grid' ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 max-h-[600px] overflow-auto scrollbar-thin scrollbar-thumb-slate-300 dark:scrollbar-thumb-slate-600 scrollbar-track-transparent">
              {(catalogLoading ? [] : filtered).map(p => (
                <div
                  key={p.id}
                  className="group border border-slate-200 dark:border-slate-600 rounded-xl p-4 flex flex-col gap-3 hover:shadow-xl hover:border-indigo-300 dark:hover:border-indigo-500 transition-all duration-300 bg-white dark:bg-slate-700 cursor-pointer transform hover:-translate-y-1"
                  onClick={() => openPreview(p)}
                >
                  <div className="relative w-full h-40 overflow-hidden rounded-lg bg-gradient-to-br from-slate-100 to-slate-200 dark:from-slate-600 dark:to-slate-500">
                    <img
                      src={p.images?.[0] || DEFAULT_PLACEHOLDER}
                      alt={p.name}
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                      onLoad={(e) => {
                        try { console.debug('TopProducts: image loaded', p.id, e.target.src); } catch (err) {}
                      }}
                      onError={(e) => {
                        try {
                          console.warn('TopProducts: image failed to load, falling back to placeholder', p.id, e.target.src);
                          e.target.src = DEFAULT_PLACEHOLDER; // Fallback image (data URL)
                          e.target.style.backgroundColor = '#e6edf3';
                        } catch (err) {}
                      }}
                    />
                    <div className="absolute inset-0 bg-black bg-opacity-0 group-hover:bg-opacity-20 transition-all duration-300 flex items-center justify-center">
                      <FiEye className="text-white opacity-0 group-hover:opacity-100 transition-opacity duration-300 h-8 w-8" />
                    </div>
                  </div>

                  <div className="flex-1 space-y-2">
                    <h3 className="font-semibold text-slate-900 dark:text-slate-100 line-clamp-2 leading-tight">
                      {p.name}
                    </h3>
                    <div className="flex items-center justify-between text-sm">
                      <span className="px-2 py-1 bg-slate-100 dark:bg-slate-600 rounded-full text-xs font-medium text-slate-600 dark:text-slate-300">
                        {p.category || 'Uncategorized'}
                      </span>
                      <span className="font-bold text-indigo-600 dark:text-indigo-400">
                        ₱{p.price}
                      </span>
                    </div>
                    <div className="text-xs text-slate-500 dark:text-slate-400">
                      Sales Score: <span className="font-medium">{salesMetric(p)}</span>
                      {(() => {
                        // show server-side orders if available
                        const byId = serverTopMetrics && serverTopMetrics[String(p.id)];
                        const byName = serverTopMetrics && serverTopMetrics[`name:${(p.name||'').toLowerCase()}`];
                        const m = byId || byName;
                        if (m) return (<span className="ml-3">Orders: <span className="font-medium">{m.orderCount}</span>{m.unitsSold ? ` • Units: ${m.unitsSold}` : ''}</span>);
                        return null;
                      })()}
                    </div>
                  </div>

                  {(() => {
                    // Consider an item already "in top list" only if it's present in the local `top` state.
                    // This lets admins add any server-canonical items into their curated list as well.
                    const existsLocally = top && Array.isArray(top) && top.some(x => String(x.id) === String(p.id));
                    return (
                      <button
                        onClick={(e) => { e.stopPropagation(); if (!existsLocally) addProduct(p); }}
                        disabled={existsLocally}
                        className={`w-full inline-flex items-center justify-center gap-2 px-4 py-2 ${existsLocally ? 'bg-slate-400 dark:bg-slate-600 text-white cursor-not-allowed' : 'bg-gradient-to-r from-indigo-600 to-purple-600 hover:from-indigo-700 hover:to-purple-700 text-white'} rounded-lg font-medium shadow-md hover:shadow-lg transform hover:-translate-y-0.5 transition-all duration-200`}
                      >
                        <FiPlus className="h-4 w-4" />
                        {existsLocally ? 'In Top List' : 'Add to Top List'}
                      </button>
                    );
                  })()}
                </div>
              ))}
            </div>
          ) : (
            <div className="bg-white dark:bg-slate-800 rounded-xl border border-slate-200 dark:border-slate-600 overflow-hidden">
              <div className="overflow-auto max-h-[600px] scrollbar-thin scrollbar-thumb-slate-300 dark:scrollbar-thumb-slate-600 scrollbar-track-transparent">
                <table className="w-full">
                  <thead className="bg-slate-50 dark:bg-slate-700/50 border-b border-slate-200 dark:border-slate-600">
                    <tr>
                      <th className="px-4 py-3 text-left text-xs font-medium text-slate-500 dark:text-slate-400 uppercase tracking-wider">Image</th>
                      <th className="px-4 py-3 text-left text-xs font-medium text-slate-500 dark:text-slate-400 uppercase tracking-wider">Product</th>
                      <th className="px-4 py-3 text-left text-xs font-medium text-slate-500 dark:text-slate-400 uppercase tracking-wider">Category</th>
                      <th className="px-4 py-3 text-left text-xs font-medium text-slate-500 dark:text-slate-400 uppercase tracking-wider">Price</th>
                      <th className="px-4 py-3 text-left text-xs font-medium text-slate-500 dark:text-slate-400 uppercase tracking-wider">Sales Score</th>
                      <th className="px-4 py-3 text-left text-xs font-medium text-slate-500 dark:text-slate-400 uppercase tracking-wider">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200 dark:divide-slate-600">
                    {(catalogLoading ? [] : filtered).map(p => (
                      <tr key={p.id} className="hover:bg-slate-50 dark:hover:bg-slate-700/30 transition-colors">
                        <td className="px-4 py-4">
                          <div className="w-12 h-12 rounded-lg overflow-hidden bg-slate-100 dark:bg-slate-600">
                            <img
                              src={p.images?.[0] || DEFAULT_PLACEHOLDER}
                              alt={p.name}
                              className="w-full h-full object-cover cursor-pointer hover:scale-105 transition-transform"
                              onClick={() => openPreview(p)}
                              onLoad={(e) => { try { console.debug('TopProducts (table): image loaded', p.id, e.target.src); } catch (err) {} }}
                              onError={(e) => { try { console.warn('TopProducts (table): image failed to load', p.id, e.target.src); e.target.src = DEFAULT_PLACEHOLDER; e.target.style.backgroundColor = '#e6edf3'; } catch (err) {} }}
                            />
                          </div>
                        </td>
                        <td className="px-4 py-4">
                          <div className="max-w-xs">
                            <div className="font-medium text-slate-900 dark:text-slate-100 truncate">
                              {p.name}
                            </div>
                          </div>
                        </td>
                        <td className="px-4 py-4">
                          <span className="px-2 py-1 bg-slate-100 dark:bg-slate-600 rounded-full text-xs font-medium text-slate-600 dark:text-slate-300">
                            {p.category || 'Uncategorized'}
                          </span>
                        </td>
                        <td className="px-4 py-4">
                          <span className="font-bold text-indigo-600 dark:text-indigo-400">
                            ₱{p.price}
                          </span>
                        </td>
                        <td className="px-4 py-4">
                          <span className="text-sm text-slate-600 dark:text-slate-400 font-medium">
                            {salesMetric(p)}
                          </span>
                        </td>
                        <td className="px-4 py-4">
                          {(() => {
                            const existsLocally = top && Array.isArray(top) && top.some(x => String(x.id) === String(p.id));
                            return (
                              <button
                                onClick={() => addProduct(p)}
                                disabled={existsLocally}
                                className={`inline-flex items-center gap-2 px-3 py-1 ${existsLocally ? 'bg-slate-400 dark:bg-slate-600 text-white cursor-not-allowed' : 'bg-gradient-to-r from-indigo-600 to-purple-600 hover:from-indigo-700 hover:to-purple-700 text-white'} rounded-lg font-medium text-sm shadow-md hover:shadow-lg transform hover:-translate-y-0.5 transition-all duration-200`}
                              >
                                <FiPlus className="h-3 w-3" />
                                {existsLocally ? 'In Top List' : 'Add'}
                              </button>
                            );
                          })()}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {(!catalogLoading && filtered.length === 0) && (
            <div className="text-center py-12">
              <FiSearch className="mx-auto h-16 w-16 text-slate-400 mb-4" />
              <h3 className="text-lg font-medium text-slate-900 dark:text-slate-100 mb-2">No products found</h3>
              <p className="text-slate-500 dark:text-slate-400">Try adjusting your search or filter criteria</p>
            </div>
          )}
        </section>

        {/* Top Products List Section */}
        <section className="xl:col-span-1 bg-white dark:bg-slate-800 rounded-2xl shadow-xl p-6 border border-gray-100 dark:border-slate-700 backdrop-blur-sm bg-opacity-95">
          <div className="flex items-center justify-between mb-6">
            <div className="flex items-center gap-3">
              <div className="p-2 bg-gradient-to-br from-emerald-400 to-green-500 rounded-lg shadow-lg">
                <FiBarChart2 className="text-white text-lg" />
              </div>
              <div>
                <h3 className="font-bold text-lg text-slate-900 dark:text-slate-100">Top Products</h3>
                <p className="text-sm text-slate-600 dark:text-slate-400">{top.length} of {maxItems} items</p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <div className={`w-3 h-3 rounded-full ${top.length > 0 ? 'bg-emerald-400 animate-pulse' : 'bg-slate-300'}`}></div>
            </div>
          </div>

          {/* Bulk Actions */}
          <div className="flex flex-wrap items-center gap-2 mb-4 p-3 bg-slate-50 dark:bg-slate-700/50 rounded-lg border border-slate-200 dark:border-slate-600">
            <button
              onClick={bulkToggleFeatured}
              disabled={selectedIds.length === 0}
              className="px-3 py-2 bg-amber-100 dark:bg-amber-900/30 text-amber-700 dark:text-amber-300 rounded-lg text-sm font-medium hover:bg-amber-200 dark:hover:bg-amber-900/50 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
            >
              ★ Toggle Featured
            </button>
            <button
              onClick={removeSelected}
              disabled={selectedIds.length === 0}
              className="px-3 py-2 bg-red-100 dark:bg-red-900/30 text-red-700 dark:text-red-300 rounded-lg text-sm font-medium hover:bg-red-200 dark:hover:bg-red-900/50 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
            >
              Remove Selected
            </button>
            <button
              onClick={clearAll}
              className="px-3 py-2 bg-red-100 dark:bg-red-900/30 text-red-700 dark:text-red-300 rounded-lg text-sm font-medium hover:bg-red-200 dark:hover:bg-red-900/50 transition-colors"
            >
              Clear All
            </button>
          </div>

          {/* Top Products List */}
          <div className="space-y-3 max-h-[500px] overflow-auto scrollbar-thin scrollbar-thumb-slate-300 dark:scrollbar-thumb-slate-600 scrollbar-track-transparent">
            {top.length === 0 ? (
              <div className="text-center py-8">
                <FiBarChart2 className="mx-auto h-12 w-12 text-slate-400 mb-3" />
                <h4 className="text-base font-medium text-slate-900 dark:text-slate-100 mb-2">No top products yet</h4>
                <p className="text-sm text-slate-500 dark:text-slate-400">
                  Use the Auto-seed button or add products from the catalog to get started
                </p>
              </div>
            ) : (
              top.map((p, idx) => (
                <div
                  key={p.id}
                  draggable
                  onDragStart={(e) => onDragStart(e, idx)}
                  onDragOver={(e) => onDragOver(e, idx)}
                  onDrop={(e) => onDrop(e, idx)}
                  className={`group flex items-center gap-4 p-4 border border-slate-200 dark:border-slate-600 rounded-xl transition-all duration-200 cursor-move hover:shadow-lg hover:border-indigo-300 dark:hover:border-indigo-500 ${
                    selectedIds.includes(p.id)
                      ? 'ring-2 ring-indigo-300 dark:ring-indigo-500 bg-indigo-50 dark:bg-indigo-900/20'
                      : 'bg-white dark:bg-slate-700 hover:bg-slate-50 dark:hover:bg-slate-600'
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <input
                      type="checkbox"
                      checked={selectedIds.includes(p.id)}
                      onChange={() => toggleSelect(p.id)}
                      className="w-4 h-4 text-indigo-600 bg-slate-100 border-slate-300 rounded focus:ring-indigo-500 dark:focus:ring-indigo-600 dark:ring-offset-slate-800 focus:ring-2 dark:bg-slate-700 dark:border-slate-600"
                    />
                    <div className="flex items-center justify-center w-8 h-8 bg-gradient-to-br from-indigo-500 to-purple-600 rounded-lg text-white font-bold text-sm">
                      {p.rank}
                    </div>
                  </div>

                  <div className="flex-1 min-w-0">
                    {p.featured && (
                      <div className="flex items-center gap-1 mb-1">
                        <FiStar className="h-3 w-3 text-amber-500 fill-current" />
                        <span className="text-xs font-medium text-amber-600 dark:text-amber-400">Featured</span>
                      </div>
                    )}
                    <h4 className="font-medium text-slate-900 dark:text-slate-100 truncate">{p.name}</h4>
                    <p className="text-sm text-slate-600 dark:text-slate-400">₱{p.price}</p>
                    <p className="text-xs text-slate-500 dark:text-slate-400">Orders: <span className="font-medium">{(serverTopMetrics && serverTopMetrics[String(p.id)] && serverTopMetrics[String(p.id)].orderCount) ?? (p.orderCount ?? 0)}</span>{(serverTopMetrics && serverTopMetrics[String(p.id)] && serverTopMetrics[String(p.id)].unitsSold) || p.unitsSold ? ` • Units: ${((serverTopMetrics && serverTopMetrics[String(p.id)] && serverTopMetrics[String(p.id)].unitsSold) ?? p.unitsSold ?? 0)}` : ''}</p>
                  </div>

                  <div className="flex items-center gap-1">
                    <button
                      title="Move up"
                      onClick={() => move(idx, Math.max(0, idx-1))}
                      className="p-2 text-slate-400 hover:text-slate-600 dark:text-slate-500 dark:hover:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700 rounded-lg transition-colors"
                    >
                      <FiSettings className="h-4 w-4" />
                    </button>
                    <button
                      onClick={() => toggleFeatured(p.id)}
                      className={`p-2 rounded-lg transition-colors ${
                        p.featured
                          ? 'text-amber-500 hover:text-amber-600 hover:bg-amber-50 dark:hover:bg-amber-900/30'
                          : 'text-slate-400 hover:text-amber-500 hover:bg-slate-100 dark:hover:bg-slate-700'
                      }`}
                    >
                      <FiStar className={`${p.featured ? 'fill-current' : ''} h-4 w-4`} />
                    </button>
                    <button
                      onClick={() => remove(p.id)}
                      className="p-2 text-slate-400 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-900/30 rounded-lg transition-colors"
                    >
                      <FiTrash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </section>
      </div>

      {/* Product Preview Modal */}
      {showPreview && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50 animate-in fade-in duration-300">
          <div className="bg-white dark:bg-slate-800 rounded-2xl shadow-2xl max-w-2xl w-full max-h-[90vh] overflow-auto animate-in zoom-in-95 duration-300">
            <div className="relative">
              <button
                onClick={closePreview}
                className="absolute top-4 right-4 z-10 p-2 bg-black bg-opacity-50 hover:bg-opacity-70 text-white rounded-full transition-colors"
              >
                <FiX className="h-5 w-5" />
              </button>
              <div className="aspect-video bg-slate-100 dark:bg-slate-700 rounded-t-2xl overflow-hidden">
                <img
                  src={showPreview.images?.[0] || DEFAULT_PLACEHOLDER}
                  alt={showPreview.name}
                  className="w-full h-full object-cover"
                  onLoad={(e) => { try { console.debug('TopProducts: preview image loaded', showPreview.id || showPreview._id, e.target.src); } catch (err) {} }}
                  onError={(e) => { try { console.warn('TopProducts: preview image failed to load', showPreview.id || showPreview._id, e.target.src); e.target.src = DEFAULT_PLACEHOLDER; e.target.style.backgroundColor = '#e6edf3'; } catch (err) {} }}
                />
              </div>
            </div>

            <div className="p-6 space-y-4">
              <div>
                <h2 className="text-2xl font-bold text-slate-900 dark:text-slate-100 mb-2">
                  {showPreview.name}
                </h2>
                <div className="flex items-center gap-4 text-lg">
                  <span className="font-bold text-indigo-600 dark:text-indigo-400">
                    ₱{showPreview.price}
                  </span>
                  <span className="px-3 py-1 bg-slate-100 dark:bg-slate-600 rounded-full text-sm font-medium text-slate-600 dark:text-slate-300">
                    {showPreview.category || 'Uncategorized'}
                  </span>
                </div>
              </div>

              {showPreview.description && (
                <div>
                  <h3 className="font-semibold text-slate-900 dark:text-slate-100 mb-2">Description</h3>
                  <p className="text-slate-600 dark:text-slate-400 leading-relaxed">
                    {showPreview.description}
                  </p>
                </div>
              )}

              <div className="grid grid-cols-2 gap-4 text-sm">
                <div className="bg-slate-50 dark:bg-slate-700/50 p-3 rounded-lg">
                  <div className="font-medium text-slate-900 dark:text-slate-100">Sales Score</div>
                  <div className="text-slate-600 dark:text-slate-400">{salesMetric(showPreview)}</div>
                </div>
                <div className="bg-slate-50 dark:bg-slate-700/50 p-3 rounded-lg">
                  <div className="font-medium text-slate-900 dark:text-slate-100">Rating</div>
                  <div className="text-slate-600 dark:text-slate-400">
                    {showPreview.rating ? `${showPreview.rating}/5` : 'Not rated'}
                  </div>
                </div>
              </div>

              <div className="flex gap-3 pt-4">
                <button
                  onClick={() => {
                    addProduct(showPreview);
                    closePreview();
                  }}
                  className="flex-1 inline-flex items-center justify-center gap-2 px-6 py-3 bg-gradient-to-r from-indigo-600 to-purple-600 hover:from-indigo-700 hover:to-purple-700 text-white rounded-lg font-medium shadow-lg hover:shadow-xl transform hover:-translate-y-0.5 transition-all duration-200"
                >
                  <FiPlus className="h-5 w-5" />
                  Add to Top List
                </button>
                <button
                  onClick={closePreview}
                  className="px-6 py-3 border border-slate-300 dark:border-slate-600 rounded-lg bg-white dark:bg-slate-700 hover:bg-slate-50 dark:hover:bg-slate-600 text-slate-700 dark:text-slate-300 font-medium transition-colors"
                >
                  Close
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      <Toasts toasts={toasts} onClose={(id) => setToasts(prev => prev.filter(t => t.id !== id))} />
    </div>
  );
}
