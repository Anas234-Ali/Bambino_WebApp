import { z } from 'zod';
import { STAFF_PERMISSIONS } from '../constants/index.js';
import { isValidEgyptianPhone } from '../utils/formatters.js';

const egyptPhoneSchema = z
  .string()
  .trim()
  .refine((val) => val === '' || isValidEgyptianPhone(val), {
    message: 'رقم الموبايل يجب أن يبدأ بـ 010 أو 011 أو 012 أو 015 ويتكون من 11 رقماً.',
  });

const requiredEgyptPhoneSchema = z
  .string()
  .trim()
  .min(1, 'رقم الموبايل مطلوب.')
  .refine((val) => isValidEgyptianPhone(val), {
    message: 'رقم الموبايل يجب أن يبدأ بـ 010 أو 011 أو 012 أو 015 ويتكون من 11 رقماً.',
  });

export const registerSchema = z.object({
  fullName: z.string().trim().min(2, 'الاسم الكامل مطلوب (حرفان على الأقل).').max(120),
  email: z.string().trim().toLowerCase().email('يرجى إدخال بريد إلكتروني صحيح.').max(160),
  phone: egyptPhoneSchema.optional().default(''),
  password: z
    .string()
    .min(8, 'كلمة المرور يجب أن تتكون من 8 أحرف على الأقل.')
    .max(128)
    .regex(/[A-Za-z]/, 'كلمة المرور يجب أن تحتوي على حرف واحد على الأقل.')
    .regex(/\d/, 'كلمة المرور يجب أن تحتوي على رقم واحد على الأقل.'),
});

export const loginSchema = z.object({
  identifier: z.string().trim().min(1, 'البريد الإلكتروني أو اسم المستخدم مطلوب.').max(160).optional(),
  email: z.string().trim().max(160).optional(),
  username: z.string().trim().max(160).optional(),
  password: z.string().min(1, 'كلمة المرور مطلوبة.').max(128),
}).refine(
  (data) => Boolean((data.identifier || data.email || data.username || '').trim()),
  { message: 'البريد الإلكتروني أو اسم المستخدم مطلوب.', path: ['identifier'] }
);

export const forgotPasswordSchema = z.object({
  email: z.string().trim().toLowerCase().email('يرجى إدخال بريد إلكتروني صحيح.'),
});

export const resetPasswordSchema = z.object({
  token: z.string().trim().min(16, 'رمز إعادة التعيين غير صالح.'),
  newPassword: z
    .string()
    .min(8, 'كلمة المرور الجديدة يجب أن تكون 8 أحرف على الأقل.')
    .max(128)
    .regex(/[A-Za-z]/, 'كلمة المرور يجب أن تحتوي على حرف واحد على الأقل.')
    .regex(/\d/, 'كلمة المرور يجب أن تحتوي على رقم واحد على الأقل.'),
});

export const changePasswordSchema = z.object({
  currentPassword: z.string().min(1, 'كلمة المرور الحالية مطلوبة.'),
  newPassword: z
    .string()
    .min(8, 'كلمة المرور الجديدة يجب أن تكون 8 أحرف على الأقل.')
    .max(128)
    .regex(/[A-Za-z]/, 'كلمة المرور يجب أن تحتوي على حرف واحد على الأقل.')
    .regex(/\d/, 'كلمة المرور يجب أن تحتوي على رقم واحد على الأقل.'),
});

export const updateProfileSchema = z.object({
  fullName: z.string().trim().min(2).max(120).optional(),
  phone: egyptPhoneSchema.optional(),
});

export const addressSchema = z.object({
  label: z.string().trim().max(60).optional().default('المنزل'),
  recipientName: z.string().trim().min(2, 'اسم المستلم مطلوب.').max(120),
  phone: requiredEgyptPhoneSchema,
  governorate: z.string().trim().min(2, 'المحافظة مطلوبة.').max(80),
  area: z.string().trim().min(2, 'المنطقة أو المدينة مطلوبة.').max(120),
  streetAddress: z.string().trim().min(5, 'العنوان بالتفصيل مطلوب.').max(400),
  notes: z.string().trim().max(400).optional().default(''),
  isDefault: z.boolean().optional().default(false),
});

export const createStaffSchema = z.object({
  fullName: z.string().trim().min(2).max(120),
  username: z.string().trim().toLowerCase().min(3).max(60).regex(/^[a-z0-9._-]+$/),
  email: z.string().trim().toLowerCase().email().max(160),
  phone: egyptPhoneSchema.optional().default(''),
  password: z.string().min(10, 'كلمة مرور الموظف يجب أن تكون 10 أحرف على الأقل.').max(128),
  permissions: z.array(z.enum(STAFF_PERMISSIONS)).default(['orders:read', 'products:read']),
});

export const updateStaffSchema = z.object({
  fullName: z.string().trim().min(2).max(120).optional(),
  phone: egyptPhoneSchema.optional(),
  permissions: z.array(z.enum(STAFF_PERMISSIONS)).optional(),
  status: z.enum(['active', 'inactive', 'suspended']).optional(),
});
