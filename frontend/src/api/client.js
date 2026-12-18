import { supabase } from '../lib/supabase';
import { requestHttp } from './http.js';

const API_BASE = import.meta.env.VITE_API_URL || 'http://localhost:3000/api/v1';

async function request(path, options = {}) {
  const { data: { session } } = await supabase.auth.getSession();
  const token = session?.access_token;

  return requestHttp(`${API_BASE}${path}`, token, options);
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
  submitInvoiceReview: (token, review) =>
    request(`/invoices/${encodeURIComponent(token)}/review`, { method: 'POST', body: JSON.stringify({ review }) }),
  getReviews: () => request('/reviews'),
  replyReview: (id, reply) =>
    request(`/reviews/${encodeURIComponent(id)}/reply`, { method: 'POST', body: JSON.stringify({ reply }) }),
  getReports: (from = '', to = '') => {
    const qs = new URLSearchParams();
    if (from) qs.set('from', from);
    if (to) qs.set('to', to);
    const suffix = qs.toString() ? `?${qs.toString()}` : '';
    return request(`/reports${suffix}`);
  },
  // Unduhan memakai sesi yang sama dengan panggilan JSON.
  downloadReportCsv: (from = '', to = '') => {
    const qs = new URLSearchParams();
    if (from) qs.set('from', from);
    if (to) qs.set('to', to);
    const suffix = qs.toString() ? `?${qs.toString()}` : '';
    return request(`/reports/export${suffix}`, { responseType: 'blob' });
  },
  getSettings: (options) => request('/settings', options),
  createStaff: (body) => request('/settings/staff', { method: 'POST', body: JSON.stringify(body) }),
  deleteStaff: (id, pin) =>
    request(`/settings/staff/${encodeURIComponent(id)}`, { method: 'DELETE', body: JSON.stringify({ pin }) }),
  updateSettings: (body) => request('/settings/services', { method: 'PUT', body: JSON.stringify(body) }),
  verifyOwnerPin: (pin) => request('/settings/verify-pin', { method: 'POST', body: JSON.stringify({ pin }) }),
  updateOwnerPin: (body) => request('/settings/pin', { method: 'PUT', body: JSON.stringify(body) }),
  resetOwnerPin: (body) => request('/settings/reset-pin', { method: 'POST', body: JSON.stringify(body) }),
  askAssistant: (message) => request('/assistant', { method: 'POST', body: JSON.stringify({ message }) }),
  predictSentiment: (message) => request('/assistant/sentiment', { method: 'POST', body: JSON.stringify({ message }) }),
  getDashboardHealth: () => request('/reports/dashboard-health')
};
