import express from 'express';
import {
  claimOrLoginAdmin,
  getAdminBootstrapStatus,
  getCurrentUser,
  handleGoogleCallback,
  loginWithPassword,
  logoutUser,
  registerCustomer,
  startGoogleAuth,
} from '../controllers/authController.js';
import { optionalAuth } from '../middleware/authMiddleware.js';

const router = express.Router();

// Google OAuth 2.0 routes (support trailing slash variation)
router.get('/google', startGoogleAuth);
router.get(['/google/callback', '/google/callback/'], handleGoogleCallback);

// Preview email/password & admin claim routes
router.post('/register', registerCustomer);
router.post('/login', loginWithPassword);
router.get('/admin-bootstrap-status', getAdminBootstrapStatus);
router.post('/admin-claim', claimOrLoginAdmin);

// Session inspection & logout
router.get('/me', optionalAuth, getCurrentUser);
router.post('/logout', logoutUser);

export default router;
