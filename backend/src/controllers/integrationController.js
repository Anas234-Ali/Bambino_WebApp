import { asyncHandler } from '../utils/asyncHandler.js';
import { sendSuccess } from '../utils/response.js';
import { AppError } from '../utils/AppError.js';
import { getAvailablePaymentMethods, verifyPaymobHmac } from '../services/paymentService.js';
import { Order } from '../models/Order.js';
import { persistUploadedImage } from '../middleware/upload.js';
import { isWhatsAppApiConfigured, dispatchWhatsAppMessage, formatOrderStatusWhatsAppMessage } from '../services/whatsappService.js';
import { getStoreSettings } from '../services/settingsService.js';

export const listPaymentMethods = asyncHandler(async (_req, res) => {
  return sendSuccess(res, getAvailablePaymentMethods());
});

export const paymobWebhook = asyncHandler(async (req, res) => {
  const hmac = req.query.hmac || req.headers['x-paymob-hmac'] || '';
  const obj = req.body?.obj;
  if (!verifyPaymobHmac(obj, hmac)) {
    throw new AppError('Invalid payment webhook signature.', 401, 'INVALID_SIGNATURE');
  }
  const orderRef = obj?.order?.merchant_order_id;
  if (orderRef) {
    const order = await Order.findOne({ id: orderRef });
    if (order && order.paymentStatus !== 'paid') {
      order.paymentStatus = obj.success === true ? 'paid' : 'failed';
      order.paymentReference = String(obj.id || '');
      await order.save();
    }
  }
  return sendSuccess(res, { received: true });
});

export const paytabsWebhook = asyncHandler(async (_req, _res) => {
  throw new AppError('PayTabs webhook is not configured yet.', 503, 'PAYMENT_PROVIDER_NOT_CONFIGURED');
});

export const uploadSingleImage = asyncHandler(async (req, res) => {
  if (!req.file) throw new AppError('يرجى اختيار صورة للرفع.', 400, 'NO_FILE');
  const folder = String(req.query.folder || 'products');
  const saved = await persistUploadedImage(req.file, folder);
  return sendSuccess(res, saved, 'تم رفع الصورة بنجاح.', 201);
});

export const uploadMultipleImages = asyncHandler(async (req, res) => {
  const files = req.files || [];
  if (!files.length) throw new AppError('يرجى اختيار صورة واحدة على الأقل.', 400, 'NO_FILE');
  const folder = String(req.query.folder || 'products');
  const saved = await Promise.all(files.map((f) => persistUploadedImage(f, folder)));
  return sendSuccess(res, saved, 'تم رفع الصور بنجاح.', 201);
});

export const getWhatsAppStatus = asyncHandler(async (_req, res) => {
  const configured = isWhatsAppApiConfigured();
  return sendSuccess(res, {
    configured,
    mode: configured ? 'cloud_api' : 'click_to_whatsapp',
  });
});

export const sendOrderWhatsAppUpdate = asyncHandler(async (req, res) => {
  const order = await Order.findOne({ id: req.params.id });
  if (!order) throw new AppError('الطلب غير موجود.', 404, 'ORDER_NOT_FOUND');
  const settings = await getStoreSettings();
  const statusMeta = (settings.orderStatuses || []).find((s) => s.id === order.status);
  const message =
    req.body?.message || formatOrderStatusWhatsAppMessage(order, statusMeta?.arabicLabel || order.status);
  const result = await dispatchWhatsAppMessage({ toPhone: order.customerPhone, message });
  return sendSuccess(res, result);
});
