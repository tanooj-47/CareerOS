import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App.jsx';
import './index.css';

// Global API fetch wrapper: supports VITE_API_BASE_URL, cross-origin session cookies, and CSRF token header
const API_BASE = (import.meta.env.VITE_API_BASE_URL || '').replace(/\/+$/, '');
const originalFetch = window.fetch.bind(window);
let memoryCsrfToken = '';

function readCookie(name) {
  const match = document.cookie.match(new RegExp(`(?:^|; )${name}=([^;]*)`));
  return match ? decodeURIComponent(match[1]) : '';
}

function getCsrfToken() {
  return readCookie('orbit_csrf') || memoryCsrfToken || sessionStorage.getItem('careeros_csrf_token') || '';
}

function storeCsrfToken(token) {
  if (!token) return;
  memoryCsrfToken = token;
  try { sessionStorage.setItem('careeros_csrf_token', token); } catch {}
}

function clearCsrfToken() {
  memoryCsrfToken = '';
  try { sessionStorage.removeItem('careeros_csrf_token'); } catch {}
}

async function captureAuthCsrf(input, res) {
  if (!input.startsWith('/api/auth/')) return;
  try {
    const cloned = res.clone();
    const ct = cloned.headers.get('content-type') || '';
    if (ct.includes('application/json')) {
      const data = await cloned.json();
      if (data?.csrfToken) storeCsrfToken(data.csrfToken);
      if (input === '/api/auth/logout' || data?.authenticated === false) {
        clearCsrfToken();
      }
    }
  } catch {}
}

window.fetch = async (input, init = {}) => {
  const isStringUrl = typeof input === 'string';
  if (isStringUrl && input.startsWith('/api')) {
    const targetUrl = API_BASE ? `${API_BASE}${input}` : input;
    const method = String(init.method || 'GET').toUpperCase();
    const isMutating = !['GET', 'HEAD', 'OPTIONS'].includes(method);
    const headers = new Headers(init.headers || {});
    if (isMutating) {
      const csrf = getCsrfToken();
      if (csrf && !headers.has('X-CSRF-Token')) {
        headers.set('X-CSRF-Token', csrf);
      }
    }

    let res = await originalFetch(targetUrl, {
      ...init,
      credentials: init.credentials || 'include',
      headers
    });
    await captureAuthCsrf(input, res);

    // If session cookie was rotated in another tab, sync active session CSRF once via /api/auth/me
    if (isMutating && res.status === 403 && !input.startsWith('/api/auth/')) {
      try {
        const body = await res.clone().json();
        if (body?.code === 'CSRF_INVALID') {
          const meRes = await originalFetch(API_BASE ? `${API_BASE}/api/auth/me` : '/api/auth/me', {
            credentials: 'include'
          });
          if (meRes.ok) {
            const meData = await meRes.json();
            if (meData?.authenticated && meData?.csrfToken) {
              storeCsrfToken(meData.csrfToken);
              const retryHeaders = new Headers(init.headers || {});
              retryHeaders.set('X-CSRF-Token', meData.csrfToken);
              res = await originalFetch(targetUrl, {
                ...init,
                credentials: init.credentials || 'include',
                headers: retryHeaders
              });
            }
          }
        }
      } catch {}
    }

    return res;
  }
  return originalFetch(input, init);
};

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
);
