import React, { useEffect, useState, useMemo } from 'react';
import { getCustomers, getCustomer, updateCustomer, deleteCustomer, register } from '../../utils/api';
import { FiEye, FiEdit, FiTrash2, FiUserPlus, FiDownload, FiActivity, FiUserCheck, FiUserX, FiSearch, FiFilter, FiMail, FiShield, FiTrendingUp, FiUsers, FiCalendar, FiLock } from 'react-icons/fi';
import { HiOutlineSparkles } from 'react-icons/hi';
import Toasts from '../../Components/Toasts';

const AdminsPage = () => {
  const [loading, setLoading] = useState(false);
  const [admins, setAdmins] = useState([]);
  const [selected, setSelected] = useState(null);
  const [form, setForm] = useState({ name: '', email: '', role: 'admin', status: 'Active', permissions: [] });
  const [selectedRows, setSelectedRows] = useState([]);
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [addForm, setAddForm] = useState({ name: '', email: '', password: '', role: 'admin', permissions: [] });
  const [activityLogs, setActivityLogs] = useState([]);
  const [isLogsOpen, setIsLogsOpen] = useState(false);
  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [isBulkDelete, setIsBulkDelete] = useState(false);
  const [deleteConfirmation, setDeleteConfirmation] = useState('');
  const [isProfileModalOpen, setIsProfileModalOpen] = useState(false);
  const [adminDetails, setAdminDetails] = useState(null);
  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [roleFilter, setRoleFilter] = useState('all');
  const [sortBy, setSortBy] = useState('name');
  const [sortOrder, setSortOrder] = useState('asc');
  const [showFilters, setShowFilters] = useState(false);
  const [toasts, setToasts] = useState([]);

  const fetchAdmins = async () => {
    try {
      setLoading(true);
      const res = await getCustomers({ page: 1, perPage: 100, role: 'admin' });
      if (res && res.data) setAdmins(res.data);
    } catch (e) {
      console.error(e);
    } finally { setLoading(false); }
  };

  useEffect(() => { fetchAdmins(); }, []);

  const pushLog = (actor = 'system', action = '') => {
    const entry = { id: Date.now() + Math.floor(Math.random() * 1000), actor, action, ts: new Date().toISOString() };
    setActivityLogs(prev => [entry, ...prev]);
  };

  const pushToast = (message, type = 'info', timeout = 5000) => {
    const id = Date.now() + Math.floor(Math.random() * 10000);
    setToasts(prev => [{ id, message, type }, ...prev]);
    setTimeout(() => setToasts(prev => prev.filter(t => t.id !== id)), timeout);
  };

  // Computed admin stats
  const adminStats = useMemo(() => {
    const total = admins.length;
    const active = admins.filter(a => a.status === 'Active').length;
    const inactive = admins.filter(a => a.status === 'Inactive').length;
    const superAdmins = admins.filter(a => a.role === 'superadmin').length;
    const regularAdmins = admins.filter(a => a.role === 'admin').length;
    return { total, active, inactive, superAdmins, regularAdmins };
  }, [admins]);

  // Filtered and sorted admins
  const filteredAdmins = useMemo(() => {
    let list = admins.filter(admin => {
      const matchesQuery = !query.trim() ||
        (admin.name || '').toLowerCase().includes(query.toLowerCase()) ||
        (admin.email || '').toLowerCase().includes(query.toLowerCase());
      const matchesStatus = statusFilter === 'all' ||
        (statusFilter === 'active' && admin.status === 'Active') ||
        (statusFilter === 'inactive' && admin.status === 'Inactive');
      const matchesRole = roleFilter === 'all' || admin.role === roleFilter;
      return matchesQuery && matchesStatus && matchesRole;
    });

    list.sort((a, b) => {
      const aVal = (a[sortBy] || '').toString().toLowerCase();
      const bVal = (b[sortBy] || '').toString().toLowerCase();
      if (sortOrder === 'asc') return aVal > bVal ? 1 : -1;
      return aVal < bVal ? 1 : -1;
    });

    return list;
  }, [admins, query, statusFilter, roleFilter, sortBy, sortOrder]);

  const openEdit = async (id) => {
    try {
      const res = await getCustomer(id);
      if (res && res.data) {
        setSelected(res.data);
        setForm({ name: res.data.name || '', email: res.data.email || '', role: res.data.role || 'admin', status: res.data.status || 'Active', permissions: res.data.permissions || [] });
        pushLog('admin', `Opened edit for admin ${res.data.email || res.data._id}`);
      }
    } catch (e) { console.error(e); }
  };

  const save = async (e) => {
    e.preventDefault();
    if (!selected) return;
    try {
      await updateCustomer(selected._id || selected.id, form);
      setSelected(null);
      fetchAdmins();
      pushLog('admin', `Updated admin ${form.email || selected._id}`);
    } catch (e) { console.error(e); }
  };

  const openDeleteModal = (id, bulk = false) => {
    setDeleteTarget(id);
    setIsBulkDelete(bulk);
    setDeleteConfirmation('');
    setIsDeleteModalOpen(true);
  };

  const confirmDelete = async () => {
    if (deleteConfirmation.toLowerCase() !== 'i confirm') {
      pushToast('Please type "i confirm" to proceed', 'error');
      return;
    }

    try {
      if (isBulkDelete && Array.isArray(deleteTarget)) {
        await Promise.all(deleteTarget.map(id => deleteCustomer(id)));
        pushToast(`Bulk deleted ${deleteTarget.length} admins`, 'success');
        pushLog('admin', `Bulk deleted ${deleteTarget.length} admins`);
      } else {
        await deleteCustomer(deleteTarget);
        pushToast('Admin deleted successfully', 'success');
        pushLog('admin', `Deleted admin ${deleteTarget}`);
      }
      setIsDeleteModalOpen(false);
      setSelectedRows([]);
      fetchAdmins();
    } catch (e) {
      console.error(e);
      pushToast('Delete failed', 'error');
      pushLog('admin', `Delete failed`);
    }
  };

  const openProfile = (admin) => {
    setAdminDetails(admin);
    setIsProfileModalOpen(true);
  };

  // selection helpers
  const toggleRowSelection = (id) => {
    setSelectedRows(prev => prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id]);
  };

  const selectAllRows = () => {
    if (selectedRows.length === admins.length) {
      setSelectedRows([]);
    } else {
      setSelectedRows(admins.map(a => a._id || a.id));
    }
  };

  const exportToCSV = () => {
    const headers = ['Name','Email','Role','Status','Created'];
    const rows = admins.map(a => [a.name || `${a.firstName||''} ${a.lastName||''}`.trim(), a.email, a.role, a.status, a.createdAt ? new Date(a.createdAt).toLocaleString() : '']);
    const csv = [headers, ...rows].map(r => r.map(c => `"${String(c||'')?.replace(/"/g,'""')}"`).join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a'); a.href = url; a.download = 'admins.csv'; a.click(); URL.revokeObjectURL(url);
    pushLog('admin','Exported admins CSV');
  };

  // Create admin
  const createAdmin = async (e) => {
    e.preventDefault();
    try {
      if (!addForm.email || !addForm.password || !addForm.name) return alert('Provide name, email and password');
      await register(addForm.name, addForm.email, addForm.password, true, undefined, undefined, addForm.role);
      setIsAddModalOpen(false);
      fetchAdmins();
      pushLog('admin', `Created admin ${addForm.email}`);
      setAddForm({ name: '', email: '', password: '', role: 'admin', permissions: [] });
    } catch (err) {
      console.error(err);
      alert(err.message || 'Create failed');
    }
  };

  // Add StatCard and SkeletonLoader components
  const StatCard = ({ icon: Icon, title, value, color = 'blue', trend }) => (
    <div className="bg-white dark:bg-slate-800 rounded-xl p-4 shadow-sm border border-gray-100 dark:border-slate-700 hover:shadow-md transition-all duration-300 hover:scale-105 animate-fadeIn">
      <div className="flex items-center justify-between">
        <div>
          <p className="text-sm text-slate-500 dark:text-slate-300">{title}</p>
          <p className="text-2xl font-bold text-slate-900 dark:text-slate-100">{value}</p>
          {trend && <p className="text-xs text-green-600 flex items-center gap-1"><FiTrendingUp /> {trend}</p>}
        </div>
        <div className={`p-3 rounded-full ${color === 'blue' ? 'bg-blue-100 text-blue-600 dark:bg-blue-900/20 dark:text-blue-400' : color === 'green' ? 'bg-green-100 text-green-600 dark:bg-green-900/20 dark:text-green-400' : color === 'yellow' ? 'bg-yellow-100 text-yellow-600 dark:bg-yellow-900/20 dark:text-yellow-400' : color === 'purple' ? 'bg-purple-100 text-purple-600 dark:bg-purple-900/20 dark:text-purple-400' : 'bg-red-100 text-red-600 dark:bg-red-900/20 dark:text-red-400'}`}>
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
      {loading && <SkeletonLoader />}

      {!loading && (
        <>
          {/* Header */}
          <div className="bg-gradient-to-r from-indigo-600 to-purple-600 text-white rounded-xl shadow-lg p-6 mb-6 animate-fadeIn">
            <div className="flex items-center justify-between">
              <div>
                <h1 className="text-3xl font-bold mb-2">Administrator Management</h1>
                <p className="text-indigo-100">Comprehensive control over system administrators and their access levels</p>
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
            <StatCard icon={FiShield} title="Super Admins" value={adminStats.superAdmins} color="purple" />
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
                  <button onClick={() => setIsAddModalOpen(true)} className="flex items-center gap-2 px-4 py-2.5 bg-gradient-to-r from-green-600 to-green-700 text-white rounded-lg hover:from-green-700 hover:to-green-800 transform hover:scale-105 transition-all duration-200 shadow-md">
                    <FiUserPlus className="w-4 h-4" />
                    Add Admin
                  </button>
                  {selectedRows.length > 0 && (
                    <div className="flex items-center gap-2">
                      <span className="text-sm text-slate-600 dark:text-slate-300">{selectedRows.length} selected</span>
                      <button onClick={() => {
                        if (selectedRows.length === 0) return pushToast('No admins selected', 'error');
                        Promise.all(selectedRows.map(id => updateCustomer(id, { status: 'Active' }))).then(() => {
                          fetchAdmins();
                          pushToast(`Activated ${selectedRows.length} admins`, 'success');
                          pushLog('admin', `Bulk activated ${selectedRows.length} admins`);
                          setSelectedRows([]);
                        }).catch(() => pushToast('Bulk activation failed', 'error'));
                      }} className="px-3 py-1.5 bg-green-600 text-white rounded-lg hover:bg-green-700 transition-colors text-sm">
                        <FiUserCheck className="w-4 h-4 inline mr-1" /> Activate
                      </button>
                      <button onClick={() => {
                        if (selectedRows.length === 0) return pushToast('No admins selected', 'error');
                        Promise.all(selectedRows.map(id => updateCustomer(id, { status: 'Inactive' }))).then(() => {
                          fetchAdmins();
                          pushToast(`Deactivated ${selectedRows.length} admins`, 'success');
                          pushLog('admin', `Bulk deactivated ${selectedRows.length} admins`);
                          setSelectedRows([]);
                        }).catch(() => pushToast('Bulk deactivation failed', 'error'));
                      }} className="px-3 py-1.5 bg-yellow-600 text-white rounded-lg hover:bg-yellow-700 transition-colors text-sm">
                        <FiUserX className="w-4 h-4 inline mr-1" /> Deactivate
                      </button>
                      <button onClick={() => openDeleteModal(selectedRows, true)} className="px-3 py-1.5 bg-red-600 text-white rounded-lg hover:bg-red-700 transition-colors text-sm">
                        <FiTrash2 className="w-4 h-4 inline mr-1" /> Delete
                      </button>
                    </div>
                  )}
                  <div className="flex items-center gap-2">
                    <button onClick={() => exportToCSV()} className="flex items-center gap-2 px-3 py-2.5 border border-gray-300 dark:border-slate-600 rounded-lg bg-white dark:bg-slate-700 hover:bg-gray-50 dark:hover:bg-slate-600 transition-all duration-200">
                      <FiDownload className="w-4 h-4" />
                      Export
                    </button>
                    <button onClick={() => setIsLogsOpen(true)} className="flex items-center gap-2 px-3 py-2.5 border border-gray-300 dark:border-slate-600 rounded-lg bg-white dark:bg-slate-700 hover:bg-gray-50 dark:hover:bg-slate-600 transition-all duration-200">
                      <FiActivity className="w-4 h-4" />
                      Logs
                    </button>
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
                        <option value="admin">Admin</option>
                        <option value="superadmin">Super Admin</option>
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

            {/* Table */}
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead className="bg-gray-50 dark:bg-slate-700">
                  <tr>
                    <th className="px-6 py-4 text-left">
                      <input
                        type="checkbox"
                        checked={selectedRows.length === filteredAdmins.length && filteredAdmins.length > 0}
                        onChange={selectAllRows}
                        className="rounded border-gray-300 text-blue-600 focus:ring-blue-500"
                      />
                    </th>
                    <th className="px-6 py-4 text-left text-xs font-semibold text-slate-500 dark:text-slate-300 uppercase tracking-wider">Administrator</th>
                    <th className="px-6 py-4 text-left text-xs font-semibold text-slate-500 dark:text-slate-300 uppercase tracking-wider">Contact</th>
                    <th className="px-6 py-4 text-left text-xs font-semibold text-slate-500 dark:text-slate-300 uppercase tracking-wider">Role</th>
                    <th className="px-6 py-4 text-left text-xs font-semibold text-slate-500 dark:text-slate-300 uppercase tracking-wider">Status</th>
                    <th className="px-6 py-4 text-left text-xs font-semibold text-slate-500 dark:text-slate-300 uppercase tracking-wider">Permissions</th>
                    <th className="px-6 py-4 text-left text-xs font-semibold text-slate-500 dark:text-slate-300 uppercase tracking-wider">Joined</th>
                    <th className="px-6 py-4 text-left text-xs font-semibold text-slate-500 dark:text-slate-300 uppercase tracking-wider">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-200 dark:divide-slate-700">
                  {filteredAdmins.map((a, index) => (
                    <tr key={a._id || a.id} className="hover:bg-gray-50 dark:hover:bg-slate-700 transition-colors duration-150 animate-fadeIn" style={{ animationDelay: `${index * 50}ms` }}>
                      <td className="px-6 py-4">
                        <input
                          type="checkbox"
                          checked={selectedRows.includes(a._id || a.id)}
                          onChange={() => toggleRowSelection(a._id || a.id)}
                          className="rounded border-gray-300 text-blue-600 focus:ring-blue-500"
                        />
                      </td>
                      <td className="px-6 py-4">
                        <div className="flex items-center">
                          <div className="w-10 h-10 rounded-full bg-gradient-to-br from-indigo-500 to-purple-600 flex items-center justify-center text-white font-semibold text-sm mr-3">
                            {(a.name || `${a.firstName || ''} ${a.lastName || ''}`.trim()).split(' ').map(n => n[0]).join('').toUpperCase().slice(0, 2) || 'AD'}
                          </div>
                          <div>
                            <div className="font-medium text-slate-900 dark:text-slate-100">{a.name || `${a.firstName || ''} ${a.lastName || ''}`.trim()}</div>
                            <div className="text-sm text-slate-500 dark:text-slate-400">ID: {(a._id || a.id).slice(-6)}</div>
                          </div>
                        </div>
                      </td>
                      <td className="px-6 py-4">
                        <div className="text-sm text-slate-900 dark:text-slate-100 flex items-center gap-1">
                          <FiMail className="w-4 h-4 text-slate-400" />
                          {a.email}
                        </div>
                      </td>
                      <td className="px-6 py-4">
                        <span className={`inline-flex px-2 py-1 text-xs font-semibold rounded-full ${
                          a.role === 'superadmin' ? 'bg-purple-100 text-purple-800 dark:bg-purple-900 dark:text-purple-200' : 'bg-blue-100 text-blue-800 dark:bg-blue-900 dark:text-blue-200'
                        }`}>
                          {a.role}
                        </span>
                      </td>
                      <td className="px-6 py-4">
                        <span className={`inline-flex px-2 py-1 text-xs font-semibold rounded-full ${
                          a.status === 'Active' ? 'bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200' : 'bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-200'
                        }`}>
                          {a.status}
                        </span>
                      </td>
                      <td className="px-6 py-4">
                        <div className="text-xs text-slate-600 dark:text-slate-400">
                          {(a.permissions || []).length > 0 ? `${(a.permissions || []).length} permissions` : 'No permissions'}
                        </div>
                      </td>
                      <td className="px-6 py-4 text-sm text-slate-500 dark:text-slate-400">
                        <div className="flex items-center gap-1">
                          <FiCalendar className="w-4 h-4" />
                          {new Date(a.createdAt).toLocaleDateString()}
                        </div>
                      </td>
                      <td className="px-6 py-4">
                        <div className="flex items-center gap-2">
                          <button
                            onClick={() => openProfile(a)}
                            className="p-1.5 text-blue-600 hover:bg-blue-50 dark:hover:bg-blue-900/20 rounded-lg transition-colors"
                            title="View Profile"
                          >
                            <FiEye className="w-4 h-4" />
                          </button>
                          <button
                            onClick={() => openEdit(a._id || a.id)}
                            className="p-1.5 text-slate-600 hover:bg-slate-50 dark:hover:bg-slate-700 rounded-lg transition-colors"
                            title="Edit Admin"
                          >
                            <FiEdit className="w-4 h-4" />
                          </button>
                          <button
                            onClick={() => openDeleteModal(a._id || a.id)}
                            className="p-1.5 text-red-600 hover:bg-red-50 dark:hover:bg-red-900/20 rounded-lg transition-colors"
                            title="Delete Admin"
                          >
                            <FiTrash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                  {filteredAdmins.length === 0 && (
                    <tr>
                      <td colSpan={8} className="px-6 py-12 text-center">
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
          </div>
        </>
      )}

      {/* Edit modal */}
      {selected && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
          <div className="bg-white dark:bg-slate-800 rounded-xl shadow-lg w-full max-w-md p-6">
            <h3 className="text-lg font-semibold mb-4">Edit Admin</h3>
            <form onSubmit={save} className="space-y-3">
              <div>
                <label className="text-sm">Name</label>
                <input value={form.name} onChange={(e) => setForm(prev => ({ ...prev, name: e.target.value }))} className="w-full px-3 py-2 border rounded" />
              </div>
              <div>
                <label className="text-sm">Email</label>
                <input value={form.email} onChange={(e) => setForm(prev => ({ ...prev, email: e.target.value }))} className="w-full px-3 py-2 border rounded" />
              </div>
              <div>
                <label className="text-sm">Role</label>
                <select value={form.role} onChange={(e) => setForm(prev => ({ ...prev, role: e.target.value }))} className="w-full px-3 py-2 border rounded">
                  <option value="admin">Admin</option>
                  <option value="superadmin">Super Admin</option>
                </select>
              </div>

              <div>
                <label className="text-sm">Permissions</label>
                <div className="grid grid-cols-2 gap-2 mt-2">
                  {['manage_users','manage_products','view_reports','manage_orders'].map(p => (
                    <label key={p} className="inline-flex items-center gap-2">
                      <input type="checkbox" checked={(form.permissions || []).includes(p)} onChange={(e) => {
                        setForm(prev => {
                          const perms = new Set(prev.permissions || []);
                          if (e.target.checked) perms.add(p); else perms.delete(p);
                          return { ...prev, permissions: Array.from(perms) };
                        });
                      }} />
                      <span className="text-sm">{p}</span>
                    </label>
                  ))}
                </div>
              </div>
              <div className="flex justify-end gap-2">
                <button type="button" onClick={() => setSelected(null)} className="px-3 py-1 border rounded">Cancel</button>
                <button type="submit" className="px-4 py-1 bg-blue-600 text-white rounded">Save</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Add/Create Admin Modal */}
      {isAddModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
          <div className="bg-white dark:bg-slate-800 rounded-xl shadow-lg w-full max-w-md p-6">
            <h3 className="text-lg font-semibold mb-4">Create Admin</h3>
            <form onSubmit={createAdmin} className="space-y-3">
              <div>
                <label className="text-sm">Full name</label>
                <input value={addForm.name} onChange={(e) => setAddForm(prev => ({ ...prev, name: e.target.value }))} className="w-full px-3 py-2 border rounded" />
              </div>
              <div>
                <label className="text-sm">Email</label>
                <input type="email" value={addForm.email} onChange={(e) => setAddForm(prev => ({ ...prev, email: e.target.value }))} className="w-full px-3 py-2 border rounded" />
              </div>
              <div>
                <label className="text-sm">Password</label>
                <input type="password" value={addForm.password} onChange={(e) => setAddForm(prev => ({ ...prev, password: e.target.value }))} className="w-full px-3 py-2 border rounded" />
              </div>
              <div>
                <label className="text-sm">Role</label>
                <select value={addForm.role} onChange={(e) => setAddForm(prev => ({ ...prev, role: e.target.value }))} className="w-full px-3 py-2 border rounded">
                  <option value="admin">Admin</option>
                  <option value="superadmin">Super Admin</option>
                </select>
              </div>
              <div className="flex justify-end gap-2">
                <button type="button" onClick={() => setIsAddModalOpen(false)} className="px-3 py-1 border rounded">Cancel</button>
                <button type="submit" className="px-4 py-1 bg-green-600 text-white rounded">Create</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Add/Create Admin Modal */}
      {isAddModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4 animate-fadeIn">
          <div className="bg-white dark:bg-slate-800 rounded-xl shadow-2xl w-full max-w-md transform animate-slideUp">
            <div className="p-6">
              <div className="flex items-center gap-3 mb-6">
                <div className="w-10 h-10 rounded-full bg-green-100 dark:bg-green-900/20 flex items-center justify-center">
                  <FiUserPlus className="w-5 h-5 text-green-600 dark:text-green-400" />
                </div>
                <h3 className="text-xl font-semibold text-slate-900 dark:text-slate-100">Create New Administrator</h3>
              </div>

              <form onSubmit={createAdmin} className="space-y-4">
                <div>
                  <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-2">Full Name</label>
                  <input
                    value={addForm.name}
                    onChange={(e) => setAddForm(prev => ({ ...prev, name: e.target.value }))}
                    className="w-full px-3 py-2.5 border border-gray-300 dark:border-slate-600 rounded-lg bg-white dark:bg-slate-700 dark:text-slate-100 focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all duration-200"
                    placeholder="Enter full name"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-2">Email Address</label>
                  <input
                    type="email"
                    value={addForm.email}
                    onChange={(e) => setAddForm(prev => ({ ...prev, email: e.target.value }))}
                    className="w-full px-3 py-2.5 border border-gray-300 dark:border-slate-600 rounded-lg bg-white dark:bg-slate-700 dark:text-slate-100 focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all duration-200"
                    placeholder="admin@example.com"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-2">Password</label>
                  <input
                    type="password"
                    value={addForm.password}
                    onChange={(e) => setAddForm(prev => ({ ...prev, password: e.target.value }))}
                    className="w-full px-3 py-2.5 border border-gray-300 dark:border-slate-600 rounded-lg bg-white dark:bg-slate-700 dark:text-slate-100 focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all duration-200"
                    placeholder="Enter secure password"
                  />
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-2">Role</label>
                    <select
                      value={addForm.role}
                      onChange={(e) => setAddForm(prev => ({ ...prev, role: e.target.value }))}
                      className="w-full px-3 py-2.5 border border-gray-300 dark:border-slate-600 rounded-lg bg-white dark:bg-slate-700 dark:text-slate-100 focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all duration-200"
                    >
                      <option value="admin">Admin</option>
                      <option value="superadmin">Super Admin</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-2">Status</label>
                    <select
                      value={addForm.status}
                      onChange={(e) => setAddForm(prev => ({ ...prev, status: e.target.value }))}
                      className="w-full px-3 py-2.5 border border-gray-300 dark:border-slate-600 rounded-lg bg-white dark:bg-slate-700 dark:text-slate-100 focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all duration-200"
                    >
                      <option value="Active">Active</option>
                      <option value="Inactive">Inactive</option>
                    </select>
                  </div>
                </div>

                <div className="flex justify-end gap-3 pt-4 border-t border-gray-200 dark:border-slate-700">
                  <button
                    type="button"
                    onClick={() => setIsAddModalOpen(false)}
                    className="px-4 py-2 border border-gray-300 dark:border-slate-600 rounded-lg text-slate-700 dark:text-slate-300 hover:bg-gray-50 dark:hover:bg-slate-700 transition-all duration-200"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="px-6 py-2 bg-gradient-to-r from-green-600 to-green-700 text-white rounded-lg hover:from-green-700 hover:to-green-800 transform hover:scale-105 transition-all duration-200 shadow-md"
                  >
                    Create Administrator
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}

      {/* Edit Admin Modal */}
      {selected && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4 animate-fadeIn">
          <div className="bg-white dark:bg-slate-800 rounded-xl shadow-2xl w-full max-w-md transform animate-slideUp">
            <div className="p-6">
              <div className="flex items-center gap-3 mb-6">
                <div className="w-10 h-10 rounded-full bg-blue-100 dark:bg-blue-900/20 flex items-center justify-center">
                  <FiEdit className="w-5 h-5 text-blue-600 dark:text-blue-400" />
                </div>
                <h3 className="text-xl font-semibold text-slate-900 dark:text-slate-100">Edit Administrator</h3>
              </div>

              <form onSubmit={save} className="space-y-4">
                <div>
                  <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-2">Full Name</label>
                  <input
                    value={form.name}
                    onChange={(e) => setForm(prev => ({ ...prev, name: e.target.value }))}
                    className="w-full px-3 py-2.5 border border-gray-300 dark:border-slate-600 rounded-lg bg-white dark:bg-slate-700 dark:text-slate-100 focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all duration-200"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-2">Email Address</label>
                  <input
                    value={form.email}
                    onChange={(e) => setForm(prev => ({ ...prev, email: e.target.value }))}
                    className="w-full px-3 py-2.5 border border-gray-300 dark:border-slate-600 rounded-lg bg-white dark:bg-slate-700 dark:text-slate-100 focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all duration-200"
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
                      <option value="admin">Admin</option>
                      <option value="superadmin">Super Admin</option>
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
                    </select>
                  </div>
                </div>

                <div>
                  <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-3">Permissions</label>
                  <div className="grid grid-cols-1 gap-3 max-h-40 overflow-y-auto">
                    {['manage_users', 'manage_products', 'view_reports', 'manage_orders'].map(p => (
                      <label key={p} className="flex items-center gap-3 p-3 border border-gray-200 dark:border-slate-600 rounded-lg hover:bg-gray-50 dark:hover:bg-slate-700 transition-colors cursor-pointer">
                        <input
                          type="checkbox"
                          checked={(form.permissions || []).includes(p)}
                          onChange={(e) => {
                            setForm(prev => {
                              const perms = new Set(prev.permissions || []);
                              if (e.target.checked) perms.add(p); else perms.delete(p);
                              return { ...prev, permissions: Array.from(perms) };
                            });
                          }}
                          className="w-4 h-4 text-blue-600 bg-gray-100 border-gray-300 rounded focus:ring-blue-500 dark:focus:ring-blue-600 dark:ring-offset-gray-800 focus:ring-2 dark:bg-gray-700 dark:border-gray-600"
                        />
                        <span className="text-sm text-slate-900 dark:text-slate-100">{p.replace('_', ' ').replace(/\b\w/g, l => l.toUpperCase())}</span>
                      </label>
                    ))}
                  </div>
                </div>

                <div className="flex justify-end gap-3 pt-4 border-t border-gray-200 dark:border-slate-700">
                  <button
                    type="button"
                    onClick={() => setSelected(null)}
                    className="px-4 py-2 border border-gray-300 dark:border-slate-600 rounded-lg text-slate-700 dark:text-slate-300 hover:bg-gray-50 dark:hover:bg-slate-700 transition-all duration-200"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="px-6 py-2 bg-gradient-to-r from-blue-600 to-blue-700 text-white rounded-lg hover:from-blue-700 hover:to-blue-800 transform hover:scale-105 transition-all duration-200 shadow-md"
                  >
                    Update Administrator
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}

      {/* Profile Modal */}
      {isProfileModalOpen && adminDetails && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4 animate-fadeIn">
          <div className="bg-white dark:bg-slate-800 rounded-xl shadow-2xl w-full max-w-2xl max-h-[90vh] overflow-y-auto transform animate-slideUp">
            <div className="p-6">
              <div className="flex items-center justify-between mb-6">
                <div className="flex items-center gap-4">
                  <div className="w-16 h-16 rounded-full bg-gradient-to-br from-indigo-500 to-purple-600 flex items-center justify-center text-white font-bold text-xl shadow-lg">
                    {(adminDetails.name || '').split(' ').map(n => n[0]).join('').toUpperCase().slice(0, 2) || 'AD'}
                  </div>
                  <div>
                    <h3 className="text-2xl font-bold text-slate-900 dark:text-slate-100">{adminDetails.name}</h3>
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
                      <p className="font-medium text-slate-900 dark:text-slate-100">{adminDetails.email}</p>
                    </div>
                  </div>

                  <div className="flex items-center gap-3 p-4 bg-gray-50 dark:bg-slate-700 rounded-lg">
                    <FiCalendar className="w-5 h-5 text-slate-400" />
                    <div>
                      <p className="text-sm text-slate-500 dark:text-slate-400">Joined</p>
                      <p className="font-medium text-slate-900 dark:text-slate-100">
                        {new Date(adminDetails.createdAt).toLocaleDateString('en-US', {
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
                      adminDetails.status === 'Active' ? 'bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200' : 'bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-200'
                    }`}>
                      {adminDetails.status}
                    </span>
                  </div>

                  <div className="p-4 bg-gray-50 dark:bg-slate-700 rounded-lg">
                    <p className="text-sm text-slate-500 dark:text-slate-400 mb-2">Role</p>
                    <span className={`inline-flex px-3 py-1 text-sm font-semibold rounded-full ${
                      adminDetails.role === 'superadmin' ? 'bg-purple-100 text-purple-800 dark:bg-purple-900 dark:text-purple-200' : 'bg-blue-100 text-blue-800 dark:bg-blue-900 dark:text-blue-200'
                    }`}>
                      {adminDetails.role}
                    </span>
                  </div>
                </div>
              </div>

              <div className="p-4 bg-gray-50 dark:bg-slate-700 rounded-lg mb-6">
                <p className="text-sm text-slate-500 dark:text-slate-400 mb-3">Permissions</p>
                <div className="flex flex-wrap gap-2">
                  {(adminDetails.permissions || []).map(p => (
                    <span key={p} className="px-2 py-1 bg-blue-100 dark:bg-blue-900 text-blue-800 dark:text-blue-200 text-xs font-medium rounded-full">
                      {p.replace('_', ' ').replace(/\b\w/g, l => l.toUpperCase())}
                    </span>
                  ))}
                  {(adminDetails.permissions || []).length === 0 && (
                    <span className="text-slate-500 dark:text-slate-400 text-sm">No permissions assigned</span>
                  )}
                </div>
              </div>

              <div className="flex justify-end gap-3 pt-4 border-t border-gray-200 dark:border-slate-700">
                <button
                  onClick={() => {
                    openEdit(adminDetails._id || adminDetails.id);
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
                  Do you want to delete {isBulkDelete ? `${deleteTarget.length} administrators` : 'this administrator account'}?
                  This action cannot be undone.
                </p>
                <p className="text-sm text-slate-500 dark:text-slate-400 mb-4">
                  Type <span className="font-mono font-semibold text-red-600">"Yes I Confirm"</span> to proceed:
                </p>
                <input
                  type="text"
                  value={deleteConfirmation}
                  onChange={(e) => setDeleteConfirmation(e.target.value)}
                  placeholder="Type 'Yes I Confirm' to proceed"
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
                  disabled={deleteConfirmation !== 'Yes I Confirm'}
                  className="px-6 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700 disabled:opacity-50 disabled:cursor-not-allowed transform hover:scale-105 transition-all duration-200 shadow-md"
                >
                  Delete {isBulkDelete ? 'Administrators' : 'Administrator'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Activity Logs Modal */}
      {isLogsOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4 animate-fadeIn">
          <div className="bg-white dark:bg-slate-800 rounded-xl shadow-2xl w-full max-w-2xl max-h-[80vh] overflow-y-auto transform animate-slideUp">
            <div className="p-6">
              <div className="flex items-center justify-between mb-6">
                <h3 className="text-xl font-semibold text-slate-900 dark:text-slate-100">Activity Logs</h3>
                <button
                  onClick={() => setIsLogsOpen(false)}
                  className="p-2 hover:bg-gray-100 dark:hover:bg-slate-700 rounded-lg transition-colors"
                >
                  <FiTrash2 className="w-5 h-5" />
                </button>
              </div>

              <div className="space-y-3">
                {activityLogs.length === 0 && (
                  <div className="text-center py-8">
                    <FiActivity className="w-12 h-12 text-slate-300 dark:text-slate-600 mx-auto mb-3" />
                    <p className="text-slate-500 dark:text-slate-400">No activity recorded yet</p>
                  </div>
                )}
                {activityLogs.map(log => (
                  <div key={log.id} className="p-4 bg-gray-50 dark:bg-slate-700 rounded-lg hover:bg-gray-100 dark:hover:bg-slate-600 transition-colors">
                    <div className="flex items-center justify-between mb-2">
                      <div className="text-sm text-slate-600 dark:text-slate-400">{new Date(log.ts).toLocaleString()}</div>
                      <div className="text-xs text-slate-500 dark:text-slate-400 bg-slate-200 dark:bg-slate-600 px-2 py-1 rounded">
                        {log.actor}
                      </div>
                    </div>
                    <div className="font-medium text-slate-900 dark:text-slate-100">{log.action}</div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      <Toasts toasts={toasts} onClose={(id) => setToasts(prev => prev.filter(t => t.id !== id))} />
    </div>
  );
};

export default AdminsPage;
