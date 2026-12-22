import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import {
  faBoxArchive,
  faCopy,
  faEye,
  faEyeSlash,
  faImage,
  faPlus,
  faTrash,
  faUpload,
  faXmark,
} from '@fortawesome/free-solid-svg-icons';
import { useStore } from '../../context/StoreContext';
import { useLanguage } from '../../context/LanguageContext';
import { useToast } from '../../context/ToastContext';

const EMPTY_FORM = {
  name: '',
  nameEn: '',
  description: '',
  descriptionEn: '',
  categoryId: 'cat-strollers',
  originalPrice: '',
  costPrice: '',
  stock: 0,
  visible: true,
  archived: false,
  featured: false,
  newArrival: true,
  images: [],
  variants: [],
};

/**
 * Reusable Add / Edit Product Modal used BOTH directly on the Storefront
 * (for authorized admins only) and inside the Admin Dashboard.
 */
export default function ProductEditorModal({ open, product = null, onClose }) {
  const { categories, addProduct, updateProduct, duplicateProduct } = useStore();
  const { lang, pickText } = useLanguage();
  const { showToast } = useToast();
  const navigate = useNavigate();
  const isAr = lang === 'ar';

  const [form, setForm] = useState(EMPTY_FORM);
  const [dragging, setDragging] = useState(false);
  const [newVariantLabel, setNewVariantLabel] = useState('');
  const [newVariantLabelEn, setNewVariantLabelEn] = useState('');
  const [newVariantColor, setNewVariantColor] = useState('#FF1493');
  const [newVariantStock, setNewVariantStock] = useState('1');
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open) return;
    setError('');
    if (product) {
      setForm({
        ...EMPTY_FORM,
        ...product,
        images: Array.isArray(product.images) ? [...product.images] : [],
        variants: Array.isArray(product.variants) ? [...product.variants] : [],
      });
    } else {
      setForm({
        ...EMPTY_FORM,
        categoryId: categories[0]?.id || 'cat-strollers',
      });
    }
  }, [open, product, categories]);

  const processFiles = (files) => {
    Array.from(files || []).forEach((file) => {
      if (!file.type.startsWith('image/')) {
        showToast(isAr ? 'يُسمح برفع الصور فقط' : 'Images only', 'error');
        return;
      }
      if (file.size > 3 * 1024 * 1024) {
        showToast(isAr ? 'حجم الصورة كبير جداً (الحد 3MB)' : 'Image exceeds 3MB limit', 'error');
        return;
      }
      const reader = new FileReader();
      reader.onload = () => {
        setForm((p) => ({ ...p, images: [...p.images, reader.result] }));
      };
      reader.readAsDataURL(file);
    });
  };

  const handleFileUpload = (e) => {
    processFiles(e.target.files);
    e.target.value = '';
  };

  const setMainImage = (idx) => {
    setForm((p) => {
      const next = [...p.images];
      const [picked] = next.splice(idx, 1);
      next.unshift(picked);
      return { ...p, images: next };
    });
  };

  const uploadVariantImage = (variantId, file) => {
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      showToast(isAr ? 'يُسمح برفع الصور فقط' : 'Images only', 'error');
      return;
    }
    if (file.size > 3 * 1024 * 1024) {
      showToast(isAr ? 'حجم الصورة كبير جداً (الحد 3MB)' : 'Image exceeds 3MB limit', 'error');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => setForm((current) => ({
      ...current,
      variants: current.variants.map((variant) => variant.id === variantId
        ? { ...variant, image: String(reader.result || '') }
        : variant),
    }));
    reader.onerror = () => showToast(isAr ? 'تعذر قراءة الصورة' : 'Could not read image', 'error');
    reader.readAsDataURL(file);
  };

  const addVariant = () => {
    if (!newVariantLabel.trim()) return;
    const st = Math.max(0, Number(newVariantStock) || 0);
    setForm((p) => ({
      ...p,
      variants: [
        ...p.variants,
        {
          id: `v-${Date.now()}`,
          type: 'اللون / الموديل',
          typeEn: 'Color / Model',
          label: newVariantLabel.trim(),
          labelEn: newVariantLabelEn.trim() || newVariantLabel.trim(),
          colorHex: newVariantColor,
          isDefaultColor: p.variants.length === 0,
          price: Number(p.originalPrice) || 0,
          stock: st,
        },
      ],
    }));
    setNewVariantLabel('');
    setNewVariantLabelEn('');
    setNewVariantStock('1');
  };

  const handleSave = (e) => {
    e.preventDefault();
    setError('');
    if (!form.name.trim()) {
      setError(isAr ? 'يرجى إدخال اسم المنتج بالعربية.' : 'Please enter the Arabic product name.');
      return;
    }
    const price = Number(form.originalPrice);
    if (isNaN(price) || price <= 0) {
      setError(isAr ? 'يرجى إدخال سعر صحيح (غير سالب).' : 'Please enter a valid non-negative price.');
      return;
    }
    if (!form.images.length) {
      setError(isAr ? 'ارفع صورة حقيقية للمنتج قبل الحفظ.' : 'Upload a real product image before saving.');
      return;
    }
    if (form.variants.some((variant) => !variant.label?.trim() || !/^#[0-9a-f]{6}$/i.test(variant.colorHex || ''))) {
      setError(isAr ? 'راجع أسماء الألوان وقيم HEX الخاصة بها.' : 'Check variant labels and HEX colors.');
      return;
    }
    const stock = Math.max(0, Number(form.stock) || 0);
    const costPrice =
      form.costPrice !== '' && form.costPrice != null
        ? Math.max(0, Number(form.costPrice) || 0)
        : Math.round(price * 0.68);

    const payload = {
      ...form,
      originalPrice: price,
      costPrice,
      discountedPrice: 0,
      stock,
      images: form.images,
      variants: form.variants.map((v) => ({
        ...v,
        price: v.price && Number(v.price) > 0 ? Number(v.price) : price,
        stock: Math.max(0, Number(v.stock) || 0),
      })),
    };

    const saved = product?.id ? updateProduct(product.id, payload) : addProduct(payload);
    if (saved === false || saved === null) {
      setError(isAr ? 'لم يتم الحفظ. تحقق من مساحة التخزين وحجم الصور.' : 'Save failed. Check storage space and image sizes.');
      return;
    }
    onClose();
  };

  return (
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-[105] flex items-center justify-center p-3 sm:p-5">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="absolute inset-0 bg-ink/55 backdrop-blur-sm"
          />
          <motion.form
            onSubmit={handleSave}
            initial={{ opacity: 0, scale: 0.96, y: 14 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96 }}
            className="relative z-10 w-full max-w-2xl max-h-[90vh] overflow-y-auto rounded-3xl bg-white dark:bg-surface-darkCard border border-[#f3dbe6] dark:border-[#452438] p-5 sm:p-7 shadow-2xl space-y-5"
          >
            <div className="flex items-center justify-between border-b border-[#f3dbe6] dark:border-[#452438] pb-3">
              <h3 className="font-heading font-extrabold text-xl text-ink dark:text-ink-dark">
                {product
                  ? isAr
                    ? 'تعديل المنتج'
                    : 'Edit Product'
                  : isAr
                  ? 'إضافة منتج جديد'
                  : 'Add New Product'}
              </h3>
              <button
                type="button"
                onClick={onClose}
                className="w-9 h-9 rounded-xl hover:bg-brand-blush flex items-center justify-center"
                aria-label={isAr ? 'إغلاق' : 'Close'}
              >
                <FontAwesomeIcon icon={faXmark} />
              </button>
            </div>

            {product && (
              <div className="flex flex-wrap gap-2 pb-2 border-b border-[#f3dbe6] dark:border-[#452438]">
                <button
                  type="button"
                  onClick={() => setForm((p) => ({ ...p, visible: !p.visible }))}
                  className="btn-secondary py-1.5 px-3 text-xs"
                >
                  <FontAwesomeIcon icon={form.visible ? faEyeSlash : faEye} />
                  <span>{form.visible ? (isAr ? 'إخفاء عن العملاء' : 'Hide') : isAr ? 'إظهار للعملاء' : 'Show'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setForm((p) => ({ ...p, archived: !p.archived }))}
                  className="btn-outline py-1.5 px-3 text-xs"
                >
                  <FontAwesomeIcon icon={faBoxArchive} />
                  <span>{form.archived ? (isAr ? 'إلغاء الأرشفة' : 'Unarchive') : isAr ? 'أرشفة المنتج' : 'Archive'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    duplicateProduct?.(product.id);
                    onClose();
                  }}
                  className="btn-outline py-1.5 px-3 text-xs"
                >
                  <FontAwesomeIcon icon={faCopy} />
                  <span>{isAr ? 'نسخ المنتج' : 'Duplicate'}</span>
                </button>
              </div>
            )}

            {error && (
              <p className="text-xs font-medium text-rose-600 bg-rose-50 dark:bg-rose-500/15 px-3.5 py-2.5 rounded-2xl">
                {error}
              </p>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="boutique-label">{isAr ? 'اسم المنتج (عربي) *' : 'Product Name (AR) *'}</label>
                <input
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  className="boutique-input"
                  required
                />
              </div>
              <div>
                <label className="boutique-label">{isAr ? 'اسم المنتج (إنجليزي)' : 'Product Name (EN)'}</label>
                <input
                  value={form.nameEn}
                  onChange={(e) => setForm({ ...form, nameEn: e.target.value })}
                  className="boutique-input"
                  dir="ltr"
                />
              </div>
              <div>
                <label className="boutique-label">{isAr ? 'الوصف (عربي)' : 'Description (AR)'}</label>
                <textarea
                  rows={2}
                  value={form.description}
                  onChange={(e) => setForm({ ...form, description: e.target.value })}
                  className="boutique-input resize-none"
                />
              </div>
              <div>
                <label className="boutique-label">{isAr ? 'الوصف (إنجليزي)' : 'Description (EN)'}</label>
                <textarea
                  rows={2}
                  value={form.descriptionEn}
                  onChange={(e) => setForm({ ...form, descriptionEn: e.target.value })}
                  className="boutique-input resize-none"
                  dir="ltr"
                />
              </div>
              <div>
                <label className="boutique-label">{isAr ? 'التصنيف' : 'Category'}</label>
                <select
                  value={form.categoryId}
                  onChange={(e) => setForm({ ...form, categoryId: e.target.value })}
                  className="boutique-input"
                >
                  {categories.map((c) => (
                    <option key={c.id} value={c.id}>
                      {pickText(c.name, c.nameEn)}
                    </option>
                  ))}
                </select>
              </div>
              <div className="sm:col-span-2 grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                <div>
                  <label className="boutique-label">{isAr ? 'سعر البيع (EGP) *' : 'Selling Price *'}</label>
                  <input
                    type="number"
                    min="0"
                    value={form.originalPrice}
                    onChange={(e) => setForm({ ...form, originalPrice: e.target.value })}
                    className="boutique-input tabular-nums"
                    required
                  />
                </div>
                <div>
                  <label className="boutique-label">{isAr ? 'سعر الشراء / التكلفة' : 'Purchase Cost'}</label>
                  <input
                    type="number"
                    min="0"
                    value={form.costPrice}
                    onChange={(e) => setForm({ ...form, costPrice: e.target.value })}
                    placeholder="0"
                    className="boutique-input tabular-nums"
                  />
                </div>
                <div>
                  <label className="boutique-label">{isAr ? 'الربح للوحدة' : 'Profit / Unit'}</label>
                  <div className="boutique-input tabular-nums bg-emerald-50/70 dark:bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 font-bold flex items-center">
                    {(() => {
                      const sp = Number(form.originalPrice) || 0;
                      const cp = form.costPrice !== '' ? Number(form.costPrice) || 0 : Math.round(sp * 0.68);
                      return `${(sp - cp).toLocaleString('en-US')} ${isAr ? 'ج' : 'EGP'}`;
                    })()}
                  </div>
                </div>
                <div>
                  <label className="boutique-label">{isAr ? 'المخزون' : 'Stock'}</label>
                  <input
                    type="number"
                    min="0"
                    value={form.stock}
                    onChange={(e) => setForm({ ...form, stock: e.target.value })}
                    className="boutique-input tabular-nums"
                  />
                </div>
              </div>
            </div>

            <div className="flex flex-wrap gap-4 text-xs font-medium">
              {[
                { key: 'visible', label: isAr ? 'ظاهر للعملاء' : 'Visible' },
                { key: 'featured', label: isAr ? 'منتج مميز' : 'Featured' },
                { key: 'newArrival', label: isAr ? 'وصل حديثاً' : 'New Arrival' },
              ].map((flag) => (
                <label key={flag.key} className="inline-flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={!!form[flag.key]}
                    onChange={(e) => setForm({ ...form, [flag.key]: e.target.checked })}
                    className="rounded text-brand-pink focus:ring-brand-pink w-4 h-4"
                  />
                  <span>{flag.label}</span>
                </label>
              ))}
            </div>

            {/* Images (Drag & Drop + Main Image Selection) */}
            <div className="space-y-2.5 pt-3 border-t border-[#f3dbe6] dark:border-[#452438]">
              <div className="flex items-center justify-between">
                <label className="boutique-label mb-0 flex items-center gap-2">
                  <FontAwesomeIcon icon={faImage} className="text-brand-pink" />
                  <span>{isAr ? 'صور المنتج (الأولى هي الرئيسية)' : 'Product Images (first is main)'}</span>
                </label>
                <label className="btn-secondary py-1.5 px-3 text-xs cursor-pointer">
                  <FontAwesomeIcon icon={faUpload} />
                  <span>{isAr ? 'رفع صور' : 'Upload'}</span>
                  <input type="file" accept="image/*" multiple onChange={handleFileUpload} className="hidden" />
                </label>
              </div>
              <div
                onDragOver={(e) => {
                  e.preventDefault();
                  setDragging(true);
                }}
                onDragLeave={() => setDragging(false)}
                onDrop={(e) => {
                  e.preventDefault();
                  setDragging(false);
                  processFiles(e.dataTransfer.files);
                }}
                className={`rounded-2xl border-2 border-dashed p-3 text-center text-xs transition-colors ${
                  dragging
                    ? 'border-brand-pink bg-brand-blush/70 text-brand-deep'
                    : 'border-[#ebc6d7] dark:border-[#532d44] text-ink-muted'
                }`}
              >
                {isAr ? 'اسحب الصور وأفلتها هنا أو استخدم زر الرفع' : 'Drag & drop images here or use the upload button'}
              </div>
              {form.images.length > 0 && (
                <div className="flex flex-wrap gap-2.5">
                  {form.images.map((img, idx) => (
                    <div key={idx} className="relative group w-[78px] h-[78px] rounded-xl overflow-hidden border border-[#f3dbe6] bg-white">
                      <img src={img} alt="" className="w-full h-full object-contain" />
                      {idx === 0 ? (
                        <span className="absolute bottom-0 inset-x-0 bg-brand-deep text-white text-[9px] font-bold text-center py-0.5">
                          {isAr ? 'رئيسية' : 'Main'}
                        </span>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setMainImage(idx)}
                          className="absolute bottom-0 inset-x-0 bg-brand-plum/85 text-white text-[9px] font-bold py-0.5 opacity-0 group-hover:opacity-100 transition-opacity"
                        >
                          {isAr ? 'تعيين كرئيسية' : 'Set main'}
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => setForm((p) => ({ ...p, images: p.images.filter((_, i) => i !== idx) }))}
                        className="absolute top-1 end-1 w-6 h-6 rounded-full bg-rose-600 text-white text-[10px] flex items-center justify-center opacity-90"
                        aria-label={isAr ? 'حذف الصورة' : 'Remove image'}
                      >
                        <FontAwesomeIcon icon={faTrash} />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Variants */}
            <div className="space-y-2.5 pt-3 border-t border-[#f3dbe6] dark:border-[#452438]">
              <label className="boutique-label mb-0">{isAr ? 'الألوان / الخيارات' : 'Colors / Variants'}</label>
              <div className="flex flex-wrap items-center gap-2">
                <input
                  value={newVariantLabel}
                  onChange={(e) => setNewVariantLabel(e.target.value)}
                  placeholder={isAr ? 'الاسم بالعربي' : 'Label (AR)'}
                  className="boutique-input py-2 flex-1 min-w-[130px]"
                />
                <input
                  value={newVariantLabelEn}
                  onChange={(e) => setNewVariantLabelEn(e.target.value)}
                  placeholder="Label (EN)"
                  dir="ltr"
                  className="boutique-input py-2 flex-1 min-w-[120px]"
                />
                <input
                  type="number"
                  min="0"
                  value={newVariantStock}
                  onChange={(e) => setNewVariantStock(e.target.value)}
                  placeholder={isAr ? 'الكمية' : 'Stock'}
                  className="boutique-input py-2 w-20 tabular-nums"
                />
                <input
                  type="color"
                  value={newVariantColor}
                  onChange={(e) => setNewVariantColor(e.target.value)}
                  className="w-10 h-10 rounded-xl border border-[#ebc6d7] cursor-pointer p-1"
                />
                <button type="button" onClick={addVariant} className="btn-secondary py-2 px-3 text-xs">
                  <FontAwesomeIcon icon={faPlus} />
                </button>
              </div>
              {form.variants.length > 0 && (
                <div className="flex flex-wrap gap-2">
                  {form.variants.map((v) => (
                    <div key={v.id} className="inline-flex max-w-full items-center gap-2 rounded-2xl bg-brand-blush dark:bg-surface-darkElevated px-2.5 py-2 text-xs">
                      <span className="w-4 h-4 rounded-full border border-black/15 shrink-0" style={{ backgroundColor: v.colorHex || '#D9D9D9' }} />
                      <span className="max-w-[130px] truncate">{pickText(v.label, v.labelEn)}</span>
                      <span className="text-ink-muted tabular-nums">({v.stock})</span>
                      <button type="button" onClick={() => setForm((current) => ({ ...current, variants: current.variants.map((item) => ({ ...item, isDefaultColor: item.id === v.id })) }))} className={`rounded-lg px-2 py-1 ${v.isDefaultColor ? 'bg-brand-pink text-white' : 'border border-brand-rose/50'}`} aria-pressed={!!v.isDefaultColor}>{v.isDefaultColor ? (isAr ? 'افتراضي' : 'Default') : (isAr ? 'تعيين افتراضي' : 'Set default')}</button>
                      <label className="inline-flex items-center gap-1 rounded-lg border border-brand-rose/60 px-2 py-1 cursor-pointer hover:bg-white dark:hover:bg-surface-darkCard" title={isAr ? 'صورة هذا اللون' : 'Image for this color'}>
                        <FontAwesomeIcon icon={faImage} />
                        <span>{v.image ? (isAr ? 'تغيير الصورة' : 'Change image') : (isAr ? 'صورة اللون' : 'Color image')}</span>
                        <input type="file" accept="image/*" className="hidden" onChange={(event) => { uploadVariantImage(v.id, event.target.files?.[0]); event.target.value = ''; }} />
                      </label>
                      {v.image && (
                        <>
                          <img src={v.image} alt={isAr ? `صورة اللون ${v.label}` : `${v.label} color image`} className="w-8 h-8 rounded-lg object-contain bg-white" />
                          <button type="button" onClick={() => setForm((p) => ({ ...p, variants: p.variants.map((item) => item.id === v.id ? { ...item, image: '' } : item) }))} className="text-rose-600 hover:text-rose-800" aria-label={isAr ? 'حذف صورة اللون' : 'Remove color image'}>{isAr ? 'حذف الصورة' : 'Remove image'}</button>
                        </>
                      )}
                      <button
                        type="button"
                        aria-label={isAr ? 'حذف اللون' : 'Remove color'}
                        onClick={() => setForm((p) => ({ ...p, variants: p.variants.filter((x) => x.id !== v.id) }))}
                        className="text-rose-500 font-bold ms-1"
                      >×</button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="flex flex-wrap justify-end gap-2 pt-3 border-t border-[#f3dbe6] dark:border-[#452438]">
              <button type="button" onClick={onClose} className="btn-outline">
                {isAr ? 'إلغاء' : 'Cancel'}
              </button>
              {product?.id && (
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    navigate(`/products/${product.id}`);
                  }}
                  className="btn-secondary"
                >
                  {isAr ? 'عرض المنتج' : 'View Product'}
                </button>
              )}
              <button type="submit" className="btn-primary px-8">
                {isAr ? 'حفظ التغييرات' : 'Save Product'}
              </button>
            </div>
          </motion.form>
        </div>
      )}
    </AnimatePresence>
  );
}
