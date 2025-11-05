import React, { useEffect, useMemo, useState } from "react";
import { FiPlus } from "react-icons/fi";
import Toasts from "../../Components/Toasts";
import * as api from "../../utils/api";
import CategoryManager from "../../Components/CategoryManager";
import { io as ioClient } from 'socket.io-client';

export default function ManageCategories() {
  const [flatCats, setFlatCats] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [toasts, setToasts] = useState([]);
  const [managerOpen, setManagerOpen] = useState(false);

  const pushToast = (message, type = 'info', timeout = 5000) => {
    const id = Date.now() + Math.floor(Math.random() * 10000);
    setToasts(prev => [{ id, message, type }, ...prev]);
    setTimeout(() => setToasts(prev => prev.filter(t => t.id !== id)), timeout);
  };

  const fetchCategories = async () => {
    try {
      setLoading(true);
      const res = await api.getCategories();
      const flat = [];
      const walk = (nodes, parent = null) => {
        (nodes || []).forEach(n => {
          flat.push({ _id: n._id || n.id, name: n.name, images: n.images || [], parentId: parent?._id ?? null });
          if (Array.isArray(n.children) && n.children.length) walk(n.children, n);
        });
      };
      walk(res?.data || []);
      setFlatCats(flat);
    } catch (e) {
      console.error('Failed to load categories', e);
      pushToast(e.message || 'Failed to load categories', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { fetchCategories(); }, []);

  // realtime updates from server
  useEffect(() => {
    const API_BASE = import.meta.env.VITE_API_URL || '';
    if (!API_BASE) return;
    const socket = ioClient(API_BASE, { withCredentials: true });
    const handler = () => fetchCategories();
    socket.on('categories:changed', handler);
    return () => { try { socket.off('categories:changed', handler); socket.close(); } catch (e) {} };
  }, []);

  const filtered = useMemo(() =>
    flatCats.filter(c => (c.name || '').toLowerCase().includes(search.toLowerCase())),
    [flatCats, search]
  );

  return (
    <div className="p-4 md:p-6 lg:p-8 bg-gradient-to-br from-slate-50 via-blue-50 to-indigo-50 dark:from-slate-900 dark:via-slate-800 dark:to-slate-900 min-h-screen">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-3xl font-bold">Categories</h1>
          <p className="text-sm text-slate-500">Manage product categories</p>
        </div>

        <div className="flex items-center gap-3">
          <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search categories..." className="px-3 py-2 rounded border" />
          <button onClick={() => setManagerOpen(true)} className="inline-flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded"><FiPlus /> Manage</button>
        </div>
      </div>

      <div className="grid gap-3">
        {loading ? (
          <div className="p-4 bg-white dark:bg-slate-800 rounded">Loading...</div>
        ) : filtered.length === 0 ? (
          <div className="p-4 bg-white dark:bg-slate-800 rounded">No categories</div>
        ) : (
          filtered.map(c => (
            <div key={c._id} className="p-3 bg-white dark:bg-slate-800 rounded flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="w-16 h-12 bg-slate-100 dark:bg-slate-700 rounded overflow-hidden flex items-center justify-center">
                  {c.images && c.images[0] ? (
                    <img src={typeof c.images[0] === 'string' ? c.images[0] : c.images[0].secure_url || ''} alt={c.name} className="object-cover max-h-12 w-full" />
                  ) : (
                    <div className="text-xs text-slate-400">No image</div>
                  )}
                </div>
                <div>
                  <div className="font-semibold">{c.name}</div>
                  <div className="text-xs text-slate-500">ID: {c._id}</div>
                </div>
              </div>
            </div>
          ))
        )}
      </div>

      {managerOpen && (
        <CategoryManager open={managerOpen} onClose={() => setManagerOpen(false)} categories={flatCats} setCategories={setFlatCats} />
      )}

      <Toasts toasts={toasts} onClose={(id) => setToasts(prev => prev.filter(t => t.id !== id))} />
    </div>
  );
}