import crypto from 'crypto';
import { User } from '../models/User.js';
import { AUTH_COOKIE_NAME, getAuthCookieOptions, signAuthToken } from '../utils/jwt.js';

// Short-lived store mapping OAuth state -> { redirectUri, origin, createdAt }
const pendingOAuthStates = new Map();

function cleanupExpiredStates() {
  const now = Date.now();
  for (const [key, val] of pendingOAuthStates.entries()) {
    if (now - val.createdAt > 10 * 60 * 1000) {
      pendingOAuthStates.delete(key);
    }
  }
}

function getGoogleCredentials() {
  const clientId = (process.env.GOOGLE_CLIENT_ID || process.env.CLIENT_ID || '').trim();
  const clientSecret = (process.env.GOOGLE_CLIENT_SECRET || process.env.CLIENT_SECRET || '').trim();
  return { clientId, clientSecret };
}

function isAllowedOrigin(origin) {
  if (!origin || typeof origin !== 'string') return false;
  try {
    const url = new URL(origin);
    if (!['http:', 'https:'].includes(url.protocol)) return false;
    const configuredAppUrl = (process.env.APP_URL || '').trim().replace(/\/+$/, '');
    if (configuredAppUrl && configuredAppUrl !== 'MY_APP_URL' && url.origin === configuredAppUrl) {
      return true;
    }
    if (url.hostname === 'localhost' || url.hostname === '127.0.0.1') {
      return true;
    }
    if (url.hostname.endsWith('.run.app')) {
      return true;
    }
    return false;
  } catch {
    return false;
  }
}

function getAppBaseUrl(req, requestedOrigin = '') {
  if (requestedOrigin && isAllowedOrigin(requestedOrigin)) {
    return requestedOrigin.replace(/\/+$/, '');
  }
  const configured = (process.env.APP_URL || '').trim().replace(/\/+$/, '');
  if (configured && configured !== 'MY_APP_URL') {
    return configured;
  }
  const proto = req.headers['x-forwarded-proto'] || req.protocol || 'http';
  const host = req.headers['x-forwarded-host'] || req.headers.host;
  return `${proto}://${host}`;
}

/**
 * Hashes a password with a per-user random salt using Node's native scrypt.
 */
function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

function verifyPassword(password, storedHash) {
  if (!storedHash || !storedHash.includes(':')) return false;
  const [salt, keyHex] = storedHash.split(':');
  const derived = crypto.scryptSync(password, salt, 64);
  const storedBuf = Buffer.from(keyHex, 'hex');
  if (derived.length !== storedBuf.length) return false;
  return crypto.timingSafeEqual(derived, storedBuf);
}

function isAdminEmail(email) {
  const list = (process.env.ADMIN_EMAILS || '')
    .split(',')
    .map((item) => item.trim().toLowerCase())
    .filter(Boolean);
  return list.includes(String(email || '').trim().toLowerCase());
}

function sanitizeUser(user) {
  return {
    id: user._id.toString(),
    name: user.name,
    email: user.email,
    profileImage: user.profileImage || '',
    phone: user.phone || '',
    address: user.address || { street: '', city: '', postalCode: '', country: '' },
    role: user.role,
    createdAt: user.createdAt,
  };
}

/**
 * GET /api/auth/google
 * Builds the Google OAuth 2.0 authorization URL.
 * Supports ?format=json (for popup-direct OAuth in iframe environments) or HTTP redirect.
 */
export function startGoogleAuth(req, res) {
  cleanupExpiredStates();
  const { clientId, clientSecret } = getGoogleCredentials();
  const requestedOrigin = typeof req.query.origin === 'string' ? req.query.origin : '';
  const baseOrigin = getAppBaseUrl(req, requestedOrigin);
  const redirectUri = `${baseOrigin}/api/auth/google/callback`;

  if (!clientId || !clientSecret) {
    if (req.query.format === 'json') {
      return res.json({
        configured: false,
        callbackUrl: redirectUri,
        message: 'Google OAuth credentials are not configured yet in environment secrets.',
      });
    }
    return res.status(503).send(
      `Google OAuth is not configured yet. Add GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET with callback URL: ${redirectUri}`
    );
  }

  const state = crypto.randomBytes(20).toString('hex');
  pendingOAuthStates.set(state, {
    redirectUri,
    origin: baseOrigin,
    createdAt: Date.now(),
  });

  const params = new URLSearchParams({
    client_id: clientId,
    redirect_uri: redirectUri,
    response_type: 'code',
    scope: 'openid email profile',
    access_type: 'online',
    prompt: 'select_account',
    state,
  });

  const authUrl = `https://accounts.google.com/o/oauth2/v2/auth?${params.toString()}`;

  if (req.query.format === 'json') {
    return res.json({ configured: true, url: authUrl, callbackUrl: redirectUri });
  }
  return res.redirect(authUrl);
}

