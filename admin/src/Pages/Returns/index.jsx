import React, { useEffect, useMemo, useState } from 'react';
import ConfirmModal from '../../Components/ConfirmModal';
import Toasts from '../../Components/Toasts';
import { FiMail, FiCheckCircle, FiXCircle } from 'react-icons/fi';

const STORAGE_KEY = 'gw_returns';

const sampleRequests = [
  { id: 'R-2001', orderId: 'SO-1002', customer: 'Miguel Santos', amount: 120, reason: 'Damaged on arrival', status: 'Pending', requestedAt: '2025-10-09' },
  { id: 'R-2002', orderId: 'SO-0999', customer: 'Karen Dela Cruz', amount: 80, reason: 'Wrong item', status: 'Pending', requestedAt: '2025-10-08' },
];

export default function Returns() {
  const [requests, setRequests] = useState(() => {
    try { const s = localStorage.getItem(STORAGE_KEY); return s ? JSON.parse(s) : sampleRequests; } catch { return sampleRequests; }
  });
  const [selected, setSelected] = useState(null);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [confirmAction, setConfirmAction] = useState(null);
  const [refundAmount, setRefundAmount] = useState('');
  const [toasts, setToasts] = useState([]);

  useEffect(() => { localStorage.setItem(STORAGE_KEY, JSON.stringify(requests)); }, [requests]);

  const pushToast = (msg, type = 'info') => {
    const id = Date.now() + Math.floor(Math.random()*10000);
    setToasts(prev => [{ id, message: msg, type }, ...prev]);
    setTimeout(() => setToasts(prev => prev.filter(t => t.id !== id)), 3500);
  };

  const openApprove = (r) => { setSelected(r); setConfirmAction('approve'); setConfirmOpen(true); };
  const openReject = (r) => { setSelected(r); setConfirmAction('reject'); setConfirmOpen(true); };

  const handleConfirm = () => {
    if (!selected) return setConfirmOpen(false);
    if (confirmAction === 'approve') {
      const amt = parseFloat(refundAmount) || selected.amount;
      setRequests(prev => prev.map(x => x.id === selected.id ? { ...x, status: 'Approved', refunded: amt, processedAt: new Date().toISOString() } : x));
      pushToast(`Approved refund ${selected.id} (₱${amt})`, 'success');
      // placeholder: send email/notification
      console.log('send-email', { to: selected.customer, subject: 'Refund approved', body: `Refund ₱${amt} for ${selected.orderId}` });
    } else if (confirmAction === 'reject') {
      setRequests(prev => prev.map(x => x.id === selected.id ? { ...x, status: 'Rejected', processedAt: new Date().toISOString() } : x));
      pushToast(`Rejected refund ${selected.id}`, 'info');
      console.log('send-email', { to: selected.customer, subject: 'Refund rejected', body: `Your refund request for ${selected.orderId} was rejected.` });
    }
    setRefundAmount(''); setSelected(null); setConfirmOpen(false);
  };

  const pending = useMemo(() => requests.filter(r => r.status === 'Pending'), [requests]);

  return (
    <div className="p-6 text-slate-900 dark:text-slate-100">
      <div className="bg-white dark:bg-slate-800 rounded shadow p-4 mb-4 border border-gray-100 dark:border-slate-700 flex items-center justify-between">
        <div>
          <h2 className="text-xl font-semibold">Returns & Refunds</h2>
          <div className="text-sm text-slate-500 dark:text-slate-300">Approval queue and processing for return/refund requests.</div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <section className="col-span-2 bg-white dark:bg-slate-800 rounded p-4 shadow">
          <h3 className="font-semibold mb-3">Pending requests</h3>
          {pending.length === 0 && <div className="text-sm text-slate-500">No pending requests</div>}
          <div className="space-y-2">
            {pending.map(r => (
              <div key={r.id} className="flex items-center justify-between p-3 border rounded">
                <div>
                  <div className="font-medium">{r.id} — {r.customer}</div>
                  <div className="text-xs text-slate-500">Order: {r.orderId} • ₱{r.amount} • {r.requestedAt}</div>
                  <div className="text-xs mt-1">{r.reason}</div>
                </div>
                <div className="flex items-center gap-2">
                  <button onClick={() => openApprove(r)} className="px-3 py-1 bg-emerald-600 text-white rounded inline-flex items-center gap-2"><FiCheckCircle/> Approve</button>
                  <button onClick={() => openReject(r)} className="px-3 py-1 border rounded inline-flex items-center gap-2 text-red-600"><FiXCircle/> Reject</button>
                </div>
              </div>
            ))}
          </div>
        </section>

        <section className="col-span-1 bg-white dark:bg-slate-800 rounded p-4 shadow">
          <h3 className="font-semibold mb-3">Process</h3>
          <div className="text-sm text-slate-500 mb-3">Selected request details & refund amount</div>
          <div className="space-y-2">
            <select onChange={(e) => setSelected(requests.find(r => r.id === e.target.value) || null)} className="w-full px-3 py-2 border rounded bg-white dark:bg-slate-700">
              <option value="">Select request...</option>
              {requests.map(r => <option key={r.id} value={r.id}>{r.id} — {r.customer} ({r.status})</option>)}
            </select>

            {selected && (
              <div>
                <div className="text-sm mb-2">Refund amount</div>
                <input value={refundAmount} onChange={(e) => setRefundAmount(e.target.value)} placeholder={String(selected.amount)} className="w-full px-3 py-2 border rounded bg-white dark:bg-slate-700" />
                <div className="flex gap-2 mt-3">
                  <button onClick={() => { setConfirmAction('approve'); setConfirmOpen(true); }} className="px-3 py-2 bg-emerald-600 text-white rounded">Approve</button>
                  <button onClick={() => { setConfirmAction('reject'); setConfirmOpen(true); }} className="px-3 py-2 border rounded text-red-600">Reject</button>
                </div>
                <div className="mt-3 text-xs text-slate-500">Notification placeholder: <button className="inline-flex items-center gap-2 px-2 py-1 border rounded"><FiMail/> Send email</button></div>
              </div>
            )}
          </div>
        </section>
      </div>

      <ConfirmModal open={confirmOpen} title={confirmAction === 'approve' ? 'Approve refund' : 'Reject refund'} message={confirmAction === 'approve' ? `Approve refund ${selected?.id} for ₱${refundAmount || selected?.amount}?` : `Reject refund ${selected?.id}?`} onConfirm={handleConfirm} onCancel={() => setConfirmOpen(false)} />

      <Toasts toasts={toasts} onClose={(id) => setToasts(prev => prev.filter(t => t.id !== id))} />
    </div>
  );
}
