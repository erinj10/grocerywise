import React from 'react';
import { io as ioClient } from 'socket.io-client';
import * as api from '../../utils/api';

function NodeRow({ node, level, onAddChild, onEdit, onDelete, onMoveUp, onMoveDown }) {
  const hasChildren = Array.isArray(node.children) && node.children.length > 0;
  const [open, setOpen] = React.useState(true);

  return (
    <div className="w-full">
      <div className="flex items-center gap-2 py-2 px-2 rounded hover:bg-slate-50 dark:hover:bg-slate-800/60">
        <button
          onClick={() => setOpen(!open)}
          className={`w-6 h-6 grid place-items-center rounded ${hasChildren ? 'bg-slate-200 dark:bg-slate-700' : 'opacity-0 pointer-events-none'}`}
          aria-label={open ? 'Collapse' : 'Expand'}
        >
          {hasChildren ? (open ? '−' : '+') : ''}
        </button>
        <div className="w-10 h-10 rounded bg-slate-100 dark:bg-slate-700 overflow-hidden flex items-center justify-center">
          {node.images && node.images[0] ? (
            <img src={typeof node.images[0] === 'string' ? node.images[0] : node.images[0].secure_url || ''} alt={node.name} className="object-cover w-full h-full" />
          ) : (
            <span className="text-xs text-slate-400">No image</span>
          )}
        </div>
        <div className="min-w-0 flex-1">
          <div className="truncate font-medium text-slate-900 dark:text-slate-100" title={node.name}>{node.name}</div>
          {node.parentId && <div className="text-xs text-slate-500">Parent: {String(node.parentId)}</div>}
        </div>
        <div className="flex items-center gap-2">
          <button onClick={() => onMoveUp(node)} className="px-2 py-1 text-xs rounded bg-slate-100 dark:bg-slate-700">Up</button>
          <button onClick={() => onMoveDown(node)} className="px-2 py-1 text-xs rounded bg-slate-100 dark:bg-slate-700">Down</button>
          <button onClick={() => onAddChild(node)} className="px-2 py-1 text-xs rounded bg-emerald-600 text-white">Add child</button>
          <button onClick={() => onEdit(node)} className="px-2 py-1 text-xs rounded bg-blue-600 text-white">Edit</button>
          <button onClick={() => onDelete(node)} className="px-2 py-1 text-xs rounded bg-red-600 text-white">Delete</button>
        </div>
      </div>
      {hasChildren && open && (
        <div className="pl-6 border-l border-slate-200 dark:border-slate-700 ml-3">
          {node.children.map(child => (
            <NodeRow key={child._id} node={child} level={level + 1} onAddChild={onAddChild} onEdit={onEdit} onDelete={onDelete} onMoveUp={onMoveUp} onMoveDown={onMoveDown} />
          ))}
        </div>
      )}
    </div>
  );
}

