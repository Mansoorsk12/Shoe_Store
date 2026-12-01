import { Order } from '../models/Order.js';
import { Product } from '../models/Product.js';
import { User } from '../models/User.js';
import { streamAdminReportPdf } from '../services/pdfService.js';

function buildDateRangeFilter(startDate, endDate) {
  const filter = {};
  if (startDate || endDate) {
    filter.createdAt = {};
    if (startDate) {
      const start = new Date(startDate);
      if (!Number.isNaN(start.getTime())) filter.createdAt.$gte = start;
    }
    if (endDate) {
      const end = new Date(endDate);
      if (!Number.isNaN(end.getTime())) {
        end.setHours(23, 59, 59, 999);
        filter.createdAt.$lte = end;
      }
    }
    if (Object.keys(filter.createdAt).length === 0) delete filter.createdAt;
  }
  return filter;
}

/**
 * GET /api/admin/dashboard
 * Returns summary metrics, low-stock/out-of-stock lists, recent orders, and chart data.
 */
export async function getAdminDashboard(req, res) {
  try {
    const [products, totalCustomers, orders] = await Promise.all([
      Product.find().sort({ stock: 1 }),
      User.countDocuments({ role: 'customer' }),
      Order.find().populate('userId', 'name email').sort({ createdAt: -1 }),
    ]);

    const activeOrders = orders.filter((o) => o.orderStatus !== 'Cancelled');
    const totalRevenue = activeOrders.reduce((sum, o) => sum + o.totalAmount, 0);

    const lowStockProducts = products.filter(
      (p) => p.stock > 0 && p.stock <= p.lowStockThreshold
    );
    const outOfStockProducts = products.filter((p) => p.stock === 0);

    // Group revenue by date (last 7 entries or chronological dates) for Recharts
    const revenueMap = new Map();
    activeOrders
      .slice()
      .reverse()
      .forEach((order) => {
        const dayKey = new Date(order.createdAt).toLocaleDateString('en-US', {
          month: 'short',
          day: 'numeric',
        });
        const prev = revenueMap.get(dayKey) || { date: dayKey, revenue: 0, orders: 0 };
        prev.revenue += order.totalAmount;
        prev.orders += 1;
        revenueMap.set(dayKey, prev);
      });

    // Brand stock breakdown for bar chart
    const brandMap = new Map();
    products.forEach((p) => {
      const prev = brandMap.get(p.brand) || { brand: p.brand, stock: 0, skus: 0 };
      prev.stock += p.stock;
      prev.skus += 1;
      brandMap.set(p.brand, prev);
    });

    return res.json({
      stats: {
        totalProducts: products.length,
        totalCustomers,
        totalOrders: orders.length,
        totalRevenue,
        lowStockCount: lowStockProducts.length,
        outOfStockCount: outOfStockProducts.length,
      },
      lowStockProducts,
      outOfStockProducts,
      recentOrders: orders.slice(0, 8),
      charts: {
        revenueTimeline: Array.from(revenueMap.values()),
        brandInventory: Array.from(brandMap.values()),
      },
    });
  } catch (err) {
    return res.status(500).json({ message: 'Failed to load admin dashboard.', error: err.message });
  }
}

/**
 * GET /api/admin/customers
 */
export async function getAdminCustomers(req, res) {
  try {
    const [customers, orders] = await Promise.all([
      User.find({ role: 'customer' }).select('-passwordHash').sort({ createdAt: -1 }),
      Order.find({ orderStatus: { $ne: 'Cancelled' } }),
    ]);

    const orderStats = new Map();
    orders.forEach((order) => {
      const uid = order.userId.toString();
      const prev = orderStats.get(uid) || { count: 0, spent: 0 };
      prev.count += 1;
      prev.spent += order.totalAmount;
      orderStats.set(uid, prev);
    });

    const enriched = customers.map((c) => {
      const stats = orderStats.get(c._id.toString()) || { count: 0, spent: 0 };
      return {
        id: c._id.toString(),
        name: c.name,
        email: c.email,
        phone: c.phone,
        address: c.address,
        createdAt: c.createdAt,
        orderCount: stats.count,
        totalSpent: stats.spent,
      };
    });

    return res.json({ customers: enriched });
  } catch (err) {
    return res.status(500).json({ message: 'Failed to load customers.', error: err.message });
  }
}

/**
 * GET /api/admin/inventory
 */
export async function getAdminInventory(req, res) {
  try {
    const products = await Product.find().sort({ stock: 1, name: 1 });
    return res.json({ products });
  } catch (err) {
    return res.status(500).json({ message: 'Failed to load inventory.', error: err.message });
  }
}

/**
 * GET /api/admin/reports/pdf
 * Exports a formatted PDF report of inventory, stock alerts, orders, and customers.
 */
export async function exportAdminReportPdf(req, res) {
  try {
    const startDate = typeof req.query.startDate === 'string' ? req.query.startDate : '';
    const endDate = typeof req.query.endDate === 'string' ? req.query.endDate : '';
    const dateFilter = buildDateRangeFilter(startDate, endDate);

    const [products, orders, customers] = await Promise.all([
      Product.find().sort({ stock: 1, name: 1 }),
      Order.find(dateFilter).populate('userId', 'name email').sort({ createdAt: -1 }),
      User.find({ role: 'customer' }).select('-passwordHash').sort({ createdAt: -1 }),
    ]);

    const activeOrders = orders.filter((o) => o.orderStatus !== 'Cancelled');
    const totalRevenue = activeOrders.reduce((sum, o) => sum + o.totalAmount, 0);

    streamAdminReportPdf(res, {
      startDate,
      endDate,
      products,
      orders,
      customers,
      summary: {
        totalRevenue,
        totalOrders: orders.length,
        lowStockCount: products.filter((p) => p.stock > 0 && p.stock <= p.lowStockThreshold).length,
        outOfStockCount: products.filter((p) => p.stock === 0).length,
      },
    });
  } catch (err) {
    return res.status(500).json({ message: 'Failed to export PDF report.', error: err.message });
  }
}
