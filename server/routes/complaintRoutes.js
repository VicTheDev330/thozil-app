import { Router } from 'express';
import {
  acknowledgeComplaint,
  createComplaint,
  escalateComplaint,
  listAdminComplaints,
  listHirerComplaints,
  listMyComplaints,
  listNotifications,
  markAllNotificationsRead,
  markNotificationRead,
  resolveComplaint,
  respondToComplaint,
  updateAdminNotes,
} from '../controllers/complaintController.js';
import { requireAuth, requireRole } from '../middleware/auth.js';

const router = Router();

router.post('/complaints', requireAuth, requireRole('worker'), createComplaint);
router.get('/complaints/mine', requireAuth, requireRole('worker'), listMyComplaints);
router.get('/complaints/hirer', requireAuth, requireRole('hirer'), listHirerComplaints);
router.get('/complaints/admin', requireAuth, requireRole('admin'), listAdminComplaints);

router.post('/complaints/:id/acknowledge', requireAuth, requireRole('hirer'), acknowledgeComplaint);
router.post(
  '/complaints/:id/respond',
  requireAuth,
  requireRole(['worker', 'hirer', 'admin']),
  respondToComplaint
);
router.post(
  '/complaints/:id/escalate',
  requireAuth,
  requireRole(['worker', 'admin']),
  escalateComplaint
);
router.post(
  '/complaints/:id/resolve',
  requireAuth,
  requireRole(['hirer', 'admin']),
  resolveComplaint
);
router.patch('/complaints/:id/admin-notes', requireAuth, requireRole('admin'), updateAdminNotes);

// Explicit deny on complaint deletion to protect audit trail
router.delete('/complaints/:id', requireAuth, (_req, res) => {
  return res.status(403).json({ error: 'Complaints cannot be deleted from platform records' });
});

router.get('/notifications', requireAuth, listNotifications);
router.patch('/notifications/read-all', requireAuth, markAllNotificationsRead);
router.patch('/notifications/:id/read', requireAuth, markNotificationRead);

export default router;