function EditModal({ open, initial, onClose, onSave }) {
  const [name, setName] = React.useState(initial?.name || '');
  const [files, setFiles] = React.useState([]);
  const [previews, setPreviews] = React.useState([]);
  const [images, setImages] = React.useState(initial?.images || []);
  React.useEffect(() => {
    setName(initial?.name || '');
    setImages(initial?.images || []);
    setFiles([]);
    setPreviews([]);
  }, [initial]);

  if (!open) return null;

  const onPick = (fileList) => {
    const arr = Array.from(fileList || []).slice(0, 6);
    setFiles(arr);
    setPreviews(arr.map(f => URL.createObjectURL(f)));
  };

  const removeExisting = (url) => {
    setImages(prev => prev.filter(x => (typeof x === 'string' ? x : x?.secure_url) !== url));
  };

  const save = () => onSave({ name: name.trim(), files, images });

  return (
    <div className="fixed inset-0 z-[99] bg-black/40 grid place-items-center p-4">
      <div className="w-full max-w-xl rounded-2xl bg-white dark:bg-slate-800 p-5 border border-slate-200 dark:border-slate-700">
        <div className="flex items-center justify-between mb-3">
          <h3 className="text-lg font-semibold">{initial?._id ? 'Edit Category' : 'Add Category'}</h3>
          <button onClick={onClose} className="text-slate-500">Close</button>
        </div>
        <div className="grid gap-3">
          <label className="text-sm">Name
            <input value={name} onChange={e => setName(e.target.value)} className="mt-1 w-full rounded-xl border px-3 py-2 bg-white dark:bg-slate-700" />
          </label>
          <div>
            <div className="text-sm mb-1">Images</div>
            <div className="flex gap-2 flex-wrap mb-2">
              {images && images.length > 0 ? images.map((img, i) => {
                const url = typeof img === 'string' ? img : img?.secure_url || '';
                return (
                  <div key={i} className="relative">
                    <img src={url} className="w-16 h-16 object-cover rounded border" />
                    <button onClick={() => removeExisting(url)} className="absolute -top-2 -right-2 bg-red-600 text-white rounded-full w-5 h-5 text-xs">×</button>
                  </div>
                );
              }) : <div className="text-xs text-slate-500">No images</div>}
            </div>
            <input type="file" accept="image/*" multiple onChange={e => onPick(e.target.files)} className="text-sm" />
            {previews.length > 0 && (
              <div className="mt-2 flex gap-2 flex-wrap">
                {previews.map((p, i) => (
                  <img key={i} src={p} className="w-16 h-16 object-cover rounded border" />
                ))}
              </div>
            )}
          </div>
        </div>
        <div className="flex items-center justify-end gap-2 mt-4">
          <button onClick={onClose} className="px-4 py-2 rounded border">Cancel</button>
          <button onClick={save} className="px-4 py-2 rounded bg-emerald-600 text-white">Save</button>
        </div>
      </div>
    </div>
  );
}

