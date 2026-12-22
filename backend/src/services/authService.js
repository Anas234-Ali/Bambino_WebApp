import crypto from 'crypto';
import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import { COOKIE_NAMES } from '../constants/index.js';
import { RefreshToken } from '../models/RefreshToken.js';
import { AppError } from '../utils/AppError.js';
import { randomToken, sha256 } from '../utils/formatters.js';

function parseDurationToMs(durationStr, fallbackMs) {
  const match = String(durationStr || '').trim().match(/^(\d+)([smhd])$/i);
  if (!match) return fallbackMs;
  const amount = Number(match[1]);
  const unit = match[2].toLowerCase();
  const mult = { s: 1000, m: 60000, h: 3600000, d: 86400000 }[unit] || 1000;
  return amount * mult;
}

export function signAccessToken(user) {
  return jwt.sign(
    {
      sub: String(user._id),
      role: user.role,
      type: 'access',
    },
    env.jwtAccessSecret,
    { expiresIn: env.jwtAccessExpiresIn }
  );
}

export function signGuestOrderToken(guestId) {
  return jwt.sign({ gid: guestId, type: 'guest' }, env.guestTokenSecret, { expiresIn: '90d' });
}

export function getOrCreateGuestToken(req, res) {
  const existing = req.cookies?.[COOKIE_NAMES.GUEST];
  if (existing) {
    try {
      const decoded = jwt.verify(existing, env.guestTokenSecret);
      if (decoded?.gid) {
        return { token: existing, guestId: decoded.gid, hash: sha256(decoded.gid) };
      }
    } catch {
      // Expired or tampered cookie -> issue a fresh one
    }
  }
  const guestId = crypto.randomUUID();
  const token = signGuestOrderToken(guestId);
  res.cookie(COOKIE_NAMES.GUEST, token, {
    httpOnly: true,
    secure: env.cookieSecure,
    sameSite: env.cookieSameSite,
    domain: env.cookieDomain || undefined,
    path: '/',
    maxAge: 90 * 24 * 60 * 60 * 1000,
  });
  return { token, guestId, hash: sha256(guestId) };
}

export function readGuestTokenHash(req) {
  const existing = req.cookies?.[COOKIE_NAMES.GUEST];
  if (!existing) return null;
  try {
    const decoded = jwt.verify(existing, env.guestTokenSecret);
    return decoded?.gid ? sha256(decoded.gid) : null;
  } catch {
    return null;
  }
}

export async function issueRefreshToken({ user, family = null, req = null }) {
  const rawToken = randomToken(48);
  const tokenHash = sha256(rawToken);
  const tokenFamily = family || crypto.randomUUID();
  const ttlMs = parseDurationToMs(env.jwtRefreshExpiresIn, 7 * 24 * 60 * 60 * 1000);
  const expiresAt = new Date(Date.now() + ttlMs);

  await RefreshToken.create({
    userId: user._id,
    tokenHash,
    family: tokenFamily,
    expiresAt,
    createdByIp: req?.ip || '',
    userAgent: String(req?.headers?.['user-agent'] || '').slice(0, 300),
  });

  return { rawToken, tokenHash, family: tokenFamily, expiresAt, ttlMs };
}

export function setAuthCookies(res, { accessToken, refreshToken, refreshTtlMs }) {
  const accessTtlMs = parseDurationToMs(env.jwtAccessExpiresIn, 15 * 60 * 1000);
  const baseOpts = {
    httpOnly: true,
    secure: env.cookieSecure,
    sameSite: env.cookieSameSite,
    domain: env.cookieDomain || undefined,
    path: '/',
  };

  res.cookie(COOKIE_NAMES.ACCESS, accessToken, {
    ...baseOpts,
    maxAge: accessTtlMs,
  });

  if (refreshToken) {
    res.cookie(COOKIE_NAMES.REFRESH, refreshToken, {
      ...baseOpts,
      path: '/api/v1/auth',
      maxAge: refreshTtlMs || 7 * 24 * 60 * 60 * 1000,
    });
  }
}

export function clearAuthCookies(res) {
  const baseOpts = {
    httpOnly: true,
    secure: env.cookieSecure,
    sameSite: env.cookieSameSite,
    domain: env.cookieDomain || undefined,
  };
  res.clearCookie(COOKIE_NAMES.ACCESS, { ...baseOpts, path: '/' });
  res.clearCookie(COOKIE_NAMES.REFRESH, { ...baseOpts, path: '/api/v1/auth' });
  res.clearCookie(COOKIE_NAMES.CSRF, {
    httpOnly: false,
    secure: env.cookieSecure,
    sameSite: env.cookieSameSite,
    domain: env.cookieDomain || undefined,
    path: '/',
  });
}

/**
 * Rotates a refresh token. Detects token reuse attacks and revokes the entire token family!
 */
export async function rotateRefreshToken(rawToken, req) {
  if (!rawToken) {
    throw new AppError('Refresh token missing.', 401, 'REFRESH_MISSING');
  }
  const tokenHash = sha256(rawToken);
  const record = await RefreshToken.findOne({ tokenHash });

  if (!record) {
    throw new AppError('Invalid refresh token.', 401, 'REFRESH_INVALID');
  }

  // Token reuse detection!
  if (record.revokedAt) {
    await RefreshToken.updateMany(
      { family: record.family, revokedAt: null },
      { $set: { revokedAt: new Date() } }
    );
    throw new AppError('Refresh token reuse detected. Please sign in again.', 401, 'REFRESH_REUSED');
  }

  if (record.expiresAt < new Date()) {
    record.revokedAt = new Date();
    await record.save();
    throw new AppError('Refresh token expired.', 401, 'REFRESH_EXPIRED');
  }

  const next = await issueRefreshToken({
    user: { _id: record.userId },
    family: record.family,
    req,
  });

  record.revokedAt = new Date();
  record.replacedByTokenHash = next.tokenHash;
  await record.save();

  return { userId: record.userId, ...next };
}

export async function revokeRefreshToken(rawToken) {
  if (!rawToken) return;
  const tokenHash = sha256(rawToken);
  await RefreshToken.updateOne(
    { tokenHash, revokedAt: null },
    { $set: { revokedAt: new Date() } }
  );
}

export async function revokeAllUserSessions(userId) {
  await RefreshToken.updateMany(
    { userId, revokedAt: null },
    { $set: { revokedAt: new Date() } }
  );
}
