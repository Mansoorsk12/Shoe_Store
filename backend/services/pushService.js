import { createRequire } from 'module';
import { PushSubscription } from '../models/PushSubscription.js';
import { User } from '../models/User.js';

const require = createRequire(import.meta.url);
const webpush = require('web-push');

let vapidKeys = null;

/**
 * Initializes VAPID keys from environment variables or generates ephemeral keys
 * so Web Push subscription endpoints work seamlessly in development/preview.
 */
export function initPushService() {
  const pub = (process.env.VAPID_PUBLIC_KEY || '').trim();
  const priv = (process.env.VAPID_PRIVATE_KEY || '').trim();
  const subject = (process.env.VAPID_SUBJECT || 'mailto:support@snks.store').trim();

  if (pub && priv) {
    vapidKeys = { publicKey: pub, privateKey: priv };
  } else {
    vapidKeys = webpush.generateVAPIDKeys();
  }

  webpush.setVapidDetails(subject, vapidKeys.publicKey, vapidKeys.privateKey);
}

export function getPublicVapidKey() {
  if (!vapidKeys) initPushService();
  return vapidKeys.publicKey;
}

/**
 * Sends a Web Push notification to all registered browsers for a given userId.
 * Automatically prunes expired (404/410) browser subscriptions.
 */
export async function sendPushToUser(userId, payload) {
  try {
    if (!vapidKeys) initPushService();
    const subscriptions = await PushSubscription.find({ userId });
    if (!subscriptions.length) return;

    const jsonPayload = JSON.stringify(payload);

    await Promise.all(
      subscriptions.map(async (subDoc) => {
        try {
          await webpush.sendNotification(subDoc.subscription, jsonPayload);
        } catch (err) {
          if (err?.statusCode === 404 || err?.statusCode === 410) {
            await PushSubscription.deleteOne({ _id: subDoc._id });
          }
        }
      })
    );
  } catch (err) {
    console.error('[SNKS Push] Error sending user push:', err.message);
  }
}

/**
 * Sends a Web Push notification to all administrator accounts with push enabled.
 */
export async function sendPushToAdmins(payload) {
  try {
    const admins = await User.find({ role: 'admin' }).select('_id');
    await Promise.all(admins.map((admin) => sendPushToUser(admin._id, payload)));
  } catch (err) {
    console.error('[SNKS Push] Error sending admin push:', err.message);
  }
}