export default function SideMenuCategories() {
  const [tree, setTree] = React.useState([]);
  const [loading, setLoading] = React.useState(true);
  const [modalOpen, setModalOpen] = React.useState(false);
  const [editing, setEditing] = React.useState(null);
  const [parentForNew, setParentForNew] = React.useState(null);
  const [search, setSearch] = React.useState('');

  const fetchTree = React.useCallback(async () => {
    try {
      setLoading(true);
      const res = await api.getCategories();
      setTree(res?.data || []);
    } catch (e) {
      console.error('Failed to fetch categories', e);
    } finally { setLoading(false); }
  }, []);

  React.useEffect(() => { fetchTree(); }, [fetchTree]);

  React.useEffect(() => {
    const API_BASE = import.meta.env.VITE_API_URL || '';
    if (!API_BASE) return;
    const socket = ioClient(API_BASE, { withCredentials: true });
    const handler = () => fetchTree();
    socket.on('categories:changed', handler);
    return () => { try { socket.off('categories:changed', handler); socket.close(); } catch (e) {} };
  }, [fetchTree]);

  const openAdd = (parent = null) => { setParentForNew(parent); setEditing(null); setModalOpen(true); };
  const openEdit = (node) => { setEditing(node); setParentForNew(null); setModalOpen(true); };

  const saveModal = async ({ name, files, images }) => {
    try {
      if (editing && editing._id) {
        // update existing
        if (files && files.length > 0) {
          const form = new FormData();
          form.append('name', name);
          files.forEach(f => form.append('images', f));
          await api.updateCategoryWithFiles(editing._id, form);
        } else {
          await api.updateCategory(editing._id, { name, images });
        }
      } else {
        // create new under parentForNew
        if (files && files.length > 0) {
          const form = new FormData();
          form.append('name', name);
          if (parentForNew?._id) form.append('parentId', parentForNew._id);
          files.forEach(f => form.append('images', f));
          await api.createCategoryWithFiles(form);
        } else {
          const payload = { name };
          if (parentForNew?._id) payload.parentId = parentForNew._id;
          await api.createCategory(payload);
        }
      }
      setModalOpen(false);
      setEditing(null);
      setParentForNew(null);
      await fetchTree();
    } catch (e) {
      console.error('Save failed', e);
      alert(e.message || 'Failed to save');
    }
  };

  const removeNode = async (node) => {
    if (!window.confirm(`Delete "${node.name}"? This may also remove subcategories.`)) return;
    try {
      await api.deleteCategory(node._id, true);
      await fetchTree();
    } catch (e) {
      console.error('Delete failed', e);
      alert(e.message || 'Failed to delete');
    }
  };

  // Simple move up/down: reorders siblings locally only (no server ordering yet)
  const moveSibling = (node, dir) => {
    const reorder = (arr) => {
      const idx = arr.findIndex(n => n._id === node._id);
      if (idx === -1) return arr;
      if (dir === 'up' && idx > 0) {
        const tmp = arr[idx - 1];
        arr[idx - 1] = arr[idx];
        arr[idx] = tmp;
      }
      if (dir === 'down' && idx < arr.length - 1) {
        const tmp = arr[idx + 1];
        arr[idx + 1] = arr[idx];
        arr[idx] = tmp;
      }
      return arr;
    };

    const clone = structuredClone(tree);
    const dfs = (nodes) => {
      for (let i = 0; i < nodes.length; i++) {
        if (nodes[i]._id === node._id) return true;
        if (nodes[i].children && nodes[i].children.length) {
          if (dfs(nodes[i].children)) return true;
        }
      }
      return false;
    };

    // find parent array and reorder
    const stack = [{ parent: null, arr: clone }];
    while (stack.length) {
      const { parent, arr } = stack.pop();
      const idx = arr.findIndex(n => n._id === node._id);
      if (idx !== -1) {
        reorder(arr);
        break;
      }
      for (const n of arr) {
        if (n.children && n.children.length) stack.push({ parent: n, arr: n.children });
      }
    }
    setTree(clone);
  };

  const filterTree = (nodes, q) => {
    if (!q) return nodes;
    const res = [];
    for (const n of nodes) {
      const childFiltered = filterTree(n.children || [], q);
      if ((n.name || '').toLowerCase().includes(q) || childFiltered.length) {
        res.push({ ...n, children: childFiltered });
      }
    }
    return res;
  };

  const filteredTree = React.useMemo(() => filterTree(tree, search.toLowerCase()), [tree, search]);

  return (
    <div className="p-4 md:p-6 lg:p-8 bg-gradient-to-br from-slate-50 via-blue-50 to-indigo-50 dark:from-slate-900 dark:via-slate-800 dark:to-slate-900 min-h-screen">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-3xl font-bold">Side Menu Categories</h1>
          <p className="text-sm text-slate-500">Manage categories shown in the client side menu (with subcategories).</p>
        </div>
        <div className="flex items-center gap-2">
          <input value={search} onChange={e => setSearch(e.target.value)} placeholder="Search..." className="px-3 py-2 rounded border" />
          <button onClick={() => openAdd(null)} className="px-4 py-2 rounded bg-emerald-600 text-white">Add Root</button>
        </div>
      </div>

      <div className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 p-3">
        {loading ? (
          <div className="p-4">Loading...</div>
        ) : filteredTree.length === 0 ? (
          <div className="p-4">No categories</div>
        ) : (
          filteredTree.map(n => (
            <NodeRow
              key={n._id}
              node={n}
              level={0}
              onAddChild={parent => openAdd(parent)}
              onEdit={openEdit}
              onDelete={removeNode}
              onMoveUp={(node) => moveSibling(node, 'up')}
              onMoveDown={(node) => moveSibling(node, 'down')}
            />
          ))
        )}
      </div>

      <EditModal
        open={modalOpen}
        initial={editing}
        onClose={() => { setModalOpen(false); setEditing(null); setParentForNew(null); }}
        onSave={saveModal}
      />
    </div>
  );
}
