import axios from 'axios';

/**
 * Central Axios HTTP client for SNKS.
 * Sends HTTP-only auth cookies automatically (`withCredentials: true`)
 * and includes X-Requested-With for CSRF protection on mutations.
 */
const api = axios.create({
  baseURL: '/api',
  withCredentials: true,
  headers: {
    'X-Requested-With': 'XMLHttpRequest',
  },
});

export function setAuthToken(token) {
  if (token) {
    api.defaults.headers.common.Authorization = `Bearer ${token}`;
  } else {
    delete api.defaults.headers.common.Authorization;
  }
}

export const authApi = {
  getMe: () =>
    api
      .get('/auth/me', { params: { origin: window.location.origin } })
      .then((r) => r.data),
  getGoogleUrl: () =>
    api
      .get('/auth/google', { params: { format: 'json', origin: window.location.origin } })
      .then((r) => r.data),
  register: (payload) => api.post('/auth/register', payload).then((r) => r.data),
  login: (payload) => api.post('/auth/login', payload).then((r) => r.data),
  getAdminBootstrapStatus: () => api.get('/auth/admin-bootstrap-status').then((r) => r.data),
  claimOrLoginAdmin: (payload) => api.post('/auth/admin-claim', payload).then((r) => r.data),
  logout: () => api.post('/auth/logout').then((r) => r.data),
};

export const productApi = {
  list: (params = {}) => api.get('/products', { params }).then((r) => r.data),
  getById: (id) => api.get(`/products/${id}`).then((r) => r.data),
  create: (formData) =>
    api
      .post('/products', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      })
      .then((r) => r.data),
  update: (id, formData) =>
    api
      .put(`/products/${id}`, formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      })
      .then((r) => r.data),
  remove: (id) => api.delete(`/products/${id}`).then((r) => r.data),
};

export const customerApi = {
  getProfile: () => api.get('/customers/me').then((r) => r.data),
  updateProfile: (payload) => api.put('/customers/me', payload).then((r) => r.data),
  getMyOrders: () => api.get('/customers/me/orders').then((r) => r.data),
};

export const orderApi = {
  placeOrder: (payload) => api.post('/orders', payload).then((r) => r.data),
  getMyOrders: () => api.get('/orders/my-orders').then((r) => r.data),
  getById: (id) => api.get(`/orders/${id}`).then((r) => r.data),
};

export const adminApi = {
  getDashboard: () => api.get('/admin/dashboard').then((r) => r.data),
  getCustomers: () => api.get('/admin/customers').then((r) => r.data),
  getInventory: () => api.get('/admin/inventory').then((r) => r.data),
  getOrders: () => api.get('/admin/orders').then((r) => r.data),
  updateOrderStatus: (id, payload) =>
    api.put(`/admin/orders/${id}/status`, payload).then((r) => r.data),
  downloadReportPdf: (params = {}) =>
    api.get('/admin/reports/pdf', { params, responseType: 'blob' }).then((r) => r.data),
};

export const notificationApi = {
  list: () => api.get('/notifications').then((r) => r.data),
  markRead: (id) => api.put(`/notifications/${id}/read`).then((r) => r.data),
  markAllRead: () => api.put('/notifications/read-all').then((r) => r.data),
  getVapidPublicKey: () => api.get('/notifications/vapid-public-key').then((r) => r.data),
  subscribePush: (subscription) =>
    api.post('/notifications/subscribe', { subscription }).then((r) => r.data),
  unsubscribePush: (endpoint) =>
    api.delete('/notifications/subscribe', { data: { endpoint } }).then((r) => r.data),
};

export default api;
