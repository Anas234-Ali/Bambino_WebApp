import { z } from 'zod';
import { PAYMENT_METHODS, PAYMENT_STATUSES } from '../constants/index.js';
import { isValidEgyptianPhone } from '../utils/formatters.js';

const variantSchema = z.object({
  id: z.string().trim().min(1).max(80).optional(),
  type: z.string().trim().max(60).optional().default('اللون'),
  typeEn: z.string().trim().max(60).optional().default('Color'),
  label: z.string().trim().min(1, 'اسم الخيار مطلوب.').max(120),
  labelEn: z.string().trim().max(120).optional().default(''),
  colorHex: z.string().trim().max(20).optional().default('#FF1493'),
  image: z.string().trim().max(2_000_000).optional().default(''),
  price: z.union([z.number(), z.string()]).optional().nullable(),
  stock: z.coerce.number().int().min(0).default(0),
  sku: z.string().trim().max(60).optional().default(''),
  isDefaultColor: z.boolean().optional(),
});

export const productCreateSchema = z.object({
  id: z.string().trim().min(2).max(100).optional(),
  slug: z.string().trim().max(160).optional(),
  sku: z.string().trim().max(80).optional(),
  name: z.string().trim().min(2, 'اسم المنتج مطلوب.').max(200),
  nameEn: z.string().trim().max(200).optional().default(''),
  description: z.string().trim().max(3000).optional().default(''),
  descriptionEn: z.string().trim().max(3000).optional().default(''),
  categoryId: z.string().trim().min(1, 'التصنيف مطلوب.'),
  brand: z.string().trim().max(100).optional().default('Bambino'),
  originalPrice: z.coerce.number().min(0, 'السعر الأصلي يجب أن يكون 0 أو أكثر.'),
  discountedPrice: z.coerce.number().min(0).optional().default(0),
  costPrice: z.coerce.number().min(0).optional().default(0),
  stock: z.coerce.number().int().min(0).default(0),
  visible: z.boolean().optional().default(true),
  archived: z.boolean().optional().default(false),
  featured: z.boolean().optional().default(false),
  bestSeller: z.boolean().optional().default(false),
  newArrival: z.boolean().optional().default(false),
  specialOffer: z.boolean().optional().default(false),
  images: z.array(z.string().trim().max(2_000_000)).max(12).optional().default([]),
  variants: z.array(variantSchema).max(30).optional().default([]),
  attributes: z.record(z.string().max(300)).optional().default({}),
  seo: z
    .object({
      metaTitle: z.string().max(160).optional().default(''),
      metaDescription: z.string().max(320).optional().default(''),
    })
    .optional(),
});

export const productUpdateSchema = productCreateSchema.partial();

export const categoryCreateSchema = z.object({
  id: z.string().trim().min(2).max(100).optional(),
  slug: z.string().trim().max(120).optional(),
  name: z.string().trim().min(2, 'اسم التصنيف مطلوب.').max(120),
  nameEn: z.string().trim().max(120).optional().default(''),
  description: z.string().trim().max(600).optional().default(''),
  descriptionEn: z.string().trim().max(600).optional().default(''),
  image: z.string().trim().max(2_000_000).optional().default(''),
  parentId: z.string().trim().nullable().optional().default(null),
  visible: z.boolean().optional().default(true),
  order: z.coerce.number().int().min(0).optional(),
});

export const categoryUpdateSchema = categoryCreateSchema.partial();

export const cartItemInputSchema = z.object({
  productId: z.string().trim().min(1),
  variantId: z.string().trim().nullable().optional().default(null),
  variantKey: z.string().trim().max(100).optional().default('default'),
  quantity: z.coerce.number().int().min(1).max(99),
});

export const cartSyncSchema = z.object({
  items: z.array(cartItemInputSchema).max(100).default([]),
});

export const cartUpdateQtySchema = z.object({
  quantity: z.coerce.number().int().min(0).max(99),
});

export const createOrderSchema = z.object({
  customerName: z.string().trim().min(2, 'الاسم بالكامل مطلوب.').max(140),
  customerPhone: z
    .string()
    .trim()
    .refine((val) => isValidEgyptianPhone(val), {
      message: 'رقم الموبايل يجب أن يبدأ بـ 010 أو 011 أو 012 أو 015 ويتكون من 11 رقماً.',
    }),
  customerEmail: z.string().trim().toLowerCase().email().optional().or(z.literal('')).default(''),
  customerGovernorate: z.string().trim().min(2, 'يرجى اختيار المحافظة.').max(80),
  customerArea: z.string().trim().min(2, 'يرجى إدخال المنطقة أو المدينة.').max(120),
  customerAddress: z.string().trim().min(5, 'يرجى إدخال العنوان بالتفصيل.').max(400),
  notes: z.string().trim().max(2000).optional().default(''),
  couponCode: z.string().trim().max(60).optional().default(''),
  paymentProvider: z.enum(PAYMENT_METHODS).optional().default('cod'),
  isDirectBuy: z.boolean().optional().default(false),
  removePurchasedFromCart: z.boolean().optional().default(false),
  lang: z.enum(['ar', 'en']).optional().default('ar'),
  items: z
    .array(
      z.object({
        productId: z.string().trim().min(1),
        variantId: z.string().trim().nullable().optional().default(null),
        variantKey: z.string().trim().optional(),
        quantity: z.coerce.number().int().min(1).max(99),
      })
    )
    .min(1, 'سلة التسوق فارغة.')
    .max(60),
});

