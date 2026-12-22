import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import {
  faArrowLeft,
  faArrowRight,
  faBagShopping,
  faCheckSquare,
  faMinus,
  faPlus,
  faSquare,
  faTrash,
} from '@fortawesome/free-solid-svg-icons';
import { useStore } from '../../context/StoreContext';
import { useLanguage } from '../../context/LanguageContext';
import EmptyState from '../../components/common/EmptyState';
import SeoManager from '../../components/common/SeoManager';

/**
 * Shopping Cart with:
 * - Individual item selection checkboxes
 * - Select All / Deselect All
 * - Purchase selected items together OR one product separately
 * - Leaves unpurchased items safely in the cart after checkout
 */
export default function CartPage() {
  const { cart, updateCartQuantity, removeFromCart } = useStore();
  const { t, isRTL, lang } = useLanguage();
  const navigate = useNavigate();
  const isAr = lang === 'ar';
  const currency = t('currency');
  const fmt = (n) => `${(Number(n) || 0).toLocaleString('en-US')} ${currency}`;

  const itemKey = (i) => `${i.productId}::${i.variantKey || i.variantId || 'default'}`;

  const [selectedKeys, setSelectedKeys] = useState(() => new Set(cart.map(itemKey)));

  // Keep selected keys in sync if cart items are removed
  useEffect(() => {
    setSelectedKeys((prev) => {
      const valid = new Set(cart.map(itemKey));
      const next = new Set();
      prev.forEach((k) => {
        if (valid.has(k)) next.add(k);
      });
      if (next.size === 0 && cart.length > 0 && prev.size === 0) {
        return valid;
      }
      return next;
    });
  }, [cart]);

  const toggleItem = (key) => {
    setSelectedKeys((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  };

  const allSelected = cart.length > 0 && selectedKeys.size === cart.length;

  const toggleAll = () => {
    if (allSelected) setSelectedKeys(new Set());
    else setSelectedKeys(new Set(cart.map(itemKey)));
  };

  const selectedItems = useMemo(
    () => cart.filter((i) => selectedKeys.has(itemKey(i))),
    [cart, selectedKeys]
  );

  const selectedCount = useMemo(
    () => selectedItems.reduce((sum, i) => sum + Number(i.quantity || 1), 0),
    [selectedItems]
  );

  const selectedTotal = useMemo(
    () => selectedItems.reduce((sum, i) => sum + Number(i.unitPrice || 0) * Number(i.quantity || 1), 0),
    [selectedItems]
  );

  const goCheckout = (items) => {
    if (!items.length) return;
    navigate('/checkout', { state: { selectedItems: items, fromCart: true } });
  };

  return (
    <div className="boutique-container py-8 sm:py-12 pb-36 lg:pb-12">
      <SeoManager noindex />

      <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div>
          <nav className="text-xs text-ink-muted dark:text-ink-darkMuted mb-2 flex items-center gap-2">
            <Link to="/" className="hover:text-brand-deep">{t('nav.home')}</Link>
            <span>/</span>
            <span className="text-ink dark:text-ink-dark font-medium">{t('cart.title')}</span>
          </nav>
          <h1 className="font-heading font-extrabold text-2xl sm:text-3xl text-ink dark:text-ink-dark">
            {t('cart.title')}
          </h1>
        </div>

        {cart.length > 0 && (
          <button
            type="button"
            onClick={toggleAll}
            className="inline-flex items-center gap-2 text-xs sm:text-sm font-semibold text-brand-deep dark:text-brand-rose bg-brand-blush dark:bg-surface-darkElevated px-4 py-2 rounded-full transition-colors"
          >
            <FontAwesomeIcon icon={allSelected ? faCheckSquare : faSquare} />
            <span>
              {allSelected
                ? isAr
                  ? 'إلغاء تحديد الكل'
                  : 'Deselect All'
                : isAr
                ? 'تحديد الكل'
                : 'Select All'}
            </span>
          </button>
        )}
      </div>

      {cart.length === 0 ? (
        <EmptyState
          icon={faBagShopping}
          title={t('cart.emptyTitle')}
          description={t('cart.emptyDesc')}
          actionLabel={t('cart.startShopping')}
          actionTo="/products"
        />
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8">
          {/* Items */}
          <div className="lg:col-span-8 space-y-3.5">
            {cart.map((item) => {
              const key = itemKey(item);
              const checked = selectedKeys.has(key);
              return (
                <div
                  key={key}
                  className={`boutique-card p-3.5 sm:p-5 flex gap-3 sm:gap-4 items-center transition-all ${
                    checked ? 'border-brand-pink/60 ring-2 ring-brand-pink/10' : 'opacity-80'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => toggleItem(key)}
                    aria-label={isAr ? 'تحديد المنتج للشراء' : 'Select item for checkout'}
                    className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 transition-colors ${
                      checked ? 'text-brand-deep dark:text-brand-pink' : 'text-ink-muted/50'
                    }`}
                  >
                    <FontAwesomeIcon icon={checked ? faCheckSquare : faSquare} className="text-xl" />
                  </button>

                  <Link
                    to={`/products/${item.productId}`}
                    className="w-20 h-20 sm:w-24 sm:h-24 rounded-2xl overflow-hidden bg-white dark:bg-surface-darkElevated shrink-0 border border-[#f3dbe6] p-1"
                  >
                    <img src={item.image} alt={item.name} className="w-full h-full object-contain" />
                  </Link>

                  <div className="flex-1 min-w-0 space-y-1">
                    <Link
                      to={`/products/${item.productId}`}
                      className="font-heading font-bold text-sm sm:text-base text-ink dark:text-ink-dark hover:text-brand-deep line-clamp-2"
                    >
                      {item.name}
                    </Link>
                    {item.variantLabel && (
                      <p className="text-xs text-ink-muted dark:text-ink-darkMuted truncate">
                        {item.variantLabel}
                      </p>
                    )}
                    <p className="font-heading font-bold text-sm sm:text-base text-brand-deep dark:text-brand-rose tabular-nums">
                      {fmt(item.unitPrice)}
                    </p>

                    <div className="flex flex-wrap items-center justify-between pt-2 gap-2">
                      <div className="inline-flex items-center rounded-full border border-[#ebc6d7] dark:border-[#532d44] bg-surface-warm dark:bg-surface-darkElevated">
                        <button
                          type="button"
                          disabled={item.quantity <= 1}
                          onClick={() => updateCartQuantity(item.productId, item.variantKey, item.quantity - 1)}
                          className="w-10 h-10 rounded-full flex items-center justify-center hover:bg-brand-blush disabled:opacity-35"
                          aria-label={isAr ? 'تقليل الكمية' : 'Decrease quantity'}
                        >
                          <FontAwesomeIcon icon={faMinus} className="text-xs" />
                        </button>
                        <span className="w-8 text-center font-bold text-sm tabular-nums">{item.quantity}</span>
                        <button
                          type="button"
                          onClick={() => updateCartQuantity(item.productId, item.variantKey, item.quantity + 1)}
                          className="w-10 h-10 rounded-full flex items-center justify-center hover:bg-brand-blush"
                          aria-label={isAr ? 'زيادة الكمية' : 'Increase quantity'}
                        >
                          <FontAwesomeIcon icon={faPlus} className="text-xs" />
                        </button>
                      </div>

                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => goCheckout([item])}
                          className="text-xs font-semibold text-brand-deep dark:text-brand-rose bg-brand-blush dark:bg-brand-pink/15 hover:bg-brand-deep hover:text-white px-3 py-2 rounded-full transition-colors"
                        >
                          {isAr ? 'شراء هذا فقط' : 'Buy only this'}
                        </button>
                        <button
                          type="button"
                          onClick={() => removeFromCart(item.productId, item.variantKey)}
                          className="w-10 h-10 text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-500/15 rounded-full flex items-center justify-center"
                          aria-label={t('cart.remove')}
                        >
                          <FontAwesomeIcon icon={faTrash} className="text-sm" />
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Summary */}
          <div className="lg:col-span-4">
            <div className="boutique-card p-5 sm:p-6 sticky top-24 space-y-5">
              <h2 className="font-heading font-bold text-lg text-ink dark:text-ink-dark">
                {isAr ? 'ملخص المنتجات المحددة' : 'Selected Items Summary'}
              </h2>

              <div className="space-y-2.5 text-sm tabular-nums">
                <div className="flex justify-between text-ink-soft dark:text-ink-darkMuted">
                  <span>{isAr ? 'القطع المحددة' : 'Selected items'}</span>
                  <span className="font-bold text-ink dark:text-ink-dark">{selectedCount}</span>
                </div>
                <div className="flex justify-between text-ink-soft dark:text-ink-darkMuted">
                  <span>{t('cart.subtotal')}</span>
                  <span>{fmt(selectedTotal)}</span>
                </div>
                <div className="flex justify-between text-xs text-ink-muted">
                  <span>{t('cart.shipping')}</span>
                  <span>{t('cart.shippingNote')}</span>
                </div>
                <div className="pt-3 border-t border-[#f3dbe6] dark:border-[#452438] flex justify-between items-baseline">
                  <span className="font-heading font-bold text-base text-ink dark:text-ink-dark">
                    {t('cart.total')}
                  </span>
                  <span className="font-heading font-extrabold text-2xl text-brand-deep dark:text-brand-rose">
                    {fmt(selectedTotal)}
                  </span>
                </div>
              </div>

              <div className="space-y-2.5">
                <button
                  type="button"
                  disabled={selectedItems.length === 0}
                  onClick={() => goCheckout(selectedItems)}
                  className="btn-primary w-full py-3.5"
                >
                  <span>
                    {selectedItems.length === 0
                      ? isAr
                        ? 'حدّدي منتجاً واحداً على الأقل'
                        : 'Select at least one item'
                      : isAr
                      ? `إتمام شراء المحدد (${selectedCount})`
                      : `Checkout Selected (${selectedCount})`}
                  </span>
                  <FontAwesomeIcon icon={isRTL ? faArrowLeft : faArrowRight} />
                </button>
                <Link to="/products" className="btn-outline w-full">
                  {t('cart.continueShopping')}
                </Link>
              </div>
            </div>
          </div>

          {/* Mobile sticky bar positioned ABOVE the floating pill navbar */}
          <div className="lg:hidden fixed bottom-[86px] inset-x-3 z-30 rounded-2xl bg-white/95 dark:bg-[#26121F]/95 backdrop-blur-xl border border-[#f0d3e2] dark:border-white/12 px-4 py-3 flex items-center justify-between gap-3 shadow-xl no-print">
            <div className="tabular-nums">
              <p className="text-[11px] text-ink-muted">{isAr ? 'إجمالي المحدد' : 'Selected total'}</p>
              <p className="font-heading font-extrabold text-lg text-brand-deep dark:text-brand-rose">
                {fmt(selectedTotal)}
              </p>
            </div>
            <button
              type="button"
              disabled={selectedItems.length === 0}
              onClick={() => goCheckout(selectedItems)}
              className="btn-primary py-2.5 px-5 text-sm"
            >
              <span>{t('cart.checkoutBtn')}</span>
              <FontAwesomeIcon icon={isRTL ? faArrowLeft : faArrowRight} />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
