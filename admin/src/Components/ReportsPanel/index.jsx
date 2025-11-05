import React, { useRef, useState, useMemo, useEffect } from 'react';
import { FiPrinter, FiDownload } from 'react-icons/fi';
import { getAdminOrders } from '../../utils/api';

// Product report data will be fetched from the server (mostViewedData, leastPurchasedData, masterlistData)

const ReportsPanel = () => {
  const [tab, setTab] = useState('sales');
  const [productTab, setProductTab] = useState('mostViewed');
  const printableRef = useRef(null);
  const [salesStart, setSalesStart] = useState(() => {
    // Default to all time to include all orders
    return '2020-01-01';
  });
  const [salesEnd, setSalesEnd] = useState(() => new Date().toISOString().slice(0, 10));
  // appliedRange controls when the report actually fetches data; users change the inputs and click Apply
  const [appliedStart, setAppliedStart] = useState(salesStart);
  const [appliedEnd, setAppliedEnd] = useState(salesEnd);
  const [productSearch, setProductSearch] = useState('');
  const [printAll, setPrintAll] = useState(false);
  // product report states (replace demo arrays)
  const [mostViewedData, setMostViewedData] = useState([]); // will hold top products by orders (server)
  const [leastPurchasedData, setLeastPurchasedData] = useState([]); // products with lowest sales (server)
  const [masterlistData, setMasterlistData] = useState([]); // full product list for masterlist
  const [loadingProducts, setLoadingProducts] = useState(false);
  const [orders, setOrders] = useState([]);
  const [loadingOrders, setLoadingOrders] = useState(false);
  const [ordersError, setOrdersError] = useState(null);
  const [salesPage, setSalesPage] = useState(0);
  const SALES_PER_PAGE = 5;
  // product tables pagination
  const [productPage, setProductPage] = useState(0);
  const PRODUCTS_PER_PAGE = 5;



  // Helper: compute an order's subtotal from items when available, otherwise fallback to totalAmount
  const computeOrderSubtotal = (order) => {
    try {
      if (Array.isArray(order.items) && order.items.length) {
        return order.items.reduce((sum, it) => {
          const price = Number(it.price || 0);
          const qty = Number(it.qty || 0);
          return sum + (isNaN(price) ? 0 : price) * (isNaN(qty) ? 0 : qty);
        }, 0);
      }
      return Number(order.totalAmount || 0) || 0;
    } catch (e) {
      return Number(order.totalAmount || 0) || 0;
    }
  };

  // Fetch orders from admin API (paginated) and store locally. Request server to filter by applied date range
  useEffect(() => {
    let mounted = true;
    async function fetchOrders() {
      setLoadingOrders(true);
      setOrdersError(null);
      const perPage = 200; // server allows up to 200 per request
      try {
        // request server to filter by the applied date range to ensure consistency with Orders view
        const first = await getAdminOrders({ page: 1, perPage, startDate: appliedStart, endDate: appliedEnd });
        if (!mounted) return;
        const all = Array.isArray(first?.data) ? [...first.data] : [];
        const total = Number(first?.total || 0);
        const pages = Math.max(1, Math.ceil(total / perPage));
        if (pages > 1) {
          const promises = [];
          for (let p = 2; p <= pages; p++) promises.push(getAdminOrders({ page: p, perPage, startDate: appliedStart, endDate: appliedEnd }));
          const rest = await Promise.all(promises);
          rest.forEach(r => {
            if (r && Array.isArray(r.data)) all.push(...r.data);
          });
        }
        if (mounted) setOrders(all);
      } catch (err) {
        console.warn('Failed to fetch admin orders for reports', err?.message || err);
        if (mounted) setOrdersError(err?.message || String(err));
      } finally {
        if (mounted) setLoadingOrders(false);
      }
    }

    fetchOrders();
    return () => { mounted = false; };
  }, [appliedStart, appliedEnd]);

  // Fetch product data for reports (most ordered, least purchased, masterlist)
  useEffect(() => {
    let mounted = true;
    const fetchProductsForReports = async () => {
      setLoadingProducts(true);
      try {
        const base = window?.__GW_API_BASE__ || import.meta.env.VITE_API_BASE || import.meta.env.VITE_API_URL || '';
        const token = (() => { try { return localStorage.getItem('admin.token'); } catch { return null; } })();
        const headers = {};
        if (token) headers.Authorization = `Bearer ${token}`;

        // 1) Most viewed (use top by orders as canonical metric)
        try {
          const topRes = await fetch(`${base}/api/product/top?metric=orders&limit=200`, { credentials: 'include', headers });
          if (topRes && topRes.ok) {
            const d = await topRes.json();
            if (d && Array.isArray(d.data)) {
              const mapped = d.data.map(p => ({ id: p._id || p.id, name: p.name || '', metric: p.orderCount || p.unitsSold || p.sales || 0 }));
              if (mounted) setMostViewedData(mapped);
            }
          }
        } catch (e) {
          console.warn('Failed to fetch top products for reports', e);
        }

        // 2) Full products list (masterlist + least purchased)
        try {
          const allRes = await fetch(`${base}/api/product/getProducts?page=1&perPage=1000`, { credentials: 'include', headers });
          if (allRes && allRes.ok) {
            const allJson = await allRes.json();
            if (allJson && Array.isArray(allJson.data)) {
              const products = allJson.data.map(p => ({ id: p.sku || p._id || p.id, name: p.name || '', stock: p.stock || 0, sales: p.sales || 0 }));
              if (mounted) {
                setMasterlistData(products);
                // least purchased: products with lowest sales first
                const least = [...products].sort((a,b) => (a.sales || 0) - (b.sales || 0)).slice(0, 200).map(p => ({ id: p.id, name: p.name, qty: p.sales || 0 }));
                setLeastPurchasedData(least);
              }
            }
          }
        } catch (e) {
          console.warn('Failed to fetch product list for reports', e);
        }

      } finally {
        if (mounted) setLoadingProducts(false);
      }
    };

    fetchProductsForReports();
    return () => { mounted = false; };
  }, []);

  const filteredSales = useMemo(() => {
    const start = new Date(appliedStart);
    const end = new Date(appliedEnd);
    end.setHours(23, 59, 59, 999);
    return orders.filter(o => {
      const d = o.createdAt ? new Date(o.createdAt) : null;
      if (!d) return false;
      return d >= start && d <= end;
    }).map(o => ({
      id: o._id || o.orderId || Math.random().toString(36).slice(2, 9),
      date: o.createdAt ? new Date(o.createdAt).toISOString().slice(0, 10) : '',
      order: o.orderNumber || o.orderId || (o._id || '').toString(),
      totalNumber: computeOrderSubtotal(o),
      total: `₱ ${computeOrderSubtotal(o).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
    })).sort((a, b) => new Date(b.date) - new Date(a.date)); // Sort by date descending
  }, [appliedStart, appliedEnd, orders]);

  // Pagination for sales table
  

  const paginatedSales = useMemo(() => {
    const start = salesPage * SALES_PER_PAGE;
    const end = start + SALES_PER_PAGE;
    return filteredSales.slice(start, end);
  }, [filteredSales, salesPage]);

  const totalSalesPages = Math.ceil(filteredSales.length / SALES_PER_PAGE);

  const mostViewedFiltered = useMemo(() => {
    const q = (productSearch || '').trim().toLowerCase();
    return mostViewedData.filter(p => (p.name || '').toLowerCase().includes(q)).slice(0, 200);
  }, [productSearch, mostViewedData]);

  const leastPurchasedFiltered = useMemo(() => {
    const q = (productSearch || '').trim().toLowerCase();
    return leastPurchasedData.filter(p => (p.name || '').toLowerCase().includes(q)).slice(0, 200);
  }, [productSearch, leastPurchasedData]);

  const masterlistFiltered = useMemo(() => {
    const q = (productSearch || '').trim().toLowerCase();
    return masterlistData.filter(p => (p.name || '').toLowerCase().includes(q) || (p.id || '').toLowerCase().includes(q));
  }, [productSearch, masterlistData]);

  // Reset product page when tab or search or source data changes
  useEffect(() => {
    setProductPage(0);
  }, [productTab, productSearch, mostViewedData, leastPurchasedData, masterlistData]);

  const paginatedMostViewed = useMemo(() => {
    const start = productPage * PRODUCTS_PER_PAGE;
    return mostViewedFiltered.slice(start, start + PRODUCTS_PER_PAGE);
  }, [mostViewedFiltered, productPage]);
  const totalMostViewedPages = Math.max(1, Math.ceil(mostViewedFiltered.length / PRODUCTS_PER_PAGE));

  const paginatedLeastPurchased = useMemo(() => {
    const start = productPage * PRODUCTS_PER_PAGE;
    return leastPurchasedFiltered.slice(start, start + PRODUCTS_PER_PAGE);
  }, [leastPurchasedFiltered, productPage]);
  const totalLeastPurchasedPages = Math.max(1, Math.ceil(leastPurchasedFiltered.length / PRODUCTS_PER_PAGE));

  const paginatedMasterlist = useMemo(() => {
    const start = productPage * PRODUCTS_PER_PAGE;
    return masterlistFiltered.slice(start, start + PRODUCTS_PER_PAGE);
  }, [masterlistFiltered, productPage]);
  const totalMasterlistPages = Math.max(1, Math.ceil(masterlistFiltered.length / PRODUCTS_PER_PAGE));

  const handlePrint = () => {
    // Print all data (ignore pagination). Toggle printAll so tables render full datasets,
    // then print and revert.
    setPrintAll(true);
    // Ensure DOM updates before printing
    requestAnimationFrame(() => {
      try {
        window.print();
      } finally {
        setPrintAll(false);
      }
    });
  };

  const handlePrintAll = () => {
    // Temporarily enable a mode that renders all report sections, then print.
    setPrintAll(true);
    // Ensure DOM updates before printing
    requestAnimationFrame(() => {
      try {
        window.print();
      } finally {
        // Revert the UI back after print dialog closes (or immediately after calling)
        setPrintAll(false);
      }
    });
  };

  const csvEscape = (v) => {
    if (v == null) return '';
    const s = String(v).replace(/"/g, '""');
    return `"${s}"`;
  };

  const handleExport = () => {
    let headers = [];
    let rows = [];

    if (tab === 'sales') {
      headers = ['Date', 'Order', 'Total'];
      rows = filteredSales.map(s => [s.date, s.order, s.total]);

    } else if (tab === 'product') {
      if (productTab === 'mostViewed') {
        headers = ['Product', 'Metric'];
        rows = mostViewedFiltered.map(p => [p.name, p.metric || 0]);
      } else if (productTab === 'leastPurchased') {
        headers = ['Product', 'QtyPurchased'];
        rows = leastPurchasedFiltered.map(p => [p.name, p.qty || 0]);
      } else {
        headers = ['SKU', 'Product', 'Stock', 'Status'];
        rows = masterlistFiltered.map(p => [p.id, p.name, p.stock, p.stock === 0 ? 'Out' : p.stock < 10 ? 'Low' : 'OK']);
      }
    }

    const csv = [headers.join(',')].concat(rows.map(r => r.map(csvEscape).join(','))).join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${tab === 'sales' ? 'sales-report' : 'product-report'}-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="p-4 bg-white dark:bg-slate-800 rounded-md shadow-sm">
      <div className="flex items-center justify-between mb-3">
        <div>
          <h4 className="font-semibold">Reports</h4>
          <p className="text-xs text-gray-500 dark:text-slate-400">Generate printable sales & product reports</p>
        </div>

        <div className="flex items-center gap-2">
          <button onClick={handlePrint} className="inline-flex items-center gap-2 bg-white dark:bg-slate-700 border border-gray-200 dark:border-slate-600 px-3 py-1 rounded text-sm text-slate-800 dark:text-slate-200">
            <FiPrinter className="w-4 h-4" /> Print
          </button>
          <button onClick={handlePrintAll} className="inline-flex items-center gap-2 bg-white dark:bg-slate-700 border border-gray-200 dark:border-slate-600 px-3 py-1 rounded text-sm text-slate-800 dark:text-slate-200">
            <FiPrinter className="w-4 h-4" /> Print All
          </button>
          <button onClick={handleExport} className="inline-flex items-center gap-2 bg-indigo-600 text-white px-3 py-1 rounded text-sm">
            <FiDownload className="w-4 h-4" /> Export
          </button>
        </div>
      </div>

      {/* Print styles: keep them local to this component via global style tag */}
      <style>{`
        @media print {
          body * { visibility: hidden; }
          #printable, #printable * { visibility: visible; }
          #printable { position: absolute; left: 0; top: 0; width: 100%; }
          .no-print { display: none !important; }
        }
      `}</style>

  <div id="printable" ref={printableRef} className="bg-white dark:bg-slate-800 p-3">
        <div className="mb-4 print:block hidden">
          <div className="text-center">
            <div className="font-bold text-lg">GroceryWise - Report</div>
            <div className="text-xs text-gray-600">Generated: {new Date().toLocaleString()}</div>
          </div>
          <hr className="my-2" />
        </div>
        <div className="mb-4">
            <div className="flex items-center gap-3">
            <button onClick={() => setTab('sales')} className={`px-3 py-1 rounded ${tab === 'sales' ? 'bg-indigo-600 text-white' : 'bg-gray-100 text-gray-700 dark:bg-slate-700 dark:text-slate-200'}`}>Sales report</button>
            <button onClick={() => setTab('product')} className={`px-3 py-1 rounded ${tab === 'product' ? 'bg-indigo-600 text-white' : 'bg-gray-100 text-gray-700 dark:bg-slate-700 dark:text-slate-200'}`}>Product reports</button>
          </div>
        </div>

        {(tab === 'sales' || printAll) && (
          <div>
            <div className="mb-2 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
              <div className="flex items-center gap-2">
                <div className="text-sm text-gray-500">From</div>
                <input type="date" value={salesStart} onChange={(e) => setSalesStart(e.target.value)} className="border rounded px-2 py-1 text-sm" />
                <div className="text-sm text-gray-500">To</div>
                <input type="date" value={salesEnd} onChange={(e) => setSalesEnd(e.target.value)} className="border rounded px-2 py-1 text-sm" />
                <button
                  onClick={() => { setAppliedStart(salesStart); setAppliedEnd(salesEnd); setSalesPage(0); }}
                  className={`ml-2 px-3 py-1 rounded text-sm ${loadingOrders ? 'bg-gray-300 text-gray-600 cursor-not-allowed' : 'bg-indigo-600 text-white'}`}
                  disabled={loadingOrders}
                >
                  Apply
                </button>
              </div>

              <div className="text-right">
                <div className="text-sm text-gray-500">Total Sales</div>
                <div className="text-2xl font-bold">
                  ₱ {(filteredSales.reduce((sum, sale) => {
                    const amount = Number(sale.totalNumber || 0);
                    return sum + (isNaN(amount) ? 0 : amount);
                  }, 0)).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                </div>
                <div className="text-xs text-gray-400">
                  {filteredSales.length} orders in period • Page {salesPage + 1} of {totalSalesPages}
                </div>
              </div>
            </div>

            <div className="overflow-x-auto border rounded">
              <table className="w-full text-left text-sm">
                <thead className="bg-gray-50 dark:bg-slate-700">
                  <tr>
                    <th className="px-3 py-2 text-slate-900 dark:text-slate-100">Date</th>
                    <th className="px-3 py-2 text-slate-900 dark:text-slate-100">Order</th>
                    <th className="px-3 py-2 text-slate-900 dark:text-slate-100">Total</th>
                  </tr>
                </thead>
                <tbody>
                    {(printAll ? filteredSales : paginatedSales).map(s => (
                    <tr key={s.id} className="border-t">
                      <td className="px-3 py-2">{s.date}</td>
                      <td className="px-3 py-2">{s.order}</td>
                      <td className="px-3 py-2">{s.total}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {totalSalesPages > 1 && (
              <div className="no-print mt-4 flex justify-center items-center gap-2">
                <button
                  onClick={() => setSalesPage(p => Math.max(0, p - 1))}
                  disabled={salesPage === 0}
                  className="px-3 py-1 bg-gray-100 dark:bg-slate-700 text-gray-700 dark:text-slate-200 rounded disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  Previous
                </button>
                <span className="text-sm text-gray-500 dark:text-slate-400">
                  Page {salesPage + 1} of {totalSalesPages}
                </span>
                <button
                  onClick={() => setSalesPage(p => Math.min(totalSalesPages - 1, p + 1))}
                  disabled={salesPage === totalSalesPages - 1}
                  className="px-3 py-1 bg-gray-100 dark:bg-slate-700 text-gray-700 dark:text-slate-200 rounded disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  Next
                </button>
              </div>
            )}
          </div>
        )}

        {(tab === 'product' || printAll) && (
          <div>
            <div className="mb-3 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <button onClick={() => setProductTab('mostViewed')} className={`px-3 py-1 rounded ${productTab === 'mostViewed' ? 'bg-indigo-600 text-white' : 'bg-gray-100 text-gray-700'}`}>Most viewed</button>
                <button onClick={() => setProductTab('leastPurchased')} className={`px-3 py-1 rounded ${productTab === 'leastPurchased' ? 'bg-indigo-600 text-white' : 'bg-gray-100 text-gray-700'}`}>Least purchased</button>
                <button onClick={() => setProductTab('masterlist')} className={`px-3 py-1 rounded ${productTab === 'masterlist' ? 'bg-indigo-600 text-white' : 'bg-gray-100 text-gray-700'}`}>Masterlist</button>
              </div>

              <div className="flex items-center gap-2">
                <input placeholder="Search products" value={productSearch} onChange={(e) => setProductSearch(e.target.value)} className="border rounded px-2 py-1 text-sm" />
                <button onClick={handleExport} className="px-3 py-1 bg-indigo-600 text-white rounded text-sm inline-flex items-center gap-2">Export CSV <FiDownload className="w-4 h-4" /></button>
              </div>
            </div>

            {productTab === 'mostViewed' && (
              <>
              <div className="overflow-x-auto border rounded dark:border-slate-600">
                <table className="w-full text-left text-sm">
                  <thead className="bg-gray-50 dark:bg-slate-700">
                    <tr>
                      <th className="px-3 py-2 text-slate-900 dark:text-slate-100">Product</th>
                      <th className="px-3 py-2 text-slate-900 dark:text-slate-100">Metric</th>
                    </tr>
                  </thead>
                  <tbody>
                    {((printAll ? mostViewedFiltered : paginatedMostViewed)).map(p => (
                      <tr key={p.id} className="border-t">
                        <td className="px-3 py-2 text-slate-900 dark:text-slate-100">{p.name}</td>
                        <td className="px-3 py-2 text-slate-900 dark:text-slate-100">{(p.metric || 0).toLocaleString()}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              {totalMostViewedPages > 1 && (
                <div className="no-print mt-3 flex justify-center items-center gap-2">
                  <button
                    onClick={() => setProductPage(p => Math.max(0, p - 1))}
                    disabled={productPage === 0}
                    className="px-3 py-1 bg-gray-100 dark:bg-slate-700 text-gray-700 dark:text-slate-200 rounded disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    Previous
                  </button>
                  <span className="text-sm text-gray-500 dark:text-slate-400">Page {productPage + 1} of {totalMostViewedPages}</span>
                  <button
                    onClick={() => setProductPage(p => Math.min(totalMostViewedPages - 1, p + 1))}
                    disabled={productPage === totalMostViewedPages - 1}
                    className="px-3 py-1 bg-gray-100 dark:bg-slate-700 text-gray-700 dark:text-slate-200 rounded disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    Next
                  </button>
                </div>
              )}
              </>
            )}

            {productTab === 'leastPurchased' && (
              <>
              <div className="overflow-x-auto border rounded dark:border-slate-600">
                <table className="w-full text-left text-sm">
                  <thead className="bg-gray-50 dark:bg-slate-700">
                    <tr>
                      <th className="px-3 py-2 text-slate-900 dark:text-slate-100">Product</th>
                      <th className="px-3 py-2 text-slate-900 dark:text-slate-100">Qty Purchased</th>
                    </tr>
                  </thead>
                  <tbody>
                    {((printAll ? leastPurchasedFiltered : paginatedLeastPurchased)).map(p => (
                      <tr key={p.id} className="border-t">
                        <td className="px-3 py-2 text-slate-900 dark:text-slate-100">{p.name}</td>
                        <td className="px-3 py-2 text-slate-900 dark:text-slate-100">{p.qty || 0}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              {totalLeastPurchasedPages > 1 && (
                <div className="no-print mt-3 flex justify-center items-center gap-2">
                  <button
                    onClick={() => setProductPage(p => Math.max(0, p - 1))}
                    disabled={productPage === 0}
                    className="px-3 py-1 bg-gray-100 dark:bg-slate-700 text-gray-700 dark:text-slate-200 rounded disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    Previous
                  </button>
                  <span className="text-sm text-gray-500 dark:text-slate-400">Page {productPage + 1} of {totalLeastPurchasedPages}</span>
                  <button
                    onClick={() => setProductPage(p => Math.min(totalLeastPurchasedPages - 1, p + 1))}
                    disabled={productPage === totalLeastPurchasedPages - 1}
                    className="px-3 py-1 bg-gray-100 dark:bg-slate-700 text-gray-700 dark:text-slate-200 rounded disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    Next
                  </button>
                </div>
              )}
              </>
            )}

            {productTab === 'masterlist' && (
              <>
              <div className="overflow-x-auto border rounded dark:border-slate-600">
                <table className="w-full text-left text-sm">
                  <thead className="bg-gray-50 dark:bg-slate-700">
                    <tr>
                      <th className="px-3 py-2 text-slate-900 dark:text-slate-100">SKU</th>
                      <th className="px-3 py-2 text-slate-900 dark:text-slate-100">Product</th>
                      <th className="px-3 py-2 text-slate-900 dark:text-slate-100">Stock</th>
                      <th className="px-3 py-2 text-slate-900 dark:text-slate-100">Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {((printAll ? masterlistFiltered : paginatedMasterlist)).map(p => (
                      <tr key={p.id} className="border-t">
                        <td className="px-3 py-2 text-slate-900 dark:text-slate-100">{p.id}</td>
                        <td className="px-3 py-2 text-slate-900 dark:text-slate-100">{p.name}</td>
                        <td className="px-3 py-2 text-slate-900 dark:text-slate-100">{p.stock}</td>
                        <td className="px-3 py-2">
                          <span className={`px-2 py-1 rounded text-xs ${p.stock === 0 ? 'bg-red-100 text-red-700 dark:bg-red-900 dark:text-red-300' : p.stock < 10 ? 'bg-yellow-100 text-yellow-800 dark:bg-yellow-900 dark:text-yellow-300' : 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900 dark:text-emerald-300'}`}>
                            {p.stock === 0 ? 'Out' : p.stock < 10 ? 'Low' : 'OK'}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              {totalMasterlistPages > 1 && (
                <div className="no-print mt-3 flex justify-center items-center gap-2">
                  <button
                    onClick={() => setProductPage(p => Math.max(0, p - 1))}
                    disabled={productPage === 0}
                    className="px-3 py-1 bg-gray-100 dark:bg-slate-700 text-gray-700 dark:text-slate-200 rounded disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    Previous
                  </button>
                  <span className="text-sm text-gray-500 dark:text-slate-400">Page {productPage + 1} of {totalMasterlistPages}</span>
                  <button
                    onClick={() => setProductPage(p => Math.min(totalMasterlistPages - 1, p + 1))}
                    disabled={productPage === totalMasterlistPages - 1}
                    className="px-3 py-1 bg-gray-100 dark:bg-slate-700 text-gray-700 dark:text-slate-200 rounded disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    Next
                  </button>
                </div>
              )}
              </>
            )}
          </div>
        )}
      </div>
    </div>
  );
};

export default ReportsPanel;
