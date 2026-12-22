import { useState, useMemo, useEffect } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import {
  faBagShopping,
  faBolt,
  faBoxOpen,
  faCheck,
  faChevronLeft,
  faChevronRight,
  faExpand,
  faHeart as faHeartSolid,
  faMagnifyingGlassPlus,
  faMinus,
  faPlus,
  faStar,
  faXmark,
} from '@fortawesome/free-solid-svg-icons';
import { faHeart as faHeartRegular } from '@fortawesome/free-regular-svg-icons';
import { useStore } from '../../context/StoreContext';
import { useAuth } from '../../context/AuthContext';
import { productsApi } from '../../services/api';
import { useToast } from '../../context/ToastContext';
import { useLanguage } from '../../context/LanguageContext';
import { calcDiscountPercent, formatDateArabic, formatPrice, getEffectivePrice } from '../../utils/formatters';
import { buildProductInquiryUrl } from '../../utils/whatsapp';
import WhatsAppButton from '../../components/common/WhatsAppButton';
import ProductCard from '../../components/products/ProductCard';
import EmptyState from '../../components/common/EmptyState';

export default function ProductDetailsPage() {
  const { productId } = useParams();
  const navigate = useNavigate();
  const { lang, pickText } = useLanguage();
  const { user } = useAuth();
  const { showToast } = useToast();
  const {
    visibleProducts,
    visibleCategories,
    isInWishlist,
    toggleWishlist,
    addToCart,
    storeSettings,
  } = useStore();

  const product = visibleProducts.find((p) => p.id === productId);
  const [selectedImageIdx, setSelectedImageIdx] = useState(0);
  const [selectedVariantId, setSelectedVariantId] = useState(null);
  const [quantity, setQuantity] = useState(1);
  const [zoomed, setZoomed] = useState(false);
  const [lightboxOpen, setLightboxOpen] = useState(false);

  // Real backend product reviews
  const [productReviews, setProductReviews] = useState([]);
  const [reviewAuthor, setReviewAuthor] = useState(() => user?.fullName || '');
  const [reviewRating, setReviewRating] = useState(5);
  const [reviewComment, setReviewComment] = useState('');

  useEffect(() => {
    if (!productId) return;
    let active = true;
    productsApi
      .getReviews(productId)
      .then((res) => {
        if (active && Array.isArray(res?.data)) setProductReviews(res.data);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [productId]);

  const images = useMemo(() => product?.images?.filter(Boolean) || [], [product]);

  const selectedVariant = useMemo(() => {
    if (!product?.variants?.length) return null;
    if (selectedVariantId) return product.variants.find((v) => v.id === selectedVariantId) || product.variants[0];
    return product.variants.find((v) => v.isDefaultColor && Number(v.stock) > 0) || product.variants.find((v) => v.isDefaultColor) || product.variants.find((v) => Number(v.stock) > 0) || product.variants[0];
  }, [product, selectedVariantId]);

  const displayImages = useMemo(() => {
    if (!selectedVariant?.image) return images;
    return [selectedVariant.image, ...images.filter((image) => image !== selectedVariant.image)];
  }, [images, selectedVariant]);

  const related = useMemo(() => {
    if (!product) return [];
    return visibleProducts
      .filter((p) => p.id !== product.id && p.categoryId === product.categoryId)
      .slice(0, 4);
  }, [visibleProducts, product]);

  if (!product) {
    return (
      <div className="boutique-container py-16">
        <EmptyState
          icon={faBoxOpen}
          title="المنتج غير موجود"
          description="قد يكون المنتج قد تم حذفه أو نقله. يمكنك العودة لتصفح كل المنتجات."
          actionLabel="كل المنتجات"
          actionTo="/products"
        />
      </div>
    );
  }

  const category = visibleCategories.find((c) => c.id === product.categoryId);
  const liked = isInWishlist(product.id);
  const availableStock = selectedVariant
    ? Number(selectedVariant.stock ?? product.stock)
    : Number(product.stock);
  const outOfStock = availableStock <= 0;
  const effectivePrice = getEffectivePrice(product, selectedVariant);
  const discountPct = calcDiscountPercent(product.originalPrice, effectivePrice);

  const prevImg = () => setSelectedImageIdx((i) => (i - 1 + displayImages.length) % Math.max(displayImages.length, 1));
  const nextImg = () => setSelectedImageIdx((i) => (i + 1) % Math.max(displayImages.length, 1));

  const handleReviewSubmit = async (e) => {
    e.preventDefault();
    if (!reviewAuthor.trim() || !reviewComment.trim()) return;
    try {
      const res = await productsApi.addReview(product.id, {
        author: reviewAuthor.trim(),
        rating: reviewRating,
        comment: reviewComment.trim(),
      });
      if (res?.data) {
        setProductReviews((prev) => [res.data, ...prev]);
        showToast('شكراً لمشاركة تقييمك! تم نشر رأيك بنجاح.', 'success');
      }
      setReviewAuthor('');
      setReviewRating(5);
      setReviewComment('');
    } catch (err) {
      showToast(err.message || 'تعذر نشر التقييم حالياً.', 'error');
    }
  };

  return (
    <div className="boutique-container py-8 sm:py-12">
      {/* Breadcrumb */}
      <nav className="text-xs text-ink-muted dark:text-ink-darkMuted mb-6 flex flex-wrap items-center gap-2">
        <Link to="/" className="hover:text-brand-pink">الرئيسية</Link>
        <span>/</span>
        <Link to="/products" className="hover:text-brand-pink">المنتجات</Link>
        {category && (
          <>
            <span>/</span>
            <Link to={`/categories/${category.id}`} className="hover:text-brand-pink">
              {category.name}
            </Link>
          </>
        )}
        <span>/</span>
        <span className="text-ink dark:text-ink-dark font-medium line-clamp-1">{product.name}</span>
      </nav>

      {/* Main Split Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12">
        {/* Gallery Column */}
        <div className="lg:col-span-6 space-y-4">
          <div className="relative boutique-card overflow-hidden aspect-square bg-surface-cream dark:bg-surface-darkElevated group">
            <img
              src={displayImages[selectedImageIdx] || displayImages[0]}
              alt={product.name}
              onClick={() => setZoomed((z) => !z)}
              className={`w-full h-full object-cover transition-transform duration-500 cursor-zoom-in ${
                zoomed ? 'scale-150 cursor-zoom-out' : 'scale-100'
              }`}
            />

            {/* Badges */}
            <div className="absolute top-4 right-4 flex flex-col gap-1.5 z-10 pointer-events-none">
              {discountPct > 0 && !outOfStock && (
                <span className="rounded-full bg-brand-pink text-white text-xs font-bold px-3 py-1 tabular-nums">
                  خصم {discountPct}%
                </span>
              )}
              {outOfStock && (
                <span className="rounded-full bg-ink/90 text-white text-xs font-semibold px-3 py-1">
                  غير متوفر (Out of Stock)
                </span>
              )}
            </div>

            {/* Gallery Action Buttons */}
            <div className="absolute top-4 left-4 flex items-center gap-2 z-10">
              <button
                type="button"
                onClick={() => setZoomed((z) => !z)}
                className="w-9 h-9 rounded-xl bg-white/90 dark:bg-surface-darkCard/90 backdrop-blur-md text-ink dark:text-ink-dark hover:text-brand-pink flex items-center justify-center shadow-sm"
                title="تكبير الصورة"
                aria-label="تكبير الصورة"
              >
                <FontAwesomeIcon icon={faMagnifyingGlassPlus} />
              </button>
              <button
                type="button"
                onClick={() => setLightboxOpen(true)}
                className="w-9 h-9 rounded-xl bg-white/90 dark:bg-surface-darkCard/90 backdrop-blur-md text-ink dark:text-ink-dark hover:text-brand-pink flex items-center justify-center shadow-sm"
                title="عرض بملء الشاشة"
                aria-label="عرض بملء الشاشة"
              >
                <FontAwesomeIcon icon={faExpand} />
              </button>
            </div>

            {/* Prev / Next Arrows */}
            {displayImages.length > 1 && (
              <>
                <button
                  type="button"
                  onClick={prevImg}
                  aria-label="الصورة السابقة"
                  className="absolute right-3 top-1/2 -translate-y-1/2 w-10 h-10 rounded-full bg-white/90 dark:bg-surface-darkCard/90 text-ink dark:text-ink-dark hover:bg-brand-pink hover:text-white flex items-center justify-center shadow-md transition-colors"
                >
                  <FontAwesomeIcon icon={faChevronRight} />
                </button>
                <button
                  type="button"
                  onClick={nextImg}
                  aria-label="الصورة التالية"
                  className="absolute left-3 top-1/2 -translate-y-1/2 w-10 h-10 rounded-full bg-white/90 dark:bg-surface-darkCard/90 text-ink dark:text-ink-dark hover:bg-brand-pink hover:text-white flex items-center justify-center shadow-md transition-colors"
                >
                  <FontAwesomeIcon icon={faChevronLeft} />
                </button>
              </>
            )}
          </div>

          {/* Thumbnails */}
          {displayImages.length > 1 && (
            <div className="flex items-center gap-3 overflow-x-auto pb-1">
              {displayImages.map((img, idx) => (
                <button
                  key={`${img}-${idx}`}
                  type="button"
                  onClick={() => {
                    setSelectedImageIdx(idx);
                    setZoomed(false);
                  }}
                  className={`w-20 h-20 rounded-2xl overflow-hidden shrink-0 border-2 transition-all ${
                    selectedImageIdx === idx
                      ? 'border-brand-pink ring-2 ring-brand-pink/25'
                      : 'border-transparent opacity-70 hover:opacity-100'
                  }`}
                >
                  <img src={img} alt={`${product.name} ${idx + 1}`} className="w-full h-full object-cover" />
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Details Column */}
        <div className="lg:col-span-6 space-y-6">
          <div>
            {category && (
              <Link
                to={`/categories/${category.id}`}
                className="inline-block text-xs font-semibold text-brand-pink dark:text-brand-rose bg-brand-blush/90 dark:bg-brand-pink/15 px-3 py-1 rounded-full mb-3"
              >
                {category.name}
              </Link>
            )}
            <h1 className="font-heading font-extrabold text-2xl sm:text-3xl text-ink dark:text-ink-dark leading-snug">
              {product.name}
            </h1>

            {/* Rating summary */}
            <div className="flex items-center gap-2 mt-3 text-sm">
              <div className="flex items-center gap-0.5 text-amber-400">
                {[1, 2, 3, 4, 5].map((s) => (
                  <FontAwesomeIcon key={s} icon={faStar} className="text-xs" />
                ))}
              </div>
              <span className="font-semibold text-ink dark:text-ink-dark tabular-nums">
                {product.rating || 4.9}
              </span>
              <span className="text-ink-muted dark:text-ink-darkMuted text-xs tabular-nums">
                ({productReviews.length} تقييم)
              </span>
            </div>
          </div>

          {/* Pricing block */}
          <div className="boutique-card p-5 flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-baseline gap-3 tabular-nums">
              <span className="font-heading font-extrabold text-3xl text-brand-deep dark:text-brand-rose">
                {formatPrice(effectivePrice)}
              </span>
              {discountPct > 0 && (
                <span className="text-base text-ink-muted dark:text-ink-darkMuted line-through">
                  {formatPrice(product.originalPrice)}
                </span>
              )}
            </div>
            <span
              className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-semibold ${
                outOfStock
                  ? 'bg-rose-50 text-rose-600 dark:bg-rose-500/15 dark:text-rose-400'
                  : 'bg-emerald-50 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-400'
              }`}
            >
              <FontAwesomeIcon icon={outOfStock ? faXmark : faCheck} />
              <span>{outOfStock ? 'غير متوفر حالياً' : `متوفر (${availableStock} قطعة)`}</span>
            </span>
          </div>

          {/* Description */}
          <p className="text-sm sm:text-base text-ink-soft dark:text-ink-darkMuted leading-relaxed">
            {product.description}
          </p>

          {/* Flexible Variants */}
          {product.variants?.length > 0 && (
            <div className="space-y-3">
              <div className="flex items-center justify-between text-sm">
                <span className="font-semibold text-ink dark:text-ink-dark">
                  {product.variants[0].type || 'اختر الخيار المناسب'}:
                </span>
                <span className="text-brand-deep dark:text-brand-rose font-medium">
                  {selectedVariant?.label}
                </span>
              </div>
              <div className="flex flex-wrap gap-2.5">
                {product.variants.map((v) => {
                  const active = selectedVariant?.id === v.id;
                  const vOut = Number(v.stock) <= 0;
                  return (
                    <button
                      key={v.id}
                      type="button"
                      onClick={() => {
                        setSelectedVariantId(v.id);
                        setSelectedImageIdx(0);
                        setQuantity(1);
                      }}
                      className={`inline-flex items-center gap-2 rounded-2xl px-4 py-2.5 text-sm border transition-all ${
                        active
                          ? 'border-brand-pink bg-brand-blush/70 dark:bg-brand-pink/20 text-brand-deep dark:text-white font-semibold ring-2 ring-brand-pink/20'
                          : 'border-[#e5d4d9] dark:border-[#493841] bg-white dark:bg-surface-darkElevated text-ink dark:text-ink-dark hover:border-brand-rose'
                      } ${vOut ? 'opacity-60' : ''}`}
                    >
                      {v.colorHex && (
                        <span
                          className="w-4 h-4 rounded-full border border-black/15"
                          style={{ backgroundColor: v.colorHex }}
                        />
                      )}
                      <span>{v.label}</span>
                      {vOut && <span className="text-[11px] text-rose-500">(نفد)</span>}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Quantity + Main CTAs */}
          <div className="space-y-3 pt-2">
            <div className="flex items-center gap-3">
              {/* Quantity selector */}
              <div className="inline-flex items-center rounded-2xl border border-[#e5d4d9] dark:border-[#493841] bg-white dark:bg-surface-darkElevated p-1">
                <button
                  type="button"
                  disabled={outOfStock || quantity <= 1}
                  onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                  className="w-10 h-10 rounded-xl flex items-center justify-center text-ink dark:text-ink-dark hover:bg-brand-blush/60 disabled:opacity-40"
                  aria-label="تقليل الكمية"
                >
                  <FontAwesomeIcon icon={faMinus} className="text-xs" />
                </button>
                <span className="w-10 text-center font-heading font-bold tabular-nums text-base">
                  {quantity}
                </span>
                <button
                  type="button"
                  disabled={outOfStock || quantity >= availableStock}
                  onClick={() => setQuantity((q) => Math.min(availableStock, q + 1))}
                  className="w-10 h-10 rounded-xl flex items-center justify-center text-ink dark:text-ink-dark hover:bg-brand-blush/60 disabled:opacity-40"
                  aria-label="زيادة الكمية"
                >
                  <FontAwesomeIcon icon={faPlus} className="text-xs" />
                </button>
              </div>

              <button
                type="button"
                disabled={outOfStock}
                onClick={() => addToCart(product, quantity, selectedVariant)}
                className="btn-primary flex-1 py-3.5 text-base"
              >
                <FontAwesomeIcon icon={faBagShopping} />
                <span>{outOfStock ? 'غير متوفر حالياً' : 'أضف إلى السلة'}</span>
              </button>

              <motion.button
                type="button"
                whileTap={{ scale: 0.85 }}
                onClick={() => toggleWishlist(product)}
                className={`w-13 h-13 px-4 py-3.5 rounded-2xl border transition-all flex items-center justify-center ${
                  liked
                    ? 'border-brand-pink bg-brand-pink text-white'
                    : 'border-[#e5d4d9] dark:border-[#493841] bg-white dark:bg-surface-darkElevated text-ink dark:text-ink-dark hover:text-brand-pink hover:border-brand-pink'
                }`}
                aria-label={liked ? 'إزالة من المفضلة' : 'إضافة إلى المفضلة'}
              >
                <FontAwesomeIcon icon={liked ? faHeartSolid : faHeartRegular} className="text-lg" />
              </motion.button>
            </div>

            <button
              type="button"
              disabled={outOfStock}
              onClick={() => {
                if (outOfStock) return;
                navigate('/checkout', {
                  state: {
                    isDirectBuy: true,
                    directItems: [
                      {
                        productId: product.id,
                        variantKey: selectedVariant?.id || 'default',
                        variantId: selectedVariant?.id || null,
                        variantLabel: selectedVariant ? pickText(selectedVariant.label, selectedVariant.labelEn) : null,
                        name: pickText(product.name, product.nameEn),
                        image: product.images?.[0] || '',
                        unitPrice: effectivePrice,
                        originalPrice: Number(product.originalPrice),
                        costPrice: Number(product.costPrice || Math.round(Number(product.originalPrice) * 0.68)),
                        quantity,
                      },
                    ],
                  },
                });
              }}
              className="w-full btn-primary py-3.5 text-base"
            >
              <FontAwesomeIcon icon={faBolt} />
              <span>{lang === 'ar' ? 'شراء الآن' : 'Buy Now'}</span>
            </button>

            <WhatsAppButton
              href={buildProductInquiryUrl(product, selectedVariant, lang, '', storeSettings?.whatsappIntl)}
              label={lang === 'ar' ? 'استفسار عن المنتج' : 'Product Inquiry'}
              variant="outline"
              className="w-full py-3"
            />
          </div>
        </div>
      </div>

      {/* Reviews & Ratings (Open to all visitors without account per SRS) */}
      <section className="mt-16 pt-12 border-t border-[#efe3e6] dark:border-[#3d2e36]">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
          <div className="lg:col-span-5">
            <div className="boutique-card p-6">
              <h2 className="font-heading font-bold text-xl text-ink dark:text-ink-dark mb-1">
                أضيفي تقييمك للمنتج
              </h2>
              <p className="text-xs text-ink-muted dark:text-ink-darkMuted mb-5">
                متاح للجميع بدون الحاجة إلى إنشاء حساب.
              </p>
              <form onSubmit={handleReviewSubmit} className="space-y-4">
                <div>
                  <label className="boutique-label">الاسم</label>
                  <input
                    type="text"
                    required
                    value={reviewAuthor}
                    onChange={(e) => setReviewAuthor(e.target.value)}
                    placeholder="مثال: ندى علي"
                    className="boutique-input"
                  />
                </div>
                <div>
                  <label className="boutique-label">التقييم</label>
                  <div className="flex items-center gap-2">
                    {[1, 2, 3, 4, 5].map((star) => (
                      <button
                        key={star}
                        type="button"
                        onClick={() => setReviewRating(star)}
                        className={`text-xl transition-transform hover:scale-110 ${
                          star <= reviewRating ? 'text-amber-400' : 'text-gray-300 dark:text-gray-600'
                        }`}
                        aria-label={`${star} نجوم`}
                      >
                        <FontAwesomeIcon icon={faStar} />
                      </button>
                    ))}
                  </div>
                </div>
                <div>
                  <label className="boutique-label">رأيك في المنتج</label>
                  <textarea
                    required
                    rows={3}
                    value={reviewComment}
                    onChange={(e) => setReviewComment(e.target.value)}
                    placeholder="شاركينا تجربتك مع المنتج..."
                    className="boutique-input resize-none"
                  />
                </div>
                <button type="submit" className="btn-primary w-full">
                  إرسال التقييم
                </button>
              </form>
            </div>
          </div>

          <div className="lg:col-span-7 space-y-4">
            <h2 className="font-heading font-bold text-xl text-ink dark:text-ink-dark">
              تقييمات العملاء ({productReviews.length})
            </h2>
            {productReviews.length === 0 ? (
              <div className="boutique-card p-8 text-center text-sm text-ink-muted dark:text-ink-darkMuted">
                لا توجد تقييمات بعد. كوني أول من يشارك رأيه في هذا المنتج!
              </div>
            ) : (
              productReviews.map((rev) => (
                <div key={rev.id} className="boutique-card p-5 space-y-2">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2.5">
                      <span className="w-9 h-9 rounded-full bg-brand-blush dark:bg-brand-pink/20 text-brand-deep dark:text-brand-rose font-heading font-bold flex items-center justify-center text-sm">
                        {rev.author.charAt(0)}
                      </span>
                      <div>
                        <p className="font-semibold text-sm text-ink dark:text-ink-dark">{rev.author}</p>
                        <p className="text-[11px] text-ink-muted dark:text-ink-darkMuted">
                          {formatDateArabic(rev.createdAt)}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-0.5 text-amber-400 text-xs">
                      {Array.from({ length: rev.rating }).map((_, idx) => (
                        <FontAwesomeIcon key={idx} icon={faStar} />
                      ))}
                    </div>
                  </div>
                  <p className="text-sm text-ink-soft dark:text-ink-darkMuted leading-relaxed">
                    {rev.comment}
                  </p>
                </div>
              ))
            )}
          </div>
        </div>
      </section>

      {/* Related Products */}
      {related.length > 0 && (
        <section className="mt-16">
          <h2 className="font-heading font-extrabold text-2xl text-ink dark:text-ink-dark mb-6">
            منتجات قد تعجبك أيضاً
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-5">
            {related.map((p, idx) => (
              <ProductCard key={p.id} product={p} index={idx} />
            ))}
          </div>
        </section>
      )}

      {/* Fullscreen Lightbox */}
      <AnimatePresence>
        {lightboxOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[110] bg-black/92 backdrop-blur-md flex items-center justify-center p-4"
            onClick={() => setLightboxOpen(false)}
          >
            <button
              type="button"
              onClick={() => setLightboxOpen(false)}
              className="absolute top-5 left-5 w-11 h-11 rounded-full bg-white/15 hover:bg-white/25 text-white flex items-center justify-center"
              aria-label="إغلاق العرض"
            >
              <FontAwesomeIcon icon={faXmark} className="text-xl" />
            </button>
            <img
              src={displayImages[selectedImageIdx]}
              alt={product.name}
              onClick={(e) => e.stopPropagation()}
              className="max-h-[85vh] max-w-[92vw] object-contain rounded-2xl shadow-2xl"
            />
            {displayImages.length > 1 && (
              <>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    prevImg();
                  }}
                  className="absolute right-5 top-1/2 -translate-y-1/2 w-12 h-12 rounded-full bg-white/15 hover:bg-brand-pink text-white flex items-center justify-center"
                >
                  <FontAwesomeIcon icon={faChevronRight} />
                </button>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    nextImg();
                  }}
                  className="absolute left-5 top-1/2 -translate-y-1/2 w-12 h-12 rounded-full bg-white/15 hover:bg-brand-pink text-white flex items-center justify-center"
                >
                  <FontAwesomeIcon icon={faChevronLeft} />
                </button>
              </>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
