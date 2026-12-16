import mongoose from 'mongoose';

const subscriptionSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    name: { type: String, required: true, trim: true, maxlength: 120 },
    category: { type: String, required: true, trim: true, maxlength: 60 },
    amount: { type: Number, required: true, min: 0.01 },
    currency: { type: String, required: true, default: 'INR', uppercase: true, trim: true, minlength: 3, maxlength: 3 },
    billingCycle: { type: String, required: true, enum: ['monthly', 'quarterly', 'yearly'] },
    startDate: { type: Date, required: true },
    nextPaymentDate: {
      type: Date,
      required() {
        return this.status === 'active';
      },
    },
    lastPaidAt: { type: Date },
    lastPaidAmount: { type: Number, min: 0 },
    cancellationReminder: { type: Boolean, default: false },
    reminderDate: { type: Date },
    autoPayEnabled: { type: Boolean, default: false },
    paymentMethod: { type: String, trim: true, enum: ['UPI', 'Card', 'Other', ''] },
    status: {
      type: String,
      required: true,
      enum: ['active', 'cancellation_scheduled', 'cancelled', 'expired'],
      default: 'active',
    },
  },
  { timestamps: true },
);

subscriptionSchema.index({ userId: 1, createdAt: -1 });

const Subscription = mongoose.models.Subscription || mongoose.model('Subscription', subscriptionSchema);
export default Subscription;