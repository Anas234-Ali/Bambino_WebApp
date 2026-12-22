import { Link } from 'react-router-dom';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { faBagShopping, faHeart, faTrash } from '@fortawesome/free-solid-svg-icons';
import { useStore } from '../../context/StoreContext';
import { useLanguage } from '../../context/LanguageContext';
import EmptyState from '../../components/common/EmptyState';
import SeoManager from '../../components/common/SeoManager';

/**
 * Wishlist page — WhatsApp wishlist sharing button completely removed per requirements.
 */
export default function WishlistPage() {
  const { products, wishlist, toggleWishlist, addToCart } = useStore();
  const { t, pickText } = useLanguage();
  const items = wishlist.map((id) => products.find((p) => p.id === id)).filter(Boolean);
  const currency = t('currency');
  const fmt = (n) => `${(Number(n) || 0).toLocaleString('en-US')} ${currency}`;

  return (
    <div className="boutique-container py-8 sm:py-12">
      <SeoManager noindex />

      <div className="mb-8">
        <nav className="text-xs text-ink-muted dark:text-ink-darkMuted mb-2 flex items-center gap-2">
          <Link to="/" className="hover:text-brand-deep">{t('nav.home')}</Link>
          <span>/</span>
          <span className="text-ink dark:text-ink-dark font-medium">{t('wishlist.title')}</span>
        </nav>
        <h1 className="font-heading font-extrabold text-2xl sm:text-3xl text-ink dark:text-ink-dark">
          {t('wishlist.title')}
        </h1>
        <p className="text-sm text-ink-muted dark:text-ink-darkMuted mt-1">
          {t('wishlist.subtitle')}
        </p>
      </div>

      {items.length === 0 ? (
        <EmptyState
          icon={faHeart}
          title={t('wishlist.emptyTitle')}
          description={t('wishlist.emptyDesc')}
          actionLabel={t('cart.startShopping')}
          actionTo="/products"
        />
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {items.map((product) => {
            const outOfStock = Number(product.stock) <= 0;
            const price = Number(product.originalPrice || 0);
            const name = pickText(product.name, product.nameEn);
            const hasMulti = (product.variants?.length || 0) > 1;

            return (
              <div key={product.id} className="boutique-card overflow-hidden flex flex-col">
                <Link
                  to={`/products/${product.id}`}
                  className="relative aspect-[16/11] bg-white dark:bg-surface-darkElevated block overflow-hidden p-2"
                >
                  <img
                    src={product.images?.[0]}
                    alt={name}
                    className="w-full h-full object-contain hover:scale-105 transition-transform duration-500"
                  />
                  {outOfStock && (
                    <span className="absolute top-3 start-3 rounded-full bg-brand-plum text-white text-xs font-semibold px-3 py-1">
                      {t('product.outOfStock')}
                    </span>
                  )}
                </Link>
                <div className="p-5 flex-1 flex flex-col border-t border-[#f8e8f0] dark:border-[#3b1e30]">
                  <Link to={`/products/${product.id}`}>
                    <h3 className="font-heading font-bold text-base text-ink dark:text-ink-dark hover:text-brand-deep transition-colors line-clamp-2">
                      {name}
                    </h3>
                  </Link>
                  <div className="mt-2.5 tabular-nums">
                    <span className="font-heading font-extrabold text-lg text-brand-deep dark:text-brand-rose">
                      {fmt(price)}
                    </span>
                  </div>
                  <div className="flex items-center gap-2 mt-4 pt-4 border-t border-[#f3dbe6] dark:border-[#452438]">
                    {hasMulti ? (
                      <Link to={`/products/${product.id}`} className="btn-primary flex-1 py-2.5 text-xs sm:text-sm">
                        {t('product.viewDetails')}
                      </Link>
                    ) : (
                      <button
                        type="button"
                        disabled={outOfStock}
                        onClick={() => addToCart(product, 1, product.variants?.[0] || null)}
                        className="btn-primary flex-1 py-2.5 text-xs sm:text-sm"
                      >
                        <FontAwesomeIcon icon={faBagShopping} />
                        <span>{outOfStock ? t('product.outOfStock') : t('wishlist.moveToCart')}</span>
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => toggleWishlist(product)}
                      className="w-11 h-11 rounded-full border border-rose-200 dark:border-rose-500/30 text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-500/15 flex items-center justify-center transition-colors"
                      aria-label={t('cart.remove')}
                    >
                      <FontAwesomeIcon icon={faTrash} />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
