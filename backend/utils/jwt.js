import crypto from 'crypto';
import jwt from 'jsonwebtoken';

// Generate an in-memory 256-bit fallback key if JWT_SECRET is not yet set in env
const EPHEMERAL_JWT_SECRET = crypto.randomBytes(32).toString('hex');

export const AUTH_COOKIE_NAME = 'snks_token';

function getJwtSecret() {
  const configured = (process.env.JWT_SECRET || '').trim();
  if (!configured && process.env.NODE_ENV === 'production') {
  throw new Error('JWT_SECRET is required in production.');
}

return configured || EPHEMERAL_JWT_SECRET;
}

/**
 * Signs a compact JWT carrying userId and role.
 * Role is always re-verified from MongoDB on every protected request.
 */
export function signAuthToken(user) {
  return jwt.sign(
    {
      sub: user._id.toString(),
      role: user.role,
    },
    getJwtSecret(),
    { expiresIn: '7d' }
  );
}

export function verifyAuthToken(token) {
  return jwt.verify(token, getJwtSecret());
}

/**
 * Cookie options compatible with cross-origin HTTPS iframes (AI Studio preview)
 * as well as local HTTP development.
 */
export function getAuthCookieOptions(req) {
  const isHttps =
    req?.secure ||
    req?.headers?.['x-forwarded-proto'] === 'https' ||
    (process.env.APP_URL || '').startsWith('https://');

  if (isHttps) {
    return {
      httpOnly: true,
      secure: true,
      sameSite: 'none',
      partitioned: true,
      maxAge: 7 * 24 * 60 * 60 * 1000,
      path: '/',
    };
  }

  return {
    httpOnly: true,
    secure: false,
    sameSite: 'lax',
    maxAge: 7 * 24 * 60 * 60 * 1000,
    path: '/',
  };
}
