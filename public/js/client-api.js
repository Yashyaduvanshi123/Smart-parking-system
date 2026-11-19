// Smart Parking System - Client API Client (Vanilla JS)

const CLIENT_API_BASE = '/api/client';

async function clientRequest(endpoint, options = {}) {
  const url = `${CLIENT_API_BASE}${endpoint}`;
  
  const token = localStorage.getItem('smart_parking_client_token');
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
      if (response.status === 401 && !endpoint.includes('/auth/login') && !endpoint.includes('/auth/register')) {
        localStorage.removeItem('smart_parking_client_user');
        localStorage.removeItem('smart_parking_client_token');
        if (typeof checkClientSession === 'function') {
          checkClientSession();
        }
      }
      throw new Error(data.message || 'An error occurred while communicating with the server.');
    }

    return data;
  } catch (error) {
    console.error(`Client API Error [${endpoint}]:`, error);
    throw error;
  }
}

// Client API Methods
const ClientAuthAPI = {
  login: (email, password) => clientRequest('/auth/login', { method: 'POST', body: { email, password } }),
  register: (name, email, password, confirmPassword) => clientRequest('/auth/register', { method: 'POST', body: { name, email, password, confirmPassword } }),
  getMe: () => clientRequest('/auth/me'),
  updateProfile: (profileData) => clientRequest('/auth/profile', { method: 'PUT', body: profileData }),
  changePassword: (passwordData) => clientRequest('/auth/password', { method: 'PUT', body: passwordData })
};

const ClientSlotAPI = {
  getPublicSlots: () => clientRequest('/slots')
};

const ClientVehicleAPI = {
  getAll: () => clientRequest('/vehicles'),
  add: (vehicleData) => clientRequest('/vehicles', { method: 'POST', body: vehicleData }),
  update: (id, vehicleData) => clientRequest(`/vehicles/${id}`, { method: 'PUT', body: vehicleData }),
  delete: (id) => clientRequest(`/vehicles/${id}`, { method: 'DELETE' })
};

const ClientParkingAPI = {
  reserve: (vehicle_id, slot_id) => clientRequest('/parking/reserve', { method: 'POST', body: { vehicle_id, slot_id } }),
  verifyQrDetails: (slot_number, token, qr_code) => clientRequest('/parking/verify-qr-details', { method: 'POST', body: { slot_number, token, qr_code } }),
  confirmArrival: (record_id, qr_code) => clientRequest('/parking/confirm-arrival', { method: 'POST', body: { record_id, qr_code } }),
  cancel: (record_id) => clientRequest('/parking/cancel', { method: 'POST', body: { record_id } }),
  getActive: () => clientRequest('/parking/active'),
  getHistory: () => clientRequest('/parking/history'),
  exit: (record_id) => clientRequest('/parking/exit', { method: 'POST', body: { record_id } })
};
