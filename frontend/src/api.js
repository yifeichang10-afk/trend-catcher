import axios from 'axios';

const api = axios.create({
  baseURL: '/api',
  timeout: 10000,
});

// 请求拦截器 - 自动添加 token
api.interceptors.request.use((config) => {
  const token = localStorage.getItem('token');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

// 响应拦截器 - 处理 401
api.interceptors.response.use(
  (res) => res,
  (err) => {
    if (err.response?.status === 401) {
      localStorage.removeItem('token');
      localStorage.removeItem('user');
      window.location.reload();
    }
    return Promise.reject(err);
  }
);

// ============ Auth ============
export const authAPI = {
  login: (username, password) => api.post('/auth/login', { username, password }),
  register: (username, password) => api.post('/auth/register', { username, password }),
  getMe: () => api.get('/users/me'),
  updatePrefs: (prefs) => api.put('/users/prefs', prefs),
};

// ============ Products ============
export const productAPI = {
  list: (params) => api.get('/products', { params }),
  detail: (id) => api.get(`/products/${id}`),
  trending: () => api.get('/products/rank/trending'),
  recommend: () => api.get('/products/recommend/list'),
  scoreBreakdown: (id) => api.get(`/products/score/${id}`),
  priceHistory: (id) => api.get(`/products/price-history/${id}`),
  serverTime: () => api.get('/server-time'),
  dashboard: () => api.get('/products/dashboard/stats'),
};

// ============ Seckill ============
export const seckillAPI = {
  list: () => api.get('/seckill'),
};

// ============ Orders ============
export const orderAPI = {
  create: (product_id) => api.post('/orders', { product_id }),
  list: () => api.get('/orders'),
  stats: () => api.get('/orders/stats'),
};

// ============ Favorites & Reminders ============
export const favoriteAPI = {
  list: () => api.get('/favorites'),
  toggle: (product_id) => api.post('/favorites/toggle', { product_id }),
  reminders: () => api.get('/favorites/reminders'),
  toggleReminder: (product_id) => api.post('/favorites/reminders/toggle', { product_id }),
};

// ============ Messages ============
export const messageAPI = {
  list: () => api.get('/messages'),
  recordBrowse: (product_id) => api.post('/messages/browse', { product_id }),
};

export default api;
