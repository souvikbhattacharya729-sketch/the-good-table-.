import axios from 'axios';
const apiHost = import.meta.env.VITE_API_URL?.replace(/\/$/, '');
const api = axios.create({ baseURL: apiHost ? `${apiHost}/api` : '/api' });
api.interceptors.request.use(config => {
  const token = localStorage.getItem('reservation-token');
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});
api.interceptors.response.use(response => response, error => {
  if (error.response?.status === 401 && localStorage.getItem('reservation-token')) {
    localStorage.removeItem('reservation-token');
    localStorage.removeItem('reservation-user');
    window.dispatchEvent(new Event('session-expired'));
  }
  return Promise.reject(error);
});
export const messageOf = error => error.response?.data?.message || 'Something went wrong. Please try again.';
export default api;
