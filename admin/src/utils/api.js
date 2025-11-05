// Minimal API helper for admin app
// Default to the server PORT configured in server/.env (8000). You can override with VITE_API_URL in admin env.
const API_BASE = import.meta.env.VITE_API_URL || 'http://localhost:8000';

async function request(path, options = {}) {
  const url = `${API_BASE}${path}`;
  const opts = {
    headers: {
      'Content-Type': 'application/json',
      ...(options.headers || {}),
    },
    credentials: 'include', // include cookies (accessToken/refreshToken)
    ...options,
  };

  // If a bearer token is stored (from login), prefer Authorization header for cross-origin requests.
  try {
    const stored = localStorage.getItem('admin.token');
    if (stored) {
      opts.headers = opts.headers || {};
      if (!opts.headers.authorization && !opts.headers.Authorization) {
        opts.headers.Authorization = `Bearer ${stored}`;
      }
    }
  } catch (e) {}

  if (opts.body && typeof opts.body !== 'string') {
    opts.body = JSON.stringify(opts.body);
  }

  const res = await fetch(url, opts);
  const text = await res.text();
  let data = null;
  try { data = text ? JSON.parse(text) : null; } catch { data = text; }

  if (!res.ok) {
    const message = (data && data.message) || res.statusText || 'Request failed';
    const err = new Error(message);
    err.status = res.status;
    err.payload = data;
    throw err;
  }

  return data;
}

export async function login(email, password, adminPortal = false) {
  return request('/api/user/login', {
    method: 'POST',
    body: { email, password, adminPortal },
  });
}

export async function register(name, email, password, agree = true, phone = undefined, dob = undefined, role = undefined) {
  return request('/api/user/register', {
    method: 'POST',
    body: { name, email, password, agree, phone, dob, role },
  });
}

export async function verifyEmail(email, otp) {
  return request('/api/user/verifyEmail', {
    method: 'POST',
    body: { email, otp },
  });
}

export async function resendVerification(email) {
  return request('/api/user/resend-verification', {
    method: 'POST',
    body: { email },
  });
}

export default { login, register, verifyEmail, resendVerification };

export async function getUserDetails() {
  return request('/api/user/user-details', {
    method: 'GET',
  });
}

export async function updateUserDetails(id, payload) {
  return request(`/api/user/${id}`, {
    method: 'PUT',
    body: payload,
  });
}

// upload avatar using multipart/form-data; returns { id, avatar }
export async function uploadAvatar(file) {
  const API_BASE = import.meta.env.VITE_API_URL || 'http://localhost:8000';
  const url = `${API_BASE}/api/user/user-avatar`;
  const form = new FormData();
  form.append('avatar', file);

  const res = await fetch(url, {
    method: 'PUT',
    body: form,
    credentials: 'include',
  });
  const text = await res.text();
  let data = null;
  try { data = text ? JSON.parse(text) : null; } catch { data = text; }
  if (!res.ok) {
    const message = (data && data.message) || res.statusText || 'Upload failed';
    const err = new Error(message);
    err.status = res.status;
    err.payload = data;
    throw err;
  }
  return data;
}

// upload banner using multipart/form-data; returns { banner }
export async function uploadBanner(file) {
  const API_BASE = import.meta.env.VITE_API_URL || 'http://localhost:8000';
  const url = `${API_BASE}/api/user/user-banner`;
  const form = new FormData();
  form.append('banner', file);

  const res = await fetch(url, {
    method: 'PUT',
    body: form,
    credentials: 'include',
  });
  const text = await res.text();
  let data = null;
  try { data = text ? JSON.parse(text) : null; } catch { data = text; }
  if (!res.ok) {
    const message = (data && data.message) || res.statusText || 'Upload failed';
    const err = new Error(message);
    err.status = res.status;
    err.payload = data;
    throw err;
  }
  return data;
}

// Categories API
export async function getCategories() {
  return request('/api/category', { method: 'GET' });
}

// Products API
export async function getProducts(page = 1, perPage = 1000, includeInactive = false) {
  const API_BASE = import.meta.env.VITE_API_URL || 'http://localhost:8000';
  const url = `${API_BASE}/api/product/getProducts?page=${page}&perPage=${perPage}${includeInactive ? '&includeInactive=1' : ''}`;
  const res = await fetch(url, { method: 'GET', credentials: 'include' });
  const txt = await res.text();
  let data = null;
  try { data = txt ? JSON.parse(txt) : null; } catch { data = txt; }
  if (!res.ok) {
    const err = new Error((data && data.message) || res.statusText || 'Failed to fetch products');
    err.status = res.status; err.payload = data; throw err;
  }
  return data;
}

