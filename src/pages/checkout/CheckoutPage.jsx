import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import {
  faBagShopping,
  faCheckCircle,
  faChevronDown,
  faFilePdf,
  faReceipt,
  faTag,
  faXmark,
} from '@fortawesome/free-solid-svg-icons';
import { faWhatsapp } from '@fortawesome/free-brands-svg-icons';
import { useStore } from '../../context/StoreContext';
import { useAuth } from '../../context/AuthContext';
import { useLanguage } from '../../context/LanguageContext';
import { useToast } from '../../context/ToastContext';
import { couponsApi, generateIdempotencyKey } from '../../services/api';
import BrandLogo from '../../components/common/BrandLogo';
import EmptyState from '../../components/common/EmptyState';
import SeoManager from '../../components/common/SeoManager';
import { normalizeCouponCode } from '../../services/couponService';
import {
  formatDateTimeArabic,
  isValidEgyptianPhone,
  isValidFullName,
} from '../../utils/formatters';
import { buildOrderWhatsAppUrl } from '../../utils/whatsapp';
import { downloadReceiptPdf } from '../../utils/receiptPdf';

const EGYPT_GOVERNORATES = [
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

export default function CheckoutPage() {
  const { cart, orders, createOrder, storeSettings } = useStore();
  const { user } = useAuth();
  const { t, lang } = useLanguage();
  const { showToast } = useToast();
  const isAr = lang === 'ar';
  const location = useLocation();
  const navigate = useNavigate();

  const nameRef = useRef(null);
  const phoneRef = useRef(null);
  const govRef = useRef(null);
  const areaRef = useRef(null);
  const addressRef = useRef(null);
  const hiddenReceiptRef = useRef(null);
  const submitLockRef = useRef(false);
  const idempotencyKeyRef = useRef(generateIdempotencyKey());

  const isDirectBuy = !!location.state?.isDirectBuy;
  const fromCart = !!location.state?.fromCart;
  const itemsToPurchase = useMemo(() => {
    if (Array.isArray(location.state?.directItems) && location.state.directItems.length > 0) {
      return location.state.directItems;
    }
    if (Array.isArray(location.state?.selectedItems) && location.state.selectedItems.length > 0) {
      return location.state.selectedItems;
    }
    return cart;
  }, [location.state, cart]);

  const itemCount = useMemo(
    () => itemsToPurchase.reduce((s, i) => s + Number(i.quantity || 1), 0),
    [itemsToPurchase]
  );
  const exactSubtotal = useMemo(
    () => itemsToPurchase.reduce((s, i) => s + Number(i.unitPrice || 0) * Number(i.quantity || 1), 0),
    [itemsToPurchase]
  );
  const productDiscountTotal = useMemo(
    () =>
      itemsToPurchase.reduce(
        (s, i) => s + Math.max(0, Number(i.originalPrice || i.unitPrice) - Number(i.unitPrice)) * Number(i.quantity || 1),
        0
      ),
    [itemsToPurchase]
  );

  const [customerName, setCustomerName] = useState(() => user?.fullName || '');
  const [customerPhone, setCustomerPhone] = useState(() => user?.phone || '');
  const [couponInput, setCouponInput] = useState('');
  const [appliedCouponCode, setAppliedCouponCode] = useState('');
  const [couponError, setCouponError] = useState('');
  const [couponSuccess, setCouponSuccess] = useState('');
  const [couponLoading, setCouponLoading] = useState(false);
  const [couponEval, setCouponEval] = useState({ valid: false, discountAmount: 0, coupon: null, error: null });
  const [governorate, setGovernorate] = useState('');
  const [area, setArea] = useState('');
  const [customerAddress, setCustomerAddress] = useState('');
  const [notes, setNotes] = useState('');
  const [summaryOpen, setSummaryOpen] = useState(false);
  const [errors, setErrors] = useState({});
  const [submitting, setSubmitting] = useState(false);
  const [completedOrder, setCompletedOrder] = useState(() => {
    const savedOrderId = new URLSearchParams(location.search).get('order');
    return savedOrderId ? orders.find((order) => order.id === savedOrderId) || null : null;
  });
  const [exportingReceipt, setExportingReceipt] = useState(false);

  // Prefill name/phone when user logs in
  useEffect(() => {
    if (user?.fullName && !customerName) setCustomerName(user.fullName);
    if (user?.phone && !customerPhone) setCustomerPhone(user.phone);
  }, [user?.fullName, user?.phone]); // eslint-disable-line react-hooks/exhaustive-deps

  // Re-validate applied coupon against the server whenever items or phone change
  useEffect(() => {
    if (!appliedCouponCode || itemsToPurchase.length === 0) {
      setCouponEval({ valid: false, discountAmount: 0, coupon: null, error: null });
      return;
    }
    let cancelled = false;
    couponsApi
      .validate({
        code: appliedCouponCode,
        customerPhone,
        items: itemsToPurchase.map((i) => ({
          productId: i.productId,
          variantId: i.variantId || null,
          quantity: Number(i.quantity || 1),
        })),
      })
      .then((res) => {
        if (cancelled) return;
        const d = res?.data;
        if (d?.valid) {
          setCouponEval({ valid: true, discountAmount: Number(d.discountAmount || 0), coupon: d, error: null });
        } else {
          setCouponError(d?.error || 'الكوبون غير صحيح');
          setCouponSuccess('');
          setAppliedCouponCode('');
          setCouponEval({ valid: false, discountAmount: 0, coupon: null, error: d?.error || null });
        }
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [appliedCouponCode, itemsToPurchase, customerPhone]);

  const couponDiscount = couponEval.valid ? couponEval.discountAmount : 0;
  const discountedSub = Math.max(0, exactSubtotal - couponDiscount);
  const estimatedShipping = useMemo(() => {
    const freeThreshold = Number(storeSettings?.freeShippingThreshold || 0);
    if (freeThreshold > 0 && discountedSub >= freeThreshold) return 0;
    const govFees = storeSettings?.governorateShippingFees || {};
    if (governorate && govFees[governorate] != null) return Number(govFees[governorate]);
    return Math.max(0, Number(storeSettings?.shippingFee || 0));
  }, [storeSettings, governorate, discountedSub]);
  const finalTotal = Math.max(0, discountedSub + estimatedShipping);

  const currency = t('currency');
  const fmt = (n) => `${(Number(n) || 0).toLocaleString('en-US')} ${currency}`;

  if (!completedOrder && itemsToPurchase.length === 0) {
    return (
      <div className="boutique-container py-16">
        <SeoManager noindex />
        <EmptyState
          icon={faBagShopping}
          title={t('cart.emptyTitle')}
          description={t('cart.emptyDesc')}
          actionLabel={t('cart.startShopping')}
          actionTo="/products"
        />
      </div>
    );
  }

  const handleApplyCoupon = async () => {
    setCouponError('');
    setCouponSuccess('');
    const normalized = normalizeCouponCode(couponInput);
    if (!normalized) {
      setCouponError('الكوبون غير صحيح');
      return;
    }
    setCouponLoading(true);
    try {
      const apiRes = await couponsApi.validate({
        code: normalized,
        customerPhone,
        items: itemsToPurchase.map((i) => ({
          productId: i.productId,
          variantId: i.variantId || null,
          quantity: Number(i.quantity || 1),
        })),
      });
      const res = apiRes?.data;
      if (!res?.valid) {
        setCouponError(res?.error || 'الكوبون غير صحيح');
        return;
      }
      setAppliedCouponCode(normalizeCouponCode(res.code));
      setCouponInput(normalizeCouponCode(res.code));
      setCouponEval({ valid: true, discountAmount: Number(res.discountAmount || 0), coupon: res, error: null });
      setCouponSuccess('تم تطبيق الكوبون بنجاح');
      showToast('تم تطبيق الكوبون بنجاح', 'success');
    } catch (err) {
      setCouponError(err.message || 'الكوبون غير صحيح');
    } finally {
      setCouponLoading(false);
    }
  };

  const handleRemoveCoupon = () => {
    setAppliedCouponCode('');
    setCouponInput('');
    setCouponError('');
    setCouponSuccess('');
  };

  const validate = () => {
    const next = {};
    const nameCheck = isValidFullName(customerName);
    if (!nameCheck.valid) {
      next.name = nameCheck.error;
    }
    if (!isValidEgyptianPhone(customerPhone)) {
      next.phone = isAr
        ? 'رقم الموبايل يجب أن يبدأ بـ 010 أو 011 أو 012 أو 015 ويتكون من 11 رقماً.'
        : 'Please enter a valid 11-digit Egyptian mobile number.';
    }
    if (!governorate.trim()) {
      next.governorate = isAr ? 'يرجى اختيار المحافظة.' : 'Please select governorate.';
    }
    if (area.trim().length < 2) {
      next.area = isAr ? 'يرجى إدخال المنطقة أو المدينة.' : 'Please enter area or city.';
    }
    if (customerAddress.trim().length < 5) {
      next.address = isAr
        ? 'يرجى إدخال العنوان بالتفصيل.'
        : 'Please enter your full delivery address.';
    }
    setErrors(next);
    if (next.name) nameRef.current?.focus();
    else if (next.phone) phoneRef.current?.focus();
    else if (next.governorate) govRef.current?.focus();
    else if (next.area) areaRef.current?.focus();
    else if (next.address) addressRef.current?.focus();
    return Object.keys(next).length === 0;
  };


  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!validate() || submitting || submitLockRef.current) return;
    submitLockRef.current = true;
    setSubmitting(true);

    const order = await createOrder({
      customerName: customerName.trim().replace(/\s+/g, ' '),
      customerPhone,
      customerEmail: user?.email || '',
      customerGovernorate: governorate,
      customerArea: area,
      customerAddress,
      notes,
      couponCode: couponEval.valid ? appliedCouponCode : '',
      paymentProvider: 'cod',
      itemsOverride: itemsToPurchase,
      isDirectBuy,
      removePurchasedFromCart: fromCart,
      lang,
      idempotencyKey: idempotencyKeyRef.current,
    });

    if (!order || order.error || order.stockInvalid || order.couponInvalid) {
      setErrors((prev) => ({
        ...prev,
        stock: order?.error || (isAr ? 'حدث خطأ أثناء تأكيد الطلب.' : 'Could not complete order.'),
      }));
      if (order?.couponInvalid) {
        setCouponError(order.error || 'الكوبون غير صحيح');
        setCouponSuccess('');
        setAppliedCouponCode('');
      }
      submitLockRef.current = false;
      setSubmitting(false);
      return;
    }

    setCompletedOrder(order);
    // Keep the saved order addressable after refresh without ever recreating it.
    navigate(`/checkout?order=${encodeURIComponent(order.id)}`, { replace: true });

    const waUrl = order._whatsappUrl || buildOrderWhatsAppUrl(order, lang, storeSettings?.whatsappIntl, true);
    try {
      window.open(waUrl, '_blank', 'noopener,noreferrer');
    } catch {
      // Fallback button remains visible below
    }

    setSubmitting(false);
  };

  const handleDownloadReceiptPdf = async () => {
    if (!hiddenReceiptRef.current || !completedOrder) return;
    setExportingReceipt(true);
    try {
      await downloadReceiptPdf(hiddenReceiptRef.current, completedOrder.id);
      showToast(isAr ? 'تم تحميل إيصال PDF بنجاح' : 'PDF receipt downloaded', 'success');
    } catch (error) {
      console.warn('[Bambino] PDF receipt export failed.', error);
      showToast(isAr ? 'تعذّر إنشاء الإيصال. افتح صفحة تفاصيل الطلب وحاول مرة أخرى.' : 'Could not create the receipt. Open order details and try again.', 'error');
    } finally {
      setExportingReceipt(false);
    }
  };

  const activeReceiptOrder = completedOrder || {
    id: 'PREVIEW',
    createdAt: new Date().toISOString(),
    customerName: customerName.trim(),
    customerPhone: customerPhone.trim(),
    customerAddress: [governorate, area, customerAddress].filter(Boolean).join(' — '),
    notes: notes.trim(),
    items: itemsToPurchase,
    subtotal: exactSubtotal,
    couponCode: couponEval.valid ? appliedCouponCode : null,
    couponDiscount,
    total: finalTotal,
  };

  return (
    <div className="boutique-container py-6 sm:py-10 pb-28 lg:pb-12">
      <SeoManager noindex />

      {completedOrder ? (
        <section className="max-w-xl mx-auto boutique-card p-4 sm:p-7 text-center space-y-4 sm:space-y-5" aria-live="polite">
          <div className="flex justify-center">
            <div className="w-14 h-14 sm:w-16 sm:h-16 rounded-full bg-emerald-50 dark:bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 flex items-center justify-center text-2xl sm:text-3xl">
              <FontAwesomeIcon icon={faCheckCircle} />
            </div>
          </div>
          <div className="space-y-1.5">
            <p className="text-[11px] font-bold tracking-[0.16em] text-brand-deep dark:text-brand-rose uppercase">Bambino Baby Stroller</p>
            <h1 className="font-heading font-extrabold text-[clamp(1.35rem,5vw,1.75rem)] text-ink dark:text-ink-dark">
              {isAr ? 'تم استلام طلبك بنجاح!' : 'Your order was received!'}
            </h1>
            <p className="text-xs sm:text-sm text-ink-muted dark:text-ink-darkMuted leading-relaxed">
              {isAr
                ? 'شكراً لثقتك في Bambino. طلبك اتسجل بنجاح، وتفاصيل الإيصال جاهزة.'
                : 'Thank you for choosing Bambino. Your order is saved and your receipt details are ready.'}
            </p>
          </div>

          <div className="rounded-2xl border border-brand-rose/60 bg-brand-blush dark:bg-surface-darkElevated p-4 space-y-3 text-start">
            <div className="text-center">
              <p className="text-xs text-ink-muted dark:text-ink-darkMuted">{isAr ? 'رقم الطلب' : 'Order number'}</p>
              <p className="font-heading font-extrabold text-lg sm:text-xl tracking-wide text-brand-deep dark:text-brand-rose tabular-nums" dir="ltr">#{completedOrder.id}</p>
            </div>
            <div className="grid grid-cols-2 gap-3 border-t border-brand-rose/40 pt-3 text-xs sm:text-sm">
              <div>
                <p className="text-ink-muted">{isAr ? 'عدد المنتجات' : 'Products'}</p>
                <p className="font-bold text-ink dark:text-ink-dark">{completedOrder.items.reduce((sum, item) => sum + Number(item.quantity || 0), 0)}</p>
              </div>
              <div>
                <p className="text-ink-muted">{isAr ? 'الإجمالي النهائي' : 'Final total'}</p>
                <p className="font-bold text-brand-deep dark:text-brand-rose">{fmt(completedOrder.total)}</p>
              </div>
              <div>
                <p className="text-ink-muted">{isAr ? 'طريقة الدفع' : 'Payment'}</p>
                <p className="font-semibold text-ink dark:text-ink-dark">{completedOrder.paymentMethod || (isAr ? 'الدفع عند الاستلام' : 'Cash on delivery')}</p>
              </div>
              <div>
                <p className="text-ink-muted">{isAr ? 'تاريخ الطلب' : 'Order date'}</p>
                <p className="font-semibold text-ink dark:text-ink-dark">{formatDateTimeArabic(completedOrder.createdAt)}</p>
              </div>
            </div>
          </div>

          <div className="rounded-2xl border border-[#b8e6c7] dark:border-emerald-500/30 bg-emerald-50/80 dark:bg-emerald-500/10 p-3.5 text-start">
            <div className="flex items-center gap-2 font-bold text-sm text-emerald-800 dark:text-emerald-300">
              <FontAwesomeIcon icon={faWhatsapp} />
              {isAr ? 'تفاصيل طلبك جاهزة على WhatsApp' : 'Your order details are ready on WhatsApp'}
            </div>
            <p className="text-xs sm:text-sm text-emerald-900/80 dark:text-emerald-200/80 mt-1.5 leading-relaxed">
              {isAr
                ? 'فتحنا لك WhatsApp برسالة تحتوي على تفاصيل طلبك. راجع الرسالة واضغط إرسال لتأكيد مشاركتها معنا.'
                : 'WhatsApp opens with your complete order message. Review it and press Send to share it with us.'}
            </p>
            <a
              href={buildOrderWhatsAppUrl(completedOrder, lang, storeSettings?.whatsappIntl)}
              target="_blank"
              rel="noopener noreferrer"
              className="mt-3 w-full min-h-11 inline-flex items-center justify-center gap-2 rounded-xl bg-whatsapp hover:bg-whatsapp-dark text-white font-semibold px-4 py-3 text-sm"
            >
              <FontAwesomeIcon icon={faWhatsapp} />
              {isAr ? 'فتح WhatsApp مرة أخرى' : 'Open WhatsApp again'}
            </a>
          </div>

          <div className="grid grid-cols-1 gap-2.5">
            <button
              type="button"
              onClick={handleDownloadReceiptPdf}
              disabled={exportingReceipt}
              className="btn-primary w-full min-h-12 rounded-xl text-sm sm:text-base disabled:opacity-60"
            >
              <FontAwesomeIcon icon={faFilePdf} />
              {exportingReceipt
                ? (isAr ? 'جاري تجهيز الإيصال...' : 'Preparing receipt...')
                : (isAr ? 'تحميل الإيصال PDF' : 'Download PDF Receipt')}
            </button>
            <Link to={`/receipt/${completedOrder.id}`} className="btn-secondary w-full min-h-12 rounded-xl text-sm">
              <FontAwesomeIcon icon={faReceipt} />
              {isAr ? 'عرض تفاصيل الطلب والإيصال' : 'View Order & Receipt Details'}
            </Link>
          </div>
          <p className="text-[11px] sm:text-xs text-ink-muted dark:text-ink-darkMuted">
            {isAr
              ? 'تقدر تحتفظ بنسخة PDF من إيصال طلبك أو تبعته لنا مباشرة من زر المشاركة داخل صفحة الإيصال.'
              : 'You can save the PDF receipt or share it from the receipt page using the share button.'}
          </p>
          <div className="flex items-center justify-center gap-4 pt-1 text-xs font-semibold">
            <Link to={`/orders/${completedOrder.id}`} className="text-brand-deep dark:text-brand-rose hover:underline">
              {isAr ? 'متابعة حالة الطلب' : 'Track Order'}
            </Link>
            <span className="text-ink-muted/40">•</span>
            <Link to="/" className="text-ink-soft dark:text-ink-darkMuted hover:text-brand-deep hover:underline">
              {isAr ? 'العودة للمتجر' : 'Back to Store'}
            </Link>
          </div>
        </section>
      ) : (
        <>
          <div className="mb-6">
            <nav className="text-xs text-ink-muted dark:text-ink-darkMuted mb-2 flex items-center gap-2">
              <Link to="/" className="hover:text-brand-deep">{t('nav.home')}</Link>
              <span>/</span>
              <span className="text-ink dark:text-ink-dark font-medium">{t('checkout.title')}</span>
            </nav>
            <h1 className="font-heading font-extrabold text-xl sm:text-3xl text-ink dark:text-ink-dark">
              {isAr ? 'إتمام الطلب' : 'Checkout'}
            </h1>
          </div>

          <form onSubmit={handleSubmit} className="grid grid-cols-1 lg:grid-cols-12 gap-5 lg:gap-8" noValidate>
            <div className="order-1 lg:col-span-7 space-y-5">
              <div className="boutique-card p-4 sm:p-6 space-y-4">
                <h2 className="font-heading font-bold text-base sm:text-lg text-ink dark:text-ink-dark">
                  {isAr ? 'بيانات الطلب والتوصيل' : 'Order & Delivery Details'}
                </h2>

                {errors.stock && (
                  <p className="text-xs font-medium text-rose-600 bg-rose-50 dark:bg-rose-500/15 px-3.5 py-2.5 rounded-2xl">
                    {errors.stock}
                  </p>
                )}

                {/* 1. Full Name */}
                <div>
                  <label htmlFor="customerName" className="boutique-label">
                    الاسم بالكامل
                  </label>
                  <input
                    ref={nameRef}
                    id="customerName"
                    type="text"
                    autoComplete="name"
                    value={customerName}
                    onChange={(e) => {
                      const val = e.target.value.replace(/[0-9٠-٩]/g, '');
                      setCustomerName(val);
                      if (errors.name) setErrors((p) => ({ ...p, name: undefined }));
                    }}
                    placeholder="اكتب اسمك الثنائي أو الثلاثي"
                    className={`boutique-input ${errors.name ? 'border-rose-500' : ''}`}
                  />
                  {errors.name && <p className="text-xs text-rose-500 mt-1">{errors.name}</p>}
                </div>

                {/* 2. Phone Number (Egyptian 11 digits, numeric only, LTR) */}
                <div>
                  <label htmlFor="customerPhone" className="boutique-label">
                    رقم الموبايل
                  </label>
                  <input
                    ref={phoneRef}
                    id="customerPhone"
                    type="tel"
                    inputMode="numeric"
                    autoComplete="tel"
                    dir="ltr"
                    maxLength={11}
                    value={customerPhone}
                    onChange={(e) => {
                      const digits = e.target.value.replace(/\D/g, '').slice(0, 11);
                      setCustomerPhone(digits);
                      if (errors.phone) setErrors((p) => ({ ...p, phone: undefined }));
                    }}
                    placeholder="01XXXXXXXXX"
                    className={`boutique-input tabular-nums text-left ${errors.phone ? 'border-rose-500' : ''}`}
                  />
                  {errors.phone && <p className="text-xs text-rose-500 mt-1">{errors.phone}</p>}
                </div>

                {/* 3. Hidden Coupon Code Input (Optional — never shows available codes) */}
                <div className="pt-2 border-t border-[#f3dbe6]/70 dark:border-[#452438]">
                  <label htmlFor="couponCode" className="boutique-label flex items-center gap-1.5">
                    <FontAwesomeIcon icon={faTag} className="text-brand-pink text-xs" />
                    <span>كود الخصم</span>
                  </label>
                  <div className="flex items-stretch gap-2">
                    <input
                      id="couponCode"
                      type="text"
                      dir="ltr"
                      value={couponInput}
                      disabled={!!appliedCouponCode}
                      onChange={(e) => {
                        setCouponInput(e.target.value.toUpperCase());
                        if (couponError) setCouponError('');
                      }}
                      placeholder="اكتب كود الخصم لو عندك كوبون"
                      className="boutique-input flex-1 text-left uppercase font-semibold tracking-wider disabled:opacity-70"
                    />
                    {appliedCouponCode ? (
                      <button
                        type="button"
                        onClick={handleRemoveCoupon}
                        className="shrink-0 inline-flex items-center gap-1.5 rounded-xl sm:rounded-2xl bg-rose-50 dark:bg-rose-500/15 text-rose-600 dark:text-rose-300 px-3.5 sm:px-4 text-xs font-bold hover:bg-rose-100 transition-colors"
                      >
                        <FontAwesomeIcon icon={faXmark} />
                        <span>إزالة</span>
                      </button>
                    ) : (
                      <button
                        type="button"
                        disabled={couponLoading}
                        onClick={handleApplyCoupon}
                        className="btn-secondary shrink-0 px-3.5 sm:px-5 whitespace-nowrap disabled:opacity-60"
                      >
                        {couponLoading ? '...' : 'تطبيق الكوبون'}
                      </button>
                    )}
                  </div>
                  {couponError && <p className="text-xs text-rose-500 mt-1.5 font-medium">{couponError}</p>}
                  {couponSuccess && appliedCouponCode && (
                    <p className="text-xs text-emerald-600 dark:text-emerald-400 mt-1.5 font-semibold">
                      {couponSuccess} — خصم {fmt(couponDiscount)}
                    </p>
                  )}
                </div>

                {/* 4. Delivery Information */}
                <div className="pt-2 border-t border-[#f3dbe6]/70 dark:border-[#452438] grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  <div>
                    <label htmlFor="governorate" className="boutique-label">
                      المحافظة
                    </label>
                    <select
                      ref={govRef}
                      id="governorate"
                      value={governorate}
                      onChange={(e) => {
                        setGovernorate(e.target.value);
                        if (errors.governorate) setErrors((p) => ({ ...p, governorate: undefined }));
                      }}
                      className={`boutique-input ${errors.governorate ? 'border-rose-500' : ''}`}
                    >
                      <option value="">اختر المحافظة</option>
                      {EGYPT_GOVERNORATES.map((g) => (
                        <option key={g} value={g}>{g}</option>
                      ))}
                    </select>
                    {errors.governorate && <p className="text-xs text-rose-500 mt-1">{errors.governorate}</p>}
                  </div>
                  <div>
                    <label htmlFor="area" className="boutique-label">
                      المنطقة / المدينة
                    </label>
                    <input
                      ref={areaRef}
                      id="area"
                      type="text"
                      value={area}
                      onChange={(e) => {
                        setArea(e.target.value);
                        if (errors.area) setErrors((p) => ({ ...p, area: undefined }));
                      }}
                      placeholder="مثال: مدينة نصر، المعادي..."
                      className={`boutique-input ${errors.area ? 'border-rose-500' : ''}`}
                    />
                    {errors.area && <p className="text-xs text-rose-500 mt-1">{errors.area}</p>}
                  </div>
                  <div className="sm:col-span-2">
                    <label htmlFor="customerAddress" className="boutique-label">
                      العنوان بالتفصيل
                    </label>
                    <input
                      ref={addressRef}
                      id="customerAddress"
                      type="text"
                      autoComplete="street-address"
                      value={customerAddress}
                      onChange={(e) => {
                        setCustomerAddress(e.target.value);
                        if (errors.address) setErrors((p) => ({ ...p, address: undefined }));
                      }}
                      placeholder="اسم الشارع، رقم العمارة، الدور، الشقة"
                      className={`boutique-input ${errors.address ? 'border-rose-500' : ''}`}
                    />
                    {errors.address && <p className="text-xs text-rose-500 mt-1">{errors.address}</p>}
                  </div>
                  <div className="sm:col-span-2">
                    <label htmlFor="orderNotes" className="boutique-label">
                      ملاحظات الطلب
                    </label>
                    <textarea
                      id="orderNotes"
                      rows={2}
                      value={notes}
                      onChange={(e) => setNotes(e.target.value)}
                      placeholder="أي تفاصيل إضافية تخص التوصيل أو الطلب"
                      className="boutique-input resize-none"
                    />
                  </div>
                </div>
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="hidden lg:inline-flex btn-primary w-full py-3.5 rounded-full text-base"
              >
                <FontAwesomeIcon icon={faBagShopping} />
                <span>{submitting ? 'جاري تأكيد الطلب...' : 'تأكيد الطلب'}</span>
              </button>
            </div>

            {/* 5. Order Summary */}
            <div className="order-2 lg:col-span-5">
              <div className="boutique-card p-4 sm:p-6 sticky top-24 space-y-4">
                <button
                  type="button"
                  onClick={() => setSummaryOpen((o) => !o)}
                  className="w-full flex items-center justify-between lg:cursor-default"
                >
                  <span className="font-heading font-bold text-base sm:text-lg text-ink dark:text-ink-dark">
                    {t('checkout.orderSummary')} ({itemCount})
                  </span>
                  <span className="flex items-center gap-2 lg:hidden text-xs font-semibold text-brand-deep dark:text-brand-rose">
                    <span className="tabular-nums">{fmt(finalTotal)}</span>
                    <FontAwesomeIcon icon={faChevronDown} className={`transition-transform ${summaryOpen ? 'rotate-180' : ''}`} />
                  </span>
                </button>

                <div className={`${summaryOpen ? 'block' : 'hidden'} lg:block space-y-3 divide-y divide-[#f3dbe6] dark:divide-[#452438]`}>
                  {itemsToPurchase.map((item, idx) => (
                    <div key={`${item.productId}-${idx}`} className="pt-3 first:pt-0 flex items-center gap-3">
                      <img
                        src={item.image}
                        alt={item.name}
                        className="w-12 h-12 sm:w-14 sm:h-14 rounded-xl object-contain bg-white p-0.5 shrink-0 border border-[#f3dbe6]"
                      />
                      <div className="flex-1 min-w-0">
                        <p className="font-bold text-xs sm:text-sm truncate">{item.name}</p>
                        {item.variantLabel && <p className="text-[11px] text-ink-muted truncate">{item.variantLabel}</p>}
                        <p className="text-[11px] text-ink-muted tabular-nums">
                          {item.quantity} × {fmt(item.unitPrice)}
                        </p>
                      </div>
                      <p className="font-bold text-xs sm:text-sm tabular-nums text-brand-deep dark:text-brand-rose shrink-0">
                        {fmt(item.unitPrice * item.quantity)}
                      </p>
                    </div>
                  ))}
                </div>

                <div className="pt-3 border-t border-[#f3dbe6] dark:border-[#452438] space-y-2 text-xs sm:text-sm tabular-nums">
                  <div className="flex justify-between text-ink-soft dark:text-ink-darkMuted">
                    <span>المجموع الفرعي</span>
                    <span>{fmt(exactSubtotal)}</span>
                  </div>
                  {productDiscountTotal > 0 && (
                    <div className="flex justify-between text-emerald-600 dark:text-emerald-400">
                      <span>خصومات المنتجات</span>
                      <span>-{fmt(productDiscountTotal)}</span>
                    </div>
                  )}
                  {couponEval.valid && couponDiscount > 0 && (
                    <div className="flex justify-between text-emerald-600 dark:text-emerald-400 font-semibold">
                      <span>
                        خصم الكوبون (<span dir="ltr">{appliedCouponCode}</span>)
                      </span>
                      <span>-{fmt(couponDiscount)}</span>
                    </div>
                  )}
                  <div className="flex justify-between text-xs text-ink-muted">
                    <span>مصاريف الشحن</span>
                    <span>{t('cart.shippingNote')}</span>
                  </div>
                  <div className="flex justify-between items-baseline pt-2 border-t border-dashed border-[#f3dbe6] dark:border-[#452438]">
                    <span className="font-heading font-bold text-sm sm:text-base">الإجمالي النهائي</span>
                    <span className="font-heading font-extrabold text-xl sm:text-2xl text-brand-deep dark:text-brand-rose">
                      {fmt(finalTotal)}
                    </span>
                  </div>
                </div>

                {/* 6. Mobile Place Order Button */}
                <button
                  type="submit"
                  disabled={submitting}
                  className="lg:hidden btn-primary w-full py-3.5 rounded-full text-sm sm:text-base"
                >
                  <FontAwesomeIcon icon={faBagShopping} />
                  <span>{submitting ? 'جاري تأكيد الطلب...' : 'تأكيد الطلب'}</span>
                </button>
              </div>
            </div>
          </form>
        </>
      )}

      {/* Off-screen high-resolution receipt template rendered automatically for PNG generation */}
      <div className="fixed -left-[9999px] top-0 w-[680px] pointer-events-none" aria-hidden="true">
        <div
          ref={hiddenReceiptRef}
          dir={isAr ? 'rtl' : 'ltr'}
          className="bg-white text-[#321527] rounded-3xl overflow-hidden border border-[#f3dbe6]"
        >
          <div
            style={{ background: 'linear-gradient(135deg, #321527 0%, #791344 55%, #D90070 100%)' }}
            className="text-white p-7 flex items-center justify-between"
          >
            <BrandLogo inverse />
            <div className="text-end tabular-nums">
              <p className="text-xs text-white/85">{t('receipt.title')}</p>
              <p className="font-heading font-extrabold text-2xl">{activeReceiptOrder.id}</p>
              <p className="text-xs text-white/80">{formatDateTimeArabic(activeReceiptOrder.createdAt)}</p>
            </div>
          </div>

          <div className="p-6 bg-[#FFF0F6] grid grid-cols-2 gap-4 text-sm text-start border-b border-[#f3dbe6]">
            <div>
              <p className="text-xs text-[#7B5E6F]">{isAr ? 'العميل' : 'Customer'}</p>
              <p className="font-bold text-base">{activeReceiptOrder.customerName}</p>
            </div>
            <div>
              <p className="text-xs text-[#7B5E6F]">{isAr ? 'الموبايل' : 'Phone'}</p>
              <p className="font-bold text-base tabular-nums" dir="ltr" style={{ textAlign: isAr ? 'right' : 'left' }}>
                {activeReceiptOrder.customerPhone}
              </p>
            </div>
            {activeReceiptOrder.customerAddress && (
              <div className="col-span-2">
                <p className="text-xs text-[#7B5E6F]">{isAr ? 'عنوان التوصيل' : 'Delivery Address'}</p>
                <p className="font-semibold">{activeReceiptOrder.customerAddress}</p>
              </div>
            )}
          </div>

          <div className="p-6 space-y-4">
            {activeReceiptOrder.items.map((item, idx) => (
              <div key={idx} className="flex items-center gap-4 pb-3 border-b border-[#f8e8f0] last:border-b-0">
                <img
                  src={item.image}
                  alt={item.name}
                  className="w-16 h-16 rounded-xl object-contain bg-[#FFF9FC] p-1 border border-[#f3dbe6]"
                />
                <div className="flex-1 text-start">
                  <p className="font-bold text-sm">{item.name}</p>
                  {item.variantLabel && <p className="text-xs text-[#7B5E6F]">{item.variantLabel}</p>}
                  <p className="text-xs text-[#5A3A4D] tabular-nums">
                    {item.quantity} × {fmt(item.unitPrice)}
                  </p>
                </div>
                <p className="font-extrabold text-base text-[#D90070] tabular-nums">
                  {fmt(Number(item.unitPrice) * Number(item.quantity))}
                </p>
              </div>
            ))}

            {activeReceiptOrder.notes && (
              <div className="rounded-xl bg-[#FFF9FC] border border-[#f3dbe6] p-3 text-xs text-start">
                <strong>{isAr ? 'ملاحظات:' : 'Notes:'}</strong> {activeReceiptOrder.notes}
              </div>
            )}

            <div className="pt-3 border-t-2 border-dashed border-[#f3dbe6] space-y-1.5 text-sm tabular-nums">
              <div className="flex justify-between">
                <span>المجموع الفرعي</span>
                <span>{fmt(activeReceiptOrder.subtotal ?? activeReceiptOrder.total)}</span>
              </div>
              {Number(activeReceiptOrder.couponDiscount) > 0 && (
                <div className="flex justify-between text-emerald-700 font-semibold">
                  <span>خصم الكوبون ({activeReceiptOrder.couponCode})</span>
                  <span>-{fmt(activeReceiptOrder.couponDiscount)}</span>
                </div>
              )}
              <div className="flex justify-between text-xs text-[#7B5E6F]">
                <span>مصاريف الشحن</span>
                <span>{t('cart.shippingNote')}</span>
              </div>
              <div className="flex justify-between items-baseline pt-2">
                <span className="font-bold text-lg">الإجمالي النهائي</span>
                <span className="font-extrabold text-2xl text-[#D90070]">{fmt(activeReceiptOrder.total)}</span>
              </div>
            </div>
          </div>

          <div className="px-6 py-3.5 bg-[#FFF0F6] flex justify-between text-xs text-[#5A3A4D]">
            <span>{t('footer.note')}</span>
            <span className="font-bold text-[#D90070]">Bambino Baby Stroller</span>
          </div>
        </div>
      </div>
    </div>
  );
}
