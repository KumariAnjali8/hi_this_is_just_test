import { Router } from 'express';
import mongoose from 'mongoose';
import Notification from '../models/Notification.js';
import authenticate from '../middleware/authenticate.js';
import { generateUserNotifications } from '../services/notificationGenerator.js';

export function createNotificationRouter({ NotificationModel = Notification, authenticateMiddleware = authenticate, generate = generateUserNotifications } = {}) {
  const router = Router();
  router.use(authenticateMiddleware);

  router.get('/', async (req, res, next) => {
    try {
      await generate(req.user._id);
      const [notifications, unreadCount] = await Promise.all([
        NotificationModel.find({ userId: req.user._id })
          .sort({ createdAt: -1 })
          .limit(100)
          .populate('subscriptionId', 'name status nextPaymentDate'),
        NotificationModel.countDocuments({ userId: req.user._id, isRead: false }),
      ]);
      return res.json({ notifications, unreadCount });
    } catch (error) {
      return next(error);
    }
  });

  router.patch('/:id/read', async (req, res, next) => {
    if (!mongoose.isValidObjectId(req.params.id)) return res.status(404).json({ message: 'Notification not found.' });
    try {
      const notification = await NotificationModel.findOneAndUpdate(
        { _id: req.params.id, userId: req.user._id },
        { $set: { isRead: true } },
        { new: true },
      );
      if (!notification) return res.status(404).json({ message: 'Notification not found.' });
      return res.json({ notification });
    } catch (error) {
      return next(error);
    }
  });

  return router;
}

export default createNotificationRouter();