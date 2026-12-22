import { useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { motion } from 'framer-motion';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import {
  faArrowLeft,
  faArrowRight,
  faBagShopping,
  faBoxOpen,
  faCheckCircle,
  faCircleXmark,
  faClock,
  faLocationDot,
  faMoneyBillWave,
  faReceipt,
  faTruckFast,
  faBoxesPacking,
} from '@fortawesome/free-solid-svg-icons';
import { useStore } from '../../context/StoreContext';
import { ordersApi } from '../../services/api';
import { useLanguage } from '../../context/LanguageContext';
import EmptyState from '../../components/common/EmptyState';
import SeoManager from '../../components/common/SeoManager';
import { formatDateTimeArabic } from '../../utils/formatters';

const STATUS_CONFIG = {
  pending_whatsapp: {
    step: 0,
    ar: 'قيد المراجعة',
    en: 'Pending',
    icon: faClock,
    cls: 'bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-500/15 dark:text-amber-300 dark:border-amber-500/30',
  },
  pending: {
    step: 0,
    ar: 'قيد المراجعة',
    en: 'Pending',
    icon: faClock,
    cls: 'bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-500/15 dark:text-amber-300 dark:border-amber-500/30',
  },
  received: {
    step: 0,
    ar: 'قيد المراجعة',
    en: 'Pending',
    icon: faClock,
    cls: 'bg-sky-50 text-sky-700 border-sky-200 dark:bg-sky-500/15 dark:text-sky-300 dark:border-sky-500/30',
  },
  contacted: {
    step: 0,
    ar: 'قيد المراجعة',
    en: 'Pending',
    icon: faClock,
    cls: 'bg-indigo-50 text-indigo-700 border-indigo-200 dark:bg-indigo-500/15 dark:text-indigo-300 dark:border-indigo-500/30',
  },
  confirmed: {
    step: 1,
    ar: 'تم تأكيد الطلب',
    en: 'Confirmed',
    icon: faCheckCircle,
    cls: 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-500/15 dark:text-emerald-300 dark:border-emerald-500/30',
  },
  preparing: {
    step: 2,
    ar: 'جاري تجهيز الطلب',
    en: 'Preparing',
    icon: faBoxesPacking,
    cls: 'bg-purple-50 text-purple-700 border-purple-200 dark:bg-purple-500/15 dark:text-purple-300 dark:border-purple-500/30',
  },
  shipped: {
    step: 3,
    ar: 'تم الشحن',
    en: 'Shipped',
    icon: faTruckFast,
    cls: 'bg-blue-50 text-blue-700 border-blue-200 dark:bg-blue-500/15 dark:text-blue-300 dark:border-blue-500/30',
  },
  completed: {
    step: 4,
    ar: 'تم التوصيل',
    en: 'Delivered',
    icon: faBoxOpen,
    cls: 'bg-green-50 text-green-700 border-green-200 dark:bg-green-500/15 dark:text-green-300 dark:border-green-500/30',
  },
  delivered: {
    step: 4,
    ar: 'تم التوصيل',
    en: 'Delivered',
    icon: faBoxOpen,
    cls: 'bg-green-50 text-green-700 border-green-200 dark:bg-green-500/15 dark:text-green-300 dark:border-green-500/30',
  },
  cancelled: {
    step: -1,
    ar: 'تم إلغاء الطلب',
    en: 'Cancelled',
    icon: faCircleXmark,
    cls: 'bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-500/15 dark:text-rose-300 dark:border-rose-500/30',
  },
};

const TIMELINE_STEPS = [
  { key: 'pending_whatsapp', ar: 'قيد المراجعة', en: 'Pending', icon: faClock },
  { key: 'confirmed', ar: 'تم تأكيد الطلب', en: 'Confirmed', icon: faCheckCircle },
  { key: 'preparing', ar: 'جاري تجهيز الطلب', en: 'Preparing', icon: faBoxesPacking },
  { key: 'shipped', ar: 'تم الشحن', en: 'Shipped', icon: faTruckFast },
  { key: 'completed', ar: 'تم التوصيل', en: 'Delivered', icon: faBoxOpen },
];

function StatusBadge({ status, lang }) {
  const cfg = STATUS_CONFIG[status] || STATUS_CONFIG.pending_whatsapp;
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] sm:text-xs font-bold shrink-0 ${cfg.cls}`}
    >
      <FontAwesomeIcon icon={cfg.icon} className="text-[11px] sm:text-xs" />
      <span>{lang === 'ar' ? cfg.ar : cfg.en}</span>
    </span>
  );
}

export default function MyOrdersPage() {
  const { orderId } = useParams();
  const { myOrders: serverMyOrders, orders } = useStore();
  const { t, lang, isRTL } = useLanguage();
  const isAr = lang === 'ar';
  const currency = t('currency');
  const fmt = (n) => `${(Number(n) || 0).toLocaleString('en-US')} ${currency}`;

  const [fetchedOrder, setFetchedOrder] = useState(null);
  const [loadingSingle, setLoadingSingle] = useState(false);

  const myOrders = useMemo(() => {
    const base = Array.isArray(serverMyOrders) ? serverMyOrders : orders;
    return [...base].sort((a, b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0));
  }, [serverMyOrders, orders]);

  const cachedSingle = orderId ? myOrders.find((o) => o.id === orderId) || orders.find((o) => o.id === orderId) : null;

  useEffect(() => {
    if (!orderId || cachedSingle) return;
    let active = true;
    setLoadingSingle(true);
    ordersApi
      .get(orderId)
      .then((res) => {
        if (active && res?.data) setFetchedOrder(res.data);
      })
      .catch(() => {})
      .finally(() => {
        if (active) setLoadingSingle(false);
      });
    return () => {
      active = false;
    };
  }, [orderId, cachedSingle]);

  // Single Order Tracking Details View
  if (orderId) {
    if (loadingSingle) {
      return (
        <div className="min-h-[50vh] flex items-center justify-center">
          <div className="w-9 h-9 rounded-full border-4 border-brand-blush border-t-brand-pink animate-spin" />
        </div>
      );
    }
    const order = cachedSingle || fetchedOrder;
    if (!order) {
      return (
        <div className="boutique-container py-16">
          <SeoManager noindex />
          <EmptyState
            icon={faBagShopping}
            title={isAr ? 'الطلب غير موجود في طلباتك' : 'Order not found in your history'}
            description={
              isAr
                ? 'يمكنك فقط عرض الطلبات التي تم إنشاؤها من هذا المتصفح.'
                : 'You can only view orders placed from this browser.'
            }
            actionLabel={isAr ? 'العودة إلى طلباتي' : 'Back to My Orders'}
            actionTo="/orders"
          />
        </div>
      );
    }

    const cfg = STATUS_CONFIG[order.status] || STATUS_CONFIG.pending_whatsapp;
    const isCancelled = cfg.step === -1;
    const currentStep = isCancelled ? -1 : cfg.step;

    const timestampForStep = (stepKey, idx) => {
      const history = order.statusHistory || [];
      const found = [...history].reverse().find((h) => {
        const s = h.status;
        if (idx === 0) return s === 'pending_whatsapp' || s === 'pending' || s === 'received' || s === 'contacted';
        if (idx === 4) return s === 'completed' || s === 'delivered';
        return s === stepKey;
      });
      return found?.at || (idx === 0 ? order.createdAt : null);
    };

    const paymentLabel =
      order.paymentMethod || (isAr ? 'يُحدد مع المتجر عبر واتساب' : 'Confirmed with store via WhatsApp');

    return (
      <div className="boutique-container py-8 sm:py-12 max-w-4xl pb-28 lg:pb-12">
        <SeoManager noindex />

        <Link
          to="/orders"
          className="inline-flex items-center gap-2 text-xs sm:text-sm font-semibold text-brand-deep dark:text-brand-rose hover:underline mb-5"
        >
          <FontAwesomeIcon icon={isRTL ? faArrowRight : faArrowLeft} className="text-xs" />
          <span>{isAr ? 'العودة إلى طلباتي' : 'Back to My Orders'}</span>
        </Link>

        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          className="space-y-6"
        >
          {/* Header Card */}
          <div className="boutique-card p-5 sm:p-7 flex flex-wrap items-start justify-between gap-4">
            <div>
              <p className="text-xs text-ink-muted dark:text-ink-darkMuted">
                {isAr ? 'رقم الطلب' : 'Order Number'}
              </p>
              <h1 className="font-heading font-extrabold text-xl sm:text-2xl text-ink dark:text-ink-dark tabular-nums mt-0.5">
                {order.id}
              </h1>
              <p className="text-xs text-ink-muted dark:text-ink-darkMuted mt-1">
                {formatDateTimeArabic(order.createdAt)}
              </p>
            </div>
            <StatusBadge status={order.status} lang={lang} />
          </div>

          {/* Tracking Timeline */}
          <div className="boutique-card p-5 sm:p-7 space-y-5">
            <h2 className="font-heading font-bold text-base sm:text-lg text-ink dark:text-ink-dark">
              {isAr ? 'تتبع حالة الطلب' : 'Order Tracking Timeline'}
            </h2>

            {isCancelled ? (
              <div className="rounded-2xl bg-rose-50 dark:bg-rose-500/15 border border-rose-200 dark:border-rose-500/30 p-4 flex items-center gap-3 text-rose-700 dark:text-rose-300 text-sm">
                <FontAwesomeIcon icon={faCircleXmark} className="text-[18px] shrink-0" />
                <span className="font-semibold">
                  {isAr ? 'تم إلغاء هذا الطلب.' : 'This order has been cancelled.'}
                </span>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-5 gap-3 sm:gap-2">
                {TIMELINE_STEPS.map((st, idx) => {
                  const done = idx <= currentStep;
                  const isCurrent = idx === currentStep;
                  const ts = timestampForStep(st.key, idx);
                  return (
                    <div
                      key={st.key}
                      className={`rounded-2xl border p-3 flex sm:flex-col items-center sm:text-center gap-3 sm:gap-2 transition-all ${
                        isCurrent
                          ? 'border-brand-pink bg-brand-blush/80 dark:bg-brand-pink/20 shadow-soft'
                          : done
                          ? 'border-emerald-200 bg-emerald-50/70 dark:border-emerald-500/30 dark:bg-emerald-500/10'
                          : 'border-[#f3dbe6] dark:border-[#452438] opacity-60'
                      }`}
                    >
                      <span
                        className={`w-9 h-9 rounded-full flex items-center justify-center shrink-0 text-[15px] sm:text-base ${
                          isCurrent
                            ? 'bg-bambino-signature text-white'
                            : done
                            ? 'bg-emerald-600 text-white'
                            : 'bg-surface-warm dark:bg-surface-darkElevated text-ink-muted'
                        }`}
                      >
                        <FontAwesomeIcon icon={st.icon} />
                      </span>
                      <div className="min-w-0">
                        <p className="font-heading font-bold text-xs text-ink dark:text-ink-dark">
                          {isAr ? st.ar : st.en}
                        </p>
                        {ts && (
                          <p className="text-[10px] text-ink-muted dark:text-ink-darkMuted mt-0.5 tabular-nums">
                            {formatDateTimeArabic(ts)}
                          </p>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Delivery & Payment Info */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="boutique-card p-5 flex items-start gap-3">
              <span className="w-9 h-9 rounded-xl bg-brand-blush dark:bg-surface-darkElevated text-brand-deep dark:text-brand-rose flex items-center justify-center shrink-0">
                <FontAwesomeIcon icon={faLocationDot} className="text-[15px]" />
              </span>
              <div className="min-w-0">
                <p className="text-xs text-ink-muted">{isAr ? 'عنوان التوصيل' : 'Delivery Address'}</p>
                <p className="font-semibold text-sm text-ink dark:text-ink-dark mt-0.5">
                  {order.customerAddress || (isAr ? 'غير محدد' : 'Not provided')}
                </p>
              </div>
            </div>
            <div className="boutique-card p-5 flex items-start gap-3">
              <span className="w-9 h-9 rounded-xl bg-brand-blush dark:bg-surface-darkElevated text-brand-deep dark:text-brand-rose flex items-center justify-center shrink-0">
                <FontAwesomeIcon icon={faMoneyBillWave} className="text-[15px]" />
              </span>
              <div className="min-w-0">
                <p className="text-xs text-ink-muted">{isAr ? 'طريقة الدفع' : 'Payment Method'}</p>
                <p className="font-semibold text-sm text-ink dark:text-ink-dark mt-0.5">
                  {paymentLabel}
                </p>
              </div>
            </div>
          </div>

          {/* Items */}
          <div className="boutique-card p-5 sm:p-7 space-y-4">
            <h2 className="font-heading font-bold text-base sm:text-lg text-ink dark:text-ink-dark">
              {isAr ? 'المنتجات' : 'Items'}
            </h2>
            <div className="divide-y divide-[#f3dbe6] dark:divide-[#452438]">
              {order.items.map((item, idx) => (
                <div key={`${item.productId}-${idx}`} className="py-3.5 first:pt-0 last:pb-0 flex items-center gap-3.5">
                  <img
                    src={item.image}
                    alt={item.name}
                    className="w-16 h-16 sm:w-20 sm:h-20 rounded-2xl object-contain bg-white p-1 border border-[#f3dbe6] shrink-0"
                  />
                  <div className="flex-1 min-w-0">
                    <p className="font-heading font-bold text-sm text-ink dark:text-ink-dark line-clamp-2">
                      {item.name}
                    </p>
                    {item.variantLabel && (
                      <p className="text-xs text-ink-muted mt-0.5">{item.variantLabel}</p>
                    )}
                    <p className="text-xs text-ink-soft dark:text-ink-darkMuted mt-1 tabular-nums">
                      {item.quantity} × {fmt(item.unitPrice)}
                    </p>
                  </div>
                  <p className="font-heading font-extrabold text-sm sm:text-base text-brand-deep dark:text-brand-rose tabular-nums shrink-0">
                    {fmt(Number(item.unitPrice) * Number(item.quantity))}
                  </p>
                </div>
              ))}
            </div>

            <div className="pt-4 border-t border-[#f3dbe6] dark:border-[#452438] space-y-2 tabular-nums">
              {Number(order.subtotal) > 0 && Number(order.couponDiscount) > 0 && (
                <div className="flex justify-between text-xs sm:text-sm text-ink-soft dark:text-ink-darkMuted">
                  <span>{isAr ? 'المجموع الفرعي' : 'Subtotal'}</span>
                  <span>{fmt(order.subtotal)}</span>
                </div>
              )}
              {order.couponCode && Number(order.couponDiscount) > 0 && (
                <div className="flex justify-between text-xs sm:text-sm text-emerald-600 dark:text-emerald-400 font-semibold">
                  <span>
                    {isAr ? 'خصم الكوبون' : 'Coupon Discount'} (<span dir="ltr">{order.couponCode}</span>)
                  </span>
                  <span>-{fmt(order.couponDiscount)}</span>
                </div>
              )}
              {Number(order.shippingFee) > 0 && (
                <div className="flex justify-between text-xs sm:text-sm text-ink-soft dark:text-ink-darkMuted">
                  <span>{isAr ? 'مصاريف الشحن' : 'Shipping'}</span>
                  <span>{fmt(order.shippingFee)}</span>
                </div>
              )}
              <div className="flex flex-wrap items-center justify-between gap-4 pt-1">
                <div>
                  <p className="text-xs text-ink-muted">{t('cart.total')}</p>
                  <p className="font-heading font-extrabold text-2xl text-brand-deep dark:text-brand-rose">
                    {fmt(order.total)}
                  </p>
                </div>
                <Link to={`/receipt/${order.id}`} className="btn-primary rounded-full py-2.5 px-5 text-xs sm:text-sm">
                  <FontAwesomeIcon icon={faReceipt} className="text-[14px]" />
                  <span>{isAr ? 'عرض أو تحميل الإيصال' : 'View / Download Receipt'}</span>
                </Link>
              </div>
            </div>
          </div>
        </motion.div>
      </div>
    );
  }

  // My Orders List View
  return (
    <div className="boutique-container py-8 sm:py-12 pb-28 lg:pb-12">
      <SeoManager noindex />

      <div className="mb-8">
        <nav className="text-xs text-ink-muted dark:text-ink-darkMuted mb-2 flex items-center gap-2">
          <Link to="/" className="hover:text-brand-deep">{t('nav.home')}</Link>
          <span>/</span>
          <span className="text-ink dark:text-ink-dark font-medium">
            {isAr ? 'طلباتي' : 'My Orders'}
          </span>
        </nav>
        <h1 className="font-heading font-extrabold text-2xl sm:text-3xl text-ink dark:text-ink-dark">
          {isAr ? 'طلباتي' : 'My Orders'}
        </h1>
        <p className="text-xs sm:text-sm text-ink-muted dark:text-ink-darkMuted mt-1">
          {isAr
            ? 'تابع حالة طلباتك المحفوظة على هذا المتصفح. تتحدث الحالة تلقائيًا عند تعديلها من لوحة الإدارة.'
            : 'Track the status of orders placed from this browser. Status updates sync automatically across tabs.'}
        </p>
      </div>

      {myOrders.length === 0 ? (
        <EmptyState
          icon={faBagShopping}
          title={isAr ? 'لا توجد طلبات حتى الآن' : 'No orders yet'}
          description={
            isAr
              ? 'ستظهر جميع طلباتك هنا فور إتمام أول طلب من المتجر.'
              : 'Your orders will appear here right after you place your first order.'
          }
          actionLabel={t('cart.startShopping')}
          actionTo="/products"
        />
      ) : (
        <div className="space-y-4">
          {myOrders.map((order) => {
            const firstItem = order.items?.[0];
            const totalQty = (order.items || []).reduce((s, i) => s + Number(i.quantity || 1), 0);
            const paymentLabel =
              order.paymentMethod || (isAr ? 'يُحدد عبر واتساب' : 'Via WhatsApp');

            return (
              <motion.article
                key={order.id}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                className="boutique-card p-4 sm:p-6 space-y-4"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[#f3dbe6] dark:border-[#452438]">
                  <div className="tabular-nums">
                    <p className="font-heading font-extrabold text-sm sm:text-base text-brand-deep dark:text-brand-rose">
                      {order.id}
                    </p>
                    <p className="text-[11px] text-ink-muted">{formatDateTimeArabic(order.createdAt)}</p>
                  </div>
                  <StatusBadge status={order.status} lang={lang} />
                </div>

                <div className="flex items-center gap-3.5">
                  {firstItem?.image && (
                    <div className="relative shrink-0">
                      <img
                        src={firstItem.image}
                        alt={firstItem.name}
                        className="w-16 h-16 sm:w-20 sm:h-20 rounded-2xl object-contain bg-white p-1 border border-[#f3dbe6]"
                      />
                      {order.items.length > 1 && (
                        <span className="absolute -bottom-1 -end-1 rounded-full bg-brand-plum text-white text-[10px] font-bold px-1.5 py-0.5 tabular-nums">
                          +{order.items.length - 1}
                        </span>
                      )}
                    </div>
                  )}
                  <div className="flex-1 min-w-0 space-y-1">
                    <p className="font-heading font-bold text-sm sm:text-base text-ink dark:text-ink-dark line-clamp-1">
                      {firstItem?.name || (isAr ? 'طلب' : 'Order')}
                    </p>
                    <p className="text-xs text-ink-muted tabular-nums">
                      {isAr ? `الكمية: ${totalQty}` : `Qty: ${totalQty}`} • {paymentLabel}
                    </p>
                    {order.customerAddress && (
                      <p className="text-xs text-ink-soft dark:text-ink-darkMuted truncate flex items-center gap-1">
                        <FontAwesomeIcon icon={faLocationDot} className="text-[11px] text-brand-pink" />
                        <span>{order.customerAddress}</span>
                      </p>
                    )}
                  </div>
                  <div className="text-end shrink-0 tabular-nums">
                    <p className="text-[11px] text-ink-muted">{t('cart.total')}</p>
                    <p className="font-heading font-extrabold text-base sm:text-lg text-ink dark:text-ink-dark">
                      {fmt(order.total)}
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-end gap-2 pt-3 border-t border-[#f3dbe6] dark:border-[#452438]">
                  <Link
                    to={`/receipt/${order.id}`}
                    className="btn-secondary rounded-full py-2 px-4 text-xs sm:text-sm"
                  >
                    <FontAwesomeIcon icon={faReceipt} className="text-[13px]" />
                    <span>{isAr ? 'عرض الإيصال' : 'Receipt'}</span>
                  </Link>
                  <Link
                    to={`/orders/${order.id}`}
                    className="btn-primary rounded-full py-2 px-4 text-xs sm:text-sm"
                  >
                    <span>{isAr ? 'تفاصيل الطلب وتتبع الحالة' : 'Order Details'}</span>
                  </Link>
                </div>
              </motion.article>
            );
          })}
        </div>
      )}
    </div>
  );
}