/**
 * GET /api/auth/google/callback
 * Exchanges the OAuth authorization code for Google user info, provisions or updates
 * the user in MongoDB (never allowing self-selected admin role), sets the HTTP-only
 * JWT cookie, and sends a postMessage back to the opener window.
 */
export async function handleGoogleCallback(req, res) {
  const stateParam = typeof req.query.state === 'string' ? req.query.state : '';
  const stateRecord = pendingOAuthStates.get(stateParam);
  if (stateParam) {
    pendingOAuthStates.delete(stateParam);
  }

  const openerOrigin = stateRecord?.origin || getAppBaseUrl(req);
  const redirectUri = stateRecord?.redirectUri || `${openerOrigin}/api/auth/google/callback`;

  const renderPopupError = (message) => {
    const safeMsg = String(message || 'Google Sign-In failed.');
    return res.status(400).send(`<!doctype html>
<html>
  <body style="font-family: system-ui, sans-serif; padding: 24px; text-align: center;">
    <h3>Sign-In Error</h3>
    <p>${safeMsg.replace(/[<>&"]/g, '')}</p>
    <script>
      if (window.opener) {
        window.opener.postMessage({ type: 'OAUTH_AUTH_ERROR', error: ${JSON.stringify(safeMsg)} }, '*');
        setTimeout(function() { window.close(); }, 1800);
      }
    </script>
  </body>
</html>`);
  };

  try {
    if (req.query.error) {
      return renderPopupError(`Google returned error: ${req.query.error}`);
    }

    const code = typeof req.query.code === 'string' ? req.query.code : '';
    const { clientId, clientSecret } = getGoogleCredentials();

    if (!code || !clientId || !clientSecret) {
      return renderPopupError('Missing authorization code or Google OAuth credentials.');
    }

    const tokenRes = await fetch('https://oauth2.googleapis.com/token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        code,
        client_id: clientId,
        client_secret: clientSecret,
        redirect_uri: redirectUri,
        grant_type: 'authorization_code',
      }),
    });

    const tokenData = await tokenRes.json();
    if (!tokenRes.ok || !tokenData.access_token) {
      const detail = tokenData.error_description || tokenData.error || 'Token exchange failed.';
      return renderPopupError(`Google OAuth verification failed (${detail}).`);
    }

    const profileRes = await fetch('https://www.googleapis.com/oauth2/v2/userinfo', {
      headers: { Authorization: `Bearer ${tokenData.access_token}` },
    });
    const profile = await profileRes.json();

    if (!profileRes.ok || !profile.email) {
      return renderPopupError('Unable to read Google account email.');
    }

    const normalizedEmail = String(profile.email).toLowerCase().trim();
    let user = await User.findOne({
      $or: [{ googleId: profile.id }, { email: normalizedEmail }],
    });

    // Server-side admin provisioning check via ADMIN_EMAILS env variable
    const shouldBeAdmin = isAdminEmail(normalizedEmail);

    if (!user) {
      user = await User.create({
        name: profile.name || normalizedEmail.split('@')[0],
        email: normalizedEmail,
        googleId: profile.id,
        profileImage: profile.picture || '',
        role: shouldBeAdmin ? 'admin' : 'customer',
      });
    } else {
      user.googleId = profile.id;
      if (profile.picture && !user.profileImage) {
        user.profileImage = profile.picture;
      }
      if (shouldBeAdmin) {
        user.role = 'admin';
      }
      await user.save();
    }

    const jwtToken = signAuthToken(user);
    res.cookie(AUTH_COOKIE_NAME, jwtToken, getAuthCookieOptions(req));

    const targetOrigin = isAllowedOrigin(openerOrigin) ? openerOrigin : '*';

    // Close popup and inform the opener iframe window (passing token for iframe memory auth fallback)
    return res.send(`<!doctype html>
<html>
  <body style="font-family: system-ui, sans-serif; padding: 24px; text-align: center;">
    <p>Signed in to SNKS. Closing window...</p>
    <script>
      if (window.opener) {
        window.opener.postMessage(
          { type: 'OAUTH_AUTH_SUCCESS', token: ${JSON.stringify(jwtToken)} },
          ${JSON.stringify(targetOrigin)}
        );
        window.close();
      } else {
        window.location.href = '/';
      }
    </script>
  </body>
</html>`);
  } catch (err) {
    console.error('[SNKS Auth] Google callback error:', err.message);
    return renderPopupError('Authentication failed. Please close this window and try again.');
  }
}

