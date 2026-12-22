import { StoreSettings } from '../models/StoreSettings.js';
import { DEFAULT_ORDER_STATUSES } from '../constants/index.js';
import { env } from '../config/env.js';

export async function getStoreSettings() {
  let doc = await StoreSettings.findOne({ key: 'main' });
  if (!doc) {
    doc = await StoreSettings.create({
      key: 'main',
      storeName: env.appName,
      whatsappIntl: env.defaultWhatsappIntl,
      currency: env.defaultCurrency,
      currencyLabel: 'جنيه',
      shippingFee: env.defaultShippingFee,
      freeShippingThreshold: env.freeShippingThreshold,
      lowStockThreshold: env.lowStockThreshold,
      orderStatuses: DEFAULT_ORDER_STATUSES,
    });
  }
  return doc;
}

export function calculateShippingFee(settings, governorate = '', subtotalAfterDiscount = 0) {
  const freeThreshold = Number(settings?.freeShippingThreshold || 0);
  if (freeThreshold > 0 && subtotalAfterDiscount >= freeThreshold) {
    return 0;
  }
  const govFees = settings?.governorateShippingFees;
  if (governorate && govFees) {
    const val = govFees instanceof Map ? govFees.get(governorate) : govFees[governorate];
    if (val != null && Number.isFinite(Number(val)) && Number(val) >= 0) {
      return Number(val);
    }
  }
  return Math.max(0, Number(settings?.shippingFee || 0));
}
