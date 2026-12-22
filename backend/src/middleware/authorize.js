import { ROLES } from '../constants/index.js';
import { AppError } from '../utils/AppError.js';

export function authorize(...allowedRoles) {
  return function roleGuard(req, _res, next) {
    if (!req.user) {
      return next(new AppError('Authentication required.', 401, 'AUTH_REQUIRED'));
    }
    if (!allowedRoles.includes(req.user.role)) {
      return next(new AppError('You do not have permission to perform this action.', 403, 'FORBIDDEN'));
    }
    return next();
  };
}

export function requirePermission(...permissions) {
  return function permissionGuard(req, _res, next) {
    if (!req.user) {
      return next(new AppError('Authentication required.', 401, 'AUTH_REQUIRED'));
    }
    if (req.user.role === ROLES.ADMIN) {
      return next();
    }
    if (req.user.role !== ROLES.STAFF) {
      return next(new AppError('You do not have permission to perform this action.', 403, 'FORBIDDEN'));
    }
    const userPerms = new Set(req.user.permissions || []);
    const hasAll = permissions.every((perm) => userPerms.has(perm));
    if (!hasAll) {
      return next(new AppError('Insufficient staff permissions.', 403, 'FORBIDDEN'));
    }
    return next();
  };
}