export async function createProduct(payload) {
  // payload may be a FormData or a plain object. If plain object, convert to FormData.
  const API_BASE = import.meta.env.VITE_API_URL || 'http://localhost:8000';
  const url = `${API_BASE}/api/product/create`;
  let body = payload;
  let opts = { method: 'POST', credentials: 'include' };
  if (!(payload instanceof FormData)) {
    const form = new FormData();
    Object.keys(payload || {}).forEach(k => {
      const v = payload[k];
      if (v === undefined || v === null) return;
      // arrays (images etc.)
      if (Array.isArray(v)) {
        v.forEach(x => form.append(k, x));
      } else {
        form.append(k, String(v));
      }
    });
    body = form;
  }
  opts.body = body;

  const res = await fetch(url, opts);
  const txt = await res.text();
  let data = null;
  try { data = txt ? JSON.parse(txt) : null; } catch { data = txt; }
  if (!res.ok) {
    const err = new Error((data && data.message) || res.statusText || 'Failed to create product');
    err.status = res.status; err.payload = data; throw err;
  }
  return data;
}

export async function updateProduct(id, payload) {
  const API_BASE = import.meta.env.VITE_API_URL || 'http://localhost:8000';
  const url = `${API_BASE}/api/product/updateProduct/${id}`;
  let body = payload;
  let opts = { method: 'PUT', credentials: 'include' };
  if (!(payload instanceof FormData)) {
    const form = new FormData();
    Object.keys(payload || {}).forEach(k => {
      const v = payload[k];
      if (v === undefined || v === null) return;
      if (Array.isArray(v)) v.forEach(x => form.append(k, x)); else form.append(k, String(v));
    });
    body = form;
  }
  opts.body = body;

  const res = await fetch(url, opts);
  const txt = await res.text();
  let data = null;
  try { data = txt ? JSON.parse(txt) : null; } catch { data = txt; }
  if (!res.ok) {
    const err = new Error((data && data.message) || res.statusText || 'Failed to update product');
    err.status = res.status; err.payload = data; throw err;
  }
  return data;
}

export async function deleteProduct(id) {
  const API_BASE = import.meta.env.VITE_API_URL || 'http://localhost:8000';
  const url = `${API_BASE}/api/product/${id}`;
  const res = await fetch(url, { method: 'DELETE', credentials: 'include' });
  const txt = await res.text();
  let data = null;
  try { data = txt ? JSON.parse(txt) : null; } catch { data = txt; }
  if (!res.ok) {
    const err = new Error((data && data.message) || res.statusText || 'Failed to delete product');
    err.status = res.status; err.payload = data; throw err;
  }
  return data;
}

// Reports API
export async function getReports(productId, options = {}) {
  if (!productId) throw new Error('productId is required for getReports');
  const params = new URLSearchParams();
  if (options.reviewId) params.set('reviewId', options.reviewId);
  const query = params.toString();
  const url = `/api/product/${productId}/reports${query ? '?' + query : ''}`;
  return request(url, { method: 'GET' });
}

export async function addReport(productId, payload) {
  return request(`/api/product/${productId}/reports`, { method: 'POST', body: payload });
}

export async function deleteReport(productId, reportId) {
  return request(`/api/product/${productId}/reports/${reportId}`, { method: 'DELETE' });
}

export async function createCategory(payload) {
  // payload: { name, parentId?, parentCatName?, color?, images? }
  return request('/api/category/create', { method: 'POST', body: payload });
}

export async function updateCategory(id, payload) {
  return request(`/api/category/${id}`, { method: 'PUT', body: payload });
}

export async function deleteCategory(id, cascade = true) {
  return request(`/api/category/${id}?cascade=${cascade}`, { method: 'DELETE' });
}

// Multipart helpers for categories (image upload)
export async function createCategoryWithFiles(formData) {
  const API_BASE = import.meta.env.VITE_API_URL || 'http://localhost:8000';
  const url = `${API_BASE}/api/category/create`;
  const res = await fetch(url, { method: 'POST', body: formData, credentials: 'include' });
  const text = await res.text();
  let data = null;
  try { data = text ? JSON.parse(text) : null; } catch { data = text; }
  if (!res.ok) {
    const message = (data && data.message) || res.statusText || 'Upload failed';
    const err = new Error(message);
    err.status = res.status;
    err.payload = data;
    throw err;
  }
  return data;
}

