import { Router } from 'express';
import {
  createStaff,
  deleteCustomer,
  exportCatalog,
  getPublicSettings,
  importCatalog,
  listAuditLogs,
  listCustomers,
  listStaff,
  mergeCustomers,
  updateCustomer,
  updateSettings,
  updateStaff,
} from '../controllers/adminController.js';
import { getDashboardStats } from '../controllers/dashboardController.js';
import { listAdminOrders } from '../controllers/orderController.js';
import { listProducts } from '../controllers/productController.js';
import {
  createCoupon,
  deleteCoupon,
  listCoupons,
  resetCouponUsage,
  toggleCoupon,
  updateCoupon,
} from '../controllers/couponController.js';
import {
  clearAllNotifications,
  listNotifications,
  markAllRead,
  markRead,
} from '../controllers/notificationController.js';
import {
  getWhatsAppStatus,
  listPaymentMethods,
  paymobWebhook,
  paytabsWebhook,
  sendOrderWhatsAppUpdate,
  uploadMultipleImages,
  uploadSingleImage,
} from '../controllers/integrationController.js';
import { authenticate } from '../middleware/authenticate.js';
import { authorize, requirePermission } from '../middleware/authorize.js';
import { validate } from '../middleware/validate.js';
import { imageUpload } from '../middleware/upload.js';
import { ROLES } from '../constants/index.js';
import { createStaffSchema, updateStaffSchema } from '../validators/authValidators.js';
import {
  couponCreateSchema,
  couponUpdateSchema,
  storeSettingsUpdateSchema,
} from '../validators/storeValidators.js';

const router = Router();

// Public store settings (non-sensitive)
router.get('/public/settings', getPublicSettings);

// Protected admin/staff endpoints
router.use(authenticate, authorize(ROLES.ADMIN, ROLES.STAFF));

router.get('/dashboard', requirePermission('dashboard:view'), getDashboardStats);
router.get('/analytics', requirePermission('dashboard:view'), getDashboardStats);

router.get('/products', requirePermission('products:read'), (req, res, next) => {
  req.query.includeHidden = 'true';
  return listProducts(req, res, next);
});

router.get('/orders', requirePermission('orders:read'), listAdminOrders);
router.post('/orders/:id/whatsapp-send', requirePermission('orders:update'), sendOrderWhatsAppUpdate);

router.get('/customers', requirePermission('customers:read'), listCustomers);
router.put('/customers/:id', requirePermission('customers:write'), updateCustomer);
router.post('/customers/merge', requirePermission('customers:write'), mergeCustomers);
router.delete('/customers/:id', requirePermission('customers:write'), deleteCustomer);

router.get('/coupons', requirePermission('coupons:read'), listCoupons);
router.post('/coupons', requirePermission('coupons:write'), validate(couponCreateSchema), createCoupon);
router.put('/coupons/:id', requirePermission('coupons:write'), validate(couponUpdateSchema), updateCoupon);
router.patch('/coupons/:id/toggle', requirePermission('coupons:write'), toggleCoupon);
router.post('/coupons/:id/reset-usage', requirePermission('coupons:write'), resetCouponUsage);
router.delete('/coupons/:id', requirePermission('coupons:write'), deleteCoupon);

router.get('/notifications', requirePermission('notifications:read'), listNotifications);
router.patch('/notifications/read-all', requirePermission('notifications:read'), markAllRead);
router.patch('/notifications/:id/read', requirePermission('notifications:read'), markRead);
router.delete('/notifications', authorize(ROLES.ADMIN), clearAllNotifications);

router.get('/settings', requirePermission('settings:read'), getPublicSettings);
router.put('/settings', requirePermission('settings:write'), validate(storeSettingsUpdateSchema), updateSettings);

router.get('/catalog/export', requirePermission('products:read'), exportCatalog);
router.post('/catalog/import', requirePermission('products:write'), importCatalog);

router.get('/whatsapp/status', requirePermission('orders:read'), getWhatsAppStatus);

// Admin-only staff & audit management
router.get('/staff', authorize(ROLES.ADMIN), listStaff);
router.post('/staff', authorize(ROLES.ADMIN), validate(createStaffSchema), createStaff);
router.put('/staff/:id', authorize(ROLES.ADMIN), validate(updateStaffSchema), updateStaff);
router.get('/audit-logs', authorize(ROLES.ADMIN), listAuditLogs);

export const settingsRouter = Router();
settingsRouter.get('/', getPublicSettings);

export const paymentRouter = Router();
paymentRouter.get('/methods', listPaymentMethods);
paymentRouter.post('/webhook/paymob', paymobWebhook);
paymentRouter.post('/webhook/paytabs', paytabsWebhook);

export const uploadRouter = Router();
uploadRouter.use(authenticate, authorize(ROLES.ADMIN, ROLES.STAFF));
uploadRouter.post('/image', imageUpload.single('image'), uploadSingleImage);
uploadRouter.post('/images', imageUpload.array('images', 8), uploadMultipleImages);

export default router;
