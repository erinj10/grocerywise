import React, { useMemo, useState } from 'react';
import Paper from '@mui/material/Paper';
import Typography from '@mui/material/Typography';
import Divider from '@mui/material/Divider';
import Table from '@mui/material/Table';
import TableBody from '@mui/material/TableBody';
import TableCell from '@mui/material/TableCell';
import TableContainer from '@mui/material/TableContainer';
import TableHead from '@mui/material/TableHead';
import TableRow from '@mui/material/TableRow';
import TextField from '@mui/material/TextField';
import Button from '@mui/material/Button';
import DownloadIcon from '@mui/icons-material/Download';

const RecentTransactionsTable = ({ transactions = [], onEdit = () => {}, onDelete = () => {}, categories = [], lastAddedId = null }) => {
  const [filter, setFilter] = useState('');
  const [sortKey, setSortKey] = useState('date');
  const [sortDir, setSortDir] = useState('desc');

  const filtered = useMemo(() => transactions.filter(t => (t.desc + ' ' + (t.categoryName || '') + ' ' + (t.orderNumber || '')) .toLowerCase().includes(filter.toLowerCase())), [transactions, filter]);

  const sorted = useMemo(() => {
    const s = [...filtered];
    s.sort((a, b) => {
      if (sortKey === 'amount') return (a.amount - b.amount) * (sortDir === 'asc' ? 1 : -1);
      if (sortKey === 'date') return (new Date(a.date) - new Date(b.date)) * (sortDir === 'asc' ? 1 : -1);
      return 0;
    });
    return s;
  }, [filtered, sortKey, sortDir]);

  const exportCSV = () => {
  const header = ['id', 'date', 'desc', 'orderNumber', 'status', 'categoryName', 'amount', 'quantity'];
  const rows = transactions.map(t => [t.id, t.date, `"${t.desc}"`, t.orderNumber || '', t.status || 'completed', (t.categoryName || (categories.find(c => c.id === t.categoryId) || {}).name) || '', t.amount, t.qty || '']);
    const csv = [header.join(','), ...rows.map(r => r.join(','))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = 'completed-orders.csv'; a.click(); URL.revokeObjectURL(url);
  };

  return (
    <Paper sx={{ p: 2 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <Typography variant="h6">Completed Orders</Typography>
        <div style={{ display: 'flex', gap: 8 }}>
          <TextField size="small" placeholder="Search" value={filter} onChange={(e) => setFilter(e.target.value)} />
          <Button startIcon={<DownloadIcon />} onClick={exportCSV}>Export CSV</Button>
        </div>
      </div>
      <Divider sx={{ my: 1 }} />

      <TableContainer>
        <Table size="small">
          <TableHead>
            <TableRow>
              <TableCell>Order</TableCell>
              <TableCell>Items</TableCell>
              <TableCell onClick={() => { setSortKey('amount'); setSortDir(sortDir === 'asc' ? 'desc' : 'asc'); }} style={{ cursor: 'pointer' }}>Total</TableCell>
              <TableCell onClick={() => { setSortKey('date'); setSortDir(sortDir === 'asc' ? 'desc' : 'asc'); }} style={{ cursor: 'pointer' }}>Date</TableCell>
              <TableCell>Status</TableCell>
              <TableCell>Order #</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
                    {sorted.map(t => {
                      const isNew = lastAddedId && lastAddedId === t.id;
                      return (
                        <TableRow key={t.id} id={`tx-row-${t.id}`} className={isNew ? 'tx-new-row' : ''}>
                          <TableCell>{t.desc}</TableCell>
                          <TableCell>{t.qty || 0}</TableCell>
                          <TableCell>{new Intl.NumberFormat(undefined, { style: 'currency', currency: 'PHP' }).format(t.amount)}</TableCell>
                          <TableCell>{t.date}</TableCell>
                          <TableCell>{t.status || 'completed'}</TableCell>
                          <TableCell>{t.orderNumber || t.id}</TableCell>
                        </TableRow>
                      );
                    })}
          </TableBody>
        </Table>
      </TableContainer>
      <style>{`
        .tx-new-row { animation: tx-highlight 2s ease; background: rgba(16,185,129,0.06); }
        @keyframes tx-highlight { 0% { background: rgba(16,185,129,0.18); } 100% { background: transparent; } }
      `}</style>
      {lastAddedId && typeof document !== 'undefined' && setTimeout(() => {
        const el = document.getElementById(`tx-row-${lastAddedId}`);
        if (el && el.scrollIntoView) el.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }, 120)}
    </Paper>
  );
};

export default RecentTransactionsTable;