export async function updateCategoryWithFiles(id, formData) {
  const API_BASE = import.meta.env.VITE_API_URL || 'http://localhost:8000';
  const url = `${API_BASE}/api/category/${id}`;
  const res = await fetch(url, { method: 'PUT', body: formData, credentials: 'include' });
  const text = await res.text();
  let data = null;
  try { data = text ? JSON.parse(text) : null; } catch { data = text; }
  if (!res.ok) {
    const message = (data && data.message) || res.statusText || 'Upload failed';
    const err = new Error(message);
    err.status = res.status;
    err.payload = data;
    throw err;
  }
  return data;
}

// Banners API
export async function getBanners(onlyActive = false) {
  const url = `/api/banners${onlyActive ? '?active=1' : ''}`;
  return request(url, { method: 'GET' });
}

export async function createBanner(payload) {
  const API_BASE = import.meta.env.VITE_API_URL || 'http://localhost:8000';
  const url = `${API_BASE}/api/banners`;
  let body = payload;
  let opts = { method: 'POST', credentials: 'include' };
  if (!(payload instanceof FormData)) {
    const form = new FormData();
    Object.keys(payload || {}).forEach(k => {
      const v = payload[k];
      if (v === undefined || v === null) return;
      if (Array.isArray(v)) v.forEach(x => form.append(k, x)); else form.append(k, String(v));
    });
    body = form;
  }
  opts.body = body;
  const res = await fetch(url, opts);
  const txt = await res.text();
  let data = null;
  try { data = txt ? JSON.parse(txt) : null; } catch { data = txt; }
  if (!res.ok) { const err = new Error((data && data.message) || res.statusText || 'Failed to create banner'); err.status = res.status; err.payload = data; throw err; }
  return data;
}

export async function updateBanner(id, payload) {
  const API_BASE = import.meta.env.VITE_API_URL || 'http://localhost:8000';
  const url = `${API_BASE}/api/banners/${id}`;
  let body = payload;
  let opts = { method: 'PUT', credentials: 'include' };
  if (!(payload instanceof FormData)) {
    const form = new FormData();
    Object.keys(payload || {}).forEach(k => {
      const v = payload[k];
      if (v === undefined || v === null) return;
      if (Array.isArray(v)) v.forEach(x => form.append(k, x)); else form.append(k, String(v));
    });
    body = form;
  }
  opts.body = body;
  const res = await fetch(url, opts);
  const txt = await res.text();
  let data = null;
  try { data = txt ? JSON.parse(txt) : null; } catch { data = txt; }
  if (!res.ok) { const err = new Error((data && data.message) || res.statusText || 'Failed to update banner'); err.status = res.status; err.payload = data; throw err; }
  return data;
}

export async function deleteBanner(id) {
  return request(`/api/banners/${id}`, { method: 'DELETE' });
}

// Customers (admin)
export async function getCustomers({ page = 1, perPage = 20, q = '', role = '', status = '' } = {}) {
  const qs = new URLSearchParams();
  if (page) qs.set('page', String(page));
  if (perPage) qs.set('perPage', String(perPage));
  if (q) qs.set('q', q);
  if (role) qs.set('role', role);
  if (status) qs.set('status', status);
  return request(`/api/admin/customers?${qs.toString()}`, { method: 'GET' });
}

export async function getCustomer(id) {
  if (!id) throw new Error('id is required');
  return request(`/api/admin/customers/${id}`, { method: 'GET' });
}

export async function updateCustomer(id, payload) {
  if (!id) throw new Error('id is required');
  return request(`/api/admin/customers/${id}`, { method: 'PUT', body: payload });
}

export async function deleteCustomer(id) {
  if (!id) throw new Error('id is required');
  return request(`/api/admin/customers/${id}`, { method: 'DELETE' });
}

// Admin Metrics API
export async function getAdminMetrics() {
  return request('/api/admin/metrics', { method: 'GET' });
}

export async function getAdminMetricsTimeseries(mode = 'Daily', date) {
  const params = new URLSearchParams();
  params.set('mode', mode);
  if (date) params.set('date', date);
  return request(`/api/admin/metrics/timeseries?${params.toString()}`, { method: 'GET' });
}

// Admin Orders API
export async function getAdminOrders({ page = 1, perPage = 20, status = '', paymentMethod = '', search = '', startDate = '', endDate = '' } = {}) {
  const params = new URLSearchParams();
  if (page) params.set('page', String(page));
  if (perPage) params.set('perPage', String(perPage));
  if (status) params.set('status', status);
  if (paymentMethod) params.set('paymentMethod', paymentMethod);
  if (search) params.set('search', search);
  if (startDate) params.set('startDate', startDate);
  if (endDate) params.set('endDate', endDate);
  return request(`/api/admin/orders?${params.toString()}`, { method: 'GET' });
}
