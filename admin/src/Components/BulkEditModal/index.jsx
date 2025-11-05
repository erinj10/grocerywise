import React, { useState } from 'react';

export default function BulkEditModal({ open, onClose, selectedProducts, categories, onApply }) {
  const [category, setCategory] = useState('');
  const [priceChange, setPriceChange] = useState('');
  const [status, setStatus] = useState('');

  if (!open) return null;

  const handleApply = () => {
    const payload = {};
    if (category) payload.category = category;
    if (priceChange) payload.priceChange = parseFloat(priceChange);
    if (status) payload.status = status;
    onApply(payload);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40">
      <div className="bg-white dark:bg-slate-800 rounded-2xl p-6 w-full max-w-lg shadow-2xl border border-slate-200 dark:border-slate-700">
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-lg font-semibold text-slate-900 dark:text-slate-100">Bulk Edit ({selectedProducts.length})</h3>
          <button onClick={onClose} className="text-slate-500 hover:text-slate-700 dark:hover:text-slate-300">Close</button>
        </div>

        <div className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-slate-700 dark:text-slate-300">Change Category</label>
            <select value={category} onChange={(e) => setCategory(e.target.value)} className="mt-1 block w-full rounded-xl border px-3 py-2 bg-white dark:bg-slate-700">
              <option value="">(no change)</option>
              {categories.map(c => <option key={c} value={c}>{c}</option>)}
            </select>
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-700 dark:text-slate-300">Price Adjustment (absolute)</label>
            <input value={priceChange} onChange={(e) => setPriceChange(e.target.value)} placeholder="e.g. 1.50 to add or -0.50 to subtract" className="mt-1 block w-full rounded-xl border px-3 py-2 bg-white dark:bg-slate-700" />
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-700 dark:text-slate-300">Status</label>
            <select value={status} onChange={(e) => setStatus(e.target.value)} className="mt-1 block w-full rounded-xl border px-3 py-2 bg-white dark:bg-slate-700">
              <option value="">(no change)</option>
              <option value="active">Active</option>
              <option value="inactive">Inactive</option>
            </select>
          </div>

          <div className="flex justify-end gap-3 pt-4 border-t border-slate-200 dark:border-slate-700">
            <button onClick={onClose} className="px-4 py-2 rounded-xl bg-slate-100 dark:bg-slate-700">Cancel</button>
            <button onClick={handleApply} className="px-4 py-2 rounded-xl bg-blue-600 text-white">Apply</button>
          </div>
        </div>
      </div>
    </div>
  );
}
