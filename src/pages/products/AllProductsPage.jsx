import { useMemo, useState } from 'react';
import { useSearchParams, Link } from 'react-router-dom';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { faMagnifyingGlass, faXmark, faBoxOpen } from '@fortawesome/free-solid-svg-icons';
import ProductCard from '../../components/products/ProductCard';
import EmptyState from '../../components/common/EmptyState';
import SeoManager from '../../components/common/SeoManager';
import { useStore } from '../../context/StoreContext';
import { useLanguage } from '../../context/LanguageContext';

export default function AllProductsPage() {
  const { visibleProducts, visibleCategories } = useStore();
  const { t, lang, pickText } = useLanguage();
  const [searchParams, setSearchParams] = useSearchParams();

  const [query, setQuery] = useState(searchParams.get('q') || '');
  const [categoryId, setCategoryId] = useState(searchParams.get('cat') || 'all');
  const [availability, setAvailability] = useState('all'); // 'all' | 'in_stock' | 'sale'
  const [sortBy, setSortBy] = useState('newest'); // 'newest' | 'price_asc' | 'price_desc'

  const filterParam = searchParams.get('filter');

  const filtered = useMemo(() => {
    let list = [...visibleProducts];
    if (filterParam === 'offers' || availability === 'sale') {
      list = list.filter((p) => p.specialOffer || Number(p.discountedPrice) > 0);
    } else if (filterParam === 'new') {
      list = list.filter((p) => p.newArrival);
    }

    if (categoryId !== 'all') {
      list = list.filter((p) => p.categoryId === categoryId);
    }
    if (availability === 'in_stock') {
      list = list.filter((p) => Number(p.stock) > 0);
    }

    const q = query.trim().toLowerCase();
    if (q) {
      list = list.filter(
        (p) =>
          p.name.toLowerCase().includes(q) ||
          (p.nameEn && p.nameEn.toLowerCase().includes(q))
      );
    }

    const priceOf = (p) =>
      Number(p.discountedPrice) > 0 && Number(p.discountedPrice) < Number(p.originalPrice)
        ? Number(p.discountedPrice)
        : Number(p.originalPrice);

    if (sortBy === 'price_asc') list.sort((a, b) => priceOf(a) - priceOf(b));
    else if (sortBy === 'price_desc') list.sort((a, b) => priceOf(b) - priceOf(a));
    else list.sort((a, b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0));

    return list;
  }, [visibleProducts, filterParam, categoryId, availability, query, sortBy]);

  const title =
    filterParam === 'offers'
      ? t('product.offersTitle')
      : filterParam === 'new'
      ? t('product.newTitle')
      : t('product.allTitle');

  const resetAll = () => {
    setQuery('');
    setCategoryId('all');
    setAvailability('all');
    setSortBy('newest');
    setSearchParams({});
  };

  return (
    <div className="boutique-container py-8 sm:py-12">
      <SeoManager title={title} description={title} />

      <div className="mb-6">
        <nav className="text-xs text-ink-muted dark:text-ink-darkMuted mb-2 flex items-center gap-2">
          <Link to="/" className="hover:text-brand-pink">{t('nav.home')}</Link>
          <span>/</span>
          <span className="text-ink dark:text-ink-dark font-medium">{title}</span>
        </nav>
        <div className="flex flex-wrap items-end justify-between gap-2">
          <h1 className="font-heading font-extrabold text-2xl sm:text-3xl text-ink dark:text-ink-dark">
            {title}
          </h1>
          <span className="text-xs sm:text-sm text-ink-muted dark:text-ink-darkMuted tabular-nums">
            {filtered.length} {t('product.countLabel')}
          </span>
        </div>
      </div>

      {/* Search, Filter & Sort Controls */}
      <div className="boutique-card p-3.5 sm:p-4 mb-7 grid grid-cols-1 md:grid-cols-12 gap-3">
        <div className="relative md:col-span-5">
          <FontAwesomeIcon
            icon={faMagnifyingGlass}
            className="absolute start-4 top-1/2 -translate-y-1/2 text-ink-muted text-sm pointer-events-none"
          />
          <input
            type="search"
            autoFocus={searchParams.get('focus') === 'search'}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={t('product.searchPlaceholder')}
            aria-label={t('product.searchPlaceholder')}
            className="boutique-input ps-10 pe-9 py-2.5"
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery('')}
              aria-label={lang === 'ar' ? 'مسح البحث' : 'Clear search'}
              className="absolute end-3 top-1/2 -translate-y-1/2 text-ink-muted hover:text-brand-pink"
            >
              <FontAwesomeIcon icon={faXmark} />
            </button>
          )}
        </div>

        <div className="md:col-span-3">
          <select
            value={categoryId}
            onChange={(e) => setCategoryId(e.target.value)}
            className="boutique-input py-2.5"
            aria-label={t('nav.categories')}
          >
            <option value="all">{t('product.allCategories')}</option>
            {visibleCategories.map((c) => (
              <option key={c.id} value={c.id}>{pickText(c.name, c.nameEn)}</option>
            ))}
          </select>
        </div>

        <div className="md:col-span-2">
          <select
            value={availability}
            onChange={(e) => setAvailability(e.target.value)}
            className="boutique-input py-2.5"
            aria-label="Availability filter"
          >
            <option value="all">{t('product.filterAll')}</option>
            <option value="in_stock">{t('product.filterAvailable')}</option>
            <option value="sale">{t('product.filterSale')}</option>
          </select>
        </div>

        <div className="md:col-span-2">
          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value)}
            className="boutique-input py-2.5"
            aria-label={t('product.sortLabel')}
          >
            <option value="newest">{t('product.sortNewest')}</option>
            <option value="price_asc">{t('product.sortPriceAsc')}</option>
            <option value="price_desc">{t('product.sortPriceDesc')}</option>
          </select>
        </div>
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          icon={faBoxOpen}
          title={t('product.noResultsTitle')}
          description={t('product.noResultsDesc')}
          actionLabel={t('product.resetFilters')}
          onAction={resetAll}
        />
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-5">
          {filtered.map((product, idx) => (
            <ProductCard key={product.id} product={product} index={idx} />
          ))}
        </div>
      )}
    </div>
  );
}
