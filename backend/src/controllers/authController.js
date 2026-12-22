import { User } from '../models/User.js';
import { ROLES, COOKIE_NAMES } from '../constants/index.js';
import { env } from '../config/env.js';
import { AppError } from '../utils/AppError.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { sendSuccess } from '../utils/response.js';
import { normalizePhone, randomToken, sha256 } from '../utils/formatters.js';
import { stripHtml } from '../utils/sanitize.js';
import {
  clearAuthCookies,
  issueRefreshToken,
  revokeAllUserSessions,
  revokeRefreshToken,
  rotateRefreshToken,
  setAuthCookies,
  signAccessToken,
} from '../services/authService.js';
import { issueCsrfCookie } from '../middleware/security.js';
import { sendPasswordResetEmail, sendWelcomeEmail } from '../services/emailService.js';
import { logAudit } from '../services/auditService.js';

const MAX_FAILED_ATTEMPTS = 5;
const LOCK_DURATION_MS = 15 * 60 * 1000;

export const register = asyncHandler(async (req, res) => {
  const { fullName, email, phone, password } = req.body;
  const cleanEmail = email.toLowerCase().trim();
  const cleanPhone = phone ? normalizePhone(phone) : '';

  const exists = await User.exists({ email: cleanEmail });
  if (exists) {
    throw new AppError('هذا البريد الإلكتروني مسجل بالفعل.', 409, 'EMAIL_EXISTS');
  }

  // SECURITY: Public registration ALWAYS creates a customer account — never admin/staff!
  const passwordHash = await User.hashPassword(password);
  const user = await User.create({
    fullName: stripHtml(fullName),
    email: cleanEmail,
    phone: cleanPhone,
    passwordHash,
    role: ROLES.CUSTOMER,
    permissions: [],
    status: 'active',
  });

  const accessToken = signAccessToken(user);
  const refresh = await issueRefreshToken({ user, req });
  setAuthCookies(res, { accessToken, refreshToken: refresh.rawToken, refreshTtlMs: refresh.ttlMs });
  const csrfToken = issueCsrfCookie(res);

  sendWelcomeEmail(user).catch(() => {});
  await logAudit({ req, actor: user, action: 'auth.register', resource: 'User', resourceId: user._id });

  return sendSuccess(
    res,
    { user: user.toJSON(), accessToken, csrfToken },
    'تم إنشاء الحساب بنجاح.',
    201
  );
});

export const login = asyncHandler(async (req, res) => {
  const rawIdentifier = String(req.body.identifier || req.body.email || req.body.username || '')
    .trim()
    .toLowerCase();
  const password = String(req.body.password || '');

  const user = await User.findOne({
    $or: [{ email: rawIdentifier }, { username: rawIdentifier }],
  }).select('+passwordHash +failedLoginAttempts +lockUntil');

  // Generic error message prevents account enumeration
  const invalidMsg = 'بيانات الدخول غير صحيحة.';
  if (!user) {
    await logAudit({
      req,
      action: 'auth.login_failed',
      resource: 'User',
      status: 'failure',
      metadata: { reason: 'not_found' },
    });
    throw new AppError(invalidMsg, 401, 'INVALID_CREDENTIALS');
  }

  if (user.status !== 'active') {
    throw new AppError('هذا الحساب غير نشط حالياً. يرجى التواصل مع الإدارة.', 403, 'ACCOUNT_INACTIVE');
  }

  if (user.lockUntil && user.lockUntil > new Date()) {
    throw new AppError(
      'تم قفل الحساب مؤقتاً بسبب محاولات دخول متكررة خاطئة. حاول بعد 15 دقيقة.',
      423,
      'ACCOUNT_LOCKED'
    );
  }

  const matched = await user.comparePassword(password);
  if (!matched) {
    user.failedLoginAttempts = Number(user.failedLoginAttempts || 0) + 1;
    if (user.failedLoginAttempts >= MAX_FAILED_ATTEMPTS) {
      user.lockUntil = new Date(Date.now() + LOCK_DURATION_MS);
      user.failedLoginAttempts = 0;
    }
    await user.save();
    await logAudit({
      req,
      actor: user,
      action: 'auth.login_failed',
      resource: 'User',
      resourceId: user._id,
      status: 'failure',
    });
    throw new AppError(invalidMsg, 401, 'INVALID_CREDENTIALS');
  }

  user.failedLoginAttempts = 0;
  user.lockUntil = null;
  user.lastLoginAt = new Date();
  await user.save();

  const accessToken = signAccessToken(user);
  const refresh = await issueRefreshToken({ user, req });
  setAuthCookies(res, { accessToken, refreshToken: refresh.rawToken, refreshTtlMs: refresh.ttlMs });
  const csrfToken = issueCsrfCookie(res);

  await logAudit({ req, actor: user, action: 'auth.login', resource: 'User', resourceId: user._id });

  return sendSuccess(res, { user: user.toJSON(), accessToken, csrfToken }, 'تم تسجيل الدخول بنجاح.');
});

