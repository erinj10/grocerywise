import React, { useState, useEffect, useMemo } from 'react';
import Toasts from '../../Components/Toasts';
import { FiUserPlus, FiUserCheck, FiTrash2, FiDownload, FiUpload, FiSearch, FiEdit, FiEye, FiFilter, FiMail, FiPhone, FiCalendar, FiUsers, FiShield, FiActivity, FiTrendingUp, FiSettings, FiLock } from 'react-icons/fi';
import { HiOutlineSparkles } from 'react-icons/hi';

// Available permissions with human labels
const ALL_PERMISSIONS = [
  { id: 'manage_users', label: 'Manage users' },
  { id: 'manage_products', label: 'Manage products' },
  { id: 'manage_orders', label: 'Manage orders' },
  { id: 'view_logs', label: 'View logs' },
  { id: 'manage_categories', label: 'Manage categories' },
];

const defaultRoles = [
  { id: 'admin', name: 'Admin', permissions: ['manage_users', 'manage_products', 'manage_orders', 'view_logs', 'manage_categories'] },
  { id: 'editor', name: 'Editor', permissions: ['manage_products'] },
  { id: 'viewer', name: 'Viewer', permissions: [] },
];

const defaultUsers = [
  { id: 1, name: 'Super Admin', email: 'admin@example.com', role: 'admin', active: true },
  { id: 2, name: 'Content Editor', email: 'editor@example.com', role: 'editor', active: true },
];

