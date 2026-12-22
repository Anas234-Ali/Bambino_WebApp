export const BRAND = {
  name: 'Bambino Baby Stroller',
  shortName: 'Bambino',
  arabicName: 'بامبينو',
  tagline: 'عربات أطفال ومستلزمات الأم والطفل بأسلوب عصري هادئ',
  whatsappIntl: '201200987780',
  facebookGroupUrl: 'https://www.facebook.com/share/g/1AAY2EZkvV/?mibextid=wwXIfr',
  currency: 'جنيه',
  currencyCode: 'EGP',
  showroomHours: 'يومياً من 11:00 صباحاً حتى 10:00 مساءً',
  showroomLocation: 'القاهرة، مصر — التواصل والحجز المباشر عبر واتساب',
  email: 'info@bambino-boutique.example',
};

export const STORAGE_KEYS = {
  THEME: 'bambino_theme_v1',
  SOUND: 'bambino_sound_v1',
  PRODUCTS: 'bambino_products_v1',
  CATEGORIES: 'bambino_categories_v1',
  CART: 'bambino_cart_v1',
  WISHLIST: 'bambino_wishlist_v1',
  ORDERS: 'bambino_orders_v1',
  MY_ORDER_IDS: 'bambino_my_order_ids_v1',
  STATUSES: 'bambino_order_statuses_v1',
  CUSTOMERS: 'bambino_customers_v1',
  NOTIFICATIONS: 'bambino_notifications_v1',
  REVIEWS: 'bambino_reviews_v1',
  COUPONS: 'bambino_coupons_v1',
  APPLIED_COUPON: 'bambino_applied_coupon_v1',
  STORE_SETTINGS: 'bambino_store_settings_v1',
  ADMIN_SESSION: 'bambino_admin_session_v1',
};

export const DEFAULT_ORDER_STATUSES = [
  { id: 'pending_whatsapp', label: 'Pending WhatsApp', arabicLabel: 'بانتظار واتساب', color: 'amber' },
  { id: 'received', label: 'Received', arabicLabel: 'تم الاستلام', color: 'sky' },
  { id: 'contacted', label: 'Contacted', arabicLabel: 'تم التواصل', color: 'indigo' },
  { id: 'confirmed', label: 'Confirmed', arabicLabel: 'مؤكد', color: 'emerald' },
  { id: 'preparing', label: 'Preparing', arabicLabel: 'قيد التجهيز', color: 'purple' },
  { id: 'shipped', label: 'Shipped', arabicLabel: 'تم الشحن', color: 'blue' },
  { id: 'completed', label: 'Completed', arabicLabel: 'مكتمل', color: 'green' },
  { id: 'cancelled', label: 'Cancelled', arabicLabel: 'ملغي', color: 'rose' },
];

export const ADMIN_DEMO_CREDENTIALS = {
  username: 'admin',
  passwordHint: 'bambino2026',
  displayName: 'إدارة معرض بامبينو',
};
