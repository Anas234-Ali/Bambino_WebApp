import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';
import { connectDatabase, disconnectDatabase } from '../config/database.js';
import { Category } from '../models/Category.js';
import { Product } from '../models/Product.js';
import { Coupon } from '../models/Coupon.js';
import { Review } from '../models/Review.js';
import { getStoreSettings } from '../services/settingsService.js';
import { slugify } from '../utils/formatters.js';
import { ensureInitialAdmin } from './createAdmin.js';

// Import authoritative catalog directly from the existing frontend data modules
import { INITIAL_CATEGORIES } from '../../../src/data/categories.js';
import { INITIAL_PRODUCTS } from '../../../src/data/products.js';
import { INITIAL_COUPONS } from '../../../src/data/coupons.js';
import { INITIAL_REVIEWS } from '../../../src/data/seedOrders.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.resolve(__dirname, '../../.env') });

export async function runSeed({ includeAdmin = true } = {}) {
  await getStoreSettings();

  for (const cat of INITIAL_CATEGORIES) {
    await Category.findOneAndUpdate(
      { id: cat.id },
      {
        $setOnInsert: {
          id: cat.id,
          slug: slugify(cat.nameEn || cat.name),
          name: cat.name,
          nameEn: cat.nameEn || '',
          description: cat.description || '',
          descriptionEn: cat.descriptionEn || '',
          image: cat.image || '',
          visible: cat.visible !== false,
          order: cat.order || 0,
        },
      },
      { upsert: true, new: true }
    );
  }

  for (const prod of INITIAL_PRODUCTS) {
    await Product.findOneAndUpdate(
      { id: prod.id },
      {
        $setOnInsert: {
          id: prod.id,
          slug: slugify(prod.nameEn || prod.name),
          sku: prod.id.toUpperCase(),
          name: prod.name,
          nameEn: prod.nameEn || '',
          description: prod.description || '',
          descriptionEn: prod.descriptionEn || '',
          categoryId: prod.categoryId,
          brand: prod.brand || 'Bambino',
          originalPrice: Number(prod.originalPrice || 0),
          discountedPrice: Number(prod.discountedPrice || 0),
          costPrice: Number(prod.costPrice || 0),
          stock: Number(prod.stock || 0),
          visible: prod.visible !== false,
          archived: Boolean(prod.archived),
          featured: Boolean(prod.featured),
          bestSeller: Boolean(prod.bestSeller),
          newArrival: Boolean(prod.newArrival),
          specialOffer: Boolean(prod.specialOffer),
          images: prod.images || [],
          variants: (prod.variants || []).map((v) => ({
            id: v.id,
            type: v.type || 'اللون',
            typeEn: v.typeEn || 'Color',
            label: v.label,
            labelEn: v.labelEn || v.label,
            colorHex: v.colorHex || '#FF1493',
            image: v.image || '',
            price: v.price ?? null,
            stock: Number(v.stock ?? prod.stock ?? 0),
            sku: v.sku || '',
          })),
        },
      },
      { upsert: true, new: true }
    );
  }

  for (const cpn of INITIAL_COUPONS) {
    await Coupon.findOneAndUpdate(
      { code: cpn.code.toUpperCase() },
      {
        $setOnInsert: {
          ...cpn,
          code: cpn.code.toUpperCase(),
          usageCount: 0,
          customerUsage: {},
          usageHistory: [],
        },
      },
      { upsert: true, new: true }
    );
  }

  for (const rev of INITIAL_REVIEWS) {
    await Review.findOneAndUpdate(
      { id: rev.id },
      {
        $setOnInsert: {
          id: rev.id,
          kind: 'gallery',
          image: rev.image,
          title: rev.title || '',
          active: rev.active !== false,
          approved: true,
          order: rev.order || 0,
        },
      },
      { upsert: true, new: true }
    );
  }

  if (includeAdmin) {
    await ensureInitialAdmin();
  }

  console.log(
    `[seed] Complete — categories: ${INITIAL_CATEGORIES.length}, products: ${INITIAL_PRODUCTS.length}, coupons: ${INITIAL_COUPONS.length}, reviews: ${INITIAL_REVIEWS.length}`
  );
}

const isDirectRun =
  process.argv[1] && path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url));

if (isDirectRun) {
  connectDatabase()
    .then(() => runSeed({ includeAdmin: true }))
    .then(() => disconnectDatabase())
    .then(() => process.exit(0))
    .catch((err) => {
      console.error('[seed] Error:', err.message);
      process.exit(1);
    });
}
