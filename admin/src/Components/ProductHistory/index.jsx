import React from 'react';

export default function ProductHistory({ open, onClose, entries = [], productId }) {
  if (!open) return null;

  const filtered = entries.filter(e => e.productId === productId || productId === 'all');

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40">
      <div className="bg-white dark:bg-slate-800 rounded-2xl p-6 w-full max-w-3xl shadow-2xl border border-slate-200 dark:border-slate-700">
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-lg font-semibold text-slate-900 dark:text-slate-100">Product History</h3>
          <button onClick={onClose} className="text-slate-500 hover:text-slate-700 dark:hover:text-slate-300">Close</button>
        </div>

        <div className="max-h-72 overflow-auto">
          {filtered.length === 0 && <div className="text-sm text-slate-600">No history for this product.</div>}
          <ul className="space-y-3">
            {filtered.map((e, idx) => (
              <li key={idx} className="text-sm border rounded-md p-3 bg-slate-50 dark:bg-slate-700">
                <div className="text-xs text-slate-500">{new Date(e.timestamp).toLocaleString()}</div>
                <div className="font-medium text-slate-900 dark:text-slate-100">{e.action}</div>
                <div className="text-slate-700 dark:text-slate-300">{e.details}</div>
                <div className="text-xs text-slate-500 mt-1">By: {e.user || 'system'}</div>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  );
}
