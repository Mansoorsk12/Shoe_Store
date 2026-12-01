import crypto from 'crypto';
import { ORDER_STATUSES, Order } from '../models/Order.js';
import { Product } from '../models/Product.js';
import { Notification } from '../models/Notification.js';
import { handleStockChangeNotifications } from '../services/stockAlertService.js';
import { sendPushToUser } from '../services/pushService.js';
import { emitNewOrderToAdmins, emitOrderStatusUpdate } from '../sockets/socketHandler.js';

function generateOrderCode() {
  return `SNKS-${crypto.randomInt(100000, 999999)}`;
}

/**
 * POST /api/orders
 * Places a customer order with atomic inventory deduction to prevent overselling.
 */
export async function createOrder(req, res) {
  const deductedItems = [];

  try {
    const items = Array.isArray(req.body.items) ? req.body.items : [];
    const shipping = req.body.shippingAddress || {};
    const paymentMethod = req.body.paymentMethod === 'Cash on Delivery' ? 'Cash on Delivery' : 'Card';

    if (items.length === 0) {
      return res.status(400).json({ message: 'Your bag is empty.' });
    }

    const requiredFields = ['fullName', 'phone', 'street', 'city', 'postalCode', 'country'];
    for (const field of requiredFields) {
      if (typeof shipping[field] !== 'string' || !shipping[field].trim()) {
        return res.status(400).json({ message: `Shipping ${field} is required.` });
      }
    }

    const orderProducts = [];
    let totalAmount = 0;

    for (const rawItem of items) {
      const productId = String(rawItem.productId || '');
      const size = String(rawItem.size || '').trim();
      const quantity = Math.floor(Number(rawItem.quantity));

      if (!productId || !size || Number.isNaN(quantity) || quantity < 1) {
        throw new Error('Invalid cart item payload.');
      }

      const productCheck = await Product.findById(productId);
      if (!productCheck) {
        throw new Error('One of the requested sneakers is no longer available.');
      }
      if (!productCheck.sizes.includes(size)) {
        throw new Error(`Size ${size} is unavailable for ${productCheck.name}.`);
      }

      // Atomic stock decrement so two simultaneous buyers cannot oversell
      const updatedProduct = await Product.findOneAndUpdate(
        { _id: productId, stock: { $gte: quantity } },
        { $inc: { stock: -quantity } },
        { new: true }
      );

      if (!updatedProduct) {
        throw new Error(
          productCheck.stock === 0
            ? `${productCheck.name} is currently out of stock.`
            : `Only ${productCheck.stock} pair(s) of ${productCheck.name} remain in stock.`
        );
      }

      deductedItems.push({ productId: updatedProduct._id, quantity });

      const unitPrice = updatedProduct.discountedPrice;
      totalAmount += unitPrice * quantity;

      orderProducts.push({
        productId: updatedProduct._id,
        name: updatedProduct.name,
        brand: updatedProduct.brand,
        image: updatedProduct.images?.[0] || '',
        size,
        quantity,
        unitPrice,
      });
    }

    const order = await Order.create({
      orderCode: generateOrderCode(),
      userId: req.user._id,
      products: orderProducts,
      shippingAddress: {
        fullName: shipping.fullName.trim(),
        phone: shipping.phone.trim(),
        street: shipping.street.trim(),
        city: shipping.city.trim(),
        postalCode: shipping.postalCode.trim(),
        country: shipping.country.trim(),
      },
      totalAmount,
      paymentMethod,
      paymentStatus: paymentMethod === 'Card' ? 'Paid' : 'Pending',
      orderStatus: 'Order Placed',
      statusHistory: [
        {
          status: 'Order Placed',
          note: `Order placed via ${paymentMethod}.`,
          updatedAt: new Date(),
        },
      ],
    });

    // Notify customer (DB + Web Push)
    const confirmMsg = `Order ${order.orderCode} for EUR ${order.totalAmount.toFixed(2)} has been placed.`;
    await Notification.create({
      userId: req.user._id,
      title: `Order Confirmed: ${order.orderCode}`,
      message: confirmMsg,
      type: 'order',
      relatedOrderId: order._id,
    });

    await sendPushToUser(req.user._id, {
      title: `Order Placed — ${order.orderCode}`,
      body: confirmMsg,
      url: '/account',
    });

    // Trigger real-time stock updates & low-stock alerts for each purchased product
    for (const item of deductedItems) {
      const freshProduct = await Product.findById(item.productId);
      if (freshProduct) {
        await handleStockChangeNotifications(freshProduct);
      }
    }

    const populatedOrder = await Order.findById(order._id).populate('userId', 'name email phone');
    emitNewOrderToAdmins(populatedOrder);

    return res.status(201).json({ order });
  } catch (err) {
    // Roll back any stock already deducted in this request if an item failed
    for (const rollback of deductedItems) {
      await Product.findByIdAndUpdate(rollback.productId, {
        $inc: { stock: rollback.quantity },
      });
    }
    return res.status(400).json({ message: err.message || 'Could not place order.' });
  }
}

