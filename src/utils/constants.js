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

// LocalStorage is used ONLY for UI preferences (theme, sound, language)
// and temporary guest cart/wishlist before authentication.
// Permanent business data & auth credentials live strictly on the backend API.
export const STORAGE_KEYS = {
  THEME: 'bambino_theme_v1',
  SOUND: 'bambino_sound_v1',
  CART: 'bambino_guest_cart_v1',
  WISHLIST: 'bambino_guest_wishlist_v1',
  APPLIED_COUPON: 'bambino_applied_coupon_v1',
};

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
