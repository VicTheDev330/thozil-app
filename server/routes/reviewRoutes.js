import { Router } from 'express';
import { createReview, getWorkerReviews } from '../controllers/reviewController.js';
import { requireAuth, requireRole } from '../middleware/auth.js';

const router = Router();

router.post('/reviews', requireAuth, requireRole('hirer'), createReview);
router.get('/workers/:id/reviews', getWorkerReviews);

export default router;
