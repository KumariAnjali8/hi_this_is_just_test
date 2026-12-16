import { Router } from 'express';
import mongoose from 'mongoose';
import Subscription from '../models/Subscription.js';
import authenticate from '../middleware/authenticate.js';

const BILLING_CYCLES = new Set(['monthly', 'quarterly', 'yearly']);
const STATUSES = new Set(['active', 'cancellation_scheduled', 'cancelled', 'expired']);
const PAYMENT_METHODS = new Set(['UPI', 'Card', 'Other', '']);
const CYCLE_MONTHS = { monthly: 1, quarterly: 3, yearly: 12 };
const MUTABLE_FIELDS = new Set([
  'name', 'category', 'amount', 'currency', 'billingCycle', 'startDate',
  'nextPaymentDate', 'autoPayEnabled', 'paymentMethod', 'status',
  'cancellationReminder', 'reminderDate',
]);

class InputError extends Error {}

function parseDate(value, field, optional = false) {
  if ((value === null || value === undefined || value === '') && optional) return null;
  if (typeof value !== 'string' && !(value instanceof Date)) {
    throw new InputError(`${field} must be a valid date.`);
  }
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) throw new InputError(`${field} must be a valid date.`);
  return date;
}

function advanceRenewalDate(value, cycle) {
  const date = new Date(value);
  const months = CYCLE_MONTHS[cycle];
  if (!months || Number.isNaN(date.getTime())) return null;
  const day = date.getUTCDate();
  date.setUTCDate(1);
  date.setUTCMonth(date.getUTCMonth() + months);
  const lastDay = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + 1, 0)).getUTCDate();
  date.setUTCDate(Math.min(day, lastDay));
  return date;
}

function normalizeInput(body, { creating = false, current = {} } = {}) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    throw new InputError('Provide subscription details.');
  }
  const values = {};
  for (const [field, value] of Object.entries(body)) {
    if (field === 'userId') continue;
    if (!MUTABLE_FIELDS.has(field)) throw new InputError(`Unknown field: ${field}.`);
    values[field] = value;
  }

  const merged = { ...current, ...values };
  const required = ['name', 'category', 'amount', 'billingCycle', 'startDate'];
  for (const field of required) {
    if (merged[field] === undefined || merged[field] === null || merged[field] === '') {
      throw new InputError(`${field} is required.`);
    }
  }

  if (values.name !== undefined || creating) {
    const name = String(merged.name ?? '').trim();
    if (!name || name.length > 120) throw new InputError('Name must be between 1 and 120 characters.');
    values.name = name;
  }
  if (values.category !== undefined || creating) {
    const category = String(merged.category ?? '').trim();
    if (!category || category.length > 60) throw new InputError('Category must be between 1 and 60 characters.');
    values.category = category;
  }
  if (values.amount !== undefined || creating) {
    const amount = Number(merged.amount);
    if (!Number.isFinite(amount) || amount <= 0) throw new InputError('Amount must be a positive number.');
    values.amount = amount;
  }
  if (values.currency !== undefined || creating) {
    const currency = String(merged.currency || 'INR').trim().toUpperCase();
    if (!/^[A-Z]{3}$/.test(currency)) throw new InputError('Currency must be a 3-letter code.');
    values.currency = currency;
  }
  if (values.billingCycle !== undefined || creating) {
    if (!BILLING_CYCLES.has(merged.billingCycle)) throw new InputError('Billing cycle must be monthly, quarterly, or yearly.');
    values.billingCycle = merged.billingCycle;
  }
  if (values.status !== undefined || creating) {
    const status = merged.status ?? 'active';
    if (!STATUSES.has(status)) throw new InputError('Status is invalid.');
    values.status = status;
  }
  if (values.startDate !== undefined || creating) values.startDate = parseDate(merged.startDate, 'startDate');
  if (values.nextPaymentDate !== undefined || creating) {
    values.nextPaymentDate = parseDate(merged.nextPaymentDate, 'nextPaymentDate', merged.status !== 'active');
  }
  if (values.autoPayEnabled !== undefined || creating) {
    const enabled = merged.autoPayEnabled ?? false;
    if (typeof enabled !== 'boolean') throw new InputError('autoPayEnabled must be a boolean.');
    values.autoPayEnabled = enabled;
  }
  if (values.paymentMethod !== undefined || creating) {
    const method = merged.paymentMethod ?? '';
    if (typeof method !== 'string' || !PAYMENT_METHODS.has(method)) {
      throw new InputError('Payment method must be UPI, Card, or Other.');
    }
    values.paymentMethod = method;
  }
  if (values.cancellationReminder !== undefined || creating) {
    const enabled = merged.cancellationReminder ?? false;
    if (typeof enabled !== 'boolean') throw new InputError('cancellationReminder must be a boolean.');
    values.cancellationReminder = enabled;
  }
  if (values.reminderDate !== undefined || creating) {
    values.reminderDate = parseDate(merged.reminderDate, 'reminderDate', true);
  }

  const effectiveStatus = values.status ?? current.status ?? 'active';
  const effectiveNextDate = values.nextPaymentDate ?? current.nextPaymentDate;
  if (effectiveStatus === 'active' && !effectiveNextDate) {
    throw new InputError('nextPaymentDate is required for active subscriptions.');
  }
  return values;
}

