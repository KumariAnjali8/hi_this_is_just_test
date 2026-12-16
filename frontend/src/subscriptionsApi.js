import axios from 'axios';
import { clearToken, getToken } from './api.js';

const client = axios.create({ baseURL: import.meta.env.VITE_API_URL || '' });
client.interceptors.request.use((config) => {
  const token = getToken();
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});
client.interceptors.response.use((response) => response, (error) => {
  if (error.response?.status === 401) {
    clearToken();
    window.dispatchEvent(new Event('subtrack:unauthorized'));
  }
  return Promise.reject(error);
});

export const subscriptionsApi = {
  async list(filters = {}) {
    const { data } = await client.get('/api/subscriptions', { params: filters });
    return data.subscriptions;
  },
  async get(id) {
    const { data } = await client.get(`/api/subscriptions/${id}`);
    return data.subscription;
  },
  async create(payload) {
    const { data } = await client.post('/api/subscriptions', payload);
    return data.subscription;
  },
  async update(id, payload) {
    const { data } = await client.put(`/api/subscriptions/${id}`, payload);
    return data.subscription;
  },
  async remove(id) {
    const { data } = await client.delete(`/api/subscriptions/${id}`);
    return data;
  },
  async cancel(id, status) {
    const { data } = await client.patch(`/api/subscriptions/${id}/cancel`, { status });
    return data;
  },
  async markPaid(id) {
    const { data } = await client.patch(`/api/subscriptions/${id}/paid`);
    return data;
  },
  async setReminder(id, { enabled, reminderDate, allowAfterPaymentDate = false }) {
    const { data } = await client.patch(`/api/subscriptions/${id}/reminder`, { enabled, reminderDate, allowAfterPaymentDate });
    return data.subscription;
  },
  async upcoming() {
    const { data } = await client.get('/api/dashboard/upcoming');
    return data;
  },
  async summary() {
    const { data } = await client.get('/api/dashboard/summary');
    return data;
  },
  async analytics() {
    const { data } = await client.get('/api/dashboard/analytics');
    return data;
  },
  async notifications() {
    const { data } = await client.get('/api/notifications');
    return data;
  },
  async markNotificationRead(id) {
    const { data } = await client.patch(`/api/notifications/${id}/read`);
    return data.notification;
  },
};

export function getApiError(error) {
  return error.response?.data?.message || error.message || 'Unable to complete your request.';
}
