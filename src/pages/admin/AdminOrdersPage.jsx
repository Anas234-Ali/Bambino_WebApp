import { useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import {
  faEye,
  faMagnifyingGlass,
  faPlus,
  faPrint,
  faReceipt,
  faRotateLeft,
  faXmark,
} from '@fortawesome/free-solid-svg-icons';
import { faWhatsapp } from '@fortawesome/free-brands-svg-icons';
import { useStore } from '../../context/StoreContext';
import ConfirmModal from '../../components/common/ConfirmModal';
import { formatDateTimeArabic, formatPrice } from '../../utils/formatters';
import { buildCustomerWhatsAppUrl, buildOrderStatusMessage } from '../../utils/whatsapp';

const STATUS_BADGE = {
  amber: 'bg-amber-50 text-amber-700 dark:bg-amber-500/15 dark:text-amber-400',
  sky: 'bg-sky-50 text-sky-700 dark:bg-sky-500/15 dark:text-sky-400',
  indigo: 'bg-indigo-50 text-indigo-700 dark:bg-indigo-500/15 dark:text-indigo-400',
  emerald: 'bg-emerald-50 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-400',
  purple: 'bg-purple-50 text-purple-700 dark:bg-purple-500/15 dark:text-purple-400',
  blue: 'bg-blue-50 text-blue-700 dark:bg-blue-500/15 dark:text-blue-400',
  green: 'bg-green-50 text-green-700 dark:bg-green-500/15 dark:text-green-400',
  rose: 'bg-rose-50 text-rose-700 dark:bg-rose-500/15 dark:text-rose-400',
};

export default function AdminOrdersPage() {
  const {
    orders,
    orderStatuses,
    updateOrderStatus,
    updateOrderNotes,
    addOrderStatus,
    restoreCouponUsage,
    logWhatsAppStatusNotify,
  } = useStore();
  const [searchParams] = useSearchParams();
  const [search, setSearch] = useState(searchParams.get('search') || '');
  const [statusFilter, setStatusFilter] = useState('all');
  const [selectedOrderId, setSelectedOrderId] = useState(null);
  const [notesDraft, setNotesDraft] = useState('');
  const [newStatusAr, setNewStatusAr] = useState('');
  const [showStatusManager, setShowStatusManager] = useState(false);

  // WhatsApp Status Notification Prompt state
  const [notifyPrompt, setNotifyPrompt] = useState(null); // { order, prevStatus, newStatus, message }
  const [confirmCancelOrder, setConfirmCancelOrder] = useState(null);

  const selectedOrder = orders.find((o) => o.id === selectedOrderId);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return orders.filter((o) => {
      if (statusFilter !== 'all' && o.status !== statusFilter) return false;
      if (
        q &&
        !String(o.id || '').toLowerCase().includes(q) &&
        !String(o.customerName || '').toLowerCase().includes(q) &&
        !String(o.customerPhone || '').includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [orders, search, statusFilter]);

  const getStatusMeta = (id) =>
    orderStatuses.find((s) => s.id === id) || { arabicLabel: id, color: 'sky' };

  const handleStatusChange = async (order, nextStatusId) => {
    if (!order || order.status === nextStatusId) return;
    const prevStatus = order.status;
    const res = await updateOrderStatus(order.id, nextStatusId);
    if (!res) return;
    const meta = getStatusMeta(nextStatusId);
    const msg = buildOrderStatusMessage(res.order || order, meta.arabicLabel);
    setNotifyPrompt({
      order: res.order || order,
      prevStatus,
      newStatus: nextStatusId,
      message: msg,
    });
  };

  const handleSendWhatsAppNotify = () => {
    if (!notifyPrompt) return;
    const url = buildCustomerWhatsAppUrl(notifyPrompt.order.customerPhone, notifyPrompt.message);
    window.open(url, '_blank', 'noopener,noreferrer');
    logWhatsAppStatusNotify(
      notifyPrompt.order.id,
      notifyPrompt.prevStatus,
      notifyPrompt.newStatus,
      true
    );
    setNotifyPrompt(null);
  };

  const handleSkipWhatsAppNotify = () => {
    if (notifyPrompt) {
      logWhatsAppStatusNotify(
        notifyPrompt.order.id,
        notifyPrompt.prevStatus,
        notifyPrompt.newStatus,
        false
      );
    }
    setNotifyPrompt(null);
  };

  return (
    <div className="space-y-5 sm:space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-heading font-extrabold text-xl sm:text-2xl">إدارة الطلبات والحالات</h2>
          <p className="text-xs text-ink-muted mt-0.5">
            عند تغيير حالة الطلب يمكنك اختيار إرسال إشعار جاهز للعميل عبر واتساب.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setShowStatusManager((s) => !s)}
          className="btn-secondary py-2 px-4 text-xs"
        >
          <FontAwesomeIcon icon={faPlus} />
          <span>إدارة حالات الطلب</span>
        </button>
      </div>

      {showStatusManager && (
        <div className="boutique-card p-4 sm:p-5 space-y-4">
          <div className="flex flex-wrap gap-2">
            {orderStatuses.map((s) => (
              <span
                key={s.id}
                className={`rounded-full px-3 py-1 text-xs font-semibold ${STATUS_BADGE[s.color] || STATUS_BADGE.sky}`}
              >
                {s.arabicLabel}
              </span>
            ))}
          </div>
          <div className="flex flex-wrap items-center gap-2 max-w-md">
            <input
              value={newStatusAr}
              onChange={(e) => setNewStatusAr(e.target.value)}
              placeholder="اسم حالة جديدة..."
              className="boutique-input py-2 flex-1"
            />
            <button
              type="button"
              onClick={() => {
                if (!newStatusAr.trim()) return;
                addOrderStatus({ arabicLabel: newStatusAr.trim(), label: newStatusAr.trim(), color: 'purple' });
                setNewStatusAr('');
              }}
              className="btn-primary py-2 px-4 text-xs"
            >
              إضافة
            </button>
          </div>
        </div>
      )}

      {/* Search & Filter */}
      <div className="boutique-card overflow-hidden">
        <div className="p-3.5 sm:p-4 border-b border-[#efe3e6] dark:border-[#3d2e36] flex flex-wrap items-center gap-2.5">
          <div className="relative flex-1 min-w-[200px]">
            <FontAwesomeIcon icon={faMagnifyingGlass} className="absolute right-3.5 top-1/2 -translate-y-1/2 text-ink-muted text-xs" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="بحث برقم الطلب أو الاسم أو الموبايل..."
              className="boutique-input pr-9 py-2 text-xs sm:text-sm"
            />
          </div>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="boutique-input py-2 w-auto min-w-[160px] text-xs sm:text-sm"
          >
            <option value="all">كل الحالات ({orders.length})</option>
            {orderStatuses.map((s) => (
              <option key={s.id} value={s.id}>
                {s.arabicLabel}
              </option>
            ))}
          </select>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-xs sm:text-sm text-right min-w-[740px]">
            <thead className="bg-surface-warm dark:bg-surface-darkElevated text-xs font-semibold text-ink-muted">
              <tr>
                <th className="p-3.5">رقم الطلب</th>
                <th className="p-3.5">العميل</th>
                <th className="p-3.5">التاريخ</th>
                <th className="p-3.5">الإجمالي</th>
                <th className="p-3.5">الحالة</th>
                <th className="p-3.5 text-center">إجراءات</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#f2e8eb] dark:divide-[#382a32]">
              {filtered.map((order) => {
                const st = getStatusMeta(order.status);
                return (
                  <tr key={order.id} className="hover:bg-brand-blush/20 dark:hover:bg-surface-darkElevated/40">
                    <td className="p-3.5 font-heading font-bold tabular-nums text-brand-deep dark:text-brand-rose" dir="ltr">
                      {order.id}
                    </td>
                    <td className="p-3.5">
                      <p className="font-semibold text-ink dark:text-ink-dark">{order.customerName}</p>
                      <p className="text-[11px] text-ink-muted tabular-nums" dir="ltr">
                        {order.customerPhone}
                      </p>
                    </td>
                    <td className="p-3.5 text-[11px] text-ink-muted tabular-nums">
                      {formatDateTimeArabic(order.createdAt)}
                    </td>
                    <td className="p-3.5 tabular-nums">
                      <p className="font-bold">{formatPrice(order.total)}</p>
                      {order.couponCode && (
                        <p className="text-[10px] text-emerald-600 font-semibold" dir="ltr">{order.couponCode}</p>
                      )}
                    </td>
                    <td className="p-3.5">
                      <select
                        value={order.status}
                        onChange={(e) => handleStatusChange(order, e.target.value)}
                        className={`rounded-xl px-2.5 py-1.5 text-xs font-semibold border-0 cursor-pointer focus:ring-2 focus:ring-brand-pink/30 ${
                          STATUS_BADGE[st.color] || STATUS_BADGE.sky
                        }`}
                      >
                        {orderStatuses.map((s) => (
                          <option key={s.id} value={s.id} className="bg-white text-ink">
                            {s.arabicLabel}
                          </option>
                        ))}
                      </select>
                    </td>
                    <td className="p-3.5">
                      <div className="flex items-center justify-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => {
                            setSelectedOrderId(order.id);
                            setNotesDraft(order.notes || '');
                          }}
                          className="w-8 h-8 rounded-lg bg-brand-blush/70 text-brand-deep hover:bg-brand-pink hover:text-white transition-colors"
                          title="تفاصيل الطلب"
                        >
                          <FontAwesomeIcon icon={faEye} className="text-xs" />
                        </button>
                        <Link
                          to={`/receipt/${order.id}`}
                          className="w-8 h-8 rounded-lg bg-sky-50 text-sky-600 hover:bg-sky-600 hover:text-white flex items-center justify-center transition-colors"
                          title="عرض الإيصال"
                        >
                          <FontAwesomeIcon icon={faReceipt} className="text-xs" />
                        </Link>
                        <a
                          href={buildCustomerWhatsAppUrl(
                            order.customerPhone,
                            `مرحباً أ/ ${order.customerName}، نتواصل معك من Bambino Baby Stroller بخصوص الطلب رقم #${order.id}.`
                          )}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="w-8 h-8 rounded-lg bg-whatsapp/15 text-whatsapp-dark hover:bg-whatsapp hover:text-white flex items-center justify-center transition-colors"
                          title="مراسلة العميل على واتساب"
                        >
                          <FontAwesomeIcon icon={faWhatsapp} className="text-sm" />
                        </a>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* WhatsApp Status Notification Confirmation Modal */}
      <AnimatePresence>
        {notifyPrompt && (
          <div className="fixed inset-0 z-[105] flex items-center justify-center p-3 sm:p-4">
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={handleSkipWhatsAppNotify} className="absolute inset-0 bg-black/55 backdrop-blur-sm" />
            <motion.div initial={{ opacity: 0, scale: 0.96, y: 10 }} animate={{ opacity: 1, scale: 1, y: 0 }} exit={{ opacity: 0, scale: 0.96 }} className="relative z-10 w-full max-w-lg rounded-3xl bg-white dark:bg-surface-darkCard border border-[#efe3e6] dark:border-[#3d2e36] p-5 sm:p-6 shadow-2xl space-y-4">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h3 className="font-heading font-extrabold text-base sm:text-lg text-ink dark:text-ink-dark">
                    تم تحديث حالة الطلب بنجاح، هل تريد إرسال إشعار للعميل على واتساب؟
                  </h3>
                  <p className="text-xs text-ink-muted mt-1 tabular-nums" dir="ltr">
                    {notifyPrompt.order.id} — {notifyPrompt.order.customerPhone}
                  </p>
                </div>
                <button type="button" onClick={handleSkipWhatsAppNotify} className="w-8 h-8 rounded-lg hover:bg-brand-blush/60 flex items-center justify-center shrink-0">
                  <FontAwesomeIcon icon={faXmark} />
                </button>
              </div>

              <div>
                <label className="boutique-label text-xs">معاينة وتعديل الرسالة قبل الفتح</label>
                <textarea
                  rows={6}
                  value={notifyPrompt.message}
                  onChange={(e) => setNotifyPrompt((p) => ({ ...p, message: e.target.value }))}
                  className="boutique-input text-xs sm:text-sm leading-relaxed"
                />
                <p className="text-[11px] text-ink-muted mt-1">
                  ملاحظة: سيفتح واتساب بالرسالة الجاهزة ليضغط الأدمن إرسال يدوياً. لا يمكن التحقق من التسليم تلقائياً.
                </p>
              </div>

              <div className="flex flex-col sm:flex-row gap-2.5">
                <button
                  type="button"
                  onClick={handleSendWhatsAppNotify}
                  className="flex-1 inline-flex items-center justify-center gap-2 rounded-2xl bg-whatsapp hover:bg-whatsapp-dark text-white font-semibold py-2.5 px-4 text-sm shadow-soft"
                >
                  <FontAwesomeIcon icon={faWhatsapp} className="text-base" />
                  <span>إرسال عبر واتساب</span>
                </button>
                <button
                  type="button"
                  onClick={handleSkipWhatsAppNotify}
                  className="flex-1 btn-outline py-2.5 px-4 text-sm"
                >
                  لا، ليس الآن
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Order Details Modal */}
      <AnimatePresence>
        {selectedOrder && (
          <div className="fixed inset-0 z-[95] flex items-center justify-center p-3 sm:p-4">
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setSelectedOrderId(null)} className="absolute inset-0 bg-black/50 backdrop-blur-sm" />
            <motion.div initial={{ opacity: 0, scale: 0.96, y: 10 }} animate={{ opacity: 1, scale: 1, y: 0 }} exit={{ opacity: 0, scale: 0.96 }} className="relative z-10 w-full max-w-2xl max-h-[90vh] overflow-y-auto rounded-3xl bg-white dark:bg-surface-darkCard border border-[#efe3e6] dark:border-[#3d2e36] p-5 sm:p-6 shadow-2xl space-y-5">
              <div className="flex items-center justify-between border-b border-[#efe3e6] dark:border-[#3d2e36] pb-3">
                <div>
                  <h3 className="font-heading font-extrabold text-lg sm:text-xl tabular-nums" dir="ltr">{selectedOrder.id}</h3>
                  <p className="text-xs text-ink-muted">{formatDateTimeArabic(selectedOrder.createdAt)}</p>
                </div>
                <button type="button" onClick={() => setSelectedOrderId(null)} className="w-8 h-8 rounded-lg hover:bg-brand-blush/60 flex items-center justify-center">
                  <FontAwesomeIcon icon={faXmark} />
                </button>
              </div>

              {/* Customer Info */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 bg-surface-warm dark:bg-surface-darkElevated rounded-2xl p-4 text-xs sm:text-sm">
                <div>
                  <p className="text-[11px] text-ink-muted">الاسم بالكامل</p>
                  <p className="font-bold">{selectedOrder.customerName}</p>
                </div>
                <div>
                  <p className="text-[11px] text-ink-muted">رقم الموبايل</p>
                  <p className="font-bold tabular-nums" dir="ltr">{selectedOrder.customerPhone}</p>
                </div>
                {(selectedOrder.customerGovernorate || selectedOrder.customerArea) && (
                  <div>
                    <p className="text-[11px] text-ink-muted">المحافظة / المنطقة</p>
                    <p className="font-semibold">{[selectedOrder.customerGovernorate, selectedOrder.customerArea].filter(Boolean).join(' — ')}</p>
                  </div>
                )}
                {selectedOrder.customerAddress && (
                  <div>
                    <p className="text-[11px] text-ink-muted">العنوان</p>
                    <p className="font-semibold">{selectedOrder.customerAddress}</p>
                  </div>
                )}
              </div>

              {/* Items with Selling Price vs Purchase Cost */}
              <div className="space-y-2.5">
                {selectedOrder.items.map((item, idx) => (
                  <div key={idx} className="flex items-center gap-3 p-3 rounded-2xl border border-[#efe3e6] dark:border-[#3d2e36]">
                    <img src={item.image} alt={item.name} className="w-12 h-12 sm:w-14 sm:h-14 rounded-xl object-contain bg-white p-0.5 shrink-0 border border-[#f3dbe6]" />
                    <div className="flex-1 min-w-0">
                      <p className="font-bold text-xs sm:text-sm truncate">{item.name}</p>
                      {item.variantLabel && <p className="text-[11px] text-ink-muted">{item.variantLabel}</p>}
                      <p className="text-[11px] text-ink-muted tabular-nums">
                        {item.quantity} × بيع {formatPrice(item.unitPrice)} • تكلفة {formatPrice(item.costPrice || 0)}
                      </p>
                    </div>
                    <p className="font-bold text-xs sm:text-sm tabular-nums text-brand-deep dark:text-brand-rose shrink-0">
                      {formatPrice(item.quantity * item.unitPrice)}
                    </p>
                  </div>
                ))}
              </div>

              {/* Financial Summary: Estimated vs Realized Profit */}
              {(() => {
                const profit = Number(selectedOrder.total || 0) - Number(selectedOrder.costTotal || 0);
                const isCompleted = selectedOrder.status === 'completed';
                return (
                  <div className="rounded-2xl bg-surface-warm/80 dark:bg-surface-darkElevated p-4 space-y-1.5 text-xs sm:text-sm tabular-nums">
                    <div className="flex justify-between">
                      <span className="text-ink-muted">المجموع الفرعي</span>
                      <span>{formatPrice(selectedOrder.subtotal ?? selectedOrder.total)}</span>
                    </div>
                    {Number(selectedOrder.couponDiscount) > 0 && (
                      <div className="flex justify-between text-emerald-600 font-semibold">
                        <span>خصم الكوبون ({selectedOrder.couponCode})</span>
                        <span>-{formatPrice(selectedOrder.couponDiscount)}</span>
                      </div>
                    )}
                    <div className="flex justify-between">
                      <span className="text-ink-muted">إجمالي التكلفة</span>
                      <span>{formatPrice(selectedOrder.costTotal || 0)}</span>
                    </div>
                    <div className="flex justify-between font-bold">
                      <span className="text-ink-muted">الإجمالي النهائي</span>
                      <span className="text-brand-deep dark:text-brand-rose">{formatPrice(selectedOrder.total)}</span>
                    </div>
                    <div className="flex justify-between pt-2 border-t border-dashed border-[#e5d4d9] dark:border-[#493841] font-extrabold">
                      <span>{isCompleted ? 'الربح المحقق (مكتمل)' : 'الربح المتوقع (غير محقق بعد)'}</span>
                      <span className={isCompleted ? 'text-emerald-600' : 'text-amber-600'}>{formatPrice(profit)}</span>
                    </div>
                  </div>
                );
              })()}

              {/* Restore Coupon Usage button on cancelled orders */}
              {selectedOrder.status === 'cancelled' && selectedOrder.couponCode && !selectedOrder.couponUsageRestored && (
                <button
                  type="button"
                  onClick={() => restoreCouponUsage(selectedOrder.id)}
                  className="btn-secondary w-full py-2 text-xs"
                >
                  <FontAwesomeIcon icon={faRotateLeft} />
                  <span>إرجاع استخدام الكوبون ({selectedOrder.couponCode}) للعميل</span>
                </button>
              )}

              {/* Notes */}
              <div>
                <label className="boutique-label text-xs">ملاحظات داخلية للطلب</label>
                <textarea rows={2} value={notesDraft} onChange={(e) => setNotesDraft(e.target.value)} className="boutique-input resize-none text-xs sm:text-sm" />
                <button type="button" onClick={() => updateOrderNotes(selectedOrder.id, notesDraft)} className="btn-secondary py-1.5 px-4 text-xs mt-2">
                  حفظ الملاحظات
                </button>
              </div>

              {/* Status & Notification History */}
              {(selectedOrder.statusHistory?.length > 0 || selectedOrder.statusNotifications?.length > 0) && (
                <div className="space-y-2 pt-2 border-t border-[#efe3e6] dark:border-[#3d2e36]">
                  <p className="font-heading font-bold text-xs">سجل الحالات والإشعارات</p>
                  <div className="space-y-1 text-[11px] text-ink-muted">
                    {(selectedOrder.statusHistory || []).map((h, i) => (
                      <div key={i} className="flex justify-between">
                        <span>{getStatusMeta(h.status).arabicLabel}</span>
                        <span className="tabular-nums">{formatDateTimeArabic(h.at)}</span>
                      </div>
                    ))}
                    {(selectedOrder.statusNotifications || []).map((n, i) => (
                      <div key={`wa-${i}`} className="flex justify-between text-emerald-600">
                        <span>إشعار واتساب ({getStatusMeta(n.newStatus).arabicLabel}): {n.openedWhatsApp ? 'تم فتح المحادثة' : 'تم التخطي'}</span>
                        <span className="tabular-nums">{formatDateTimeArabic(n.at)}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Action Buttons */}
              <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-[#efe3e6] dark:border-[#3d2e36]">
                <div className="flex flex-wrap gap-2">
                  <Link to={`/receipt/${selectedOrder.id}`} className="btn-outline py-2 px-3.5 text-xs">
                    <FontAwesomeIcon icon={faReceipt} />
                    <span>الإيصال</span>
                  </Link>
                  <button type="button" onClick={() => window.print()} className="btn-outline py-2 px-3.5 text-xs">
                    <FontAwesomeIcon icon={faPrint} />
                    <span>طباعة</span>
                  </button>
                  {selectedOrder.status !== 'cancelled' && (
                    <button
                      type="button"
                      onClick={() => setConfirmCancelOrder(selectedOrder)}
                      className="rounded-xl bg-rose-50 text-rose-600 hover:bg-rose-600 hover:text-white px-3.5 py-2 text-xs font-semibold transition-colors"
                    >
                      إلغاء الطلب
                    </button>
                  )}
                </div>
                <a
                  href={buildCustomerWhatsAppUrl(
                    selectedOrder.customerPhone,
                    `مرحباً أ/ ${selectedOrder.customerName}، بخصوص طلبك رقم #${selectedOrder.id} من Bambino Baby Stroller.`
                  )}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 rounded-2xl bg-whatsapp hover:bg-whatsapp-dark text-white px-4 py-2 text-xs font-semibold"
                >
                  <FontAwesomeIcon icon={faWhatsapp} />
                  <span>مراسلة العميل على واتساب</span>
                </a>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      <ConfirmModal
        open={!!confirmCancelOrder}
        title="تأكيد إلغاء الطلب"
        message={`هل تريد إلغاء الطلب رقم ${confirmCancelOrder?.id}؟`}
        confirmLabel="نعم، إلغاء الطلب"
        onCancel={() => setConfirmCancelOrder(null)}
        onConfirm={() => {
          if (confirmCancelOrder) {
            handleStatusChange(confirmCancelOrder, 'cancelled');
          }
          setConfirmCancelOrder(null);
        }}
      />
    </div>
  );
}
