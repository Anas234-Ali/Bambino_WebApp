import { getEffectivePrice } from '../../utils/formatters';
import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import {
  faHeart as faHeartSolid,
  faBagShopping,
  faCheck,
  faPen,
} from '@fortawesome/free-solid-svg-icons';
import { faHeart as faHeartRegular } from '@fortawesome/free-regular-svg-icons';
import { useStore } from '../../context/StoreContext';
import { useLanguage } from '../../context/LanguageContext';
import ProductEditorModal from '../admin/ProductEditorModal';

export default function ProductCard({ product, index = 0 }) {
  const { isInWishlist, toggleWishlist, addToCart, adminSession } = useStore();
  const { t, lang, pickText } = useLanguage();
  const navigate = useNavigate();
  const [justAdded, setJustAdded] = useState(false);
  const [editOpen, setEditOpen] = useState(false);
  const colorVariants = (product.variants || []).filter((variant) =>
    /color|لون/i.test(`${variant.type || ''} ${variant.typeEn || ''}`)
  );
  const [selectedColorId, setSelectedColorId] = useState(() => (colorVariants.find((variant) => variant.isDefaultColor) || colorVariants[0])?.id || '');
  useEffect(() => {
    const defaultColor = colorVariants.find((variant) => variant.isDefaultColor) || colorVariants[0];
    setSelectedColorId(defaultColor?.id || '');
  }, [product.id, product.variants]);
  const selectedColor = colorVariants.find((variant) => variant.id === selectedColorId) || colorVariants.find((variant) => variant.isDefaultColor) || colorVariants[0];
  const cardImage = selectedColor?.image || product.images?.[0];

  const liked = isInWishlist(product.id);
  const stockNum = Number(product.stock || 0);
  const outOfStock = stockNum <= 0;
  const lowStock = stockNum > 0 && stockNum <= 3;
  const displayPrice = getEffectivePrice(product);
  const productName = pickText(product.name, product.nameEn);
  const hasMultipleVariants = (product.variants?.length || 0) > 1;
  const currency = t('currency');

  const handleAddToCart = (e) => {
    e.preventDefault();
    e.stopPropagation();
    if (outOfStock) return;
    if (hasMultipleVariants) {
      navigate(`/products/${product.id}`);
      return;
    }
    const ok = addToCart(product, 1, product.variants?.[0] || null);
    if (ok) {
      setJustAdded(true);
      setTimeout(() => setJustAdded(false), 1600);
    }
  };

  return (
    <>
      <motion.article
        initial={{ opacity: 0, y: 14 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true, amount: 0.12 }}
        transition={{ duration: 0.3, delay: Math.min(index * 0.04, 0.2) }}
        className="group boutique-card overflow-hidden flex flex-col hover:shadow-boutiqueHover hover:border-brand-rose dark:hover:border-brand-pink/50 hover:-translate-y-0.5 transition-all duration-300"
      >
        <Link
          to={`/products/${product.id}`}
          className="relative aspect-[5/4] sm:aspect-square overflow-hidden bg-white dark:bg-surface-darkElevated block p-2"
        >
          <motion.img
            key={cardImage}
            initial={{ opacity: 0.72 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.22 }}
            src={cardImage}
            alt={productName}
            loading="lazy"
            onError={(e) => {
              e.currentTarget.src = '/images/products/bambino-25.jpeg';
            }}
            className={`w-full h-full object-contain transition-transform duration-500 ease-out group-hover:scale-105 ${
              outOfStock ? 'opacity-65 grayscale-[25%]' : ''
            }`}
          />

          {/* Status Badges */}
          <div className="absolute top-2.5 start-2.5 flex flex-col gap-1 z-10">
            {outOfStock && (
              <span className="inline-flex items-center rounded-full bg-brand-plum text-white text-[11px] font-semibold px-2.5 py-0.5 shadow-sm">
                {t('product.outOfStock')}
              </span>
            )}
            {lowStock && (
              <span className="inline-flex items-center rounded-full bg-amber-500 text-white text-[11px] font-semibold px-2.5 py-0.5 shadow-sm tabular-nums">
                {lang === 'ar' ? `متبقي ${stockNum}` : `Only ${stockNum} left`}
              </span>
            )}
            {!outOfStock && !lowStock && product.newArrival && (
              <span className="inline-flex items-center rounded-full bg-brand-blush text-brand-deep text-[11px] font-bold px-2.5 py-0.5 shadow-sm">
                {t('product.newBadge')}
              </span>
            )}
          </div>

          {/* Wishlist */}
          <button
            type="button"
            onClick={(e) => {
              e.preventDefault();
              e.stopPropagation();
              toggleWishlist(product);
            }}
            aria-label={liked ? (lang === 'ar' ? 'إزالة من المفضلة' : 'Remove from wishlist') : (lang === 'ar' ? 'إضافة للمفضلة' : 'Add to wishlist')}
            className={`absolute top-2 end-2 z-10 w-8 h-8 sm:w-9 sm:h-9 rounded-full flex items-center justify-center backdrop-blur-md transition-all shadow-sm active:scale-90 ${
              liked
                ? 'bg-brand-pink text-white'
                : 'bg-white/95 dark:bg-surface-darkCard/95 text-ink dark:text-ink-dark hover:text-brand-pink border border-[#f3dbe6] dark:border-[#452438]'
            }`}
          >
            <FontAwesomeIcon icon={liked ? faHeartSolid : faHeartRegular} className="text-xs sm:text-sm" />
          </button>

          {/* Storefront Admin-Only Quick Edit */}
          {adminSession && (
            <button
              type="button"
              onClick={(e) => {
                e.preventDefault();
                e.stopPropagation();
                setEditOpen(true);
              }}
              title={t('product.quickEdit')}
              aria-label={t('product.quickEdit')}
              className="absolute bottom-2.5 end-2.5 z-10 inline-flex items-center gap-1 rounded-xl bg-brand-plum/90 hover:bg-brand-deep text-white text-[11px] font-bold px-2.5 py-1.5 shadow-md transition-colors"
            >
              <FontAwesomeIcon icon={faPen} className="text-[10px]" />
              <span>{lang === 'ar' ? 'تعديل' : 'Edit'}</span>
            </button>
          )}
        </Link>

        <div className="p-2.5 sm:p-3.5 flex-1 flex flex-col border-t border-[#f8e8f0] dark:border-[#3b1e30]">
          <Link to={`/products/${product.id}`} className="flex-1">
            <h3 className="font-heading font-bold text-[13px] sm:text-[15px] text-ink dark:text-ink-dark line-clamp-2 leading-snug group-hover:text-brand-deep dark:group-hover:text-brand-rose transition-colors">
              {productName}
            </h3>
          </Link>

          {colorVariants.length > 1 && (
            <div className="flex flex-wrap items-center gap-2 mt-2" aria-label={lang === 'ar' ? 'اختيار اللون' : 'Choose a color'}>
              {colorVariants.map((variant) => {
                const active = (selectedColor?.id || colorVariants[0].id) === variant.id;
                const label = pickText(variant.label, variant.labelEn);
                return (
                  <button
                    key={variant.id}
                    type="button"
                    aria-label={lang === 'ar' ? `اختيار لون ${label}` : `Select ${label}`}
                    aria-pressed={active}
                    title={label}
                    onClick={() => setSelectedColorId(variant.id)}
                    className={`w-10 h-10 shrink-0 rounded-full p-[4px] border-2 transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-pink focus-visible:ring-offset-2 ${active ? 'border-brand-pink scale-105' : 'border-transparent hover:border-brand-rose'}`}
                  >
                    <span className="block w-full h-full rounded-full border border-black/15" style={{ backgroundColor: variant.colorHex || '#D9D9D9' }} />
                  </button>
                );
              })}
              <span className="sr-only">{pickText(selectedColor?.label, selectedColor?.labelEn)}</span>
            </div>
          )}

          <div className="mt-2 tabular-nums">
            <span className="font-heading font-extrabold text-base sm:text-lg text-brand-deep dark:text-brand-rose">
              {displayPrice.toLocaleString('en-US')} {currency}
            </span>
          </div>

          <div className="mt-2.5">
            <button
              type="button"
              disabled={outOfStock}
              onClick={handleAddToCart}
              className={`w-full min-h-[40px] inline-flex items-center justify-center gap-1.5 rounded-full py-1.5 px-3 text-xs sm:text-sm font-semibold transition-all duration-200 ${
                outOfStock
                  ? 'bg-[#f4e9ef] dark:bg-surface-darkElevated text-ink-muted cursor-not-allowed'
                  : justAdded
                  ? 'bg-emerald-600 text-white'
                  : 'bg-brand-blush hover:bg-brand-deep text-brand-deep hover:text-white dark:bg-surface-darkElevated dark:text-brand-rose dark:hover:bg-brand-deep dark:hover:text-white active:scale-[0.97]'
              }`}
            >
              <FontAwesomeIcon icon={justAdded ? faCheck : faBagShopping} className="text-xs sm:text-sm" />
              <span className="truncate">
                {outOfStock
                  ? t('product.outOfStock')
                  : justAdded
                  ? t('product.addedCheck')
                  : hasMultipleVariants
                  ? t('product.viewDetails')
                  : t('product.addToCart')}
              </span>
            </button>
          </div>
        </div>
      </motion.article>

      {adminSession && (
        <ProductEditorModal
          open={editOpen}
          product={product}
          onClose={() => setEditOpen(false)}
        />
      )}
    </>
  );
}
