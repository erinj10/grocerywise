import React from 'react';

export default function Toasts({ toasts = [], onClose }) {
  return (
    <div className="fixed bottom-6 right-6 z-50 flex flex-col items-end gap-2">
          {toasts.map(t => (
            <div key={t.id} className={`max-w-sm w-full px-4 py-3 rounded-lg shadow-lg border ${t.type === 'error' ? 'bg-red-50 border-red-200 text-red-800' : t.type === 'warning' ? 'bg-amber-50 border-amber-200 text-amber-800' : 'bg-emerald-50 border-emerald-200 text-emerald-800'}`}>
              <div className="flex items-start justify-between gap-3">
                <div className="text-sm">{t.message}</div>
                <button onClick={() => onClose(t.id)} className="text-xs opacity-80 hover:opacity-100">Dismiss</button>
              </div>
            </div>
          ))}
    </div>
  );
}
