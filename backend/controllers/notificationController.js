import { Notification } from '../models/Notification.js';
import { PushSubscription } from '../models/PushSubscription.js';
import { getPublicVapidKey } from '../services/pushService.js';

/**
 * GET /api/notifications
 * Returns notifications strictly for the signed-in user.
 */
export async function getNotifications(req, res) {
  try {
    const notifications = await Notification.find({ userId: req.user._id })
      .sort({ createdAt: -1 })
      .limit(30);
    return res.json({ notifications });
  } catch (err) {
    return res.status(500).json({ message: 'Failed to load notifications.', error: err.message });
  }
}

/**
 * PUT /api/notifications/:id/read
 * Marks a single notification as read (ownership checked).
 */
export async function markNotificationRead(req, res) {
  try {
    const notification = await Notification.findOneAndUpdate(
      { _id: req.params.id, userId: req.user._id },
      { isRead: true },
      { new: true }
    );
    if (!notification) {
      return res.status(404).json({ message: 'Notification not found.' });
    }
    return res.json({ notification });
  } catch (err) {
    return res.status(500).json({ message: 'Failed to update notification.', error: err.message });
  }
}

/**
 * PUT /api/notifications/read-all
 */
export async function markAllNotificationsRead(req, res) {
  try {
    await Notification.updateMany({ userId: req.user._id, isRead: false }, { isRead: true });
    return res.json({ message: 'All notifications marked as read.' });
  } catch (err) {
    return res.status(500).json({ message: 'Failed to mark notifications.', error: err.message });
  }
}

/**
 * GET /api/notifications/vapid-public-key
 */
export function getVapidKey(req, res) {
  return res.json({ publicKey: getPublicVapidKey() });
}

/**
 * POST /api/notifications/subscribe
 * Saves a Web Push browser subscription for the current user.
 */
export async function subscribePush(req, res) {
  try {
    const sub = req.body.subscription;
    if (!sub || !sub.endpoint || !sub.keys?.p256dh || !sub.keys?.auth) {
      return res.status(400).json({ message: 'Invalid Web Push subscription payload.' });
    }

    await PushSubscription.findOneAndUpdate(
      { 'subscription.endpoint': sub.endpoint },
      { userId: req.user._id, subscription: sub },
      { upsert: true, new: true }
    );

    return res.status(201).json({ subscribed: true });
  } catch (err) {
    return res.status(500).json({ message: 'Failed to save push subscription.', error: err.message });
  }
}

/**
 * DELETE /api/notifications/subscribe
 */
export async function unsubscribePush(req, res) {
  try {
    const endpoint = typeof req.body?.endpoint === 'string' ? req.body.endpoint : '';
    if (endpoint) {
      await PushSubscription.deleteOne({
        userId: req.user._id,
        'subscription.endpoint': endpoint,
      });
    } else {
      await PushSubscription.deleteMany({ userId: req.user._id });
    }
    return res.json({ subscribed: false });
  } catch (err) {
    return res.status(500).json({ message: 'Failed to remove push subscription.', error: err.message });
  }
}
