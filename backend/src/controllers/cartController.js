import { Cart } from '../models/Cart.js';
import { Product } from '../models/Product.js';
import { AppError } from '../utils/AppError.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { sendSuccess } from '../utils/response.js';
import { getEffectivePrice } from '../utils/formatters.js';

/**
 * Hydrates persisted cart items with live authoritative product prices & stock from MongoDB.
 */
async function hydrateCartItems(rawItems = []) {
  if (!rawItems.length) return [];
  const productIds = [...new Set(rawItems.map((i) => i.productId))];
  const products = await Product.find({ id: { $in: productIds } });
  const prodMap = new Map(products.map((p) => [p.id, p]));

  const hydrated = [];
  for (const item of rawItems) {
    const prod = prodMap.get(item.productId);
    if (!prod || prod.visible === false || prod.archived === true) continue;
    const variant = item.variantId
      ? (prod.variants || []).find((v) => v.id === item.variantId)
      : null;
    const maxStock = variant
      ? Math.min(Number(variant.stock ?? 0), Number(prod.stock ?? 0))
      : Number(prod.stock ?? 0);
    if (maxStock <= 0) continue;

    const unitPrice = getEffectivePrice(prod, variant);
    hydrated.push({
      productId: prod.id,
      categoryId: prod.categoryId,
      variantKey: variant?.id || item.variantKey || 'default',
      variantId: variant?.id || null,
      variantLabel: variant?.label || null,
      name: prod.name,
      nameEn: prod.nameEn || '',
      image: variant?.image || prod.images?.[0] || '',
      originalPrice: Math.max(Number(prod.originalPrice || unitPrice), unitPrice),
      unitPrice,
      quantity: Math.min(Math.max(1, Number(item.quantity) || 1), maxStock),
      maxStock,
    });
  }
  return hydrated;
}

export const getCart = asyncHandler(async (req, res) => {
  const cart = await Cart.findOne({ userId: req.user._id });
  const items = await hydrateCartItems(cart?.items || []);
  return sendSuccess(res, { items });
});

export const addCartItem = asyncHandler(async (req, res) => {
  const { productId, variantId, variantKey, quantity } = req.body;
  const prod = await Product.findOne({ id: productId, visible: true, archived: { $ne: true } });
  if (!prod) throw new AppError('المنتج غير متاح حالياً.', 404, 'PRODUCT_NOT_FOUND');

  const variant = variantId ? (prod.variants || []).find((v) => v.id === variantId) : null;
  if (variantId && !variant) throw new AppError('الخيار المحدد غير متوفر.', 404, 'VARIANT_NOT_FOUND');

  const maxStock = variant
    ? Math.min(Number(variant.stock ?? 0), Number(prod.stock ?? 0))
    : Number(prod.stock ?? 0);
  if (maxStock <= 0) throw new AppError('هذا المنتج غير متوفر حالياً بالمخزون.', 409, 'OUT_OF_STOCK');

  const key = variant?.id || variantKey || 'default';
  let cart = await Cart.findOne({ userId: req.user._id });
  if (!cart) {
    cart = new Cart({ userId: req.user._id, items: [] });
  }

  const idx = cart.items.findIndex((i) => i.productId === prod.id && (i.variantKey || 'default') === key);
  if (idx > -1) {
    cart.items[idx].quantity = Math.min(cart.items[idx].quantity + quantity, maxStock);
  } else {
    cart.items.push({
      productId: prod.id,
      variantId: variant?.id || null,
      variantKey: key,
      quantity: Math.min(quantity, maxStock),
    });
  }

  await cart.save();
  const items = await hydrateCartItems(cart.items);
  return sendSuccess(res, { items }, 'تمت إضافة المنتج للسلة.');
});

export const updateCartItem = asyncHandler(async (req, res) => {
  const { productId, variantKey } = req.params;
  const qty = Number(req.body.quantity);
  const cart = await Cart.findOne({ userId: req.user._id });
  if (!cart) return sendSuccess(res, { items: [] });

  if (qty <= 0) {
    cart.items = cart.items.filter(
      (i) => !(i.productId === productId && (i.variantKey || 'default') === variantKey)
    );
  } else {
    const prod = await Product.findOne({ id: productId });
    const item = cart.items.find(
      (i) => i.productId === productId && (i.variantKey || 'default') === variantKey
    );
    if (!item || !prod) throw new AppError('العنصر غير موجود في السلة.', 404, 'CART_ITEM_NOT_FOUND');

    const variant = item.variantId ? (prod.variants || []).find((v) => v.id === item.variantId) : null;
    const maxStock = variant
      ? Math.min(Number(variant.stock ?? 0), Number(prod.stock ?? 0))
      : Number(prod.stock ?? 0);
    item.quantity = Math.min(qty, Math.max(1, maxStock));
  }

  await cart.save();
  const items = await hydrateCartItems(cart.items);
  return sendSuccess(res, { items });
});

export const removeCartItem = asyncHandler(async (req, res) => {
  const { productId, variantKey } = req.params;
  const cart = await Cart.findOne({ userId: req.user._id });
  if (cart) {
    cart.items = cart.items.filter(
      (i) => !(i.productId === productId && (i.variantKey || 'default') === variantKey)
    );
    await cart.save();
  }
  const items = await hydrateCartItems(cart?.items || []);
  return sendSuccess(res, { items }, 'تم حذف المنتج من السلة.');
});

export const syncGuestCart = asyncHandler(async (req, res) => {
  const incoming = Array.isArray(req.body.items) ? req.body.items : [];
  let cart = await Cart.findOne({ userId: req.user._id });
  if (!cart) {
    cart = new Cart({ userId: req.user._id, items: [] });
  }

  // Merge without duplicates by productId::variantKey
  const merged = new Map();
  for (const existing of cart.items) {
    const key = `${existing.productId}::${existing.variantKey || existing.variantId || 'default'}`;
    merged.set(key, {
      productId: existing.productId,
      variantId: existing.variantId || null,
      variantKey: existing.variantKey || existing.variantId || 'default',
      quantity: Number(existing.quantity) || 1,
    });
  }
  for (const g of incoming) {
    const vk = g.variantId || g.variantKey || 'default';
    const key = `${g.productId}::${vk}`;
    if (merged.has(key)) {
      merged.get(key).quantity = Math.min(99, Math.max(merged.get(key).quantity, Number(g.quantity) || 1));
    } else {
      merged.set(key, {
        productId: g.productId,
        variantId: g.variantId || null,
        variantKey: vk,
        quantity: Math.min(99, Math.max(1, Number(g.quantity) || 1)),
      });
    }
  }

  const hydrated = await hydrateCartItems(Array.from(merged.values()));
  cart.items = hydrated.map((h) => ({
    productId: h.productId,
    variantId: h.variantId,
    variantKey: h.variantKey,
    quantity: h.quantity,
  }));
  await cart.save();

  return sendSuccess(res, { items: hydrated }, 'تمت مزامنة السلة بنجاح.');
});

export const clearCart = asyncHandler(async (req, res) => {
  await Cart.updateOne({ userId: req.user._id }, { $set: { items: [] } }, { upsert: true });
  return sendSuccess(res, { items: [] }, 'تم تفريغ السلة.');
});
