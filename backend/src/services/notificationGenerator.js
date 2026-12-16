import Notification from '../models/Notification.js';
import Subscription from '../models/Subscription.js';

function utcDayStart(date = new Date()) {
  return new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()));
}

function dateKey(date) {
  return date.toISOString().slice(0, 10);
}

export async function generateUserNotifications(userId, now = new Date()) {
  const today = utcDayStart(now);
  const afterSevenDays = new Date(today);
  afterSevenDays.setUTCDate(afterSevenDays.getUTCDate() + 8);
  const subscriptions = await Subscription.find({ userId }).lean();
  const operations = [];

  for (const subscription of subscriptions) {
    if (subscription.status === 'active' && subscription.nextPaymentDate) {
      const renewalDate = utcDayStart(new Date(subscription.nextPaymentDate));
      const renewalKey = dateKey(renewalDate);
      if (renewalDate < today) {
        operations.push({
          updateOne: {
            filter: { userId, eventKey: `overdue:${subscription._id}:${renewalKey}` },
            update: { $setOnInsert: {
              userId,
              subscriptionId: subscription._id,
              type: 'overdue_renewal',
              eventKey: `overdue:${subscription._id}:${renewalKey}`,
              message: `${subscription.name} renewal was due on ${renewalKey}.`,
              isRead: false,
              createdAt: new Date(),
            } },
            upsert: true,
          },
        });
      } else if (renewalDate < afterSevenDays) {
        operations.push({
          updateOne: {
            filter: { userId, eventKey: `renewal:${subscription._id}:${renewalKey}` },
            update: { $setOnInsert: {
              userId,
              subscriptionId: subscription._id,
              type: 'upcoming_renewal',
              eventKey: `renewal:${subscription._id}:${renewalKey}`,
              message: `${subscription.name} renews on ${renewalKey}.`,
              isRead: false,
              createdAt: new Date(),
            } },
            upsert: true,
          },
        });
      }
    }

    if (subscription.cancellationReminder && subscription.reminderDate && utcDayStart(new Date(subscription.reminderDate)) <= today) {
      const reminderKey = dateKey(utcDayStart(new Date(subscription.reminderDate)));
      operations.push({
        updateOne: {
          filter: { userId, eventKey: `cancellation:${subscription._id}:${reminderKey}` },
          update: { $setOnInsert: {
            userId,
            subscriptionId: subscription._id,
            type: 'cancellation_reminder',
            eventKey: `cancellation:${subscription._id}:${reminderKey}`,
            message: `Review whether to cancel ${subscription.name}. Cancel directly with the provider if you decide to stop it.`,
            isRead: false,
            createdAt: new Date(),
          } },
          upsert: true,
        },
      });
    }
  }

  if (operations.length) {
    try {
      await Notification.bulkWrite(operations, { ordered: false });
    } catch (error) {
      if (error.code !== 11000 && !error.writeErrors?.every((entry) => entry.code === 11000)) throw error;
    }
  }
}