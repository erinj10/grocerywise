import React, { useState } from 'react';
import TextField from '@mui/material/TextField';
import Button from '@mui/material/Button';

const AddTransactionPanel = ({ onAdd = () => {}, categories = [] }) => {
  const [desc, setDesc] = useState('');
  const [amount, setAmount] = useState('');
  const [date, setDate] = useState(new Date().toISOString().slice(0, 10));
  const [catId, setCatId] = useState(categories?.[0]?.id || '');

  const submit = () => {
    const a = Number(amount) || 0;
    if (!desc || a <= 0) return;
    // store categoryId and keep categoryName for display compatibility
    const category = categories.find(c => c.id === (catId || ''));
    const tx = { id: Date.now(), date, desc, categoryId: category ? category.id : null, categoryName: category ? category.name : (catId || 'Uncategorized'), amount: a };
    onAdd(tx);
    setDesc(''); setAmount(''); setDate(new Date().toISOString().slice(0, 10));
  };

  return (
    <div style={{ display: 'grid', gap: 8 }}>
      <TextField label="Description" size="small" value={desc} onChange={(e) => setDesc(e.target.value)} />
      <TextField label="Amount" size="small" type="number" value={amount} onChange={(e) => setAmount(e.target.value)} />
      <TextField label="Date" size="small" type="date" value={date} onChange={(e) => setDate(e.target.value)} InputLabelProps={{ shrink: true }} />
      <TextField select size="small" value={catId} onChange={(e) => setCatId(Number(e.target.value))} SelectProps={{ native: true }}>
        <option value="">Uncategorized</option>
        {categories.map(c => (<option key={c.id} value={c.id}>{c.name}</option>))}
      </TextField>
      <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end' }}>
        <Button size="small" variant="outlined" onClick={() => { setDesc(''); setAmount(''); }}>Cancel</Button>
        <Button size="small" variant="contained" onClick={submit}>Add</Button>
      </div>
    </div>
  );
};

export default AddTransactionPanel;
