import mongoose from 'mongoose';

const ConfirmationCardSchema = new mongoose.Schema(
  {
    jobId: { type: Number, required: true, index: true },
    applicationId: { type: Number, required: true, unique: true, index: true },
    hirerId: { type: Number, required: true, index: true },
    workerId: { type: Number, required: true, index: true },
    hirerLang: { type: String, required: true },
    workerLang: { type: String, required: true },
    skillKey: { type: String, required: true },
    district: { type: String, required: true },
    agreedWage: { type: Number, required: true },
    paymentMode: {
      type: String,
      enum: ['direct_cash_or_upi'],
      default: 'direct_cash_or_upi',
    },
    workDate: { type: String, required: true },
    perks: { type: [String], default: [] },
    createdAt: { type: Date, default: Date.now },
  },
  { versionKey: false }
);

export const ConfirmationCard =
  mongoose.models.ConfirmationCard ||
  mongoose.model('ConfirmationCard', ConfirmationCardSchema);
