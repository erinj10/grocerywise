import React, { useMemo, useState, useEffect } from 'react';
import Paper from '@mui/material/Paper';
import Typography from '@mui/material/Typography';
import Divider from '@mui/material/Divider';
import List from '@mui/material/List';
import ListItem from '@mui/material/ListItem';
import ListItemText from '@mui/material/ListItemText';
import ListItemSecondaryAction from '@mui/material/ListItemSecondaryAction';
import IconButton from '@mui/material/IconButton';
import Dialog from '@mui/material/Dialog';
import DialogTitle from '@mui/material/DialogTitle';
import DialogContent from '@mui/material/DialogContent';
import DialogActions from '@mui/material/DialogActions';
import TextField from '@mui/material/TextField';
import MenuItem from '@mui/material/MenuItem';
import Button from '@mui/material/Button';
import DeleteIcon from '@mui/icons-material/Delete';
import EditIcon from '@mui/icons-material/Edit';
import { Pie } from 'react-chartjs-2';
import SHOP_CATEGORY_DATA from '../../data/shopCategories.js';
import PRODUCT_CATALOG from '../../data/productCatalog.js';

const ExpenseCategories = ({ categories = [], transactions = [], orders = [], onEdit = () => {}, onDelete = () => {}, onAdd = () => {} }) => {
   const [productCatalog] = useState(PRODUCT_CATALOG);
   const [editing, setEditing] = useState(null);
   const [filter, setFilter] = useState('');
   const [newName, setNewName] = useState('');
   const [newBudget, setNewBudget] = useState(0);
   const [confirmDelete, setConfirmDelete] = useState(null);
   const [parentCategories, setParentCategories] = useState([]);

  const filtered = useMemo(() => categories.filter(c => c.name.toLowerCase().includes(filter.toLowerCase())), [categories, filter]);

  // compute spent per category from transactions and orders
  const spentMap = useMemo(() => {
    const m = {};

    // Calculate from manual transactions
    (transactions || []).forEach(t => {
      // Use categoryId first, then fallback to category name
      const categoryName = t.categoryId ? categories.find(c => c.id === t.categoryId)?.name : (t.category || 'Uncategorized');
      if (categoryName) {
        m[categoryName] = (m[categoryName] || 0) + (Number(t.amount) || 0);
      }
    });

    // Calculate from actual orders (server data) - look up product categories
    (orders || []).forEach(order => {
      if (Array.isArray(order.items)) {
        order.items.forEach(item => {
          // Look up product in catalog to get category
          const product = productCatalog.find(p => p._id === item.productId || p.id === item.productId);
          const categoryName = product?.category || item.category || 'Uncategorized';
          if (categoryName && categoryName !== 'Uncategorized') {
            const total = (Number(item.qty) || 1) * (Number(item.price) || 0);
            m[categoryName] = (m[categoryName] || 0) + total;
          }
        });
      }
    });

    return m;
  }, [transactions, categories, orders, productCatalog]);

  // Fetch parent categories from server
  useEffect(() => {
    const fetchParentCategories = async () => {
      try {
        const API_BASE = import.meta.env.VITE_API_URL || import.meta.env.VITE_API_BASE || '';
        if (!API_BASE) {
          // Fallback to static data if no API base
          setParentCategories(SHOP_CATEGORY_DATA.map(c => ({ name: c.name, _id: c.name.toLowerCase().replace(' ', '-') })));
          return;
        }
        const res = await fetch(`${API_BASE}/api/category/`);
        if (!res.ok) {
          // Fallback to static data if API fails
          setParentCategories(SHOP_CATEGORY_DATA.map(c => ({ name: c.name, _id: c.name.toLowerCase().replace(' ', '-') })));
          return;
        }
        const data = await res.json();
        const parents = (data && (data.categories || data.data || data)) ? (data.categories || data.data || data).filter(cat => !cat.parentId) : [];
        if (parents.length > 0) {
          setParentCategories(parents);
        } else {
          // Fallback to static data if no parent categories found
          setParentCategories(SHOP_CATEGORY_DATA.map(c => ({ name: c.name, _id: c.name.toLowerCase().replace(' ', '-') })));
        }
      } catch (e) {
        // Fallback to static data if API fails
        setParentCategories(SHOP_CATEGORY_DATA.map(c => ({ name: c.name, _id: c.name.toLowerCase().replace(' ', '-') })));
      }
    };
    fetchParentCategories();
  }, []);

  const colors = ['#ef4444', '#f59e0b', '#10b981', '#3b82f6', '#8b5cf6', '#06b6d4', '#a78bfa'];

  const data = useMemo(() => ({
    labels: categories.map(c => c.name),
    datasets: [{ data: categories.map(c => spentMap[c.name] || 0), backgroundColor: categories.map((_, i) => colors[i % colors.length]) }],
  }), [categories, spentMap]);

  return (
    <div>
      <Paper sx={{ p: 2 }}>
        <Typography variant="h6">Expense Categories</Typography>
        <Divider sx={{ my: 2 }} />
        <TextField placeholder="Filter categories" size="small" value={filter} onChange={(e) => setFilter(e.target.value)} sx={{ mb: 2 }} fullWidth />
        <div style={{ display: 'flex', gap: 12 }}>
          <div style={{ flex: 1 }}>
            <List>
              {filtered.map((c, idx) => {
                const spent = spentMap[c.name] || 0;
                const pct = c.amount > 0 ? Math.min(100, Math.round((spent / c.amount) * 100)) : 0;
                return (
                  <ListItem key={c.id} secondaryAction={<ListItemSecondaryAction /> }>
                    <div style={{ width: 12, height: 12, background: colors[idx % colors.length], borderRadius: 4, marginRight: 12 }} />
                    <ListItemText primary={c.name} secondary={`${new Intl.NumberFormat(undefined, { style: 'currency', currency: 'PHP' }).format(spent)} / ${new Intl.NumberFormat(undefined, { style: 'currency', currency: 'PHP' }).format(c.amount)} (${pct}%)`} />
                    <ListItemSecondaryAction>
                      <IconButton edge="end" onClick={() => setEditing(c)}><EditIcon /></IconButton>
                      <IconButton edge="end" onClick={() => setConfirmDelete(c)}><DeleteIcon /></IconButton>
                    </ListItemSecondaryAction>
                  </ListItem>
                );
              })}
            </List>
          </div>
          <div style={{ width: 260 }}>
            <Pie data={data} />
          </div>
        </div>
      </Paper>
      {editing && (
        <Paper sx={{ p: 2, mt: 2 }}>
          <Typography>Edit category</Typography>
          <TextField size="small" value={editing.name} onChange={(e) => setEditing((s) => ({ ...s, name: e.target.value }))} sx={{ mt: 1 }} fullWidth />
          <TextField size="small" type="number" value={editing.amount} onChange={(e) => setEditing((s) => ({ ...s, amount: Number(e.target.value) }))} sx={{ mt: 1 }} fullWidth />
          <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end', marginTop: 8 }}>
            <Button variant="outlined" onClick={() => setEditing(null)}>Cancel</Button>
            <Button variant="contained" onClick={() => { onEdit(editing.id, editing); setEditing(null); }}>Save</Button>
          </div>
        </Paper>
      )}

      <Dialog open={Boolean(confirmDelete)} onClose={() => setConfirmDelete(null)}>
        <DialogTitle>Delete category?</DialogTitle>
        <DialogContent>
          Are you sure you want to delete the category "{confirmDelete?.name}"? Existing transactions will keep their categoryName but will lose categoryId mapping.
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setConfirmDelete(null)}>Cancel</Button>
          <Button color="error" onClick={() => { onDelete(confirmDelete.id); setConfirmDelete(null); }}>Delete</Button>
        </DialogActions>
      </Dialog>

      <Paper sx={{ p: 2, mt: 2 }}>
        <Typography variant="subtitle1">Add category</Typography>
        <div style={{ display: 'flex', gap: 8, marginTop: 8, flexWrap: 'wrap' }}>
          <TextField
            select
            size="small"
            label="Parent Category"
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            sx={{ minWidth: 200 }}
          >
            {parentCategories.map((cat) => (
              <MenuItem key={cat._id || cat.name} value={cat.name}>
                {cat.name}
              </MenuItem>
            ))}
          </TextField>
          <TextField size="small" type="number" placeholder="Budget" value={newBudget} onChange={(e) => setNewBudget(Number(e.target.value || 0))} sx={{ minWidth: 120 }} />
          <div style={{ flex: 1 }} />
          <Button variant="contained" onClick={() => {
            if (!newName) return;
            onAdd({ id: Date.now(), name: newName, amount: newBudget });
            setNewName(''); setNewBudget(0);
          }}>Add</Button>
        </div>
      </Paper>
    </div>
  );
};

export default ExpenseCategories;
