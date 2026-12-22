import { env } from '../config/env.js';
import { formatEgyptianIntl } from '../utils/formatters.js';
import { logger } from '../utils/logger.js';

export function isWhatsAppApiConfigured() {
  return Boolean(env.whatsappApi.token && env.whatsappApi.phoneNumberId);
}

export function buildWhatsAppUrl(message = '', phone = env.defaultWhatsappIntl) {
  const digits = formatEgyptianIntl(phone) || env.defaultWhatsappIntl;
  const base = `https://wa.me/${digits}`;
  return message ? `${base}?text=${encodeURIComponent(message)}` : base;
}

export function formatOrderWhatsAppMessage(order, lang = 'ar') {
  const isEn = lang === 'en';
  const currency = order.currency || 'EGP';
  const fmt = (n) => `${(Number(n) || 0).toLocaleString('en-US')} ${isEn ? currency : 'جنيه'}`;
  const items = Array.isArray(order.items) ? order.items : [];
  const lines = [];

  if (isEn) {
    lines.push('Hello,');
    lines.push('');
    lines.push(`I would like to confirm my order from ${env.appName}:`);
    lines.push('');
    lines.push(`Order #: ${order.id}`);
    lines.push(`Customer: ${order.customerName}`);
    lines.push(`Phone: ${order.customerPhone}`);
    if (order.customerAddress) lines.push(`Address: ${order.customerAddress}`);
    lines.push('');
    lines.push('ITEMS:');
    items.forEach((item, i) => {
      lines.push(
        `${i + 1}. ${item.name}${item.variantLabel ? ` (${item.variantLabel})` : ''} × ${item.quantity} = ${fmt(item.unitPrice * item.quantity)}`
      );
    });
    lines.push('');
    lines.push(`Subtotal: ${fmt(order.subtotal)}`);
    if (Number(order.couponDiscount) > 0) {
      lines.push(`Coupon (${order.couponCode}): -${fmt(order.couponDiscount)}`);
    }
    if (Number(order.shippingFee) > 0) lines.push(`Shipping: ${fmt(order.shippingFee)}`);
    lines.push(`Total: ${fmt(order.total)}`);
    lines.push(`Payment: ${order.paymentMethod}`);
  } else {
    lines.push('السلام عليكم،');
    lines.push('');
    lines.push(`أرغب في تأكيد طلبي من ${env.appName}:`);
    lines.push('');
    lines.push(`رقم الطلب: #${order.id}`);
    lines.push(`الاسم: ${order.customerName}`);
    lines.push(`الهاتف: ${order.customerPhone}`);
    if (order.customerAddress) lines.push(`العنوان: ${order.customerAddress}`);
    lines.push('');
    lines.push('المنتجات:');
    items.forEach((item, i) => {
      lines.push(
        `${i + 1}. ${item.name}${item.variantLabel ? ` (${item.variantLabel})` : ''} × ${item.quantity} = ${fmt(item.unitPrice * item.quantity)}`
      );
    });
    lines.push('');
    lines.push(`المجموع الفرعي: ${fmt(order.subtotal)}`);
    if (Number(order.couponDiscount) > 0) {
      lines.push(`خصم الكوبون (${order.couponCode}): -${fmt(order.couponDiscount)}`);
    }
    if (Number(order.shippingFee) > 0) lines.push(`الشحن: ${fmt(order.shippingFee)}`);
    lines.push(`الإجمالي النهائي: ${fmt(order.total)}`);
    lines.push(`طريقة الدفع: ${order.paymentMethod}`);
  }

  return lines.join('\n');
}

export function formatOrderStatusWhatsAppMessage(order, statusLabel = '') {
  const totalText = (Number(order?.total) || 0).toLocaleString('en-US');
  return [
    `مرحباً أ/ ${order?.customerName || ''}`,
    ``,
    `معاك فريق ${env.appName}.`,
    `حالة طلبك رقم #${order?.id || ''} تم تحديثها إلى: ${statusLabel || order?.status || ''}`,
    `إجمالي الطلب: ${totalText} جنيه`,
    `شكراً لاختيارك Bambino.`,
  ].join('\n');
}

/**
 * Attempts server-side WhatsApp Cloud API delivery ONLY when credentials exist.
 * Otherwise honestly returns mode: 'click_to_whatsapp' with a properly encoded wa.me URL.
 */
export async function dispatchWhatsAppMessage({ toPhone, message }) {
  const url = buildWhatsAppUrl(message, toPhone);
  const recipient = formatEgyptianIntl(toPhone);

  if (!isWhatsAppApiConfigured()) {
    return {
      sent: false,
      mode: 'click_to_whatsapp',
      url,
      message: 'WhatsApp Business API is not configured. Use the returned wa.me URL to send manually.',
    };
  }

  try {
    const endpoint = `https://graph.facebook.com/${env.whatsappApi.version}/${env.whatsappApi.phoneNumberId}/messages`;
    const res = await fetch(endpoint, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${env.whatsappApi.token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        messaging_product: 'whatsapp',
        to: recipient,
        type: 'text',
        text: { body: message },
      }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      logger.warn('WhatsApp API returned error', { status: res.status, error: data?.error?.message });
      return {
        sent: false,
        mode: 'api_error_fallback',
        url,
        error: data?.error?.message || 'WhatsApp API error',
      };
    }
    return {
      sent: true,
      mode: 'cloud_api',
      url,
      messageId: data?.messages?.[0]?.id || null,
    };
  } catch (err) {
    logger.warn('WhatsApp API request failed', { error: err.message });
    return {
      sent: false,
      mode: 'api_error_fallback',
      url,
      error: err.message,
    };
  }
}
