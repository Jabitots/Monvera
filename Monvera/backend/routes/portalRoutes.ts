import { Router } from 'express';
import mongoose from 'mongoose';
import {
  createOrderRequest,
  getCatalog,
  getMyOrder,
  getMyOrders,
  getProfile,
  updateProfile,
} from '../controllers/portalController.js';
import { AppError } from '../middleware/errorMiddleware.js';
import { requireAuth, requireRole } from '../middleware/authMiddleware.js';

const router = Router();

router.use(requireAuth, requireRole('User'));
router.get('/catalog', getCatalog);
router.get('/profile', getProfile);
router.put('/profile', updateProfile);
router.get('/orders', getMyOrders);
router.post('/orders', createOrderRequest);
router.get('/orders/:id', (req, _res, next) => {
  if (!mongoose.isObjectIdOrHexString(req.params.id)) {
    return next(new AppError('Invalid resource identifier format.', 400));
  }
  next();
}, getMyOrder);

export default router;
