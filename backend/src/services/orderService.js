import mongoose from 'mongoose';
import crypto from 'crypto';
import { canUseTransactions } from '../config/database.js';
import { RESTOCK_STATUSES, COMPLETED_STATUSES } from '../constants/index.js';
import { Product } from '../models/Product.js';
import { Customer } from '../models/Customer.js';
import { Order } from '../models/Order.js';
import { Cart } from '../models/Cart.js';
import { AppError } from '../utils/AppError.js';
import {
  generateOrderNumber,
  getEffectivePrice,
  normalizeCouponCode,
  normalizePhone,
} from '../utils/formatters.js';
import { stripHtml } from '../utils/sanitize.js';
import { validateCouponForOrder, recordCouponUsage, restoreCouponUsageForOrder } from './couponService.js';
import { decrementStockForItems, restoreStockForItems } from './inventoryService.js';
import { calculateShippingFee, getStoreSettings } from './settingsService.js';
import { createNotification } from './notificationService.js';
import { sendOrderConfirmationEmail, sendOrderStatusEmail } from './emailService.js';
import {
  buildWhatsAppUrl,
  formatOrderWhatsAppMessage,
  formatOrderStatusWhatsAppMessage,
} from './whatsappService.js';
import { initiatePayment, resolvePaymentLabel } from './paymentService.js';

/**
 * Core server-side checkout pipeline:
 * 1. Idempotency check (prevents duplicate order submission).
 * 2. Fetch authoritative products from MongoDB (NEVER trusts client prices/totals!).
 * 3. Validate availability & stock.
 * 4. Validate coupon rules & compute discount on server.
 * 5. Compute shipping fee & final total on server.
 * 6. Decrement stock atomically (with MongoDB transaction when available, safe rollback otherwise).
 * 7. Create/upsert CRM customer profile.
 * 8. Create order with historical price/cost snapshot.
 * 9. Record coupon usage once.
 * 10. Create admin notification & generate WhatsApp URL (plus optional email/payment).
 */
