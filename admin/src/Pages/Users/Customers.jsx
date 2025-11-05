import React, { useEffect, useState, useMemo } from 'react';
import { useLocation } from 'react-router-dom';
import Toasts from '../../Components/Toasts';
import { getCustomers, getCustomer, updateCustomer, deleteCustomer, register } from '../../utils/api';
import { FiSearch, FiEdit, FiTrash2, FiUserCheck, FiUserX, FiDownload, FiFilter, FiEye, FiMail, FiPhone, FiCalendar, FiUsers, FiUserPlus, FiTrendingUp, FiActivity } from 'react-icons/fi';

// Placeholder SVG for missing avatars
const DEFAULT_PLACEHOLDER = "data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='200' height='200'><rect fill='%23f3f4f6' width='100%25' height='100%25'/><text x='50%25' y='50%25' dominant-baseline='middle' text-anchor='middle' fill='%239ca3af' font-size='28' font-family='Arial, Helvetica, sans-serif'>No%20Image</text></svg>";

const resolveSrc = (src) => {
  if (!src) return DEFAULT_PLACEHOLDER;
  if (typeof src !== 'string') return DEFAULT_PLACEHOLDER;
  if (src.startsWith('http://') || src.startsWith('https://') || src.startsWith('data:')) return src;
  const API_BASE = import.meta.env.VITE_API_URL || '';
  if (!API_BASE) return src.startsWith('/') ? src : `/${src}`;
  // if src already contains uploads/ or a path, avoid duplicating
  return `${API_BASE.replace(/\/$/, '')}/${String(src).replace(/^\//, '')}`;
};

