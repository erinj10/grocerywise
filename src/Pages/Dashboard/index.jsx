import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Line } from 'react-chartjs-2';
import { Chart as ChartJS, LineElement, CategoryScale, LinearScale, PointElement, Tooltip, Legend, ArcElement, Filler } from 'chart.js';
import Paper from '@mui/material/Paper';
import Grid from '@mui/material/Grid';
import Typography from '@mui/material/Typography';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import IconButton from '@mui/material/IconButton';
import Snackbar from '@mui/material/Snackbar';
import Alert from '@mui/material/Alert';
import TextField from '@mui/material/TextField';
import Divider from '@mui/material/Divider';
import List from '@mui/material/List';
import ListItem from '@mui/material/ListItem';
import ListItemText from '@mui/material/ListItemText';
import ListItemSecondaryAction from '@mui/material/ListItemSecondaryAction';
import Checkbox from '@mui/material/Checkbox';
import Tabs from '@mui/material/Tabs';
import Tab from '@mui/material/Tab';
import DeleteIcon from '@mui/icons-material/Delete';
import AddIcon from '@mui/icons-material/Add';
import { FaPesoSign } from 'react-icons/fa6';

import Overview from './Overview';
import SHOP_CATEGORY_DATA from '../../data/shopCategories';
import PRODUCT_CATALOG from '../../data/productCatalog';
import RecentTransactions from './RecentTransactions';
import RecentTransactionsTable from './RecentTransactionsTable';
import { useAuth } from '../../context/AuthContext.jsx';
import { useNavigate } from 'react-router-dom';
import BudgetPlanner from './BudgetPlanner';
import SmartInsights from './SmartInsights';
// AddTransactionPanel removed: transactions are created automatically by orders

ChartJS.register(LineElement, CategoryScale, LinearScale, PointElement, Tooltip, Legend, ArcElement, Filler);

