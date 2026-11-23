import { query } from '../db/postgres.js';
import { WorkerProfile } from '../models/WorkerProfile.js';
import { WorkerReview } from '../models/WorkerReview.js';
import { VALID_REVIEW_TAGS } from '../utils/fairWage.js';

export async function createReview(req, res) {
  try {
    const {
      applicationId,
      rating,
      tags = [],
      comment = '',
      paymentSettledConfirmed,
    } = req.body || {};

    const appId = Number.parseInt(applicationId, 10);
    const starRating = Number.parseInt(rating, 10);

    if (!Number.isInteger(appId)) {
      return res.status(400).json({ error: 'Valid applicationId is required' });
    }
    if (!Number.isInteger(starRating) || starRating < 1 || starRating > 5) {
      return res.status(400).json({ error: 'Rating must be between 1 and 5' });
    }
    if (paymentSettledConfirmed !== true) {
      return res.status(400).json({ error: 'Direct payment settlement confirmation is required' });
    }

    const appRes = await query(
      `SELECT a.id, a.job_id, a.worker_id, a.status, j.hirer_id, h.name AS hirer_name
       FROM applications a
       JOIN jobs j ON j.id = a.job_id
       JOIN users h ON h.id = j.hirer_id
       WHERE a.id = $1`,
      [appId]
    );
    if (appRes.rows.length === 0) {
      return res.status(404).json({ error: 'Application not found' });
    }

    const row = appRes.rows[0];
    if (Number(row.hirer_id) !== Number(req.user.id)) {
      return res.status(403).json({ error: 'Only the hirer for this job can submit a review' });
    }
    if (row.status !== 'completed') {
      return res.status(400).json({ error: 'Job must be marked completed before submitting a review' });
    }

    const existing = await WorkerReview.findOne({ applicationId: appId }).lean();
    if (existing) {
      return res.status(409).json({ error: 'Review already submitted for this application' });
    }

    const cleanTags = Array.isArray(tags)
      ? [...new Set(tags.filter((t) => typeof t === 'string' && VALID_REVIEW_TAGS.includes(t)))]
      : [];
    const cleanComment = typeof comment === 'string' ? comment.trim().slice(0, 400) : '';

    const review = await WorkerReview.create({
      jobId: Number(row.job_id),
      applicationId: appId,
      hirerId: Number(row.hirer_id),
      hirerName: row.hirer_name,
      workerId: Number(row.worker_id),
      rating: starRating,
      tags: cleanTags,
      comment: cleanComment,
      paymentSettledConfirmed: true,
    });

    const workerId = Number(row.worker_id);
    const allReviews = await WorkerReview.find({ workerId }).lean();

    const breakdown = { 5: 0, 4: 0, 3: 0, 2: 0, 1: 0 };
    const tagCounts = {};
    let totalStars = 0;

    for (const r of allReviews) {
      const score = Number(r.rating);
      totalStars += score;
      if (breakdown[score] !== undefined) {
        breakdown[score] += 1;
      }
      for (const tag of r.tags || []) {
        tagCounts[tag] = (tagCounts[tag] || 0) + 1;
      }
    }

    const totalRatings = allReviews.length;
    const averageRating = totalRatings > 0 ? Number((totalStars / totalRatings).toFixed(1)) : 0;
    const topTags = Object.entries(tagCounts)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 5)
      .map(([tag]) => tag);

    const updatedProfile = await WorkerProfile.findOneAndUpdate(
      { userId: workerId },
      {
        $set: {
          averageRating,
          totalRatings,
          ratingBreakdown: breakdown,
          topTags,
        },
      },
      { new: true, upsert: true }
    ).lean();

    return res.status(201).json({ review, workerProfile: updatedProfile });
  } catch (err) {
    console.error('Create review error:', err);
    return res.status(500).json({ error: 'Failed to submit worker review' });
  }
}

export async function getWorkerReviews(req, res) {
  try {
    const workerId = Number.parseInt(req.params.id, 10);
    if (!Number.isInteger(workerId)) {
      return res.status(400).json({ error: 'Invalid worker id' });
    }

    const userRes = await query(
      "SELECT id, name, district, preferred_lang FROM users WHERE id = $1 AND role = 'worker'",
      [workerId]
    );
    if (userRes.rows.length === 0) {
      return res.status(404).json({ error: 'Worker not found' });
    }

    const [profile, reviews] = await Promise.all([
      WorkerProfile.findOne({ userId: workerId }).lean(),
      WorkerReview.find({ workerId }).sort({ createdAt: -1 }).lean(),
    ]);

    return res.json({
      worker: userRes.rows[0],
      profile: profile || {
        userId: workerId,
        skills: [],
        homeState: 'Kerala',
        availableToday: true,
        averageRating: 0,
        totalRatings: 0,
        ratingBreakdown: { 5: 0, 4: 0, 3: 0, 2: 0, 1: 0 },
        topTags: [],
      },
      reviews,
    });
  } catch (err) {
    console.error('Get worker reviews error:', err);
    return res.status(500).json({ error: 'Failed to load worker reviews' });
  }
}
