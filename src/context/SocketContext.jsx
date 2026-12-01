import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { io } from 'socket.io-client';
import { useAuth } from './AuthContext';
import { useCart } from './CartContext';
import { notificationApi } from '../services/api';

const SocketContext = createContext(null);

/**
 * SocketProvider maintains a single Socket.IO connection for real-time:
 * - Public inventory/stock updates (`stock:updated`, `product:changed`)
 * - Customer-only order tracking updates (`order:statusUpdated`)
 * - Admin-only low-stock & new-order alerts (`stock:alert`, `order:created`)
 */
export function SocketProvider({ children }) {
  const { user, authToken } = useAuth();
  const { syncProductStockInCart } = useCart();
  const socketRef = useRef(null);

  const [notifications, setNotifications] = useState([]);
  const [liveToasts, setLiveToasts] = useState([]);
  const [latestStockEvent, setLatestStockEvent] = useState(null);
  const [latestProductEvent, setLatestProductEvent] = useState(null);
  const [latestOrderEvent, setLatestOrderEvent] = useState(null);

  const pushToast = useCallback((toast) => {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    setLiveToasts((prev) => [{ id, ...toast }, ...prev].slice(0, 4));
    setTimeout(() => {
      setLiveToasts((prev) => prev.filter((item) => item.id !== id));
    }, 6000);
  }, []);

  const dismissToast = useCallback((id) => {
    setLiveToasts((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const loadNotifications = useCallback(async () => {
    if (!user) {
      setNotifications([]);
      return;
    }
    try {
      const data = await notificationApi.list();
      setNotifications(data.notifications || []);
    } catch {
      // Ignore if unauthenticated
    }
  }, [user]);

  useEffect(() => {
    loadNotifications();
  }, [loadNotifications]);

  useEffect(() => {
    const socket = io('/', {
      withCredentials: true,
      auth: { token: authToken || undefined },
      transports: ['websocket', 'polling'],
    });
    socketRef.current = socket;

    socket.on('stock:updated', (payload) => {
      setLatestStockEvent({ ...payload, _ts: Date.now() });
      syncProductStockInCart(payload);
    });

    socket.on('product:changed', (payload) => {
      setLatestProductEvent({ ...payload, _ts: Date.now() });
    });

    socket.on('stock:alert', (alert) => {
      pushToast({
        title: alert.title,
        message: alert.message,
        tone: alert.level === 'out_of_stock' ? 'danger' : 'warning',
      });
      loadNotifications();
    });

    socket.on('order:statusUpdated', (order) => {
      setLatestOrderEvent({ order, _ts: Date.now() });
      pushToast({
        title: `Order ${order.orderCode}`,
        message: `Status updated to ${order.orderStatus}`,
        tone: 'info',
      });
      loadNotifications();
    });

    socket.on('order:created', (order) => {
      setLatestOrderEvent({ order, _ts: Date.now() });
      pushToast({
        title: `New Order ${order.orderCode}`,
        message: `Total EUR ${Number(order.totalAmount).toFixed(2)} placed.`,
        tone: 'info',
      });
      loadNotifications();
    });

    return () => {
      socket.disconnect();
    };
  }, [authToken, loadNotifications, pushToast, syncProductStockInCart]);

  // Re-join authenticated private room whenever user logs in or out
  useEffect(() => {
    if (socketRef.current) {
      socketRef.current.disconnect();
      socketRef.current.connect();
    }
  }, [user?.id, user?.role]);

  const markRead = useCallback(async (id) => {
    await notificationApi.markRead(id);
    setNotifications((prev) =>
      prev.map((n) => (n._id === id ? { ...n, isRead: true } : n))
    );
  }, []);

  const markAllRead = useCallback(async () => {
    await notificationApi.markAllRead();
    setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
  }, []);

  const unreadCount = notifications.filter((n) => !n.isRead).length;

  return (
    <SocketContext.Provider
      value={{
        notifications,
        unreadCount,
        liveToasts,
        dismissToast,
        latestStockEvent,
        latestProductEvent,
        latestOrderEvent,
        loadNotifications,
        markRead,
        markAllRead,
      }}
    >
      {children}
    </SocketContext.Provider>
  );
}

export function useSocket() {
  const ctx = useContext(SocketContext);
  if (!ctx) throw new Error('useSocket must be used inside SocketProvider');
  return ctx;
}
