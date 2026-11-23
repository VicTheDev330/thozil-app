import mongoose from 'mongoose';

const WorkerReviewSchema = new mongoose.Schema(
  {
    jobId: { type: Number, required: true, index: true },
    applicationId: { type: Number, required: true, unique: true, index: true },
    hirerId: { type: Number, required: true },
    hirerName: { type: String, required: true },
    workerId: { type: Number, required: true, index: true },
    rating: { type: Number, required: true, min: 1, max: 5 },
    tags: { type: [String], default: [] },
    comment: { type: String, default: '', maxlength: 400 },
    paymentSettledConfirmed: { type: Boolean, required: true, default: false },
    createdAt: { type: Date, default: Date.now },
  },
  { versionKey: false }
);

export const WorkerReview =
  mongoose.models.WorkerReview || mongoose.model('WorkerReview', WorkerReviewSchema);
