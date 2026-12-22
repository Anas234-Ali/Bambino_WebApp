import { useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import {
  faCheckCircle,
  faClock,
  faCopy,
  faEye,
  faEyeSlash,
  faMagnifyingGlass,
  faPen,
  faPercent,
  faPlus,
  faPowerOff,
  faRotateLeft,
  faTag,
  faTicket,
  faTrash,
  faXmark,
} from '@fortawesome/free-solid-svg-icons';
import { useStore } from '../../context/StoreContext';
import { useToast } from '../../context/ToastContext';
import ConfirmModal from '../../components/common/ConfirmModal';
import {
  generateUniqueCouponCode,
  getCouponStatus,
  normalizeCouponCode,
} from '../../services/couponService';
import { formatDateTimeArabic, formatPrice, normalizePhone } from '../../utils/formatters';

const STATUS_META = {
  active: {
    label: 'نشط',
    cls: 'bg-emerald-50 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-400',
  },
  disabled: {
    label: 'معطّل',
    cls: 'bg-gray-100 text-gray-600 dark:bg-surface-darkElevated dark:text-ink-darkMuted',
  },
  expired: {
    label: 'منتهي',
    cls: 'bg-rose-50 text-rose-600 dark:bg-rose-500/15 dark:text-rose-400',
  },
  scheduled: {
    label: 'مجدول',
    cls: 'bg-amber-50 text-amber-700 dark:bg-amber-500/15 dark:text-amber-400',
  },
  limit_reached: {
    label: 'وصل للحد الأقصى',
    cls: 'bg-purple-50 text-purple-700 dark:bg-purple-500/15 dark:text-purple-300',
  },
};

const EMPTY_COUPON = {
  name: '',
  code: '',
  description: '',
  discountType: 'percentage',
  discountValue: '',
  minOrderAmount: '',
  maxOrderAmount: '',
  maxDiscountAmount: '',
  startDate: '',
  expirationDate: '',
  active: true,
  visibility: 'hidden',
  combinable: false,
  maxTotalUses: '',
  maxUsesPerCustomer: '',
  firstOrderOnly: false,
  allowedCustomersText: '',
  applicableCategories: [],
  applicableProducts: [],
};

export default function AdminCouponsPage() {
  const {
    coupons,
    categories,
    products,
    orders,
    addCoupon,
    updateCoupon,
    toggleCouponActive,
    resetCouponUsage,
    deleteCoupon,
  } = useStore();
  const { showToast } = useToast();

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [typeFilter, setTypeFilter] = useState('all');
  const [sortBy, setSortBy] = useState('createdAt');
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [detailsCouponId, setDetailsCouponId] = useState(null);
  const [form, setForm] = useState(EMPTY_COUPON);
  const [formError, setFormError] = useState('');
  const [confirmDelete, setConfirmDelete] = useState(null);
  const [confirmReset, setConfirmReset] = useState(null);

  const stats = useMemo(() => {
    let active = 0;
    let expired = 0;
    let scheduled = 0;
    let totalUses = 0;
    coupons.forEach((c) => {
      const s = getCouponStatus(c);
      if (s === 'active') active += 1;
      else if (s === 'expired') expired += 1;
      else if (s === 'scheduled') scheduled += 1;
      totalUses += Number(c.usageCount || 0);
    });
    return { total: coupons.length, active, expired, scheduled, totalUses };
  }, [coupons]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = coupons.filter((c) => {
      const st = getCouponStatus(c);
      if (statusFilter !== 'all' && st !== statusFilter) return false;
      if (typeFilter !== 'all' && c.discountType !== typeFilter) return false;
      if (
        q &&
        !String(c.code || '').toLowerCase().includes(q) &&
        !String(c.name || '').toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
    return [...list].sort((a, b) => {
      if (sortBy === 'expirationDate') {
        return String(a.expirationDate || '9999').localeCompare(String(b.expirationDate || '9999'));
      }
      return String(b.createdAt || '').localeCompare(String(a.createdAt || ''));
    });
  }, [coupons, search, statusFilter, typeFilter, sortBy]);

  const detailsCoupon = coupons.find((c) => c.id === detailsCouponId);
  const detailsStats = useMemo(() => {
    if (!detailsCoupon) return null;
    const codeKey = normalizeCouponCode(detailsCoupon.code);
    const matchedOrders = orders.filter(
      (o) => normalizeCouponCode(o.couponCode || '') === codeKey
    );
    const totalDiscounts = matchedOrders.reduce(
      (s, o) => s + Number(o.couponDiscount || 0),
      0
    );
    const completedMatched = matchedOrders.filter((o) => o.status === 'completed');
    const revenue = completedMatched.reduce((s, o) => s + Number(o.total || 0), 0);
    const profit = completedMatched.reduce(
      (s, o) => s + (Number(o.total || 0) - Number(o.costTotal || 0)),
      0
    );
    const history = Array.isArray(detailsCoupon.usageHistory) && detailsCoupon.usageHistory.length > 0
      ? detailsCoupon.usageHistory
      : matchedOrders.map((o) => ({
          orderId: o.id,
          customerPhone: o.customerPhone,
          customerName: o.customerName,
          usedAt: o.createdAt,
          discountAmount: o.couponDiscount,
          orderTotal: o.total,
          restored: !!o.couponUsageRestored,
        }));
    return { totalDiscounts, revenue, profit, history };
  }, [detailsCoupon, orders]);

  const openAdd = () => {
    setEditingId(null);
    setForm(EMPTY_COUPON);
    setFormError('');
    setModalOpen(true);
  };

  const openEdit = (coupon) => {
    setEditingId(coupon.id);
    setForm({
      name: coupon.name || '',
      code: coupon.code || '',
      description: coupon.description || '',
      discountType: coupon.discountType || 'percentage',
      discountValue: coupon.discountValue ?? '',
      minOrderAmount: coupon.minOrderAmount || '',
      maxOrderAmount: coupon.maxOrderAmount || '',
      maxDiscountAmount: coupon.maxDiscountAmount || '',
      startDate: coupon.startDate || '',
      expirationDate: coupon.expirationDate || '',
      active: coupon.active !== false,
      visibility: coupon.visibility || 'hidden',
      combinable: !!coupon.combinable,
      maxTotalUses: coupon.maxTotalUses || '',
      maxUsesPerCustomer: coupon.maxUsesPerCustomer || '',
      firstOrderOnly: !!coupon.firstOrderOnly,
      allowedCustomersText: Array.isArray(coupon.allowedCustomers)
        ? coupon.allowedCustomers.join(', ')
        : '',
      applicableCategories: Array.isArray(coupon.applicableCategories)
        ? [...coupon.applicableCategories]
        : [],
      applicableProducts: Array.isArray(coupon.applicableProducts)
        ? [...coupon.applicableProducts]
        : [],
    });
    setFormError('');
    setModalOpen(true);
  };

  const toggleMulti = (field, id) => {
    setForm((prev) => {
      const list = prev[field] || [];
      return {
        ...prev,
        [field]: list.includes(id) ? list.filter((x) => x !== id) : [...list, id],
      };
    });
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setFormError('');

    const code = normalizeCouponCode(form.code);
    const val = Number(form.discountValue);

    if (!form.name.trim()) {
      setFormError('يرجى إدخال اسم الكوبون.');
      return;
    }
    if (!code || code.length < 3) {
      setFormError('يرجى إدخال كود كوبون صحيح (3 أحرف أو أرقام على الأقل).');
      return;
    }
    if (!val || val <= 0) {
      setFormError('يرجى إدخال قيمة خصم أكبر من صفر.');
      return;
    }
    if (form.discountType === 'percentage' && val > 100) {
      setFormError('نسبة الخصم لا يمكن أن تتجاوز 100%.');
      return;
    }
    if (form.startDate && form.expirationDate && form.expirationDate < form.startDate) {
      setFormError('تاريخ الانتهاء يجب أن يكون بعد تاريخ البداية.');
      return;
    }

    const allowedCustomers = String(form.allowedCustomersText || '')
      .split(/[,،\n\s]+/)
      .map((p) => normalizePhone(p))
      .filter((p) => p.length >= 10);

    const payload = {
      name: form.name.trim(),
      code,
      description: form.description.trim(),
      discountType: form.discountType,
      discountValue: val,
      minOrderAmount: form.minOrderAmount !== '' ? Number(form.minOrderAmount) : 0,
      maxOrderAmount: form.maxOrderAmount !== '' ? Number(form.maxOrderAmount) : null,
      maxDiscountAmount:
        form.discountType === 'percentage' && form.maxDiscountAmount !== ''
          ? Number(form.maxDiscountAmount)
          : null,
      startDate: form.startDate || '',
      expirationDate: form.expirationDate || '',
      active: !!form.active,
      visibility: form.visibility === 'public' ? 'public' : 'hidden',
      combinable: !!form.combinable,
      maxTotalUses: form.maxTotalUses !== '' ? Number(form.maxTotalUses) : null,
      maxUsesPerCustomer:
        form.maxUsesPerCustomer !== '' ? Number(form.maxUsesPerCustomer) : null,
      firstOrderOnly: !!form.firstOrderOnly,
      allowedCustomers,
      applicableCategories: form.applicableCategories,
      applicableProducts: form.applicableProducts,
    };

    const res = editingId ? await updateCoupon(editingId, payload) : await addCoupon(payload);
    if (!res?.ok) {
      setFormError(res?.error || 'تعذر حفظ الكوبون.');
      return;
    }
    setModalOpen(false);
  };

  const copyCode = async (code) => {
    try {
      await navigator.clipboard.writeText(code);
      showToast(`تم نسخ الكود ${code}`, 'success');
    } catch {
      showToast(`كود الكوبون: ${code}`, 'info');
    }
  };

  return (
    <div className="space-y-5 sm:space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-heading font-extrabold text-xl sm:text-2xl text-ink dark:text-ink-dark">
            إدارة الكوبونات المخفية والخصومات
          </h2>
          <p className="text-xs text-ink-muted dark:text-ink-darkMuted mt-0.5">
            الكوبونات مخفية عن العملاء افتراضياً ولا تظهر في المتجر؛ يكتب العميل الكود يدوياً عند الدفع.
          </p>
        </div>
        <button type="button" onClick={openAdd} className="btn-primary">
          <FontAwesomeIcon icon={faPlus} />
          <span>إضافة كوبون جديد</span>
        </button>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        {[
          { label: 'إجمالي الكوبونات', value: stats.total, icon: faTicket, cls: 'bg-brand-blush text-brand-pink dark:bg-brand-pink/20 dark:text-brand-rose' },
          { label: 'النشطة', value: stats.active, icon: faCheckCircle, cls: 'bg-emerald-50 text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-400' },
          { label: 'مجدولة / منتهية', value: `${stats.scheduled} / ${stats.expired}`, icon: faClock, cls: 'bg-amber-50 text-amber-600 dark:bg-amber-500/15 dark:text-amber-400' },
          { label: 'مرات الاستخدام', value: stats.totalUses, icon: faPercent, cls: 'bg-sky-50 text-sky-600 dark:bg-sky-500/15 dark:text-sky-400' },
        ].map((card) => (
          <div key={card.label} className="boutique-card p-3.5 sm:p-5 flex items-center justify-between gap-2">
            <div className="min-w-0">
              <p className="text-[11px] sm:text-xs text-ink-muted dark:text-ink-darkMuted truncate">{card.label}</p>
              <p className="font-heading font-extrabold text-xl sm:text-2xl text-ink dark:text-ink-dark mt-0.5 tabular-nums">
                {card.value}
              </p>
            </div>
            <span className={`w-9 h-9 sm:w-11 sm:h-11 rounded-2xl flex items-center justify-center text-sm sm:text-lg shrink-0 ${card.cls}`}>
              <FontAwesomeIcon icon={card.icon} />
            </span>
          </div>
        ))}
      </div>

      {/* Filters + Table/Cards */}
      <div className="boutique-card overflow-hidden">
        <div className="p-3.5 sm:p-4 border-b border-[#efe3e6] dark:border-[#3d2e36] flex flex-wrap items-center gap-2.5">
          <div className="relative flex-1 min-w-[180px]">
            <FontAwesomeIcon
              icon={faMagnifyingGlass}
              className="absolute right-3.5 top-1/2 -translate-y-1/2 text-ink-muted text-xs"
            />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="بحث بالكود أو الاسم..."
              className="boutique-input pr-9 py-2 text-xs sm:text-sm"
            />
          </div>

          <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="boutique-input py-2 w-auto min-w-[130px] text-xs sm:text-sm">
            <option value="all">كل الحالات</option>
            <option value="active">نشط</option>
            <option value="scheduled">مجدول</option>
            <option value="expired">منتهي</option>
            <option value="disabled">معطّل</option>
            <option value="limit_reached">وصل للحد الأقصى</option>
          </select>

          <select value={typeFilter} onChange={(e) => setTypeFilter(e.target.value)} className="boutique-input py-2 w-auto min-w-[130px] text-xs sm:text-sm">
            <option value="all">كل الأنواع</option>
            <option value="percentage">نسبة (%)</option>
            <option value="fixed">مبلغ ثابت</option>
          </select>

          <select value={sortBy} onChange={(e) => setSortBy(e.target.value)} className="boutique-input py-2 w-auto min-w-[130px] text-xs sm:text-sm">
            <option value="createdAt">الأحدث إنشاءً</option>
            <option value="expirationDate">الأقرب انتهاءً</option>
          </select>
        </div>

        {filtered.length === 0 ? (
          <div className="p-10 text-center">
            <div className="w-14 h-14 rounded-2xl bg-brand-blush/70 dark:bg-surface-darkElevated text-brand-pink flex items-center justify-center text-xl mx-auto mb-3">
              <FontAwesomeIcon icon={faTag} />
            </div>
            <p className="font-heading font-bold text-sm sm:text-base">لا توجد كوبونات مطابقة</p>
            <p className="text-xs text-ink-muted mt-1">جرّب تعديل الفلتر أو إضافة كوبون جديد.</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs sm:text-sm text-right min-w-[760px]">
              <thead className="bg-surface-warm dark:bg-surface-darkElevated text-xs font-semibold text-ink-muted">
                <tr>
                  <th className="p-3.5">الكود والاسم</th>
                  <th className="p-3.5">الخصم</th>
                  <th className="p-3.5">الصلاحية</th>
                  <th className="p-3.5">الاستخدام</th>
                  <th className="p-3.5">الظهور</th>
                  <th className="p-3.5">الحالة</th>
                  <th className="p-3.5 text-center">إجراءات</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#f2e8eb] dark:divide-[#382a32]">
                {filtered.map((coupon) => {
                  const statusKey = getCouponStatus(coupon);
                  const st = STATUS_META[statusKey] || STATUS_META.disabled;
                  const used = Number(coupon.usageCount || 0);
                  const maxUses = coupon.maxTotalUses ? Number(coupon.maxTotalUses) : null;
                  const isHidden = (coupon.visibility || 'hidden') === 'hidden';

                  return (
                    <tr key={coupon.id} className="hover:bg-brand-blush/20 dark:hover:bg-surface-darkElevated/40 transition-colors">
                      <td className="p-3.5">
                        <div className="flex items-center gap-1.5">
                          <span dir="ltr" className="font-heading font-extrabold tracking-wider text-brand-deep dark:text-brand-rose bg-brand-blush/80 dark:bg-brand-pink/15 px-2.5 py-0.5 rounded-lg text-xs">
                            {coupon.code}
                          </span>
                          <button type="button" onClick={() => copyCode(coupon.code)} className="text-ink-muted hover:text-brand-pink p-1" title="نسخ الكود">
                            <FontAwesomeIcon icon={faCopy} className="text-xs" />
                          </button>
                        </div>
                        <p className="font-semibold mt-1">{coupon.name}</p>
                      </td>
                      <td className="p-3.5 tabular-nums">
                        <p className="font-heading font-extrabold text-sm sm:text-base">
                          {coupon.discountType === 'percentage' ? `${coupon.discountValue}%` : formatPrice(coupon.discountValue)}
                        </p>
                        {coupon.maxDiscountAmount && coupon.discountType === 'percentage' && (
                          <p className="text-[11px] text-ink-muted">سقف {formatPrice(coupon.maxDiscountAmount)}</p>
                        )}
                      </td>
                      <td className="p-3.5 text-[11px] text-ink-muted tabular-nums">
                        <p>من: {coupon.startDate ? coupon.startDate.replace('T', ' ') : 'مفتوح'}</p>
                        <p>إلى: {coupon.expirationDate ? coupon.expirationDate.replace('T', ' ') : 'مفتوح'}</p>
                      </td>
                      <td className="p-3.5 tabular-nums text-xs">
                        <p className="font-semibold">{used} {maxUses ? `/ ${maxUses}` : 'مرة'}</p>
                        {maxUses != null && (
                          <p className="text-[11px] text-emerald-600 dark:text-emerald-400">
                            متبقي: {Math.max(0, maxUses - used)}
                          </p>
                        )}
                        <p className="text-[11px] text-ink-muted">لكل عميل: {coupon.maxUsesPerCustomer || '∞'}</p>
                      </td>
                      <td className="p-3.5">
                        <button
                          type="button"
                          onClick={() => updateCoupon(coupon.id, { visibility: isHidden ? 'public' : 'hidden' })}
                          className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-semibold ${
                            isHidden
                              ? 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300'
                              : 'bg-sky-50 text-sky-700 dark:bg-sky-500/15 dark:text-sky-300'
                          }`}
                          title="تبديل الظهور"
                        >
                          <FontAwesomeIcon icon={isHidden ? faEyeSlash : faEye} className="text-[10px]" />
                          <span>{isHidden ? 'مخفي' : 'عام'}</span>
                        </button>
                      </td>
                      <td className="p-3.5">
                        <span className={`inline-flex rounded-full px-2.5 py-1 text-[11px] font-semibold whitespace-nowrap ${st.cls}`}>
                          {st.label}
                        </span>
                      </td>
                      <td className="p-3.5">
                        <div className="flex items-center justify-center gap-1.5">
                          <button type="button" onClick={() => setDetailsCouponId(coupon.id)} title="تفاصيل وسجل الاستخدام" className="w-8 h-8 rounded-lg bg-sky-50 dark:bg-sky-500/15 text-sky-600 hover:bg-sky-600 hover:text-white transition-colors">
                            <FontAwesomeIcon icon={faEye} className="text-xs" />
                          </button>
                          <button type="button" onClick={() => toggleCouponActive(coupon.id)} title={coupon.active ? 'تعطيل' : 'تفعيل'} className={`w-8 h-8 rounded-lg flex items-center justify-center transition-colors ${coupon.active ? 'bg-emerald-50 text-emerald-600 hover:bg-emerald-600 hover:text-white dark:bg-emerald-500/15' : 'bg-gray-100 text-gray-500 hover:bg-emerald-600 hover:text-white dark:bg-surface-darkElevated'}`}>
                            <FontAwesomeIcon icon={faPowerOff} className="text-xs" />
                          </button>
                          <button type="button" onClick={() => openEdit(coupon)} title="تعديل" className="w-8 h-8 rounded-lg bg-brand-blush/70 dark:bg-surface-darkElevated text-brand-deep dark:text-brand-rose hover:bg-brand-pink hover:text-white transition-colors">
                            <FontAwesomeIcon icon={faPen} className="text-xs" />
                          </button>
                          <button type="button" onClick={() => setConfirmDelete(coupon)} title="حذف" className="w-8 h-8 rounded-lg bg-rose-50 dark:bg-rose-500/15 text-rose-600 hover:bg-rose-600 hover:text-white transition-colors">
                            <FontAwesomeIcon icon={faTrash} className="text-xs" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Coupon Details / Usage History Modal */}
      <AnimatePresence>
        {detailsCoupon && detailsStats && (
          <div className="fixed inset-0 z-[96] flex items-center justify-center p-3 sm:p-4">
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setDetailsCouponId(null)} className="absolute inset-0 bg-black/50 backdrop-blur-sm" />
            <motion.div initial={{ opacity: 0, scale: 0.96 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.96 }} className="relative z-10 w-full max-w-2xl max-h-[88vh] overflow-y-auto rounded-3xl bg-white dark:bg-surface-darkCard border border-[#efe3e6] dark:border-[#3d2e36] p-5 sm:p-6 shadow-2xl space-y-5">
              <div className="flex items-center justify-between border-b border-[#efe3e6] dark:border-[#3d2e36] pb-3">
                <div>
                  <h3 className="font-heading font-extrabold text-lg sm:text-xl flex items-center gap-2">
                    <span>تفاصيل الكوبون</span>
                    <span dir="ltr" className="text-brand-deep dark:text-brand-rose bg-brand-blush px-2.5 py-0.5 rounded-lg text-sm">{detailsCoupon.code}</span>
                  </h3>
                  <p className="text-xs text-ink-muted mt-0.5">{detailsCoupon.name}</p>
                </div>
                <button type="button" onClick={() => setDetailsCouponId(null)} className="w-8 h-8 rounded-lg hover:bg-brand-blush/60 flex items-center justify-center">
                  <FontAwesomeIcon icon={faXmark} />
                </button>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-center">
                <div className="rounded-2xl bg-surface-warm dark:bg-surface-darkElevated p-3">
                  <p className="text-[11px] text-ink-muted">إجمالي الاستخدام</p>
                  <p className="font-heading font-extrabold text-lg tabular-nums">{detailsCoupon.usageCount || 0}</p>
                </div>
                <div className="rounded-2xl bg-surface-warm dark:bg-surface-darkElevated p-3">
                  <p className="text-[11px] text-ink-muted">إجمالي الخصومات</p>
                  <p className="font-heading font-extrabold text-lg tabular-nums text-amber-600">{formatPrice(detailsStats.totalDiscounts)}</p>
                </div>
                <div className="rounded-2xl bg-surface-warm dark:bg-surface-darkElevated p-3">
                  <p className="text-[11px] text-ink-muted">الإيراد (مكتملة)</p>
                  <p className="font-heading font-extrabold text-lg tabular-nums text-sky-600">{formatPrice(detailsStats.revenue)}</p>
                </div>
                <div className="rounded-2xl bg-surface-warm dark:bg-surface-darkElevated p-3">
                  <p className="text-[11px] text-ink-muted">صافي الربح</p>
                  <p className={`font-heading font-extrabold text-lg tabular-nums ${detailsStats.profit >= 0 ? 'text-emerald-600' : 'text-rose-600'}`}>{formatPrice(detailsStats.profit)}</p>
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between mb-2">
                  <h4 className="font-heading font-bold text-sm">سجل استخدام العملاء</h4>
                  <button type="button" onClick={() => setConfirmReset(detailsCoupon)} className="inline-flex items-center gap-1.5 text-xs font-semibold text-rose-600 hover:underline">
                    <FontAwesomeIcon icon={faRotateLeft} />
                    <span>إعادة تعيين عدّاد الاستخدام</span>
                  </button>
                </div>

                {detailsStats.history.length === 0 ? (
                  <p className="text-xs text-ink-muted text-center py-6 bg-surface-warm/60 dark:bg-surface-darkElevated rounded-2xl">
                    لم يتم استخدام هذا الكوبون في أي طلب بعد.
                  </p>
                ) : (
                  <div className="overflow-x-auto rounded-2xl border border-[#efe3e6] dark:border-[#3d2e36]">
                    <table className="w-full text-xs text-right">
                      <thead className="bg-surface-warm dark:bg-surface-darkElevated text-ink-muted">
                        <tr>
                          <th className="p-2.5">الطلب</th>
                          <th className="p-2.5">العميل</th>
                          <th className="p-2.5">الموبايل</th>
                          <th className="p-2.5">الخصم</th>
                          <th className="p-2.5">التاريخ</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#f2e8eb] dark:divide-[#382a32]">
                        {detailsStats.history.map((h, i) => (
                          <tr key={`${h.orderId}-${i}`} className={h.restored ? 'opacity-50 line-through' : ''}>
                            <td className="p-2.5 font-bold tabular-nums" dir="ltr">{h.orderId}</td>
                            <td className="p-2.5">{h.customerName}</td>
                            <td className="p-2.5 tabular-nums" dir="ltr">{h.customerPhone}</td>
                            <td className="p-2.5 font-bold text-emerald-600 tabular-nums">{formatPrice(h.discountAmount)}</td>
                            <td className="p-2.5 text-ink-muted tabular-nums">{formatDateTimeArabic(h.usedAt)}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Create / Edit Modal */}
      <AnimatePresence>
        {modalOpen && (
          <div className="fixed inset-0 z-[95] flex items-center justify-center p-3 sm:p-4">
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setModalOpen(false)} className="absolute inset-0 bg-black/50 backdrop-blur-sm" />
            <motion.form
              onSubmit={handleSave}
              initial={{ opacity: 0, scale: 0.96, y: 12 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96 }}
              className="relative z-10 w-full max-w-2xl max-h-[90vh] overflow-y-auto rounded-3xl bg-white dark:bg-surface-darkCard border border-[#efe3e6] dark:border-[#3d2e36] p-5 sm:p-7 shadow-2xl space-y-5"
            >
              <div className="flex items-center justify-between border-b border-[#efe3e6] dark:border-[#3d2e36] pb-3">
                <h3 className="font-heading font-bold text-lg sm:text-xl">
                  {editingId ? 'تعديل الكوبون' : 'إنشاء كوبون جديد'}
                </h3>
                <button type="button" onClick={() => setModalOpen(false)} className="w-8 h-8 rounded-lg hover:bg-brand-blush/60 flex items-center justify-center">
                  <FontAwesomeIcon icon={faXmark} />
                </button>
              </div>

              {formError && (
                <p className="text-xs font-medium text-rose-600 bg-rose-50 dark:bg-rose-500/15 px-4 py-2.5 rounded-2xl">{formError}</p>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className="boutique-label">اسم الكوبون *</label>
                  <input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="مثال: خصم عملاء واتساب" className="boutique-input" required />
                </div>
                <div>
                  <label className="boutique-label">كود الكوبون *</label>
                  <div className="flex items-stretch gap-1.5">
                    <input value={form.code} onChange={(e) => setForm({ ...form, code: e.target.value.toUpperCase() })} placeholder="VIP2026" dir="ltr" className="boutique-input flex-1 text-left font-bold tracking-wider uppercase" required />
                    <button
                      type="button"
                      onClick={() => setForm({ ...form, code: generateUniqueCouponCode(coupons) })}
                      className="btn-secondary shrink-0 px-3 text-xs whitespace-nowrap"
                      title="توليد كود عشوائي فريد"
                    >
                      توليد
                    </button>
                  </div>
                </div>
                <div className="sm:col-span-2">
                  <label className="boutique-label">وصف داخلي</label>
                  <textarea rows={2} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} placeholder="ملاحظات الحملة..." className="boutique-input resize-none" />
                </div>
                <div>
                  <label className="boutique-label">نوع الخصم</label>
                  <select value={form.discountType} onChange={(e) => setForm({ ...form, discountType: e.target.value })} className="boutique-input">
                    <option value="percentage">نسبة مئوية (%)</option>
                    <option value="fixed">مبلغ ثابت (EGP)</option>
                  </select>
                </div>
                <div>
                  <label className="boutique-label">قيمة الخصم {form.discountType === 'percentage' ? '(%)' : '(جنيه)'} *</label>
                  <input type="number" min="1" max={form.discountType === 'percentage' ? 100 : undefined} value={form.discountValue} onChange={(e) => setForm({ ...form, discountValue: e.target.value })} className="boutique-input tabular-nums" required />
                </div>
                <div>
                  <label className="boutique-label">الحد الأدنى للطلب (EGP)</label>
                  <input type="number" min="0" value={form.minOrderAmount} onChange={(e) => setForm({ ...form, minOrderAmount: e.target.value })} placeholder="0 = بدون حد" className="boutique-input tabular-nums" />
                </div>
                <div>
                  <label className="boutique-label">الحد الأقصى للطلب (اختياري)</label>
                  <input type="number" min="0" value={form.maxOrderAmount} onChange={(e) => setForm({ ...form, maxOrderAmount: e.target.value })} placeholder="فارغ = بدون حد" className="boutique-input tabular-nums" />
                </div>
                {form.discountType === 'percentage' && (
                  <div>
                    <label className="boutique-label">أقصى مبلغ خصم (EGP)</label>
                    <input type="number" min="0" value={form.maxDiscountAmount} onChange={(e) => setForm({ ...form, maxDiscountAmount: e.target.value })} placeholder="فارغ = بدون سقف" className="boutique-input tabular-nums" />
                  </div>
                )}
                <div>
                  <label className="boutique-label">الظهور للعملاء</label>
                  <select value={form.visibility} onChange={(e) => setForm({ ...form, visibility: e.target.value })} className="boutique-input">
                    <option value="hidden">مخفي (يدخله العميل يدوياً)</option>
                    <option value="public">عام (اختياري)</option>
                  </select>
                </div>
                <div>
                  <label className="boutique-label">تاريخ ووقت البداية</label>
                  <input type="datetime-local" value={form.startDate} onChange={(e) => setForm({ ...form, startDate: e.target.value })} className="boutique-input" />
                </div>
                <div>
                  <label className="boutique-label">تاريخ ووقت الانتهاء</label>
                  <input type="datetime-local" value={form.expirationDate} onChange={(e) => setForm({ ...form, expirationDate: e.target.value })} className="boutique-input" />
                </div>
                <div>
                  <label className="boutique-label">الحد الأقصى لإجمالي الاستخدام</label>
                  <input type="number" min="1" value={form.maxTotalUses} onChange={(e) => setForm({ ...form, maxTotalUses: e.target.value })} placeholder="فارغ = غير محدود" className="boutique-input tabular-nums" />
                </div>
                <div>
                  <label className="boutique-label">الحد الأقصى لكل عميل</label>
                  <input type="number" min="1" value={form.maxUsesPerCustomer} onChange={(e) => setForm({ ...form, maxUsesPerCustomer: e.target.value })} placeholder="فارغ = غير محدود" className="boutique-input tabular-nums" />
                </div>
                <div className="sm:col-span-2">
                  <label className="boutique-label">عملاء محددون بأرقام الموبايل (اختياري، مفصولة بفاصلة)</label>
                  <input dir="ltr" value={form.allowedCustomersText} onChange={(e) => setForm({ ...form, allowedCustomersText: e.target.value })} placeholder="01012345678, 01234567890" className="boutique-input text-left tabular-nums" />
                </div>
              </div>

              <div className="flex flex-wrap gap-4 text-xs sm:text-sm font-medium">
                <label className="inline-flex items-center gap-2 cursor-pointer">
                  <input type="checkbox" checked={form.active} onChange={(e) => setForm({ ...form, active: e.target.checked })} className="rounded text-brand-pink focus:ring-brand-pink w-4 h-4" />
                  <span>مفعّل</span>
                </label>
                <label className="inline-flex items-center gap-2 cursor-pointer">
                  <input type="checkbox" checked={form.firstOrderOnly} onChange={(e) => setForm({ ...form, firstOrderOnly: e.target.checked })} className="rounded text-brand-pink focus:ring-brand-pink w-4 h-4" />
                  <span>للطلب الأول فقط</span>
                </label>
                <label className="inline-flex items-center gap-2 cursor-pointer">
                  <input type="checkbox" checked={form.combinable} onChange={(e) => setForm({ ...form, combinable: e.target.checked })} className="rounded text-brand-pink focus:ring-brand-pink w-4 h-4" />
                  <span>قابل للدمج مع خصومات أخرى</span>
                </label>
              </div>

              <div className="space-y-2 pt-3 border-t border-[#efe3e6] dark:border-[#3d2e36]">
                <p className="boutique-label text-xs">التصنيفات المشمولة (فارغ = الكل)</p>
                <div className="flex flex-wrap gap-1.5">
                  {categories.map((cat) => {
                    const active = form.applicableCategories.includes(cat.id);
                    return (
                      <button key={cat.id} type="button" onClick={() => toggleMulti('applicableCategories', cat.id)} className={`rounded-full px-3 py-1 text-xs border transition-all ${active ? 'bg-brand-pink text-white border-brand-pink' : 'bg-surface-warm dark:bg-surface-darkElevated border-[#e5d4d9] dark:border-[#493841]'}`}>
                        {cat.name}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="space-y-2">
                <p className="boutique-label text-xs">المنتجات المشمولة (فارغ = الكل)</p>
                <div className="max-h-32 overflow-y-auto grid grid-cols-1 sm:grid-cols-2 gap-1.5 p-2.5 rounded-2xl border border-[#efe3e6] dark:border-[#3d2e36] bg-surface-warm/60 dark:bg-surface-darkElevated/50">
                  {products.map((prod) => (
                    <label key={prod.id} className="flex items-center gap-2 text-xs cursor-pointer p-1 rounded-lg hover:bg-white dark:hover:bg-surface-darkCard">
                      <input type="checkbox" checked={form.applicableProducts.includes(prod.id)} onChange={() => toggleMulti('applicableProducts', prod.id)} className="rounded text-brand-pink focus:ring-brand-pink" />
                      <span className="truncate">{prod.name}</span>
                    </label>
                  ))}
                </div>
              </div>

              <div className="flex justify-end gap-2.5 pt-3 border-t border-[#efe3e6] dark:border-[#3d2e36]">
                <button type="button" onClick={() => setModalOpen(false)} className="btn-outline">إلغاء</button>
                <button type="submit" className="btn-primary px-7">{editingId ? 'حفظ التعديلات' : 'إنشاء الكوبون'}</button>
              </div>
            </motion.form>
          </div>
        )}
      </AnimatePresence>

      <ConfirmModal
        open={!!confirmDelete}
        title="تأكيد حذف الكوبون"
        message={`هل تريد حذف الكوبون "${confirmDelete?.code}" (${confirmDelete?.name})؟`}
        confirmLabel="نعم، احذف"
        onCancel={() => setConfirmDelete(null)}
        onConfirm={() => {
          if (confirmDelete) deleteCoupon(confirmDelete.id);
          setConfirmDelete(null);
        }}
      />

      <ConfirmModal
        open={!!confirmReset}
        title="إعادة تعيين استخدام الكوبون"
        message={`هل تريد تصفير عدّاد الاستخدام وسجل العملاء للكوبون "${confirmReset?.code}"؟`}
        confirmLabel="نعم، صفّر العدّاد"
        onCancel={() => setConfirmReset(null)}
        onConfirm={() => {
          if (confirmReset) resetCouponUsage(confirmReset.id);
          setConfirmReset(null);
        }}
      />
    </div>
  );
}
