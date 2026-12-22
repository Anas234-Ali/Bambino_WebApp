import crypto from 'crypto';
import { Category } from '../models/Category.js';
import { ROLES } from '../constants/index.js';
import { AppError } from '../utils/AppError.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { sendSuccess } from '../utils/response.js';
import { slugify } from '../utils/formatters.js';
import { sanitizeImageUrl, stripHtml } from '../utils/sanitize.js';
import { logAudit } from '../services/auditService.js';

export const listCategories = asyncHandler(async (req, res) => {
  const privileged = req.user && (req.user.role === ROLES.ADMIN || req.user.role === ROLES.STAFF);
  const filter = privileged && req.query.includeHidden === 'true' ? {} : { visible: true };
  const categories = await Category.find(filter).sort({ order: 1, createdAt: 1 });
  return sendSuccess(res, categories);
});

export const getCategory = asyncHandler(async (req, res) => {
  const key = String(req.params.id).trim();
  const category = await Category.findOne({ $or: [{ id: key }, { slug: key }] });
  if (!category) {
    throw new AppError('التصنيف غير موجود.', 404, 'CATEGORY_NOT_FOUND');
  }
  return sendSuccess(res, category);
});

export const createCategory = asyncHandler(async (req, res) => {
  const body = req.body;
  const id = body.id || `cat-${Date.now()}-${crypto.randomBytes(2).toString('hex')}`;
  const baseSlug = slugify(body.slug || body.nameEn || body.name);
  const exists = await Category.exists({ slug: baseSlug });
  const slug = exists ? `${baseSlug}-${crypto.randomBytes(2).toString('hex')}` : baseSlug;
  const count = await Category.countDocuments();

  const category = await Category.create({
    id,
    slug,
    name: stripHtml(body.name),
    nameEn: stripHtml(body.nameEn || ''),
    description: stripHtml(body.description || ''),
    descriptionEn: stripHtml(body.descriptionEn || ''),
    image: sanitizeImageUrl(body.image || ''),
    parentId: body.parentId || null,
    visible: body.visible !== false,
    order: body.order ?? count + 1,
  });

  await logAudit({ req, action: 'category.create', resource: 'Category', resourceId: category.id });
  return sendSuccess(res, category, 'تمت إضافة التصنيف بنجاح.', 201);
});

export const updateCategory = asyncHandler(async (req, res) => {
  const category = await Category.findOne({ id: req.params.id });
  if (!category) throw new AppError('التصنيف غير موجود.', 404, 'CATEGORY_NOT_FOUND');

  ['name', 'nameEn', 'description', 'descriptionEn'].forEach((f) => {
    if (req.body[f] !== undefined) category[f] = stripHtml(req.body[f]);
  });
  if (req.body.slug !== undefined) category.slug = slugify(req.body.slug);
  if (req.body.image !== undefined) category.image = sanitizeImageUrl(req.body.image);
  if (req.body.parentId !== undefined) category.parentId = req.body.parentId;
  if (req.body.visible !== undefined) category.visible = Boolean(req.body.visible);
  if (req.body.order !== undefined) category.order = Number(req.body.order);

  await category.save();
  await logAudit({ req, action: 'category.update', resource: 'Category', resourceId: category.id });
  return sendSuccess(res, category, 'تم تحديث التصنيف.');
});

export const deleteCategory = asyncHandler(async (req, res) => {
  const deleted = await Category.findOneAndDelete({ id: req.params.id });
  if (!deleted) throw new AppError('التصنيف غير موجود.', 404, 'CATEGORY_NOT_FOUND');
  await logAudit({ req, action: 'category.delete', resource: 'Category', resourceId: req.params.id });
  return sendSuccess(res, null, 'تم حذف التصنيف.');
});
