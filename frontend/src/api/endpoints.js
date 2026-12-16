import apiClient from './client';

export const authApi = {
  register: (payload) => apiClient.post('/auth/register', payload),
  login: (payload) => apiClient.post('/auth/login', payload),
  getMe: () => apiClient.get('/auth/me'),
  updateProfile: (payload) => apiClient.put('/auth/profile', payload),
  changePassword: (payload) => apiClient.put('/auth/password', payload),
  logout: () => apiClient.post('/auth/logout'),
};

export const projectsApi = {
  list: (params) => apiClient.get('/projects', { params }),
  get: (id) => apiClient.get(`/projects/${id}`),
  create: (payload) => apiClient.post('/projects', payload),
  update: (id, payload) => apiClient.put(`/projects/${id}`, payload),
  remove: (id) => apiClient.delete(`/projects/${id}`),
};

export const dataApi = {
  getDatasets: () => apiClient.get('/data/datasets'),
  collect: (payload) => apiClient.post('/data/collect', payload),
  uploadCsv: (formData) =>
    apiClient.post('/data/upload-csv', formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    }),
  ingestManual: (payload) => apiClient.post('/data/manual', payload),
};

export const postsApi = {
  listByProject: (projectId, params) => apiClient.get(`/posts/${projectId}`, { params }),
};

export const sentimentApi = {
  analyze: (payload) => apiClient.post('/sentiment/analyze', payload),
};

export const analyticsApi = {
  overview: (projectId, params) => apiClient.get(`/analytics/${projectId}`, { params }),
  trends: (projectId, params) => apiClient.get(`/analytics/trends/${projectId}`, { params }),
  keywords: (projectId, params) => apiClient.get(`/analytics/keywords/${projectId}`, { params }),
};

export const alertsApi = {
  list: (params) => apiClient.get('/alerts', { params }),
  create: (payload) => apiClient.post('/alerts', payload),
  markRead: (id) => apiClient.patch(`/alerts/${id}/read`),
  markAllRead: () => apiClient.patch('/alerts/read-all'),
  remove: (id) => apiClient.delete(`/alerts/${id}`),
};

export const reportsApi = {
  listByProject: (projectId) => apiClient.get(`/reports/${projectId}`),
  generate: (projectId, payload) => apiClient.post(`/reports/${projectId}`, payload),
  downloadBlob: (reportId) =>
    apiClient.get(`/reports/download/${reportId}`, { responseType: 'blob' }),
  remove: (reportId) => apiClient.delete(`/reports/file/${reportId}`),
};

export const adminApi = {
  overview: () => apiClient.get('/admin/overview'),
  users: (params) => apiClient.get('/admin/users', { params }),
  updateUser: (id, payload) => apiClient.patch(`/admin/users/${id}`, payload),
  projects: (params) => apiClient.get('/admin/projects', { params }),
  logs: (params) => apiClient.get('/admin/logs', { params }),
  datasets: () => apiClient.get('/admin/datasets'),
};
