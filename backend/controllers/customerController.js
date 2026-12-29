import { Order } from '../models/Order.js';
import { User } from '../models/User.js';

/**
 * GET /api/customers/me
 * Returns only the authenticated user's own profile.
 */
export async function getMyProfile(req, res) {
  return res.json({
    customer: {
      id: req.user._id.toString(),
      name: req.user.name,
      email: req.user.email,
      profileImage: req.user.profileImage || '',
      phone: req.user.phone || '',
      address: req.user.address || { street: '', city: '', postalCode: '', country: '' },
      role: req.user.role,
      createdAt: req.user.createdAt,
    },
  });
}

/**
 * PUT /api/customers/me
 * Allows a customer to edit ONLY their own name, phone number, and delivery address.
 * Explicitly prevents modifying role, email, or any inventory/admin fields.
 */
export async function updateMyProfile(req, res) {
  try {
    const user = await User.findById(req.user._id);
    if (!user) {
      return res.status(404).json({ message: 'Profile not found.' });
    }

    if (typeof req.body.name === 'string' && req.body.name.trim()) {
      user.name = req.body.name.trim().slice(0, 100);
    }
    if (typeof req.body.phone === 'string') {
      user.phone = req.body.phone.trim().slice(0, 30);
    }
    if (req.body.address && typeof req.body.address === 'object') {
      user.address = {
        street: String(req.body.address.street || '').trim().slice(0, 200),
        city: String(req.body.address.city || '').trim().slice(0, 100),
        postalCode: String(req.body.address.postalCode || '').trim().slice(0, 20),
        country: String(req.body.address.country || '').trim().slice(0, 80),
      };
    }

    await user.save();

    return res.json({
      customer: {
        id: user._id.toString(),
        name: user.name,
        email: user.email,
        profileImage: user.profileImage || '',
        phone: user.phone || '',
        address: user.address,
        role: user.role,
        createdAt: user.createdAt,
      },
    });
  } catch (err) {
    return res.status(500).json({ message: 'Failed to update profile.', error: err.message });
  }
}

/**
 * GET /api/customers/me/orders
 * Returns only orders belonging to the signed-in customer.
 */
export async function getMyCustomerOrders(req, res) {
  try {
    const orders = await Order.find({ userId: req.user._id }).sort({ createdAt: -1 });
    return res.json({ orders });
  } catch (err) {
    return res.status(500).json({ message: 'Failed to load orders.', error: err.message });
  }
}
