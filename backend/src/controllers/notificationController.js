import { Notification } from '../models/Notification.js';
import { AppError } from '../utils/AppError.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { sendSuccess } from '../utils/response.js';

export const listNotifications = asyncHandler(async (_req, res) => {
  const notifications = await Notification.find().sort({ createdAt: -1 }).limit(100);
  const unreadCount = await Notification.countDocuments({ read: false });
  return sendSuccess(res, { notifications, unreadCount });
});

export const markRead = asyncHandler(async (req, res) => {
  const doc = await Notification.findOneAndUpdate(
    { id: req.params.id },
    { $set: { read: true }, $addToSet: { readBy: req.user._id } },
    { new: true }
  );
  if (!doc) throw new AppError('الإشعار غير موجود.', 404, 'NOTIFICATION_NOT_FOUND');
  return sendSuccess(res, doc);
});

export const markAllRead = asyncHandler(async (req, res) => {
  await Notification.updateMany(
    { read: false },
    { $set: { read: true }, $addToSet: { readBy: req.user._id } }
  );
  return sendSuccess(res, null, 'تم تحديد جميع الإشعارات كمقروءة.');
});

export const clearAllNotifications = asyncHandler(async (_req, res) => {
  await Notification.deleteMany({});
  return sendSuccess(res, null, 'تم مسح جميع الإشعارات.');
});
