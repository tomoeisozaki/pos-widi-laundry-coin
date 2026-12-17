import { supabase } from '../lib/supabase';

const API_BASE = import.meta.env.VITE_API_URL || 'http://localhost:3000/api/v1';

async function request(path, options = {}) {
  const { data: { session } } = await supabase.auth.getSession();
  const token = session?.access_token;

  const res = await fetch(`${API_BASE}${path}`, {
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(options.headers || {})
    },
    ...options
  });

  const contentType = res.headers.get('content-type') || '';
  if (!contentType.includes('application/json')) {
    if (!res.ok) throw new Error(`Permintaan gagal (${res.status})`);
    return res;
  }

  const payload = await res.json();
  if (!res.ok || payload.status === 'fail' || payload.status === 'error') {
    const err = new Error(payload.message || 'Terjadi kesalahan pada permintaan');
    err.status = res.status;
    throw err;
  }
  return payload;
}

export const api = {
  baseUrl: API_BASE,
  getServices: () => request('/services'),
  getCustomers: (q = '') => request(`/customers?q=${encodeURIComponent(q)}`),
  createCustomer: (body) => request('/customers', { method: 'POST', body: JSON.stringify(body) }),
  updateCustomer: (id, body) =>
    request(`/customers/${encodeURIComponent(id)}`, { method: 'PUT', body: JSON.stringify(body) }),
  deleteCustomer: (id) => request(`/customers/${encodeURIComponent(id)}`, { method: 'DELETE' }),
  getOrders: (params = {}) => {
    const qs = new URLSearchParams();
    Object.entries(params).forEach(([k, v]) => {
      if (v !== undefined && v !== null && v !== '') qs.set(k, v);
    });
    const suffix = qs.toString() ? `?${qs.toString()}` : '';
    return request(`/orders${suffix}`);
  },
  getOrder: (id) => request(`/orders/${encodeURIComponent(id)}`),
  createOrder: (body) => request('/orders', { method: 'POST', body: JSON.stringify(body) }),
  updateOrderStatus: (id, body) =>
    request(`/orders/${encodeURIComponent(id)}/status`, { method: 'PATCH', body: JSON.stringify(body) }),
  confirmPayment: (id, body) =>
    request(`/orders/${encodeURIComponent(id)}/payment`, { method: 'POST', body: JSON.stringify(body) }),
  getPublicInvoice: (token) => request(`/invoices/${encodeURIComponent(token)}`),
  getReports: (from = '', to = '') => {
    const qs = new URLSearchParams();
    if (from) qs.set('from', from);
    if (to) qs.set('to', to);
    const suffix = qs.toString() ? `?${qs.toString()}` : '';
    return request(`/reports${suffix}`);
  },
  // Fetched through request() so the Authorization header is sent on Supabase-backed deployments.
  downloadReportCsv: (from = '', to = '') => {
    const qs = new URLSearchParams();
    if (from) qs.set('from', from);
    if (to) qs.set('to', to);
    const suffix = qs.toString() ? `?${qs.toString()}` : '';
    return request(`/reports/export${suffix}`);
  },
  getSettings: (options) => request('/settings', options),
  createStaff: (body) => request('/settings/staff', { method: 'POST', body: JSON.stringify(body) }),
  deleteStaff: (id, pin) =>
    request(`/settings/staff/${encodeURIComponent(id)}`, { method: 'DELETE', body: JSON.stringify({ pin }) }),
  updateSettings: (body) => request('/settings/services', { method: 'PUT', body: JSON.stringify(body) }),
  verifyOwnerPin: (pin) => request('/settings/verify-pin', { method: 'POST', body: JSON.stringify({ pin }) }),
  updateOwnerPin: (body) => request('/settings/pin', { method: 'PUT', body: JSON.stringify(body) }),
  resetOwnerPin: (body) => request('/settings/reset-pin', { method: 'POST', body: JSON.stringify(body) }),
  askAssistant: (message) => request('/assistant', { method: 'POST', body: JSON.stringify({ message }) })
};
