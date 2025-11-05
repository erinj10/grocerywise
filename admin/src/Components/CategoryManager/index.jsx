import React, { useEffect, useMemo, useState } from 'react';
import * as api from '../../utils/api';
import { io as ioClient } from 'socket.io-client';

export default function CategoryManager({ open, onClose, categories = [], setCategories }) {
  // categories is expected to be an array of objects: { _id, name, parentId, images }
  const [localCats, setLocalCats] = useState(categories || []);
  const [selectedFiles, setSelectedFiles] = useState([]);
  const [previews, setPreviews] = useState([]);
  const [query, setQuery] = useState('');
  const [newName, setNewName] = useState('');
  const [newUrl, setNewUrl] = useState('');
  // removed parent selection in add
  const [editingId, setEditingId] = useState(null);
  const [editingName, setEditingName] = useState('');
  const [editingUrl, setEditingUrl] = useState('');
  const [editingImages, setEditingImages] = useState([]);
  const [working, setWorking] = useState(false);
  const [tab, setTab] = useState('list');
  const [error, setError] = useState('');

  useEffect(() => {
    if (open) {
      // refresh local copy from prop
      setLocalCats(categories || []);
    }
  }, [open, categories]);

  if (!open) return null;

  const filtered = useMemo(() => localCats.filter(c => (c.name || '').toLowerCase().includes(query.toLowerCase())), [localCats, query]);

  const addCategory = async () => {
    setError('');
    const name = (newName || '').trim();
    if (!name) { setError('Name is required'); return; }
    if (localCats.some(c => (c.name || '').toLowerCase() === name.toLowerCase())) { setError('Category with this name already exists'); return; }
    try {
      setWorking(true);
      let res;
      const payload = { name };
      if (newUrl && newUrl.trim()) {
        payload.url = newUrl.trim();
      }
      if (selectedFiles && selectedFiles.length > 0) {
        const form = new FormData();
        form.append('name', name);
        if (newUrl && newUrl.trim()) {
          form.append('url', newUrl.trim());
        }
        selectedFiles.forEach(f => form.append('images', f));
        res = await api.createCategoryWithFiles(form);
      } else {
        res = await api.createCategory(payload);
      }
      if (res && res.category) {
        const next = [...localCats, { _id: res.category._id || res.category.id, name: res.category.name, images: res.category.images || [], parentId: res.category.parentId || null, url: res.category.url || null }];
        setLocalCats(next);
        setCategories(next);
        setNewName('');
        setNewUrl('');
        setSelectedFiles([]);
        setPreviews([]);
        setTab('list');
      }
    } catch (err) {
      console.error('createCategory error', err);
      setError(err.message || 'Failed to create category');
    } finally { setWorking(false); }
  };

  const startEdit = (cat) => {
    setEditingId(cat._id);
    setEditingName(cat.name || '');
    setEditingUrl(cat.url || '');
    setEditingImages(Array.isArray(cat.images) ? cat.images.filter(Boolean) : []);
    setSelectedFiles([]);
    setPreviews([]);
  };

  const saveEdit = async () => {
    setError('');
    const name = (editingName || '').trim();
    if (!name || !editingId) { setError('Name is required'); return; }
    try {
      setWorking(true);
      let res;
      const payload = { name };
      if (editingUrl && editingUrl.trim()) {
        payload.url = editingUrl.trim();
      } else {
        payload.url = null; // explicitly set to null to remove URL
      }
      if (selectedFiles && selectedFiles.length > 0) {
        const form = new FormData();
        form.append('name', name);
        if (editingUrl && editingUrl.trim()) {
          form.append('url', editingUrl.trim());
        }
        selectedFiles.forEach(f => form.append('images', f));
        res = await api.updateCategoryWithFiles(editingId, form);
      } else {
        res = await api.updateCategory(editingId, { name, url: editingUrl && editingUrl.trim() ? editingUrl.trim() : null, images: editingImages });
      }
      if (res && res.category) {
        const next = localCats.map(c => c._id === editingId ? { ...c, name: res.category.name, images: res.category.images || editingImages, url: res.category.url } : c);
        setLocalCats(next);
        setCategories(next);
        setEditingId(null);
        setEditingName('');
        setEditingUrl('');
        setEditingImages([]);
        setSelectedFiles([]);
        setPreviews([]);
      }
    } catch (err) {
      console.error('updateCategory error', err);
      setError(err.message || 'Failed to update category');
    } finally { setWorking(false); }
  };

  const remove = async (cat) => {
    if (!cat || !cat._id) return;
    if (!window.confirm(`Delete category "${cat.name}"? This may also remove subcategories.`)) return;
    try {
      setWorking(true);
      await api.deleteCategory(cat._id, true);
      const next = localCats.filter(c => c._id !== cat._id);
      setLocalCats(next);
      setCategories(next);
    } catch (err) {
      console.error('deleteCategory error', err);
      alert(err.message || 'Failed to delete category');
    } finally { setWorking(false); }
  };

  // handle file selection for upload and generate previews
  const handleFiles = (files) => {
    if (!files) return;
    try { previews.forEach(u => URL.revokeObjectURL(u)); } catch (e) {}
    const arr = Array.from(files).slice(0, 6);
    setSelectedFiles(arr);
    const p = arr.map(f => URL.createObjectURL(f));
    setPreviews(p);
  };

  const removeExistingImage = (url) => {
    setEditingImages(prev => prev.filter(x => (typeof x === 'string' ? x : x?.secure_url) !== url));
  };

  // realtime: subscribe to socket events and refetch categories when changed
  useEffect(() => {
    const API_BASE = import.meta.env.VITE_API_URL || '';
    if (!API_BASE) return;
    const socket = ioClient(API_BASE, { withCredentials: true });
    const handler = async () => {
      try {
        const res = await api.getCategories();
        if (res && res.data) {
          const flat = [];
          const walk = (nodes, parent = null) => {
            nodes.forEach(n => {
              flat.push({ _id: n._id || n.id, name: n.name, parentId: parent?._id ?? null, images: n.images || [], url: n.url });
              if (Array.isArray(n.children) && n.children.length) walk(n.children, n);
            });
          };
          walk(res.data || []);
          setLocalCats(flat);
          setCategories(flat);
        }
      } catch (e) {
        console.error('Failed to refresh categories after socket event', e);
      }
    };

    socket.on('connect', () => console.log('CategoryManager socket connected'));
    socket.on('categories:changed', handler);
    return () => {
      try { socket.off('categories:changed', handler); socket.close(); } catch (e) {}
    };
  }, [setCategories]);

  // cleanup generated object URLs on unmount
  useEffect(() => {
    return () => {
      try { previews.forEach(u => URL.revokeObjectURL(u)); } catch (e) {}
    };
  }, [previews]);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40">
      <div className="bg-white dark:bg-slate-800 rounded-2xl p-0 w-full max-w-4xl shadow-2xl border border-slate-200 dark:border-slate-700 overflow-hidden">
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200 dark:border-slate-700 bg-slate-50/60 dark:bg-slate-900/50">
          <h3 className="text-lg font-semibold text-slate-900 dark:text-slate-100">Manage Categories</h3>
          <div className="flex items-center gap-2">
            <button onClick={() => setTab('list')} className={`px-3 py-1 rounded-xl text-sm ${tab==='list' ? 'bg-emerald-600 text-white' : 'bg-white dark:bg-slate-700 text-slate-700 dark:text-slate-100'}`}>List</button>
            <button onClick={() => setTab('add')} className={`px-3 py-1 rounded-xl text-sm ${tab==='add' ? 'bg-emerald-600 text-white' : 'bg-white dark:bg-slate-700 text-slate-700 dark:text-slate-100'}`}>Add</button>
            <button onClick={onClose} className="ml-2 text-slate-500 hover:text-slate-700 dark:hover:text-slate-300">Close</button>
          </div>
        </div>

        {error && <div className="px-6 py-2 text-sm text-red-600 bg-red-50 dark:bg-red-900/30">{error}</div>}

        {tab === 'list' ? (
          <div className="p-6">
            <div className="mb-4">
              <input value={query} onChange={e => setQuery(e.target.value)} placeholder="Search categories..." className="w-full rounded-xl border px-3 py-2 bg-white dark:bg-slate-700" />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4 max-h-[60vh] overflow-y-auto pr-1">
              {filtered.map((c) => (
                <div key={c._id} className="rounded-xl border border-slate-200 dark:border-slate-700 overflow-hidden bg-white dark:bg-slate-800">
                  <div className="h-32 bg-slate-100 dark:bg-slate-700 flex items-center justify-center overflow-hidden">
                    {c && c.images && c.images[0] ? (
                      <img src={typeof c.images[0] === 'string' ? c.images[0] : c.images[0].secure_url || ''} alt={c.name} className="object-cover w-full h-full" />
                    ) : (
                      <div className="text-xs text-slate-400">No image</div>
                    )}
                  </div>
                  <div className="p-3 flex items-center justify-between gap-3">
                    <div className="min-w-0 flex-1">
                      {editingId === c._id ? (
                        <input
                          value={editingName}
                          onChange={e => setEditingName(e.target.value)}
                          className="w-full rounded-xl border px-2 py-1 bg-white dark:bg-slate-700"
                        />
                      ) : (
                        <div className="font-semibold text-slate-900 dark:text-slate-100 truncate" title={c.name}>{c.name}</div>
                      )}
                      {c.parentId && <div className="text-xs text-slate-500 truncate">Parent: {c.parentId}</div>}
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      {editingId === c._id ? (
                        <>
                          <button onClick={saveEdit} disabled={working} className="px-3 py-1 bg-emerald-600 text-white rounded-xl">Save</button>
                          <button onClick={() => { setEditingId(null); setEditingName(''); setEditingUrl(''); setEditingImages([]); setSelectedFiles([]); setPreviews([]); }} className="px-3 py-1 bg-slate-100 text-black rounded-xl dark:bg-slate-700 dark:text-white">Cancel</button>
                        </>
                      ) : (
                        <>
                          <button onClick={() => startEdit(c)} className="px-3 py-1 bg-blue-50 text-black rounded-xl dark:bg-blue-900/30 dark:text-white">Edit</button>
                          <button onClick={() => remove(c)} className="px-3 py-1 bg-red-50 text-black rounded-xl dark:bg-red-900/30 dark:text-white">Delete</button>
                        </>
                      )}
                    </div>
                  </div>

                  {editingId === c._id && (
                    <div className="px-3 pb-3 space-y-3">
                      <div>
                        <div className="text-xs text-slate-600 dark:text-slate-300 mb-2">Existing images</div>
                        <div className="flex gap-2 flex-wrap">
                          {editingImages && editingImages.length > 0 ? (
                            editingImages.map((img, idx) => {
                              const url = typeof img === 'string' ? img : img?.secure_url || '';
                              return (
                                <div key={idx} className="relative">
                                  <img src={url} alt={`img-${idx}`} className="w-16 h-16 object-cover rounded border" />
                                  <button onClick={() => removeExistingImage(url)} className="absolute -top-2 -right-2 bg-red-600 text-white rounded-full w-5 h-5 text-xs">×</button>
                                </div>
                              );
                            })
                          ) : (
                            <div className="text-xs text-slate-500">No images</div>
                          )}
                        </div>
                      </div>

                      <div>
                        <div className="text-xs text-slate-600 dark:text-slate-300 mb-1">Upload new images (optional)</div>
                        <input type="file" accept="image/*" multiple onChange={e => handleFiles(e.target.files)} className="text-sm" />
                        {previews && previews.length > 0 && (
                          <div className="mt-2 flex gap-2 flex-wrap">
                            {previews.map((p, idx) => (
                              <img key={idx} src={p} alt={`preview-${idx}`} className="w-16 h-16 object-cover rounded-md border" />
                            ))}
                          </div>
                        )}
                      </div>

                      <div>
                        <label className="text-xs text-slate-600 dark:text-slate-300 mb-1 block">URL (optional)</label>
                        <input
                          value={editingUrl}
                          onChange={e => setEditingUrl(e.target.value)}
                          placeholder="https://example.com"
                          className="w-full rounded-xl border px-3 py-2 bg-white dark:bg-slate-700 text-sm"
                        />
                      </div>

                      {/* Sticky action bar for small screens */}
                      <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-200 dark:border-slate-700">
                        <button onClick={saveEdit} disabled={working} className="px-3 py-1 bg-emerald-600 text-white rounded-xl">Save</button>
                        <button onClick={() => { setEditingId(null); setEditingName(''); setEditingUrl(''); setEditingImages([]); setSelectedFiles([]); setPreviews([]); }} className="px-3 py-1 bg-slate-100 text-black rounded-xl dark:bg-slate-700 dark:text-white">Cancel</button>
                      </div>
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>
        ) : (
          <div className="p-6 space-y-4">
            <div className="grid gap-3">
              <label className="text-sm">Name
                <input value={newName} onChange={e => setNewName(e.target.value)} placeholder="New category name" className="mt-1 w-full rounded-xl border px-3 py-2 bg-white dark:bg-slate-700" />
              </label>
              <label className="text-sm">URL (optional)
                <input value={newUrl || ''} onChange={e => setNewUrl(e.target.value)} placeholder="https://example.com" className="mt-1 w-full rounded-xl border px-3 py-2 bg-white dark:bg-slate-700" />
              </label>
                            <label className="text-sm">Images
                <input type="file" accept="image/*" multiple onChange={e => handleFiles(e.target.files)} className="mt-1 text-sm" />
              </label>
              {previews && previews.length > 0 && (
                <div className="mt-1 flex gap-2 flex-wrap">
                  {previews.map((p, idx) => (
                    <img key={idx} src={p} alt={`preview-${idx}`} className="w-16 h-16 object-cover rounded-md border" />
                  ))}
                </div>
              )}
            </div>
            <div className="flex items-center justify-end gap-2">
              <button onClick={() => { setNewName(''); setNewUrl(''); setSelectedFiles([]); setPreviews([]); setTab('list'); }} className="px-4 py-2 rounded border">Cancel</button>
              <button onClick={addCategory} disabled={working} className="px-4 py-2 bg-blue-600 text-white rounded-xl">{working ? 'Working...' : 'Add Category'}</button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
