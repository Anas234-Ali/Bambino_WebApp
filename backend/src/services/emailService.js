import nodemailer from 'nodemailer';
import { env } from '../config/env.js';
import { logger } from '../utils/logger.js';

let transporter = null;

export function isEmailConfigured() {
  return Boolean(env.smtp.host && env.smtp.user && env.smtp.pass);
}

function getTransporter() {
  if (!isEmailConfigured()) return null;
  if (!transporter) {
    transporter = nodemailer.createTransport({
      host: env.smtp.host,
      port: env.smtp.port,
      secure: env.smtp.secure,
      auth: {
        user: env.smtp.user,
        pass: env.smtp.pass,
      },
    });
  }
  return transporter;
}

/**
 * Sends email ONLY when SMTP credentials are configured.
 * Otherwise honestly returns { sent: false, mode: 'unconfigured_fallback' }
 * so callers and logs never pretend an email was delivered.
 */
export async function sendEmail({ to, subject, text, html }) {
  if (!to || !subject) {
    return { sent: false, mode: 'invalid_input' };
  }

  if (!isEmailConfigured()) {
    logger.info('Email skipped (SMTP not configured)', { to, subject });
    return {
      sent: false,
      mode: 'unconfigured_fallback',
      message: 'SMTP is not configured. Set SMTP_HOST, SMTP_USER, and SMTP_PASS in .env to enable email delivery.',
    };
  }

  try {
    const info = await getTransporter().sendMail({
      from: env.smtp.from,
      to,
      subject,
      text,
      html,
    });
    return { sent: true, mode: 'smtp', messageId: info.messageId };
  } catch (err) {
    logger.error('Email delivery failed', { to, subject, error: err.message });
    return { sent: false, mode: 'smtp_error', error: err.message };
  }
}

export async function sendWelcomeEmail(user) {
  return sendEmail({
    to: user.email,
    subject: `مرحباً بك في ${env.appName}`,
    text: `مرحباً ${user.fullName}، تم إنشاء حسابك بنجاح في متجر ${env.appName}.`,
  });
}

export async function sendPasswordResetEmail(user, resetUrl) {
  return sendEmail({
    to: user.email,
    subject: `إعادة تعيين كلمة المرور — ${env.appName}`,
    text: `مرحباً ${user.fullName}، استخدم الرابط التالي لإعادة تعيين كلمة المرور (صالح لمدة ساعة):\n${resetUrl}\nإذا لم تطلب ذلك، تجاهل هذه الرسالة.`,
  });
}

export async function sendOrderConfirmationEmail(order) {
  if (!order?.customerEmail) return { sent: false, mode: 'no_recipient' };
  return sendEmail({
    to: order.customerEmail,
    subject: `تأكيد طلبك رقم #${order.id} — ${env.appName}`,
    text: `شكراً لك ${order.customerName}! تم تسجيل طلبك رقم #${order.id} بنجاح بإجمالي ${order.total} ${order.currency || 'EGP'}.`,
  });
}

export async function sendOrderStatusEmail(order, statusLabel) {
  if (!order?.customerEmail) return { sent: false, mode: 'no_recipient' };
  return sendEmail({
    to: order.customerEmail,
    subject: `تحديث حالة طلبك #${order.id} — ${statusLabel}`,
    text: `مرحباً ${order.customerName}، تم تحديث حالة طلبك رقم #${order.id} إلى: ${statusLabel}.`,
  });
}
