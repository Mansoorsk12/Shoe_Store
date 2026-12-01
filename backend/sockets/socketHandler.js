import { Server } from 'socket.io';
import { AUTH_COOKIE_NAME, verifyAuthToken } from '../utils/jwt.js';
import { User } from '../models/User.js';

let ioInstance = null;

function parseCookieHeader(header = '') {
  const result = {};
  header.split(';').forEach((part) => {
    const idx = part.indexOf('=');
    if (idx > 0) {
      const key = part.slice(0, idx).trim();
      const val = part.slice(idx + 1).trim();
      result[key] = decodeURIComponent(val);
    }
  });
  return result;
}

/**
 * Initializes Socket.IO on the HTTP server.
 * Authenticates each socket connection using the HTTP-only JWT cookie and assigns
 * private rooms:
 *   - 'user:<userId>' so customers receive updates ONLY for their own orders
 *   - 'admins' so administrators receive live low-stock and new-order alerts
 */
export function initSocketServer(httpServer) {
  ioInstance = new Server(httpServer, {
    cors: {
      origin: true,
      credentials: true,
    },
  });

  ioInstance.use(async (socket, next) => {
    try {
      const rawCookie = socket.handshake.headers?.cookie || '';
      const parsed = parseCookieHeader(rawCookie);
      const token = parsed[AUTH_COOKIE_NAME] || socket.handshake.auth?.token;

      if (token) {
        const decoded = verifyAuthToken(token);
        const user = await User.findById(decoded.sub).select('_id role name email');
        if (user) {
          socket.user = user;
        }
      }
    } catch {
      // Unauthenticated storefront visitors can still listen to public stock updates
    }
    return next();
  });

  ioInstance.on('connection', (socket) => {
    if (socket.user) {
      socket.join(`user:${socket.user._id.toString()}`);
      if (socket.user.role === 'admin') {
        socket.join('admins');
      }
    }

    // Allow client to re-sync room membership right after login/logout
    socket.on('auth:sync', async () => {
      try {
        const rawCookie = socket.handshake.headers?.cookie || '';
        const parsed = parseCookieHeader(rawCookie);
        const token = parsed[AUTH_COOKIE_NAME];
        if (!token) return;
        const decoded = verifyAuthToken(token);
        const user = await User.findById(decoded.sub).select('_id role');
        if (user) {
          socket.join(`user:${user._id.toString()}`);
          if (user.role === 'admin') socket.join('admins');
        }
      } catch {
        // ignore
      }
    });
  });

  return ioInstance;
}

export function getIO() {
  return ioInstance;
}

/**
 * Broadcasts live inventory changes to all storefront & admin viewers.
 */
export function emitStockUpdate(product) {
  if (!ioInstance) return;
  ioInstance.emit('stock:updated', {
    productId: product._id.toString(),
    stock: product.stock,
    lowStockThreshold: product.lowStockThreshold,
    price: product.price,
    discountedPrice: product.discountedPrice,
    discountPercent: product.discountPercent,
    sizes: product.sizes,
  });
}

export function emitProductChange(action, productOrId) {
  if (!ioInstance) return;
  ioInstance.emit('product:changed', { action, data: productOrId });
}

/**
 * Emits low-stock / out-of-stock alerts strictly to authenticated admins.
 */
export function emitAdminStockAlert(alertPayload) {
  if (!ioInstance) return;
  ioInstance.to('admins').emit('stock:alert', alertPayload);
}

/**
 * Emits order status updates strictly to the order owner's private room and admins.
 */
export function emitOrderStatusUpdate(userId, order) {
  if (!ioInstance) return;
  ioInstance.to(`user:${userId.toString()}`).emit('order:statusUpdated', order);
  ioInstance.to('admins').emit('order:statusUpdated', order);
}

export function emitNewOrderToAdmins(order) {
  if (!ioInstance) return;
  ioInstance.to('admins').emit('order:created', order);
}
