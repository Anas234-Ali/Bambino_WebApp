import mongoose from 'mongoose';

const usageHistorySchema = new mongoose.Schema(
  {
    orderId: { type: String, required: true },
    customerPhone: { type: String, default: '' },
    customerName: { type: String, default: '' },
    usedAt: { type: Date, default: Date.now },
    discountAmount: { type: Number, default: 0 },
    orderTotal: { type: Number, default: 0 },
    restored: { type: Boolean, default: false },
  },
  { _id: false }
);

const couponSchema = new mongoose.Schema(
  {
    id: { type: String, required: true, unique: true, index: true },
    name: { type: String, required: true, trim: true, maxlength: 140 },
    code: { type: String, required: true, unique: true, uppercase: true, trim: true, index: true },
    description: { type: String, trim: true, default: '', maxlength: 500 },
    discountType: { type: String, enum: ['percentage', 'fixed'], required: true },
    discountValue: { type: Number, required: true, min: 0 },
    minOrderAmount: { type: Number, default: 0, min: 0 },
    maxOrderAmount: { type: Number, default: null },
    maxDiscountAmount: { type: Number, default: null },
    startDate: { type: String, default: '' },
    expirationDate: { type: String, default: '' },
    active: { type: Boolean, default: true, index: true },
    visibility: { type: String, enum: ['hidden', 'public'], default: 'hidden' },
    combinable: { type: Boolean, default: false },
    maxTotalUses: { type: Number, default: null },
    maxUsesPerCustomer: { type: Number, default: null },
    firstOrderOnly: { type: Boolean, default: false },
    allowedCustomers: { type: [String], default: [] },
    applicableCategories: { type: [String], default: [] },
    applicableProducts: { type: [String], default: [] },
    usageCount: { type: Number, default: 0, min: 0 },
    customerUsage: { type: Map, of: Number, default: {} },
    usageHistory: { type: [usageHistorySchema], default: [] },
  },
  {
    timestamps: true,
    toJSON: {
      transform(_doc, ret) {
        if (ret.customerUsage instanceof Map) {
          ret.customerUsage = Object.fromEntries(ret.customerUsage.entries());
        }
        delete ret.__v;
        return ret;
      },
    },
  }
);

export const Coupon = mongoose.models.Coupon || mongoose.model('Coupon', couponSchema);
