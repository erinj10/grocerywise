import React from 'react';

export default function ConfirmModal({ open, title, message, confirmText = 'Confirm', cancelText = 'Cancel', onConfirm, onCancel }) {
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
      <div className="bg-white dark:bg-slate-800 rounded p-4 max-w-md w-full">
        <h3 className="text-lg font-semibold mb-2">{title}</h3>
        <div className="text-sm text-slate-600 dark:text-slate-300 mb-4">{message}</div>
        <div className="flex justify-end gap-2">
          <button onClick={onCancel} className="px-3 py-2 border rounded">{cancelText}</button>
          <button onClick={onConfirm} className="px-3 py-2 bg-red-600 text-white rounded">{confirmText}</button>
        </div>
      </div>
    </div>
  );
}
