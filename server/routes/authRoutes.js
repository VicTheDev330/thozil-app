import { Router } from 'express';
import {
  login,
  register,
  toggleAvailability,
  updateLanguage,
  updateWorkerProfile,
} from '../controllers/authController.js';
import { requireAuth } from '../middleware/auth.js';

const router = Router();

router.post('/register', register);
router.post('/login', login);
router.patch('/language', requireAuth, updateLanguage);
router.patch('/availability', requireAuth, toggleAvailability);
router.patch('/worker-profile', requireAuth, updateWorkerProfile);

export default router;
