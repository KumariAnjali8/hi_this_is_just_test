import cors from 'cors';
import express from 'express';
import authRouter from './routes/auth.js';
import subscriptionsRouter from './routes/subscriptions.js';
import dashboardRouter from './routes/dashboard.js';
import notificationsRouter from './routes/notifications.js';

export function createApp({ authRoutes = authRouter, subscriptionRoutes = subscriptionsRouter, dashboardRoutes = dashboardRouter, notificationRoutes = notificationsRouter } = {}) {
  const app = express();
  app.disable('x-powered-by');
  app.use(cors({ origin: process.env.CLIENT_ORIGIN || 'http://localhost:5173' }));
  app.use(express.json({ limit: '10kb' }));
  app.use('/api/auth', authRoutes);
  app.use('/api/subscriptions', subscriptionRoutes);
  app.use('/api/dashboard', dashboardRoutes);
  app.use('/api/notifications', notificationRoutes);
  app.use((_req, res) => res.status(404).json({ message: 'Not found.' }));
  app.use((error, _req, res, _next) => {
    const status = error?.type === 'entity.parse.failed' ? 400 : 500;
    const message = status === 400 ? 'Invalid JSON body.' : 'An unexpected error occurred.';
    return res.status(status).json({ message });
  });
  return app;
}

export default createApp();