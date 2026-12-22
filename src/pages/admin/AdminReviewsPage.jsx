import { useMemo, useState } from 'react';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { faArrowDown, faArrowUp, faImage, faTrash, faEye, faEyeSlash } from '@fortawesome/free-solid-svg-icons';
import { useStore } from '../../context/StoreContext';
import { uploadsApi } from '../../services/api';
import { useToast } from '../../context/ToastContext';

export default function AdminReviewsPage() {
  const { reviews, addReviewImage, updateReviewImage, deleteReviewImage, moveReviewImage } = useStore();
  const { showToast } = useToast();
  const [title, setTitle] = useState('');
  const [preview, setPreview] = useState('');
  const [selectedFile, setSelectedFile] = useState(null);
  const [saving, setSaving] = useState(false);
  const [editingTitleId, setEditingTitleId] = useState(null);
  const [editingTitle, setEditingTitle] = useState('');
  const ordered = useMemo(() => [...reviews].sort((a, b) => Number(a.order || 0) - Number(b.order || 0)), [reviews]);

  const chooseImage = (file) => {
    if (!file) return;
    if (!['image/jpeg', 'image/png', 'image/webp', 'image/avif'].includes(file.type)) {
      showToast('الملفات المسموح بها: JPG و PNG و WebP و AVIF', 'error');
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      showToast('حجم الصورة يجب ألا يتجاوز 5 ميجابايت.', 'error');
      return;
    }
    setSelectedFile(file);
    const reader = new FileReader();
    reader.onload = () => setPreview(String(reader.result || ''));
    reader.onerror = () => showToast('تعذر قراءة الصورة', 'error');
    reader.readAsDataURL(file);
  };

  const save = async () => {
    if ((!selectedFile && !preview) || saving) return;
    setSaving(true);
    try {
      let imageUrl = preview;
      if (selectedFile) {
        const uploaded = await uploadsApi.single(selectedFile, 'reviews');
        imageUrl = uploaded?.data?.url || imageUrl;
      }
      await addReviewImage({ image: imageUrl, title });
      setPreview('');
      setSelectedFile(null);
      setTitle('');
    } catch (err) {
      showToast(err.message || 'تعذر حفظ صورة التقييم.', 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-xs font-semibold text-brand-deep dark:text-brand-rose">BAMBINO / CONTENT</p>
          <h2 className="font-heading font-extrabold text-2xl text-ink dark:text-ink-dark">إدارة آراء العملاء</h2>
          <p className="mt-1 text-sm text-ink-muted dark:text-ink-darkMuted">إدارة صور تجارب العملاء وترتيب ظهورها في المتجر.</p>
        </div>
        <span className="rounded-xl bg-brand-blush dark:bg-brand-pink/10 px-3 py-2 text-sm font-bold">{reviews.length} صورة</span>
      </div>

      <section className="boutique-card p-4 sm:p-6 space-y-4">
        <div className="flex items-center gap-3">
          <span className="w-10 h-10 rounded-xl bg-brand-blush text-brand-deep flex items-center justify-center"><FontAwesomeIcon icon={faImage}/></span>
          <div><h3 className="font-bold text-ink dark:text-ink-dark">إضافة صورة تقييم</h3><p className="text-xs text-ink-muted">استخدم لقطة العميل الأصلية، واطمس أي رقم هاتف أو عنوان أو بيانات شخصية قبل الحفظ.</p></div>
        </div>
        <div className="grid sm:grid-cols-[1fr_1fr] gap-4">
          <div className="space-y-3">
            <label className="boutique-label">صورة التقييم</label>
            <input type="file" accept="image/jpeg,image/png,image/webp,image/avif" onChange={(e) => chooseImage(e.target.files?.[0])} className="boutique-input"/>
            <label className="boutique-label">عنوان اختياري</label>
            <input value={title} onChange={(e) => setTitle(e.target.value)} className="boutique-input" placeholder="عنوان قصير للصورة (اختياري)"/>
            <button type="button" disabled={!preview || saving} onClick={save} className="btn-primary w-full disabled:opacity-50">حفظ صورة التقييم</button>
            <p className="text-[11px] leading-relaxed text-ink-muted">يتم رفع الصور بأمان إلى الخادم وحفظها في قاعدة البيانات ومزامنتها تلقائياً مع جميع الأجهزة.</p>
          </div>
          <div className="min-h-48 rounded-2xl border border-dashed border-brand-rose/70 dark:border-[#593247] bg-brand-blush/20 dark:bg-surface-darkElevated flex items-center justify-center p-3">
            {preview ? <img src={preview} alt="معاينة صورة التقييم" className="max-h-64 max-w-full object-contain rounded-xl"/> : <div className="text-center text-xs text-ink-muted"><FontAwesomeIcon icon={faImage} className="text-3xl mb-2"/><p>ستظهر المعاينة هنا</p></div>}
          </div>
        </div>
      </section>

      <section className="space-y-3">
        <h3 className="font-heading font-bold text-lg text-ink dark:text-ink-dark">صور التقييمات الحالية</h3>
        {ordered.length === 0 ? <div className="boutique-card p-8 text-center text-sm text-ink-muted">لا توجد صور تقييمات بعد.</div> : (
          <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-4 gap-3">
            {ordered.map((item, index) => (
              <article key={item.id} className={`boutique-card p-2.5 space-y-2 ${item.active === false ? 'opacity-60' : ''}`}>
                <div className="aspect-[4/5] rounded-xl bg-white dark:bg-surface-darkElevated overflow-hidden flex items-center justify-center">
                  <img src={item.image} alt={item.title || `صورة تقييم ${index + 1}`} loading="lazy" className="w-full h-full object-contain"/>
                </div>
                {editingTitleId === item.id ? (
                  <div className="flex gap-1">
                    <input value={editingTitle} onChange={(event) => setEditingTitle(event.target.value)} className="boutique-input min-w-0 py-1 text-xs" aria-label="عنوان التقييم" />
                    <button type="button" onClick={() => { updateReviewImage(item.id, { title: editingTitle.trim() }); setEditingTitleId(null); }} className="rounded-lg bg-brand-pink text-white px-2 text-xs">حفظ</button>
                  </div>
                ) : (
                  <button type="button" onClick={() => { setEditingTitleId(item.id); setEditingTitle(item.title || ''); }} className="block w-full text-right text-xs font-semibold truncate hover:text-brand-deep" title="تعديل العنوان">{item.title || `تقييم ${index + 1}`} · تعديل العنوان</button>
                )}
                <div className="flex items-center justify-between gap-1">
                  <button type="button" title="تحريك لأعلى" disabled={index === 0} onClick={() => moveReviewImage(item.id, -1)} className="w-8 h-8 rounded-lg border disabled:opacity-30"><FontAwesomeIcon icon={faArrowUp}/></button>
                  <button type="button" title="تحريك لأسفل" disabled={index === ordered.length - 1} onClick={() => moveReviewImage(item.id, 1)} className="w-8 h-8 rounded-lg border disabled:opacity-30"><FontAwesomeIcon icon={faArrowDown}/></button>
                  <button type="button" title={item.active === false ? 'تفعيل' : 'إخفاء'} onClick={() => updateReviewImage(item.id, { active: item.active === false })} className="w-8 h-8 rounded-lg border"><FontAwesomeIcon icon={item.active === false ? faEye : faEyeSlash}/></button>
                  <button type="button" title="حذف" onClick={() => { if (window.confirm('هل تريد حذف صورة التقييم؟')) deleteReviewImage(item.id); }} className="w-8 h-8 rounded-lg border border-rose-200 text-rose-600"><FontAwesomeIcon icon={faTrash}/></button>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
