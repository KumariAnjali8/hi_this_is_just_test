import { Router } from 'express';
import Subscription from '../models/Subscription.js';
import authenticate from '../middleware/authenticate.js';

const CYCLE_MONTHS = { monthly: 1, quarterly: 3, yearly: 12 };

function utcStart(date) {
  return new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()));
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

function calculateNextDate(subscription, today) {
  if (subscription.nextPaymentDate) return new Date(subscription.nextPaymentDate);
  let date = new Date(subscription.startDate);
  if (Number.isNaN(date.getTime())) return null;
  date = utcStart(date);
  while (date < today) date = advanceRenewalDate(date, subscription.billingCycle);
  return date;
}

export function createDashboardRouter({ SubscriptionModel = Subscription, authenticateMiddleware = authenticate } = {}) {
  const router = Router();
  router.use(authenticateMiddleware);

  router.get('/summary', async (req, res, next) => {
    try {
      const records = await SubscriptionModel.find({ userId: req.user._id }).sort({ createdAt: -1 }).lean();
      const active = records.filter((subscription) => subscription.status === 'active');
      const monthlyByCurrency = new Map();
      active.forEach((subscription) => {
        const months = CYCLE_MONTHS[subscription.billingCycle];
        if (!months) return;
        const currency = subscription.currency || 'INR';
        monthlyByCurrency.set(currency, (monthlyByCurrency.get(currency) || 0) + Number(subscription.amount) / months);
      });
      const spendingByCurrency = [...monthlyByCurrency.entries()].map(([currency, monthlyEquivalent]) => ({
        currency, monthlyEquivalent, annualEstimate: monthlyEquivalent * 12,
      }));
      const monthlyEquivalent = monthlyByCurrency.get('INR') || 0;
      const today = utcStart(new Date());
      const afterSevenDays = new Date(today);
      afterSevenDays.setUTCDate(afterSevenDays.getUTCDate() + 8);
      const upcoming = active.map((subscription) => ({
        ...subscription,
        calculatedNextPaymentDate: calculateNextDate(subscription, today),
      })).filter((subscription) => subscription.calculatedNextPaymentDate >= today && subscription.calculatedNextPaymentDate < afterSevenDays)
        .sort((a, b) => a.calculatedNextPaymentDate - b.calculatedNextPaymentDate);
      const recentSubscriptions = records.slice(0, 5);
      return res.json({
        activeSubscriptionCount: active.length,
        monthlyEquivalent,
        annualEstimate: monthlyEquivalent * 12,
        spendingByCurrency,
        autoPayEnabledCount: active.filter((subscription) => subscription.autoPayEnabled).length,
        upcomingRenewals: upcoming,
        recentlyAdded: recentSubscriptions,
        estimateNote: 'Estimates normalize active subscription prices by billing cycle; actual billing dates and partial periods may vary.',
      });
    } catch (error) {
      return next(error);
    }
  });

  router.get('/analytics', async (req, res, next) => {
    try {
      const records = await SubscriptionModel.find({ userId: req.user._id }).lean();
      const active = records.filter((subscription) => subscription.status === 'active');
      const categoryTotals = new Map();
      const subscriptionSpending = [];
      const currencyTotals = new Map();
      for (const subscription of active) {
        const months = CYCLE_MONTHS[subscription.billingCycle];
        if (!months) continue;
        const monthlyEquivalent = Number(subscription.amount) / months;
        const currency = subscription.currency || 'INR';
        const totalsKey = `${subscription.category}::${currency}`;
        const currentCategory = categoryTotals.get(totalsKey) || { category: subscription.category, currency, monthlyEquivalent: 0, annualEstimate: 0 };
        currentCategory.monthlyEquivalent += monthlyEquivalent;
        currentCategory.annualEstimate += monthlyEquivalent * 12;
        categoryTotals.set(totalsKey, currentCategory);
        currencyTotals.set(currency, (currencyTotals.get(currency) || 0) + monthlyEquivalent);
        subscriptionSpending.push({
          id: String(subscription._id),
          name: subscription.name,
          category: subscription.category,
          currency,
          billingCycle: subscription.billingCycle,
          amount: Number(subscription.amount),
          monthlyEquivalent,
          annualEstimate: monthlyEquivalent * 12,
        });
      }
      return res.json({
        categorySpending: [...categoryTotals.values()].sort((a, b) => b.monthlyEquivalent - a.monthlyEquivalent),
        subscriptionSpending: subscriptionSpending.sort((a, b) => b.monthlyEquivalent - a.monthlyEquivalent),
        currencyTotals: [...currencyTotals.entries()].map(([currency, monthlyEquivalent]) => ({
          currency, monthlyEquivalent, annualEstimate: monthlyEquivalent * 12,
        })),
        estimateNote: 'Estimates include active subscriptions only and are normalized by billing cycle; actual billing dates and partial periods may vary.',
      });
    } catch (error) {
      return next(error);
    }
  });

  router.get('/upcoming', async (req, res, next) => {
    try {
      const today = utcStart(new Date());
      const afterSevenDays = new Date(today);
      afterSevenDays.setUTCDate(afterSevenDays.getUTCDate() + 8);
      const records = await SubscriptionModel.find({
        userId: req.user._id,
        status: { $nin: ['cancelled', 'expired'] },
      }).lean();
      const upcoming = [];
      const overdue = [];
      for (const subscription of records) {
        const nextPaymentDate = calculateNextDate(subscription, today);
        if (!nextPaymentDate) continue;
        const entry = { ...subscription, calculatedNextPaymentDate: nextPaymentDate };
        if (nextPaymentDate < today && subscription.status === 'active') overdue.push(entry);
        else if (nextPaymentDate >= today && nextPaymentDate < afterSevenDays && subscription.status === 'active') upcoming.push(entry);
      }
      upcoming.sort((a, b) => a.calculatedNextPaymentDate - b.calculatedNextPaymentDate);
      overdue.sort((a, b) => a.calculatedNextPaymentDate - b.calculatedNextPaymentDate);
      return res.json({ upcoming, overdue, windowDays: 7 });
    } catch (error) {
      return next(error);
    }
  });

  return router;
}

export default createDashboardRouter();