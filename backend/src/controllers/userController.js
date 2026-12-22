import { Address } from '../models/Address.js';
import { RefreshToken } from '../models/RefreshToken.js';
import { AppError } from '../utils/AppError.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { sendSuccess } from '../utils/response.js';
import { normalizePhone } from '../utils/formatters.js';
import { stripHtml } from '../utils/sanitize.js';

export const getProfile = asyncHandler(async (req, res) => {
  const addresses = await Address.find({ userId: req.user._id }).sort({ isDefault: -1, createdAt: -1 });
  return sendSuccess(res, { user: req.user.toJSON(), addresses });
});

export const updateProfile = asyncHandler(async (req, res) => {
  if (req.body.fullName !== undefined) {
    req.user.fullName = stripHtml(req.body.fullName);
  }
  if (req.body.phone !== undefined) {
    req.user.phone = req.body.phone ? normalizePhone(req.body.phone) : '';
  }
  await req.user.save();
  return sendSuccess(res, { user: req.user.toJSON() }, 'تم تحديث بيانات الحساب بنجاح.');
});

export const listAddresses = asyncHandler(async (req, res) => {
  const addresses = await Address.find({ userId: req.user._id }).sort({ isDefault: -1, createdAt: -1 });
  return sendSuccess(res, addresses);
});

export const createAddress = asyncHandler(async (req, res) => {
  const data = {
    userId: req.user._id,
    label: stripHtml(req.body.label || 'المنزل'),
    recipientName: stripHtml(req.body.recipientName),
    phone: normalizePhone(req.body.phone),
    governorate: stripHtml(req.body.governorate),
    area: stripHtml(req.body.area),
    streetAddress: stripHtml(req.body.streetAddress),
    notes: stripHtml(req.body.notes || ''),
    isDefault: Boolean(req.body.isDefault),
  };

  if (data.isDefault) {
    await Address.updateMany({ userId: req.user._id }, { $set: { isDefault: false } });
  }
  const address = await Address.create(data);
  return sendSuccess(res, address, 'تمت إضافة العنوان بنجاح.', 201);
});

export const updateAddress = asyncHandler(async (req, res) => {
  // IDOR protection: strictly scoped by req.user._id
  const address = await Address.findOne({ _id: req.params.id, userId: req.user._id });
  if (!address) {
    throw new AppError('العنوان غير موجود.', 404, 'ADDRESS_NOT_FOUND');
  }

  if (req.body.isDefault) {
    await Address.updateMany({ userId: req.user._id, _id: { $ne: address._id } }, { $set: { isDefault: false } });
  }

  const fields = ['label', 'recipientName', 'governorate', 'area', 'streetAddress', 'notes'];
  fields.forEach((f) => {
    if (req.body[f] !== undefined) address[f] = stripHtml(req.body[f]);
  });
  if (req.body.phone !== undefined) address.phone = normalizePhone(req.body.phone);
  if (req.body.isDefault !== undefined) address.isDefault = Boolean(req.body.isDefault);

  await address.save();
  return sendSuccess(res, address, 'تم تحديث العنوان بنجاح.');
});

export const deleteAddress = asyncHandler(async (req, res) => {
  const deleted = await Address.findOneAndDelete({ _id: req.params.id, userId: req.user._id });
  if (!deleted) {
    throw new AppError('العنوان غير موجود.', 404, 'ADDRESS_NOT_FOUND');
  }
  return sendSuccess(res, null, 'تم حذف العنوان.');
});

export const listSessions = asyncHandler(async (req, res) => {
  const sessions = await RefreshToken.find({
    userId: req.user._id,
    revokedAt: null,
    expiresAt: { $gt: new Date() },
  })
    .select('family createdByIp userAgent createdAt expiresAt')
    .sort({ createdAt: -1 });
  return sendSuccess(res, sessions);
});

export const revokeSession = asyncHandler(async (req, res) => {
  const updated = await RefreshToken.updateMany(
    { userId: req.user._id, family: req.params.family, revokedAt: null },
    { $set: { revokedAt: new Date() } }
  );
  if (!updated.matchedCount) {
    throw new AppError('Session not found.', 404, 'SESSION_NOT_FOUND');
  }
  return sendSuccess(res, null, 'تم إنهاء الجلسة بنجاح.');
});
