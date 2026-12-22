import { BRAND } from './constants';
import { formatPrice } from './formatters';

export function buildWhatsAppUrl(message = '', customPhone = '') {
  const targetPhone = String(customPhone || BRAND.whatsappIntl).replace(/\D/g, '') || BRAND.whatsappIntl;
  const base = `https://wa.me/${targetPhone}`;
  if (!message) return base;
  return `${base}?text=${encodeURIComponent(message)}`;
}

/**
 * Dynamic complete Product Inquiry message with exact product details and direct URL.
 */
export function buildProductInquiryUrl(product, selectedVariant = null, lang = 'ar', publicUrl = '', customPhone = '') {
  const isEn = lang === 'en';
  const name = isEn && product.nameEn ? product.nameEn : product.name;
  const variantLabel = selectedVariant
    ? isEn && selectedVariant.labelEn
      ? selectedVariant.labelEn
      : selectedVariant.label
    : isEn
    ? 'Standard'
    : 'الافتراضي';
  const price = formatPrice(selectedVariant?.price || product.originalPrice);
  const stockCount = selectedVariant
    ? Number(selectedVariant.stock ?? product.stock)
    : Number(product.stock);
  const availability =
    stockCount > 0
      ? isEn
        ? 'In Stock'
        : 'متوفر'
      : isEn
      ? 'Out of Stock'
      : 'غير متوفر حالياً';

  const baseOrigin =
    publicUrl && /^https?:\/\//i.test(publicUrl)
      ? publicUrl.replace(/\/$/, '')
      : typeof window !== 'undefined'
      ? window.location.origin
      : '';
  const productUrl = baseOrigin ? `${baseOrigin}/products/${product.id}` : `/products/${product.id}`;

  if (isEn) {
    const lines = [
      'Hello, I would like to inquire about the following product:',
      `Product: ${name}`,
      `Model: ${product.id}`,
      `Price: ${price}`,
      `Option / Color: ${variantLabel}`,
      `Availability: ${availability}`,
      `Product Link: ${productUrl}`,
    ];
    return buildWhatsAppUrl(lines.join('\n'), customPhone);
  }

  const lines = [
    'مرحبًا، أود الاستفسار عن المنتج التالي:',
    `اسم المنتج: ${name}`,
    `الموديل: ${product.id}`,
    `السعر: ${price}`,
    `اللون / الخيار: ${variantLabel}`,
    `حالة التوفر: ${availability}`,
    `رابط المنتج: ${productUrl}`,
  ];
  return buildWhatsAppUrl(lines.join('\n'), customPhone);
}

/**
 * Builds a customer-written purchase request from the saved order snapshot.
 * The saved order remains the single source of truth; this function never
 * recalculates or mutates order data.
 */
