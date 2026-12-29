import { Notification } from '../models/Notification.js';
import { User } from '../models/User.js';
import { emitAdminStockAlert, emitStockUpdate } from '../sockets/socketHandler.js';
import { sendPushToAdmins } from './pushService.js';

/**
 * Checks whether a product has reached its low-stock threshold or out-of-stock (0),
 * broadcasts real-time stock updates to all storefront clients, and alerts admins
 * via MongoDB notifications, Socket.IO, and Web Push.
 */
export async function handleStockChangeNotifications(product) {
  // Always broadcast live stock count to storefront & admin listeners
  emitStockUpdate(product);

  if (product.stock > product.lowStockThreshold) {
    return;
  }

  const isOut = product.stock === 0;
  const title = isOut
    ? `Out of Stock: ${product.name}`
    : `Low Stock Alert: ${product.name}`;
  const message = isOut
    ? `${product.brand} ${product.name} has reached 0 units in inventory.`
    : `${product.brand} ${product.name} is down to ${product.stock} unit(s) (threshold: ${product.lowStockThreshold}).`;

  // Emit immediate real-time alert to connected admins
  emitAdminStockAlert({
    productId: product._id.toString(),
    name: product.name,
    brand: product.brand,
    stock: product.stock,
    lowStockThreshold: product.lowStockThreshold,
    level: isOut ? 'out_of_stock' : 'low_stock',
    title,
    message,
  });

  // Persist notification for every admin account
  const admins = await User.find({ role: 'admin' }).select('_id');
  if (admins.length > 0) {
    await Notification.insertMany(
      admins.map((admin) => ({
        userId: admin._id,
        title,
        message,
        type: 'stock',
        relatedProductId: product._id,
      }))
    );

    await sendPushToAdmins({
      title,
      body: message,
      url: '/admin',
    });
  }
}
