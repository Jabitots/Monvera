import { Router } from 'express';
import mongoose from 'mongoose';
import { AppError } from '../middleware/errorMiddleware.js';
import {
  createOrder,
  deleteOrder,
  getOrder,
  getOrders,
  updateOrder,
} from '../controllers/orderController.js';
import {
  validateOrderPayload,
  validateOrderUpdatePayload,
} from '../middleware/validationMiddleware.js';
import {
  requireAuth,
  requireModulePermission,
  requireOrderContentPermissions,
} from '../middleware/authMiddleware.js';

const router = Router();
router.param('id', (req, _res, next, id) => next(mongoose.isObjectIdOrHexString(id) ? undefined : new AppError('Invalid resource identifier format', 400)));
router.use(requireAuth, requireModulePermission('orders'));

router.get('/', getOrders);
router.get('/:id', getOrder);
router.post('/', requireOrderContentPermissions, validateOrderPayload, createOrder);
router.put('/:id', requireOrderContentPermissions, validateOrderUpdatePayload, updateOrder);
router.patch('/:id', requireOrderContentPermissions, validateOrderUpdatePayload, updateOrder);
router.delete('/:id', deleteOrder);

export default router;