export default function UsersPage() {
  const [roles, setRoles] = useState(() => {
    try { const s = localStorage.getItem('gw_roles'); return s ? JSON.parse(s) : defaultRoles; } catch { return defaultRoles; }
  });
  const [users, setUsers] = useState(() => {
    try { const s = localStorage.getItem('gw_users'); return s ? JSON.parse(s) : defaultUsers; } catch { return defaultUsers; }
  });
  const [logs, setLogs] = useState(() => {
    try { const s = localStorage.getItem('gw_user_logs'); return s ? JSON.parse(s) : []; } catch { return []; }
  });

  const [isRoleModalOpen, setIsRoleModalOpen] = useState(false);
  const [editingRole, setEditingRole] = useState(null);
  const [roleForm, setRoleForm] = useState({ id: '', name: '', permissions: [] });

  const [isUserModalOpen, setIsUserModalOpen] = useState(false);
  const [editingUser, setEditingUser] = useState(null);
  const [userForm, setUserForm] = useState({ name: '', email: '', role: 'viewer', active: true });

  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleteConfirmation, setDeleteConfirmation] = useState('');
  const [isBulkDelete, setIsBulkDelete] = useState(false);
  const [isProfileModalOpen, setIsProfileModalOpen] = useState(false);
  const [userDetails, setUserDetails] = useState(null);
  const [statusFilter, setStatusFilter] = useState('all');
  const [sortBy, setSortBy] = useState('name');
  const [sortOrder, setSortOrder] = useState('asc');
  const [showFilters, setShowFilters] = useState(false);

  const [toasts, setToasts] = useState([]);
  // UI state: search, sort, pagination, selection
  const [query, setQuery] = useState('');
  const [roleFilter, setRoleFilter] = useState('all');
  const [sortKey, setSortKey] = useState('name');
  const [sortDir, setSortDir] = useState('asc');
  const [page, setPage] = useState(1);
  const [perPage, setPerPage] = useState(6);
  const [selected, setSelected] = useState([]);

  useEffect(() => { localStorage.setItem('gw_roles', JSON.stringify(roles)); }, [roles]);
  useEffect(() => { localStorage.setItem('gw_users', JSON.stringify(users)); }, [users]);
  useEffect(() => { localStorage.setItem('gw_user_logs', JSON.stringify(logs)); }, [logs]);

  const pushToast = (message, type = 'info', timeout = 5000) => {
    const id = Date.now() + Math.floor(Math.random() * 10000);
    setToasts(prev => [{ id, message, type }, ...prev]);
    setTimeout(() => setToasts(prev => prev.filter(t => t.id !== id)), timeout);
  };

  const logAction = (actor = 'system', action = '') => {
    const entry = { id: Date.now(), actor, action, ts: new Date().toISOString() };
    setLogs(prev => [entry, ...prev]);
  };

  // Computed admin stats
  const adminStats = useMemo(() => {
    const total = users.length;
    const active = users.filter(u => u.active).length;
    const inactive = users.filter(u => !u.active).length;
    const admins = users.filter(u => u.role === 'admin').length;
    const editors = users.filter(u => u.role === 'editor').length;
    const viewers = users.filter(u => u.role === 'viewer').length;
    return { total, active, inactive, admins, editors, viewers };
  }, [users]);

  // Filtered and sorted users
  const filteredUsers = useMemo(() => {
    let list = users.filter(u => {
      const matchesQuery = !query.trim() ||
        (u.name || '').toLowerCase().includes(query.toLowerCase()) ||
        (u.email || '').toLowerCase().includes(query.toLowerCase());
      const matchesRole = roleFilter === 'all' || u.role === roleFilter;
      const matchesStatus = statusFilter === 'all' ||
        (statusFilter === 'active' && u.active) ||
        (statusFilter === 'inactive' && !u.active);
      return matchesQuery && matchesRole && matchesStatus;
    });

    list.sort((a, b) => {
      const aVal = (a[sortBy] || '').toString().toLowerCase();
      const bVal = (b[sortBy] || '').toString().toLowerCase();
      if (sortOrder === 'asc') return aVal > bVal ? 1 : -1;
      return aVal < bVal ? 1 : -1;
    });

    return list;
  }, [users, query, roleFilter, statusFilter, sortBy, sortOrder]);

  const totalPages = Math.max(1, Math.ceil(filteredUsers.length / perPage));
  useEffect(() => { if (page > totalPages) setPage(totalPages); }, [totalPages]);
  const pageUsers = useMemo(() => filteredUsers.slice((page - 1) * perPage, page * perPage), [filteredUsers, page, perPage]);

  // Selection helpers for bulk actions
  const toggleSelect = (id) => setSelected(prev => prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id]);
  const selectAllOnPage = () => setSelected(prev => {
    const ids = pageUsers.map(u => u.id);
    const allSelected = ids.every(id => prev.includes(id));
    if (allSelected) return prev.filter(x => !ids.includes(x));
    return Array.from(new Set([...prev, ...ids]));
  });

  const bulkActivate = () => {
    if (selected.length === 0) return pushToast('No users selected', 'error');
    setUsers(prev => prev.map(u => selected.includes(u.id) ? { ...u, active: true } : u));
    pushToast('Selected users activated', 'success');
    logAction('admin', `Activated ${selected.length} users`);
    setSelected([]);
  };
  const bulkDeactivate = () => {
    if (selected.length === 0) return pushToast('No users selected', 'error');
    setUsers(prev => prev.map(u => selected.includes(u.id) ? { ...u, active: false } : u));
    pushToast('Selected users deactivated', 'success');
    logAction('admin', `Deactivated ${selected.length} users`);
    setSelected([]);
  };

  // Export/Import
  const usersToCSV = (list) => {
    const rows = [['id', 'name', 'email', 'role', 'active']];
    list.forEach(u => rows.push([u.id, u.name, u.email, u.role, u.active]));
    return rows.map(r => r.map(c => `"${String(c).replace(/"/g,'""')}"`).join(',')).join('\n');
  };
  const exportCSV = () => {
    const csv = usersToCSV(filteredUsers);
    const blob = new Blob([csv], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = 'users.csv'; a.click(); URL.revokeObjectURL(url);
    pushToast('CSV exported', 'success');
  };
  const exportJSON = () => {
    navigator.clipboard?.writeText(JSON.stringify(filteredUsers, null, 2));
    pushToast('Users copied to clipboard (JSON)', 'success');
  };
  const importJSONFile = (file) => {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (e) => {
      try {
        const arr = JSON.parse(e.target.result);
        if (!Array.isArray(arr)) throw new Error('Invalid JSON');
        const normalized = arr.map(u => ({ id: u.id || Date.now() + Math.random(), name: u.name || '', email: u.email || '', role: u.role || roles[0]?.id || 'viewer', active: !!u.active }));
        setUsers(prev => [...prev, ...normalized]);
        pushToast(`Imported ${normalized.length} users`, 'success');
        logAction('admin', `Imported ${normalized.length} users`);
      } catch (err) { pushToast('Import failed: invalid JSON', 'error'); }
    };
    reader.readAsText(file);
  };

  // Role CRUD
  const openRoleModal = (role = null) => {
    setEditingRole(role);
    setRoleForm(role ? { ...role } : { id: '', name: '', permissions: [] });
    setIsRoleModalOpen(true);
  };
  const saveRole = (e) => {
    e.preventDefault();
    if (!roleForm.name || roleForm.name.trim().length < 2) return pushToast('Role name too short', 'error');
    if (editingRole) {
      setRoles(prev => prev.map(r => r.id === editingRole.id ? { ...roleForm, id: editingRole.id } : r));
      pushToast('Role updated', 'success');
      logAction('admin', `Updated role ${roleForm.name}`);
    } else {
      const id = roleForm.id ? roleForm.id.trim() : roleForm.name.toLowerCase().replace(/\s+/g, '-');
      setRoles(prev => [...prev, { ...roleForm, id }]);
      pushToast('Role created', 'success');
      logAction('admin', `Created role ${roleForm.name}`);
    }
    setIsRoleModalOpen(false);
  };
  const deleteRole = (id) => {
    if (!window.confirm('Delete role?')) return;
    setRoles(prev => prev.filter(r => r.id !== id));
    pushToast('Role deleted', 'success');
    logAction('admin', `Deleted role ${id}`);
  };

  // User CRUD
  const openUserModal = (u = null) => {
    setEditingUser(u);
    setUserForm(u ? { ...u } : { name: '', email: '', role: roles[roles.length - 1]?.id || 'viewer', active: true });
    setIsUserModalOpen(true);
  };
  const saveUser = (e) => {
    e.preventDefault();
    if (!userForm.name || !userForm.email) return pushToast('Fill name and email', 'error');
    if (editingUser) {
      setUsers(prev => prev.map(x => x.id === editingUser.id ? { ...userForm, id: editingUser.id } : x));
      pushToast('User updated', 'success');
      logAction('admin', `Updated user ${userForm.email}`);
    } else {
      const id = Date.now();
      setUsers(prev => [...prev, { ...userForm, id }]);
      pushToast('User created', 'success');
      logAction('admin', `Created user ${userForm.email}`);
    }
    setIsUserModalOpen(false);
  };
  const openDeleteModal = (id, isBulk = false) => {
    setDeleteTarget(id);
    setIsBulkDelete(isBulk);
    setDeleteConfirmation('');
    setIsDeleteModalOpen(true);
  };

  const confirmDelete = () => {
    if (deleteConfirmation.toLowerCase() !== 'i confirm') {
      pushToast('Please type "i confirm" to proceed', 'error');
      return;
    }

    if (isBulkDelete) {
      setUsers(prev => prev.filter(u => !deleteTarget.includes(u.id)));
      pushToast(`${deleteTarget.length} users deleted`, 'success');
      logAction('admin', `Bulk deleted ${deleteTarget.length} users`);
      setSelected([]);
    } else {
      setUsers(prev => prev.filter(u => u.id !== deleteTarget));
      pushToast('User deleted', 'success');
      logAction('admin', `Deleted user ${deleteTarget}`);
    }
    setIsDeleteModalOpen(false);
  };

  const openProfile = (user) => {
    setUserDetails(user);
    setIsProfileModalOpen(true);
  };

  const bulkDelete = () => {
    if (selected.length === 0) return pushToast('No users selected', 'error');
    openDeleteModal(selected, true);
  };

  const toggleUserActive = (id) => {
    setUsers(prev => prev.map(u => u.id === id ? { ...u, active: !u.active } : u));
    logAction('admin', `Toggled active for user ${id}`);
  };

  const clearLogs = () => {
    if (!window.confirm('Clear all logs?')) return;
    setLogs([]);
    pushToast('Logs cleared', 'success');
  };

  // Add StatCard component
  const StatCard = ({ icon: Icon, title, value, color = 'blue', trend }) => (
    <div className="bg-white dark:bg-slate-800 rounded-xl p-4 shadow-sm border border-gray-100 dark:border-slate-700 hover:shadow-md transition-all duration-300 hover:scale-105 animate-fadeIn">
      <div className="flex items-center justify-between">
        <div>
          <p className="text-sm text-slate-500 dark:text-slate-300">{title}</p>
          <p className="text-2xl font-bold text-slate-900 dark:text-slate-100">{value}</p>
          {trend && <p className="text-xs text-green-600 flex items-center gap-1"><FiTrendingUp /> {trend}</p>}
        </div>
        <div className={`p-3 rounded-full ${color === 'blue' ? 'bg-blue-100 text-blue-600' : color === 'green' ? 'bg-green-100 text-green-600' : color === 'yellow' ? 'bg-yellow-100 text-yellow-600' : color === 'purple' ? 'bg-purple-100 text-purple-600' : 'bg-red-100 text-red-600'} dark:${color === 'blue' ? 'bg-blue-900/20 text-blue-400' : color === 'green' ? 'bg-green-900/20 text-green-400' : color === 'yellow' ? 'bg-yellow-900/20 text-yellow-400' : color === 'purple' ? 'bg-purple-900/20 text-purple-400' : 'bg-red-900/20 text-red-400'}`}>
          <Icon className="w-6 h-6" />
        </div>
      </div>
    </div>
  );

  const SkeletonLoader = () => (
    <div className="animate-pulse">
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-6">
        {[...Array(4)].map((_, i) => (
          <div key={i} className="bg-white dark:bg-slate-800 rounded-xl p-4">
            <div className="flex items-center justify-between">
              <div className="space-y-2">
                <div className="h-4 bg-slate-200 dark:bg-slate-700 rounded w-20"></div>
                <div className="h-6 bg-slate-200 dark:bg-slate-700 rounded w-16"></div>
              </div>
              <div className="w-12 h-12 bg-slate-200 dark:bg-slate-700 rounded-full"></div>
            </div>
          </div>
        ))}
      </div>
      <div className="bg-white dark:bg-slate-800 rounded-xl p-4">
        <div className="h-12 bg-slate-200 dark:bg-slate-700 rounded mb-4"></div>
        <div className="space-y-3">
          {[...Array(5)].map((_, i) => (
            <div key={i} className="flex items-center space-x-4">
              <div className="w-10 h-10 bg-slate-200 dark:bg-slate-700 rounded-full"></div>
              <div className="flex-1 space-y-2">
                <div className="h-4 bg-slate-200 dark:bg-slate-700 rounded w-1/4"></div>
                <div className="h-3 bg-slate-200 dark:bg-slate-700 rounded w-1/2"></div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );

  return (
    <div className="p-6 text-slate-900 dark:text-slate-100 min-h-screen bg-gray-50 dark:bg-slate-900">
      {/* Header */}
      <div className="bg-gradient-to-r from-purple-600 to-blue-600 text-white rounded-xl shadow-lg p-6 mb-6 animate-fadeIn">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-3xl font-bold mb-2">Admin Account Management</h1>
            <p className="text-purple-100">Comprehensive control over administrative accounts, roles, and system permissions</p>
          </div>
          <div className="hidden md:flex items-center gap-4">
            <FiShield className="w-8 h-8 text-white/80" />
          </div>
        </div>
      </div>

      {/* Stats Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-6">
        <StatCard icon={FiUsers} title="Total Admins" value={adminStats.total} color="blue" trend="+5%" />
        <StatCard icon={FiUserCheck} title="Active Admins" value={adminStats.active} color="green" />
        <StatCard icon={FiUserX} title="Inactive" value={adminStats.inactive} color="yellow" />
        <StatCard icon={FiShield} title="Administrators" value={adminStats.admins} color="purple" />
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-4 gap-6 mb-4">
        <section className="xl:col-span-1 bg-white dark:bg-slate-800 rounded-xl p-6 shadow-lg border border-gray-100 dark:border-slate-700">
          <div className="flex items-center gap-3 mb-4">
            <FiSettings className="w-5 h-5 text-slate-600 dark:text-slate-400" />
            <h2 className="font-semibold text-lg">Roles & Permissions</h2>
          </div>
          <div className="space-y-3">
            {roles.map((r, index) => (
              <div key={r.id} className="group p-3 border border-gray-100 dark:border-slate-700 rounded-lg hover:border-blue-200 dark:hover:border-blue-700 transition-all duration-200 animate-fadeIn" style={{ animationDelay: `${index * 100}ms` }}>
                <div className="flex items-center justify-between gap-3">
                  <div className="flex-1">
                    <div className="font-medium text-slate-900 dark:text-slate-100">{r.name}</div>
                    <div className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                      {r.permissions && r.permissions.length > 0
                        ? r.permissions.map(pid => ALL_PERMISSIONS.find(p => p.id === pid)?.label || pid).join(', ')
                        : 'No permissions assigned'}
                    </div>
                  </div>
                  <div className="flex gap-2 opacity-0 group-hover:opacity-100 transition-opacity">
                    <button
                      onClick={() => openRoleModal(r)}
                      className="p-1.5 text-blue-600 hover:bg-blue-50 dark:hover:bg-blue-900/20 rounded-lg transition-colors"
                      title="Edit Role"
                    >
                      <FiEdit className="w-4 h-4" />
                    </button>
                    <button
                      onClick={() => deleteRole(r.id)}
                      className="p-1.5 text-red-600 hover:bg-red-50 dark:hover:bg-red-900/20 rounded-lg transition-colors"
                      title="Delete Role"
                    >
                      <FiTrash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>

          <div className="mt-6 pt-4 border-t border-gray-200 dark:border-slate-700">
            <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-3">Apply role to selected admins</label>
            <div className="flex gap-2">
              <select
                id="applyRoleSelect"
                className="flex-1 px-3 py-2 border border-gray-300 dark:border-slate-600 rounded-lg bg-white dark:bg-slate-700 dark:text-slate-100 focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all duration-200"
              >
                {roles.map(r => <option key={r.id} value={r.id}>{r.name}</option>)}
              </select>
              <button
                onClick={() => {
                  const sel = Array.from(document.getElementById('applyRoleSelect').options).find(o => o.selected)?.value;
                  if (!sel) return pushToast('Pick a role', 'error');
                  if (selected.length === 0) return pushToast('No admins selected', 'error');
                  setUsers(prev => prev.map(u => selected.includes(u.id) ? { ...u, role: sel } : u));
                  pushToast('Role applied to selected admins', 'success');
                  logAction('admin', `Applied role ${sel} to ${selected.length} admins`);
                  setSelected([]);
                }}
                className="px-4 py-2 bg-gradient-to-r from-emerald-600 to-emerald-700 text-white rounded-lg hover:from-emerald-700 hover:to-emerald-800 transform hover:scale-105 transition-all duration-200 shadow-md"
              >
                <FiUserCheck className="w-4 h-4" />
              </button>
            </div>
          </div>
        </section>

        <section className="xl:col-span-3 bg-white dark:bg-slate-800 rounded-xl shadow-lg border border-gray-100 dark:border-slate-700 overflow-hidden">
          <div className="p-6 border-b border-gray-200 dark:border-slate-700">
            <div className="flex flex-col lg:flex-row gap-4 items-start lg:items-center justify-between">
              <div className="flex flex-col sm:flex-row gap-3 w-full lg:w-auto">
                <div className="relative flex-1 lg:w-80">
                  <FiSearch className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 transition-colors focus-within:text-blue-500" />
                  <input
                    placeholder="Search administrators..."
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    className="pl-10 pr-4 py-2.5 border border-gray-300 dark:border-slate-600 rounded-lg w-full bg-white dark:bg-slate-700 dark:text-slate-100 focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all duration-200"
                  />
                </div>
                <button
                  onClick={() => setShowFilters(!showFilters)}
                  className="flex items-center gap-2 px-4 py-2.5 border border-gray-300 dark:border-slate-600 rounded-lg bg-white dark:bg-slate-700 hover:bg-gray-50 dark:hover:bg-slate-600 transition-all duration-200"
                >
                  <FiFilter className="w-4 h-4" />
                  Filters
                </button>
              </div>

              <div className="flex items-center gap-3">
                <button onClick={() => openUserModal()} className="flex items-center gap-2 px-4 py-2.5 bg-gradient-to-r from-blue-600 to-blue-700 text-white rounded-lg hover:from-blue-700 hover:to-blue-800 transform hover:scale-105 transition-all duration-200 shadow-md">
                  <FiUserPlus className="w-4 h-4" />
                  Add Admin
                </button>
                <button onClick={() => openRoleModal()} className="flex items-center gap-2 px-4 py-2.5 border border-gray-300 dark:border-slate-600 rounded-lg bg-white dark:bg-slate-700 hover:bg-gray-50 dark:hover:bg-slate-600 transition-all duration-200">
                  <HiOutlineSparkles className="w-4 h-4" />
                  Add Role
                </button>
                {selected.length > 0 && (
                  <div className="flex items-center gap-2">
                    <span className="text-sm text-slate-600 dark:text-slate-300">{selected.length} selected</span>
                    <button onClick={bulkActivate} className="px-3 py-1.5 bg-green-600 text-white rounded-lg hover:bg-green-700 transition-colors text-sm">
                      <FiUserCheck className="w-4 h-4 inline mr-1" /> Activate
                    </button>
                    <button onClick={bulkDeactivate} className="px-3 py-1.5 bg-yellow-600 text-white rounded-lg hover:bg-yellow-700 transition-colors text-sm">
                      <FiUserX className="w-4 h-4 inline mr-1" /> Deactivate
                    </button>
                    <button onClick={bulkDelete} className="px-3 py-1.5 bg-red-600 text-white rounded-lg hover:bg-red-700 transition-colors text-sm">
                      <FiTrash2 className="w-4 h-4 inline mr-1" /> Delete
                    </button>
                  </div>
                )}
                <div className="flex items-center gap-2">
                  <button onClick={exportCSV} className="flex items-center gap-2 px-3 py-2.5 border border-gray-300 dark:border-slate-600 rounded-lg bg-white dark:bg-slate-700 hover:bg-gray-50 dark:hover:bg-slate-600 transition-all duration-200">
                    <FiDownload className="w-4 h-4" />
                    CSV
                  </button>
                  <button onClick={exportJSON} className="flex items-center gap-2 px-3 py-2.5 border border-gray-300 dark:border-slate-600 rounded-lg bg-white dark:bg-slate-700 hover:bg-gray-50 dark:hover:bg-slate-600 transition-all duration-200">
                    <FiDownload className="w-4 h-4" />
                    JSON
                  </button>
                  <label className="flex items-center gap-2 px-3 py-2.5 border border-gray-300 dark:border-slate-600 rounded-lg cursor-pointer bg-white dark:bg-slate-700 hover:bg-gray-50 dark:hover:bg-slate-600 transition-all duration-200">
                    <FiUpload className="w-4 h-4" />
                    Import
                    <input type="file" accept="application/json" onChange={(e) => importJSONFile(e.target.files?.[0])} className="hidden" />
                  </label>
                </div>
              </div>
            </div>

            {/* Advanced Filters */}
            {showFilters && (
              <div className="mt-4 pt-4 border-t border-gray-200 dark:border-slate-700 animate-slideDown">
                <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">Status</label>
                    <select
                      value={statusFilter}
                      onChange={(e) => setStatusFilter(e.target.value)}
                      className="w-full px-3 py-2 border border-gray-300 dark:border-slate-600 rounded-lg bg-white dark:bg-slate-700 dark:text-slate-100"
                    >
                      <option value="all">All Status</option>
                      <option value="active">Active</option>
                      <option value="inactive">Inactive</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">Role</label>
                    <select
                      value={roleFilter}
                      onChange={(e) => setRoleFilter(e.target.value)}
                      className="w-full px-3 py-2 border border-gray-300 dark:border-slate-600 rounded-lg bg-white dark:bg-slate-700 dark:text-slate-100"
                    >
                      <option value="all">All Roles</option>
                      {roles.map(r => <option key={r.id} value={r.id}>{r.name}</option>)}
                    </select>
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">Sort By</label>
                    <select
                      value={sortBy}
                      onChange={(e) => setSortBy(e.target.value)}
                      className="w-full px-3 py-2 border border-gray-300 dark:border-slate-600 rounded-lg bg-white dark:bg-slate-700 dark:text-slate-100"
                    >
                      <option value="name">Name</option>
                      <option value="email">Email</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">Order</label>
                    <select
                      value={sortOrder}
                      onChange={(e) => setSortOrder(e.target.value)}
                      className="w-full px-3 py-2 border border-gray-300 dark:border-slate-600 rounded-lg bg-white dark:bg-slate-700 dark:text-slate-100"
                    >
                      <option value="asc">Ascending</option>
                      <option value="desc">Descending</option>
                    </select>
                  </div>
                </div>
              </div>
            )}
          </div>

          <div className="overflow-x-auto">
            <table className="w-full">
              <thead className="bg-gray-50 dark:bg-slate-700">
                <tr>
                  <th className="px-6 py-4 text-left">
                    <input
                      type="checkbox"
                      checked={selected.length === pageUsers.length && pageUsers.length > 0}
                      onChange={selectAllOnPage}
                      className="rounded border-gray-300 text-blue-600 focus:ring-blue-500"
                    />
                  </th>
                  <th className="px-6 py-4 text-left text-xs font-semibold text-slate-500 dark:text-slate-300 uppercase tracking-wider">Administrator</th>
                  <th className="px-6 py-4 text-left text-xs font-semibold text-slate-500 dark:text-slate-300 uppercase tracking-wider">Contact</th>
                  <th className="px-6 py-4 text-left text-xs font-semibold text-slate-500 dark:text-slate-300 uppercase tracking-wider">Role</th>
                  <th className="px-6 py-4 text-left text-xs font-semibold text-slate-500 dark:text-slate-300 uppercase tracking-wider">Status</th>
                  <th className="px-6 py-4 text-left text-xs font-semibold text-slate-500 dark:text-slate-300 uppercase tracking-wider">Joined</th>
                  <th className="px-6 py-4 text-left text-xs font-semibold text-slate-500 dark:text-slate-300 uppercase tracking-wider">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-200 dark:divide-slate-700">
                {pageUsers.map((u, index) => (
                  <tr key={u.id} className="hover:bg-gray-50 dark:hover:bg-slate-700 transition-colors duration-150 animate-fadeIn" style={{ animationDelay: `${index * 50}ms` }}>
                    <td className="px-6 py-4">
                      <input
                        type="checkbox"
                        checked={selected.includes(u.id)}
                        onChange={() => toggleSelect(u.id)}
                        className="rounded border-gray-300 text-blue-600 focus:ring-blue-500"
                      />
                    </td>
                    <td className="px-6 py-4">
                      <div className="flex items-center">
                        <div className="w-10 h-10 rounded-full bg-gradient-to-br from-purple-500 to-blue-600 flex items-center justify-center text-white font-semibold text-sm mr-3">
                          {u.name ? u.name.split(' ').map(s => s[0]).slice(0,2).join('').toUpperCase() : 'A'}
                        </div>
                        <div>
                          <div className="font-medium text-slate-900 dark:text-slate-100">{u.name}</div>
                          <div className="text-sm text-slate-500 dark:text-slate-400">ID: {(u.id).toString().slice(-6)}</div>
                        </div>
                      </div>
                    </td>
                    <td className="px-6 py-4">
                      <div className="text-sm text-slate-900 dark:text-slate-100 flex items-center gap-1">
                        <FiMail className="w-4 h-4 text-slate-400" />
                        {u.email}
                      </div>
                    </td>
                    <td className="px-6 py-4">
                      <span className={`inline-flex px-2 py-1 text-xs font-semibold rounded-full ${
                        u.role === 'admin' ? 'bg-purple-100 text-purple-800 dark:bg-purple-900 dark:text-purple-200' :
                        u.role === 'editor' ? 'bg-blue-100 text-blue-800 dark:bg-blue-900 dark:text-blue-200' :
                        'bg-gray-100 text-gray-800 dark:bg-gray-900 dark:text-gray-200'
                      }`}>
                        {roles.find(r => r.id === u.role)?.name || u.role}
                      </span>
                    </td>
                    <td className="px-6 py-4">
                      <span className={`inline-flex px-2 py-1 text-xs font-semibold rounded-full ${
                        u.active ? 'bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200' : 'bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-200'
                      }`}>
                        {u.active ? 'Active' : 'Inactive'}
                      </span>
                    </td>
                    <td className="px-6 py-4 text-sm text-slate-500 dark:text-slate-400">
                      <div className="flex items-center gap-1">
                        <FiCalendar className="w-4 h-4" />
                        {new Date(u.id).toLocaleDateString()}
                      </div>
                    </td>
                    <td className="px-6 py-4">
                      <div className="flex items-center gap-2">
                        <button
                          onClick={() => openProfile(u)}
                          className="p-1.5 text-blue-600 hover:bg-blue-50 dark:hover:bg-blue-900/20 rounded-lg transition-colors"
                          title="View Profile"
                        >
                          <FiEye className="w-4 h-4" />
                        </button>
                        <button
                          onClick={() => openUserModal(u)}
                          className="p-1.5 text-slate-600 hover:bg-slate-50 dark:hover:bg-slate-700 rounded-lg transition-colors"
                          title="Edit Admin"
                        >
                          <FiEdit className="w-4 h-4" />
                        </button>
                        <button
                          onClick={() => toggleUserActive(u.id)}
                          className={`p-1.5 rounded-lg transition-colors ${
                            u.active
                              ? 'text-yellow-600 hover:bg-yellow-50 dark:hover:bg-yellow-900/20'
                              : 'text-green-600 hover:bg-green-50 dark:hover:bg-green-900/20'
                          }`}
                          title={u.active ? 'Deactivate' : 'Activate'}
                        >
                          {u.active ? <FiUserX className="w-4 h-4" /> : <FiUserCheck className="w-4 h-4" />}
                        </button>
                        <button
                          onClick={() => openDeleteModal(u.id)}
                          className="p-1.5 text-red-600 hover:bg-red-50 dark:hover:bg-red-900/20 rounded-lg transition-colors"
                          title="Delete Admin"
                        >
                          <FiTrash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
                {pageUsers.length === 0 && (
                  <tr>
                    <td colSpan={7} className="px-6 py-12 text-center">
                      <div className="flex flex-col items-center gap-3">
                        <FiUsers className="w-12 h-12 text-slate-300 dark:text-slate-600" />
                        <p className="text-slate-500 dark:text-slate-400">No administrators found matching your criteria</p>
                      </div>
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left">
              <thead>
                <tr className="text-xs text-slate-500 dark:text-slate-300 bg-gray-50 dark:bg-slate-700">
                  <th className="p-2"><input type="checkbox" checked={pageUsers.every(u => selected.includes(u.id)) && pageUsers.length>0} onChange={selectAllOnPage} /></th>
                  <th className="p-2">User</th>
                  <th className="p-2">Email</th>
                  <th className="p-2">Role</th>
                  <th className="p-2">Status</th>
                  <th className="p-2">Actions</th>
                </tr>
              </thead>
              <tbody>
                {pageUsers.map(u => (
                  <tr key={u.id} className="border-t">
                    <td className="p-2"><input type="checkbox" checked={selected.includes(u.id)} onChange={() => toggleSelect(u.id)} /></td>
                    <td className="p-2 flex items-center gap-3">
                      <div className="w-9 h-9 rounded-full bg-slate-200 dark:bg-slate-700 flex items-center justify-center text-sm font-medium text-slate-700 dark:text-slate-100">
                        {u.name ? u.name.split(' ').map(s => s[0]).slice(0,2).join('').toUpperCase() : 'U'}
                      </div>
                      <div>
                        <div className="font-medium">{u.name}</div>
                        <div className="text-xs text-slate-500 dark:text-slate-300">Joined: {new Date(u.id).toLocaleDateString?.() || '-'}</div>
                      </div>
                    </td>
                    <td className="p-2 text-sm text-slate-600 dark:text-slate-300">{u.email}</td>
                    <td className="p-2 text-sm">{roles.find(r => r.id === u.role)?.name || u.role}</td>
                    <td className="p-2 text-sm">{u.active ? <span className="text-green-600">Active</span> : <span className="text-red-600">Inactive</span>}</td>
                    <td className="p-2 text-sm">
                      <div className="flex gap-2">
                        <button onClick={() => openUserModal(u)} className="px-2 py-1 border rounded">Edit</button>
                        <button onClick={() => toggleUserActive(u.id)} className="px-2 py-1 border rounded">Toggle</button>
                        <button onClick={() => deleteUser(u.id)} className="px-2 py-1 border rounded text-red-600">Del</button>
                      </div>
                    </td>
                  </tr>
                ))}
                {pageUsers.length === 0 && (
                  <tr><td colSpan={6} className="p-4 text-center text-sm text-slate-500">No users found</td></tr>
                )}
              </tbody>
            </table>
          </div>

          <div className="px-6 py-4 bg-gray-50 dark:bg-slate-700 border-t border-gray-200 dark:border-slate-700">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-4">
                <div className="text-sm text-slate-700 dark:text-slate-300">
                  Showing {(page - 1) * perPage + 1} to {Math.min(page * perPage, filteredUsers.length)} of {filteredUsers.length} administrators
                </div>
                <select
                  value={perPage}
                  onChange={(e) => { setPerPage(Number(e.target.value)); setPage(1); }}
                  className="px-3 py-1 border border-gray-300 dark:border-slate-600 rounded bg-white dark:bg-slate-800 dark:text-slate-100 text-sm"
                >
                  {[6,10,20,50].map(n => <option key={n} value={n}>{n} per page</option>)}
                </select>
              </div>
              <div className="flex items-center gap-2">
                <button
                  onClick={() => setPage(p => Math.max(1, p - 1))}
                  disabled={page === 1}
                  className="px-3 py-1.5 border border-gray-300 dark:border-slate-600 rounded bg-white dark:bg-slate-800 hover:bg-gray-50 dark:hover:bg-slate-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                >
                  Previous
                </button>
                <button
                  onClick={() => setPage(p => Math.min(totalPages, p + 1))}
                  disabled={page * perPage >= filteredUsers.length}
                  className="px-3 py-1.5 border border-gray-300 dark:border-slate-600 rounded bg-white dark:bg-slate-800 hover:bg-gray-50 dark:hover:bg-slate-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                >
                  Next
                </button>
              </div>
            </div>
          </div>
        </section>
      </div>

      {/* Role Modal */}
      {isRoleModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4 animate-fadeIn">
          <div className="bg-white dark:bg-slate-800 rounded-xl shadow-2xl w-full max-w-md transform animate-slideUp">
            <div className="p-6">
              <div className="flex items-center gap-3 mb-6">
                <div className="w-10 h-10 rounded-full bg-blue-100 dark:bg-blue-900/20 flex items-center justify-center">
                  <HiOutlineSparkles className="w-5 h-5 text-blue-600 dark:text-blue-400" />
                </div>
                <h3 className="text-xl font-semibold text-slate-900 dark:text-slate-100">{editingRole ? 'Edit Role' : 'Create New Role'}</h3>
              </div>

              <form onSubmit={saveRole} className="space-y-4">
                <div>
                  <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-2">Role Name</label>
                  <input
                    value={roleForm.name}
                    onChange={(e) => setRoleForm(prev => ({ ...prev, name: e.target.value }))}
                    className="w-full px-3 py-2.5 border border-gray-300 dark:border-slate-600 rounded-lg bg-white dark:bg-slate-700 dark:text-slate-100 focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all duration-200"
                    placeholder="Enter role name"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-3">Permissions</label>
                  <div className="grid grid-cols-1 gap-3 max-h-60 overflow-y-auto">
                    {ALL_PERMISSIONS.map(p => (
                      <label key={p.id} className="flex items-center gap-3 p-3 border border-gray-200 dark:border-slate-600 rounded-lg hover:bg-gray-50 dark:hover:bg-slate-700 transition-colors cursor-pointer">
                        <input
                          type="checkbox"
                          checked={roleForm.permissions.includes(p.id)}
                          onChange={(e) => {
                            setRoleForm(prev => {
                              const next = e.target.checked ? [...new Set([...prev.permissions, p.id])] : prev.permissions.filter(x => x !== p.id);
                              return { ...prev, permissions: next };
                            });
                          }}
                          className="w-4 h-4 text-blue-600 bg-gray-100 border-gray-300 rounded focus:ring-blue-500 dark:focus:ring-blue-600 dark:ring-offset-gray-800 focus:ring-2 dark:bg-gray-700 dark:border-gray-600"
                        />
                        <span className="text-sm text-slate-900 dark:text-slate-100">{p.label}</span>
                      </label>
                    ))}
                  </div>
                </div>

                <div className="flex justify-end gap-3 pt-4 border-t border-gray-200 dark:border-slate-700">
                  <button
                    type="button"
                    onClick={() => setIsRoleModalOpen(false)}
                    className="px-4 py-2 border border-gray-300 dark:border-slate-600 rounded-lg text-slate-700 dark:text-slate-300 hover:bg-gray-50 dark:hover:bg-slate-700 transition-all duration-200"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="px-6 py-2 bg-gradient-to-r from-blue-600 to-blue-700 text-white rounded-lg hover:from-blue-700 hover:to-blue-800 transform hover:scale-105 transition-all duration-200 shadow-md"
                  >
                    {editingRole ? 'Update Role' : 'Create Role'}
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}

      {/* User Modal */}
      {isUserModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4 animate-fadeIn">
          <div className="bg-white dark:bg-slate-800 rounded-xl shadow-2xl w-full max-w-md transform animate-slideUp">
            <div className="p-6">
              <div className="flex items-center gap-3 mb-6">
                <div className="w-10 h-10 rounded-full bg-green-100 dark:bg-green-900/20 flex items-center justify-center">
                  <FiUserPlus className="w-5 h-5 text-green-600 dark:text-green-400" />
                </div>
                <h3 className="text-xl font-semibold text-slate-900 dark:text-slate-100">{editingUser ? 'Edit Administrator' : 'Add New Administrator'}</h3>
              </div>

              <form onSubmit={saveUser} className="space-y-4">
                <div>
                  <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-2">Full Name</label>
                  <input
                    value={userForm.name}
                    onChange={(e) => setUserForm(prev => ({ ...prev, name: e.target.value }))}
                    className="w-full px-3 py-2.5 border border-gray-300 dark:border-slate-600 rounded-lg bg-white dark:bg-slate-700 dark:text-slate-100 focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all duration-200"
                    placeholder="Enter full name"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-2">Email Address</label>
                  <input
                    type="email"
                    value={userForm.email}
                    onChange={(e) => setUserForm(prev => ({ ...prev, email: e.target.value }))}
                    className="w-full px-3 py-2.5 border border-gray-300 dark:border-slate-600 rounded-lg bg-white dark:bg-slate-700 dark:text-slate-100 focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all duration-200"
                    placeholder="admin@example.com"
                  />
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-2">Role</label>
                    <select
                      value={userForm.role}
                      onChange={(e) => setUserForm(prev => ({ ...prev, role: e.target.value }))}
                      className="w-full px-3 py-2.5 border border-gray-300 dark:border-slate-600 rounded-lg bg-white dark:bg-slate-700 dark:text-slate-100 focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all duration-200"
                    >
                      {roles.map(r => <option key={r.id} value={r.id}>{r.name}</option>)}
                    </select>
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-2">Status</label>
                    <select
                      value={userForm.active}
                      onChange={(e) => setUserForm(prev => ({ ...prev, active: e.target.value === 'true' }))}
                      className="w-full px-3 py-2.5 border border-gray-300 dark:border-slate-600 rounded-lg bg-white dark:bg-slate-700 dark:text-slate-100 focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all duration-200"
                    >
                      <option value={true}>Active</option>
                      <option value={false}>Inactive</option>
                    </select>
                  </div>
                </div>

                <div className="flex justify-end gap-3 pt-4 border-t border-gray-200 dark:border-slate-700">
                  <button
                    type="button"
                    onClick={() => setIsUserModalOpen(false)}
                    className="px-4 py-2 border border-gray-300 dark:border-slate-600 rounded-lg text-slate-700 dark:text-slate-300 hover:bg-gray-50 dark:hover:bg-slate-700 transition-all duration-200"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="px-6 py-2 bg-gradient-to-r from-green-600 to-green-700 text-white rounded-lg hover:from-green-700 hover:to-green-800 transform hover:scale-105 transition-all duration-200 shadow-md"
                  >
                    {editingUser ? 'Update Administrator' : 'Create Administrator'}
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}

      {/* Profile Modal */}
      {isProfileModalOpen && userDetails && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4 animate-fadeIn">
          <div className="bg-white dark:bg-slate-800 rounded-xl shadow-2xl w-full max-w-2xl max-h-[90vh] overflow-y-auto transform animate-slideUp">
            <div className="p-6">
              <div className="flex items-center justify-between mb-6">
                <div className="flex items-center gap-4">
                  <div className="w-16 h-16 rounded-full bg-gradient-to-br from-purple-500 to-blue-600 flex items-center justify-center text-white font-bold text-xl shadow-lg">
                    {(userDetails.name || '').split(' ').map(n => n[0]).join('').toUpperCase().slice(0, 2) || 'AD'}
                  </div>
                  <div>
                    <h3 className="text-2xl font-bold text-slate-900 dark:text-slate-100">{userDetails.name}</h3>
                    <p className="text-slate-600 dark:text-slate-400">Administrator Profile</p>
                  </div>
                </div>
                <button
                  onClick={() => setIsProfileModalOpen(false)}
                  className="p-2 hover:bg-gray-100 dark:hover:bg-slate-700 rounded-lg transition-colors"
                >
                  <FiTrash2 className="w-5 h-5" />
                </button>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-6">
                <div className="space-y-4">
                  <div className="flex items-center gap-3 p-4 bg-gray-50 dark:bg-slate-700 rounded-lg">
                    <FiMail className="w-5 h-5 text-slate-400" />
                    <div>
                      <p className="text-sm text-slate-500 dark:text-slate-400">Email</p>
                      <p className="font-medium text-slate-900 dark:text-slate-100">{userDetails.email}</p>
                    </div>
                  </div>

                  <div className="flex items-center gap-3 p-4 bg-gray-50 dark:bg-slate-700 rounded-lg">
                    <FiCalendar className="w-5 h-5 text-slate-400" />
                    <div>
                      <p className="text-sm text-slate-500 dark:text-slate-400">Joined</p>
                      <p className="font-medium text-slate-900 dark:text-slate-100">
                        {new Date(userDetails.id).toLocaleDateString('en-US', {
                          year: 'numeric',
                          month: 'long',
                          day: 'numeric'
                        })}
                      </p>
                    </div>
                  </div>
                </div>

                <div className="space-y-4">
                  <div className="p-4 bg-gray-50 dark:bg-slate-700 rounded-lg">
                    <p className="text-sm text-slate-500 dark:text-slate-400 mb-2">Account Status</p>
                    <span className={`inline-flex px-3 py-1 text-sm font-semibold rounded-full ${
                      userDetails.active ? 'bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200' : 'bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-200'
                    }`}>
                      {userDetails.active ? 'Active' : 'Inactive'}
                    </span>
                  </div>

                  <div className="p-4 bg-gray-50 dark:bg-slate-700 rounded-lg">
                    <p className="text-sm text-slate-500 dark:text-slate-400 mb-2">Role</p>
                    <span className={`inline-flex px-3 py-1 text-sm font-semibold rounded-full ${
                      userDetails.role === 'admin' ? 'bg-purple-100 text-purple-800 dark:bg-purple-900 dark:text-purple-200' : 'bg-blue-100 text-blue-800 dark:bg-blue-900 dark:text-blue-200'
                    }`}>
                      {roles.find(r => r.id === userDetails.role)?.name || userDetails.role}
                    </span>
                  </div>
                </div>
              </div>

              <div className="flex justify-end gap-3 pt-4 border-t border-gray-200 dark:border-slate-700">
                <button
                  onClick={() => {
                    openUserModal(userDetails);
                    setIsProfileModalOpen(false);
                  }}
                  className="flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors"
                >
                  <FiEdit className="w-4 h-4" />
                  Edit Profile
                </button>
                <button
                  onClick={() => setIsProfileModalOpen(false)}
                  className="px-4 py-2 border border-gray-300 dark:border-slate-600 rounded-lg text-slate-700 dark:text-slate-300 hover:bg-gray-50 dark:hover:bg-slate-700 transition-colors"
                >
                  Close
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {isDeleteModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4 animate-fadeIn">
          <div className="bg-white dark:bg-slate-800 rounded-xl shadow-2xl w-full max-w-md transform animate-slideUp">
            <div className="p-6">
              <div className="flex items-center gap-3 mb-6">
                <div className="w-10 h-10 rounded-full bg-red-100 dark:bg-red-900/20 flex items-center justify-center">
                  <FiTrash2 className="w-5 h-5 text-red-600 dark:text-red-400" />
                </div>
                <h3 className="text-xl font-semibold text-slate-900 dark:text-slate-100">Delete Confirmation</h3>
              </div>

              <div className="mb-6">
                <p className="text-slate-600 dark:text-slate-400 mb-4">
                  Are you sure you want to delete this administrator account?
                  This action cannot be undone.
                </p>
                <p className="text-sm text-slate-500 dark:text-slate-400 mb-4">
                  Type <span className="font-mono font-semibold text-red-600">"i confirm"</span> to proceed:
                </p>
                <input
                  type="text"
                  value={deleteConfirmation}
                  onChange={(e) => setDeleteConfirmation(e.target.value)}
                  placeholder="Type 'i confirm' to proceed"
                  className="w-full px-3 py-2.5 border border-red-300 dark:border-red-600 rounded-lg bg-white dark:bg-slate-700 dark:text-slate-100 focus:ring-2 focus:ring-red-500 focus:border-transparent transition-all duration-200"
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') confirmDelete();
                  }}
                />
              </div>

              <div className="flex justify-end gap-3">
                <button
                  onClick={() => setIsDeleteModalOpen(false)}
                  className="px-4 py-2 border border-gray-300 dark:border-slate-600 rounded-lg text-slate-700 dark:text-slate-300 hover:bg-gray-50 dark:hover:bg-slate-700 transition-all duration-200"
                >
                  Cancel
                </button>
                <button
                  onClick={confirmDelete}
                  disabled={deleteConfirmation.toLowerCase() !== 'i confirm'}
                  className="px-6 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700 disabled:opacity-50 disabled:cursor-not-allowed transform hover:scale-105 transition-all duration-200 shadow-md"
                >
                  Delete Administrator
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      <Toasts toasts={toasts} onClose={(id) => setToasts(prev => prev.filter(t => t.id !== id))} />
    </div>
  );
}