const StatCard = ({ icon: Icon, title, value, color = 'blue', trend }) => (
  <div className={`bg-white dark:bg-slate-800 rounded-xl p-4 shadow-sm border border-gray-100 dark:border-slate-700 hover:shadow-md transition-all duration-300 hover:scale-105 animate-fadeIn`}>
    <div className="flex items-center justify-between">
      <div>
        <p className="text-sm text-slate-500 dark:text-slate-300">{title}</p>
        <p className="text-2xl font-bold text-slate-900 dark:text-slate-100">{value}</p>
        {trend && <p className="text-xs text-green-600 flex items-center gap-1"><FiTrendingUp /> {trend}</p>}
      </div>
      <div className={`p-3 rounded-full ${color === 'blue' ? 'bg-blue-100 text-blue-600' : color === 'green' ? 'bg-green-100 text-green-600' : color === 'yellow' ? 'bg-yellow-100 text-yellow-600' : 'bg-red-100 text-red-600'} dark:${color === 'blue' ? 'bg-blue-900/20 text-blue-400' : color === 'green' ? 'bg-green-900/20 text-green-400' : color === 'yellow' ? 'bg-yellow-900/20 text-yellow-400' : 'bg-red-900/20 text-red-400'}`}>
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

export default function CustomersPage() {
  const [query, setQuery] = useState('');
  const [page, setPage] = useState(1);
  const [perPage, setPerPage] = useState(20);
  const [customers, setCustomers] = useState([]);
  const [meta, setMeta] = useState({ total: 0, page: 1, perPage });
  const [loading, setLoading] = useState(false);
  const [selectedCustomer, setSelectedCustomer] = useState(null);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isProfileModalOpen, setIsProfileModalOpen] = useState(false);
  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleteConfirmation, setDeleteConfirmation] = useState('');
  const [isBulkDelete, setIsBulkDelete] = useState(false);
  const [form, setForm] = useState({ name: '', email: '', phone: '', role: 'user', status: 'Active' });
  const [toasts, setToasts] = useState([]);
  const [activityLogs, setActivityLogs] = useState(() => []);
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [addForm, setAddForm] = useState({ name: '', email: '', phone: '', password: '', role: 'user' });
  const [isLogsOpen, setIsLogsOpen] = useState(false);
  const [selectedRows, setSelectedRows] = useState([]);
  const [statusFilter, setStatusFilter] = useState('all');
  const [roleFilter, setRoleFilter] = useState('all');
  const [sortBy, setSortBy] = useState('createdAt');
  const [sortOrder, setSortOrder] = useState('desc');
  const [showFilters, setShowFilters] = useState(false);
  const [customerDetails, setCustomerDetails] = useState(null);

  const pushToast = (message, type = 'info', timeout = 4000) => {
    const id = Date.now() + Math.floor(Math.random() * 10000);
    setToasts(prev => [{ id, message, type }, ...prev]);
    setTimeout(() => setToasts(prev => prev.filter(t => t.id !== id)), timeout);
  };

  const pushLog = (actor = 'admin', action = '') => {
    const entry = { id: Date.now() + Math.floor(Math.random() * 1000), actor, action, ts: new Date().toISOString() };
    setActivityLogs(prev => [entry, ...prev]);
  };

  // Computed customer stats
  const customerStats = useMemo(() => {
    const total = customers.length;
    const active = customers.filter(c => c.status === 'Active').length;
    const inactive = customers.filter(c => c.status === 'Inactive').length;
    const suspended = customers.filter(c => c.status === 'Suspended').length;
    return { total, active, inactive, suspended };
  }, [customers]);

  // Filtered and sorted customers
  const filteredCustomers = useMemo(() => {
    let filtered = customers.filter(customer => {
      const matchesQuery = !query ||
        customer.name?.toLowerCase().includes(query.toLowerCase()) ||
        customer.email?.toLowerCase().includes(query.toLowerCase());
      const matchesStatus = statusFilter === 'all' || customer.status === statusFilter;
      const matchesRole = roleFilter === 'all' || customer.role === roleFilter;
      return matchesQuery && matchesStatus && matchesRole;
    });

    filtered.sort((a, b) => {
      const aVal = a[sortBy] || '';
      const bVal = b[sortBy] || '';
      if (sortOrder === 'asc') return aVal > bVal ? 1 : -1;
      return aVal < bVal ? 1 : -1;
    });

    return filtered;
  }, [customers, query, statusFilter, roleFilter, sortBy, sortOrder]);

  const fetchPage = async () => {
    try {
      setLoading(true);
      const res = await getCustomers({ page, perPage, q: query });
      if (res && res.data) {
        setCustomers(res.data);
        setMeta(res.meta || { total: 0, page, perPage });
      }
    } catch (err) {
      pushToast(err.message || 'Failed to load customers', 'error');
    } finally { setLoading(false); }
  };

  useEffect(() => { fetchPage(); }, [page, perPage]);

  const location = useLocation();
  // respond to query params from Dashboard quick actions
  useEffect(() => {
    try {
      const params = new URLSearchParams(location.search);
      if (params.get('openAdd') === '1' || params.get('openAdd') === 'true') setIsAddModalOpen(true);
      if (params.get('openLogs') === '1' || params.get('openLogs') === 'true') setIsLogsOpen(true);
      if (params.get('openImport') === '1' || params.get('openImport') === 'true') {
        // cannot open file picker programmatically; show a toast instructing user to click Import
        pushToast('To import users, click the Import button in the toolbar and select a JSON file.', 'info', 8000);
      }
    } catch (e) {}
  }, [location.search]);

  const openEdit = async (id) => {
    try {
      setLoading(true);
      const res = await getCustomer(id);
      if (res && res.data) {
        setSelectedCustomer(res.data);
        setForm({ name: res.data.name || `${res.data.firstName || ''} ${res.data.lastName || ''}`.trim(), email: res.data.email || '', phone: res.data.phone || '', role: res.data.role || 'user', status: res.data.status || 'Active' });
        setIsModalOpen(true);
        pushLog('admin', `Opened edit modal for user ${res.data.email || res.data._id}`);
      }
    } catch (err) {
      pushToast(err.message || 'Failed to load customer', 'error');
    } finally { setLoading(false); }
  };

  const openProfile = async (customer) => {
    setCustomerDetails(customer);
    setIsProfileModalOpen(true);
  };

  // Bulk actions
  const toggleRowSelection = (id) => {
    setSelectedRows(prev => prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id]);
  };

  const selectAllRows = () => {
    const currentPageIds = filteredCustomers.slice((page - 1) * perPage, page * perPage).map(c => c._id || c.id);
    setSelectedRows(prev => prev.length === currentPageIds.length ? [] : currentPageIds);
  };

  const bulkActivate = async () => {
    if (selectedRows.length === 0) return pushToast('No customers selected', 'error');
    try {
      await Promise.all(selectedRows.map(id => updateCustomer(id, { status: 'Active' })));
      pushToast(`Activated ${selectedRows.length} customers`, 'success');
      setSelectedRows([]);
      fetchPage();
      pushLog('admin', `Bulk activated ${selectedRows.length} users`);
    } catch (err) {
      pushToast('Bulk activation failed', 'error');
    }
  };

  const bulkDeactivate = async () => {
    if (selectedRows.length === 0) return pushToast('No customers selected', 'error');
    try {
      await Promise.all(selectedRows.map(id => updateCustomer(id, { status: 'Inactive' })));
      pushToast(`Deactivated ${selectedRows.length} customers`, 'success');
      setSelectedRows([]);
      fetchPage();
      pushLog('admin', `Bulk deactivated ${selectedRows.length} users`);
    } catch (err) {
      pushToast('Bulk deactivation failed', 'error');
    }
  };

  const bulkDelete = async () => {
    if (selectedRows.length === 0) return pushToast('No customers selected', 'error');
    openDeleteModal(selectedRows, true);
  };

  const exportToCSV = () => {
    const headers = ['Name', 'Email', 'Phone', 'Role', 'Status', 'Joined'];
    const rows = filteredCustomers.map(c => [
      c.name || `${c.firstName || ''} ${c.lastName || ''}`.trim(),
      c.email,
      c.phone || '',
      c.role,
      c.status,
      new Date(c.createdAt).toLocaleDateString()
    ]);
    const csvContent = [headers, ...rows].map(row => row.map(cell => `"${cell}"`).join(',')).join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'customers.csv';
    a.click();
    URL.revokeObjectURL(url);
    pushToast('CSV exported successfully', 'success');
    pushLog('admin', 'Exported customers CSV');
  };

  const saveCustomer = async (e) => {
    e.preventDefault();
    if (!selectedCustomer) return;
    try {
      const payload = { name: form.name, email: form.email, phone: form.phone, role: form.role, status: form.status };
      const res = await updateCustomer(selectedCustomer._id || selectedCustomer.id, payload);
      pushToast('Customer updated', 'success');
      setIsModalOpen(false);
      fetchPage();
      pushLog('admin', `Updated user ${payload.email || selectedCustomer._id}`);
    } catch (err) {
      pushToast(err.message || 'Update failed', 'error');
    }
  };

  const openDeleteModal = (id, isBulk = false) => {
    setDeleteTarget(id);
    setIsBulkDelete(isBulk);
    setDeleteConfirmation('');
    setIsDeleteModalOpen(true);
  };

  const confirmDelete = async () => {
    if (deleteConfirmation.toLowerCase() !== 'i confirm') {
      pushToast('Please type "i confirm" to proceed', 'error');
      return;
    }

    try {
      if (isBulkDelete) {
        await Promise.all(deleteTarget.map(id => deleteCustomer(id)));
        pushToast(`${deleteTarget.length} customers deleted`, 'success');
        setSelectedRows([]);
        pushLog('admin', `Bulk deleted ${deleteTarget.length} users`);
      } else {
        await deleteCustomer(deleteTarget);
        pushToast('Customer deleted (status set to Deleted)', 'success');
        pushLog('admin', `Deleted user ${deleteTarget}`);
      }
      setIsDeleteModalOpen(false);
      fetchPage();
    } catch (err) {
      pushToast(err.message || 'Delete failed', 'error');
    }
  };

  // Add/Create user
  const openAddModal = () => {
    setAddForm({ name: '', email: '', phone: '', password: '', role: 'user' });
    setIsAddModalOpen(true);
  };

  const createUser = async (e) => {
    e.preventDefault();
    try {
      if (!addForm.email || !addForm.password || !addForm.name) return pushToast('Provide name, email and password', 'error');
      await register(addForm.name, addForm.email, addForm.password, true, addForm.phone || undefined, undefined, addForm.role);
      pushToast('User created', 'success');
      setIsAddModalOpen(false);
      fetchPage();
      pushLog('admin', `Created user ${addForm.email}`);
    } catch (err) {
      pushToast(err.message || 'Create failed', 'error');
    }
  };

  // Import JSON users (bulk create) - simple implementation
  const importJSONFile = (file) => {
    if (!file) return pushToast('No file selected', 'error');
    const reader = new FileReader();
    reader.onload = async (ev) => {
      try {
        const arr = JSON.parse(ev.target.result);
        if (!Array.isArray(arr)) throw new Error('Invalid JSON');
        let created = 0;
        for (const u of arr) {
          try {
            if (!u.email || !u.password || !u.name) continue;
            await register(u.name, u.email, u.password, true, u.phone || undefined, undefined, u.role || 'user');
            created++;
          } catch (e) { /* continue on errors */ }
        }
        pushToast(`Imported ${created} users`, 'success');
        pushLog('admin', `Imported ${created} users from JSON`);
        fetchPage();
      } catch (err) {
        pushToast('Import failed: invalid JSON', 'error');
      }
    };
    reader.readAsText(file);
  };

  return (
    <div className="p-6 text-slate-900 dark:text-slate-100 min-h-screen bg-gray-50 dark:bg-slate-900">
      {loading && <SkeletonLoader />}

      {!loading && (
        <>
          {/* Header */}
          <div className="bg-gradient-to-r from-blue-600 to-purple-600 text-white rounded-xl shadow-lg p-6 mb-6 animate-fadeIn">
            <div className="flex items-center justify-between">
              <div>
                <h1 className="text-3xl font-bold mb-2">Customer Management</h1>
                <p className="text-blue-100">Monitor and manage your customer base with advanced analytics and tools</p>
              </div>
              <div className="hidden md:flex items-center gap-4">
                <FiUsers className="w-8 h-8 text-white/80" />
              </div>
            </div>
          </div>

          {/* Stats Cards */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-6">
            <StatCard icon={FiUsers} title="Total Customers" value={customerStats.total} color="blue" trend="+12%" />
            <StatCard icon={FiUserCheck} title="Active Customers" value={customerStats.active} color="green" />
            <StatCard icon={FiUserX} title="Inactive" value={customerStats.inactive} color="yellow" />
            <StatCard icon={FiActivity} title="Suspended" value={customerStats.suspended} color="red" />
          </div>

          {/* Main Content */}
          <div className="bg-white dark:bg-slate-800 rounded-xl shadow-lg border border-gray-100 dark:border-slate-700 overflow-hidden">
            {/* Toolbar */}
            <div className="p-6 border-b border-gray-200 dark:border-slate-700">
              <div className="flex flex-col lg:flex-row gap-4 items-start lg:items-center justify-between">
                <div className="flex flex-col sm:flex-row gap-3 w-full lg:w-auto">
                  <div className="relative flex-1 lg:w-80">
                    <FiSearch className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 transition-colors focus-within:text-blue-500" />
                    <input
                      placeholder="Search customers..."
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
                  {selectedRows.length > 0 && (
                    <div className="flex items-center gap-2">
                      <span className="text-sm text-slate-600 dark:text-slate-300">{selectedRows.length} selected</span>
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

                  <button onClick={openAddModal} className="flex items-center gap-2 px-4 py-2.5 bg-green-600 text-white rounded-lg hover:bg-green-700 transition-all duration-200">
                    <FiUserPlus className="w-4 h-4" />
                    Add
                  </button>

                  <label className="flex items-center gap-2 px-4 py-2.5 bg-gray-100 dark:bg-slate-700 text-slate-700 dark:text-slate-100 rounded-lg cursor-pointer">
                    <input type="file" accept=".json" onChange={(e) => importJSONFile(e.target.files && e.target.files[0])} className="hidden" />
                    <FiDownload className="w-4 h-4" />
                    Import
                  </label>

                  <button onClick={() => setIsLogsOpen(true)} className="flex items-center gap-2 px-4 py-2.5 bg-gray-200 dark:bg-slate-700 text-slate-700 dark:text-slate-100 rounded-lg hover:bg-gray-300 transition-all duration-200">
                    <FiActivity className="w-4 h-4" />
                    Logs
                  </button>

                  <button onClick={exportToCSV} className="flex items-center gap-2 px-4 py-2.5 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-all duration-200">
                    <FiDownload className="w-4 h-4" />
                    Export
                  </button>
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
                        <option value="Active">Active</option>
                        <option value="Inactive">Inactive</option>
                        <option value="Suspended">Suspended</option>
                        <option value="Deleted">Deleted</option>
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
                        <option value="user">Customer</option>
                        <option value="admin">Admin</option>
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
                        <option value="createdAt">Join Date</option>
                        <option value="status">Status</option>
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

            {/* Table */}
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead className="bg-gray-50 dark:bg-slate-700">
                  <tr>
                    <th className="px-6 py-4 text-left">
                      <input
                        type="checkbox"
                        checked={selectedRows.length === filteredCustomers.slice((page - 1) * perPage, page * perPage).length && filteredCustomers.slice((page - 1) * perPage, page * perPage).length > 0}
                        onChange={selectAllRows}
                        className="rounded border-gray-300 text-blue-600 focus:ring-blue-500"
                      />
                    </th>
                    <th className="px-6 py-4 text-left text-xs font-semibold text-slate-500 dark:text-slate-300 uppercase tracking-wider">Customer</th>
                    <th className="px-6 py-4 text-left text-xs font-semibold text-slate-500 dark:text-slate-300 uppercase tracking-wider">Contact</th>
                    <th className="px-6 py-4 text-left text-xs font-semibold text-slate-500 dark:text-slate-300 uppercase tracking-wider">Role</th>
                    <th className="px-6 py-4 text-left text-xs font-semibold text-slate-500 dark:text-slate-300 uppercase tracking-wider">Status</th>
                    <th className="px-6 py-4 text-left text-xs font-semibold text-slate-500 dark:text-slate-300 uppercase tracking-wider">Joined</th>
                    <th className="px-6 py-4 text-left text-xs font-semibold text-slate-500 dark:text-slate-300 uppercase tracking-wider">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-200 dark:divide-slate-700">
                  {filteredCustomers.slice((page - 1) * perPage, page * perPage).map((c, index) => (
                    <tr key={c._id || c.id} className="hover:bg-gray-50 dark:hover:bg-slate-700 transition-colors duration-150 animate-fadeIn" style={{ animationDelay: `${index * 50}ms` }}>
                      <td className="px-6 py-4">
                        <input
                          type="checkbox"
                          checked={selectedRows.includes(c._id || c.id)}
                          onChange={() => toggleRowSelection(c._id || c.id)}
                          className="rounded border-gray-300 text-blue-600 focus:ring-blue-500"
                        />
                      </td>
                      <td className="px-6 py-4">
                        <div className="flex items-center">
                          <div className="w-10 h-10 rounded-full overflow-hidden bg-gradient-to-br from-blue-500 to-purple-600 flex items-center justify-center text-white font-semibold text-sm mr-3 shadow-sm">
                            {c.avatar ? (
                              <img
                                src={resolveSrc(c.avatar)}
                                alt="Avatar"
                                className="w-full h-full object-cover"
                                onError={(e) => {
                                  try { e.target.src = DEFAULT_PLACEHOLDER; } catch (err) {}
                                }}
                              />
                            ) : null}
                            <div className={c.avatar ? "hidden" : "flex"}>
                              {(c.name || `${c.firstName || ''} ${c.lastName || ''}`.trim()).split(' ').map(n => n[0]).join('').toUpperCase().slice(0, 2) || 'CU'}
                            </div>
                          </div>
                          <div>
                            <div className="font-medium text-slate-900 dark:text-slate-100">{c.name || `${c.firstName || ''} ${c.lastName || ''}`.trim()}</div>
                            <div className="text-sm text-slate-500 dark:text-slate-400">ID: {(c._id || c.id).slice(-6)}</div>
                          </div>
                        </div>
                      </td>
                      <td className="px-6 py-4">
                        <div className="text-sm text-slate-900 dark:text-slate-100 flex items-center gap-1">
                          <FiMail className="w-4 h-4 text-slate-400" />
                          {c.email}
                        </div>
                        {c.phone && (
                          <div className="text-sm text-slate-500 dark:text-slate-400 flex items-center gap-1 mt-1">
                            <FiPhone className="w-4 h-4" />
                            {c.phone}
                          </div>
                        )}
                      </td>
                      <td className="px-6 py-4">
                        <span className={`inline-flex px-2 py-1 text-xs font-semibold rounded-full ${
                          c.role === 'admin' ? 'bg-purple-100 text-purple-800 dark:bg-purple-900 dark:text-purple-200' : 'bg-blue-100 text-blue-800 dark:bg-blue-900 dark:text-blue-200'
                        }`}>
                          {c.role}
                        </span>
                      </td>
                      <td className="px-6 py-4">
                        <span className={`inline-flex px-2 py-1 text-xs font-semibold rounded-full ${
                          c.status === 'Active' ? 'bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200' :
                          c.status === 'Inactive' ? 'bg-yellow-100 text-yellow-800 dark:bg-yellow-900 dark:text-yellow-200' :
                          c.status === 'Suspended' ? 'bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-200' :
                          'bg-gray-100 text-gray-800 dark:bg-gray-900 dark:text-gray-200'
                        }`}>
                          {c.status}
                        </span>
                      </td>
                      <td className="px-6 py-4 text-sm text-slate-500 dark:text-slate-400">
                        <div className="flex items-center gap-1">
                          <FiCalendar className="w-4 h-4" />
                          {new Date(c.createdAt).toLocaleDateString()}
                        </div>
                      </td>
                      <td className="px-6 py-4">
                        <div className="flex items-center gap-2">
                          <button
                            onClick={() => openProfile(c)}
                            className="p-1.5 text-blue-600 hover:bg-blue-50 dark:hover:bg-blue-900/20 rounded-lg transition-colors"
                            title="View Profile"
                          >
                            <FiEye className="w-4 h-4" />
                          </button>
                          <button
                            onClick={() => openEdit(c._id || c.id)}
                            className="p-1.5 text-slate-600 hover:bg-slate-50 dark:hover:bg-slate-700 rounded-lg transition-colors"
                            title="Edit Customer"
                          >
                            <FiEdit className="w-4 h-4" />
                          </button>
                          <button
                            onClick={() => openDeleteModal(c._id || c.id)}
                            className="p-1.5 text-red-600 hover:bg-red-50 dark:hover:bg-red-900/20 rounded-lg transition-colors"
                            title="Delete Customer"
                          >
                            <FiTrash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                  {filteredCustomers.length === 0 && (
                    <tr>
                      <td colSpan={7} className="px-6 py-12 text-center">
                        <div className="flex flex-col items-center gap-3">
                          <FiUsers className="w-12 h-12 text-slate-300 dark:text-slate-600" />
                          <p className="text-slate-500 dark:text-slate-400">No customers found matching your criteria</p>
                        </div>
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>

            {/* Pagination */}
            <div className="px-6 py-4 bg-gray-50 dark:bg-slate-700 border-t border-gray-200 dark:border-slate-700">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-4">
                  <div className="text-sm text-slate-700 dark:text-slate-300">
                    Showing {(page - 1) * perPage + 1} to {Math.min(page * perPage, filteredCustomers.length)} of {filteredCustomers.length} customers
                  </div>
                  <select
                    value={perPage}
                    onChange={(e) => { setPerPage(Number(e.target.value)); setPage(1); }}
                    className="px-3 py-1 border border-gray-300 dark:border-slate-600 rounded bg-white dark:bg-slate-800 dark:text-slate-100 text-sm"
                  >
                    {[10,20,50,100].map(n => <option key={n} value={n}>{n} per page</option>)}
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
                    onClick={() => setPage(p => p + 1)}
                    disabled={page * perPage >= filteredCustomers.length}
                    className="px-3 py-1.5 border border-gray-300 dark:border-slate-600 rounded bg-white dark:bg-slate-800 hover:bg-gray-50 dark:hover:bg-slate-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                  >
                    Next
                  </button>
                </div>
              </div>
            </div>
          </div>
        </>
      )}

      {/* Add/Create Modal */}
      {isAddModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4 animate-fadeIn">
          <div className="bg-white dark:bg-slate-800 rounded-xl shadow-2xl w-full max-w-md transform animate-slideUp">
            <div className="p-6">
              <div className="flex items-center gap-3 mb-6">
                <div className="w-10 h-10 rounded-full bg-green-100 dark:bg-green-900/20 flex items-center justify-center">
                  <FiUserPlus className="w-5 h-5 text-green-600 dark:text-green-400" />
                </div>
                <h3 className="text-xl font-semibold text-slate-900 dark:text-slate-100">Create Customer</h3>
              </div>

              <form onSubmit={createUser} className="space-y-4">
                <div>
                  <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-2">Full Name</label>
                  <input
                    value={addForm.name}
                    onChange={(e) => setAddForm(prev => ({ ...prev, name: e.target.value }))}
                    className="w-full px-3 py-2.5 border border-gray-300 dark:border-slate-600 rounded-lg bg-white dark:bg-slate-700 dark:text-slate-100"
                    placeholder="Enter full name"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-2">Email</label>
                  <input
                    type="email"
                    value={addForm.email}
                    onChange={(e) => setAddForm(prev => ({ ...prev, email: e.target.value }))}
                    className="w-full px-3 py-2.5 border border-gray-300 dark:border-slate-600 rounded-lg bg-white dark:bg-slate-700 dark:text-slate-100"
                    placeholder="customer@example.com"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-2">Password</label>
                  <input
                    type="password"
                    value={addForm.password}
                    onChange={(e) => setAddForm(prev => ({ ...prev, password: e.target.value }))}
                    className="w-full px-3 py-2.5 border border-gray-300 dark:border-slate-600 rounded-lg bg-white dark:bg-slate-700 dark:text-slate-100"
                    placeholder="Set a password"
                  />
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-2">Phone</label>
                    <input
                      value={addForm.phone}
                      onChange={(e) => setAddForm(prev => ({ ...prev, phone: e.target.value }))}
                      className="w-full px-3 py-2.5 border border-gray-300 dark:border-slate-600 rounded-lg bg-white dark:bg-slate-700 dark:text-slate-100"
                      placeholder="Optional phone"
                    />
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-2">Role</label>
                    <select
                      value={addForm.role}
                      onChange={(e) => setAddForm(prev => ({ ...prev, role: e.target.value }))}
                      className="w-full px-3 py-2.5 border border-gray-300 dark:border-slate-600 rounded-lg bg-white dark:bg-slate-700 dark:text-slate-100"
                    >
                      <option value="user">Customer</option>
                      <option value="admin">Admin</option>
                    </select>
                  </div>
                </div>

                <div className="flex justify-end gap-3 pt-4 border-t border-gray-200 dark:border-slate-700">
                  <button type="button" onClick={() => setIsAddModalOpen(false)} className="px-4 py-2 border border-gray-300 dark:border-slate-600 rounded-lg">Cancel</button>
                  <button type="submit" className="px-6 py-2 bg-green-600 text-white rounded-lg">Create</button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}

      {/* Activity Logs Modal */}
      {isLogsOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4 animate-fadeIn">
          <div className="bg-white dark:bg-slate-800 rounded-xl shadow-2xl w-full max-w-2xl max-h-[80vh] overflow-y-auto transform animate-slideUp">
            <div className="p-6">
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-lg font-semibold">Activity Logs</h3>
                <button onClick={() => setIsLogsOpen(false)} className="px-3 py-1 rounded bg-gray-100 dark:bg-slate-700">Close</button>
              </div>
              <div className="space-y-3">
                {activityLogs.length === 0 && <div className="text-sm text-slate-500">No activity recorded yet.</div>}
                {activityLogs.map(log => (
                  <div key={log.id} className="p-3 bg-gray-50 dark:bg-slate-700 rounded-lg">
                    <div className="text-sm text-slate-600 dark:text-slate-300">{new Date(log.ts).toLocaleString()}</div>
                    <div className="font-medium text-slate-900 dark:text-slate-100">{log.action}</div>
                    <div className="text-xs text-slate-500">Actor: {log.actor}</div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Edit Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4 animate-fadeIn">
          <div className="bg-white dark:bg-slate-800 rounded-xl shadow-2xl w-full max-w-md transform animate-slideUp">
            <div className="p-6">
              <div className="flex items-center gap-3 mb-6">
                <div className="w-10 h-10 rounded-full bg-blue-100 dark:bg-blue-900/20 flex items-center justify-center">
                  <FiEdit className="w-5 h-5 text-blue-600 dark:text-blue-400" />
                </div>
                <h3 className="text-xl font-semibold text-slate-900 dark:text-slate-100">Edit Customer</h3>
              </div>

              <form onSubmit={saveCustomer} className="space-y-4">
                <div>
                  <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-2">Full Name</label>
                  <input
                    value={form.name}
                    onChange={(e) => setForm(prev => ({ ...prev, name: e.target.value }))}
                    className="w-full px-3 py-2.5 border border-gray-300 dark:border-slate-600 rounded-lg bg-white dark:bg-slate-700 dark:text-slate-100 focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all duration-200"
                    placeholder="Enter customer name"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-2">Email Address</label>
                  <input
                    type="email"
                    value={form.email}
                    onChange={(e) => setForm(prev => ({ ...prev, email: e.target.value }))}
                    className="w-full px-3 py-2.5 border border-gray-300 dark:border-slate-600 rounded-lg bg-white dark:bg-slate-700 dark:text-slate-100 focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all duration-200"
                    placeholder="customer@example.com"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-2">Phone Number</label>
                  <input
                    value={form.phone}
                    onChange={(e) => setForm(prev => ({ ...prev, phone: e.target.value }))}
                    className="w-full px-3 py-2.5 border border-gray-300 dark:border-slate-600 rounded-lg bg-white dark:bg-slate-700 dark:text-slate-100 focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all duration-200"
                    placeholder="+1 (555) 123-4567"
                  />
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-2">Role</label>
                    <select
                      value={form.role}
                      onChange={(e) => setForm(prev => ({ ...prev, role: e.target.value }))}
                      className="w-full px-3 py-2.5 border border-gray-300 dark:border-slate-600 rounded-lg bg-white dark:bg-slate-700 dark:text-slate-100 focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all duration-200"
                    >
                      <option value="user">Customer</option>
                      <option value="admin">Admin</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-2">Status</label>
                    <select
                      value={form.status}
                      onChange={(e) => setForm(prev => ({ ...prev, status: e.target.value }))}
                      className="w-full px-3 py-2.5 border border-gray-300 dark:border-slate-600 rounded-lg bg-white dark:bg-slate-700 dark:text-slate-100 focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all duration-200"
                    >
                      <option value="Active">Active</option>
                      <option value="Inactive">Inactive</option>
                      <option value="Suspended">Suspended</option>
                      <option value="Deleted">Deleted</option>
                    </select>
                  </div>
                </div>

                <div className="flex justify-end gap-3 pt-4 border-t border-gray-200 dark:border-slate-700">
                  <button
                    type="button"
                    onClick={() => setIsModalOpen(false)}
                    className="px-4 py-2 border border-gray-300 dark:border-slate-600 rounded-lg text-slate-700 dark:text-slate-300 hover:bg-gray-50 dark:hover:bg-slate-700 transition-all duration-200"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="px-6 py-2 bg-gradient-to-r from-blue-600 to-blue-700 text-white rounded-lg hover:from-blue-700 hover:to-blue-800 transform hover:scale-105 transition-all duration-200 shadow-md"
                  >
                    Save Changes
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}

      {/* Profile Modal */}
      {isProfileModalOpen && customerDetails && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4 animate-fadeIn">
          <div className="bg-white dark:bg-slate-800 rounded-xl shadow-2xl w-full max-w-2xl max-h-[90vh] overflow-y-auto transform animate-slideUp">
            <div className="p-6">
              <div className="flex items-center justify-between mb-6">
                <div className="flex items-center gap-4">
                <div className="w-16 h-16 rounded-full overflow-hidden bg-gradient-to-br from-blue-500 to-purple-600 flex items-center justify-center text-white font-bold text-xl shadow-lg">
                  {customerDetails.avatar ? (
                    <img
                      src={resolveSrc(customerDetails.avatar)}
                      alt="Avatar"
                      className="w-full h-full object-cover"
                      onError={(e) => { try { e.target.src = DEFAULT_PLACEHOLDER; } catch (err) {} }}
                    />
                  ) : null}
                  <div className={customerDetails.avatar ? "hidden" : "flex"}>
                    {(customerDetails.name || `${customerDetails.firstName || ''} ${customerDetails.lastName || ''}`.trim()).split(' ').map(n => n[0]).join('').toUpperCase().slice(0, 2) || 'CU'}
                  </div>
                </div>
                <div>
                  <h3 className="text-2xl font-bold text-slate-900 dark:text-slate-100">
                    {customerDetails.name || `${customerDetails.firstName || ''} ${customerDetails.lastName || ''}`.trim()}
                  </h3>
                  <p className="text-slate-600 dark:text-slate-400">Customer Profile</p>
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
                      <p className="font-medium text-slate-900 dark:text-slate-100">{customerDetails.email}</p>
                    </div>
                  </div>

                  {customerDetails.phone && (
                    <div className="flex items-center gap-3 p-4 bg-gray-50 dark:bg-slate-700 rounded-lg">
                      <FiPhone className="w-5 h-5 text-slate-400" />
                      <div>
                        <p className="text-sm text-slate-500 dark:text-slate-400">Phone</p>
                        <p className="font-medium text-slate-900 dark:text-slate-100">{customerDetails.phone}</p>
                      </div>
                    </div>
                  )}

                  <div className="flex items-center gap-3 p-4 bg-gray-50 dark:bg-slate-700 rounded-lg">
                    <FiCalendar className="w-5 h-5 text-slate-400" />
                    <div>
                      <p className="text-sm text-slate-500 dark:text-slate-400">Joined</p>
                      <p className="font-medium text-slate-900 dark:text-slate-100">
                        {new Date(customerDetails.createdAt).toLocaleDateString('en-US', {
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
                      customerDetails.status === 'Active' ? 'bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200' :
                      customerDetails.status === 'Inactive' ? 'bg-yellow-100 text-yellow-800 dark:bg-yellow-900 dark:text-yellow-200' :
                      customerDetails.status === 'Suspended' ? 'bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-200' :
                      'bg-gray-100 text-gray-800 dark:bg-gray-900 dark:text-gray-200'
                    }`}>
                      {customerDetails.status}
                    </span>
                  </div>

                  <div className="p-4 bg-gray-50 dark:bg-slate-700 rounded-lg">
                    <p className="text-sm text-slate-500 dark:text-slate-400 mb-2">Role</p>
                    <span className={`inline-flex px-3 py-1 text-sm font-semibold rounded-full ${
                      customerDetails.role === 'admin' ? 'bg-purple-100 text-purple-800 dark:bg-purple-900 dark:text-purple-200' : 'bg-blue-100 text-blue-800 dark:bg-blue-900 dark:text-blue-200'
                    }`}>
                      {customerDetails.role}
                    </span>
                  </div>

                  <div className="p-4 bg-gray-50 dark:bg-slate-700 rounded-lg">
                    <p className="text-sm text-slate-500 dark:text-slate-400 mb-2">Customer ID</p>
                    <p className="font-mono text-sm text-slate-900 dark:text-slate-100">{(customerDetails._id || customerDetails.id).slice(-8)}</p>
                  </div>
                </div>
              </div>

              <div className="flex justify-end gap-3 pt-4 border-t border-gray-200 dark:border-slate-700">
                <button
                  onClick={() => {
                    openEdit(customerDetails._id || customerDetails.id);
                    setIsProfileModalOpen(false);
                  }}
                  className="flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors"
                >
                  <FiEdit className="w-4 h-4" />
                  Edit Customer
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
                  Are you sure you want to delete {isBulkDelete ? `${deleteTarget.length} customers` : 'this customer'}?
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
                  Delete {isBulkDelete ? 'Customers' : 'Customer'}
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
