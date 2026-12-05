import axios from 'axios';

const API_URL = import.meta.env.VITE_API_URL || '/api';

export const getAuthStorage = (): Storage => {
  if (localStorage.getItem('refreshToken') || localStorage.getItem('accessToken')) {
    return localStorage;
  }
  if (sessionStorage.getItem('refreshToken') || sessionStorage.getItem('accessToken')) {
    return sessionStorage;
  }
  return localStorage;
};

export const getStoredItem = (key: string): string | null =>
  localStorage.getItem(key) ?? sessionStorage.getItem(key);

export const clearAuthStorage = () => {
  ['accessToken', 'refreshToken', 'user', 'rememberDevice'].forEach((k) => {
    localStorage.removeItem(k);
    sessionStorage.removeItem(k);
  });
};

export const api = axios.create({
  baseURL: API_URL,
  headers: { 'Content-Type': 'application/json' },
});

api.interceptors.request.use((config) => {
  const token = getStoredItem('accessToken');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

let refreshPromise: Promise<string> | null = null;

api.interceptors.response.use(
  (response) => response,
  async (error) => {
    const originalRequest = error.config;
    if (error.response?.status === 401 && originalRequest && !originalRequest._retry) {
      originalRequest._retry = true;
      const refreshToken = getStoredItem('refreshToken');
      if (refreshToken) {
        try {
          if (!refreshPromise) {
            refreshPromise = axios
              .post(`${API_URL}/auth/refresh`, { refreshToken })
              .then((res) => {
                const storage = getAuthStorage();
                storage.setItem('accessToken', res.data.accessToken);
                storage.setItem('refreshToken', res.data.refreshToken);
                return res.data.accessToken as string;
              })
              .finally(() => {
                refreshPromise = null;
              });
          }
          const newAccessToken = await refreshPromise;
          originalRequest.headers.Authorization = `Bearer ${newAccessToken}`;
          return api(originalRequest);
        } catch {
          clearAuthStorage();
          window.location.href = '/login';
        }
      }
    }
    return Promise.reject(error);
  },
);

export const formatINR = (amount: number | string) => {
  const num = Number(amount || 0);
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 2,
  }).format(num);
};