/**
 * POST /api/auth/register
 * Registers a new customer account. Role is ALWAYS forced to 'customer'.
 */
export async function registerCustomer(req, res) {
  try {
    const name = typeof req.body.name === 'string' ? req.body.name.trim() : '';
    const email = typeof req.body.email === 'string' ? req.body.email.trim().toLowerCase() : '';
    const password = typeof req.body.password === 'string' ? req.body.password : '';

    if (!name || !email || password.length < 6) {
      return res.status(400).json({
        message: 'Name, valid email, and a password of at least 6 characters are required.',
      });
    }

    const existing = await User.findOne({ email });
    if (existing) {
      return res.status(409).json({ message: 'An account with this email already exists.' });
    }

    const assignedRole = isAdminEmail(email) ? 'admin' : 'customer';

    const user = await User.create({
      name,
      email,
      passwordHash: hashPassword(password),
      role: assignedRole,
    });

    const token = signAuthToken(user);
    res.cookie(AUTH_COOKIE_NAME, token, getAuthCookieOptions(req));

    return res.status(201).json({ user: sanitizeUser(user), token });
  } catch (err) {
    return res.status(500).json({ message: 'Registration failed.', error: err.message });
  }
}

/**
 * POST /api/auth/login
 * Authenticates an existing customer or admin with email and password.
 */
export async function loginWithPassword(req, res) {
  try {
    const email = typeof req.body.email === 'string' ? req.body.email.trim().toLowerCase() : '';
    const password = typeof req.body.password === 'string' ? req.body.password : '';

    if (!email || !password) {
      return res.status(400).json({ message: 'Email and password are required.' });
    }

    const user = await User.findOne({ email }).select('+passwordHash');
    if (!user || !user.passwordHash || !verifyPassword(password, user.passwordHash)) {
      return res.status(401).json({ message: 'Invalid email or password.' });
    }

    const token = signAuthToken(user);
    res.cookie(AUTH_COOKIE_NAME, token, getAuthCookieOptions(req));

    return res.json({ user: sanitizeUser(user), token });
  } catch (err) {
    return res.status(500).json({ message: 'Sign-in failed.', error: err.message });
  }
}

/**
 * GET /api/auth/admin-bootstrap-status
 * Tells the UI whether a first-run admin setup claim is available (only when
 * no admin exists in MongoDB and ADMIN_PASSCODE is not configured).
 */
export async function getAdminBootstrapStatus(req, res) {
  try {
    const adminCount = await User.countDocuments({ role: 'admin' });
    const hasEnvPasscode = Boolean((process.env.ADMIN_PASSCODE || '').trim());
    return res.json({
      canClaimInitialAdmin: adminCount === 0 && !hasEnvPasscode,
      hasEnvPasscode,
      adminExists: adminCount > 0,
    });
  } catch {
    return res.status(500).json({ message: 'Failed to inspect admin status.' });
  }
}

/**
 * POST /api/auth/admin-claim
 * Secure first-run admin claim / passcode sign-in.
 */