/**
 * GET /api/orders/my-orders
 */
export async function getMyOrders(req, res) {
  try {
    const orders = await Order.find({ userId: req.user._id }).sort({ createdAt: -1 });
    return res.json({ orders });
  } catch (err) {
    return res.status(500).json({ message: 'Failed to fetch your orders.', error: err.message });
  }
}

/**
 * GET /api/orders/:id
 * Enforces ownership: only the order owner or an admin can read an order.
 */
export async function getOrderById(req, res) {
  try {
    const order = await Order.findById(req.params.id).populate('userId', 'name email phone');
    if (!order) {
      return res.status(404).json({ message: 'Order not found.' });
    }

    const ownerId = order.userId?._id?.toString() || order.userId?.toString();
    if (req.user.role !== 'admin' && ownerId !== req.user._id.toString()) {
      return res.status(403).json({ message: 'Access denied to this order.' });
    }

    return res.json({ order });
  } catch {
    return res.status(404).json({ message: 'Order not found.' });
  }
}

/**
 * GET /api/admin/orders (Admin only)
 */
export async function getAllOrdersAdmin(req, res) {
  try {
    const orders = await Order.find()
      .populate('userId', 'name email phone')
      .sort({ createdAt: -1 });
    return res.json({ orders });
  } catch (err) {
    return res.status(500).json({ message: 'Failed to load orders.', error: err.message });
  }
}

/**
 * PUT /api/admin/orders/:id/status (Admin only)
 * Updates order status / tracking number, notifies the customer in real time via
 * Socket.IO (private room) and Web Push, and restores stock if newly cancelled.
 */
export async function updateOrderStatusAdmin(req, res) {
  try {
    const order = await Order.findById(req.params.id);
    if (!order) {
      return res.status(404).json({ message: 'Order not found.' });
    }

    const nextStatus = typeof req.body.orderStatus === 'string' ? req.body.orderStatus.trim() : '';
    const trackingNumber =
      typeof req.body.trackingNumber === 'string'
        ? req.body.trackingNumber.trim()
        : order.trackingNumber;
    const paymentStatus =
      typeof req.body.paymentStatus === 'string' ? req.body.paymentStatus.trim() : order.paymentStatus;
    const note = typeof req.body.note === 'string' ? req.body.note.trim() : '';

    if (!ORDER_STATUSES.includes(nextStatus)) {
      return res.status(400).json({ message: 'Invalid order status.' });
    }

    const wasCancelled = order.orderStatus === 'Cancelled';
    const isNowCancelled = nextStatus === 'Cancelled';

    order.orderStatus = nextStatus;
    order.trackingNumber = trackingNumber;
    if (['Pending', 'Paid', 'Refunded'].includes(paymentStatus)) {
      order.paymentStatus = paymentStatus;
    }

    order.statusHistory.push({
      status: nextStatus,
      note:
        note ||
        (trackingNumber ? `Status updated to ${nextStatus}. Tracking: ${trackingNumber}` : `Status updated to ${nextStatus}.`),
      updatedAt: new Date(),
    });

    // If newly cancelled, restore sneaker stock and mark payment refunded if paid
    if (!wasCancelled && isNowCancelled) {
      if (order.paymentStatus === 'Paid') {
        order.paymentStatus = 'Refunded';
      }
      for (const item of order.products) {
        const updatedProduct = await Product.findByIdAndUpdate(
          item.productId,
          { $inc: { stock: item.quantity } },
          { new: true }
        );
        if (updatedProduct) {
          await handleStockChangeNotifications(updatedProduct);
        }
      }
    }

    await order.save();

    const populated = await Order.findById(order._id).populate('userId', 'name email phone');

    const title = `Order ${order.orderCode}: ${nextStatus}`;
    const message = trackingNumber
      ? `Your order status is now ${nextStatus}. Tracking #${trackingNumber}.`
      : `Your order status has been updated to ${nextStatus}.`;

    await Notification.create({
      userId: order.userId,
      title,
      message,
      type: 'order',
      relatedOrderId: order._id,
    });

    // Send real-time update ONLY to the order owner's room + admins
    emitOrderStatusUpdate(order.userId, populated);

    // Send browser Web Push notification to that customer (if subscribed)
    await sendPushToUser(order.userId, {
      title,
      body: message,
      url: '/account',
    });

    return res.json({ order: populated });
  } catch (err) {
    return res.status(500).json({ message: 'Failed to update order status.', error: err.message });
  }
}
