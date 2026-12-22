import axios from 'axios';

const API_BASE_URL = (import.meta.env.VITE_API_URL || 'http://localhost:5000/api').replace(/\/+$/, '');

// Origin root (used to resolve relative /uploads/... URLs returned by local Multer storage)
export const API_ORIGIN = API_BASE_URL.endsWith('/api')
  ? API_BASE_URL.slice(0, -4)
  : API_BASE_URL;

const api = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    'Content-Type': 'application/json',
  },
  timeout: 20000,
});

// Attach JWT Bearer token to every outgoing request if present
api.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem('socialplanet_token');
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => Promise.reject(error)
);

// Notify app if a stored token is rejected as expired/invalid
api.interceptors.response.use(
  (response) => response,
  (error) => {
    const status = error.response?.status;
    const requestUrl = error.config?.url || '';
    const isAuthAttempt =
      requestUrl.includes('/auth/login') || requestUrl.includes('/auth/signup');

    if (status === 401 && !isAuthAttempt && localStorage.getItem('socialplanet_token')) {
      localStorage.removeItem('socialplanet_token');
      window.dispatchEvent(new Event('socialplanet:unauthorized'));
    }
    return Promise.reject(error);
  }
);

/**
 * Helper to extract a user-friendly error message from Axios errors.
 */
export const getErrorMessage = (error, fallback = 'Something went wrong. Please try again.') => {
  if (error.response?.data?.message) return error.response.data.message;
  if (error.code === 'ECONNABORTED') return 'Request timed out. Please check your connection.';
  if (!error.response) return 'Unable to reach the server. Please make sure the backend is running.';
  return fallback;
};

export default api;
