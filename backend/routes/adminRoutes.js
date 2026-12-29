import express from 'express';
import {
  exportAdminReportPdf,
  getAdminCustomers,
  getAdminDashboard,
  getAdminInventory,
} from '../controllers/adminController.js';
import {
  getAllOrdersAdmin,
  updateOrderStatusAdmin,
} from '../controllers/orderController.js';
import { authorizeRoles, protect } from '../middleware/authMiddleware.js';

const router = express.Router();

// Every /api/admin/* route strictly enforces authentication + 'admin' role
router.use(protect, authorizeRoles('admin'));

router.get('/dashboard', getAdminDashboard);
router.get('/customers', getAdminCustomers);
router.get('/inventory', getAdminInventory);
router.get('/orders', getAllOrdersAdmin);
router.put('/orders/:id/status', updateOrderStatusAdmin);
router.get('/reports/pdf', exportAdminReportPdf);

export default router;
