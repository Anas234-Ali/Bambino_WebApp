import { Wishlist } from '../models/Wishlist.js';
import { Product } from '../models/Product.js';
import { AppError } from '../utils/AppError.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { sendSuccess } from '../utils/response.js';

export const getWishlist = asyncHandler(async (req, res) => {
  const doc = await Wishlist.findOne({ userId: req.user._id });
  const productIds = doc?.productIds || [];
  const products = productIds.length
    ? await Product.find({ id: { $in: productIds }, visible: true, archived: { $ne: true } }).select('-costPrice')
    : [];
  return sendSuccess(res, { productIds, products });
});

export const addToWishlist = asyncHandler(async (req, res) => {
  const productId = String(req.body.productId || '').trim();
  if (!productId) throw new AppError('Product ID is required.', 400, 'VALIDATION_ERROR');
  const exists = await Product.exists({ id: productId, visible: true, archived: { $ne: true } });
  if (!exists) throw new AppError('المنتج غير موجود.', 404, 'PRODUCT_NOT_FOUND');

  const doc = await Wishlist.findOneAndUpdate(
    { userId: req.user._id },
    { $addToSet: { productIds: productId } },
    { new: true, upsert: true }
  );
  return sendSuccess(res, { productIds: doc.productIds }, 'تمت الإضافة إلى المفضلة.');
});

export const removeFromWishlist = asyncHandler(async (req, res) => {
  const doc = await Wishlist.findOneAndUpdate(
    { userId: req.user._id },
    { $pull: { productIds: req.params.productId } },
    { new: true }
  );
  return sendSuccess(res, { productIds: doc?.productIds || [] }, 'تمت الإزالة من المفضلة.');
});