export function buildOrderWhatsAppUrl(order, lang = 'ar', customPhone = '') {
  const isEn = lang === 'en';
  const items = Array.isArray(order?.items) ? order.items : [];
  const clean = (value) => {
    if (value === null || value === undefined) return '';
    const text = String(value).trim();
    return text && text !== 'undefined' && text !== 'null' && text !== 'NaN' ? text : '';
  };
  const amount = (value) => {
    const number = Number(value);
    return Number.isFinite(number) ? formatPrice(number) : '';
  };
  const lines = [];
  const add = (value) => {
    const text = clean(value);
    if (text) lines.push(text);
  };

  if (isEn) {
    add('Hello,');
    add('');
    add('I would like to order the following products from Bambino Baby Stroller. Please confirm and prepare my order.');
    add('');
    if (clean(order?.customerName) || clean(order?.customerPhone)) {
      add('CUSTOMER DETAILS');
      if (clean(order?.customerName)) add(`Name: ${clean(order.customerName)}`);
      if (clean(order?.customerPhone)) add(`Phone: ${clean(order.customerPhone)}`);
      add('');
    }
    if (clean(order?.customerAddress)) {
      add('DELIVERY ADDRESS');
      add(clean(order.customerAddress));
      add('');
    }
    const validItems = items.filter((item) => clean(item?.name));
    if (validItems.length) add('REQUESTED PRODUCTS');
    validItems.forEach((item, index) => {
      const name = clean(item?.name);
      if (!name) return;
      const quantity = Math.max(0, Number(item?.quantity) || 0);
      const unitPrice = amount(item?.unitPrice);
      const productTotal = amount((Number(item?.unitPrice) || 0) * quantity);
      add(`${items.length > 1 ? `${index + 1}. ` : ''}${name}${clean(item?.variantLabel) ? ` (${clean(item.variantLabel)})` : ''}`);
      if (quantity) add(`   Quantity: ${quantity}`);
      if (unitPrice) add(`   Unit price: ${unitPrice}`);
      if (productTotal) add(`   Total: ${productTotal}`);
    });
    add('');
    add('ORDER SUMMARY');
    if (clean(order?.id)) add(`Order number: #${clean(order.id)}`);
    if (order?.subtotal !== undefined && amount(order.subtotal)) add(`Subtotal: ${amount(order.subtotal)}`);
    if (order?.couponCode) add(`Coupon code: ${clean(order.couponCode)}`);
    const discount = Number(order?.couponDiscount);
    if (Number.isFinite(discount) && discount > 0) add(`Discount: ${amount(discount)}`);
    if (order?.shippingFee !== undefined && amount(order.shippingFee)) add(`Delivery: ${amount(order.shippingFee)}`);
    if (order?.total !== undefined && amount(order.total)) add(`Final total: ${amount(order.total)}`);
    if (clean(order?.paymentMethod)) add('');
    if (clean(order?.paymentMethod)) add(`Payment method: ${clean(order.paymentMethod)}`);
    add('');
    add('Please confirm that you have received my order and let me know if you need any additional information.');
    add('');
    add('Thank you.');
  } else {
    add('السلام عليكم،');
    add('');
    add('أرغب في طلب المنتجات التالية من Bambino Baby Stroller، وأرجو تأكيد الطلب وتجهيزه.');
    add('');
    if (clean(order?.customerName) || clean(order?.customerPhone)) {
      add('بيانات العميل:');
      if (clean(order?.customerName)) add(`الاسم: ${clean(order.customerName)}`);
      if (clean(order?.customerPhone)) add(`رقم الهاتف: ${clean(order.customerPhone)}`);
      add('');
    }
    if (clean(order?.customerAddress)) {
      add('عنوان التوصيل:');
      add(clean(order.customerAddress));
      add('');
    }
    const validItems = items.filter((item) => clean(item?.name));
    if (validItems.length) add('المنتجات المطلوبة:');
    validItems.forEach((item, index) => {
      const quantity = Math.max(0, Number(item?.quantity) || 0);
      const unitPriceValue = Number(item?.unitPrice);
      const productTotalValue = (Number(item?.unitPrice) || 0) * quantity;
      add(`${validItems.length > 1 ? `${index + 1}. ` : ''}${clean(item.name)}${clean(item.variantLabel) ? ` (${clean(item.variantLabel)})` : ''}`);
      if (quantity) add(`   الكمية: ${quantity}`);
      if (Number.isFinite(unitPriceValue)) add(`   سعر الوحدة: ${amount(unitPriceValue)}`);
      if (Number.isFinite(productTotalValue)) add(`   الإجمالي: ${amount(productTotalValue)}`);
    });
    add('');
    add('ملخص الطلب:');
    if (clean(order?.id)) add(`رقم الطلب: #${clean(order.id)}`);
    if (order?.subtotal !== undefined && amount(order.subtotal)) add(`المجموع الفرعي: ${amount(order.subtotal)}`);
    if (clean(order?.couponCode)) add(`كود الخصم: ${clean(order.couponCode)}`);
    const discount = Number(order?.couponDiscount);
    if (Number.isFinite(discount) && discount > 0) add(`قيمة الخصم: ${amount(discount)}`);
    if (order?.shippingFee !== undefined && amount(order.shippingFee)) add(`الشحن: ${amount(order.shippingFee)}`);
    if (order?.total !== undefined && amount(order.total)) add(`الإجمالي النهائي: ${amount(order.total)}`);
    add('');
    if (clean(order?.paymentMethod)) add(`طريقة الدفع: ${clean(order.paymentMethod)}`);
    add('');
    add('برجاء تأكيد استلام الطلب وإبلاغي بأي تفاصيل إضافية مطلوبة.');
    add('');
    add('شكراً لكم.');
  }

  return buildWhatsAppUrl(lines.join('\n'), customPhone);
}

export function formatEgyptianIntl(phone = '') {
  const digits = String(phone || '').replace(/\D/g, '');
  if (digits.startsWith('20') && digits.length === 12) return digits;
  if (digits.startsWith('01') && digits.length === 11) return `20${digits.slice(1)}`;
  if (digits.startsWith('0')) return `2${digits}`;
  return digits;
}

export function buildCustomerWhatsAppUrl(customerPhone, message = '') {
  const intl = formatEgyptianIntl(customerPhone);
  const base = `https://wa.me/${intl}`;
  if (!message) return base;
  return `${base}?text=${encodeURIComponent(message)}`;
}

/**
 * Generates an Arabic WhatsApp status update message for the customer.
 */
export function buildOrderStatusMessage(order, statusLabel = '') {
  const totalText = (Number(order?.total) || 0).toLocaleString('en-US');
  return [
    `مرحباً أ/ ${order?.customerName || ''} 👋`,
    ``,
    `معاك فريق Bambino Baby Stroller.`,
    ``,
    `حابين نبلغ حضرتك إن حالة طلبك رقم #${order?.id || ''} اتحدثت بنجاح.`,
    ``,
    `حالة الطلب الحالية: ${statusLabel || order?.status || ''}`,
    ``,
    `إجمالي الطلب: ${totalText} جنيه`,
    ``,
    `شكراً لاختيارك Bambino ❤️`,
  ].join('\n');
}