export async function placeOrder({
  payload,
  user = null,
  guestTokenHash = null,
  idempotencyKey = null,
}) {
  // 1. Idempotency guard
  const cleanIdempotencyKey = idempotencyKey ? String(idempotencyKey).trim().slice(0, 128) : null;
  if (cleanIdempotencyKey) {
    const existingOrder = await Order.findOne({ idempotencyKey: cleanIdempotencyKey });
    if (existingOrder) {
      return { order: existingOrder, duplicate: true, payment: null, whatsappUrl: null };
    }
  }

  const settings = await getStoreSettings();
  if (!user && settings.allowGuestCheckout === false) {
    throw new AppError('يرجى تسجيل الدخول لإتمام الطلب.', 401, 'AUTH_REQUIRED');
  }

  const cleanedPhone = normalizePhone(payload.customerPhone);
  const rawItems = Array.isArray(payload.items) ? payload.items : [];
  if (rawItems.length === 0) {
    throw new AppError('سلة التسوق فارغة.', 400, 'EMPTY_CART');
  }

  // Merge duplicate productId+variantId lines defensively
  const mergedMap = new Map();
  for (const item of rawItems) {
    const variantKey = item.variantId || item.variantKey || 'default';
    const key = `${item.productId}::${variantKey}`;
    const qty = Math.max(1, Math.min(99, Number.parseInt(item.quantity, 10) || 1));
    if (mergedMap.has(key)) {
      mergedMap.get(key).quantity += qty;
    } else {
      mergedMap.set(key, {
        productId: String(item.productId).trim(),
        variantId: item.variantId ? String(item.variantId).trim() : null,
        variantKey,
        quantity: qty,
      });
    }
  }
  const requestedItems = Array.from(mergedMap.values());

  // 2. Fetch authoritative products from MongoDB
  const productIds = [...new Set(requestedItems.map((i) => i.productId))];
  const dbProducts = await Product.find({ id: { $in: productIds } });
  const productMap = new Map(dbProducts.map((p) => [p.id, p]));

  const normalizedItems = [];
  for (const reqItem of requestedItems) {
    const prod = productMap.get(reqItem.productId);
    if (!prod || prod.visible === false || prod.archived === true) {
      throw new AppError(
        `المنتج "${reqItem.productId}" لم يعد متاحاً للطلب.`,
        409,
        'PRODUCT_UNAVAILABLE'
      );
    }

    const variant = reqItem.variantId
      ? (prod.variants || []).find((v) => v.id === reqItem.variantId)
      : null;

    if (reqItem.variantId && !variant) {
      throw new AppError(
        `الخيار المحدد للمنتج "${prod.name}" غير متوفر.`,
        409,
        'VARIANT_UNAVAILABLE'
      );
    }

    const availableStock = variant
      ? Math.min(Number(variant.stock ?? 0), Number(prod.stock ?? 0))
      : Number(prod.stock ?? 0);

    if (availableStock < reqItem.quantity) {
      throw new AppError(
        `الكمية المطلوبة من "${prod.name}" غير متوفرة حالياً (المتاح: ${Math.max(0, availableStock)}).`,
        409,
        'INSUFFICIENT_STOCK'
      );
    }

    const unitPrice = getEffectivePrice(prod, variant);
    const originalPrice = Math.max(Number(prod.originalPrice || unitPrice), unitPrice);
    const costPrice = Number(prod.costPrice || Math.round(unitPrice * 0.68));

    normalizedItems.push({
      productId: prod.id,
      categoryId: prod.categoryId || null,
      variantKey: variant?.id || 'default',
      variantId: variant?.id || null,
      name: prod.name,
      nameEn: prod.nameEn || '',
      image: variant?.image || prod.images?.[0] || '',
      variantLabel: variant?.label || null,
      quantity: reqItem.quantity,
      unitPrice,
      originalPrice,
      costPrice,
    });
  }

  // 3. Server-side subtotal & discount calculation
  const itemsSubtotal = normalizedItems.reduce((s, i) => s + i.unitPrice * i.quantity, 0);
  const productDiscountTotal = normalizedItems.reduce(
    (s, i) => s + Math.max(0, i.originalPrice - i.unitPrice) * i.quantity,
    0
  );

  // Payment provider check (fail fast before touching stock)
  const paymentProvider = payload.paymentProvider || 'cod';
  if (paymentProvider !== 'cod') {
    // Verify online gateway is configured before reserving inventory
    await initiatePayment({ id: 'PRECHECK' }, paymentProvider);
  }

  const execute = async (session = null) => {
    // 4. Coupon validation
    let appliedCoupon = null;
    let couponDiscount = 0;
    const candidateCode = normalizeCouponCode(payload.couponCode || '');
    if (candidateCode) {
      const couponEval = await validateCouponForOrder({
        code: candidateCode,
        normalizedItems,
        customerPhone: cleanedPhone,
        customerUserId: user?._id || null,
        hasOtherDiscounts: productDiscountTotal > 0,
        session,
      });
      if (!couponEval.valid) {
        throw new AppError(couponEval.error || 'الكوبون غير صحيح', 400, 'COUPON_INVALID');
      }
      appliedCoupon = couponEval.coupon;
      couponDiscount = couponEval.discountAmount;
    }

    // 5. Server-side shipping fee & final total
    const discountedSubtotal = Math.max(0, itemsSubtotal - couponDiscount);
    const shippingFee = calculateShippingFee(
      settings,
      stripHtml(payload.customerGovernorate || ''),
      discountedSubtotal
    );
    const finalTotal = Math.max(0, discountedSubtotal + shippingFee);
    const costTotal = normalizedItems.reduce((s, i) => s + i.costPrice * i.quantity, 0);

    // 6. Atomic inventory deduction
    await decrementStockForItems(normalizedItems, {
      session,
      lowStockThreshold: Number(settings.lowStockThreshold || 3),
    });

    const fullAddress = [
      stripHtml(payload.customerGovernorate || ''),
      stripHtml(payload.customerArea || ''),
      stripHtml(payload.customerAddress || ''),
    ]
      .filter(Boolean)
      .join(' — ');

    // 7. Upsert CRM customer profile
    const customerFilter = user?._id
      ? { $or: [{ userId: user._id }, { phone: cleanedPhone }] }
      : { phone: cleanedPhone };
    let customer = await Customer.findOne(customerFilter).session(session || undefined);
    if (!customer) {
      const [created] = await Customer.create(
        [
          {
            id: `cust-${Date.now()}-${crypto.randomBytes(2).toString('hex')}`,
            userId: user?._id || null,
            name: stripHtml(payload.customerName).replace(/\s+/g, ' '),
            phone: cleanedPhone,
            email: user?.email || stripHtml(payload.customerEmail || ''),
            governorate: stripHtml(payload.customerGovernorate || ''),
            area: stripHtml(payload.customerArea || ''),
            address: fullAddress,
          },
        ],
        session ? { session } : {}
      );
      customer = created;
    } else if (user?._id && !customer.userId) {
      customer.userId = user._id;
      if (user.email && !customer.email) customer.email = user.email;
      await customer.save(session ? { session } : {});
    }

    // 8. Generate unique order number & save order
    const orderNumber = generateOrderNumber();
    const createdAt = new Date();
    const orderDoc = {
      id: orderNumber,
      customerUserId: user?._id || null,
      customerId: customer.id,
      guestTokenHash: user ? null : guestTokenHash,
      ...(cleanIdempotencyKey ? { idempotencyKey: cleanIdempotencyKey } : {}),
      customerName: stripHtml(payload.customerName).replace(/\s+/g, ' '),
      customerPhone: cleanedPhone,
      customerEmail: user?.email || stripHtml(payload.customerEmail || ''),
      customerGovernorate: stripHtml(payload.customerGovernorate || ''),
      customerArea: stripHtml(payload.customerArea || ''),
      customerAddress: fullAddress,
      rawAddress: stripHtml(payload.customerAddress || ''),
      paymentMethod: resolvePaymentLabel(paymentProvider),
      paymentProvider,
      paymentStatus: 'pending',
      status: 'pending_whatsapp',
      stockDeducted: true,
      couponUsageRestored: false,
      isDirectBuy: Boolean(payload.isDirectBuy),
      statusHistory: [
        {
          status: 'pending_whatsapp',
          at: createdAt,
          by: user ? user.role : 'customer',
        },
      ],
      notes: stripHtml(payload.notes || ''),
      items: normalizedItems,
      subtotal: itemsSubtotal,
      itemsSubtotal,
      productDiscountTotal,
      couponCode: appliedCoupon ? appliedCoupon.code : null,
      couponName: appliedCoupon ? appliedCoupon.name : null,
      couponDiscount,
      discountTotal: productDiscountTotal + couponDiscount,
      shippingFee,
      total: finalTotal,
      costTotal,
      currency: settings.currency || 'EGP',
    };

    const [createdOrder] = await Order.create([orderDoc], session ? { session } : {});

    // 9. Record coupon usage once
    if (appliedCoupon && couponDiscount > 0) {
      try {
        await recordCouponUsage({
          coupon: appliedCoupon,
          orderId: createdOrder.id,
          customerPhone: cleanedPhone,
          customerName: createdOrder.customerName,
          discountAmount: couponDiscount,
          orderTotal: finalTotal,
          session,
        });
      } catch (err) {
        if (!session) await restoreStockForItems(normalizedItems).catch(() => {});
        throw new AppError('تعذر تطبيق الكوبون، يرجى المحاولة مرة أخرى.', 409, 'COUPON_LIMIT_RACE');
      }
    }

    // 10. Clear purchased items from authenticated user's persisted cart (unless direct buy)
    if (user && !payload.isDirectBuy) {
      if (payload.removePurchasedFromCart) {
        const purchasedKeys = new Set(
          normalizedItems.map((i) => `${i.productId}::${i.variantKey}`)
        );
        const userCart = await Cart.findOne({ userId: user._id }).session(session || undefined);
        if (userCart) {
          userCart.items = userCart.items.filter(
            (ci) => !purchasedKeys.has(`${ci.productId}::${ci.variantKey || ci.variantId || 'default'}`)
          );
          await userCart.save(session ? { session } : {});
        }
      } else {
        await Cart.updateOne(
          { userId: user._id },
          { $set: { items: [] } },
          session ? { session } : {}
        );
      }
    }

    return createdOrder;
  };

  let createdOrder;
  if (canUseTransactions()) {
    const dbSession = await mongoose.startSession();
    try {
      await dbSession.withTransaction(async () => {
        createdOrder = await execute(dbSession);
      });
    } finally {
      await dbSession.endSession();
    }
  } else {
    createdOrder = await execute(null);
  }

  // Post-commit best-effort notifications
  createNotification({
    type: 'new_order',
    priority: 'high',
    title: 'طلب جديد عبر المتجر',
    message: `${createdOrder.customerName} أنشأ الطلب ${createdOrder.id} بقيمة ${createdOrder.total.toLocaleString('en-US')} جنيه.`,
    orderId: createdOrder.id,
  }).catch(() => {});

  sendOrderConfirmationEmail(createdOrder).catch(() => {});

  const payment = await initiatePayment(createdOrder, paymentProvider);
  const waMessage = formatOrderWhatsAppMessage(createdOrder, payload.lang || 'ar');
  const whatsappUrl = buildWhatsAppUrl(waMessage, settings.whatsappIntl);

  return { order: createdOrder, duplicate: false, payment, whatsappUrl };
}

