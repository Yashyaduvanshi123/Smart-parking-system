// Smart Parking System - Frontend API Client (Vanilla JS)

const API_BASE = '/api';

async function request(endpoint, options = {}) {
  const url = `${API_BASE}${endpoint}`;
  
  const token = localStorage.getItem('smart_parking_token');
  const defaultHeaders = {
    'Content-Type': 'application/json'
  };

  if (token) {
    defaultHeaders['Authorization'] = `Bearer ${token}`;
  }

  const config = {
    ...options,
    headers: {
      ...defaultHeaders,
      ...options.headers
    }
  };

  if (config.body && typeof config.body === 'object') {
    config.body = JSON.stringify(config.body);
  }

  try {
    const response = await fetch(url, config);
    const data = await response.json();

    if (!response.ok) {
      // Auto logout on token expiration
      if (response.status === 401 && !endpoint.includes('/auth/login') && !endpoint.includes('/auth/register')) {
        localStorage.removeItem('smart_parking_admin');
        localStorage.removeItem('smart_parking_token');
        if (typeof checkSession === 'function') {
          checkSession();
        }
      }
      throw new Error(data.message || 'An error occurred while communicating with the server.');
    }

    return data;
  } catch (error) {
    console.error(`API Error [${endpoint}]:`, error);
    throw error;
  }
}

// API Module Collections
const AuthAPI = {
  login: (email, password) => request('/auth/login', { method: 'POST', body: { email, password } }),
  register: (name, email, password, confirmPassword) => request('/auth/register', { method: 'POST', body: { name, email, password, confirmPassword } }),
  getMe: () => request('/auth/me')
};

const DashboardAPI = {
  getStats: () => request('/dashboard/stats')
};

const VehicleAPI = {
  getAll: () => request('/vehicles'),
  getById: (id) => request(`/vehicles/${id}`),
  register: (vehicleData) => request('/vehicles', { method: 'POST', body: vehicleData })
};

const SlotAPI = {
  getAll: () => request('/slots'),
  create: (slotData) => request('/slots', { method: 'POST', body: slotData })
};

const ParkingAPI = {
  getRecords: () => request('/parking/records'),
  entry: (vehicle_id, slot_id) => request('/parking/entry', { method: 'POST', body: { vehicle_id, slot_id } }),
  exit: (record_id) => request('/parking/exit', { method: 'POST', body: { record_id } }),
  cancelReservation: (record_id) => request('/parking/cancel-reservation', { method: 'POST', body: { record_id } }),
  deleteRecord: (id) => request(`/parking/records/${id}`, { method: 'DELETE' }),
  getQrCode: (text) => request(`/parking/qrcode?text=${encodeURIComponent(text)}`)
};
