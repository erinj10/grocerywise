import React, { useEffect, useState } from 'react';
import { io as socketClient } from 'socket.io-client';
import { Link } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { useAuth } from '../../context/AuthContext.jsx';
import Box from '@mui/material/Box';
import Tabs from '@mui/material/Tabs';
import Tab from '@mui/material/Tab';
import Typography from '@mui/material/Typography';
import Paper from '@mui/material/Paper';
import { FaSearch, FaFilter, FaShoppingBag, FaTruck, FaCheckCircle, FaTimesCircle, FaUndoAlt, FaSortAmountDown } from 'react-icons/fa';
import { MdKeyboardArrowDown, MdKeyboardArrowUp } from 'react-icons/md';

function TabPanel(props) {
    const { children, value, index, ...other } = props;
    return (
        <div role="tabpanel" hidden={value !== index} {...other}>
            {value === index && (
                <Box sx={{ p: 2 }}>
                    <Typography component="div">{children}</Typography>
                </Box>
            )}
        </div>
    );
}

const MyPurchase = () => {
    const [value, setValue] = React.useState(0);
    const [orders, setOrders] = useState([]);
    const [loading, setLoading] = useState(false);
    const [query, setQuery] = useState('');
    const [statusFilter, setStatusFilter] = useState('All');
    const [sortBy, setSortBy] = useState('date');
    const [sortOrder, setSortOrder] = useState('desc');
    const [dateRange, setDateRange] = useState({ start: '', end: '' });
    const [page, setPage] = useState(0);
    const PAGE_SIZE = 6;
    const [expanded, setExpanded] = useState({});
    const base = import.meta.env.VITE_API_BASE || import.meta.env.VITE_API_URL || '';
    const { user } = useAuth();
    const handleChange = (e, newValue) => setValue(newValue);

    const tabs = [
        { label: 'All', icon: FaShoppingBag, status: 'all' },
        { label: 'To Pay', icon: FaTimesCircle, status: 'pending' },
        { label: 'To Ship', icon: FaTruck, status: 'processing' },
        { label: 'To Receive', icon: FaCheckCircle, status: 'shipped' },
        { label: 'Completed', icon: FaCheckCircle, status: 'delivered' },
        { label: 'Cancelled', icon: FaTimesCircle, status: 'cancelled' },
        { label: 'Return / Refund', icon: FaUndoAlt, status: 'return' }
    ];

    const getStatusIcon = (status) => {
        switch (status?.toLowerCase()) {
            case 'pending': return <FaTimesCircle className="text-yellow-500" />;
            case 'processing': return <FaTruck className="text-blue-500" />;
            case 'shipped': return <FaCheckCircle className="text-blue-500" />;
            case 'delivered': return <FaCheckCircle className="text-green-500" />;
            case 'cancelled': return <FaTimesCircle className="text-red-500" />;
            default: return <FaShoppingBag className="text-gray-500" />;
        }
    };

    const getProgressBar = (status) => {
        const steps = ['pending', 'processing', 'shipped', 'delivered'];
        const currentIndex = steps.indexOf(status?.toLowerCase());
        const progressSteps = ['To Pay', 'Processing', 'To Receive', 'Completed'];
        return (
            <div className="flex items-center space-x-2 mt-2">
                {steps.map((step, index) => (
                    <div key={step} className="flex flex-col items-center">
                        <div className={`w-3 h-3 rounded-full ${index <= currentIndex ? 'bg-blue-500' : 'bg-gray-300'}`}></div>
                        <span className="text-xs text-gray-500 mt-1">{progressSteps[index]}</span>
                        {index < steps.length - 1 && <div className={`w-8 h-0.5 mt-1 ${index < currentIndex ? 'bg-blue-500' : 'bg-gray-300'}`}></div>}
                    </div>
                ))}
            </div>
        );
    };

    useEffect(() => {
        let mounted = true;
        const fetchOrders = async () => {
            setLoading(true);
            try {
                // include Authorization header when an access token is available from AuthContext or localStorage
                const headers = {};
                try {
                    const token = user?.token || user?.accessToken || user?.accesstoken || (() => {
                        const raw = localStorage.getItem('app.user');
                        if (!raw) return null;
                        try { const parsed = JSON.parse(raw); return parsed?.token || parsed?.accessToken || parsed?.accesstoken || null; } catch { return null; }
                    })();
                    if (token) headers['Authorization'] = `Bearer ${token}`;
                } catch (e) { /* ignore parse errors */ }
                const res = await fetch((base || '') + '/api/orders', { credentials: 'include', headers });
                if (!mounted) return;
                if (!res.ok) {
                    setOrders([]);
                    setLoading(false);
                    return;
                }
                const d = await res.json();
                setOrders(d?.data || []);
            } catch (e) {
                console.error('Failed to fetch orders', e);
                setOrders([]);
            } finally {
                if (mounted) setLoading(false);
            }
        };
        fetchOrders();
        // realtime socket connection to receive order updates for orders already in the list
        let sock = null;
        try {
            const serverUrl = import.meta.env.VITE_API_BASE || import.meta.env.VITE_API_URL || 'http://localhost:8000';
            // if an access token is stored in localStorage (app.user), include it in the socket handshake
            let token = null;
            try {
                const raw = localStorage.getItem('app.user');
                if (raw) {
                    const parsed = JSON.parse(raw);
                    token = parsed?.token || parsed?.accessToken || parsed?.accesstoken || null;
                }
            } catch (e) { /* ignore parse errors */ }
            // include token via `auth` so server socket auth middleware can pick it up when cookies are not used
            const sockOpts = { transports: ['websocket'], withCredentials: true };
            if (token) sockOpts.auth = { token };
            sock = socketClient(serverUrl, sockOpts);
            sock.on('connect', () => {
                console.debug('connected to order realtime feed, socket id=', sock.id);
            });
            sock.on('connect_error', (err) => {
                console.warn('socket connect_error', err?.message || err);
            });
            sock.on('order:updated', (u) => {
                try {
                    setOrders(prev => {
                        // only update orders that are already in the user's list (we don't know other users' orders)
                        const idx = prev.findIndex(p => p._id === u._id || p.orderId === u.orderId || p.orderNumber === u.orderNumber);
                        if (idx === -1) return prev;
                        const copy = [...prev];
                        copy[idx] = { ...copy[idx], ...u };
                        return copy;
                    });
                } catch (e) { console.warn('Failed to apply order:updated', e); }
            });
            sock.on('order:created', (c) => {
                try {
                    // if user already has this order in the list, ignore; otherwise don't add unknown orders (safest)
                    setOrders(prev => {
                        if (prev.find(p => p._id === c._id || p.orderId === c.orderId || p.orderNumber === c.orderNumber)) return prev;
                        // Attempt to add only if this appears to belong to the current user (best-effort):
                        // If user already had orders, and shipping.name matches, add it; otherwise ignore.
                        if (prev.length > 0 && c.shippingAddress && c.shippingAddress.name) {
                            const match = prev.find(p => (p.shippingAddress?.name || '').toLowerCase() === (c.shippingAddress.name || '').toLowerCase());
                            if (!match) return prev; // don't add if not matching existing user name
                        }
                        return [c, ...prev];
                    });
                } catch (e) { console.warn('Failed to apply order:created', e); }
            });
        } catch (e) {
            // ignore socket connection errors
        }
        return () => { mounted = false; if (sock) try { sock.disconnect(); } catch (e) {} };
    // Re-run when the authenticated user changes so the socket is recreated with the right token
    }, [user]);

    const matchesTab = (o, tabStatus) => {
        if (!tabStatus || tabStatus === 'all') return true;
        const s = (o.orderStatus || '').toLowerCase();
        if (tabStatus === 'return') return ['return', 'returned', 'refund', 'refunded'].includes(s);
        return s === tabStatus;
    };

    // Derived and filtered orders
    const filteredOrders = orders.filter(o => {
        if (statusFilter !== 'All' && (o.orderStatus || '').toLowerCase() !== statusFilter.toLowerCase()) return false;
        if (query && query.trim().length) {
            const q = query.trim().toLowerCase();
            if (!((o.orderNumber || '').toLowerCase().includes(q) || (o.orderId || '').toLowerCase().includes(q) || (o.shippingAddress?.name || '').toLowerCase().includes(q))) return false;
        }
        if (dateRange.start && new Date(o.createdAt) < new Date(dateRange.start)) return false;
        if (dateRange.end && new Date(o.createdAt) > new Date(dateRange.end)) return false;
        return true;
    }).sort((a, b) => {
        let aVal, bVal;
        switch (sortBy) {
            case 'date': aVal = new Date(a.createdAt); bVal = new Date(b.createdAt); break;
            case 'amount': aVal = a.totalAmount || 0; bVal = b.totalAmount || 0; break;
            case 'status': aVal = a.orderStatus || ''; bVal = b.orderStatus || ''; break;
            default: return 0;
        }
        if (sortOrder === 'asc') return aVal > bVal ? 1 : -1;
        return aVal < bVal ? 1 : -1;
    });

    const pageCount = Math.max(1, Math.ceil(filteredOrders.length / PAGE_SIZE));
    const paged = filteredOrders.slice(page * PAGE_SIZE, (page + 1) * PAGE_SIZE);

    // Prepare per-tab order lists so JSX stays simple
    const tabsWithOrders = tabs.map(tab => ({
        ...tab,
        orders: tab.status === 'all' ? paged : filteredOrders.filter(o => matchesTab(o, tab.status))
    }));

    return (
        <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5 }}
            className="w-full max-w-7xl mx-auto p-4"
        >
            <motion.div
                initial={{ opacity: 0, y: -20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.5, delay: 0.1 }}
                className="bg-white rounded-xl shadow-lg p-6 mb-6"
            >
                <div className="flex flex-col lg:flex-row items-center gap-4 mb-6">
                    <div className="relative flex-1 w-full">
                        <FaSearch className="absolute left-3 top-3 text-gray-400" />
                        <input
                            placeholder="Search orders by number or customer name..."
                            value={query}
                            onChange={e => { setQuery(e.target.value); setPage(0); }}
                            className="w-full pl-10 pr-4 py-3 border border-gray-200 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all duration-200"
                        />
                    </div>
                    <div className="flex items-center gap-3 w-full lg:w-auto">
                        <select
                            value={statusFilter}
                            onChange={e => { setStatusFilter(e.target.value); setPage(0); }}
                            className="px-4 py-3 border border-gray-200 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all duration-200"
                        >
                            <option>All</option>
                            <option>pending</option>
                            <option>processing</option>
                            <option>shipped</option>
                            <option>delivered</option>
                            <option>cancelled</option>
                        </select>
                        <select
                            value={sortBy}
                            onChange={e => setSortBy(e.target.value)}
                            className="px-4 py-3 border border-gray-200 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                        >
                            <option value="date">Sort by Date</option>
                            <option value="amount">Sort by Amount</option>
                            <option value="status">Sort by Status</option>
                        </select>
                        <button
                            onClick={() => setSortOrder(sortOrder === 'asc' ? 'desc' : 'asc')}
                            className="p-3 border border-gray-200 rounded-lg hover:bg-gray-50 transition-colors"
                        >
                            <FaSortAmountDown className={`text-gray-600 ${sortOrder === 'desc' ? 'rotate-180' : ''} transition-transform`} />
                        </button>
                    </div>
                </div>
                <div className="flex gap-2 mb-4 overflow-x-auto">
                    <input
                        type="date"
                        placeholder="Start Date"
                        value={dateRange.start}
                        onChange={e => setDateRange(prev => ({ ...prev, start: e.target.value }))}
                        className="px-3 py-2 border border-gray-200 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                    />
                    <input
                        type="date"
                        placeholder="End Date"
                        value={dateRange.end}
                        onChange={e => setDateRange(prev => ({ ...prev, end: e.target.value }))}
                        className="px-3 py-2 border border-gray-200 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                    />
                </div>
                <Tabs value={value} onChange={handleChange} variant="scrollable" scrollButtons="auto" allowScrollButtonsMobile className="border-b border-gray-200">
                    {tabs.map((tab, i) => (
                        <Tab
                            key={tab.label}
                            icon={tab.icon}
                            label={tab.label}
                            id={`mypurchase-tab-${i}`}
                            aria-controls={`mypurchase-tabpanel-${i}`}
                            className="min-w-0 flex-shrink-0"
                        />
                    ))}
                </Tabs>
            </motion.div>

                {
                    // Show the currently selected tab's orders only (simpler and avoids complex JSX mapping)
                    (() => {
                        const current = tabsWithOrders[value] || tabsWithOrders[0];
                        const ordersForTab = current.orders || [];
                        return (
                            <motion.div initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -20 }} transition={{ duration: 0.3 }}>
                                <TabPanel value={value} index={value}>
                                    <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.4, delay: 0.1 }} className="bg-white rounded-xl shadow-lg p-6">
                                        <div className="flex items-center gap-3 mb-6">
                                            <current.icon className="text-blue-500 text-2xl" />
                                            <Typography variant="h5" className="font-semibold text-gray-800">{current.label}</Typography>
                                        </div>
                                        {ordersForTab && ordersForTab.length ? (
                                            <div className="space-y-4">
                                                {ordersForTab.map((o, index) => (
                                                    <motion.div key={o._id} initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -20 }} transition={{ duration: 0.3, delay: index * 0.1 }} className="bg-gradient-to-r from-white to-gray-50 border border-gray-200 rounded-xl p-6 hover:shadow-lg transition-all duration-300 cursor-pointer" whileHover={{ scale: 1.02 }}>
                                                        <div className="flex justify-between items-start gap-6">
                                                            <div className="flex-1">
                                                                <div className="flex items-center gap-3 mb-3">
                                                                    <FaShoppingBag className="text-blue-500" />
                                                                    <div>
                                                                        <div className="font-bold text-lg text-gray-800">Order {o.orderNumber || o.orderId || o._id}</div>
                                                                        <div className="text-sm text-gray-500">{new Date(o.createdAt).toLocaleString()}</div>
                                                                    </div>
                                                                </div>
                                                                {getProgressBar(o.orderStatus)}
                                                                <motion.div layout className="mt-4 space-y-3">
                                                                    {o.items && o.items.length > 0 ? (
                                                                        <motion.div layout>
                                                                            {(expanded[o._id] ? o.items : o.items.slice(0, 3)).map((it, itemIndex) => (
                                                                                <motion.div key={it.productId || it.name} initial={{ opacity: 0, x: -20 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: 20 }} transition={{ duration: 0.2, delay: itemIndex * 0.05 }} className="flex items-center gap-4 p-3 bg-white rounded-lg border border-gray-100">
                                                                                    <motion.img src={it.image || ''} alt={it.name} className="w-16 h-16 object-cover rounded-lg shadow-sm" whileHover={{ scale: 1.1 }} />
                                                                                    <div className="flex-1">
                                                                                        <Link to={`/product/${it.productId}`} className="text-base font-semibold text-blue-600 hover:text-blue-800 transition-colors">{it.name}</Link>
                                                                                        <div className="text-sm text-gray-500 mt-1">Qty: {it.qty} • {it.price ? `₱${it.price}` : '-'}</div>
                                                                                    </div>
                                                                                </motion.div>
                                                                            ))}
                                                                            {o.items.length > 3 && (
                                                                                <motion.button onClick={() => setExpanded(prev => ({ ...prev, [o._id]: !prev[o._id] }))} className="flex items-center gap-2 text-blue-600 hover:text-blue-800 transition-colors mt-3" whileHover={{ scale: 1.05 }} whileTap={{ scale: 0.95 }}>
                                                                                    {expanded[o._id] ? <MdKeyboardArrowUp /> : <MdKeyboardArrowDown />}
                                                                                    {expanded[o._id] ? 'Show less' : `Show all (${o.items.length})`}
                                                                                </motion.button>
                                                                            )}
                                                                        </motion.div>
                                                                    ) : (
                                                                        <div className="text-sm text-gray-500 italic">No items</div>
                                                                    )}
                                                                </motion.div>
                                                            </div>
                                                            <div className="text-right flex-shrink-0">
                                                                <div className="text-2xl font-bold text-green-600 mb-2">{o.totalAmount ? `₱${o.totalAmount}` : '-'}</div>
                                                                <div className="flex items-center gap-2 mb-3">
                                                                    {getStatusIcon(o.orderStatus)}
                                                                    <span className="text-sm font-medium text-gray-700 capitalize">{o.orderStatus || 'pending'}</span>
                                                                </div>
                                                                <motion.div whileHover={{ scale: 1.05 }} whileTap={{ scale: 0.95 }}>
                                                                    <div className="flex flex-col gap-2">
                                                                        <Link to={`/order/${o._id}`} className="inline-flex items-center gap-2 px-4 py-2 bg-blue-500 text-white rounded-lg hover:bg-blue-600 transition-colors font-medium">View Details</Link>
                                                                        {['pending', 'processing'].includes((o.orderStatus || '').toLowerCase()) && (
                                                                            <button
                                                                                onClick={async (e) => {
                                                                                    e.preventDefault();
                                                                                    const ok = window.confirm('Cancel this order? This action cannot be undone.');
                                                                                    if (!ok) return;
                                                                                    try {
                                                                                        const headers = { 'Content-Type': 'application/json' };
                                                                                        try {
                                                                                            const token = user?.token || user?.accessToken || (() => {
                                                                                                const raw = localStorage.getItem('app.user');
                                                                                                if (!raw) return null;
                                                                                                try { const parsed = JSON.parse(raw); return parsed?.token || parsed?.accessToken || null; } catch { return null; }
                                                                                            })();
                                                                                            if (token) headers['Authorization'] = `Bearer ${token}`;
                                                                                        } catch (e) {}
                                                                                        const res = await fetch((base || '') + `/api/orders/${o._id}/cancel`, { method: 'PATCH', credentials: 'include', headers });
                                                                                        if (!res.ok) {
                                                                                            const err = await res.json().catch(() => null);
                                                                                            window.alert(err?.error || 'Failed to cancel order');
                                                                                            return;
                                                                                        }
                                                                                        const d = await res.json();
                                                                                        // update local orders list
                                                                                        setOrders(prev => prev.map(p => (p._id === d.data._id ? d.data : p)));
                                                                                        window.alert('Order cancelled');
                                                                                    } catch (err) {
                                                                                        console.error('Cancel request failed', err);
                                                                                        window.alert('Failed to cancel order');
                                                                                    }
                                                                                }
                                                                            }
                                                                            className="inline-flex items-center gap-2 px-4 py-2 bg-red-500 text-white rounded-lg hover:bg-red-600 transition-colors font-medium"
                                                                        >
                                                                            Cancel Order
                                                                        </button>
                                                                        )}
                                                                    </div>
                                                                </motion.div>
                                                            </div>
                                                        </div>
                                                    </motion.div>
                                                ))}
                                            </div>
                                        ) : (
                                            <motion.div initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }} className="text-center py-12">
                                                <current.icon className="mx-auto text-6xl text-gray-300 mb-4" />
                                                <Typography variant="body1" className="text-gray-500">Placeholder content for the "{current.label}" purchases view.</Typography>
                                            </motion.div>
                                        )}
                                    </motion.div>
                                </TabPanel>
                            </motion.div>
                        );
                    })()
                }
            {/* Enhanced pagination controls */}
            {value === 0 && filteredOrders.length > PAGE_SIZE && (
                <motion.div
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.3, delay: 0.2 }}
                    className="mt-8 flex items-center justify-center gap-2"
                >
                    <motion.button
                        onClick={() => setPage(p => Math.max(0, p-1))}
                        disabled={page === 0}
                        className="px-6 py-3 bg-white border border-gray-300 rounded-lg hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed transition-all duration-200 flex items-center gap-2 font-medium"
                        whileHover={{ scale: 1.05 }}
                        whileTap={{ scale: 0.95 }}
                    >
                        ← Previous
                    </motion.button>
                    <div className="flex items-center gap-2">
                        {Array.from({ length: pageCount }, (_, i) => (
                            <motion.button
                                key={i}
                                onClick={() => setPage(i)}
                                className={`px-4 py-3 rounded-lg font-medium transition-all duration-200 ${
                                    i === page
                                        ? 'bg-blue-500 text-white shadow-lg'
                                        : 'bg-white border border-gray-300 hover:bg-gray-50'
                                }`}
                                whileHover={{ scale: 1.1 }}
                                whileTap={{ scale: 0.9 }}
                            >
                                {i + 1}
                            </motion.button>
                        ))}
                    </div>
                    <motion.button
                        onClick={() => setPage(p => Math.min(pageCount - 1, p + 1))}
                        disabled={page === pageCount - 1}
                        className="px-6 py-3 bg-white border border-gray-300 rounded-lg hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed transition-all duration-200 flex items-center gap-2 font-medium"
                        whileHover={{ scale: 1.05 }}
                        whileTap={{ scale: 0.95 }}
                    >
                        Next →
                    </motion.button>
                </motion.div>
            )}
        </motion.div>
    );
};

export default MyPurchase;