import { Router } from 'express';
import {
  acceptApplication,
  applyToJob,
  completeApplication,
  createJob,
  geocodeLocation,
  getDistrictJobCounts,
  getHirerJobsAndApplicants,
  getWorkerApplications,
  listOpenJobs,
  rejectApplication,
  withdrawApplication,
} from '../controllers/jobController.js';
import { requireAuth, requireRole } from '../middleware/auth.js';

const router = Router();

router.get('/jobs', listOpenJobs);
router.get('/jobs/district-counts', getDistrictJobCounts);
router.get('/geocode', requireAuth, geocodeLocation);
router.post('/jobs', requireAuth, requireRole('hirer'), createJob);
router.get('/jobs/hirer/mine', requireAuth, requireRole('hirer'), getHirerJobsAndApplicants);
router.post('/jobs/:id/apply', requireAuth, requireRole('worker'), applyToJob);
router.delete('/applications/:id', requireAuth, requireRole('worker'), withdrawApplication);
router.get('/applications/worker/mine', requireAuth, requireRole('worker'), getWorkerApplications);
router.post('/applications/:id/accept', requireAuth, requireRole('hirer'), acceptApplication);
router.post('/applications/:id/reject', requireAuth, requireRole('hirer'), rejectApplication);
router.post('/applications/:id/complete', requireAuth, requireRole('hirer'), completeApplication);

export default router;
