import axios from 'axios';

const API_URL = process.env.REACT_APP_API_URL || 'http://localhost:5000/api';

const api = axios.create({
  baseURL: API_URL,
  timeout: 30000
});

// Ajout du token aux requêtes
api.interceptors.request.use((config) => {
  const token = localStorage.getItem('token');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

// Services
export const vehicleService = {
  getAll: (params) => api.get('/vehicles', { params }),
  getById: (id) => api.get(`/vehicles/${id}`),
  create: (data) => api.post('/vehicles', data),
  update: (id, data) => api.put(`/vehicles/${id}`, data),
  delete: (id) => api.delete(`/vehicles/${id}`)
};

export const sessionService = {
  getAll: (params) => api.get('/sessions', { params }),
  getById: (id) => api.get(`/sessions/${id}`),
  create: (data) => api.post('/sessions', data),
  update: (id, data) => api.put(`/sessions/${id}`, data),
  delete: (id) => api.delete(`/sessions/${id}`),
  getActive: () => api.get('/sessions/active'),
  endSession: (id) => api.post(`/sessions/${id}/end`)
};

export const maintenanceService = {
  getAll: (params) => api.get('/maintenance', { params }),
  getById: (id) => api.get(`/maintenance/${id}`),
  getByVehicle: (vehicleId) => api.get(`/maintenance/vehicle/${vehicleId}`),
  create: (data) => api.post('/maintenance', data),
  update: (id, data) => api.put(`/maintenance/${id}`, data),
  delete: (id) => api.delete(`/maintenance/${id}`)
};

export const analysisService = {
  getPerformanceOverview: () => api.get('/analysis/performance-overview'),
  getVehicleAnalysis: (vehicleId) => api.get(`/analysis/vehicle/${vehicleId}`),
  getAnomalies: () => api.get('/analysis/anomalies'),
  getProfitOptimization: () => api.get('/analysis/profit-optimization')
};

export const llamaService = {
  chat: (message, context = {}) => api.post('/llama/chat', { message, context }),
  generateSessionReport: (sessionId) => api.get(`/llama/report/session/${sessionId}`),
  generateMaintenanceReport: (vehicleId) => api.get(`/llama/report/maintenance/${vehicleId}`),
  analyzeOptimization: (data) => api.post('/llama/analyze/optimization', data)
};

export const dashboardService = {
  getOverview: () => api.get('/dashboard/overview'),
  getMetrics: () => api.get('/dashboard/metrics'),
  getAlerts: () => api.get('/dashboard/alerts')
};

export const alertService = {
  getAll: (params) => api.get('/alerts', { params }),
  getById: (id) => api.get(`/alerts/${id}`),
  acknowledge: (id) => api.post(`/alerts/${id}/acknowledge`)
};

export const cycleService = {
  getAll: (params) => api.get('/cycles', { params }),
  create: (data) => api.post('/cycles', data)
};

export const driverService = {
  getAll: (params) => api.get('/drivers', { params }),
  getById: (id) => api.get(`/drivers/${id}`),
  create: (data) => api.post('/drivers', data),
  update: (id, data) => api.put(`/drivers/${id}`, data)
};

export const routeService = {
  getAll: (params) => api.get('/routes', { params }),
  getById: (id) => api.get(`/routes/${id}`),
  create: (data) => api.post('/routes', data),
  update: (id, data) => api.put(`/routes/${id}`, data)
};

export default api;