function validationError(res, error) {
  return res.status(400).json({ message: error.message || 'Invalid subscription data.' });
}

export function createSubscriptionRouter({ SubscriptionModel = Subscription, authenticateMiddleware = authenticate } = {}) {
  const router = Router();
  router.use(authenticateMiddleware);

  router.patch('/:id/cancel', async (req, res, next) => {
    if (!mongoose.isValidObjectId(req.params.id)) return res.status(404).json({ message: 'Subscription not found.' });
    const status = req.body?.status;
    if (!['cancellation_scheduled', 'cancelled'].includes(status)) {
      return res.status(400).json({ message: 'Status must be cancellation_scheduled or cancelled.' });
    }
    try {
      const subscription = await SubscriptionModel.findOne({ _id: req.params.id, userId: req.user._id });
      if (!subscription) return res.status(404).json({ message: 'Subscription not found.' });
      subscription.status = status;
      if (status === 'cancelled') {
        subscription.cancellationReminder = false;
        subscription.reminderDate = undefined;
      }
      await subscription.save();
      return res.json({ subscription, message: status === 'cancelled'
        ? 'Marked as cancelled. Remember to cancel directly with the provider; SubTrack cannot cancel it for you.'
        : 'Cancellation scheduled. Remember to cancel directly with the provider.' });
    } catch (error) {
      return next(error);
    }
  });

  router.patch('/:id/paid', async (req, res, next) => {
    if (!mongoose.isValidObjectId(req.params.id)) return res.status(404).json({ message: 'Subscription not found.' });
    try {
      const subscription = await SubscriptionModel.findOne({ _id: req.params.id, userId: req.user._id });
      if (!subscription) return res.status(404).json({ message: 'Subscription not found.' });
      if (!['active', 'cancellation_scheduled'].includes(subscription.status)) {
        return res.status(400).json({ message: 'Only active subscriptions can be marked as paid.' });
      }
      const nextPaymentDate = advanceRenewalDate(subscription.nextPaymentDate || subscription.startDate, subscription.billingCycle);
      if (!nextPaymentDate) return res.status(400).json({ message: 'Unable to calculate the next payment date.' });
      subscription.lastPaidAt = new Date();
      subscription.lastPaidAmount = subscription.amount;
      subscription.nextPaymentDate = nextPaymentDate;
      await subscription.save();
      return res.json({
        subscription,
        message: 'Payment recorded in SubTrack. No payment was processed or charged.',
      });
    } catch (error) {
      return next(error);
    }
  });

  router.patch('/:id/reminder', async (req, res, next) => {
    if (!mongoose.isValidObjectId(req.params.id)) return res.status(404).json({ message: 'Subscription not found.' });
    try {
      const { enabled, reminderDate, allowAfterPaymentDate = false } = req.body || {};
      if (typeof enabled !== 'boolean') return res.status(400).json({ message: 'enabled must be a boolean.' });
      if (typeof allowAfterPaymentDate !== 'boolean') return res.status(400).json({ message: 'allowAfterPaymentDate must be a boolean.' });
      let parsedReminderDate;
      if (enabled) {
        parsedReminderDate = parseDate(reminderDate, 'reminderDate');
        const paymentDate = await SubscriptionModel.findOne({ _id: req.params.id, userId: req.user._id });
        if (!paymentDate) return res.status(404).json({ message: 'Subscription not found.' });
        if (!allowAfterPaymentDate && paymentDate.nextPaymentDate && parsedReminderDate > paymentDate.nextPaymentDate) {
          return res.status(400).json({ message: 'Reminder date cannot be later than the next payment date.' });
        }
        paymentDate.cancellationReminder = true;
        paymentDate.reminderDate = parsedReminderDate;
        await paymentDate.save();
        return res.json({ subscription: paymentDate });
      }
      const subscription = await SubscriptionModel.findOne({ _id: req.params.id, userId: req.user._id });
      if (!subscription) return res.status(404).json({ message: 'Subscription not found.' });
      subscription.cancellationReminder = false;
      subscription.reminderDate = undefined;
      await subscription.save();
      return res.json({ subscription });
    } catch (error) {
      if (error instanceof InputError || error instanceof mongoose.Error.ValidationError) return validationError(res, error);
      return next(error);
    }
  });

  router.post('/', async (req, res, next) => {
    try {
      const values = normalizeInput(req.body, { creating: true });
      const subscription = await SubscriptionModel.create({ ...values, userId: req.user._id });
      return res.status(201).json({ subscription });
    } catch (error) {
      if (error instanceof InputError || error instanceof mongoose.Error.ValidationError) return validationError(res, error);
      return next(error);
    }
  });

  router.get('/', async (req, res, next) => {
    try {
      const filter = { userId: req.user._id };
      const { search, category, billingCycle, status } = req.query;
      if (typeof search === 'string' && search.trim()) {
        const escaped = search.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        filter.name = { $regex: escaped, $options: 'i' };
      }
      if (typeof category === 'string' && category.trim()) filter.category = category.trim();
      if (billingCycle && (typeof billingCycle !== 'string' || !BILLING_CYCLES.has(billingCycle))) {
        return res.status(400).json({ message: 'Billing cycle filter is invalid.' });
      }
      if (status && (typeof status !== 'string' || !STATUSES.has(status))) {
        return res.status(400).json({ message: 'Status filter is invalid.' });
      }
      if (typeof billingCycle === 'string' && billingCycle) filter.billingCycle = billingCycle;
      if (typeof status === 'string' && status) filter.status = status;
      const subscriptions = await SubscriptionModel.find(filter).sort({ nextPaymentDate: 1, createdAt: -1 });
      return res.json({ subscriptions });
    } catch (error) {
      return next(error);
    }
  });

  router.get('/:id', async (req, res, next) => {
    if (!mongoose.isValidObjectId(req.params.id)) return res.status(404).json({ message: 'Subscription not found.' });
    try {
      const subscription = await SubscriptionModel.findOne({ _id: req.params.id, userId: req.user._id });
      if (!subscription) return res.status(404).json({ message: 'Subscription not found.' });
      return res.json({ subscription });
    } catch (error) {
      return next(error);
    }
  });

  router.put('/:id', async (req, res, next) => {
    if (!mongoose.isValidObjectId(req.params.id)) return res.status(404).json({ message: 'Subscription not found.' });
    try {
      const subscription = await SubscriptionModel.findOne({ _id: req.params.id, userId: req.user._id });
      if (!subscription) return res.status(404).json({ message: 'Subscription not found.' });
      const values = normalizeInput(req.body, { current: subscription.toObject ? subscription.toObject() : subscription });
      Object.assign(subscription, values);
      await subscription.save();
      return res.json({ subscription });
    } catch (error) {
      if (error instanceof InputError || error instanceof mongoose.Error.ValidationError) return validationError(res, error);
      return next(error);
    }
  });

  router.delete('/:id', async (req, res, next) => {
    if (!mongoose.isValidObjectId(req.params.id)) return res.status(404).json({ message: 'Subscription not found.' });
    try {
      const subscription = await SubscriptionModel.findOneAndDelete({ _id: req.params.id, userId: req.user._id });
      if (!subscription) return res.status(404).json({ message: 'Subscription not found.' });
      return res.json({ message: 'Subscription deleted.' });
    } catch (error) {
      return next(error);
    }
  });

  return router;
}

export default createSubscriptionRouter();