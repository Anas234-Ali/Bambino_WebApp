import crypto from 'crypto';
import { env } from '../config/env.js';
import { AppError } from '../utils/AppError.js';
import { safeEqual } from '../utils/formatters.js';

/**
 * Extensible Egyptian Payment Service Abstraction.
 * - COD ('cod') is fully active and operational.
 * - Online gateways ('paymob', 'paytabs') are cleanly scaffolded and return
 *   explicit configuration errors until provider credentials are supplied.
 * - NEVER returns fake payment success or stores card details/CVV.
 */
export function getAvailablePaymentMethods() {
  const paymobConfigured = Boolean(
    env.payments.paymob.apiKey &&
      env.payments.paymob.hmacSecret &&
      env.payments.paymob.integrationId &&
      env.payments.paymob.iframeId
  );
  const paytabsConfigured = Boolean(
    env.payments.paytabs.profileId && env.payments.paytabs.serverKey
  );

  return [
    {
      id: 'cod',
      nameAr: 'الدفع عند الاستلام (بعد التأكيد عبر واتساب)',
      nameEn: 'Cash on Delivery (confirmed via WhatsApp)',
      enabled: true,
      configured: true,
    },
    {
      id: 'paymob',
      nameAr: 'الدفع الإلكتروني (Paymob)',
      nameEn: 'Online Payment (Paymob)',
      enabled: paymobConfigured,
      configured: paymobConfigured,
    },
    {
      id: 'paytabs',
      nameAr: 'الدفع الإلكتروني (PayTabs)',
      nameEn: 'Online Payment (PayTabs)',
      enabled: paytabsConfigured,
      configured: paytabsConfigured,
    },
  ];
}

export function resolvePaymentLabel(provider = 'cod') {
  if (provider === 'paymob') return 'الدفع الإلكتروني (Paymob)';
  if (provider === 'paytabs') return 'الدفع الإلكتروني (PayTabs)';
  return 'الدفع عند الاستلام (بعد التأكيد عبر واتساب)';
}

export async function initiatePayment(order, provider = 'cod') {
  if (provider === 'cod') {
    return {
      provider: 'cod',
      status: 'pending',
      requiresRedirect: false,
      redirectUrl: null,
      orderId: order.id,
    };
  }

  const method = getAvailablePaymentMethods().find((m) => m.id === provider);
  if (!method || !method.configured) {
    throw new AppError(
      `Payment provider "${provider}" is not configured yet. Please use Cash on Delivery (COD) or configure provider credentials.`,
      503,
      'PAYMENT_PROVIDER_NOT_CONFIGURED'
    );
  }

  // Provider integration entry point when credentials are supplied
  throw new AppError(
    `Online payment initiation for "${provider}" requires live merchant activation.`,
    501,
    'PAYMENT_INIT_NOT_ENABLED'
  );
}

/**
 * Verifies Paymob webhook HMAC-SHA512 signature before trusting any payment callback.
 */
export function verifyPaymobHmac(payloadObj, receivedHmac) {
  const secret = env.payments.paymob.hmacSecret;
  if (!secret || !receivedHmac || !payloadObj) return false;

  const fields = [
    payloadObj.amount_cents,
    payloadObj.created_at,
    payloadObj.currency,
    payloadObj.error_occured,
    payloadObj.has_parent_transaction,
    payloadObj.id,
    payloadObj.integration_id,
    payloadObj.is_3d_secure,
    payloadObj.is_auth,
    payloadObj.is_capture,
    payloadObj.is_refunded,
    payloadObj.is_standalone_payment,
    payloadObj.is_voided,
    payloadObj.order?.id,
    payloadObj.owner,
    payloadObj.pending,
    payloadObj.source_data?.pan,
    payloadObj.source_data?.sub_type,
    payloadObj.source_data?.type,
    payloadObj.success,
  ];
  const concatenated = fields.map((v) => String(v ?? '')).join('');
  const computed = crypto.createHmac('sha512', secret).update(concatenated).digest('hex');
  return safeEqual(computed, receivedHmac);
}
