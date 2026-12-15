import { authContextStorage } from '../services/authContext.js';
import { resolveSessionSync } from '../services/authService.js';

export const SESSION_COOKIE_NAME = 'orbit_session';
export const CSRF_COOKIE_NAME = 'orbit_csrf';

export function parseCookies(cookieHeader) {
  const out = {};
  if (!cookieHeader) return out;
  for (const part of String(cookieHeader).split(';')) {
    const idx = part.indexOf('=');
    if (idx <= 0) continue;
    const key = part.slice(0, idx).trim();
    const val = part.slice(idx + 1).trim();
    try {
      out[key] = decodeURIComponent(val);
    } catch {
      out[key] = val;
    }
  }
  return out;
}

export function extractSessionToken(req) {
  const cookies = parseCookies(req.headers.cookie);
  if (cookies[SESSION_COOKIE_NAME]) {
    return { token: cookies[SESSION_COOKIE_NAME], viaCookie: true };
  }
  const authHeader = req.headers.authorization || '';
  if (authHeader.startsWith('Bearer ')) {
    return { token: authHeader.slice(7).trim(), viaCookie: false };
  }
  return { token: null, viaCookie: false };
}

function getCookiePolicyFlags() {
  const isProd = process.env.NODE_ENV === 'production';
  const crossOrigin =
    process.env.ORBIT_CROSS_ORIGIN_COOKIES === 'true' ||
    (isProd && Boolean((process.env.CORS_ORIGINS || '').trim()));
  const sameSite = crossOrigin ? 'None' : 'Lax';
  const secure = isProd || crossOrigin ? '; Secure' : '';
  return { sameSite, secure };
}

export function setSessionCookies(res, { token, csrfToken, expiresAt }) {
  const { sameSite, secure } = getCookiePolicyFlags();
  const maxAgeSec = Math.max(60, Math.floor((new Date(expiresAt).getTime() - Date.now()) / 1000));
  const common = `Path=/; Max-Age=${maxAgeSec}; SameSite=${sameSite}${secure}`;
  res.setHeader('Set-Cookie', [
    `${SESSION_COOKIE_NAME}=${encodeURIComponent(token)}; HttpOnly; ${common}`,
    `${CSRF_COOKIE_NAME}=${encodeURIComponent(csrfToken)}; ${common}`
  ]);
}

export function clearSessionCookies(res) {
  const { sameSite, secure } = getCookiePolicyFlags();
  const common = `Path=/; Max-Age=0; SameSite=${sameSite}${secure}`;
  res.setHeader('Set-Cookie', [
    `${SESSION_COOKIE_NAME}=; HttpOnly; ${common}`,
    `${CSRF_COOKIE_NAME}=; ${common}`
  ]);
}

export function createEndpointRateLimiter({ maxRequests = 15, windowMs = 15 * 60 * 1000, message = 'Too many authentication attempts. Please try again later.' } = {}) {
  const buckets = new Map();
  return (req, res, next) => {
    const ip = req.ip || req.socket?.remoteAddress || 'unknown';
    const now = Date.now();
    const entry = buckets.get(ip);
    if (!entry || now > entry.resetAt) {
      buckets.set(ip, { count: 1, resetAt: now + windowMs });
      return next();
    }
    entry.count += 1;
    if (entry.count > maxRequests) {
      return res.status(429).json({ error: message });
    }
    return next();
  };
}

export function attachAuthContext(req, res, next) {
  const { token, viaCookie } = extractSessionToken(req);
  const resolved = token ? resolveSessionSync(token) : null;

  if (resolved) {
    req.user = resolved.user;
    req.session = resolved.session;
    req.authViaCookie = viaCookie;
  } else if (process.env.NODE_ENV === 'test' && process.env.ORBIT_REQUIRE_AUTH !== 'true') {
    // Preserve backward compatibility for legacy single-user unit/integration suites
    req.user = { id: 'usr_101', email: 'test-owner@orbit.local', role: 'owner', isDemo: false, displayName: 'Test Owner' };
    req.session = null;
    req.authViaCookie = false;
  } else {
    req.user = null;
    req.session = null;
    req.authViaCookie = false;
  }

  return authContextStorage.run({ userId: req.user?.id || null, user: req.user }, () => next());
}

export function requireAuth(req, res, next) {
  if (!req.user) {
    return res.status(401).json({ error: 'Authentication required', code: 'AUTH_REQUIRED' });
  }
  return next();
}

export function requireCsrf(req, res, next) {
  if (!req.authViaCookie || !req.session) return next();
  if (['GET', 'HEAD', 'OPTIONS'].includes(req.method)) return next();
  const headerToken = req.headers['x-csrf-token'];
  if (!headerToken || headerToken !== req.session.csrfToken) {
    return res.status(403).json({ error: 'Invalid or missing CSRF token', code: 'CSRF_INVALID' });
  }
  return next();
}
