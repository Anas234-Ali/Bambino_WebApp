import { Order } from '../models/Order.js';
import { ROLES } from '../constants/index.js';
import { AppError } from '../utils/AppError.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { parsePagination, sendPaginated, sendSuccess } from '../utils/response.js';
import { escapeRegex, safeEqual } from '../utils/formatters.js';
import { stripHtml } from '../utils/sanitize.js';
import { getOrCreateGuestToken, readGuestTokenHash } from '../services/authService.js';
import { placeOrder, restoreOrderCoupon, updateOrderStatusService } from '../services/orderService.js';
import { logAudit } from '../services/auditService.js';

function isStaffOrAdmin(user) {
  return Boolean(user && (user.role === ROLES.ADMIN || user.role === ROLES.STAFF));
}

function canReadOrder(order, req, guestHash) {
  if (isStaffOrAdmin(req.user)) return true;
  if (req.user && order.customerUserId && String(order.customerUserId) === String(req.user._id)) {
    return true;
  }
  if (guestHash && order.guestTokenHash && safeEqual(guestHash, order.guestTokenHash)) {
    return true;
  }
  return false;
}

function sanitizeOrderForCustomer(orderDoc) {
  const obj = orderDoc.toJSON ? orderDoc.toJSON() : { ...orderDoc };
  delete obj.costTotal;
  delete obj.adminNotes;
  delete obj.guestTokenHash;
  delete obj.idempotencyKey;
  if (Array.isArray(obj.items)) {
    obj.items = obj.items.map((item) => {
      const copy = { ...item };
      delete copy.costPrice;
      return copy;
    });
  }
  return obj;
}

export const createOrder = asyncHandler(async (req, res) => {
  const idempotencyKey = req.headers['idempotency-key'] || null;
  let guestTokenHash = null;
  if (!req.user) {
    const guest = getOrCreateGuestToken(req, res);
    guestTokenHash = guest.hash;
  }

  const result = await placeOrder({
    payload: req.body,
    user: req.user || null,
    guestTokenHash,
    idempotencyKey,
  });

  const payload = {
    order: sanitizeOrderForCustomer(result.order),
    duplicate: result.duplicate,
    payment: result.payment,
    whatsappUrl: result.whatsappUrl,
  };

  return sendSuccess(
    res,
    payload,
    result.duplicate ? 'تم تسجيل هذا الطلب مسبقاً.' : 'تم استلام طلبك بنجاح!',
    result.duplicate ? 200 : 201
  );
});

export const getMyOrders = asyncHandler(async (req, res) => {
  const guestHash = readGuestTokenHash(req);
  let filter = null;

  if (req.user) {
    filter = guestHash
      ? { $or: [{ customerUserId: req.user._id }, { guestTokenHash: guestHash }] }
      : { customerUserId: req.user._id };
  } else if (guestHash) {
    filter = { guestTokenHash: guestHash };
  } else {
    return sendSuccess(res, []);
  }

  const orders = await Order.find(filter).sort({ createdAt: -1 }).limit(100);
  return sendSuccess(res, orders.map(sanitizeOrderForCustomer));
});

export const getOrderById = asyncHandler(async (req, res) => {
  const order = await Order.findOne({ id: req.params.id }).select('+guestTokenHash');
  if (!order) {
    throw new AppError('الطلب غير موجود.', 404, 'ORDER_NOT_FOUND');
  }
  const guestHash = readGuestTokenHash(req);
  if (!canReadOrder(order, req, guestHash)) {
    throw new AppError('ليس لديك صلاحية للوصول إلى هذا الطلب.', 403, 'FORBIDDEN');
  }

  return sendSuccess(
    res,
    isStaffOrAdmin(req.user) ? order.toJSON() : sanitizeOrderForCustomer(order)
  );
});

