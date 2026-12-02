import { Router } from 'express';
import {
  getRecentOrders,
  getSales,
  getStats,
  getTopProducts,
} from '../controllers/dashboardController.js';
import {
  requireAuth,
  requireProprietor,
} from '../middleware/authMiddleware.js';

const router = Router();
router.use(requireAuth, requireProprietor);

router.get('/stats', getStats);
router.get('/sales', getSales);
router.get('/recent-orders', getRecentOrders);
router.get('/top-products', getTopProducts);

export default router;
