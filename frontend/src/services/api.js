import axios from 'axios';

// Create an Axios instance
const api = axios.create({
  baseURL: '/api',
  headers: {
    'Content-Type': 'application/json',
  },
});

// Add a request interceptor to attach the JWT token to every request
api.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem('token');
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => {
    return Promise.reject(error);
  }
);

// Add a response interceptor to handle session expirations / invalid tokens
api.interceptors.response.use(
  (response) => response,
  (error) => {
    const status = error.response ? error.response.status : null;

    if (status === 401 || status === 403) {
      // Clear expired credentials
      localStorage.removeItem('token');
      localStorage.removeItem('user');

      // Dispatch event for reactive auth updates
      window.dispatchEvent(new CustomEvent('auth:expired'));

      // If user is currently browsing an admin or protected route, redirect to login
      const currentPath = window.location.pathname;
      const isProtected = currentPath.startsWith('/admin') ||
                          currentPath.startsWith('/stylist') ||
                          currentPath.startsWith('/profile') ||
                          currentPath.startsWith('/customer');

      if (isProtected && !currentPath.includes('/login')) {
        const redirectUrl = `/login?session_expired=true&redirect=${encodeURIComponent(currentPath)}`;
        // Use a short microtask delay so active catch blocks can still read error status if needed
        setTimeout(() => {
          if (window.location.pathname !== '/login') {
            window.location.href = redirectUrl;
          }
        }, 100);
      }
    }

    return Promise.reject(error);
  }
);

export default api;

