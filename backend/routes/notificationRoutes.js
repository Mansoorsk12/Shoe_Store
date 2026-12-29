import express from 'express';
import {
  getNotifications,
  getVapidKey,
  markAllNotificationsRead,
  markNotificationRead,
  subscribePush,
  unsubscribePush,
} from '../controllers/notificationController.js';
import { protect } from '../middleware/authMiddleware.js';

const router = express.Router();

// Public VAPID key endpoint so browser can prepare push registration
router.get('/vapid-public-key', getVapidKey);

// Protected notification & push subscription routes
router.use(protect);
router.get('/', getNotifications);
router.put('/read-all', markAllNotificationsRead);
router.put('/:id/read', markNotificationRead);
router.post('/subscribe', subscribePush);
router.delete('/subscribe', unsubscribePush);

export default router;
