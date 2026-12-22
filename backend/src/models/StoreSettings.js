import mongoose from 'mongoose';
import { DEFAULT_ORDER_STATUSES } from '../constants/index.js';

const orderStatusMetaSchema = new mongoose.Schema(
  {
    id: { type: String, required: true, trim: true },
    label: { type: String, required: true, trim: true },
    arabicLabel: { type: String, required: true, trim: true },
    color: { type: String, default: 'sky' },
  },
  { _id: false }
);

const storeSettingsSchema = new mongoose.Schema(
  {
    key: { type: String, required: true, unique: true, default: 'main' },
    storeName: { type: String, default: 'Bambino Baby Stroller', trim: true },
    whatsappIntl: { type: String, default: '201200987780', trim: true },
    facebookGroupUrl: { type: String, default: '', trim: true },
    showroomHours: { type: String, default: 'يومياً من 11:00 صباحاً حتى 10:00 مساءً', trim: true },
    showroomLocation: {
      type: String,
      default: 'القاهرة، مصر — التواصل والحجز المباشر عبر واتساب',
      trim: true,
    },
    contactEmail: { type: String, default: '', trim: true },
    currency: { type: String, default: 'EGP' },
    currencyLabel: { type: String, default: 'جنيه' },
    shippingFee: { type: Number, default: 0, min: 0 },
    freeShippingThreshold: { type: Number, default: 0, min: 0 },
    lowStockThreshold: { type: Number, default: 3, min: 1 },
    governorateShippingFees: { type: Map, of: Number, default: {} },
    allowGuestCheckout: { type: Boolean, default: true },
    orderStatuses: { type: [orderStatusMetaSchema], default: DEFAULT_ORDER_STATUSES },
  },
  {
    timestamps: true,
    toJSON: {
      transform(_doc, ret) {
        if (ret.governorateShippingFees instanceof Map) {
          ret.governorateShippingFees = Object.fromEntries(ret.governorateShippingFees.entries());
        }
        delete ret.__v;
        delete ret._id;
        return ret;
      },
    },
  }
);

export const StoreSettings =
  mongoose.models.StoreSettings || mongoose.model('StoreSettings', storeSettingsSchema);
