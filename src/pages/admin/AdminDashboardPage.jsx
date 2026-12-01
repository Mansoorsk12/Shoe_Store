import { useCallback, useEffect, useState } from 'react';
import {
  AlertTriangle,
  Bell,
  Box,
  Edit3,
  FileDown,
  LayoutDashboard,
  LogOut,
  Plus,
  ShoppingBag,
  Trash2,
  Users,
} from 'lucide-react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { adminApi, productApi } from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { useSocket } from '../../context/SocketContext';
import { usePushNotifications } from '../../hooks/usePushNotifications';
import ProductImage from '../../components/ProductImage';
import ProductFormModal from '../../components/admin/ProductFormModal';

const ORDER_STATUS_OPTIONS = [
  'Order Placed',
  'Confirmed',
  'Processing',
  'Shipped',
  'Out for Delivery',
  'Delivered',
  'Cancelled',
];

/**
 * Protected Administrator Dashboard
 * Provides KPI analytics with Recharts, real-time inventory CRUD with low-stock alerts,
 * order status & tracking management, customer directory, and PDF report export.
 */
export default function AdminDashboardPage() {
  const { user, logout } = useAuth();
  const { latestStockEvent, latestOrderEvent } = useSocket();
  const { isSubscribed, busy: pushBusy, enablePush, disablePush } = usePushNotifications(user);

  const [tab, setTab] = useState('overview'); // 'overview' | 'inventory' | 'orders' | 'customers' | 'reports'
  const [dashboard, setDashboard] = useState(null);
  const [inventory, setInventory] = useState([]);
  const [orders, setOrders] = useState([]);
  const [customers, setCustomers] = useState([]);
  const [loading, setLoading] = useState(true);

  // Product modal state
  const [modalOpen, setModalOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState(null);

  // Order status inline editor state
  const [editingOrderId, setEditingOrderId] = useState('');
  const [orderStatusDraft, setOrderStatusDraft] = useState('');
  const [trackingDraft, setTrackingDraft] = useState('');
  const [orderSaving, setOrderSaving] = useState(false);

  // PDF Report date filter state
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [downloadingPdf, setDownloadingPdf] = useState(false);

  const loadAllAdminData = useCallback(async () => {
    try {
      const [dashRes, invRes, ordRes, custRes] = await Promise.all([
        adminApi.getDashboard(),
        adminApi.getInventory(),
        adminApi.getOrders(),
        adminApi.getCustomers(),
      ]);
      setDashboard(dashRes);
      setInventory(invRes.products || []);
      setOrders(ordRes.orders || []);
      setCustomers(custRes.customers || []);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAllAdminData();
  }, [loadAllAdminData]);

  // Refresh admin data automatically on real-time stock or order Socket.IO events
  useEffect(() => {
    if (latestStockEvent || latestOrderEvent) {
      loadAllAdminData();
    }
  }, [latestStockEvent, latestOrderEvent, loadAllAdminData]);

  const handleDeleteProduct = async (productId) => {
    await productApi.remove(productId);
    loadAllAdminData();
  };

  const handleQuickStockAdjust = async (product, delta) => {
    const nextStock = Math.max(0, product.stock + delta);
    const formData = new FormData();
    formData.append('stock', String(nextStock));
    await productApi.update(product._id, formData);
    loadAllAdminData();
  };

  const openOrderEditor = (order) => {
    setEditingOrderId(order._id);
    setOrderStatusDraft(order.orderStatus);
    setTrackingDraft(order.trackingNumber || '');
  };

  const handleSaveOrderStatus = async (orderId) => {
    setOrderSaving(true);
    try {
      await adminApi.updateOrderStatus(orderId, {
        orderStatus: orderStatusDraft,
        trackingNumber: trackingDraft,
      });
      setEditingOrderId('');
      await loadAllAdminData();
    } finally {
      setOrderSaving(false);
    }
  };

  const handleExportPdf = async () => {
    setDownloadingPdf(true);
    try {
      const params = {};
      if (startDate) params.startDate = startDate;
      if (endDate) params.endDate = endDate;
      const blob = await adminApi.downloadReportPdf(params);
      const url = window.URL.createObjectURL(new Blob([blob], { type: 'application/pdf' }));
      const link = document.createElement('a');
      link.href = url;
      link.download = `snks-report-${new Date().toISOString().slice(0, 10)}.pdf`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(url);
    } finally {
      setDownloadingPdf(false);
    }
  };

  const stats = dashboard?.stats || {
    totalProducts: 0,
    totalCustomers: 0,
    totalOrders: 0,
    totalRevenue: 0,
    lowStockCount: 0,
    outOfStockCount: 0,
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      <div className="flex flex-col justify-between gap-4 border-b border-zinc-200 pb-6 sm:flex-row sm:items-center">
        <div>
          <p className="text-xs font-medium text-zinc-500">SNKS Operations Console</p>
          <h1 className="mt-1 font-display text-4xl font-bold tracking-tight text-zinc-950">
            Admin Dashboard
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            disabled={pushBusy}
            onClick={isSubscribed ? disablePush : enablePush}
            className="inline-flex items-center gap-2 border border-zinc-300 px-3.5 py-2 text-xs font-semibold text-zinc-900 hover:border-zinc-950"
          >
            <Bell className="h-3.5 w-3.5" />
            <span>{isSubscribed ? 'Stock Push On' : 'Enable Stock Push'}</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setEditingProduct(null);
              setModalOpen(true);
            }}
            className="inline-flex items-center gap-2 bg-zinc-950 px-4 py-2 text-xs font-semibold text-white hover:bg-zinc-800"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>Add Sneaker</span>
          </button>

          <button
            type="button"
            onClick={logout}
            className="inline-flex items-center gap-2 border border-zinc-300 px-3.5 py-2 text-xs font-semibold text-zinc-700 hover:border-zinc-950"
          >
            <LogOut className="h-3.5 w-3.5" />
            <span>Log Out</span>
          </button>
        </div>
      </div>

      {/* Navigation Tabs */}
      <div className="mt-6 flex gap-2 overflow-x-auto no-scrollbar border-b border-zinc-200 pb-3">
        {[
          { id: 'overview', label: 'Overview', icon: LayoutDashboard },
          { id: 'inventory', label: `Inventory (${inventory.length})`, icon: Box },
          { id: 'orders', label: `Orders (${orders.length})`, icon: ShoppingBag },
          { id: 'customers', label: `Customers (${customers.length})`, icon: Users },
          { id: 'reports', label: 'PDF Reports', icon: FileDown },
        ].map((item) => {
          const Icon = item.icon;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id)}
              className={`inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold whitespace-nowrap shrink-0 ${
                tab === item.id
                  ? 'bg-zinc-950 text-white'
                  : 'border border-zinc-200 bg-white text-zinc-700 hover:border-zinc-950'
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              <span>{item.label}</span>
            </button>
          );
        })}
      </div>

      {loading ? (
        <div className="mt-8 h-64 animate-pulse bg-zinc-100" />
      ) : (
        <>
          {/* OVERVIEW TAB */}
          {tab === 'overview' && (
            <div className="mt-8 space-y-8">
              {/* KPI Strip */}
              <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-6">
                {[
                  { label: 'Total Revenue', value: `€${stats.totalRevenue.toFixed(0)}` },
                  { label: 'Total Orders', value: stats.totalOrders },
                  { label: 'Products', value: stats.totalProducts },
                  { label: 'Customers', value: stats.totalCustomers },
                  { label: 'Low Stock', value: stats.lowStockCount, warn: stats.lowStockCount > 0 },
                  {
                    label: 'Out of Stock',
                    value: stats.outOfStockCount,
                    danger: stats.outOfStockCount > 0,
                  },
                ].map((kpi) => (
                  <div key={kpi.label} className="border border-zinc-200 bg-white p-4">
                    <p className="text-xs text-zinc-500">{kpi.label}</p>
                    <p
                      className={`mt-2 font-display text-3xl font-bold tabular-nums ${
                        kpi.danger
                          ? 'text-red-600'
                          : kpi.warn
                          ? 'text-amber-600'
                          : 'text-zinc-950'
                      }`}
                    >
                      {kpi.value}
                    </p>
                  </div>
                ))}
              </div>

              {/* Charts */}
              <div className="grid gap-6 lg:grid-cols-2">
                <div className="border border-zinc-200 bg-white p-5">
                  <h2 className="font-display text-xl font-bold text-zinc-950">
                    Revenue Timeline (€)
                  </h2>
                  <div className="mt-4 h-64 w-full">
                    {dashboard?.charts?.revenueTimeline?.length > 0 ? (
                      <ResponsiveContainer width="100%" height="100%">
                        <AreaChart data={dashboard.charts.revenueTimeline}>
                          <CartesianGrid strokeDasharray="3 3" stroke="#e4e4e7" />
                          <XAxis dataKey="date" tick={{ fontSize: 11 }} />
                          <YAxis tick={{ fontSize: 11 }} />
                          <Tooltip />
                          <Area
                            type="monotone"
                            dataKey="revenue"
                            stroke="#09090b"
                            fill="#e4e4e7"
                            strokeWidth={2}
                          />
                        </AreaChart>
                      </ResponsiveContainer>
                    ) : (
                      <div className="flex h-full items-center justify-center text-xs text-zinc-500">
                        Revenue chart populates as orders are placed.
                      </div>
                    )}
                  </div>
                </div>

                <div className="border border-zinc-200 bg-white p-5">
                  <h2 className="font-display text-xl font-bold text-zinc-950">
                    Stock Units by Brand
                  </h2>
                  <div className="mt-4 h-64 w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={dashboard?.charts?.brandInventory || []}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#e4e4e7" />
                        <XAxis dataKey="brand" tick={{ fontSize: 11 }} />
                        <YAxis tick={{ fontSize: 11 }} />
                        <Tooltip />
                        <Bar dataKey="stock" fill="#09090b" />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </div>
              </div>

              {/* Low-Stock & Out-of-Stock Alerts + Recent Orders */}
              <div className="grid gap-6 lg:grid-cols-2">
                <div className="border border-zinc-200 bg-white p-5">
                  <div className="flex items-center gap-2">
                    <AlertTriangle className="h-4 w-4 text-amber-600" />
                    <h2 className="font-display text-xl font-bold text-zinc-950">
                      Stock Alerts
                    </h2>
                  </div>
                  <div className="mt-4 divide-y divide-zinc-100">
                    {[...(dashboard?.outOfStockProducts || []), ...(dashboard?.lowStockProducts || [])]
                      .length === 0 ? (
                      <p className="py-6 text-xs text-zinc-500">
                        All sneaker SKUs are above threshold levels.
                      </p>
                    ) : (
                      [
                        ...(dashboard?.outOfStockProducts || []),
                        ...(dashboard?.lowStockProducts || []),
                      ].map((p) => (
                        <div key={p._id} className="flex items-center justify-between py-3 text-xs">
                          <div>
                            <p className="font-semibold text-zinc-950">{p.name}</p>
                            <p className="text-zinc-500">
                              {p.brand} · Threshold {p.lowStockThreshold}
                            </p>
                          </div>
                          <span
                            className={`font-semibold tabular-nums ${
                              p.stock === 0 ? 'text-red-600' : 'text-amber-700'
                            }`}
                          >
                            {p.stock === 0 ? 'Out of Stock' : `${p.stock} left`}
                          </span>
                        </div>
                      ))
                    )}
                  </div>
                </div>

                <div className="border border-zinc-200 bg-white p-5">
                  <h2 className="font-display text-xl font-bold text-zinc-950">Recent Orders</h2>
                  <div className="mt-4 divide-y divide-zinc-100">
                    {(dashboard?.recentOrders || []).length === 0 ? (
                      <p className="py-6 text-xs text-zinc-500">No orders placed yet.</p>
                    ) : (
                      dashboard.recentOrders.map((o) => (
                        <div key={o._id} className="flex items-center justify-between py-3 text-xs">
                          <div>
                            <p className="font-mono font-semibold text-zinc-950">{o.orderCode}</p>
                            <p className="text-zinc-500">
                              {o.userId?.name || o.shippingAddress?.fullName} · {o.orderStatus}
                            </p>
                          </div>
                          <span className="font-semibold tabular-nums">
                            €{Number(o.totalAmount).toFixed(2)}
                          </span>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* INVENTORY TAB */}
          {tab === 'inventory' && (
            <div className="mt-8 border border-zinc-200 bg-white overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-zinc-200 bg-zinc-50 text-zinc-600">
                  <tr>
                    <th className="px-4 py-3 font-semibold">Sneaker</th>
                    <th className="px-4 py-3 font-semibold">Category</th>
                    <th className="px-4 py-3 font-semibold">Price</th>
                    <th className="px-4 py-3 font-semibold">Stock</th>
                    <th className="px-4 py-3 font-semibold">Sizes</th>
                    <th className="px-4 py-3 font-semibold text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-200">
                  {inventory.map((p) => {
                    const isOut = p.stock === 0;
                    const isLow = p.stock > 0 && p.stock <= p.lowStockThreshold;
                    return (
                      <tr key={p._id} className="hover:bg-zinc-50">
                        <td className="px-4 py-3">
                          <div className="flex items-center gap-3">
                            <div className="h-10 w-12 shrink-0 border border-zinc-200 bg-zinc-100">
                              <ProductImage src={p.images?.[0]} alt={p.name} />
                            </div>
                            <div>
                              <p className="font-semibold text-zinc-950">{p.name}</p>
                              <p className="text-zinc-500">{p.brand}</p>
                            </div>
                          </div>
                        </td>
                        <td className="px-4 py-3 text-zinc-700">{p.category}</td>
                        <td className="px-4 py-3 tabular-nums">
                          <span className="font-semibold text-zinc-950">
                            €{p.discountedPrice}
                          </span>{' '}
                          {p.discountPercent > 0 && (
                            <span className="text-zinc-400 line-through">€{p.price}</span>
                          )}
                        </td>
                        <td className="px-4 py-3">
                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => handleQuickStockAdjust(p, -1)}
                              className="h-6 w-6 border border-zinc-300 text-center hover:border-zinc-950"
                            >
                              -
                            </button>
                            <span
                              className={`min-w-[68px] text-center font-semibold tabular-nums ${
                                isOut
                                  ? 'text-red-600'
                                  : isLow
                                  ? 'text-amber-700'
                                  : 'text-zinc-950'
                              }`}
                            >
                              {p.stock} {isOut ? '(Out)' : isLow ? '(Low)' : ''}
                            </span>
                            <button
                              type="button"
                              onClick={() => handleQuickStockAdjust(p, 1)}
                              className="h-6 w-6 border border-zinc-300 text-center hover:border-zinc-950"
                            >
                              +
                            </button>
                          </div>
                        </td>
                        <td className="px-4 py-3 text-zinc-600">{p.sizes.join(', ')}</td>
                        <td className="px-4 py-3 text-right">
                          <div className="inline-flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => {
                                setEditingProduct(p);
                                setModalOpen(true);
                              }}
                              aria-label={`Edit ${p.name}`}
                              className="border border-zinc-200 p-1.5 text-zinc-700 hover:border-zinc-950"
                            >
                              <Edit3 className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeleteProduct(p._id)}
                              aria-label={`Delete ${p.name}`}
                              className="border border-zinc-200 p-1.5 text-zinc-700 hover:border-red-600 hover:text-red-600"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}

          {/* ORDERS TAB */}
          {tab === 'orders' && (
            <div className="mt-8 space-y-4">
              {orders.length === 0 ? (
                <div className="border border-zinc-200 bg-zinc-50 p-12 text-center text-sm text-zinc-500">
                  No customer orders placed yet.
                </div>
              ) : (
                orders.map((order) => {
                  const isEditing = editingOrderId === order._id;
                  return (
                    <div key={order._id} className="border border-zinc-200 bg-white p-5">
                      <div className="flex flex-wrap items-start justify-between gap-4">
                        <div>
                          <p className="font-mono text-sm font-bold text-zinc-950">
                            {order.orderCode}
                          </p>
                          <p className="mt-0.5 text-xs text-zinc-600">
                            Customer: <strong>{order.userId?.name || order.shippingAddress?.fullName}</strong>{' '}
                            ({order.userId?.email || 'N/A'}) · {order.shippingAddress?.phone}
                          </p>
                          <p className="text-xs text-zinc-500">
                            Ship to: {order.shippingAddress?.street}, {order.shippingAddress?.city}{' '}
                            {order.shippingAddress?.postalCode}, {order.shippingAddress?.country}
                          </p>
                        </div>

                        <div className="text-right">
                          <p className="text-sm font-bold text-zinc-950 tabular-nums">
                            €{Number(order.totalAmount).toFixed(2)}
                          </p>
                          <p className="text-xs text-zinc-500">
                            {order.paymentMethod} · {order.paymentStatus}
                          </p>
                        </div>
                      </div>

                      <div className="mt-3 border-t border-zinc-100 pt-3 text-xs text-zinc-700">
                        Items:{' '}
                        {order.products
                          .map((i) => `${i.name} (${i.size} × ${i.quantity})`)
                          .join(', ')}
                      </div>

                      <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-zinc-100 pt-4">
                        {isEditing ? (
                          <div className="flex w-full flex-wrap items-center gap-3">
                            <select
                              value={orderStatusDraft}
                              onChange={(e) => setOrderStatusDraft(e.target.value)}
                              className="h-9 border border-zinc-300 bg-white px-3 text-xs"
                            >
                              {ORDER_STATUS_OPTIONS.map((st) => (
                                <option key={st} value={st}>
                                  {st}
                                </option>
                              ))}
                            </select>
                            <input
                              type="text"
                              value={trackingDraft}
                              onChange={(e) => setTrackingDraft(e.target.value)}
                              placeholder="Tracking # (e.g. DHL-99201)"
                              className="h-9 flex-1 min-w-[180px] border border-zinc-300 px-3 text-xs"
                            />
                            <button
                              type="button"
                              disabled={orderSaving}
                              onClick={() => handleSaveOrderStatus(order._id)}
                              className="h-9 bg-zinc-950 px-4 text-xs font-semibold text-white"
                            >
                              {orderSaving ? 'Saving...' : 'Save & Notify Customer'}
                            </button>
                            <button
                              type="button"
                              onClick={() => setEditingOrderId('')}
                              className="h-9 border border-zinc-300 px-3 text-xs"
                            >
                              Cancel
                            </button>
                          </div>
                        ) : (
                          <>
                            <div className="text-xs">
                              Status: <strong>{order.orderStatus}</strong>
                              {order.trackingNumber && (
                                <span className="ml-3 font-mono text-zinc-500">
                                  Tracking #{order.trackingNumber}
                                </span>
                              )}
                            </div>
                            <button
                              type="button"
                              onClick={() => openOrderEditor(order)}
                              className="border border-zinc-300 px-4 py-1.5 text-xs font-semibold text-zinc-900 hover:border-zinc-950"
                            >
                              Update Status / Tracking
                            </button>
                          </>
                        )}
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          )}

          {/* CUSTOMERS TAB */}
          {tab === 'customers' && (
            <div className="mt-8 border border-zinc-200 bg-white overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-zinc-200 bg-zinc-50 text-zinc-600">
                  <tr>
                    <th className="px-4 py-3 font-semibold">Name</th>
                    <th className="px-4 py-3 font-semibold">Email</th>
                    <th className="px-4 py-3 font-semibold">Phone</th>
                    <th className="px-4 py-3 font-semibold">City</th>
                    <th className="px-4 py-3 font-semibold text-right">Orders</th>
                    <th className="px-4 py-3 font-semibold text-right">Total Spent</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-200">
                  {customers.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="px-4 py-8 text-center text-zinc-500">
                        No registered customers yet.
                      </td>
                    </tr>
                  ) : (
                    customers.map((c) => (
                      <tr key={c.id} className="hover:bg-zinc-50">
                        <td className="px-4 py-3 font-semibold text-zinc-950">{c.name}</td>
                        <td className="px-4 py-3 text-zinc-600">{c.email}</td>
                        <td className="px-4 py-3 text-zinc-600">{c.phone || '—'}</td>
                        <td className="px-4 py-3 text-zinc-600">{c.address?.city || '—'}</td>
                        <td className="px-4 py-3 text-right tabular-nums">{c.orderCount}</td>
                        <td className="px-4 py-3 text-right font-semibold tabular-nums">
                          €{Number(c.totalSpent).toFixed(2)}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          )}

          {/* PDF REPORTS TAB */}
          {tab === 'reports' && (
            <div className="mt-8 max-w-2xl border border-zinc-200 bg-white p-6 space-y-5">
              <div>
                <h2 className="font-display text-2xl font-bold text-zinc-950">
                  Export Store & Inventory PDF Report
                </h2>
                <p className="mt-1 text-xs text-zinc-600">
                  Generates a formatted PDF including revenue totals, stock availability, low-stock
                  and out-of-stock alerts, customer directory, and filtered order history.
                </p>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-medium text-zinc-700">From Date</label>
                  <input
                    type="date"
                    value={startDate}
                    onChange={(e) => setStartDate(e.target.value)}
                    className="mt-1 w-full border border-zinc-300 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-zinc-700">To Date</label>
                  <input
                    type="date"
                    value={endDate}
                    onChange={(e) => setEndDate(e.target.value)}
                    className="mt-1 w-full border border-zinc-300 px-3 py-2 text-sm"
                  />
                </div>
              </div>

              <button
                type="button"
                disabled={downloadingPdf}
                onClick={handleExportPdf}
                className="inline-flex items-center gap-2 bg-zinc-950 px-6 py-3 text-xs font-semibold text-white hover:bg-zinc-800 disabled:opacity-50"
              >
                <FileDown className="h-4 w-4" />
                <span>{downloadingPdf ? 'Generating PDF...' : 'Download PDF Report'}</span>
              </button>
            </div>
          )}
        </>
      )}

      <ProductFormModal
        open={modalOpen}
        product={editingProduct}
        onClose={() => setModalOpen(false)}
        onSaved={loadAllAdminData}
      />
    </div>
  );
}
