import { useState } from 'react';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import {
  faDownload,
  faFloppyDisk,
  faGear,
  faUpload,
  faCircleInfo,
  faTriangleExclamation,
} from '@fortawesome/free-solid-svg-icons';
import { useStore } from '../../context/StoreContext';
import { useToast } from '../../context/ToastContext';
import { clearBambinoLocalData, exportBambinoLocalBackup, BAMBINO_MIGRATION_NOTICE_KEY } from '../../utils/resetLocalData';

export default function AdminSettingsPage() {
  const { storeSettings, updateStoreSettings, exportCatalogData, importCatalogData, products, categories } = useStore();
  const { showToast } = useToast();

  const [migrationNotice] = useState(() => {
    try { return JSON.parse(localStorage.getItem(BAMBINO_MIGRATION_NOTICE_KEY) || 'null'); } catch { return null; }
  });

  const [form, setForm] = useState({
    storeName: storeSettings.storeName || 'Bambino Baby Stroller',
    whatsappIntl: storeSettings.whatsappIntl || '201200987780',
    facebookGroupUrl: storeSettings.facebookGroupUrl || '',
    showroomHours: storeSettings.showroomHours || '',
    showroomLocation: storeSettings.showroomLocation || '',
    contactEmail: storeSettings.contactEmail || '',
    shippingFee: Number(storeSettings.shippingFee || 0),
    freeShippingThreshold: Number(storeSettings.freeShippingThreshold || 0),
    lowStockThreshold: Number(storeSettings.lowStockThreshold || 3),
    allowGuestCheckout: storeSettings.allowGuestCheckout !== false,
  });

  const handleSave = async (e) => {
    e.preventDefault();
    const digits = String(form.whatsappIntl || '').replace(/\D/g, '');
    if (!digits) {
      showToast('يرجى إدخال رقم واتساب دولي صحيح (مثال: 201200987780).', 'error');
      return;
    }
    await updateStoreSettings({
      ...form,
      whatsappIntl: digits,
      shippingFee: Math.max(0, Number(form.shippingFee || 0)),
      freeShippingThreshold: Math.max(0, Number(form.freeShippingThreshold || 0)),
      lowStockThreshold: Math.max(1, Number(form.lowStockThreshold || 3)),
    });
  };

  const handleExportJson = async () => {
    const data = await exportCatalogData();
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `bambino-catalog-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    showToast('تم تصدير ملف الكتالوج (JSON) بنجاح', 'success');
  };

  const handleExportFullBackup = () => {
    const data = exportBambinoLocalBackup();
    if (!data) { showToast('تعذر إنشاء النسخة الاحتياطية من البيانات المحلية.', 'error'); return; }
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `bambino-local-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    showToast('تم تصدير نسخة احتياطية من بيانات Bambino المحلية.', 'success');
  };

  const handleLocalReset = () => {
    const confirmation = window.prompt('سيتم حذف بيانات Bambino المحلية من هذا المتصفح، ومنها صور آراء العملاء وصور المنتجات والألوان. لن يؤثر ذلك على أي خادم خارجي. اكتب RESET BAMBINO للتأكيد:');
    if (confirmation !== 'RESET BAMBINO') {
      showToast('تم إلغاء إعادة التعيين.', 'info');
      return;
    }
    const ok = clearBambinoLocalData();
    if (!ok) { showToast('تعذر مسح بيانات Bambino المحلية. قد تكون مساحة التخزين غير متاحة.', 'error'); return; }
    showToast('تم مسح بيانات Bambino المحلية. سيتم تحميل البيانات الافتراضية الآن.', 'success');
    window.setTimeout(() => window.location.reload(), 700);
  };

  const handleImportJson = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result));
        importCatalogData(parsed);
      } catch {
        showToast('تعذّر قراءة ملف JSON. تأكد من سلامة الملف.', 'error');
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  return (
    <div className="space-y-6 max-w-3xl">
      <div>
        <h2 className="font-heading font-extrabold text-2xl text-ink dark:text-ink-dark flex items-center gap-2.5">
          <FontAwesomeIcon icon={faGear} className="text-brand-deep dark:text-brand-rose" />
          <span>إعدادات المتجر ونقل البيانات</span>
        </h2>
        <p className="text-xs text-ink-muted dark:text-ink-darkMuted mt-1">
          يتم حفظ جميع إعدادات المتجر والشحن والكتالوج مباشرةً في قاعدة بيانات MongoDB ومزامنتها عبر جميع الأجهزة.
        </p>
      </div>

      {migrationNotice && (
        <div role="status" className="rounded-2xl border border-amber-300 bg-amber-50 dark:bg-amber-500/10 dark:border-amber-500/30 p-4 text-sm text-amber-900 dark:text-amber-200">
          {migrationNotice.type === 'malformed-data-backed-up'
            ? `تم العثور على بيانات قديمة غير قابلة للقراءة. تم حفظ النسخة الخام في النسخة الاحتياطية المحلية ولم يتم استخدامها. المفاتيح: ${(migrationNotice.keys || []).join('، ')}`
            : 'تعذر حفظ نسخة احتياطية لبعض البيانات القديمة بسبب مساحة التخزين. البيانات الأصلية لم تُحذف؛ صدّر نسخة احتياطية أو أفرغ مساحة قبل أي تعديل.'}
        </div>
      )}

      {/* Store Settings Form */}
      <form onSubmit={handleSave} className="boutique-card p-6 space-y-4">
        <h3 className="font-heading font-bold text-lg text-ink dark:text-ink-dark">
          بيانات المتجر والتواصل
        </h3>

        <div>
          <label className="boutique-label">اسم المتجر</label>
          <input
            value={form.storeName}
            onChange={(e) => setForm({ ...form, storeName: e.target.value })}
            className="boutique-input"
          />
        </div>

        <div>
          <label className="boutique-label">رقم الواتساب بالصيغة الدولية (للروابط الداخلية)</label>
          <input
            value={form.whatsappIntl}
            onChange={(e) => setForm({ ...form, whatsappIntl: e.target.value })}
            dir="ltr"
            placeholder="201200987780"
            className="boutique-input tabular-nums text-start"
          />
          <p className="text-[11px] text-ink-muted mt-1">
            يُستخدم داخلياً لروابط wa.me/ ولا يظهر كنص للعملاء.
          </p>
        </div>

        <div>
          <label className="boutique-label">رابط جروب فيسبوك الرسمي</label>
          <input
            value={form.facebookGroupUrl}
            onChange={(e) => setForm({ ...form, facebookGroupUrl: e.target.value })}
            dir="ltr"
            className="boutique-input text-start"
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="boutique-label">ساعات العمل (اختياري)</label>
            <input
              value={form.showroomHours}
              onChange={(e) => setForm({ ...form, showroomHours: e.target.value })}
              className="boutique-input"
            />
          </div>
          <div>
            <label className="boutique-label">الموقع (اختياري)</label>
            <input
              value={form.showroomLocation}
              onChange={(e) => setForm({ ...form, showroomLocation: e.target.value })}
              className="boutique-input"
            />
          </div>
          <div>
            <label className="boutique-label">البريد الإلكتروني للتواصل</label>
            <input
              type="email"
              dir="ltr"
              value={form.contactEmail}
              onChange={(e) => setForm({ ...form, contactEmail: e.target.value })}
              className="boutique-input text-start"
            />
          </div>
          <div>
            <label className="boutique-label">مصاريف الشحن الافتراضية (EGP)</label>
            <input
              type="number"
              min="0"
              value={form.shippingFee}
              onChange={(e) => setForm({ ...form, shippingFee: e.target.value })}
              className="boutique-input tabular-nums"
            />
          </div>
          <div>
            <label className="boutique-label">الحد الأدنى للشحن المجاني (0 = غير مفعل)</label>
            <input
              type="number"
              min="0"
              value={form.freeShippingThreshold}
              onChange={(e) => setForm({ ...form, freeShippingThreshold: e.target.value })}
              className="boutique-input tabular-nums"
            />
          </div>
          <div>
            <label className="boutique-label">تنبيه انخفاض المخزون عند</label>
            <input
              type="number"
              min="1"
              value={form.lowStockThreshold}
              onChange={(e) => setForm({ ...form, lowStockThreshold: e.target.value })}
              className="boutique-input tabular-nums"
            />
          </div>
          <label className="sm:col-span-2 flex items-center gap-2.5 text-sm font-medium text-ink dark:text-ink-dark cursor-pointer">
            <input
              type="checkbox"
              checked={form.allowGuestCheckout}
              onChange={(e) => setForm({ ...form, allowGuestCheckout: e.target.checked })}
              className="w-4 h-4 accent-brand-pink rounded"
            />
            <span>السماح بإتمام الطلب للزوار (Guest Checkout) بدون اشتراط إنشاء حساب</span>
          </label>
        </div>

        <div className="pt-2">
          <button type="submit" className="btn-primary px-7">
            <FontAwesomeIcon icon={faFloppyDisk} />
            <span>حفظ الإعدادات</span>
          </button>
        </div>
      </form>

      {/* Catalog JSON Export / Import */}
      <div className="boutique-card p-6 space-y-4">
        <div className="flex items-start gap-3">
          <FontAwesomeIcon icon={faCircleInfo} className="text-brand-deep dark:text-brand-rose mt-1 shrink-0" />
          <div>
            <h3 className="font-heading font-bold text-lg text-ink dark:text-ink-dark">
              تصدير واستيراد الكتالوج (JSON)
            </h3>
            <p className="text-xs sm:text-sm text-ink-muted dark:text-ink-darkMuted mt-1 leading-relaxed">
              تحتوي النسخة الحالية على <strong className="tabular-nums">{products.length}</strong> منتج و{' '}
              <strong className="tabular-nums">{categories.length}</strong> تصنيفات. يمكنك تصدير الكتالوج كملف JSON
              لنقل التعديلات يدوياً إلى جهاز آخر أو تحديث البيانات الافتراضية للمشروع لاحقاً.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap gap-3 pt-1">
          <button type="button" onClick={handleExportJson} className="btn-primary">
            <FontAwesomeIcon icon={faDownload} />
            <span>تصدير الكتالوج JSON</span>
          </button>

          <label className="btn-secondary cursor-pointer">
            <FontAwesomeIcon icon={faUpload} />
            <span>استيراد الكتالوج JSON</span>
            <input type="file" accept="application/json,.json" onChange={handleImportJson} className="hidden" />
          </label>
        </div>
      </div>

      <section className="rounded-3xl border border-rose-300/70 dark:border-rose-500/30 bg-rose-50/60 dark:bg-rose-500/5 p-5 sm:p-6 space-y-4">
        <div className="flex items-start gap-3">
          <FontAwesomeIcon icon={faTriangleExclamation} className="text-rose-600 dark:text-rose-400 mt-1" />
          <div>
            <h3 className="font-heading font-bold text-lg text-rose-800 dark:text-rose-300">منطقة الإجراءات الخطرة — إعادة تعيين البيانات المحلية</h3>
            <p className="text-xs sm:text-sm text-rose-800/80 dark:text-rose-200/80 mt-1 leading-relaxed">
              سيؤدي التأكيد إلى حذف بيانات Bambino المحفوظة على هذا المتصفح، بما فيها صور آراء العملاء المرفوعة وصور المنتجات والألوان وتفضيلات الإدارة والطلبات المحلية. لا يؤثر ذلك على ملفات المشروع الأصلية، ولا يوجد Backend بعيد يتأثر بهذا الإجراء. النسخة الاحتياطية القديمة إن وجدت ستظل محفوظة.
            </p>
          </div>
        </div>
        <div className="flex flex-wrap gap-3">
          <button type="button" onClick={handleExportFullBackup} className="btn-secondary">
            <FontAwesomeIcon icon={faDownload} /> تصدير نسخة احتياطية كاملة
          </button>
          <button type="button" onClick={handleLocalReset} className="inline-flex items-center gap-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-semibold px-4 py-2.5 text-sm transition-colors">
            <FontAwesomeIcon icon={faTriangleExclamation} /> إعادة تعيين البيانات المحلية
          </button>
        </div>
      </section>
    </div>
  );
}
