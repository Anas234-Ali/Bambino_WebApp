import mongoose from 'mongoose';

/**
 * Supports BOTH:
 * - kind: 'gallery' (authentic customer review screenshots shown on homepage & managed in /admin/reviews)
 * - kind: 'product' (verified/moderated text + star rating reviews on individual product pages)
 */
const reviewSchema = new mongoose.Schema(
  {
    id: { type: String, required: true, unique: true, index: true },
    kind: { type: String, enum: ['gallery', 'product'], default: 'product', index: true },
    productId: { type: String, default: null, index: true },
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    author: { type: String, trim: true, default: '', maxlength: 120 },
    rating: { type: Number, min: 1, max: 5, default: 5 },
    comment: { type: String, trim: true, default: '', maxlength: 1500 },
    // Gallery review screenshot fields
    image: { type: String, trim: true, default: '' },
    title: { type: String, trim: true, default: '', maxlength: 140 },
    active: { type: Boolean, default: true, index: true },
    approved: { type: Boolean, default: true, index: true },
    order: { type: Number, default: 0 },
  },
  {
    timestamps: true,
    toJSON: {
      transform(_doc, ret) {
        delete ret.__v;
        return ret;
      },
    },
  }
);

export const Review = mongoose.models.Review || mongoose.model('Review', reviewSchema);
