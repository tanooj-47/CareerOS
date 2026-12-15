import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App.jsx';
import './index.css';

// Global API fetch wrapper: supports VITE_API_BASE_URL, session cookies, and CSRF token header
const API_BASE = (import.meta.env.VITE_API_BASE_URL || '').replace(/\/+$/, '');
const originalFetch = window.fetch.bind(window);

function readCookie(name) {
  const match = document.cookie.match(new RegExp(`(?:^|; )${name}=([^;]*)`));
  return match ? decodeURIComponent(match[1]) : '';
}

window.fetch = (input, init = {}) => {
  const isStringUrl = typeof input === 'string';
  if (isStringUrl && input.startsWith('/api')) {
    const targetUrl = API_BASE ? `${API_BASE}${input}` : input;
    const method = String(init.method || 'GET').toUpperCase();
    const headers = new Headers(init.headers || {});
    if (!['GET', 'HEAD', 'OPTIONS'].includes(method)) {
      const csrf = readCookie('orbit_csrf');
      if (csrf && !headers.has('X-CSRF-Token')) {
        headers.set('X-CSRF-Token', csrf);
      }
    }
    return originalFetch(targetUrl, {
      ...init,
      credentials: init.credentials || 'include',
      headers
    });
  }
  return originalFetch(input, init);
};

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
);
