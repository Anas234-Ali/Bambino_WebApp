import { Router } from 'express';
import {
  createOrder,
  getMyOrders,
  getOrderById,
  logOrderWhatsAppNotify,
  restoreCouponForOrderController,
  trackOrder,
  updateOrderNotes,
  updateOrderStatus,
} from '../controllers/orderController.js';
import { authenticate, optionalAuth } from '../middleware/authenticate.js';
import { requirePermission } from '../middleware/authorize.js';
import { checkoutLimiter } from '../middleware/rateLimiter.js';
import { validate } from '../middleware/validate.js';
import {
  createOrderSchema,
  updateOrderNotesSchema,
  updateOrderStatusSchema,
} from '../validators/storeValidators.js';

const router = Router();

router.post('/', optionalAuth, checkoutLimiter, validate(createOrderSchema), createOrder);
router.get('/my-orders', optionalAuth, getMyOrders);
router.get('/:id/track', optionalAuth, trackOrder);
router.get('/:id', optionalAuth, getOrderById);

router.patch(
  '/:id/status',
  authenticate,
  requirePermission('orders:update'),
  validate(updateOrderStatusSchema),
  updateOrderStatus
);
router.patch(
  '/:id/notes',
  authenticate,
  requirePermission('orders:update'),
  validate(updateOrderNotesSchema),
  updateOrderNotes
);
router.post(
  '/:id/whatsapp-log',
  authenticate,
  requirePermission('orders:update'),
  logOrderWhatsAppNotify
);
router.post(
  '/:id/restore-coupon',
  authenticate,
  requirePermission('orders:update'),
  restoreCouponForOrderController
);

export default router;
