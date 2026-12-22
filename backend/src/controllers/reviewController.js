import crypto from 'crypto';
import { Review } from '../models/Review.js';
import { Product } from '../models/Product.js';
import { ROLES } from '../constants/index.js';
import { AppError } from '../utils/AppError.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { sendSuccess } from '../utils/response.js';
import { sanitizeImageUrl, stripHtml } from '../utils/sanitize.js';

async function recomputeProductRating(productId) {
  const stats = await Review.aggregate([
    { $match: { kind: 'product', productId, approved: true } },
    { $group: { _id: '$productId', avg: { $avg: '$rating' }, count: { $sum: 1 } } },
  ]);
  const avg = stats[0]?.avg ? Number(stats[0].avg.toFixed(1)) : 5;
  const count = stats[0]?.count || 0;
  await Product.updateOne({ id: productId }, { $set: { rating: avg, reviewCount: count } });
}

export const listGalleryReviews = asyncHandler(async (req, res) => {
  const privileged = req.user && (req.user.role === ROLES.ADMIN || req.user.role === ROLES.STAFF);
  const filter = { kind: 'gallery' };
  if (!privileged || req.query.includeHidden !== 'true') {
    filter.active = true;
  }
  const items = await Review.find(filter).sort({ order: 1, createdAt: 1 });
  return sendSuccess(res, items);
});

export const createGalleryReview = asyncHandler(async (req, res) => {
  const count = await Review.countDocuments({ kind: 'gallery' });
  const image = sanitizeImageUrl(req.body.image);
  if (!image) throw new AppError('رابط أو محتوى الصورة غير صالح.', 400, 'INVALID_IMAGE');

  const review = await Review.create({
    id: `review-${Date.now()}-${crypto.randomBytes(2).toString('hex')}`,
    kind: 'gallery',
    image,
    title: stripHtml(req.body.title || ''),
    active: req.body.active !== false,
    approved: true,
    order: req.body.order ?? count + 1,
  });
  return sendSuccess(res, review, 'تمت إضافة صورة التقييم.', 201);
});

export const updateGalleryReview = asyncHandler(async (req, res) => {
  const review = await Review.findOne({ id: req.params.id });
  if (!review) throw new AppError('التقييم غير موجود.', 404, 'REVIEW_NOT_FOUND');

  if (req.body.title !== undefined) review.title = stripHtml(req.body.title);
  if (req.body.active !== undefined) review.active = Boolean(req.body.active);
  if (req.body.approved !== undefined) review.approved = Boolean(req.body.approved);
  if (req.body.order !== undefined) review.order = Number(req.body.order);
  await review.save();

  if (review.kind === 'product' && review.productId) {
    await recomputeProductRating(review.productId);
  }
  return sendSuccess(res, review, 'تم تحديث التقييم.');
});

export const deleteReview = asyncHandler(async (req, res) => {
  const review = await Review.findOneAndDelete({ id: req.params.id });
  if (!review) throw new AppError('التقييم غير موجود.', 404, 'REVIEW_NOT_FOUND');
  if (review.kind === 'product' && review.productId) {
    await recomputeProductRating(review.productId);
  }
  return sendSuccess(res, null, 'تم حذف التقييم.');
});

export const listProductReviews = asyncHandler(async (req, res) => {
  const reviews = await Review.find({
    kind: 'product',
    productId: req.params.id,
    approved: true,
  }).sort({ createdAt: -1 });
  return sendSuccess(res, reviews);
});

export const createProductReview = asyncHandler(async (req, res) => {
  const prod = await Product.findOne({ id: req.params.id, visible: true, archived: { $ne: true } });
  if (!prod) throw new AppError('المنتج غير موجود.', 404, 'PRODUCT_NOT_FOUND');

  const author = stripHtml(req.body.author || req.user?.fullName || '');
  if (!author || author.length < 2) {
    throw new AppError('يرجى إدخال اسمك.', 400, 'VALIDATION_ERROR');
  }

  const review = await Review.create({
    id: `rev-${Date.now()}-${crypto.randomBytes(2).toString('hex')}`,
    kind: 'product',
    productId: prod.id,
    userId: req.user?._id || null,
    author,
    rating: Math.max(1, Math.min(5, Number(req.body.rating) || 5)),
    comment: stripHtml(req.body.comment),
    active: true,
    approved: true,
  });

  await recomputeProductRating(prod.id);
  return sendSuccess(res, review, 'شكراً لمشاركة تقييمك! تم نشر رأيك بنجاح.', 201);
});