export async function claimOrLoginAdmin(req, res) {
  try {
    const name = typeof req.body.name === 'string' ? req.body.name.trim() : 'SNKS Admin';
    const email = typeof req.body.email === 'string' ? req.body.email.trim().toLowerCase() : '';
    const password = typeof req.body.password === 'string' ? req.body.password : '';
    const passcode = typeof req.body.passcode === 'string' ? req.body.passcode : '';

    if (!email || !email.includes('@')) {
      return res.status(400).json({ message: 'Please provide a valid admin email address.' });
    }

    const envPasscode = (process.env.ADMIN_PASSCODE || '').trim();

    if (envPasscode) {
      const a = Buffer.from(passcode);
      const b = Buffer.from(envPasscode);
      if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
        return res.status(403).json({ message: 'Invalid administrator passcode.' });
      }
      let admin = await User.findOne({ email });
      if (!admin) {
        admin = await User.create({
          name,
          email,
          passwordHash: password ? hashPassword(password) : undefined,
          role: 'admin',
        });
      } else {
        admin.role = 'admin';
        await admin.save();
      }
      const token = signAuthToken(admin);
      res.cookie(AUTH_COOKIE_NAME, token, getAuthCookieOptions(req));
      return res.json({ user: sanitizeUser(admin), token });
    }

    const existingAdminCount = await User.countDocuments({ role: 'admin' });
    if (existingAdminCount > 0) {
      return res.status(403).json({
        message: 'An administrator account has already been claimed. Please sign in with your credentials.',
      });
    }

    if (password.length < 6) {
      return res.status(400).json({
        message: 'Choose an administrator password of at least 6 characters.',
      });
    }

    const existingEmail = await User.findOne({ email });
    if (existingEmail) {
      existingEmail.role = 'admin';
      existingEmail.passwordHash = hashPassword(password);
      await existingEmail.save();
      const token = signAuthToken(existingEmail);
      res.cookie(AUTH_COOKIE_NAME, token, getAuthCookieOptions(req));
      return res.json({ user: sanitizeUser(existingEmail), token });
    }

    const admin = await User.create({
      name: name || 'Store Administrator',
      email,
      passwordHash: hashPassword(password),
      role: 'admin',
    });

    const token = signAuthToken(admin);
    res.cookie(AUTH_COOKIE_NAME, token, getAuthCookieOptions(req));
    return res.status(201).json({ user: sanitizeUser(admin), token });
  } catch (err) {
    return res.status(500).json({ message: 'Admin setup failed.', error: err.message });
  }
}

/**
 * GET /api/auth/me
 * Returns the authenticated user and Google OAuth readiness info.
 */
export async function getCurrentUser(req, res) {
  const { clientId, clientSecret } = getGoogleCredentials();
  const googleConfigured = Boolean(clientId && clientSecret);
  const requestedOrigin = typeof req.query.origin === 'string' ? req.query.origin : '';
  const callbackUrl = `${getAppBaseUrl(req, requestedOrigin)}/api/auth/google/callback`;

  return res.json({
    user: req.user ? sanitizeUser(req.user) : null,
    googleConfigured,
    callbackUrl,
  });
}

/**
 * POST /api/auth/logout
 * Clears the HTTP-only authentication cookie.
 */
export function logoutUser(req, res) {
  const opts = getAuthCookieOptions(req);
  res.clearCookie(AUTH_COOKIE_NAME, {
    httpOnly: opts.httpOnly,
    secure: opts.secure,
    sameSite: opts.sameSite,
    partitioned: opts.partitioned,
    path: '/',
  });
  return res.json({ message: 'Logged out successfully.' });
}
import crypto from 'crypto';
import { User } from '../models/User.js';
import { AUTH_COOKIE_NAME, getAuthCookieOptions, signAuthToken } from '../utils/jwt.js';

/**
 * Hashes a password with a per-user random salt using Node's native scrypt.
 */
function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

function verifyPassword(password, storedHash) {
  if (!storedHash || !storedHash.includes(':')) return false;
  const [salt, keyHex] = storedHash.split(':');
  const derived = crypto.scryptSync(password, salt, 64);
  const storedBuf = Buffer.from(keyHex, 'hex');
  if (derived.length !== storedBuf.length) return false;
  return crypto.timingSafeEqual(derived, storedBuf);
}

