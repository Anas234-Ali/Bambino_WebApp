import { useEffect, useRef, useState } from 'react';
import { Link, useLocation, useParams } from 'react-router-dom';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import {
  faCopy,
  faDownload,
  faFilePdf,
  faPrint,
  faReceipt,
  faClock,
} from '@fortawesome/free-solid-svg-icons';
import { faWhatsapp } from '@fortawesome/free-brands-svg-icons';
import { useStore } from '../../context/StoreContext';
import { ordersApi } from '../../services/api';
import { useToast } from '../../context/ToastContext';
import { useLanguage } from '../../context/LanguageContext';
import BrandLogo from '../../components/common/BrandLogo';
import EmptyState from '../../components/common/EmptyState';
import SeoManager from '../../components/common/SeoManager';
import { formatDateTimeArabic } from '../../utils/formatters';
import { buildOrderWhatsAppUrl } from '../../utils/whatsapp';
import { createReceiptPdf } from '../../utils/receiptPdf';

export default function ReceiptPage() {
  const { orderId } = useParams();
  const location = useLocation();
  const { orders, storeSettings } = useStore();
  const { showToast } = useToast();
  const { t, lang } = useLanguage();
  const isAr = lang === 'ar';
  const receiptRef = useRef(null);

  const [exporting, setExporting] = useState(false);
  const [fallbackNote, setFallbackNote] = useState(false);
  const [previewDataUrl, setPreviewDataUrl] = useState(null);
  const [fetchedOrder, setFetchedOrder] = useState(null);
  const [loadingOrder, setLoadingOrder] = useState(false);

  const cachedOrder = orders.find((o) => o.id === orderId);
  const order = cachedOrder || fetchedOrder;

  useEffect(() => {
    if (cachedOrder || !orderId) return;
    let active = true;
    setLoadingOrder(true);
    ordersApi
      .get(orderId)
      .then((res) => {
        if (active && res?.data) setFetchedOrder(res.data);
      })
      .catch(() => {})
      .finally(() => {
        if (active) setLoadingOrder(false);
      });
    return () => {
      active = false;
    };
  }, [cachedOrder, orderId]);

  const currency = t('currency');
  const fmt = (n) => `${(Number(n) || 0).toLocaleString('en-US')} ${currency}`;

  // Auto-generate PNG receipt image preview after mount (lazy-loads html2canvas)
  useEffect(() => {
    if (!order || !receiptRef.current) return;
    let cancelled = false;
    const generatePreview = async () => {
      try {
        const { default: html2canvas } = await import('html2canvas');
        await new Promise((r) => setTimeout(r, 350));
        if (cancelled || !receiptRef.current) return;
        const canvas = await html2canvas(receiptRef.current, {
          scale: 2,
          useCORS: true,
          backgroundColor: '#FFFFFF',
        });
        if (!cancelled) {
          setPreviewDataUrl(canvas.toDataURL('image/png'));
        }
      } catch {
        // Keep DOM receipt visible if html2canvas fails
      }
    };
    generatePreview();
    return () => {
      cancelled = true;
    };
  }, [order]);

  if (loadingOrder) {
    return (
      <div className="min-h-[50vh] flex items-center justify-center">
        <div className="w-9 h-9 rounded-full border-4 border-brand-blush border-t-brand-pink animate-spin" />
      </div>
    );
  }

  if (!order) {
    return (
      <div className="boutique-container py-16">
        <SeoManager noindex />
        <EmptyState
          icon={faReceipt}
          title={t('receipt.title')}
          description={isAr ? 'لم نتمكن من العثور على هذا الطلب على هذا الجهاز.' : 'Order not found on this device.'}
          actionLabel={t('receipt.backHome')}
          actionTo="/"
        />
      </div>
    );
  }

  const waUrl = location.state?.waUrl || buildOrderWhatsAppUrl(order, lang, storeSettings?.whatsappIntl);

  const renderCanvas = async () => {
    const { default: html2canvas } = await import('html2canvas');
    return html2canvas(receiptRef.current, {
      scale: 2,
      useCORS: true,
      backgroundColor: '#FFFFFF',
    });
  };


  const handleDownloadPdf = async () => {
    setExporting(true);
    try {
      const pdf = await createReceiptPdf(receiptRef.current);
      pdf.save(`Bambino-Receipt-${order.id}.pdf`);
      showToast(isAr ? 'تم حفظ ملف PDF بنجاح' : 'PDF downloaded', 'success');
    } catch {
      showToast(isAr ? 'تعذّر إنشاء PDF حالياً.' : 'Could not export PDF.', 'error');
    } finally {
      setExporting(false);
    }
  };

  const handleShareWhatsApp = async () => {
    setExporting(true);
    setFallbackNote(false);
    try {
      const pdf = await createReceiptPdf(receiptRef.current);
      const file = new File([pdf.output('blob')], `Bambino-Receipt-${order.id}.pdf`, { type: 'application/pdf' });
      const supported = typeof navigator.share === 'function'
        && typeof navigator.canShare === 'function'
        && navigator.canShare({ files: [file] });
      if (supported) {
        await navigator.share({
          files: [file],
          title: `Bambino Receipt ${order.id}`,
          text: isAr ? `إيصال طلب Bambino رقم ${order.id}` : `Bambino order receipt ${order.id}`,
        });
        showToast(isAr ? 'تم فتح نافذة المشاركة' : 'Share sheet opened', 'success');
      } else {
        pdf.save(`Bambino-Receipt-${order.id}.pdf`);
        setFallbackNote(true);
        window.open(waUrl, '_blank', 'noopener,noreferrer');
        showToast(
          isAr ? 'تم تحميل الإيصال PDF. افتح واتساب وأرفق الملف يدوياً.' : 'PDF downloaded. Open WhatsApp and attach it manually.',
          'info',
          6000
        );
      }
    } catch (err) {
      if (err?.name !== 'AbortError') {
        showToast(isAr ? 'تعذّر تجهيز ملف المشاركة. جرّب تحميل PDF.' : 'Could not prepare the share file. Try downloading the PDF.', 'error');
      }
    } finally {
      setExporting(false);
    }
  };

  const handleDownloadImage = async () => {
    if (!receiptRef.current) return;
    setExporting(true);
    try {
      const dataUrl = previewDataUrl || (await renderCanvas()).toDataURL('image/png');
      const link = document.createElement('a');
      link.download = `Bambino-Receipt-${order.id}.png`;
      link.href = dataUrl;
      link.click();
      showToast(isAr ? 'تم تحميل صورة الإيصال بنجاح' : 'Receipt image downloaded', 'success');
    } catch {
      showToast(isAr ? 'تعذّر حفظ الصورة حالياً.' : 'Could not export image.', 'error');
    } finally {
      setExporting(false);
    }
  };

  const handleCopySummary = async () => {
    const textLines = [
      `Bambino — ${order.id}`,
      `${t('receipt.customer')}: ${order.customerName}`,
      `${t('receipt.phone')}: ${order.customerPhone}`,
      ...order.items.map((i) => `- ${i.name} (${i.quantity} × ${fmt(i.unitPrice)})`),
      `${t('cart.total')}: ${fmt(order.total)}`,
    ].join('\n');
    try {
      await navigator.clipboard.writeText(textLines);
      showToast(t('receipt.copiedText'), 'success');
    } catch {
      showToast(t('receipt.copiedText'), 'info');
    }
  };

  return (
    <div dir={isAr ? "rtl" : "ltr"} className="boutique-container py-6 sm:py-12 max-w-3xl">
      <SeoManager noindex />

      {/* Pending confirmation notice */}
      <div className="no-print mb-5 rounded-3xl bg-amber-50 dark:bg-amber-500/15 border border-amber-200 dark:border-amber-500/30 p-5 flex items-start gap-3">
        <FontAwesomeIcon icon={faClock} className="text-amber-600 dark:text-amber-400 text-xl mt-0.5 shrink-0" />
        <div>
          <h2 className="font-heading font-bold text-base sm:text-lg text-amber-900 dark:text-amber-200">
            {t('receipt.pendingBadge')}
          </h2>
          <p className="text-xs sm:text-sm text-amber-800/85 dark:text-amber-200/80 mt-1">
            {t('receipt.pendingDesc')}
          </p>
        </div>
      </div>

      {/* Honest Fallback Instruction when browser doesn't support file sharing */}
      {fallbackNote && (
        <div className="no-print mb-5 rounded-2xl bg-brand-blush dark:bg-surface-darkElevated border border-brand-rose/60 p-4 text-xs sm:text-sm text-ink dark:text-ink-dark">
          {isAr
            ? 'ملاحظة: رابط واتساب لا يرفق الملفات تلقائياً. تم تحميل ملف PDF؛ افتح المحادثة وأرفقه يدوياً ثم اضغط إرسال.'
            : 'Note: WhatsApp click-to-chat cannot attach files automatically. The PDF was downloaded — attach it manually in the WhatsApp chat.'}
        </div>
      )}

      {/* Actions */}
      <div className="no-print flex flex-wrap items-center justify-between gap-2.5 mb-6">
        <button
          type="button"
          disabled={exporting}
          onClick={handleShareWhatsApp}
          className="inline-flex items-center gap-2 rounded-2xl bg-whatsapp hover:bg-whatsapp-dark text-white font-semibold px-5 py-3 text-sm shadow-soft active:scale-[0.98] disabled:opacity-60 transition-all"
        >
          <FontAwesomeIcon icon={faWhatsapp} className="text-lg" />
          <span>{isAr ? 'إرسال الإيصال PDF على WhatsApp' : 'Share PDF Receipt on WhatsApp'}</span>
        </button>

        <div className="flex flex-wrap items-center gap-2">
          <button type="button" disabled={exporting} onClick={handleDownloadImage} className="btn-secondary py-2.5 px-4 text-xs sm:text-sm">
            <FontAwesomeIcon icon={faDownload} />
            <span>{isAr ? 'صورة PNG' : 'PNG Image'}</span>
          </button>
          <button type="button" disabled={exporting} onClick={handleDownloadPdf} className="btn-primary py-2.5 px-4 text-xs sm:text-sm">
            <FontAwesomeIcon icon={faFilePdf} />
            <span>PDF</span>
          </button>
          <button type="button" onClick={() => window.print()} className="btn-outline py-2.5 px-3.5 text-xs sm:text-sm" aria-label="Print">
            <FontAwesomeIcon icon={faPrint} />
          </button>
          <button type="button" onClick={handleCopySummary} className="btn-outline py-2.5 px-3.5 text-xs sm:text-sm" aria-label="Copy">
            <FontAwesomeIcon icon={faCopy} />
          </button>
        </div>
      </div>

      {/* High-Resolution Bambino Receipt Card (used for PNG/PDF generation) */}
      <div ref={receiptRef} className="bg-white text-[#321527] rounded-[2rem] border border-[#f3dbe6] shadow-boutique overflow-hidden">
        <div
          style={{ background: 'linear-gradient(135deg, #321527 0%, #791344 55%, #D90070 100%)' }}
          className="text-white p-6 sm:p-8 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
        >
          <BrandLogo inverse />
          <div className="sm:text-end tabular-nums">
            <p className="text-xs text-white/85">{t('receipt.title')}</p>
            <p className="font-heading font-extrabold text-2xl mt-0.5 tracking-wide">{order.id}</p>
            <p className="text-xs text-white/80 mt-1">{formatDateTimeArabic(order.createdAt)}</p>
          </div>
        </div>

        <div className="p-6 border-b border-[#f3dbe6] bg-[#FFF0F6] grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm text-start">
          <div>
            <p className="text-xs text-[#7B5E6F]">{t('receipt.customer')}</p>
            <p className="font-heading font-bold text-base text-[#321527] mt-0.5">{order.customerName}</p>
          </div>
          <div>
            <p className="text-xs text-[#7B5E6F]">{t('receipt.phone')}</p>
            <p className="font-heading font-bold text-base text-[#321527] mt-0.5 tabular-nums" dir="ltr" style={{ textAlign: isAr ? 'right' : 'left' }}>
              {order.customerPhone}
            </p>
          </div>
          {order.customerAddress && (
            <div className="sm:col-span-2">
              <p className="text-xs text-[#7B5E6F]">{t('receipt.address')}</p>
              <p className="font-medium text-[#321527] mt-0.5">{order.customerAddress}</p>
            </div>
          )}
        </div>

        <div className="p-6 sm:p-8 space-y-5">
          <h3 className="font-heading font-bold text-base text-[#321527] border-b border-[#f3dbe6] pb-3 text-start">
            {t('receipt.items')} ({order.items.reduce((s, i) => s + i.quantity, 0)})
          </h3>

          <div className="space-y-4">
            {order.items.map((item, idx) => (
              <div key={`${item.productId}-${idx}`} className="flex items-start gap-2.5 sm:gap-4 pb-4 border-b border-[#f8e8f0] last:border-b-0 last:pb-0 min-w-0">
                <img
                  src={item.image}
                  alt={item.name}
                  className="w-20 h-20 rounded-2xl object-contain bg-[#FFF9FC] p-1 shrink-0 border border-[#f3dbe6]"
                />
                <div className="flex-1 min-w-0 text-start">
                  <p className="font-heading font-bold text-sm sm:text-base text-[#321527]">{item.name}</p>
                  {item.variantLabel && <p className="text-xs text-[#7B5E6F] mt-0.5">{item.variantLabel}</p>}
                  <p className="text-xs text-[#5A3A4D] mt-1.5 tabular-nums">
                    {item.quantity} × {fmt(item.unitPrice)}
                  </p>
                </div>
                <p className="font-heading font-extrabold text-sm sm:text-base text-[#D90070] tabular-nums shrink-0 max-w-[34%] break-words text-end">
                  {fmt(item.unitPrice * item.quantity)}
                </p>
              </div>
            ))}
          </div>

          {order.notes && (
            <div className="rounded-2xl bg-[#FFF9FC] border border-[#f3dbe6] p-3.5 text-xs text-[#5A3A4D] text-start">
              <strong>{isAr ? 'ملاحظات العميل:' : 'Customer Notes:'}</strong> {order.notes}
            </div>
          )}

          <div className="pt-4 border-t-2 border-dashed border-[#f3dbe6] space-y-2 text-sm tabular-nums">
            <div className="flex justify-between text-[#5A3A4D] gap-3">
              <span>{t('cart.subtotal')}</span>
              <span>{fmt(order.items.reduce((sum, item) => sum + Number(item.originalPrice ?? item.unitPrice ?? 0) * Number(item.quantity || 0), 0))}</span>
            </div>
            {Number(order.productDiscountTotal) > 0 && (
              <div className="flex justify-between text-emerald-700 gap-3">
                <span>{isAr ? 'خصومات المنتجات' : 'Product discounts'}</span>
                <span>-{fmt(order.productDiscountTotal)}</span>
              </div>
            )}
            {Number(order.couponDiscount) > 0 && (
              <div className="flex justify-between text-emerald-700 gap-3">
                <span>{isAr ? `خصم الكوبون${order.couponCode ? ` (${order.couponCode})` : ''}` : `Coupon discount${order.couponCode ? ` (${order.couponCode})` : ''}`}</span>
                <span>-{fmt(order.couponDiscount)}</span>
              </div>
            )}
            <div className="flex justify-between text-[#5A3A4D] gap-3">
              <span>{t('cart.shipping')}</span>
              <span>{Number(order.shippingFee) > 0 ? fmt(order.shippingFee) : (isAr ? 'يتم التأكيد مع المتجر' : 'To be confirmed')}</span>
            </div>
            <div className="flex justify-between text-xs text-[#7B5E6F] gap-3">
              <span>{isAr ? 'طريقة الدفع' : 'Payment method'}</span>
              <span className="text-end">{order.paymentMethod || (isAr ? 'الدفع عند الاستلام' : 'Cash on delivery')}</span>
            </div>
            <div className="flex justify-between items-baseline pt-3 gap-3">
              <span className="font-heading font-bold text-lg text-[#321527]">{t('cart.total')}</span>
              <span className="font-heading font-extrabold text-2xl sm:text-3xl text-[#D90070]">
                {fmt(order.total ?? order.items.reduce((s, i) => s + Number(i.unitPrice) * Number(i.quantity), 0))}
              </span>
            </div>
          </div>
        </div>

        <div className="px-6 py-4 bg-[#FFF0F6] flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-[#5A3A4D]">
          <span>{t('footer.note')}</span>
          <span className="font-bold text-[#D90070]">Bambino Baby Stroller</span>
        </div>
      </div>

      <div className="no-print mt-8 text-center">
        <Link to="/" className="text-sm font-semibold text-brand-deep hover:underline">
          {t('receipt.backHome')}
        </Link>
      </div>
    </div>
  );
}