export const trackOrder = asyncHandler(async (req, res) => {
  const order = await Order.findOne({ id: req.params.id }).select('+guestTokenHash');
  if (!order) throw new AppError('الطلب غير موجود.', 404, 'ORDER_NOT_FOUND');

  const guestHash = readGuestTokenHash(req);
  if (!canReadOrder(order, req, guestHash)) {
    throw new AppError('ليس لديك صلاحية لتتبع هذا الطلب.', 403, 'FORBIDDEN');
  }

  return sendSuccess(res, {
    id: order.id,
    status: order.status,
    paymentStatus: order.paymentStatus,
    trackingNumber: order.trackingNumber,
    shippingCarrier: order.shippingCarrier,
    statusHistory: order.statusHistory,
    createdAt: order.createdAt,
    completedAt: order.completedAt,
    total: order.total,
    currency: order.currency,
  });
});

export const listAdminOrders = asyncHandler(async (req, res) => {
  const { page, limit, skip } = parsePagination(req.query, 50, 200);
  const filter = {};

  if (req.query.status && req.query.status !== 'all') {
    filter.status = String(req.query.status).trim();
  }
  if (req.query.paymentStatus && req.query.paymentStatus !== 'all') {
    filter.paymentStatus = String(req.query.paymentStatus).trim();
  }
  if (req.query.q || req.query.search) {
    const q = escapeRegex(String(req.query.q || req.query.search).trim());
    if (q) {
      const rx = new RegExp(q, 'i');
      filter.$or = [{ id: rx }, { customerName: rx }, { customerPhone: rx }, { trackingNumber: rx }];
    }
  }
  if (req.query.startDate || req.query.endDate) {
    filter.createdAt = {};
    if (req.query.startDate) filter.createdAt.$gte = new Date(req.query.startDate);
    if (req.query.endDate) filter.createdAt.$lte = new Date(req.query.endDate);
  }

  const [orders, total] = await Promise.all([
    Order.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit),
    Order.countDocuments(filter),
  ]);

  return sendPaginated(res, orders, { page, limit, total });
});

export const updateOrderStatus = asyncHandler(async (req, res) => {
  const { status, trackingNumber, shippingCarrier, adminNotes, paymentStatus } = req.body;
  const result = await updateOrderStatusService({
    orderId: req.params.id,
    nextStatus: status,
    trackingNumber,
    shippingCarrier,
    adminNotes,
    actor: req.user?.email || req.user?.username || req.user?.role || 'admin',
  });

  if (paymentStatus) {
    result.order.paymentStatus = paymentStatus;
    await result.order.save();
  }

  await logAudit({
    req,
    action: 'order.status_update',
    resource: 'Order',
    resourceId: result.order.id,
    metadata: {
      prevStatus: result.prevStatus,
      nextStatus: status,
      stockRestored: result.stockRestored,
    },
  });

  return sendSuccess(res, result, 'تم تحديث حالة الطلب.');
});

export const updateOrderNotes = asyncHandler(async (req, res) => {
  const order = await Order.findOne({ id: req.params.id });
  if (!order) throw new AppError('الطلب غير موجود.', 404, 'ORDER_NOT_FOUND');

  if (req.body.notes !== undefined) order.notes = stripHtml(req.body.notes);
  if (req.body.adminNotes !== undefined) order.adminNotes = stripHtml(req.body.adminNotes);
  await order.save();

  return sendSuccess(res, order, 'تم حفظ ملاحظات الطلب.');
});

export const logOrderWhatsAppNotify = asyncHandler(async (req, res) => {
  const order = await Order.findOne({ id: req.params.id });
  if (!order) throw new AppError('الطلب غير موجود.', 404, 'ORDER_NOT_FOUND');

  order.statusNotifications.unshift({
    prevStatus: String(req.body.prevStatus || ''),
    newStatus: String(req.body.newStatus || order.status),
    at: new Date(),
    openedWhatsApp: Boolean(req.body.openedWhatsApp),
    channel: 'whatsapp',
  });
  await order.save();

  return sendSuccess(res, order);
});

export const restoreCouponForOrderController = asyncHandler(async (req, res) => {
  const result = await restoreOrderCoupon(req.params.id);
  await logAudit({
    req,
    action: 'order.coupon_restore',
    resource: 'Order',
    resourceId: req.params.id,
  });
  return sendSuccess(
    res,
    result,
    result.restored ? 'تم إرجاع استخدام الكوبون بنجاح.' : 'تم إرجاع الكوبون مسبقاً أو لا يوجد كوبون.'
  );
});