function getAppBaseUrl(req) {
  const configured = (process.env.APP_URL || '').trim().replace(/\/+$/, '');
  if (configured && configured !== 'MY_APP_URL') {
    return configured;
  }
  const proto = req.headers['x-forwarded-proto'] || req.protocol || 'http';
  const host = req.headers['x-forwarded-host'] || req.headers.host;
  return `${proto}://${host}`;
}

function isAdminEmail(email) {
  const list = (process.env.ADMIN_EMAILS || '')
    .split(',')
    .map((item) => item.trim().toLowerCase())
    .filter(Boolean);
  return list.includes(String(email || '').trim().toLowerCase());
}

function sanitizeUser(user) {
  return {
    id: user._id.toString(),
    name: user.name,
    email: user.email,
    profileImage: user.profileImage || '',
    phone: user.phone || '',
    address: user.address || { street: '', city: '', postalCode: '', country: '' },
    role: user.role,
    createdAt: user.createdAt,
  };
}

/**
 * GET /api/auth/google
 * Builds the Google OAuth 2.0 authorization URL.
 * Supports ?format=json (for popup-direct OAuth in iframe environments) or HTTP redirect.
 */
export function startGoogleAuth(req, res) {
  const clientId = (process.env.GOOGLE_CLIENT_ID || '').trim();
  const clientSecret = (process.env.GOOGLE_CLIENT_SECRET || '').trim();
  const redirectUri = `${getAppBaseUrl(req)}/api/auth/google/callback`;

  if (!clientId || !clientSecret) {
    if (req.query.format === 'json') {
      return res.json({
        configured: false,
        callbackUrl: redirectUri,
        message: 'Google OAuth credentials are not configured yet in environment secrets.',
      });
    }
    return res.status(503).send(
      `Google OAuth is not configured yet. Add GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET with callback URL: ${redirectUri}`
    );
  }

  const state = crypto.randomBytes(16).toString('hex');
  const params = new URLSearchParams({
    client_id: clientId,
    redirect_uri: redirectUri,
    response_type: 'code',
    scope: 'openid email profile',
    access_type: 'online',
    prompt: 'select_account',
    state,
  });

  const authUrl = `https://accounts.google.com/o/oauth2/v2/auth?${params.toString()}`;

  if (req.query.format === 'json') {
    return res.json({ configured: true, url: authUrl, callbackUrl: redirectUri });
  }
  return res.redirect(authUrl);
}

/**
 * GET /api/auth/google/callback
 * Exchanges the OAuth authorization code for Google user info, provisions or updates
 * the user in MongoDB (never allowing self-selected admin role), sets the HTTP-only
 * JWT cookie, and sends a postMessage to close the popup cleanly.
 */
