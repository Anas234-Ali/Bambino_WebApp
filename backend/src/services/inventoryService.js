import { Product } from '../models/Product.js';
import { AppError } from '../utils/AppError.js';
import { createNotification } from './notificationService.js';

/**
 * Atomically decrements stock for each ordered item.
 * If any item fails stock check, rolls back previous decrements when not inside a DB transaction.
 */
export async function decrementStockForItems(items, { session = null, lowStockThreshold = 3 } = {}) {
  const applied = [];

  try {
    for (const item of items) {
      const qty = Number(item.quantity || 0);
      if (qty <= 0) continue;

      let updated;
      if (item.variantId) {
        updated = await Product.findOneAndUpdate(
          {
            id: item.productId,
            visible: true,
            archived: { $ne: true },
            stock: { $gte: qty },
            variants: {
              $elemMatch: { id: item.variantId, stock: { $gte: qty } },
            },
          },
          {
            $inc: {
              stock: -qty,
              'variants.$.stock': -qty,
            },
          },
          { new: true, session: session || undefined }
        );
      } else {
        updated = await Product.findOneAndUpdate(
          {
            id: item.productId,
            visible: true,
            archived: { $ne: true },
            stock: { $gte: qty },
          },
          { $inc: { stock: -qty } },
          { new: true, session: session || undefined }
        );
      }

      if (!updated) {
        throw new AppError(
          `الكمية المطلوبة من "${item.name}" غير متوفرة حالياً بالمخزون.`,
          409,
          'INSUFFICIENT_STOCK',
          { productId: item.productId, variantId: item.variantId || null }
        );
      }

      applied.push({ item, productAfter: updated });
    }

    // Trigger low-stock alerts (best-effort, outside critical path failure)
    for (const { productAfter } of applied) {
      if (Number(productAfter.stock) <= lowStockThreshold) {
        createNotification({
          type: 'stock_alert',
          priority: productAfter.stock === 0 ? 'high' : 'medium',
          title: productAfter.stock === 0 ? 'نفاد مخزون منتج' : 'تنبيه انخفاض المخزون',
          message: `المنتج "${productAfter.name}" متبقي منه ${productAfter.stock} قطعة فقط.`,
          productId: productAfter.id,
        }).catch(() => {});
      }
    }

    return applied;
  } catch (err) {
    // Roll back manually when running on standalone MongoDB without transactions
    if (!session && applied.length > 0) {
      await restoreStockForItems(applied.map((a) => a.item)).catch(() => {});
    }
    throw err;
  }
}

export async function restoreStockForItems(items, { session = null } = {}) {
  for (const item of items) {
    const qty = Number(item.quantity || 0);
    if (qty <= 0) continue;

    if (item.variantId) {
      const res = await Product.findOneAndUpdate(
        { id: item.productId, 'variants.id': item.variantId },
        { $inc: { stock: qty, 'variants.$.stock': qty } },
        { new: true, session: session || undefined }
      );
      if (!res) {
        await Product.updateOne(
          { id: item.productId },
          { $inc: { stock: qty } },
          { session: session || undefined }
        );
      }
    } else {
      await Product.updateOne(
        { id: item.productId },
        { $inc: { stock: qty } },
        { session: session || undefined }
      );
    }
  }
}
