import 'dotenv/config';
import http from 'http';
import path from 'path';
import express from 'express';
import cookieParser from 'cookie-parser';
import cors from 'cors';

import { connectDatabase } from './backend/config/db.js';
import { initPushService } from './backend/services/pushService.js';
import { initSocketServer } from './backend/sockets/socketHandler.js';
import { verifyCsrfOrigin } from './backend/middleware/authMiddleware.js';

import authRoutes from './backend/routes/authRoutes.js';
import productRoutes from './backend/routes/productRoutes.js';
import customerRoutes from './backend/routes/customerRoutes.js';
import orderRoutes from './backend/routes/orderRoutes.js';
import adminRoutes from './backend/routes/adminRoutes.js';
import notificationRoutes from './backend/routes/notificationRoutes.js';

const PORT = Number(process.env.PORT || 3000);
const isProduction = process.env.NODE_ENV === 'production';

async function startServer() {
  await connectDatabase();
  initPushService();

  const app = express();
  app.set('trust proxy', 1);

  const server = http.createServer(app);
  initSocketServer(server);

  // Explicit CORS policy (never wildcard '*' on credentialed endpoints)
  app.use(
    cors({
      origin: (origin, callback) => {
        if (!origin) return callback(null, true);
        if (
          origin.includes('localhost') ||
          origin.endsWith('.run.app') ||
          (process.env.APP_URL && origin === process.env.APP_URL)
        ) {
          return callback(null, true);
        }
        return callback(null, false);
      },
      credentials: true,
    })
  );

  app.use(express.json({ limit: '2mb' }));
  app.use(express.urlencoded({ extended: true }));
  app.use(cookieParser());

  // Serve uploaded sneaker product photos safely
  app.use('/uploads', express.static(path.resolve(process.cwd(), 'uploads')));

  // CSRF check on mutating API routes
  app.use('/api', verifyCsrfOrigin);

  // REST API endpoints
  app.use('/api/auth', authRoutes);
  app.use('/api/products', productRoutes);
  app.use('/api/customers', customerRoutes);
  app.use('/api/orders', orderRoutes);
  app.use('/api/admin', adminRoutes);
  app.use('/api/notifications', notificationRoutes);

  app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok' });
  });

  // Global error handler for multer/upload or unexpected API errors
  app.use('/api', (err, _req, res, _next) => {
    console.error('[SNKS API Error]', err.message);
    res.status(err.status || 400).json({ message: err.message || 'Request failed.' });
  });

  if (!isProduction) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  server.listen(PORT, '0.0.0.0', () => {
    console.log(`[SNKS] Server running on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('[SNKS] Fatal startup error:', err);
  process.exit(1);
});