export async function updateOrderStatusService({
  orderId,
  nextStatus,
  trackingNumber,
  shippingCarrier,
  adminNotes,
  actor = 'admin',
}) {
  const order = await Order.findOne({ id: orderId });
  if (!order) {
    throw new AppError('Order not found.', 404, 'ORDER_NOT_FOUND');
  }

  const settings = await getStoreSettings();
  const statusMeta = (settings.orderStatuses || []).find((s) => s.id === nextStatus);
  const prevStatus = order.status;
  let stockRestored = false;

  if (prevStatus !== nextStatus) {
    const shouldRestore = RESTOCK_STATUSES.has(nextStatus) && order.stockDeducted === true;
    if (shouldRestore) {
      await restoreStockForItems(order.items);
      order.stockDeducted = false;
      stockRestored = true;
    }

    order.status = nextStatus;
    if (COMPLETED_STATUSES.has(nextStatus)) {
      order.completedAt = order.completedAt || new Date();
      if (order.paymentProvider === 'cod' && order.paymentStatus === 'pending') {
        order.paymentStatus = 'paid';
      }
    } else if (RESTOCK_STATUSES.has(nextStatus)) {
      order.completedAt = null;
    }

    order.statusHistory.push({
      status: nextStatus,
      at: new Date(),
      by: actor,
    });
  }

  if (trackingNumber !== undefined) order.trackingNumber = stripHtml(trackingNumber);
  if (shippingCarrier !== undefined) order.shippingCarrier = stripHtml(shippingCarrier);
  if (adminNotes !== undefined) order.adminNotes = stripHtml(adminNotes);

  await order.save();

  if (prevStatus !== nextStatus) {
    const label = statusMeta?.arabicLabel || nextStatus;
    sendOrderStatusEmail(order, label).catch(() => {});
    const waMessage = formatOrderStatusWhatsAppMessage(order, label);
    const whatsappUrl = buildWhatsAppUrl(waMessage, order.customerPhone);
    return { order, prevStatus, stockRestored, whatsappUrl, statusLabel: label };
  }

  return { order, prevStatus, stockRestored: false, whatsappUrl: null, statusLabel: statusMeta?.arabicLabel || nextStatus };
}

export async function restoreOrderCoupon(orderId) {
  const order = await Order.findOne({ id: orderId });
  if (!order) throw new AppError('Order not found.', 404, 'ORDER_NOT_FOUND');
  if (!order.couponCode || order.couponUsageRestored) {
    return { order, restored: false };
  }
  await restoreCouponUsageForOrder(order);
  order.couponUsageRestored = true;
  await order.save();
  return { order, restored: true };
}
