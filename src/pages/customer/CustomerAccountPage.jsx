import { useCallback, useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Bell, LogOut, Package, User } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useSocket } from '../../context/SocketContext';
import { customerApi } from '../../services/api';
import { usePushNotifications } from '../../hooks/usePushNotifications';
import OrderTrackerStepper from '../../components/OrderTrackerStepper';
import ProductImage from '../../components/ProductImage';

/**
 * CustomerAccountPage provides the customer-only management workspace:
 * - View & track ONLY their own orders in real time
 * - Edit ONLY their own name, phone, and delivery address
 * - Enable or disable Web Push browser notifications
 */
export default function CustomerAccountPage() {
  const { user, setUser, logout } = useAuth();
  const { notifications, markRead, markAllRead, latestOrderEvent } = useSocket();
  const { supported, permission, isSubscribed, busy: pushBusy, error: pushError, enablePush, disablePush } =
    usePushNotifications(user);

  const location = useLocation();
  const navigate = useNavigate();

  const [activeTab, setActiveTab] = useState('orders'); // 'orders' | 'profile' | 'notifications'
  const [orders, setOrders] = useState([]);
  const [ordersLoading, setOrdersLoading] = useState(true);
  const [expandedOrderId, setExpandedOrderId] = useState('');

  // Editable profile fields (strictly limited to customer-permitted fields)
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [street, setStreet] = useState('');
  const [city, setCity] = useState('');
  const [postalCode, setPostalCode] = useState('');
  const [country, setCountry] = useState('');
  const [profileSaving, setProfileSaving] = useState(false);
  const [profileMessage, setProfileMessage] = useState('');

  const loadAccountData = useCallback(async () => {
    try {
      const [profileRes, ordersRes] = await Promise.all([
        customerApi.getProfile(),
        customerApi.getMyOrders(),
      ]);

      const c = profileRes.customer;
      setName(c.name || '');
      setPhone(c.phone || '');
      setStreet(c.address?.street || '');
      setCity(c.address?.city || '');
      setPostalCode(c.address?.postalCode || '');
      setCountry(c.address?.country || '');

      const fetchedOrders = ordersRes.orders || [];
      setOrders(fetchedOrders);
      if (fetchedOrders.length > 0 && !expandedOrderId) {
        setExpandedOrderId(fetchedOrders[0]._id);
      }
    } catch {
      // Handled by auth guard
    } finally {
      setOrdersLoading(false);
    }
  }, [expandedOrderId]);

  useEffect(() => {
    loadAccountData();
  }, [loadAccountData]);

  // Apply real-time Socket.IO order status updates to the customer's tracking view
  useEffect(() => {
    if (!latestOrderEvent?.order) return;
    const updated = latestOrderEvent.order;
    setOrders((prev) => {
      const exists = prev.some((o) => o._id === updated._id);
      if (!exists) return prev;
      return prev.map((o) => (o._id === updated._id ? updated : o));
    });
  }, [latestOrderEvent]);

  const handleSaveProfile = async (e) => {
    e.preventDefault();
    setProfileSaving(true);
    setProfileMessage('');
    try {
      const res = await customerApi.updateProfile({
        name,
        phone,
        address: { street, city, postalCode, country },
      });
      setUser(res.customer);
      setProfileMessage('Profile and delivery address saved.');
    } catch (err) {
      setProfileMessage(err.response?.data?.message || 'Failed to save profile.');
    } finally {
      setProfileSaving(false);
    }
  };

  const handleLogout = async () => {
    await logout();
    navigate('/');
  };

  return (
    <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6 lg:px-8">
      {/* Header */}
      <div className="flex flex-col justify-between gap-4 border-b border-zinc-200 pb-6 sm:flex-row sm:items-center">
        <div>
          <p className="text-xs font-medium text-zinc-500">Customer Account</p>
          <h1 className="mt-1 font-display text-4xl font-bold tracking-tight text-zinc-950">
            {user?.name}
          </h1>
          <p className="text-xs text-zinc-500">{user?.email}</p>
        </div>

        <div className="flex items-center gap-3">
          {user?.role === 'admin' && (
            <Link
              to="/admin"
              className="border border-zinc-950 px-4 py-2 text-xs font-semibold text-zinc-950 hover:bg-zinc-950 hover:text-white"
            >
              Open Admin Dashboard
            </Link>
          )}
          <button
            type="button"
            onClick={handleLogout}
            className="inline-flex items-center gap-2 border border-zinc-300 px-4 py-2 text-xs font-semibold text-zinc-800 hover:border-zinc-950"
          >
            <LogOut className="h-3.5 w-3.5" />
            <span>Log Out</span>
          </button>
        </div>
      </div>

      {location.state?.newOrderCode && (
        <div className="mt-6 border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-900">
          Order <strong>{location.state.newOrderCode}</strong> confirmed! Track live fulfillment
          updates below.
        </div>
      )}

      {/* Navigation Tabs */}
      <div className="mt-6 flex gap-2 overflow-x-auto border-b border-zinc-200 pb-3">
        <button
          type="button"
          onClick={() => setActiveTab('orders')}
          className={`inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold whitespace-nowrap ${
            activeTab === 'orders'
              ? 'bg-zinc-950 text-white'
              : 'border border-zinc-200 text-zinc-700 hover:border-zinc-950'
          }`}
        >
          <Package className="h-3.5 w-3.5" />
          <span>Orders & Live Tracking ({orders.length})</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('profile')}
          className={`inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold whitespace-nowrap ${
            activeTab === 'profile'
              ? 'bg-zinc-950 text-white'
              : 'border border-zinc-200 text-zinc-700 hover:border-zinc-950'
          }`}
        >
          <User className="h-3.5 w-3.5" />
          <span>Profile & Address</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('notifications')}
          className={`inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold whitespace-nowrap ${
            activeTab === 'notifications'
              ? 'bg-zinc-950 text-white'
              : 'border border-zinc-200 text-zinc-700 hover:border-zinc-950'
          }`}
        >
          <Bell className="h-3.5 w-3.5" />
          <span>Push & Alerts</span>
        </button>
      </div>

      {/* Tab 1: Orders & Real-Time Tracking */}
      {activeTab === 'orders' && (
        <div className="mt-8 space-y-6">
          {ordersLoading ? (
            <div className="h-40 animate-pulse bg-zinc-100" />
          ) : orders.length === 0 ? (
            <div className="border border-zinc-200 bg-zinc-50 p-12 text-center">
              <p className="text-base font-semibold text-zinc-900">No orders yet</p>
              <p className="mt-1 text-sm text-zinc-500">
                When you purchase sneakers, live 6-stage tracking appears here.
              </p>
              <Link
                to="/"
                className="mt-5 inline-block bg-zinc-950 px-5 py-2.5 text-xs font-semibold text-white"
              >
                Explore Sneakers
              </Link>
            </div>
          ) : (
            orders.map((order) => {
              const isOpen = expandedOrderId === order._id;
              return (
                <div key={order._id} className="border border-zinc-200 bg-white">
                  <button
                    type="button"
                    onClick={() => setExpandedOrderId(isOpen ? '' : order._id)}
                    className="flex w-full flex-wrap items-center justify-between gap-4 px-5 py-4 text-left hover:bg-zinc-50"
                  >
                    <div>
                      <p className="font-mono text-sm font-bold text-zinc-950">
                        {order.orderCode}
                      </p>
                      <p className="mt-0.5 text-xs text-zinc-500">
                        Placed {new Date(order.createdAt).toLocaleDateString()} ·{' '}
                        {order.products.length} item(s)
                      </p>
                    </div>
                    <div className="flex items-center gap-6 text-right">
                      <div>
                        <p className="text-xs text-zinc-500">Status</p>
                        <p className="text-xs font-semibold text-zinc-950">{order.orderStatus}</p>
                      </div>
                      <div>
                        <p className="text-xs text-zinc-500">Total</p>
                        <p className="text-sm font-bold text-zinc-950 tabular-nums">
                          €{Number(order.totalAmount).toFixed(2)}
                        </p>
                      </div>
                    </div>
                  </button>

                  {isOpen && (
                    <div className="border-t border-zinc-200 bg-zinc-50/60 p-5 space-y-6">
                      <OrderTrackerStepper order={order} />

                      <div className="grid gap-6 border-t border-zinc-200 pt-5 md:grid-cols-2">
                        <div>
                          <p className="text-xs font-semibold text-zinc-900">Items</p>
                          <ul className="mt-2 space-y-2.5">
                            {order.products.map((item, idx) => (
                              <li key={idx} className="flex items-center gap-3 text-xs">
                                <div className="h-12 w-14 shrink-0 border border-zinc-200 bg-white">
                                  <ProductImage src={item.image} alt={item.name} />
                                </div>
                                <div className="flex-1">
                                  <p className="font-semibold text-zinc-950">{item.name}</p>
                                  <p className="text-zinc-500">
                                    {item.size} · Qty {item.quantity}
                                  </p>
                                </div>
                                <span className="font-semibold tabular-nums">
                                  €{(item.unitPrice * item.quantity).toFixed(2)}
                                </span>
                              </li>
                            ))}
                          </ul>
                        </div>

                        <div className="space-y-3 text-xs">
                          <div>
                            <p className="font-semibold text-zinc-900">Delivery Address</p>
                            <p className="mt-1 text-zinc-600">
                              {order.shippingAddress?.fullName} ({order.shippingAddress?.phone})
                              <br />
                              {order.shippingAddress?.street}, {order.shippingAddress?.city}{' '}
                              {order.shippingAddress?.postalCode},{' '}
                              {order.shippingAddress?.country}
                            </p>
                          </div>
                          <div>
                            <p className="font-semibold text-zinc-900">Payment</p>
                            <p className="mt-1 text-zinc-600">
                              {order.paymentMethod} — {order.paymentStatus}
                            </p>
                          </div>
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>
      )}

      {/* Tab 2: Profile & Address (strictly self-editable fields) */}
      {activeTab === 'profile' && (
        <form
          onSubmit={handleSaveProfile}
          className="mt-8 max-w-2xl border border-zinc-200 bg-white p-6 space-y-4"
        >
          <div>
            <h2 className="font-display text-2xl font-bold text-zinc-950">
              Profile & Delivery Information
            </h2>
            <p className="text-xs text-zinc-500">
              Update your name, contact phone, and default shipping address.
            </p>
          </div>

          {profileMessage && (
            <div className="border border-zinc-200 bg-zinc-50 px-3 py-2 text-xs text-zinc-800">
              {profileMessage}
            </div>
          )}

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-medium text-zinc-700">Full Name</label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="mt-1 w-full border border-zinc-300 px-3 py-2.5 text-sm focus:border-zinc-950 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-zinc-700">Phone Number</label>
              <input
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="+49 170 000000"
                className="mt-1 w-full border border-zinc-300 px-3 py-2.5 text-sm focus:border-zinc-950 focus:outline-none"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-zinc-700">Street Address</label>
              <input
                type="text"
                value={street}
                onChange={(e) => setStreet(e.target.value)}
                className="mt-1 w-full border border-zinc-300 px-3 py-2.5 text-sm focus:border-zinc-950 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-zinc-700">City</label>
              <input
                type="text"
                value={city}
                onChange={(e) => setCity(e.target.value)}
                className="mt-1 w-full border border-zinc-300 px-3 py-2.5 text-sm focus:border-zinc-950 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-zinc-700">Postal Code</label>
              <input
                type="text"
                value={postalCode}
                onChange={(e) => setPostalCode(e.target.value)}
                className="mt-1 w-full border border-zinc-300 px-3 py-2.5 text-sm focus:border-zinc-950 focus:outline-none"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-zinc-700">Country</label>
              <input
                type="text"
                value={country}
                onChange={(e) => setCountry(e.target.value)}
                className="mt-1 w-full border border-zinc-300 px-3 py-2.5 text-sm focus:border-zinc-950 focus:outline-none"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={profileSaving}
            className="bg-zinc-950 px-6 py-3 text-xs font-semibold text-white hover:bg-zinc-800 disabled:opacity-50"
          >
            {profileSaving ? 'Saving...' : 'Save Profile'}
          </button>
        </form>
      )}

      {/* Tab 3: Browser Web Push & Alert History */}
      {activeTab === 'notifications' && (
        <div className="mt-8 space-y-6">
          <div className="flex flex-col justify-between gap-4 border border-zinc-200 bg-white p-6 sm:flex-row sm:items-center">
            <div>
              <h2 className="font-display text-2xl font-bold text-zinc-950">
                Browser Push Notifications
              </h2>
              <p className="mt-1 text-xs text-zinc-600">
                Receive instant browser alerts when your order is confirmed, shipped, out for
                delivery, or delivered. Permission status: <strong>{permission}</strong>.
              </p>
              {pushError && <p className="mt-2 text-xs text-red-600">{pushError}</p>}
            </div>

            {supported ? (
              isSubscribed ? (
                <button
                  type="button"
                  disabled={pushBusy}
                  onClick={disablePush}
                  className="border border-zinc-300 px-5 py-2.5 text-xs font-semibold text-zinc-900 hover:border-zinc-950 whitespace-nowrap"
                >
                  {pushBusy ? 'Updating...' : 'Disable Push Alerts'}
                </button>
              ) : (
                <button
                  type="button"
                  disabled={pushBusy}
                  onClick={enablePush}
                  className="bg-zinc-950 px-5 py-2.5 text-xs font-semibold text-white hover:bg-zinc-800 whitespace-nowrap"
                >
                  {pushBusy ? 'Requesting...' : 'Enable Push Alerts'}
                </button>
              )
            ) : (
              <span className="text-xs text-zinc-500">Push API unsupported in this browser</span>
            )}
          </div>

          <div className="border border-zinc-200 bg-white">
            <div className="flex items-center justify-between border-b border-zinc-200 px-5 py-3">
              <span className="text-xs font-semibold text-zinc-950">Recent Notifications</span>
              {notifications.some((n) => !n.isRead) && (
                <button
                  type="button"
                  onClick={markAllRead}
                  className="text-xs font-medium text-zinc-600 hover:text-zinc-950"
                >
                  Mark all read
                </button>
              )}
            </div>
            <div className="divide-y divide-zinc-100">
              {notifications.length === 0 ? (
                <p className="p-8 text-center text-xs text-zinc-500">
                  No notifications recorded yet.
                </p>
              ) : (
                notifications.map((n) => (
                  <div
                    key={n._id}
                    className={`flex items-start justify-between gap-4 px-5 py-4 ${
                      n.isRead ? 'opacity-65' : 'bg-zinc-50/70'
                    }`}
                  >
                    <div>
                      <p className="text-xs font-semibold text-zinc-950">{n.title}</p>
                      <p className="mt-1 text-xs text-zinc-600">{n.message}</p>
                      <p className="mt-1 font-mono text-[10px] text-zinc-400">
                        {new Date(n.createdAt).toLocaleString()}
                      </p>
                    </div>
                    {!n.isRead && (
                      <button
                        type="button"
                        onClick={() => markRead(n._id)}
                        className="shrink-0 text-xs font-semibold text-zinc-700 hover:text-zinc-950"
                      >
                        Mark read
                      </button>
                    )}
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
