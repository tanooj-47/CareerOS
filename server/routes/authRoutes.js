import express from 'express';
import {
  registerUser,
  loginUser,
  logoutSession,
  createDemoSession,
  setupOwnerAccount,
  isOwnerInitialized
} from '../services/authService.js';
import {
  createEndpointRateLimiter,
  extractSessionToken,
  setSessionCookies,
  clearSessionCookies
} from '../middleware/authMiddleware.js';

const router = express.Router();

const registerLimiter = createEndpointRateLimiter({
  maxRequests: 10,
  windowMs: 15 * 60 * 1000,
  message: 'Too many registration attempts. Please try again in 15 minutes.'
});

const loginLimiter = createEndpointRateLimiter({
  maxRequests: 20,
  windowMs: 15 * 60 * 1000,
  message: 'Too many login attempts. Please try again in 15 minutes.'
});

router.get('/me', (req, res) => {
  if (!req.user) {
    return res.json({
      authenticated: false,
      ownerInitialized: isOwnerInitialized()
    });
  }
  return res.json({
    authenticated: true,
    user: req.user,
    csrfToken: req.session?.csrfToken || null,
    ownerInitialized: isOwnerInitialized()
  });
});

router.post('/register', registerLimiter, async (req, res) => {
  try {
    const { email, password, displayName } = req.body || {};
    const result = await registerUser({ email, password, displayName });
    setSessionCookies(res, result);
    res.status(201).json({
      user: result.user,
      csrfToken: result.csrfToken,
      expiresAt: result.expiresAt
    });
  } catch (err) {
    res.status(err.statusCode || 400).json({ error: err.message });
  }
});

router.post('/login', loginLimiter, async (req, res) => {
  try {
    const { email, password } = req.body || {};
    const result = await loginUser({ email, password });
    setSessionCookies(res, result);
    res.json({
      user: result.user,
      csrfToken: result.csrfToken,
      expiresAt: result.expiresAt
    });
  } catch (err) {
    res.status(err.statusCode || 401).json({ error: err.message });
  }
});

router.post('/demo', loginLimiter, async (req, res) => {
  try {
    const result = await createDemoSession();
    setSessionCookies(res, result);
    res.json({
      user: result.user,
      csrfToken: result.csrfToken,
      expiresAt: result.expiresAt
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.post('/setup-owner', loginLimiter, async (req, res) => {
  try {
    if (process.env.NODE_ENV === 'production') {
      const configuredSecret = (process.env.ORBIT_OWNER_SETUP_SECRET || '').trim();
      const providedSecret = String(req.body?.setupSecret || req.headers['x-owner-setup-secret'] || '').trim();
      if (!configuredSecret || providedSecret !== configuredSecret) {
        return res.status(403).json({ error: 'Owner setup requires a valid ORBIT_OWNER_SETUP_SECRET in production.' });
      }
    }
    const { email, password, displayName } = req.body || {};
    const result = await setupOwnerAccount({ email, password, displayName });
    setSessionCookies(res, result);
    res.status(201).json({
      user: result.user,
      csrfToken: result.csrfToken,
      expiresAt: result.expiresAt
    });
  } catch (err) {
    res.status(err.statusCode || 400).json({ error: err.message });
  }
});

router.post('/logout', async (req, res) => {
  const { token } = extractSessionToken(req);
  await logoutSession(token);
  clearSessionCookies(res);
  res.json({ loggedOut: true });
});

export default router;
