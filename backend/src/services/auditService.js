import { AuditLog } from '../models/AuditLog.js';
import { logger } from '../utils/logger.js';

export async function logAudit({
  req = null,
  actor = null,
  action,
  resource = '',
  resourceId = '',
  status = 'success',
  metadata = {},
}) {
  try {
    const user = actor || req?.user || null;
    await AuditLog.create({
      actorId: user?._id || user?.id || null,
      actorRole: user?.role || 'system',
      actorEmail: user?.email || '',
      action,
      resource,
      resourceId: String(resourceId || ''),
      ip: req?.ip || '',
      userAgent: String(req?.headers?.['user-agent'] || '').slice(0, 300),
      status,
      metadata,
    });
  } catch (err) {
    logger.warn('Failed to write audit log', { action, err: err.message });
  }
}
