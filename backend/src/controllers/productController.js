import crypto from 'crypto';
import { Product } from '../models/Product.js';
import { ROLES } from '../constants/index.js';
import { AppError } from '../utils/AppError.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { parsePagination, sendPaginated, sendSuccess } from '../utils/response.js';
import { escapeRegex, slugify } from '../utils/formatters.js';
import { sanitizeImageUrl, stripHtml } from '../utils/sanitize.js';
import { logAudit } from '../services/auditService.js';

function isPrivilegedViewer(user) {
  return Boolean(user && (user.role === ROLES.ADMIN || user.role === ROLES.STAFF));
}

function formatPublicProduct(doc, privileged = false) {
  const obj = doc.toJSON ? doc.toJSON() : { ...doc };
  if (!privileged) {
    delete obj.costPrice;
  }
  return obj;
}

function normalizeVariants(rawVariants = []) {
  return rawVariants.map((v, idx) => ({
    id: v.id || `v-${Date.now()}-${idx}-${crypto.randomBytes(2).toString('hex')}`,
    type: stripHtml(v.type || 'اللون'),
    typeEn: stripHtml(v.typeEn || 'Color'),
    label: stripHtml(v.label),
    labelEn: stripHtml(v.labelEn || v.label),
    colorHex: String(v.colorHex || '#FF1493').slice(0, 20),
    image: sanitizeImageUrl(v.image || ''),
    price: null, // السعر موحد من المنتج نفسه
    stock: Math.max(0, Number.parseInt(v.stock, 10) || 0),
    sku: stripHtml(v.sku || ''),
  }));
}

export const listProducts = asyncHandler(async (req, res) => {
  const privileged = isPrivilegedViewer(req.user);
  const { page, limit, skip } = parsePagination(req.query, 50, 100);
  const filter = {};

  if (!privileged || req.query.includeHidden !== 'true') {
    filter.visible = true;
    filter.archived = { $ne: true };
  }

  if (req.query.category) filter.categoryId = String(req.query.category).trim();
  if (req.query.brand) filter.brand = new RegExp(`^${escapeRegex(String(req.query.brand).trim())}$`, 'i');
  if (req.query.featured === 'true') filter.featured = true;
  if (req.query.newArrival === 'true') filter.newArrival = true;
  if (req.query.specialOffer === 'true') filter.specialOffer = true;
  if (req.query.inStock === 'true') filter.stock = { $gt: 0 };

  if (req.query.minPrice != null || req.query.maxPrice != null) {
    const min = Number(req.query.minPrice);
    const max = Number(req.query.maxPrice);
    const priceCond = {};
    if (Number.isFinite(min) && min >= 0) priceCond.$gte = min;
    if (Number.isFinite(max) && max >= 0) priceCond.$lte = max;
    if (Object.keys(priceCond).length > 0) {
      filter.$or = [
        { discountedPrice: { ...priceCond, $gt: 0 } },
        { discountedPrice: { $in: [0, null] }, originalPrice: priceCond },
      ];
    }
  }

  if (req.query.q || req.query.search) {
    const q = escapeRegex(String(req.query.q || req.query.search).trim());
    if (q) {
      const rx = new RegExp(q, 'i');
      filter.$and = filter.$and || [];
      filter.$and.push({
        $or: [{ name: rx }, { nameEn: rx }, { description: rx }, { descriptionEn: rx }, { brand: rx }, { sku: rx }],
      });
    }
  }

  let sort = { createdAt: -1 };
  switch (req.query.sort) {
    case 'price_asc':
      sort = { discountedPrice: 1, originalPrice: 1 };
      break;
    case 'price_desc':
      sort = { originalPrice: -1 };
      break;
    case 'newest':
      sort = { createdAt: -1 };
      break;
    case 'rating':
      sort = { rating: -1, reviewCount: -1 };
      break;
    case 'stock_asc':
      sort = { stock: 1 };
      break;
    default:
      sort = { featured: -1, createdAt: -1 };
  }

  const [items, total] = await Promise.all([
    Product.find(filter).sort(sort).skip(skip).limit(limit),
    Product.countDocuments(filter),
  ]);

  return sendPaginated(
    res,
    items.map((p) => formatPublicProduct(p, privileged)),
    { page, limit, total }
  );
});

export const getProduct = asyncHandler(async (req, res) => {
  const privileged = isPrivilegedViewer(req.user);
  const idOrSlug = String(req.params.id).trim();
  const product = await Product.findOne({ $or: [{ id: idOrSlug }, { slug: idOrSlug }] });
  if (!product || (!privileged && (product.visible === false || product.archived === true))) {
    throw new AppError('المنتج غير موجود.', 404, 'PRODUCT_NOT_FOUND');
  }

  const related = await Product.find({
    id: { $ne: product.id },
    categoryId: product.categoryId,
    visible: true,
    archived: { $ne: true },
  })
    .limit(4)
    .sort({ featured: -1, createdAt: -1 });

  return sendSuccess(res, {
    product: formatPublicProduct(product, privileged),
    related: related.map((p) => formatPublicProduct(p, false)),
  });
});