export const refresh = asyncHandler(async (req, res) => {
  const rawToken = req.cookies?.[COOKIE_NAMES.REFRESH] || req.body?.refreshToken;
  const rotated = await rotateRefreshToken(rawToken, req);
  const user = await User.findById(rotated.userId);
  if (!user || user.status !== 'active') {
    await revokeAllUserSessions(rotated.userId);
    clearAuthCookies(res);
    throw new AppError('Account is inactive or unavailable.', 401, 'ACCOUNT_INACTIVE');
  }

  const accessToken = signAccessToken(user);
  setAuthCookies(res, { accessToken, refreshToken: rotated.rawToken, refreshTtlMs: rotated.ttlMs });
  const csrfToken = issueCsrfCookie(res);

  return sendSuccess(res, { user: user.toJSON(), accessToken, csrfToken }, 'Session refreshed.');
});

export const logout = asyncHandler(async (req, res) => {
  const rawToken = req.cookies?.[COOKIE_NAMES.REFRESH] || req.body?.refreshToken;
  if (rawToken) {
    await revokeRefreshToken(rawToken);
  }
  clearAuthCookies(res);
  if (req.user) {
    await logAudit({ req, actor: req.user, action: 'auth.logout', resource: 'User', resourceId: req.user._id });
  }
  return sendSuccess(res, null, 'تم تسجيل الخروج بنجاح.');
});

export const logoutAll = asyncHandler(async (req, res) => {
  await revokeAllUserSessions(req.user._id);
  clearAuthCookies(res);
  await logAudit({ req, actor: req.user, action: 'auth.logout_all', resource: 'User', resourceId: req.user._id });
  return sendSuccess(res, null, 'تم تسجيل الخروج من جميع الأجهزة.');
});

export const me = asyncHandler(async (req, res) => {
  const csrfToken = req.cookies?.[COOKIE_NAMES.CSRF] || issueCsrfCookie(res);
  return sendSuccess(res, { user: req.user.toJSON(), csrfToken }, 'Authenticated user.');
});

export const getCsrf = asyncHandler(async (_req, res) => {
  const csrfToken = issueCsrfCookie(res);
  return sendSuccess(res, { csrfToken }, 'CSRF token issued.');
});

export const forgotPassword = asyncHandler(async (req, res) => {
  const email = String(req.body.email || '').trim().toLowerCase();
  const user = await User.findOne({ email }).select('+passwordResetTokenHash +passwordResetExpiresAt');

  // Always respond identically to prevent account enumeration
  const genericMsg = 'إذا كان البريد الإلكتروني مسجلاً لدينا، فستصلك رسالة تحتوي على رابط إعادة تعيين كلمة المرور.';
  if (!user || user.status !== 'active') {
    return sendSuccess(res, null, genericMsg);
  }

  const rawToken = randomToken(32);
  user.passwordResetTokenHash = sha256(rawToken);
  user.passwordResetExpiresAt = new Date(Date.now() + 60 * 60 * 1000); // 1 hour
  await user.save();

  const resetUrl = `${env.publicStoreUrl.replace(/\/$/, '')}/reset-password?token=${rawToken}`;
  const emailResult = await sendPasswordResetEmail(user, resetUrl);
  await logAudit({ req, actor: user, action: 'auth.forgot_password', resource: 'User', resourceId: user._id });

  return sendSuccess(
    res,
    {
      emailSent: Boolean(emailResult?.sent),
      mode: emailResult?.mode || 'unconfigured_fallback',
    },
    genericMsg
  );
});

export const resetPassword = asyncHandler(async (req, res) => {
  const { token, newPassword } = req.body;
  const tokenHash = sha256(token);

  const user = await User.findOne({
    passwordResetTokenHash: tokenHash,
    passwordResetExpiresAt: { $gt: new Date() },
  }).select('+passwordHash +passwordResetTokenHash +passwordResetExpiresAt');

  if (!user) {
    throw new AppError('رابط إعادة التعيين غير صالح أو منتهي الصلاحية.', 400, 'RESET_TOKEN_INVALID');
  }

  user.passwordHash = await User.hashPassword(newPassword);
  user.passwordResetTokenHash = null;
  user.passwordResetExpiresAt = null;
  user.failedLoginAttempts = 0;
  user.lockUntil = null;
  await user.save();

  // Revoke all existing sessions on password reset
  await revokeAllUserSessions(user._id);
  clearAuthCookies(res);
  await logAudit({ req, actor: user, action: 'auth.reset_password', resource: 'User', resourceId: user._id });

  return sendSuccess(res, null, 'تم تحديث كلمة المرور بنجاح. يمكنك تسجيل الدخول الآن.');
});

export const changePassword = asyncHandler(async (req, res) => {
  const { currentPassword, newPassword } = req.body;
  const user = await User.findById(req.user._id).select('+passwordHash');
  if (!user) throw new AppError('User not found.', 404, 'USER_NOT_FOUND');

  const ok = await user.comparePassword(currentPassword);
  if (!ok) {
    throw new AppError('كلمة المرور الحالية غير صحيحة.', 400, 'WRONG_PASSWORD');
  }

  user.passwordHash = await User.hashPassword(newPassword);
  await user.save();
  await revokeAllUserSessions(user._id);

  // Re-issue fresh session for current client
  const accessToken = signAccessToken(user);
  const refresh = await issueRefreshToken({ user, req });
  setAuthCookies(res, { accessToken, refreshToken: refresh.rawToken, refreshTtlMs: refresh.ttlMs });
  const csrfToken = issueCsrfCookie(res);

  await logAudit({ req, actor: user, action: 'auth.change_password', resource: 'User', resourceId: user._id });

  return sendSuccess(res, { accessToken, csrfToken }, 'تم تغيير كلمة المرور بنجاح.');
});
