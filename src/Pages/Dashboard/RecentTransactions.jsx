import React, { useState, useMemo } from 'react';
import Paper from '@mui/material/Paper';
import Typography from '@mui/material/Typography';
import Divider from '@mui/material/Divider';
import List from '@mui/material/List';
import ListItem from '@mui/material/ListItem';
import ListItemText from '@mui/material/ListItemText';
import ListItemSecondaryAction from '@mui/material/ListItemSecondaryAction';
import IconButton from '@mui/material/IconButton';
import TextField from '@mui/material/TextField';
import Button from '@mui/material/Button';
import EditIcon from '@mui/icons-material/Edit';
import DeleteIcon from '@mui/icons-material/Delete';

const RecentTransactions = ({ transactions = [], onEdit = () => {}, onDelete = () => {} }) => {
  const [filter, setFilter] = useState('');
  const [editing, setEditing] = useState(null);

  const filtered = useMemo(() => transactions.filter(t => (t.desc + ' ' + t.category).toLowerCase().includes(filter.toLowerCase())), [transactions, filter]);

  return (
    <div>
      <Paper sx={{ p: 2 }}>
        <Typography variant="h6">Recent Transactions</Typography>
        <Divider sx={{ my: 2 }} />
        <TextField placeholder="Filter transactions" size="small" value={filter} onChange={(e) => setFilter(e.target.value)} sx={{ mb: 2 }} fullWidth />
        <List>
          {filtered.map(t => (
            <ListItem key={t.id} secondaryAction={<Typography>{new Intl.NumberFormat(undefined, { style: 'currency', currency: 'PHP' }).format(t.amount)}</Typography>}>
              <ListItemText primary={`${t.desc} — ${t.category}`} secondary={t.date} />
              <ListItemSecondaryAction>
                <IconButton edge="end" onClick={() => setEditing(t)}><EditIcon /></IconButton>
                <IconButton edge="end" onClick={() => onDelete(t.id)}><DeleteIcon /></IconButton>
              </ListItemSecondaryAction>
            </ListItem>
          ))}
        </List>
      </Paper>

      {editing && (
        <Paper sx={{ p: 2, mt: 2 }}>
          <Typography>Edit transaction</Typography>
          <TextField size="small" label="Description" value={editing.desc} onChange={(e) => setEditing((s) => ({ ...s, desc: e.target.value }))} sx={{ mt: 1 }} fullWidth />
          <TextField size="small" label="Category" value={editing.category} onChange={(e) => setEditing((s) => ({ ...s, category: e.target.value }))} sx={{ mt: 1 }} fullWidth />
          <TextField size="small" label="Amount" type="number" value={editing.amount} onChange={(e) => setEditing((s) => ({ ...s, amount: Number(e.target.value) }))} sx={{ mt: 1 }} fullWidth />
          <TextField size="small" label="Date" type="date" value={editing.date} onChange={(e) => setEditing((s) => ({ ...s, date: e.target.value }))} InputLabelProps={{ shrink: true }} sx={{ mt: 1 }} fullWidth />
          <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end', marginTop: 8 }}>
            <Button variant="outlined" onClick={() => setEditing(null)}>Cancel</Button>
            <Button variant="contained" onClick={() => { onEdit(editing.id, editing); setEditing(null); }}>Save</Button>
          </div>
        </Paper>
      )}
    </div>
  );
};

export default RecentTransactions;
