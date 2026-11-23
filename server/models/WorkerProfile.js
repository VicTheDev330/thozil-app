import mongoose from 'mongoose';

const WorkerProfileSchema = new mongoose.Schema(
  {
    userId: { type: Number, required: true, unique: true, index: true },
    skills: { type: [String], default: [] },
    homeState: { type: String, default: 'Kerala' },
    availableToday: { type: Boolean, default: true },
    averageRating: { type: Number, default: 0 },
    totalRatings: { type: Number, default: 0 },
    ratingBreakdown: {
      5: { type: Number, default: 0 },
      4: { type: Number, default: 0 },
      3: { type: Number, default: 0 },
      2: { type: Number, default: 0 },
      1: { type: Number, default: 0 },
    },
    topTags: { type: [String], default: [] },
  },
  { timestamps: true }
);

export const WorkerProfile =
  mongoose.models.WorkerProfile || mongoose.model('WorkerProfile', WorkerProfileSchema);
