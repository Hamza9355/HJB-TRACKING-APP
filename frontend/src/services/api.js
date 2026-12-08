import axios from 'axios';

// Configuration - Dynamique selon l'environnement
const API_BASE_URL = process.env.REACT_APP_API_URL || 'http://localhost:5000/api';
const WS_URL = process.env.REACT_APP_WS_URL || new URL(API_BASE_URL).origin;

console.log('🔗 API URL:', API_BASE_URL);

// Instance Axios avec configuration par défaut
const api = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    'Content-Type': 'application/json'
  }
});

// Interceptor pour ajouter le token JWT
api.interceptors.request.use((config) => {
  const token = localStorage.getItem('token');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
}, (error) => {
  return Promise.reject(error);
});

// Interceptor pour gérer les erreurs
api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401) {
      // Token expiré - rediriger vers login
      localStorage.removeItem('token');
      localStorage.removeItem('user');
      window.dispatchEvent(new Event('auth-state-changed'));
      window.location.href = '/login';
    }
    return Promise.reject(error);
  }
);

// Services API
export const authService = {
  login: (credentials) => api.post('/auth/login', credentials),
  register: (userData) => api.post('/auth/register', userData),
  verifyEmail: (data) => api.post('/auth/verify-email', data),
  verifyPhone: (data) => api.post('/auth/verify-phone', data),
  logout: () => {
    localStorage.removeItem('token');
    localStorage.removeItem('user');
  },
  getCurrentUser: () => {
    const user = localStorage.getItem('user');
    return user ? JSON.parse(user) : null;
  }
};

export const vehicleService = {
  getAll: (filters) => api.get('/vehicles', { params: filters }),
  getById: (id) => api.get(`/vehicles/${id}`),
  create: (vehicleData) => api.post('/vehicles', vehicleData),
  update: (id, vehicleData) => api.put(`/vehicles/${id}`, vehicleData),
  delete: (id) => api.delete(`/vehicles/${id}`),
  getStats: () => api.get('/vehicles/stats/summary')
};

export const iccarService = {
  getStatus: () => api.get('/iccar/status'),
  getTelemetry: (params) => api.get('/iccar/telemetry', { params }),
  saveGeofence: (vehicleId, geofence) => api.put(`/iccar/geofences/${vehicleId}`, geofence),
  removeGeofence: (vehicleId) => api.delete(`/iccar/geofences/${vehicleId}`),
  saveMonitoring: (vehicleId, rules) => api.put(`/iccar/monitoring/${vehicleId}`, rules),
};

export const reportService = {
  getVehicleReport: (vehicleId, period) => api.get(`/reports/vehicles/${vehicleId}`, {
    params: period
  }),
};

export const fuelService = {
  getDashboard: () => api.get('/fuel/dashboard'),
  getRecords: (params) => api.get('/fuel/records', { params }),
  recognizeReceipt: (formData) => api.post('/fuel/ocr', formData, {
    headers: { 'Content-Type': 'multipart/form-data' }
  }),
  createRecord: (record) => api.post('/fuel/records', record),
  refreshPrices: () => api.post('/fuel/prices/refresh')
};

export const sessionService = {
  getAll: (filters) => api.get('/sessions', { params: filters }),
  getById: (id) => api.get(`/sessions/${id}`),
  create: (sessionData) => api.post('/sessions', sessionData),
  addCycle: (id, cycleData) => api.put(`/sessions/${id}/add-cycle`, cycleData),
  recordDeparture: (id, data) => api.put(`/sessions/${id}/record-departure`, data),
  recordArrival: (id, data) => api.put(`/sessions/${id}/record-arrival`, data),
  getStats: () => api.get('/sessions/stats/daily')
};

export const dashboardService = {
  getOverview: () => api.get('/dashboard/overview'),
  getCharts: () => api.get('/dashboard/charts'),
  getAnalytics: () => api.get('/dashboard/analytics')
};

export const maintenanceService = {
  getAll: (filters) => api.get('/maintenance', { params: filters }),
  getInspections: (filters) => api.get('/maintenance/inspections', { params: filters }),
  createInspection: (inspection) => api.post('/maintenance/inspections', inspection),
  getById: (id) => api.get(`/maintenance/${id}`),
  create: (maintenanceData) => api.post('/maintenance', maintenanceData),
  update: (id, maintenanceData) => api.put(`/maintenance/${id}`, maintenanceData),
  delete: (id) => api.delete(`/maintenance/${id}`),
  generateReport: (vehicleId) => api.post(`/maintenance/${vehicleId}/report`)
};

export const routeService = {
  getAll: (filters) => api.get('/routes', { params: filters }),
  create: (route) => api.post('/routes', route),
  update: (id, route) => api.put(`/routes/${id}`, route)
};

export const alertService = {
  getAll: (filters) => api.get('/alerts', { params: filters }),
  markAsRead: (id) => api.put(`/alerts/${id}/read`),
  resolve: (id, action) => api.put(`/alerts/${id}/resolve`, { action_prise: action }),
};

export const driverService = {
  getAll: () => api.get('/drivers'),
  create: (driverData) => api.post('/drivers', driverData),
  update: (id, driverData) => api.put(`/drivers/${id}`, driverData),
  delete: (id) => api.delete(`/drivers/${id}`),
};

export const chatbotService = {
  sendMessage: (message) => api.post('/chatbot/chat', { message }),
  getInfo: () => api.get('/chatbot/info'),
  getHistory: () => api.get('/chatbot/history'),
};

export const llamaService = {
  ask: (question) => api.post('/llama', { question }),
  generateReport: (vehicleId) => api.post(`/llama/report/${vehicleId}`)
};

export const analysisService = {
  getOverview: () => api.get('/analysis/overview'),
  getAnomalies: () => api.get('/analysis/anomalies'),
  getRecommendations: () => api.get('/analysis/recommendations')
};

export const adminService = {
  getUsers: () => api.get('/admin/users'),
  createUser: (userData) => api.post('/admin/users', userData),
  updateUser: (id, userData) => api.put(`/admin/users/${id}`, userData),
  deleteUser: (id) => api.delete(`/admin/users/${id}`),
  getSystemStats: () => api.get('/admin/stats'),
  getLogs: () => api.get('/admin/logs')
};

export { api, API_BASE_URL, WS_URL };
export default api;
