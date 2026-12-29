import { User } from '../models/User.js';
import { AUTH_COOKIE_NAME, verifyAuthToken } from '../utils/jwt.js';

/**
 * Extracts and verifies the JWT from the HTTP-only cookie (or Bearer header).
 * Loads the fresh user record from MongoDB so revoked/changed roles take effect immediately.
 */
export async function protect(req, res, next) {
  try {
    let token = req.cookies?.[AUTH_COOKIE_NAME];

    if (!token && req.headers.authorization?.startsWith('Bearer ')) {
      token = req.headers.authorization.split(' ')[1];
    }

    if (!token) {
      return res.status(401).json({ message: 'Authentication required. Please sign in.' });
    }

    const decoded = verifyAuthToken(token);
    const user = await User.findById(decoded.sub).select('-passwordHash');

    if (!user) {
      return res.status(401).json({ message: 'Account no longer exists.' });
    }

    req.user = user;
    return next();
  } catch {
    return res.status(401).json({ message: 'Session expired or invalid. Please sign in again.' });
  }
}

/**
 * Optional auth middleware for public routes that enrich output if logged in.
 */
export async function optionalAuth(req, res, next) {
  try {
    let token = req.cookies?.[AUTH_COOKIE_NAME];
    if (!token && req.headers.authorization?.startsWith('Bearer ')) {
      token = req.headers.authorization.split(' ')[1];
    }
    if (token) {
      const decoded = verifyAuthToken(token);
      const user = await User.findById(decoded.sub).select('-passwordHash');
      if (user) req.user = user;
    }
  } catch {
    // Ignore invalid optional tokens
  }
  return next();
}

/**
 * Role-Based Access Control (RBAC) guard.
 * Enforces permissions strictly on the server so hiding UI buttons is never relied upon.
 */
export function authorizeRoles(...allowedRoles) {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({ message: 'Authentication required.' });
    }
    if (!allowedRoles.includes(req.user.role)) {
      return res.status(403).json({
        message: 'Access denied. Administrator permissions are required for this action.',
      });
    }
    return next();
  };
}

/**
 * CSRF defense for cookie-authenticated state-changing endpoints.
 * Ensures the request originates from the app's own host or carries our custom XHR header.
 */
export function verifyCsrfOrigin(req, res, next) {
  const method = req.method.toUpperCase();
  if (['GET', 'HEAD', 'OPTIONS'].includes(method)) {
    return next();
  }

  const origin = req.headers.origin;
  const host = req.headers['x-forwarded-host'] || req.headers.host;
  const hasCustomHeader = req.headers['x-requested-with'] === 'XMLHttpRequest';

  if (origin && host) {
    try {
      const originHost = new URL(origin).host;
      if (originHost === host) {
        return next();
      }
    } catch {
      return res.status(403).json({ message: 'Invalid request origin.' });
    }
  }

  if (hasCustomHeader) {
    return next();
  }

  return res.status(403).json({ message: 'Cross-site request validation failed.' });
}
