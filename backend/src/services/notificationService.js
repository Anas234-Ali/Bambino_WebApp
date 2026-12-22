import crypto from 'crypto';
import { Notification } from '../models/Notification.js';

export async function createNotification({
  type = 'system',
  priority = 'medium',
  title,
  message,
  orderId = null,
  productId = null,
}) {
  const id = `notif-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`;
  return Notification.create({
    id,
    type,
    priority,
    title,
    message,
    orderId,
    productId,
    read: false,
  });
}