const Dashboard = () => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [panel, setPanel] = useState('overview');
  const [loadingDashboard, setLoadingDashboard] = useState(true);
  const [budgetTotal, setBudgetTotal] = useState(200);
  // budgetSpent is derived from transactions (sum of orders placed in the current month)
  const [groceryList, setGroceryList] = useState([]);
  const [completedOrders, setCompletedOrders] = useState([]);
  const [loadingOrders, setLoadingOrders] = useState(false);
  const [ordersPage, setOrdersPage] = useState(0);
  const [ordersSearch, setOrdersSearch] = useState('');
  const [ordersDateFilter, setOrdersDateFilter] = useState(() => {
    const now = new Date();
    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
  });
  const ORDERS_PER_PAGE = 5;
  // use shared PRODUCT_CATALOG from src/data/productCatalog
  // prefer canonical shop categories when available (as full objects); fallback to product catalog categories
  const CATEGORIES = (SHOP_CATEGORY_DATA && SHOP_CATEGORY_DATA.length) ? SHOP_CATEGORY_DATA.map(c => c.name) : Array.from(new Set(PRODUCT_CATALOG.map(p => p.category)));
  // month selector for viewing past months (format: YYYY-MM)
  const now = new Date();
  const defaultMonth = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
  const [selectedMonth, setSelectedMonth] = useState(defaultMonth);
  const [newItem, setNewItem] = useState('');
  const [categories, setCategories] = useState([{ id: 1, name: 'Fruits & Vegetables', amount: 0 }, { id: 2, name: 'Meat & Seafood', amount: 0 }, { id: 3, name: 'Dairy & Eggs', amount: 0 }, { id: 4, name: 'Snacks & Drinks', amount: 0 }, { id: 5, name: 'Household Essentials', amount: 0 }, { id: 6, name: 'Others', amount: 0 }]);
  const [transactions, setTransactions] = useState([]);
  const [orders, setOrders] = useState([]);

  // Fetch dashboard data on mount
  useEffect(() => {
    const fetchDashboardData = async () => {
      if (!user) return;
      try {
        const base = import.meta.env.VITE_API_BASE || 'http://localhost:8000';
        const res = await fetch(`${base}/api/user/dashboard`, {
          credentials: 'include',
          headers: { 'Content-Type': 'application/json' }
        });
        if (res.ok) {
          const data = await res.json();
          const dd = data.data || {};
          setBudgetTotal(dd.budgetTotal || 200);
          setGroceryList(dd.groceryList || []);
          setSelectedMonth(dd.selectedMonth || defaultMonth);
          setCategories(dd.expenseCategories || categories);
          setTransactions(dd.transactions || []);
        }
      } catch (error) {
        console.error('Error fetching dashboard data:', error);
      } finally {
        setLoadingDashboard(false);
      }
    };
    fetchDashboardData();
  }, [user, defaultMonth]);

  const updateDashboardData = async (updates) => {
    if (!user) return;
    try {
      const base = import.meta.env.VITE_API_BASE || 'http://localhost:8000';
      const res = await fetch(`${base}/api/user/dashboard`, {
        method: 'PUT',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(updates)
      });
      if (!res.ok) console.error('Failed to update dashboard data');
    } catch (error) {
      console.error('Error updating dashboard data:', error);
    }
  };

  // When budgetTotal changes, notify and save
  useEffect(() => {
    if (!loadingDashboard) {
      updateDashboardData({ budgetTotal });
      try {
        window.dispatchEvent(new CustomEvent('budget-updated', { detail: { budgetTotal } }));
      } catch (e) { /* ignore */ }
    }
  }, [budgetTotal, loadingDashboard]);
  useEffect(() => {
    if (!loadingDashboard) {
      updateDashboardData({ groceryList });
      try { window.dispatchEvent(new CustomEvent('grocery-updated', { detail: { groceryList } })); } catch (_) { }
    }
  }, [groceryList, loadingDashboard]);

  // listen for grocery updates from other parts of the app (header/menu) in the same tab
  useEffect(() => {
    const onGroceryUpdated = (e) => {
      try {
        if (e && e.detail && Array.isArray(e.detail.groceryList)) {
          setGroceryList(e.detail.groceryList);
        }
      } catch (err) { /* ignore */ }
    };

    const onStorage = (ev) => {
      try {
        if (!ev || !ev.key) return;
        if (ev.key === 'app.groceryList') {
          try {
            const parsed = JSON.parse(ev.newValue || '[]');
            if (Array.isArray(parsed)) setGroceryList(parsed);
          } catch (err) { /* ignore invalid JSON */ }
        }
      } catch (err) { /* ignore */ }
    };

    // Listen for order status updates to refresh completed orders
    const onOrderUpdated = (e) => {
      if (e && e.detail && user) {
        // Refresh orders if an order was updated to completed
        const fetchCompletedOrders = async () => {
          try {
            const base = import.meta.env.VITE_API_BASE || 'http://localhost:8000';
            const res = await fetch(`${base}/api/orders`, {
              credentials: 'include',
              headers: { 'Content-Type': 'application/json' }
            });
            if (res.ok) {
              const data = await res.json();
              const orders = data.data || [];
              const completed = orders.filter(order => order.orderStatus === 'completed');
              setCompletedOrders(completed);
            }
          } catch (error) {
            console.error('Error refreshing completed orders:', error);
          }
        };
        fetchCompletedOrders();
      }
    };

    window.addEventListener('grocery-updated', onGroceryUpdated);
    window.addEventListener('storage', onStorage);
    window.addEventListener('order:updated', onOrderUpdated);
    return () => {
      window.removeEventListener('grocery-updated', onGroceryUpdated);
      window.removeEventListener('storage', onStorage);
      window.removeEventListener('order:updated', onOrderUpdated);
    };
  }, [user]);
  useEffect(() => {
    if (!loadingDashboard) updateDashboardData({ expenseCategories: categories });
  }, [categories, loadingDashboard]);
  useEffect(() => {
    if (!loadingDashboard) updateDashboardData({ transactions });
  }, [transactions, loadingDashboard]);
  useEffect(() => { localStorage.setItem('app.orders', JSON.stringify(orders)); }, [orders]); // orders might stay local for now
  useEffect(() => {
    // notify about likely budgetSpent changes (transactions changed)
    try {
      const budgetSpentEstimate = (() => {
        try {
          const [y, m] = (selectedMonth || defaultMonth).split('-').map(Number);
          const month = m - 1; const year = y;
          // Include both transactions and orders in budget calculation
          let total = transactions.reduce((s, t) => {
            if (!t || !t.date) return s;
            const d = new Date(t.date);
            if (d.getMonth() === month && d.getFullYear() === year) return s + (Number(t.amount) || 0);
            return s;
          }, 0);
          // Add order totals for the selected month
          total += orders.reduce((s, order) => {
            if (!order || !order.createdAt) return s;
            const d = new Date(order.createdAt);
            if (d.getMonth() === month && d.getFullYear() === year) return s + (Number(order.totalAmount) || 0);
            return s;
          }, 0);
          return total;
        } catch { return 0; }
      })();
      window.dispatchEvent(new CustomEvent('budget-updated', { detail: { budgetSpent: budgetSpentEstimate } }));
    } catch (e) { /* ignore */ }
  }, [transactions, orders, selectedMonth]);
  useEffect(() => {
    if (!loadingDashboard) updateDashboardData({ selectedMonth });
  }, [selectedMonth, loadingDashboard]);

  // Fetch completed orders from server
  useEffect(() => {
    const fetchCompletedOrders = async () => {
      if (!user) {
        setCompletedOrders([]);
        return;
      }
      setLoadingOrders(true);
      try {
        const base = import.meta.env.VITE_API_BASE || 'http://localhost:8000';
        const res = await fetch(`${base}/api/orders`, {
          credentials: 'include',
          headers: { 'Content-Type': 'application/json' }
        });
        if (res.ok) {
          const data = await res.json();
          const orders = data.data || [];
          // Include all orders for dashboard summary
          setCompletedOrders(orders);
          setOrders(orders);
        } else {
          console.error('Failed to fetch orders');
          setCompletedOrders([]);
          setOrders([]);
        }
      } catch (error) {
        console.error('Error fetching completed orders:', error);
        setCompletedOrders([]);
      } finally {
        setLoadingOrders(false);
      }
    };

    fetchCompletedOrders();
    // Set up polling for real-time updates every 30 seconds
    const interval = setInterval(fetchCompletedOrders, 30000);
    return () => clearInterval(interval);
  }, [user]);

  // migrate transactions on first load if fetched from server
  useEffect(() => {
    if (loadingDashboard) return;
    try {
      let changed = false;
      const migrated = (transactions || []).map((t) => {
        if (t.categoryId) return t; // already migrated
        if (t.category) {
          const found = categories.find(c => c.name === t.category);
          if (found) {
            changed = true;
            return { ...t, categoryId: found.id, categoryName: undefined };
          }
        }
        return t;
      });
      if (changed) setTransactions(migrated);
    } catch (e) { /* ignore */ }
  }, [transactions, categories, loadingDashboard]);

  // Auto-sync transaction categoryName based on product catalog and shop category parents.
  // This will attempt to map a transaction (especially those created from orders) to a parent category
  // like 'Fruits', 'Vegetable', 'Seafood', 'Drinks', etc. It will not overwrite transactions
  // that already have an explicit categoryId (manual assignment).
  useEffect(() => {
    try {
      if (!Array.isArray(transactions) || !Array.isArray(PRODUCT_CATALOG) || !Array.isArray(SHOP_CATEGORY_DATA)) return;
      const normalize = (s) => String(s || '').toLowerCase();

      const findParentForProduct = (prod) => {
        if (!prod) return null;
        const prodCat = normalize(prod.category || '');
        // 1) direct match: product category equals a shop category name
        for (const grp of SHOP_CATEGORY_DATA) {
          if (normalize(grp.name) === prodCat) return grp.name;
        }
        // 2) try matching product.name or keywords against items in shop categories
        const pname = normalize(prod.name || prod.title || '');
        const keywords = Array.isArray(prod.keywords) ? prod.keywords.map(k => normalize(k)) : [];
        for (const grp of SHOP_CATEGORY_DATA) {
          for (const item of grp.items || []) {
            const it = normalize(item);
            if (!it) continue;
            if (pname.includes(it) || prodCat.includes(it) || keywords.includes(it)) return grp.name;
          }
        }
        // 3) fallback: if product.category includes known words (e.g., 'fruit', 'vegetable', 'drink') map heuristically
        const heuristics = [
          { words: ['fruit', 'fruits', 'mango', 'apple', 'banana'], name: 'Fruits' },
          { words: ['vegetable', 'vegetables', 'carrot', 'lettuce', 'spinach'], name: 'Vegetable' },
          { words: ['seafood', 'shrimp', 'fish', 'salmon', 'tuna'], name: 'Seafood' },
          { words: ['meat', 'beef', 'pork', 'chicken'], name: 'Meat' },
          { words: ['drink', 'drinks', 'juice', 'tea', 'coffee', 'beverage'], name: 'Drinks' },
          { words: ['snack', 'chips', 'cookies', 'crackers'], name: 'Snacks' },
          { words: ['dairy', 'milk', 'cheese', 'yogurt', 'egg', 'eggs'], name: 'Dairy' },
        ];
        for (const h of heuristics) {
          for (const w of h.words) {
            if (pname.includes(w) || prodCat.includes(w) || keywords.includes(w)) return h.name;
          }
        }
        return prod.category || null;
      };

      let changed = false;
      const mapped = transactions.map((t) => {
        try {
          // preserve manual categoryId assignments
          if (t && t.categoryId) return t;
          // if transaction already has categoryName, we may still refresh it if we can find a better mapping
          // try to find product by productId or by matching desc to product name
          const prodId = t && (t.productId || t.productID || t.productId);
          let prod = null;
          if (prodId) prod = PRODUCT_CATALOG.find(p => (p.id === prodId || p._id === prodId || String(p.id) === String(prodId)));
          if (!prod && t && t.desc) {
            const desc = normalize(t.desc);
            prod = PRODUCT_CATALOG.find(p => {
              const name = normalize(p.name || p.title || '');
              if (!name) return false;
              return desc.includes(name) || (Array.isArray(p.keywords) && p.keywords.map(k => normalize(k)).some(k => desc.includes(k)));
            });
          }
          if (!prod) return t;
          const parent = findParentForProduct(prod) || (prod.category || null);
          if (!parent) return t;
          if (t.categoryName !== parent) {
            changed = true;
            return { ...t, categoryName: parent };
          }
          return t;
        } catch (e) { return t; }
      });
      if (changed) setTransactions(mapped);
    } catch (e) { /* ignore sync failures */ }
    // run when transactions or product catalog change
  }, [transactions, /* intentionally reference PRODUCT_CATALOG and SHOP_CATEGORY_DATA implicitly */ PRODUCT_CATALOG.length]);

  // compute spent from transactions and orders for selectedMonth (format YYYY-MM)
  const budgetSpent = useMemo(() => {
    try {
      const [y, m] = (selectedMonth || defaultMonth).split('-').map(Number);
      const month = m - 1; const year = y;
      // Include both transactions and orders in budget calculation
      let total = transactions.reduce((s, t) => {
        if (!t || !t.date) return s;
        const d = new Date(t.date);
        if (d.getMonth() === month && d.getFullYear() === year) return s + (Number(t.amount) || 0);
        return s;
      }, 0);
      // Add order totals for the selected month
      total += orders.reduce((s, order) => {
        if (!order || !order.createdAt) return s;
        const d = new Date(order.createdAt);
        if (d.getMonth() === month && d.getFullYear() === year) return s + (Number(order.totalAmount) || 0);
        return s;
      }, 0);
      return total;
    } catch (e) { return 0; }
  }, [transactions, orders, selectedMonth]);

  // Filter and paginate completed orders
  const filteredOrders = useMemo(() => {
    let filtered = completedOrders;

    // Apply search filter
    if (ordersSearch.trim()) {
      const search = ordersSearch.trim().toLowerCase();
      filtered = filtered.filter(order =>
        (order.orderNumber || '').toLowerCase().includes(search) ||
        (order._id || '').toLowerCase().includes(search) ||
        (order.shippingAddress?.name || '').toLowerCase().includes(search)
      );
    }

    // Apply date filter
    if (ordersDateFilter) {
      const [year, month] = ordersDateFilter.split('-').map(Number);
      filtered = filtered.filter(order => {
        if (!order.createdAt) return false;
        const orderDate = new Date(order.createdAt);
        return orderDate.getFullYear() === year && orderDate.getMonth() === (month - 1);
      });
    }

    // Sort by date (newest first)
    filtered.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));

    return filtered;
  }, [completedOrders, ordersSearch, ordersDateFilter]);

  const paginatedOrders = useMemo(() => {
    const start = ordersPage * ORDERS_PER_PAGE;
    const end = start + ORDERS_PER_PAGE;
    return filteredOrders.slice(start, end);
  }, [filteredOrders, ordersPage]);

  const totalOrderPages = Math.ceil(filteredOrders.length / ORDERS_PER_PAGE);

  const remaining = Math.max(0, budgetTotal - budgetSpent);
  const ratio = budgetTotal > 0 ? Math.min(1, budgetSpent / budgetTotal) : 0;

  // simple analytics derived from budget/grocery data
  const totalItems = groceryList.length;
  const completedItems = groceryList.filter(i => i.done).length;
  const estimatedTotal = groceryList.reduce((s, it) => s + ((Number(it.qty) || 0) * (Number(it.estimatedPrice) || 0)), 0);
  // create a small sample of last 7 days spend (split budgetSpent across 7 days for a mini-sparkline)
  const last7 = useMemo(() => {
    const base = Math.max(0, Math.round(budgetSpent / 7));
    const arr = new Array(7).fill(0).map((_, i) => Math.max(0, Math.round(base + (Math.sin(i) * 10))));
    return arr;
  }, [budgetSpent]);

  const addItem = () => {
    const txt = newItem.trim();
    if (!txt) return;
    setGroceryList((g) => [...g, { id: Date.now(), text: txt, done: false, qty: 1, estimatedPrice: 0 }]);
    setNewItem('');
  };

  // persist helper used by header; keep similar semantics (persist to localStorage and dispatch)
  const persistGrocery = (next) => {
    try {
      try { window.dispatchEvent(new CustomEvent('grocery-updated', { detail: { groceryList: next } })); } catch (_) { }
    } catch (err) { /* ignore */ }
    return next;
  };

  const addGrocery = (item) => {
    if (!item) return;
    setGroceryList((list) => {
      // merge-on-add: prefer matching by productId (item.productId) then by normalized text
      const normalize = (s) => String(s || '').trim().toLowerCase();
      const pid = item.productId || null;
      const txt = normalize(item.text || '');
      let merged = false;
      const next = list.map((i) => {
        if (pid && i.productId && i.productId === pid) {
          merged = true;
          return { ...i, qty: (Number(i.qty) || 0) + (Number(item.qty) || 0) };
        }
        if (!pid && normalize(i.text) === txt && txt) {
          merged = true;
          return { ...i, qty: (Number(i.qty) || 0) + (Number(item.qty) || 0) };
        }
        return i;
      });
      if (!merged) next.push(item);
      return persistGrocery(next);
    });
  };

  const updateGrocery = (id, patch) => setGroceryList((list) => persistGrocery(list.map((i) => i.id === id ? { ...i, ...patch } : i)));

  const removeGrocery = (id) => setGroceryList((list) => persistGrocery(list.filter((i) => i.id !== id)));

  const toggleDone = (id) => setGroceryList((g) => g.map(i => i.id === id ? { ...i, done: !i.done } : i));
  const removeItem = (id) => setGroceryList((g) => g.filter(i => i.id !== id));
  const clearCompleted = () => setGroceryList((g) => g.filter(i => !i.done));

  const resetBudget = () => { setBudgetTotalState(200); };


  // transaction/category handlers
  // add transaction and notify user; allow quick View to open transactions tab
  const [snackOpen, setSnackOpen] = useState(false);
  const [snackMsg, setSnackMsg] = useState('');
  const [lastAddedTxId, setLastAddedTxId] = useState(null);
  const handleAddTransaction = (tx) => {
    setTransactions((s) => [tx, ...s]);
    setLastAddedTxId(tx.id);
    setSnackMsg('Transaction added');
    setSnackOpen(true);
    // automatically switch to Recent Transactions so the user sees the new record
    setPanel('transactions');
    // clear lastAdded after 15s to avoid stale highlights
    setTimeout(() => setLastAddedTxId(null), 15000);
  };
  const handleEditTransaction = (id, patch) => setTransactions((s) => s.map(t => t.id === id ? { ...t, ...patch } : t));
  const handleDeleteTransaction = (id) => setTransactions((s) => s.filter(t => t.id !== id));

  const handleAddCategory = (cat) => setCategories((s) => [...s, cat]);
  const handleEditCategory = (id, patch) => {
    setCategories((s) => {
      const updated = s.map(c => c.id === id ? { ...c, ...patch } : c);
      // if name changed, update transactions' categoryName for that categoryId
      if (patch.name !== undefined) {
        setTransactions((txs) => txs.map(t => t.categoryId === id ? { ...t, categoryName: patch.name } : t));
      }
      return updated;
    });
  };

  const handleDeleteCategory = (id) => {
    setCategories((s) => s.filter(c => c.id !== id));
    // for existing transactions, remove categoryId but keep categoryName
    setTransactions((txs) => txs.map(t => t.categoryId === id ? { ...t, categoryId: null } : t));
  };

  return (
    <div className="container py-8">
      <Paper sx={{ p: 2, mb: 4, borderRadius: 2 }} elevation={1}>
        <div style={{ display: 'flex', gap: 12, alignItems: 'center' }}>
          <TextField label="Month" type="month" size="small" value={selectedMonth} onChange={(e) => setSelectedMonth(e.target.value)} />
          <Tabs value={panel} onChange={(_, v) => setPanel(v)} variant="scrollable" scrollButtons="auto" sx={{ flex: 1 }}>
            <Tab label="Overview" value="overview" />
            <Tab label="Recent Transactions" value="transactions" />
            <Tab label="Budget Planner" value="planner" />
            <Tab label="Smart Insights" value="insights" />
          </Tabs>
        </div>
      </Paper>

      {panel === 'overview' && (
        <Overview
          budgetTotal={budgetTotal}
          budgetSpent={budgetSpent}
          remaining={remaining}
          ratio={ratio}
          resetBudget={resetBudget}
          last7={last7}
          groceryList={groceryList}
          newItem={newItem}
          setNewItem={setNewItem}
          addItem={addItem}
          // pass catalog and grocery helpers so Overview can render picker like Header
          PRODUCT_CATALOG={PRODUCT_CATALOG}
          CATEGORIES={CATEGORIES}
          SHOP_CATEGORY_DATA={SHOP_CATEGORY_DATA}
          addGroceryFromPicker={addGrocery}
          updateGrocery={updateGrocery}
          removeGrocery={removeGrocery}
          toggleDone={toggleDone}
          removeItem={removeItem}
          clearCompleted={clearCompleted}
          totalItems={totalItems}
          completedItems={completedItems}
          estimatedTotal={estimatedTotal}
          setBudgetTotal={setBudgetTotal}
          categories={categories}
          transactions={transactions}
          orders={orders}
          selectedMonth={selectedMonth}
        />
      )}

      {panel === 'transactions' && (
        <div>
          {loadingOrders ? (
            <Paper sx={{
              p: 4,
              textAlign: 'center',
              background: 'linear-gradient(135deg, #f8fafc 0%, #f1f5f9 100%)',
              borderRadius: 3,
              border: '2px solid #e2e8f0'
            }}>
              <Typography variant="h6" sx={{ color: '#64748b', fontWeight: 600 }}>
                🔄 Loading your completed orders...
              </Typography>
              <Typography variant="body2" sx={{ color: '#94a3b8', mt: 1 }}>
                Please wait while we fetch your order history
              </Typography>
            </Paper>
          ) : completedOrders.length === 0 ? (
            <Paper sx={{
              p: 6,
              textAlign: 'center',
              background: 'linear-gradient(135deg, #fef7ed 0%, #fed7aa 50%, #fdba74 100%)',
              borderRadius: 3,
              border: '2px solid #f97316'
            }}>
              <Typography variant="h5" sx={{ color: '#ea580c', fontWeight: 700, mb: 2 }}>
                📦 No Completed Orders Yet
              </Typography>
              <Typography variant="body1" sx={{ color: '#9a3412', mb: 3 }}>
                Your completed orders will appear here once they are delivered.
              </Typography>
              <Button
                variant="contained"
                onClick={() => navigate('/productListing')}
                sx={{
                  background: 'linear-gradient(135deg, #f97316 0%, #ea580c 100%)',
                  color: 'white',
                  px: 4,
                  py: 1.5,
                  borderRadius: 2,
                  fontWeight: 600,
                  '&:hover': {
                    background: 'linear-gradient(135deg, #ea580c 0%, #dc2626 100%)',
                    transform: 'translateY(-2px)',
                    boxShadow: '0 10px 25px rgba(234, 88, 12, 0.3)'
                  }
                }}
              >
                Start Shopping
              </Button>
            </Paper>
          ) : (
            <div>
              {/* Summary Stats */}
              <Box sx={{ mb: 4 }}>
                <Paper sx={{
                  p: 3,
                  background: 'linear-gradient(135deg, #1e40af 0%, #3b82f6 100%)',
                  color: 'white',
                  borderRadius: 3,
                  boxShadow: '0 10px 40px rgba(59, 130, 246, 0.3)'
                }}>
                  <Grid container spacing={3} alignItems="center">
                    <Grid item xs={12} sm={6} md={3}>
                      <Box sx={{ textAlign: 'center' }}>
                        <Typography variant="h4" sx={{ fontWeight: 700, mb: 1 }}>
                          {completedOrders.length}
                        </Typography>
                        <Typography variant="body2" sx={{ opacity: 0.9 }}>
                          Total Orders
                        </Typography>
                      </Box>
                    </Grid>
                    <Grid item xs={12} sm={6} md={3}>
                      <Box sx={{ textAlign: 'center' }}>
                        <Typography variant="h4" sx={{ fontWeight: 700, mb: 1 }}>
                          ₱{completedOrders.reduce((sum, order) => sum + (order.totalAmount || 0), 0).toLocaleString()}
                        </Typography>
                        <Typography variant="body2" sx={{ opacity: 0.9 }}>
                          Total Spent
                        </Typography>
                      </Box>
                    </Grid>
                    <Grid item xs={12} sm={6} md={3}>
                      <Box sx={{ textAlign: 'center' }}>
                        <Typography variant="h4" sx={{ fontWeight: 700, mb: 1 }}>
                          {completedOrders.reduce((sum, order) => sum + (order.items || []).length, 0)}
                        </Typography>
                        <Typography variant="body2" sx={{ opacity: 0.9 }}>
                          Items Purchased
                        </Typography>
                      </Box>
                    </Grid>
                    <Grid item xs={12} sm={6} md={3}>
                      <Box sx={{ textAlign: 'center' }}>
                        <Typography variant="h4" sx={{ fontWeight: 700, mb: 1 }}>
                          ₱{(completedOrders.reduce((sum, order) => sum + (order.totalAmount || 0), 0) / Math.max(completedOrders.length, 1)).toLocaleString(undefined, { maximumFractionDigits: 0 })}
                        </Typography>
                        <Typography variant="body2" sx={{ opacity: 0.9 }}>
                          Avg. Order Value
                        </Typography>
                      </Box>
                    </Grid>
                  </Grid>
                </Paper>
              </Box>

              {/* Orders List */}
              <Paper sx={{
                borderRadius: 3,
                overflow: 'hidden',
                boxShadow: '0 10px 40px rgba(0,0,0,0.1)'
              }}>
                <Box sx={{
                  p: 3,
                  background: 'linear-gradient(135deg, #1e40af 0%, #3b82f6 100%)',
                  color: 'white'
                }}>
                  <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 2 }}>
                    <Box>
                      <Typography variant="h5" sx={{ fontWeight: 700, mb: 1 }}>
                          📦 Your Order History
                      </Typography>
                      <Typography variant="body2" sx={{ opacity: 0.9 }}>
                          Track your purchases and order status
                      </Typography>
                    </Box>
                    <Typography variant="body2" sx={{ opacity: 0.8 }}>
                      {filteredOrders.length} order{filteredOrders.length !== 1 ? 's' : ''} found
                    </Typography>
                  </Box>

                  {/* Search and Filter Controls */}
                  <Grid container spacing={2} sx={{ mt: 2 }}>
                    <Grid item xs={12} md={4}>
                      <TextField
                        fullWidth
                        size="small"
                        placeholder="Search orders..."
                        value={ordersSearch}
                        onChange={(e) => {
                          setOrdersSearch(e.target.value);
                          setOrdersPage(0);
                        }}
                        sx={{
                          '& .MuiOutlinedInput-root': {
                            backgroundColor: 'rgba(255,255,255,0.1)',
                            '& fieldset': { borderColor: 'rgba(255,255,255,0.3)' },
                            '&:hover fieldset': { borderColor: 'rgba(255,255,255,0.5)' },
                            '&.Mui-focused fieldset': { borderColor: 'white' }
                          },
                          '& .MuiOutlinedInput-input': { color: 'white' },
                          '& .MuiInputLabel-root': { color: 'rgba(255,255,255,0.7)' }
                        }}
                        InputProps={{
                          startAdornment: <Box sx={{ color: 'rgba(255,255,255,0.7)', mr: 1 }}>🔍</Box>
                        }}
                      />
                    </Grid>
                    <Grid item xs={12} md={4}>
                      <TextField
                        fullWidth
                        type="month"
                        size="small"
                        label="Filter by month"
                        value={ordersDateFilter}
                        onChange={(e) => {
                          setOrdersDateFilter(e.target.value);
                          setOrdersPage(0);
                        }}
                        sx={{
                          '& .MuiOutlinedInput-root': {
                            backgroundColor: 'rgba(255,255,255,0.1)',
                            '& fieldset': { borderColor: 'rgba(255,255,255,0.3)' },
                            '&:hover fieldset': { borderColor: 'rgba(255,255,255,0.5)' },
                            '&.Mui-focused fieldset': { borderColor: 'white' }
                          },
                          '& .MuiOutlinedInput-input': { color: 'white' },
                          '& .MuiInputLabel-root': { color: 'rgba(255,255,255,0.7)' }
                        }}
                      />
                    </Grid>
                    <Grid item xs={12} md={4}>
                      <Button
                        fullWidth
                        variant="outlined"
                        onClick={() => {
                          setOrdersSearch('');
                          setOrdersDateFilter(() => {
                            const now = new Date();
                            return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
                          });
                          setOrdersPage(0);
                        }}
                        sx={{
                          borderColor: 'rgba(255,255,255,0.5)',
                          color: 'white',
                          '&:hover': {
                            borderColor: 'white',
                            backgroundColor: 'rgba(255,255,255,0.1)'
                          }
                        }}
                      >
                        Clear Filters
                      </Button>
                    </Grid>
                  </Grid>
                </Box>

                <Box sx={{ p: 0 }}>
                  {paginatedOrders.map((order, index) => (
                    <Box
                      key={order._id}
                      sx={{
                        borderBottom: index < completedOrders.length - 1 ? '1px solid #e2e8f0' : 'none',
                        '&:hover': {
                          background: 'linear-gradient(135deg, #f8fafc 0%, #f1f5f9 100%)'
                        },
                        transition: 'all 0.3s ease'
                      }}
                    >
                      <Box sx={{ p: 3 }}>
                        <Grid container spacing={3} alignItems="center">
                          <Grid item xs={12} md={6}>
                            <Box sx={{ display: 'flex', alignItems: 'center', gap: 3 }}>
                              <Box sx={{
                                width: 60,
                                height: 60,
                                borderRadius: 2,
                                background: 'linear-gradient(135deg, #10b981 0%, #059669 100%)',
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                color: 'white',
                                fontSize: '1.5rem'
                              }}>
                                📦
                              </Box>
                              <Box>
                                <Typography variant="h6" sx={{ fontWeight: 700, mb: 1 }}>
                                  Order #{order.orderNumber || order._id}
                                </Typography>
                                <Typography variant="body2" sx={{ color: '#64748b' }}>
                                  {order.createdAt ? new Date(order.createdAt).toLocaleDateString('en-US', {
                                    year: 'numeric',
                                    month: 'long',
                                    day: 'numeric'
                                  }) : 'Date not available'}
                                </Typography>
                                <Typography variant="body2" sx={{ color: '#64748b' }}>
                                  {(order.items || []).length} item{(order.items || []).length !== 1 ? 's' : ''}
                                </Typography>
                              </Box>
                            </Box>
                          </Grid>

                          <Grid item xs={12} md={3}>
                            <Box sx={{ textAlign: { xs: 'left', md: 'center' } }}>
                              <Typography variant="body2" sx={{ color: '#64748b', mb: 1 }}>
                                Total Amount
                              </Typography>
                              <Typography variant="h6" sx={{ fontWeight: 700, color: '#059669' }}>
                                ₱{order.totalAmount ? order.totalAmount.toLocaleString() : '0'}
                              </Typography>
                            </Box>
                          </Grid>

                          <Grid item xs={12} md={3}>
                            <Box sx={{ display: 'flex', gap: 2, flexWrap: 'wrap' }}>
                              <Button
                                variant="outlined"
                                size="small"
                                onClick={() => navigate(`/order/${order._id}`)}
                                sx={{
                                  borderColor: '#3b82f6',
                                  color: '#3b82f6',
                                  '&:hover': {
                                    borderColor: '#2563eb',
                                    background: '#eff6ff',
                                    transform: 'translateY(-1px)'
                                  }
                                }}
                              >
                                View Details
                              </Button>
                              <Button
                                variant="contained"
                                size="small"
                                onClick={() => navigate('/productListing')}
                                sx={{
                                  background: 'linear-gradient(135deg, #f97316 0%, #ea580c 100%)',
                                  '&:hover': {
                                    background: 'linear-gradient(135deg, #ea580c 0%, #dc2626 100%)',
                                    transform: 'translateY(-1px)'
                                  }
                                }}
                              >
                                Shop Again
                              </Button>
                            </Box>
                          </Grid>
                        </Grid>

                        {/* Items Preview */}
                        <Box sx={{ mt: 3, display: { xs: 'none', md: 'block' } }}>
                          <Typography variant="body2" sx={{ color: '#64748b', mb: 2 }}>
                            Items in this order:
                          </Typography>
                          <Box sx={{ display: 'flex', gap: 2, flexWrap: 'wrap' }}>
                            {(order.items || []).slice(0, 4).map((item, itemIndex) => (
                              <Box
                                key={itemIndex}
                                sx={{
                                  display: 'flex',
                                  alignItems: 'center',
                                  gap: 2,
                                  p: 2,
                                  background: 'white',
                                  borderRadius: 2,
                                  border: '1px solid #e2e8f0',
                                  minWidth: 200
                                }}
                              >
                                <Box sx={{
                                  width: 40,
                                  height: 40,
                                  borderRadius: 1,
                                  background: item.image ? `url(${item.image})` : '#f1f5f9',
                                  backgroundSize: 'cover',
                                  backgroundPosition: 'center',
                                  display: 'flex',
                                  alignItems: 'center',
                                  justifyContent: 'center'
                                }}>
                                  {!item.image && '📦'}
                                </Box>
                                <Box sx={{ flex: 1 }}>
                                  <Typography variant="body2" sx={{ fontWeight: 600, lineHeight: 1.2 }}>
                                    {item.name || 'Product'}
                                  </Typography>
                                  <Typography variant="caption" sx={{ color: '#64748b' }}>
                                    Qty: {item.qty || 1} • ₱{item.price || 0}
                                  </Typography>
                                </Box>
                              </Box>
                            ))}
                            {(order.items || []).length > 4 && (
                              <Box sx={{
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                p: 2,
                                background: '#f8fafc',
                                borderRadius: 2,
                                border: '1px solid #e2e8f0',
                                minWidth: 100
                              }}>
                                <Typography variant="caption" sx={{ color: '#64748b' }}>
                                  +{(order.items || []).length - 4} more
                                </Typography>
                              </Box>
                            )}
                          </Box>
                        </Box>
                      </Box>
                    </Box>
                  ))}
                </Box>

                {/* Pagination */}
                {totalOrderPages > 1 && (
                  <Box sx={{
                    p: 3,
                    borderTop: '1px solid #e2e8f0',
                    background: '#f8fafc',
                    display: 'flex',
                    justifyContent: 'center',
                    alignItems: 'center',
                    gap: 2
                  }}>
                    <Button
                      variant="outlined"
                      onClick={() => setOrdersPage(p => Math.max(0, p - 1))}
                      disabled={ordersPage === 0}
                      sx={{ minWidth: 100 }}
                    >
                      Previous
                    </Button>

                    <Box sx={{ display: 'flex', gap: 1, alignItems: 'center' }}>
                      {Array.from({ length: Math.min(5, totalOrderPages) }, (_, i) => {
                        let pageNum;
                        if (totalOrderPages <= 5) {
                          pageNum = i;
                        } else if (ordersPage <= 2) {
                          pageNum = i;
                        } else if (ordersPage >= totalOrderPages - 3) {
                          pageNum = totalOrderPages - 5 + i;
                        } else {
                          pageNum = ordersPage - 2 + i;
                        }

                        return (
                          <Button
                            key={pageNum}
                            variant={ordersPage === pageNum ? "contained" : "outlined"}
                            onClick={() => setOrdersPage(pageNum)}
                            size="small"
                            sx={{
                              minWidth: 40,
                              backgroundColor: ordersPage === pageNum ? '#3b82f6' : 'transparent'
                            }}
                          >
                            {pageNum + 1}
                          </Button>
                        );
                      })}
                    </Box>

                    <Button
                      variant="outlined"
                      onClick={() => setOrdersPage(p => Math.min(totalOrderPages - 1, p + 1))}
                      disabled={ordersPage === totalOrderPages - 1}
                      sx={{ minWidth: 100 }}
                    >
                      Next
                    </Button>

                    <Typography variant="body2" sx={{ color: '#64748b', ml: 2 }}>
                      Page {ordersPage + 1} of {totalOrderPages}
                    </Typography>
                  </Box>
                )}
              </Paper>
            </div>
          )}
        </div>
      )}

      {panel === 'planner' && (
        <div>
          <BudgetPlanner
            budgetTotal={budgetTotal}
            budgetSpent={budgetSpent}
            setBudgetTotal={setBudgetTotal}
            categories={categories}
            transactions={transactions}
            onAddCategory={handleAddCategory}
            onEditCategory={handleEditCategory}
            onDeleteCategory={handleDeleteCategory}
          />
        </div>
      )}

      {panel === 'insights' && (
        <SmartInsights transactions={transactions} orders={orders} categories={categories} selectedMonth={selectedMonth} budgetTotal={budgetTotal} />
      )}

        <Snackbar open={snackOpen} autoHideDuration={4500} onClose={() => setSnackOpen(false)} anchorOrigin={{ vertical: 'bottom', horizontal: 'center' }}>
          <Alert onClose={() => setSnackOpen(false)} severity="success" sx={{ width: '100%' }} action={<Button color="inherit" size="small" onClick={() => { setPanel('transactions'); setSnackOpen(false); }}>View</Button>}>
            {snackMsg}
          </Alert>
        </Snackbar>
    </div>
  );
};

export default Dashboard;