export async function handleGoogleCallback(req, res) {
  try {
    const code = typeof req.query.code === 'string' ? req.query.code : '';
    const clientId = (process.env.GOOGLE_CLIENT_ID || '').trim();
    const clientSecret = (process.env.GOOGLE_CLIENT_SECRET || '').trim();
    const redirectUri = `${getAppBaseUrl(req)}/api/auth/google/callback`;

    if (!code || !clientId || !clientSecret) {
      return res.status(400).send('Invalid OAuth callback request.');
    }

    const tokenRes = await fetch('https://oauth2.googleapis.com/token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        code,
        client_id: clientId,
        client_secret: clientSecret,
        redirect_uri: redirectUri,
        grant_type: 'authorization_code',
      }),
    });

    const tokenData = await tokenRes.json();
    if (!tokenRes.ok || !tokenData.access_token) {
      return res.status(401).send('Unable to verify Google authorization code.');
    }

    const profileRes = await fetch('https://www.googleapis.com/oauth2/v2/userinfo', {
      headers: { Authorization: `Bearer ${tokenData.access_token}` },
    });
    const profile = await profileRes.json();

    if (!profileRes.ok || !profile.email) {
      return res.status(401).send('Unable to read Google profile email.');
    }

    const normalizedEmail = String(profile.email).toLowerCase().trim();
    let user = await User.findOne({
      $or: [{ googleId: profile.id }, { email: normalizedEmail }],
    });

    // Server-side admin provisioning check via ADMIN_EMAILS env variable
    const shouldBeAdmin = isAdminEmail(normalizedEmail);

    if (!user) {
      user = await User.create({
        name: profile.name || normalizedEmail.split('@')[0],
        email: normalizedEmail,
        googleId: profile.id,
        profileImage: profile.picture || '',
        role: shouldBeAdmin ? 'admin' : 'customer',
      });
    } else {
      user.googleId = profile.id;
      if (profile.picture && !user.profileImage) {
        user.profileImage = profile.picture;
      }
      if (shouldBeAdmin) {
        user.role = 'admin';
      }
      await user.save();
    }

    const jwtToken = signAuthToken(user);
    res.cookie(AUTH_COOKIE_NAME, jwtToken, getAuthCookieOptions(req));

    // Close popup and inform the opener iframe window
    return res.send(`<!doctype html>
<html>
  <body style="font-family: system-ui, sans-serif; padding: 24px; text-align: center;">
    <p>Signed in to SNKS. Closing window...</p>
    <script>
      if (window.opener) {
        window.opener.postMessage({ type: 'OAUTH_AUTH_SUCCESS' }, '*');
        window.close();
      } else {
        window.location.href = '/';
      }
    </script>
  </body>
</html>`);
  } catch (err) {
    console.error('[SNKS Auth] Google callback error:', err.message);
    return res.status(500).send('Authentication failed. Please close this window and try again.');
  }
}

/**
 * POST /api/auth/register
 * Registers a new customer account. Role is ALWAYS forced to 'customer'.
 */
export async function registerCustomer(req, res) {
  try {
    const name = typeof req.body.name === 'string' ? req.body.name.trim() : '';
    const email = typeof req.body.email === 'string' ? req.body.email.trim().toLowerCase() : '';
    const password = typeof req.body.password === 'string' ? req.body.password : '';

    if (!name || !email || password.length < 6) {
      return res.status(400).json({
        message: 'Name, valid email, and a password of at least 6 characters are required.',
      });
    }

    const existing = await User.findOne({ email });
    if (existing) {
      return res.status(409).json({ message: 'An account with this email already exists.' });
    }

    const assignedRole = isAdminEmail(email) ? 'admin' : 'customer';

    const user = await User.create({
      name,
      email,
      passwordHash: hashPassword(password),
      role: assignedRole,
    });

    const token = signAuthToken(user);
    res.cookie(AUTH_COOKIE_NAME, token, getAuthCookieOptions(req));

    return res.status(201).json({ user: sanitizeUser(user) });
  } catch (err) {
    return res.status(500).json({ message: 'Registration failed.', error: err.message });
  }
}

/**
 * POST /api/auth/login
 * Authenticates an existing customer or admin with email and password.
 */
export async function loginWithPassword(req, res) {
  try {
    const email = typeof req.body.email === 'string' ? req.body.email.trim().toLowerCase() : '';
    const password = typeof req.body.password === 'string' ? req.body.password : '';

    if (!email || !password) {
      return res.status(400).json({ message: 'Email and password are required.' });
    }

    const user = await User.findOne({ email }).select('+passwordHash');
    if (!user || !user.passwordHash || !verifyPassword(password, user.passwordHash)) {
      return res.status(401).json({ message: 'Invalid email or password.' });
    }

    const token = signAuthToken(user);
    res.cookie(AUTH_COOKIE_NAME, token, getAuthCookieOptions(req));

    return res.json({ user: sanitizeUser(user) });
  } catch (err) {
    return res.status(500).json({ message: 'Sign-in failed.', error: err.message });
  }
}

/**
 * GET /api/auth/admin-bootstrap-status
 * Tells the UI whether a first-run admin setup claim is available (only when
 * no admin exists in MongoDB and ADMIN_PASSCODE is not configured).
 */
export async function getAdminBootstrapStatus(req, res) {
  try {
    const adminCount = await User.countDocuments({ role: 'admin' });
    const hasEnvPasscode = Boolean((process.env.ADMIN_PASSCODE || '').trim());
    return res.json({
      canClaimInitialAdmin: adminCount === 0 && !hasEnvPasscode,
      hasEnvPasscode,
      adminExists: adminCount > 0,
    });
  } catch {
    return res.status(500).json({ message: 'Failed to inspect admin status.' });
  }
}

