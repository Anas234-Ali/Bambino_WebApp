import { useState, useMemo } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import {
  faEye,
  faEyeSlash,
  faImage,
  faMagnifyingGlass,
  faPen,
  faPlus,
  faStar,
  faTrash,
  faUpload,
  faXmark,
} from '@fortawesome/free-solid-svg-icons';
import { useStore } from '../../context/StoreContext';
import { uploadsApi } from '../../services/api';
import { useToast } from '../../context/ToastContext';
import ConfirmModal from '../../components/common/ConfirmModal';
import { formatPrice } from '../../utils/formatters';

const EMPTY_PRODUCT = {
  name: '',
  nameEn: '',
  description: '',
  descriptionEn: '',
  categoryId: 'cat-strollers',
  originalPrice: '',
  discountedPrice: '',
  costPrice: '',
  stock: 10,
  visible: true,
  featured: false,
  bestSeller: false,
  newArrival: true,
  specialOffer: false,
  images: [],
  variants: [],
};

export default function AdminProductsPage() {
  const {
    products,
    categories,
    addProduct,
    updateProduct,
    deleteProduct,
    addCategory,
    updateCategory,
    deleteCategory,
  } = useStore();
  const { showToast } = useToast();

  const [activeTab, setActiveTab] = useState('products');
  const [search, setSearch] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(EMPTY_PRODUCT);
  const [newVariantLabel, setNewVariantLabel] = useState('');
  const [newVariantColor, setNewVariantColor] = useState('#D94C78');
  const [confirmDelete, setConfirmDelete] = useState(null);

  // Category modal state
  const [catName, setCatName] = useState('');
  const [catDesc, setCatDesc] = useState('');
  const [catImage, setCatImage] = useState('');

  const filteredProducts = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return products;
    return products.filter((p) => p.name.toLowerCase().includes(q));
  }, [products, search]);

  const openAdd = () => {
    setEditingId(null);
    setForm({ ...EMPTY_PRODUCT, categoryId: categories[0]?.id || 'cat-strollers' });
    setModalOpen(true);
  };

  const openEdit = (p) => {
    setEditingId(p.id);
    setForm({
      ...EMPTY_PRODUCT,
      ...p,
      images: p.images ? [...p.images] : [],
      variants: p.variants ? [...p.variants] : [],
    });
    setModalOpen(true);
  };

  const handleFileUpload = async (e) => {
    const files = Array.from(e.target.files || []);
    if (!files.length) return;
    for (const file of files) {
      if (!file.type.startsWith('image/')) {
        showToast('يُسمح برفع ملفات الصور فقط.', 'error');
        continue;
      }
      if (file.size > 5 * 1024 * 1024) {
        showToast('حجم الصورة يجب ألا يتجاوز 5 ميجابايت.', 'error');
        continue;
      }
      try {
        const res = await uploadsApi.single(file, 'products');
        if (res?.data?.url) {
          setForm((prev) => ({ ...prev, images: [...prev.images, res.data.url] }));
        }
      } catch (err) {
        showToast(err.message || 'تعذر رفع الصورة للخادم.', 'error');
      }
    }
    e.target.value = '';
  };

  const setMainImage = (idx) => {
    setForm((prev) => {
      const next = [...prev.images];
      const [picked] = next.splice(idx, 1);
      next.unshift(picked);
      return { ...prev, images: next };
    });
  };

  const removeImage = (idx) => {
    setForm((prev) => ({ ...prev, images: prev.images.filter((_, i) => i !== idx) }));
  };

  const addVariant = () => {
    if (!newVariantLabel.trim()) return;
    setForm((prev) => ({
      ...prev,
      variants: [
        ...prev.variants,
        {
          id: `v-${Date.now()}`,
          type: 'اللون',
          typeEn: 'Color',
          label: newVariantLabel.trim(),
          labelEn: newVariantLabel.trim(),
          colorHex: newVariantColor,
          isDefaultColor: prev.variants.length === 0,
          price: Number(prev.discountedPrice || prev.originalPrice || 0),
          stock: Number(prev.stock || 5),
        },
      ],
    }));
    setNewVariantLabel('');
  };

  const uploadVariantImage = async (variantId, file) => {
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      showToast('يُسمح برفع الصور فقط.', 'error');
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      showToast('حجم الصورة يجب ألا يتجاوز 5 ميجابايت.', 'error');
      return;
    }
    try {
      const res = await uploadsApi.single(file, 'variants');
      if (res?.data?.url) {
        setForm((prev) => ({
          ...prev,
          variants: prev.variants.map((variant) =>
            variant.id === variantId ? { ...variant, image: res.data.url } : variant
          ),
        }));
      }
    } catch (err) {
      showToast(err.message || 'تعذر رفع صورة اللون.', 'error');
    }
  };

  const handleSave = async (e) => {
    e.preventDefault();
    const price = Number(form.originalPrice);
    const discounted = Number(form.discountedPrice || 0);
    const stock = Number(form.stock || 0);
    if (!form.name.trim() || !Number.isFinite(price) || price <= 0) {
      showToast('يرجى إدخال اسم المنتج وسعر أصلي أكبر من صفر.', 'error');
      return;
    }
    if (!form.images.length) {
      showToast('ارفع صورة حقيقية للمنتج قبل الحفظ؛ لم نضع صورة بديلة عشوائية.', 'error');
      return;
    }
    if (!Number.isFinite(discounted) || discounted < 0 || discounted > price || !Number.isFinite(stock) || stock < 0) {
      showToast('راجع السعر المخفض والمخزون؛ القيم المدخلة غير صحيحة.', 'error');
      return;
    }
    if (form.variants.some((variant) => !variant.label?.trim() || !/^#[0-9a-f]{6}$/i.test(variant.colorHex || ''))) {
      showToast('راجع أسماء الألوان وقيم HEX الخاصة بها.', 'error');
      return;
    }
    const payload = {
      ...form,
      originalPrice: Number(form.originalPrice),
      discountedPrice: Number(form.discountedPrice || 0),
      costPrice: Number(form.costPrice || Math.round(Number(form.originalPrice) * 0.68)),
      stock: Number(form.stock || 0),
      images: form.images,
      variants: form.variants.map((variant) => ({ ...variant, price: Number(variant.price || discounted || price), stock: Math.max(0, Number(variant.stock ?? stock)) })),
    };

    const saved = editingId ? await updateProduct(editingId, payload) : await addProduct(payload);
    if (saved !== false && saved !== null) setModalOpen(false);
  };

  const handleAddCategory = async (e) => {
    e.preventDefault();
    if (!catName.trim()) return;
    await addCategory({
      name: catName.trim(),
      description: catDesc.trim() || 'قسم جديد في معرض بامبينو.',
      image: catImage.trim(),
      visible: true,
    });
    setCatName('');
    setCatDesc('');
    setCatImage('');
  };

  return (
    <div className="space-y-6">
      {/* Tabs & Primary CTA */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="inline-flex rounded-2xl bg-white dark:bg-surface-darkCard border border-[#efe3e6] dark:border-[#3d2e36] p-1">
          <button
            type="button"
            onClick={() => setActiveTab('products')}
            className={`px-5 py-2 rounded-xl text-sm font-semibold transition-all ${
              activeTab === 'products' ? 'bg-brand-pink text-white' : 'text-ink-muted hover:text-ink dark:hover:text-white'
            }`}
          >
            المنتجات ({products.length})
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('categories')}
            className={`px-5 py-2 rounded-xl text-sm font-semibold transition-all ${
              activeTab === 'categories' ? 'bg-brand-pink text-white' : 'text-ink-muted hover:text-ink dark:hover:text-white'
            }`}
          >
            التصنيفات ({categories.length})
          </button>
        </div>

        {activeTab === 'products' && (
          <button type="button" onClick={openAdd} className="btn-primary">
            <FontAwesomeIcon icon={faPlus} />
            <span>إضافة منتج جديد</span>
          </button>
        )}
      </div>

      {/* PRODUCTS TAB */}
      {activeTab === 'products' && (
        <div className="boutique-card overflow-hidden">
          <div className="p-4 border-b border-[#efe3e6] dark:border-[#3d2e36] flex flex-wrap items-center justify-between gap-3">
            <div className="relative w-full sm:w-80">
              <FontAwesomeIcon icon={faMagnifyingGlass} className="absolute right-3.5 top-1/2 -translate-y-1/2 text-ink-muted text-sm" />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="ابحث باسم المنتج..."
                className="boutique-input pr-10 py-2"
              />
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-sm text-right">
              <thead className="bg-surface-warm dark:bg-surface-darkElevated text-xs font-semibold text-ink-muted">
                <tr>
                  <th className="p-4">المنتج</th>
                  <th className="p-4">السعر</th>
                  <th className="p-4">التكلفة</th>
                  <th className="p-4">المخزون</th>
                  <th className="p-4">الحالة</th>
                  <th className="p-4 text-center">إجراءات</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#f2e8eb] dark:divide-[#382a32]">
                {filteredProducts.map((p) => {
                  const cat = categories.find((c) => c.id === p.categoryId);
                  return (
                    <tr key={p.id} className="hover:bg-brand-blush/20 dark:hover:bg-surface-darkElevated/40 transition-colors">
                      <td className="p-4">
                        <div className="flex items-center gap-3">
                          <img
                            src={p.images?.[0]}
                            alt={p.name}
                            className="w-12 h-12 rounded-xl object-cover bg-surface-cream shrink-0"
                          />
                          <div className="min-w-0">
                            <p className="font-heading font-bold text-ink dark:text-ink-dark line-clamp-1">
                              {p.name}
                            </p>
                            <p className="text-xs text-ink-muted mt-0.5">{cat?.name || '—'}</p>
                          </div>
                        </div>
                      </td>
                      <td className="p-4 tabular-nums">
                        <p className="font-bold text-brand-deep dark:text-brand-rose">
                          {formatPrice(p.discountedPrice > 0 ? p.discountedPrice : p.originalPrice)}
                        </p>
                        {p.discountedPrice > 0 && (
                          <p className="text-[11px] text-ink-muted line-through">{formatPrice(p.originalPrice)}</p>
                        )}
                      </td>
                      <td className="p-4 tabular-nums text-ink-soft dark:text-ink-darkMuted">
                        {formatPrice(p.costPrice || 0)}
                      </td>
                      <td className="p-4 tabular-nums">
                        <span
                          className={`inline-flex rounded-full px-2.5 py-1 text-xs font-semibold ${
                            p.stock <= 0
                              ? 'bg-rose-50 text-rose-600 dark:bg-rose-500/15 dark:text-rose-400'
                              : p.stock <= 5
                              ? 'bg-amber-50 text-amber-700 dark:bg-amber-500/15 dark:text-amber-400'
                              : 'bg-emerald-50 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-400'
                          }`}
                        >
                          {p.stock <= 0 ? 'نافد (0)' : `${p.stock} قطعة`}
                        </span>
                      </td>
                      <td className="p-4">
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => updateProduct(p.id, { visible: !p.visible })}
                            className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold flex items-center gap-1 ${
                              p.visible
                                ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-400'
                                : 'bg-gray-100 text-gray-500 dark:bg-surface-darkElevated'
                            }`}
                          >
                            <FontAwesomeIcon icon={p.visible ? faEye : faEyeSlash} />
                            <span>{p.visible ? 'ظاهر' : 'مخفي'}</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => updateProduct(p.id, { featured: !p.featured })}
                            className={`w-7 h-7 rounded-lg flex items-center justify-center ${
                              p.featured ? 'text-amber-500 bg-amber-50 dark:bg-amber-500/15' : 'text-ink-muted/40'
                            }`}
                            title="تعيين كمنتج مميز"
                          >
                            <FontAwesomeIcon icon={faStar} className="text-xs" />
                          </button>
                        </div>
                      </td>
                      <td className="p-4">
                        <div className="flex items-center justify-center gap-2">
                          <button
                            type="button"
                            onClick={() => openEdit(p)}
                            className="w-8 h-8 rounded-lg bg-brand-blush/70 dark:bg-surface-darkElevated text-brand-deep dark:text-brand-rose hover:bg-brand-pink hover:text-white transition-colors"
                            aria-label="تعديل المنتج"
                          >
                            <FontAwesomeIcon icon={faPen} className="text-xs" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDelete({ type: 'product', id: p.id, name: p.name })}
                            className="w-8 h-8 rounded-lg bg-rose-50 dark:bg-rose-500/15 text-rose-600 hover:bg-rose-600 hover:text-white transition-colors"
                            aria-label="حذف المنتج"
                          >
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
        </div>
      )}

      {/* CATEGORIES TAB */}
      {activeTab === 'categories' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <form onSubmit={handleAddCategory} className="lg:col-span-4 boutique-card p-5 space-y-4 h-fit">
            <h3 className="font-heading font-bold text-lg">إضافة تصنيف جديد</h3>
            <div>
              <label className="boutique-label">اسم التصنيف</label>
              <input value={catName} onChange={(e) => setCatName(e.target.value)} className="boutique-input" placeholder="مثال: ألعاب تعليمية" required />
            </div>
            <div>
              <label className="boutique-label">الوصف</label>
              <textarea value={catDesc} onChange={(e) => setCatDesc(e.target.value)} rows={2} className="boutique-input resize-none" />
            </div>
            <div>
              <label className="boutique-label">رابط صورة (اختياري)</label>
              <input value={catImage} onChange={(e) => setCatImage(e.target.value)} className="boutique-input" placeholder="https://..." dir="ltr" />
            </div>
            <button type="submit" className="btn-primary w-full">إضافة التصنيف</button>
          </form>

          <div className="lg:col-span-8 grid grid-cols-1 sm:grid-cols-2 gap-4">
            {categories.map((cat) => (
              <div key={cat.id} className="boutique-card overflow-hidden flex items-center gap-4 p-4">
                {cat.image ? <img src={cat.image} alt={cat.name} className="w-20 h-20 rounded-2xl object-cover shrink-0 bg-surface-cream" /> : <div className="w-20 h-20 rounded-2xl shrink-0 bg-brand-blush dark:bg-surface-darkElevated flex items-center justify-center text-brand-deep dark:text-brand-rose"><FontAwesomeIcon icon={faImage} /></div>}
                <div className="flex-1 min-w-0">
                  <h4 className="font-heading font-bold text-base truncate">{cat.name}</h4>
                  <p className="text-xs text-ink-muted line-clamp-1 mt-0.5">{cat.description}</p>
                  <div className="flex items-center gap-2 mt-2.5">
                    <button
                      type="button"
                      onClick={() => updateCategory(cat.id, { visible: !cat.visible })}
                      className={`text-[11px] font-semibold px-2.5 py-1 rounded-lg ${
                        cat.visible ? 'bg-emerald-50 text-emerald-700' : 'bg-gray-100 text-gray-500'
                      }`}
                    >
                      {cat.visible ? 'ظاهر' : 'مخفي'}
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmDelete({ type: 'category', id: cat.id, name: cat.name })}
                      className="text-xs text-rose-500 hover:underline"
                    >
                      حذف
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Product Add/Edit Modal */}
      <AnimatePresence>
        {modalOpen && (
          <div className="fixed inset-0 z-[95] flex items-center justify-center p-4">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setModalOpen(false)}
              className="absolute inset-0 bg-black/50 backdrop-blur-sm"
            />
            <motion.form
              onSubmit={handleSave}
              initial={{ opacity: 0, scale: 0.96, y: 12 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96 }}
              className="relative z-10 w-full max-w-2xl max-h-[90vh] overflow-y-auto rounded-3xl bg-white dark:bg-surface-darkCard border border-[#efe3e6] dark:border-[#3d2e36] p-6 sm:p-7 shadow-2xl space-y-5"
            >
              <div className="flex items-center justify-between border-b border-[#efe3e6] dark:border-[#3d2e36] pb-3">
                <h3 className="font-heading font-bold text-xl">
                  {editingId ? 'تعديل المنتج' : 'إضافة منتج جديد'}
                </h3>
                <button type="button" onClick={() => setModalOpen(false)} className="w-8 h-8 rounded-lg hover:bg-brand-blush/60 flex items-center justify-center">
                  <FontAwesomeIcon icon={faXmark} />
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="sm:col-span-2">
                  <label className="boutique-label">اسم المنتج *</label>
                  <input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className="boutique-input" required />
                </div>
                <div className="sm:col-span-2">
                  <label className="boutique-label">اسم المنتج بالإنجليزية (اختياري)</label>
                  <input value={form.nameEn || ''} onChange={(e) => setForm({ ...form, nameEn: e.target.value })} className="boutique-input" dir="ltr" />
                </div>
                <div className="sm:col-span-2">
                  <label className="boutique-label">الوصف</label>
                  <textarea value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} rows={3} className="boutique-input resize-none" />
                </div>
                <div className="sm:col-span-2">
                  <label className="boutique-label">الوصف بالإنجليزية (اختياري)</label>
                  <textarea value={form.descriptionEn || ''} onChange={(e) => setForm({ ...form, descriptionEn: e.target.value })} rows={2} className="boutique-input resize-none" dir="ltr" />
                </div>
                <div>
                  <label className="boutique-label">التصنيف</label>
                  <select value={form.categoryId} onChange={(e) => setForm({ ...form, categoryId: e.target.value })} className="boutique-input">
                    {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                  </select>
                </div>
                <div>
                  <label className="boutique-label">المخزون</label>
                  <input type="number" min="0" value={form.stock} onChange={(e) => setForm({ ...form, stock: e.target.value })} className="boutique-input tabular-nums" />
                </div>
                <div>
                  <label className="boutique-label">السعر الأصلي (EGP) *</label>
                  <input type="number" min="1" value={form.originalPrice} onChange={(e) => setForm({ ...form, originalPrice: e.target.value })} className="boutique-input tabular-nums" required />
                </div>
                <div>
                  <label className="boutique-label">سعر الخصم (0 = بدون خصم)</label>
                  <input type="number" min="0" value={form.discountedPrice} onChange={(e) => setForm({ ...form, discountedPrice: e.target.value })} className="boutique-input tabular-nums" />
                </div>
                <div>
                  <label className="boutique-label">سعر التكلفة (لحساب الربح)</label>
                  <input type="number" min="0" value={form.costPrice} onChange={(e) => setForm({ ...form, costPrice: e.target.value })} className="boutique-input tabular-nums" />
                </div>
                <div className="flex flex-wrap items-center gap-3 pt-6 text-xs font-medium">
                  {[
                    { key: 'featured', label: 'مميز' },
                    { key: 'bestSeller', label: 'الأكثر مبيعاً' },
                    { key: 'newArrival', label: 'جديد' },
                    { key: 'specialOffer', label: 'عرض خاص' },
                  ].map((flag) => (
                    <label key={flag.key} className="inline-flex items-center gap-1.5 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={!!form[flag.key]}
                        onChange={(e) => setForm({ ...form, [flag.key]: e.target.checked })}
                        className="rounded text-brand-pink focus:ring-brand-pink"
                      />
                      <span>{flag.label}</span>
                    </label>
                  ))}
                </div>
              </div>

              {/* Image Upload & Management */}
              <div className="space-y-3 pt-2 border-t border-[#efe3e6] dark:border-[#3d2e36]">
                <div className="flex items-center justify-between">
                  <label className="boutique-label mb-0 flex items-center gap-2">
                    <FontAwesomeIcon icon={faImage} className="text-brand-pink" />
                    <span>صور المنتج (الأولى هي الرئيسية)</span>
                  </label>
                  <label className="btn-secondary py-1.5 px-3 text-xs cursor-pointer">
                    <FontAwesomeIcon icon={faUpload} />
                    <span>رفع صور</span>
                    <input type="file" accept="image/*" multiple onChange={handleFileUpload} className="hidden" />
                  </label>
                </div>
                {form.images.length > 0 && (
                  <div className="flex flex-wrap gap-3">
                    {form.images.map((img, idx) => (
                      <div key={idx} className="relative group w-20 h-20 rounded-xl overflow-hidden border border-[#efe3e6]">
                        <img src={img} alt="" className="w-full h-full object-cover" />
                        {idx === 0 && (
                          <span className="absolute bottom-0 inset-x-0 bg-brand-pink text-white text-[9px] text-center py-0.5 font-bold">
                            رئيسية
                          </span>
                        )}
                        <div className="absolute inset-0 bg-black/50 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center gap-1">
                          {idx !== 0 && (
                            <button type="button" onClick={() => setMainImage(idx)} className="text-[10px] bg-white text-ink px-1.5 py-0.5 rounded font-bold">
                              رئيسية
                            </button>
                          )}
                          <button type="button" onClick={() => removeImage(idx)} className="text-xs bg-rose-600 text-white w-6 h-6 rounded flex items-center justify-center">
                            <FontAwesomeIcon icon={faTrash} />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Variants quick add */}
              <div className="space-y-2.5 pt-2 border-t border-[#efe3e6] dark:border-[#3d2e36]">
                <label className="boutique-label mb-0">خيارات المنتج (Variants)</label>
                <div className="flex items-center gap-2">
                  <input
                    value={newVariantLabel}
                    onChange={(e) => setNewVariantLabel(e.target.value)}
                    placeholder="مثال: وردي دافئ - 0-3 شهور"
                    className="boutique-input py-2 flex-1"
                  />
                  <input
                    type="color"
                    value={newVariantColor}
                    onChange={(e) => setNewVariantColor(e.target.value)}
                    className="w-11 h-10 rounded-xl border border-[#e7d8dc] cursor-pointer p-1"
                  />
                  <button type="button" onClick={addVariant} className="btn-secondary py-2 px-4 text-xs">
                    إضافة
                  </button>
                </div>
                {form.variants.length > 0 && (
                  <div className="flex flex-wrap gap-2">
                    {form.variants.map((v) => (
                      <div key={v.id} className="inline-flex max-w-full items-center gap-2 rounded-2xl bg-brand-blush/70 dark:bg-surface-darkElevated px-2.5 py-2 text-xs">
                        <span className="w-3.5 h-3.5 rounded-full border border-black/15 shrink-0" style={{ backgroundColor: v.colorHex || '#D9D9D9' }} />
                        <span className="max-w-[130px] truncate">{v.label}</span>
                        <button type="button" onClick={() => setForm((p) => ({ ...p, variants: p.variants.map((item) => ({ ...item, isDefaultColor: item.id === v.id })) }))} className={`rounded-lg px-2 py-1 ${v.isDefaultColor ? 'bg-brand-pink text-white' : 'border border-brand-rose/50'}`} aria-pressed={!!v.isDefaultColor}>{v.isDefaultColor ? 'اللون الافتراضي' : 'تعيين افتراضي'}</button>
                        <label className="inline-flex items-center gap-1 rounded-lg border border-brand-rose/60 px-2 py-1 cursor-pointer">
                          <FontAwesomeIcon icon={faImage} />
                          <span>{v.image ? 'تغيير الصورة' : 'صورة اللون'}</span>
                          <input type="file" accept="image/*" className="hidden" onChange={(event) => { uploadVariantImage(v.id, event.target.files?.[0]); event.target.value = ''; }} />
                        </label>
                        {v.image && (
                          <>
                            <img src={v.image} alt={`صورة اللون ${v.label}`} className="w-8 h-8 rounded-lg object-contain bg-white" />
                            <button type="button" onClick={() => setForm((p) => ({ ...p, variants: p.variants.map((item) => item.id === v.id ? { ...item, image: '' } : item) }))} className="text-rose-600 hover:text-rose-800" aria-label={`حذف صورة اللون ${v.label}`}>حذف الصورة</button>
                          </>
                        )}
                        <button
                          type="button"
                          aria-label="حذف اللون"
                          onClick={() => setForm((p) => ({ ...p, variants: p.variants.filter((x) => x.id !== v.id) }))}
                          className="text-rose-500 hover:text-rose-700"
                        >×</button>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="flex justify-end gap-2.5 pt-3">
                <button type="button" onClick={() => setModalOpen(false)} className="btn-outline">إلغاء</button>
                <button type="submit" className="btn-primary px-8">حفظ المنتج</button>
              </div>
            </motion.form>
          </div>
        )}
      </AnimatePresence>

      <ConfirmModal
        open={!!confirmDelete}
        title="تأكيد الحذف"
        message={`هل أنتِ متأكدة من حذف "${confirmDelete?.name}"؟ لا يمكن التراجع عن هذا الإجراء.`}
        confirmLabel="نعم، احذف"
        onCancel={() => setConfirmDelete(null)}
        onConfirm={() => {
          if (confirmDelete?.type === 'product') deleteProduct(confirmDelete.id);
          else if (confirmDelete?.type === 'category') deleteCategory(confirmDelete.id);
          setConfirmDelete(null);
        }}
      />
    </div>
  );
}
