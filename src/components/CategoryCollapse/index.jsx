import React from "react";
import { io as ioClient } from 'socket.io-client';

function Tree({ nodes = [], level = 0 }) {
  const [open, setOpen] = React.useState({});
  const toggle = (id) => setOpen(prev => ({ ...prev, [id]: !prev[id] }));

  return (
    <ul className={`pl-${Math.min(level * 3, 12)}`}>
      {nodes.map(node => {
        const hasChildren = Array.isArray(node.children) && node.children.length > 0;
        const isOpen = !!open[node._id];
        return (
          <li key={node._id} className="py-1">
            <div className="flex items-center gap-2">
              {hasChildren ? (
                <button
                  onClick={() => toggle(node._id)}
                  className="text-sm text-emerald-600 hover:underline"
                  aria-expanded={isOpen}
                >
                  {isOpen ? '−' : '+'}
                </button>
              ) : (
                <span className="w-4 inline-block" />
              )}
              <span className="text-sm text-gray-800 dark:text-gray-100">{node.name}</span>
            </div>
            {hasChildren && isOpen && (
              <Tree nodes={node.children} level={level + 1} />
            )}
          </li>
        );
      })}
    </ul>
  );
}

const CategoryCollapse = () => {
  const [data, setData] = React.useState([]);
  const [loading, setLoading] = React.useState(true);

  const fetchCategories = React.useCallback(async () => {
    try {
      setLoading(true);
      const API_BASE = import.meta.env.VITE_API_URL || '';
      if (!API_BASE) return setLoading(false);
      const res = await fetch(`${API_BASE}/api/category`, { credentials: 'include' });
      if (!res.ok) return setLoading(false);
      const body = await res.json();
      setData(body?.data || []);
    } catch (e) {
      // ignore
      console.error('CategoryCollapse: fetch failed', e);
    } finally {
      setLoading(false);
    }
  }, []);

  React.useEffect(() => {
    fetchCategories();
  }, [fetchCategories]);

  React.useEffect(() => {
    const API_BASE = import.meta.env.VITE_API_URL || '';
    if (!API_BASE) return;
    const socket = ioClient(API_BASE);
    const handler = () => fetchCategories();
    socket.on('categories:changed', handler);
    return () => { try { socket.off('categories:changed', handler); socket.close(); } catch (e) {} };
  }, [fetchCategories]);

  if (loading) return <div className="text-sm text-gray-500">Loading categories...</div>;
  if (!data || data.length === 0) return <div className="text-sm text-gray-500">No categories</div>;

  return (
    <div className="CategoryCollapse">
      <Tree nodes={data} />
    </div>
  );
};

export default CategoryCollapse;