export const updateOrderStatusSchema = z.object({
  status: z.string().trim().min(1, 'حالة الطلب مطلوبة.').max(60),
  trackingNumber: z.string().trim().max(100).optional(),
  shippingCarrier: z.string().trim().max(100).optional(),
  adminNotes: z.string().trim().max(2000).optional(),
  paymentStatus: z.enum(PAYMENT_STATUSES).optional(),
});

export const updateOrderNotesSchema = z.object({
  notes: z.string().trim().max(2000).optional(),
  adminNotes: z.string().trim().max(2000).optional(),
});

export const couponValidateSchema = z.object({
  code: z.string().trim().min(1, 'كود الكوبون مطلوب.').max(60),
  customerPhone: z.string().trim().max(25).optional().default(''),
  items: z
    .array(
      z.object({
        productId: z.string().trim().min(1),
        variantId: z.string().trim().nullable().optional(),
        quantity: z.coerce.number().int().min(1).max(99),
      })
    )
    .min(1, 'سلة التسوق فارغة.'),
});

export const couponCreateSchema = z.object({
  name: z.string().trim().min(2, 'اسم الكوبون مطلوب.').max(140),
  code: z.string().trim().min(2, 'كود الكوبون مطلوب.').max(60),
  description: z.string().trim().max(500).optional().default(''),
  discountType: z.enum(['percentage', 'fixed']),
  discountValue: z.coerce.number().positive('قيمة الخصم يجب أن تكون أكبر من صفر.'),
  minOrderAmount: z.coerce.number().min(0).optional().default(0),
  maxOrderAmount: z.coerce.number().min(0).nullable().optional().default(null),
  maxDiscountAmount: z.coerce.number().min(0).nullable().optional().default(null),
  startDate: z.string().trim().max(40).optional().default(''),
  expirationDate: z.string().trim().max(40).optional().default(''),
  active: z.boolean().optional().default(true),
  visibility: z.enum(['hidden', 'public']).optional().default('hidden'),
  combinable: z.boolean().optional().default(false),
  maxTotalUses: z.coerce.number().int().min(1).nullable().optional().default(null),
  maxUsesPerCustomer: z.coerce.number().int().min(1).nullable().optional().default(null),
  firstOrderOnly: z.boolean().optional().default(false),
  allowedCustomers: z.array(z.string().trim()).optional().default([]),
  applicableCategories: z.array(z.string().trim()).optional().default([]),
  applicableProducts: z.array(z.string().trim()).optional().default([]),
});

export const couponUpdateSchema = couponCreateSchema.partial();

export const createProductReviewSchema = z.object({
  author: z.string().trim().min(2, 'الاسم مطلوب.').max(120).optional(),
  rating: z.coerce.number().int().min(1).max(5).default(5),
  comment: z.string().trim().min(3, 'يرجى كتابة تعليق لا يقل عن 3 أحرف.').max(1500),
});

export const createGalleryReviewSchema = z.object({
  image: z.string().trim().min(1, 'الصورة مطلوبة.').max(2_000_000),
  title: z.string().trim().max(140).optional().default(''),
  active: z.boolean().optional().default(true),
  order: z.coerce.number().int().min(0).optional(),
});

export const updateGalleryReviewSchema = z.object({
  title: z.string().trim().max(140).optional(),
  active: z.boolean().optional(),
  approved: z.boolean().optional(),
  order: z.coerce.number().int().min(0).optional(),
});

export const storeSettingsUpdateSchema = z.object({
  storeName: z.string().trim().min(2).max(120).optional(),
  whatsappIntl: z.string().trim().max(25).optional(),
  facebookGroupUrl: z.string().trim().max(400).optional(),
  showroomHours: z.string().trim().max(200).optional(),
  showroomLocation: z.string().trim().max(300).optional(),
  contactEmail: z.string().trim().max(160).optional(),
  currency: z.string().trim().max(10).optional(),
  currencyLabel: z.string().trim().max(20).optional(),
  shippingFee: z.coerce.number().min(0).optional(),
  freeShippingThreshold: z.coerce.number().min(0).optional(),
  lowStockThreshold: z.coerce.number().int().min(1).optional(),
  governorateShippingFees: z.record(z.coerce.number().min(0)).optional(),
  allowGuestCheckout: z.boolean().optional(),
  orderStatuses: z
    .array(
      z.object({
        id: z.string().trim().min(1).max(60),
        label: z.string().trim().min(1).max(80),
        arabicLabel: z.string().trim().min(1).max(80),
        color: z.string().trim().max(20).default('sky'),
      })
    )
    .optional(),
});