export const createProduct = asyncHandler(async (req, res) => {
  const body = req.body;
  const prodId = body.id || `prod-${Date.now()}-${crypto.randomBytes(2).toString('hex')}`;
  const baseSlug = slugify(body.slug || body.nameEn || body.name);
  const slugExists = await Product.exists({ slug: baseSlug });
  const slug = slugExists ? `${baseSlug}-${crypto.randomBytes(2).toString('hex')}` : baseSlug;

  const images = (body.images || []).map(sanitizeImageUrl).filter(Boolean);
  const variants = normalizeVariants(body.variants || []);

  const doc = await Product.create({
    id: prodId,
    slug,
    sku: body.sku ? String(body.sku).trim().toUpperCase() : undefined,
    name: stripHtml(body.name),
    nameEn: stripHtml(body.nameEn || ''),
    description: stripHtml(body.description || ''),
    descriptionEn: stripHtml(body.descriptionEn || ''),
    categoryId: body.categoryId,
    brand: stripHtml(body.brand || 'Bambino'),
    originalPrice: Number(body.originalPrice),
    discountedPrice: Number(body.discountedPrice || 0),
    costPrice: Number(body.costPrice || 0),
    stock: Number(body.stock || 0),
    visible: body.visible !== false,
    archived: Boolean(body.archived),
    featured: Boolean(body.featured),
    bestSeller: Boolean(body.bestSeller),
    newArrival: Boolean(body.newArrival),
    specialOffer: Boolean(body.specialOffer),
    images,
    variants,
    attributes: body.attributes || {},
    seo: body.seo || {},
  });

  await logAudit({ req, action: 'product.create', resource: 'Product', resourceId: doc.id });
  return sendSuccess(res, doc.toJSON(), 'تمت إضافة المنتج بنجاح.', 201);
});

export const updateProduct = asyncHandler(async (req, res) => {
  const product = await Product.findOne({ id: req.params.id });
  if (!product) {
    throw new AppError('المنتج غير موجود.', 404, 'PRODUCT_NOT_FOUND');
  }

  const body = req.body;
  const textFields = ['name', 'nameEn', 'description', 'descriptionEn', 'brand'];
  textFields.forEach((f) => {
    if (body[f] !== undefined) product[f] = stripHtml(body[f]);
  });

  if (body.categoryId !== undefined) product.categoryId = body.categoryId;
  if (body.sku !== undefined) product.sku = body.sku ? String(body.sku).trim().toUpperCase() : undefined;
  if (body.slug !== undefined) product.slug = slugify(body.slug);
  if (body.originalPrice !== undefined) product.originalPrice = Number(body.originalPrice);
  if (body.discountedPrice !== undefined) product.discountedPrice = Number(body.discountedPrice || 0);
  if (body.costPrice !== undefined) product.costPrice = Number(body.costPrice || 0);
  if (body.stock !== undefined) product.stock = Math.max(0, Number.parseInt(body.stock, 10) || 0);

  ['visible', 'archived', 'featured', 'bestSeller', 'newArrival', 'specialOffer'].forEach((flag) => {
    if (body[flag] !== undefined) product[flag] = Boolean(body[flag]);
  });

  if (body.images !== undefined) {
    product.images = body.images.map(sanitizeImageUrl).filter(Boolean);
  }
  if (body.variants !== undefined) {
    product.variants = normalizeVariants(body.variants);
  }
  if (body.attributes !== undefined) {
    product.attributes = body.attributes;
  }
  if (body.seo !== undefined) {
    product.seo = { ...product.seo?.toObject?.(), ...body.seo };
  }

  await product.save();
  await logAudit({ req, action: 'product.update', resource: 'Product', resourceId: product.id });
  return sendSuccess(res, product.toJSON(), 'تم تحديث بيانات المنتج.');
});

export const duplicateProduct = asyncHandler(async (req, res) => {
  const target = await Product.findOne({ id: req.params.id });
  if (!target) throw new AppError('المنتج غير موجود.', 404, 'PRODUCT_NOT_FOUND');

  const copyId = `prod-${Date.now()}-${crypto.randomBytes(2).toString('hex')}`;
  const obj = target.toObject();
  delete obj._id;
  delete obj.createdAt;
  delete obj.updatedAt;
  delete obj.sku;

  const copy = await Product.create({
    ...obj,
    id: copyId,
    slug: `${obj.slug}-copy-${crypto.randomBytes(2).toString('hex')}`,
    name: `${obj.name} (نسخة)`,
    nameEn: obj.nameEn ? `${obj.nameEn} (Copy)` : '',
    visible: false,
    archived: false,
  });

  await logAudit({ req, action: 'product.duplicate', resource: 'Product', resourceId: copy.id });
  return sendSuccess(res, copy.toJSON(), 'تم نسخ المنتج كمسودة مخفية.', 201);
});

export const deleteProduct = asyncHandler(async (req, res) => {
  const product = await Product.findOne({ id: req.params.id });
  if (!product) throw new AppError('المنتج غير موجود.', 404, 'PRODUCT_NOT_FOUND');

  if (req.query.archive === 'true') {
    product.archived = true;
    product.visible = false;
    await product.save();
    await logAudit({ req, action: 'product.archive', resource: 'Product', resourceId: product.id });
    return sendSuccess(res, product.toJSON(), 'تم أرشفة المنتج.');
  }

  await Product.deleteOne({ id: req.params.id });
  await logAudit({ req, action: 'product.delete', resource: 'Product', resourceId: req.params.id });
  return sendSuccess(res, null, 'تم حذف المنتج.');
});
