import mongoose from 'mongoose';
import { PAYMENT_METHODS, PAYMENT_STATUSES } from '../constants/index.js';

const orderItemSchema = new mongoose.Schema(
  {
    productId: { type: String, required: true },
    categoryId: { type: String, default: null },
    variantKey: { type: String, default: 'default' },
    variantId: { type: String, default: null },
    name: { type: String, required: true },
    nameEn: { type: String, default: '' },
    image: { type: String, default: '' },
    variantLabel: { type: String, default: null },
    quantity: { type: Number, required: true, min: 1 },
    unitPrice: { type: Number, required: true, min: 0 },
    originalPrice: { type: Number, required: true, min: 0 },
    costPrice: { type: Number, default: 0, min: 0 },
  },
  { _id: false }
);

const statusHistorySchema = new mongoose.Schema(
  {
    status: { type: String, required: true },
    at: { type: Date, default: Date.now },
    by: { type: String, default: 'system' },
    note: { type: String, default: '' },
  },
  { _id: false }
);

const statusNotificationSchema = new mongoose.Schema(
  {
    prevStatus: { type: String },
    newStatus: { type: String },
    at: { type: Date, default: Date.now },
    openedWhatsApp: { type: Boolean, default: false },
    channel: { type: String, default: 'whatsapp' },
  },
  { _id: false }
);

const orderSchema = new mongoose.Schema(
  {
    id: { type: String, required: true, unique: true, index: true, trim: true }, // Order Number e.g. BMB-261222-1234A
    customerUserId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null, index: true },
    customerId: { type: String, required: true, index: true },
    guestTokenHash: { type: String, default: null, select: false, index: true },
    idempotencyKey: { type: String, unique: true, sparse: true, select: false },
    customerName: { type: String, required: true, trim: true },
    customerPhone: { type: String, required: true, trim: true, index: true },
    customerEmail: { type: String, trim: true, lowercase: true, default: '' },
    customerGovernorate: { type: String, trim: true, default: '' },
    customerArea: { type: String, trim: true, default: '' },
    customerAddress: { type: String, trim: true, default: '' },
    rawAddress: { type: String, trim: true, default: '' },
    paymentMethod: { type: String, default: 'الدفع عند الاستلام (بعد التأكيد عبر واتساب)' },
    paymentProvider: { type: String, enum: PAYMENT_METHODS, default: 'cod' },
    paymentStatus: { type: String, enum: PAYMENT_STATUSES, default: 'pending', index: true },
    paymentReference: { type: String, default: null },
    status: { type: String, default: 'pending_whatsapp', index: true },
    trackingNumber: { type: String, trim: true, default: '' },
    shippingCarrier: { type: String, trim: true, default: '' },
    stockDeducted: { type: Boolean, default: true },
    couponUsageRestored: { type: Boolean, default: false },
    isDirectBuy: { type: Boolean, default: false },
    statusHistory: { type: [statusHistorySchema], default: [] },
    statusNotifications: { type: [statusNotificationSchema], default: [] },
    completedAt: { type: Date, default: null },
    notes: { type: String, default: '', maxlength: 2000 },
    adminNotes: { type: String, default: '', maxlength: 2000 },
    items: { type: [orderItemSchema], required: true },
    subtotal: { type: Number, required: true, min: 0 },
    itemsSubtotal: { type: Number, required: true, min: 0 },
    productDiscountTotal: { type: Number, default: 0, min: 0 },
    couponCode: { type: String, default: null },
    couponName: { type: String, default: null },
    couponDiscount: { type: Number, default: 0, min: 0 },
    discountTotal: { type: Number, default: 0, min: 0 },
    shippingFee: { type: Number, default: 0, min: 0 },
    total: { type: Number, required: true, min: 0 },
    costTotal: { type: Number, default: 0, min: 0 },
    currency: { type: String, default: 'EGP' },
  },
  {
    timestamps: true,
    toJSON: {
      transform(_doc, ret) {
        delete ret.__v;
        delete ret.guestTokenHash;
        delete ret.idempotencyKey;
        return ret;
      },
    },
  }
);

orderSchema.index({ createdAt: -1 });
orderSchema.index({ status: 1, createdAt: -1 });
orderSchema.index({ customerUserId: 1, createdAt: -1 });

export const Order = mongoose.models.Order || mongoose.model('Order', orderSchema);
