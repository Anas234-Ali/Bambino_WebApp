export const ROLES = Object.freeze({
  CUSTOMER: 'customer',
  STAFF: 'staff',
  ADMIN: 'admin',
});

export const STAFF_PERMISSIONS = Object.freeze([
  'dashboard:view',
  'products:read',
  'products:write',
  'categories:write',
  'orders:read',
  'orders:update',
  'customers:read',
  'customers:write',
  'coupons:read',
  'coupons:write',
  'reviews:moderate',
  'notifications:read',
  'settings:read',
  'settings:write',
  'audit:read',
  'users:manage',
]);

export const DEFAULT_ORDER_STATUSES = [
  { id: 'pending_whatsapp', label: 'Pending WhatsApp', arabicLabel: 'بانتظار واتساب', color: 'amber' },
  { id: 'pending', label: 'Pending', arabicLabel: 'قيد المراجعة', color: 'amber' },
  { id: 'received', label: 'Received', arabicLabel: 'تم الاستلام', color: 'sky' },
  { id: 'contacted', label: 'Contacted', arabicLabel: 'تم التواصل', color: 'indigo' },
  { id: 'confirmed', label: 'Confirmed', arabicLabel: 'مؤكد', color: 'emerald' },
  { id: 'preparing', label: 'Preparing', arabicLabel: 'قيد التجهيز', color: 'purple' },
  { id: 'shipped', label: 'Shipped', arabicLabel: 'تم الشحن', color: 'blue' },
  { id: 'completed', label: 'Completed', arabicLabel: 'مكتمل', color: 'green' },
  { id: 'delivered', label: 'Delivered', arabicLabel: 'تم التوصيل', color: 'green' },
  { id: 'cancelled', label: 'Cancelled', arabicLabel: 'ملغي', color: 'rose' },
  { id: 'returned', label: 'Returned', arabicLabel: 'مرتجع', color: 'rose' },
];

export const RESTOCK_STATUSES = new Set(['cancelled', 'returned']);
export const COMPLETED_STATUSES = new Set(['completed', 'delivered']);
export const PAYMENT_METHODS = Object.freeze(['cod', 'paymob', 'paytabs']);
export const PAYMENT_STATUSES = Object.freeze(['pending', 'paid', 'failed', 'refunded']);

export const EGYPT_GOVERNORATES = [
  'القاهرة',
  'الجيزة',
  'الإسكندرية',
  'الدقهلية',
  'الشرقية',
  'الغربية',
  'المنوفية',
  'القليوبية',
  'البحيرة',
  'كفر الشيخ',
  'دمياط',
  'بورسعيد',
  'الإسماعيلية',
  'السويس',
  'الفيوم',
  'بني سويف',
  'المنيا',
  'أسيوط',
  'سوهاج',
  'قنا',
  'الأقصر',
  'أسوان',
  'البحر الأحمر',
  'مطروح',
  'شمال سيناء',
  'جنوب سيناء',
  'الوادي الجديد',
];

export const COOKIE_NAMES = Object.freeze({
  ACCESS: 'bambino_access_token',
  REFRESH: 'bambino_refresh_token',
  CSRF: 'bambino_csrf_token',
  GUEST: 'bambino_guest_token',
});
