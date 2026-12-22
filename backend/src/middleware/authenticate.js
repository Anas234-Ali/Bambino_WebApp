import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import { COOKIE_NAMES } from '../constants/index.js';
import { User } from '../models/User.js';
import { AppError } from '../utils/AppError.js';

function extractAccessToken(req) {
  const header = req.headers.authorization || '';
  if (header.startsWith('Bearer ')) {
    const token = header.slice(7).trim();
    if (token) return token;
  }
  const cookieToken = req.cookies?.[COOKIE_NAMES.ACCESS];
  if (cookieToken) return cookieToken;
  return null;
}

export async function authenticate(req, _res, next) {
  try {
    const token = extractAccessToken(req);
    if (!token) {
      return next(new AppError('Authentication required.', 401, 'AUTH_REQUIRED'));
    }

    const decoded = jwt.verify(token, env.jwtAccessSecret);
    if (decoded.type !== 'access') {
      return next(new AppError('Invalid token type.', 401, 'INVALID_TOKEN'));
    }

    const user = await User.findById(decoded.sub);
    if (!user || user.status !== 'active') {
      return next(new AppError('Account is inactive or unavailable.', 401, 'ACCOUNT_INACTIVE'));
    }

    req.user = user;
    req.authTokenPayload = decoded;
    return next();
  } catch (err) {
    if (err.name === 'TokenExpiredError') {
      return next(new AppError('Access token expired.', 401, 'TOKEN_EXPIRED'));
    }
    return next(new AppError('Authentication failed.', 401, 'INVALID_TOKEN'));
  }
}

export async function optionalAuth(req, _res, next) {
  try {
    const token = extractAccessToken(req);
    if (!token) return next();
    const decoded = jwt.verify(token, env.jwtAccessSecret);
    if (decoded.type !== 'access') return next();
    const user = await User.findById(decoded.sub);
    if (user && user.status === 'active') {
      req.user = user;
      req.authTokenPayload = decoded;
    }
  } catch {
    // Optional auth ignores expired/invalid tokens gracefully
  }
  return next();
}