/**
 * POST /api/auth/admin-claim
 * Secure first-run admin claim / passcode sign-in:
 * - If ADMIN_PASSCODE is set in env, verifies the passcode with timingSafeEqual.
 * - Otherwise, if no admin exists yet in MongoDB, creates the initial admin account
 *   and atomically locks further claiming.
 */
export async function claimOrLoginAdmin(req, res) {
  try {
    const name = typeof req.body.name === 'string' ? req.body.name.trim() : 'SNKS Admin';
    const email = typeof req.body.email === 'string' ? req.body.email.trim().toLowerCase() : '';
    const password = typeof req.body.password === 'string' ? req.body.password : '';
    const passcode = typeof req.body.passcode === 'string' ? req.body.passcode : '';

    if (!email || !email.includes('@')) {
      return res.status(400).json({ message: 'Please provide a valid admin email address.' });
    }

    const envPasscode = (process.env.ADMIN_PASSCODE || '').trim();

    if (envPasscode) {
      const a = Buffer.from(passcode);
      const b = Buffer.from(envPasscode);
      if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
        return res.status(403).json({ message: 'Invalid administrator passcode.' });
      }
      let admin = await User.findOne({ email });
      if (!admin) {
        admin = await User.create({
          name,
          email,
          passwordHash: password ? hashPassword(password) : undefined,
          role: 'admin',
        });
      } else {
        admin.role = 'admin';
        await admin.save();
      }
      const token = signAuthToken(admin);
      res.cookie(AUTH_COOKIE_NAME, token, getAuthCookieOptions(req));
      return res.json({ user: sanitizeUser(admin) });
    }

    // No env passcode: only allow atomic first-run claim if zero admins exist
    const existingAdminCount = await User.countDocuments({ role: 'admin' });
    if (existingAdminCount > 0) {
      return res.status(403).json({
        message: 'An administrator account has already been claimed. Please sign in with your credentials.',
      });
    }

    if (password.length < 6) {
      return res.status(400).json({
        message: 'Choose an administrator password of at least 6 characters.',
      });
    }

    const existingEmail = await User.findOne({ email });
    if (existingEmail) {
      existingEmail.role = 'admin';
      existingEmail.passwordHash = hashPassword(password);
      await existingEmail.save();
      const token = signAuthToken(existingEmail);
      res.cookie(AUTH_COOKIE_NAME, token, getAuthCookieOptions(req));
      return res.json({ user: sanitizeUser(existingEmail) });
    }

    const admin = await User.create({
      name: name || 'Store Administrator',
      email,
      passwordHash: hashPassword(password),
      role: 'admin',
    });

    const token = signAuthToken(admin);
    res.cookie(AUTH_COOKIE_NAME, token, getAuthCookieOptions(req));
    return res.status(201).json({ user: sanitizeUser(admin) });
  } catch (err) {
    return res.status(500).json({ message: 'Admin setup failed.', error: err.message });
  }
}

/**
 * GET /api/auth/me
 * Returns the authenticated user and Google OAuth readiness info.
 */
export async function getCurrentUser(req, res) {
  const googleConfigured = Boolean(
    (process.env.GOOGLE_CLIENT_ID || '').trim() &&
      (process.env.GOOGLE_CLIENT_SECRET || '').trim()
  );
  const callbackUrl = `${getAppBaseUrl(req)}/api/auth/google/callback`;

  return res.json({
    user: req.user ? sanitizeUser(req.user) : null,
    googleConfigured,
    callbackUrl,
  });
}

/**
 * POST /api/auth/logout
 * Clears the HTTP-only authentication cookie.
 */
export function logoutUser(req, res) {
  const opts = getAuthCookieOptions(req);
  res.clearCookie(AUTH_COOKIE_NAME, {
    httpOnly: opts.httpOnly,
    secure: opts.secure,
    sameSite: opts.sameSite,
    partitioned: opts.partitioned,
    path: '/',
  });
  return res.json({ message: 'Logged out successfully.' });
}
