import express from 'express';
import {
  getMyCustomerOrders,
  getMyProfile,
  updateMyProfile,
} from '../controllers/customerController.js';
import { protect } from '../middleware/authMiddleware.js';

const router = express.Router();

router.use(protect);

router.get('/me', getMyProfile);
router.put('/me', updateMyProfile);
router.get('/me/orders', getMyCustomerOrders);

export default router;
