import { Router } from 'express';
import {
  getMe,
  getStaff,
  login,
  logout,
  register,
  signup,
  updateStaffPermissions,
} from '../controllers/authController.js';
import {
  requireAuth,
  requireProprietor,
} from '../middleware/authMiddleware.js';

const router = Router();

router.post('/login', login);
router.post('/signup', signup);
router.post('/register', requireAuth, requireProprietor, register);
router.get('/staff', requireAuth, requireProprietor, getStaff);
router.patch(
  '/staff/:id/permissions',
  requireAuth,
  requireProprietor,
  updateStaffPermissions
);
router.get('/me', requireAuth, getMe);
router.post('/logout', requireAuth, logout);

export default router;
