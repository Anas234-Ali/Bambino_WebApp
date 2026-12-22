import { useState, useEffect, useMemo, useRef } from 'react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import {
  faBagShopping,
  faHeart,
  faBars,
  faXmark,
  faChevronLeft,
  faChevronRight,
  faMagnifyingGlass,
  faGaugeHigh,
  faUser,
} from '@fortawesome/free-solid-svg-icons';
import BrandLogo from '../common/BrandLogo';
import LanguageSwitcher from '../common/LanguageSwitcher';
import { ThemeToggle, SoundToggle } from '../common/ThemeSoundControls';
import { useStore } from '../../context/StoreContext';
import { useLanguage } from '../../context/LanguageContext';

export default function Header() {
  const { cartSummary, wishlist, visibleCategories, visibleProducts, adminSession } = useStore();
  const { t, lang, isRTL, pickText } = useLanguage();
  const [menuOpen, setMenuOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [scrolled, setScrolled] = useState(false);
  const searchRef = useRef(null);
  const location = useLocation();
  const navigate = useNavigate();

  const currency = t('currency');

  const navLinks = [
    { to: '/', label: t('nav.home'), end: true },
    { to: '/products', label: t('nav.products') },
    { to: '/categories', label: t('nav.categories') },
    { to: '/orders', label: lang === 'ar' ? 'طلباتي' : 'My Orders' },
    { to: '/contact', label: t('nav.contact') },
  ];

  const suggestions = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return [];
    return visibleProducts
      .filter(
        (p) =>
          p.name.toLowerCase().includes(q) ||
          (p.nameEn && p.nameEn.toLowerCase().includes(q))
      )
      .slice(0, 5);
  }, [searchQuery, visibleProducts]);

  useEffect(() => {
    setMenuOpen(false);
    setSearchOpen(false);
  }, [location.pathname]);

  // Resolve homepage review anchors even when navigation starts from another route.
  useEffect(() => {
    if (location.pathname !== '/' || location.hash !== '#customer-reviews') return;
    const frame = window.requestAnimationFrame(() => {
      document.getElementById('customer-reviews')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
    return () => window.cancelAnimationFrame(frame);
  }, [location.pathname, location.hash]);

  const handleReviewsClick = () => {
    setMenuOpen(false);
    if (location.pathname !== '/') {
      navigate('/#customer-reviews');
      return;
    }
    document.getElementById('customer-reviews')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  useEffect(() => {
    if (!menuOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKeyDown = (e) => {
      if (e.key === 'Escape') setMenuOpen(false);
    };
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [menuOpen]);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 14);
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => {
    const onClickOutside = (e) => {
      if (searchRef.current && !searchRef.current.contains(e.target)) {
        setSearchOpen(false);
      }
    };
    document.addEventListener('mousedown', onClickOutside);
    return () => document.removeEventListener('mousedown', onClickOutside);
  }, []);

  const arrowIcon = isRTL ? faChevronLeft : faChevronRight;

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    const q = searchQuery.trim();
    setSearchOpen(false);
    navigate(q ? `/products?q=${encodeURIComponent(q)}` : '/products');
  };

  return (
    <>
      <header
        className={`sticky top-0 z-50 transition-all duration-300 no-print backdrop-blur-xl ${
          scrolled
            ? 'bg-white/92 dark:bg-surface-darkBg/92 shadow-soft border-b border-[#f3dbe6] dark:border-[#452438]'
            : 'bg-surface-warm/85 dark:bg-surface-darkBg/85 border-b border-[#f3dbe6]/50 dark:border-white/5'
        }`}
      >
        <div className="boutique-container py-2 sm:py-2.5 flex items-center justify-between gap-2 sm:gap-3">
          {/* Start: Hamburger + Official Logo */}
          <div className="flex items-center gap-2 sm:gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => setMenuOpen((o) => !o)}
              className="lg:hidden w-9 h-9 rounded-full border border-[#f0d3e2] dark:border-white/15 bg-white/95 dark:bg-[#2A1B27] text-ink dark:text-white flex items-center justify-center hover:border-brand-pink hover:text-brand-deep active:scale-95 transition-all"
              aria-label={menuOpen ? t('nav.closeMenu') : t('nav.openMenu')}
              aria-expanded={menuOpen}
            >
              <FontAwesomeIcon
                icon={menuOpen ? faXmark : faBars}
                className="text-sm transition-transform duration-200"
              />
            </button>
            <Link to="/" className="group flex items-center" aria-label="Bambino">
              <BrandLogo size="sm" />
            </Link>
          </div>

          {/* Center: Floating Pill Desktop Nav Links matching mobile bottom navbar */}
          <nav
            className="hidden lg:flex items-center gap-1 rounded-full bg-white/85 dark:bg-[#1E141C]/90 border border-[#f0d3e2] dark:border-white/10 shadow-soft p-1"
            aria-label={t('nav.menu')}
          >
            {navLinks.map((link) => (
              <NavLink
                key={link.to}
                to={link.to}
                end={link.end}
                className="relative px-4 py-1.5 rounded-full text-sm font-semibold transition-colors"
              >
                {({ isActive }) => (
                  <>
                    {isActive && (
                      <motion.span
                        layoutId="bambinoDesktopNavPill"
                        transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                        className="absolute inset-0 rounded-full bg-brand-blush border border-brand-rose/80 dark:bg-bambino-signature dark:border-[#FF69B4]/50 dark:shadow-[0_4px_14px_rgba(217,0,112,0.45)]"
                      />
                    )}
                    <span
                      className={`relative z-10 ${
                        isActive
                          ? 'text-brand-deep dark:text-white font-bold'
                          : 'text-ink-soft dark:text-[#E2CFD9] hover:text-brand-deep dark:hover:text-white'
                      }`}
                    >
                      {link.label}
                    </span>
                  </>
                )}
              </NavLink>
            ))}
            <button type="button" onClick={handleReviewsClick} className="px-4 py-1.5 rounded-full text-sm font-semibold text-ink-soft dark:text-[#E2CFD9] hover:text-brand-deep dark:hover:text-white transition-colors whitespace-nowrap">آراء عملائنا</button>
            {adminSession && (
              <Link
                to="/admin"
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-bold bg-brand-plum text-white hover:bg-brand-deep transition-colors"
              >
                <FontAwesomeIcon icon={faGaugeHigh} />
                <span>{lang === 'ar' ? 'لوحة الإدارة' : 'Admin Dashboard'}</span>
              </Link>
            )}
          </nav>

          {/* End: Smart Search + Controls + Wishlist + Cart */}
          <div className="flex items-center gap-1.5 sm:gap-2">
            {/* Smart Search Dropdown */}
            <div className="relative" ref={searchRef}>
              <button
                type="button"
                onClick={() => setSearchOpen((o) => !o)}
                aria-label={t('nav.search')}
                title={t('nav.search')}
                className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl border border-[#f3dbe6] dark:border-[#452438] bg-white dark:bg-surface-darkElevated text-ink dark:text-ink-dark hover:border-brand-pink hover:text-brand-deep flex items-center justify-center transition-all"
              >
                <FontAwesomeIcon icon={faMagnifyingGlass} className="text-[13px] sm:text-sm" />
              </button>

              <AnimatePresence>
                {searchOpen && (
                  <motion.div
                    initial={{ opacity: 0, y: 8, scale: 0.97 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, y: 6, scale: 0.97 }}
                    transition={{ duration: 0.16 }}
                    className={`fixed sm:absolute top-[64px] sm:top-full sm:mt-2 inset-x-3 sm:inset-x-auto ${
                      isRTL ? 'sm:left-0' : 'sm:right-0'
                    } sm:w-80 md:w-96 rounded-3xl bg-white dark:bg-surface-darkCard border border-[#f3dbe6] dark:border-[#452438] shadow-2xl p-3 z-50`}
                  >
                    <form onSubmit={handleSearchSubmit} className="relative">
                      <FontAwesomeIcon
                        icon={faMagnifyingGlass}
                        className="absolute start-3.5 top-1/2 -translate-y-1/2 text-ink-muted text-sm"
                      />
                      <input
                        autoFocus
                        type="search"
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        placeholder={t('product.searchPlaceholder')}
                        className="boutique-input ps-10 py-2.5 text-sm"
                      />
                    </form>

                    {searchQuery.trim() && (
                      <div className="mt-2.5 max-h-72 overflow-y-auto divide-y divide-[#f7e7ee] dark:divide-[#3d2133]">
                        {suggestions.length === 0 ? (
                          <p className="py-5 text-center text-xs text-ink-muted">
                            {t('product.noResultsTitle')}
                          </p>
                        ) : (
                          suggestions.map((p) => {
                            const out = Number(p.stock) <= 0;
                            return (
                              <Link
                                key={p.id}
                                to={`/products/${p.id}`}
                                onClick={() => setSearchOpen(false)}
                                className="flex items-center gap-3 p-2.5 rounded-2xl hover:bg-brand-blush/60 dark:hover:bg-surface-darkElevated transition-colors"
                              >
                                <img
                                  src={p.images?.[0]}
                                  alt={pickText(p.name, p.nameEn)}
                                  className="w-12 h-12 rounded-xl object-cover shrink-0 border border-[#f3dbe6]"
                                />
                                <div className="flex-1 min-w-0">
                                  <p className="text-xs font-bold text-ink dark:text-ink-dark truncate">
                                    {pickText(p.name, p.nameEn)}
                                  </p>
                                  <div className="flex items-center gap-2 mt-0.5 text-[11px] tabular-nums">
                                    <span className="font-bold text-brand-deep dark:text-brand-rose">
                                      {Number(p.originalPrice).toLocaleString('en-US')} {currency}
                                    </span>
                                    <span className={out ? 'text-rose-500' : 'text-emerald-600'}>
                                      {out ? t('product.outOfStock') : t('product.inStock')}
                                    </span>
                                  </div>
                                </div>
                              </Link>
                            );
                          })
                        )}
                      </div>
                    )}
                  </motion.div>
                )}
              </AnimatePresence>
            </div>

            <div className="hidden lg:flex items-center gap-2">
              <LanguageSwitcher />
              <ThemeToggle />
              <SoundToggle />
            </div>

            <Link
              to="/account"
              className="hidden sm:flex relative w-10 h-10 rounded-xl border border-[#f3dbe6] dark:border-[#452438] bg-white dark:bg-surface-darkElevated text-ink dark:text-ink-dark hover:border-brand-pink hover:text-brand-deep items-center justify-center transition-all"
              aria-label={lang === 'ar' ? 'حسابي' : 'Account'}
              title={lang === 'ar' ? 'حسابي' : 'Account'}
            >
              <FontAwesomeIcon icon={faUser} className="text-sm" />
            </Link>

            <Link
              to="/wishlist"
              className="hidden sm:flex relative w-10 h-10 rounded-xl border border-[#f3dbe6] dark:border-[#452438] bg-white dark:bg-surface-darkElevated text-ink dark:text-ink-dark hover:border-brand-pink hover:text-brand-deep items-center justify-center transition-all"
              aria-label={t('nav.wishlist')}
              title={t('nav.wishlist')}
            >
              <FontAwesomeIcon icon={faHeart} />
              {wishlist.length > 0 && (
                <span className="absolute -top-1.5 -end-1.5 min-w-[20px] h-5 px-1 rounded-full bg-brand-deep text-white text-[11px] font-bold flex items-center justify-center tabular-nums shadow-sm">
                  {wishlist.length}
                </span>
              )}
            </Link>

            <Link
              to="/cart"
              className="relative h-9 sm:h-10 px-2.5 sm:px-3 rounded-xl bg-bambino-signature text-white flex items-center gap-1.5 sm:gap-2 shadow-soft hover:brightness-105 transition-all active:scale-[0.97]"
              aria-label={t('nav.cart')}
            >
              <FontAwesomeIcon icon={faBagShopping} className="text-[13px] sm:text-sm" />
              <span className="hidden sm:inline text-xs font-semibold">{t('nav.cart')}</span>
              <span className="min-w-[17px] h-[17px] sm:min-w-[20px] sm:h-5 px-1 rounded-full bg-white text-brand-deep text-[10px] sm:text-[11px] font-extrabold flex items-center justify-center tabular-nums">
                {cartSummary.itemCount}
              </span>
            </Link>
          </div>
        </div>
      </header>

      {/* Mobile Hamburger Drawer */}
      <AnimatePresence>
        {menuOpen && (
          <div className="fixed inset-0 z-[80] lg:hidden">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setMenuOpen(false)}
              className="absolute inset-0 bg-ink/45 dark:bg-black/65 backdrop-blur-sm"
            />
            <motion.aside
              initial={{ x: isRTL ? '100%' : '-100%' }}
              animate={{ x: 0 }}
              exit={{ x: isRTL ? '100%' : '-100%' }}
              transition={{ type: 'spring', stiffness: 320, damping: 32 }}
              className={`absolute top-0 bottom-0 w-80 max-w-[86vw] bg-surface-warm dark:bg-surface-darkCard border-[#f3dbe6] dark:border-[#452438] flex flex-col shadow-2xl ${
                isRTL ? 'right-0 border-l' : 'left-0 border-r'
              }`}
              role="dialog"
              aria-modal="true"
              aria-label={t('nav.menu')}
            >
              <div className="flex items-center justify-between p-4 border-b border-[#f3dbe6] dark:border-[#452438]">
                <BrandLogo size="sm" />
                <button
                  type="button"
                  onClick={() => setMenuOpen(false)}
                  className="w-10 h-10 rounded-xl bg-brand-blush dark:bg-surface-darkElevated text-ink dark:text-ink-dark flex items-center justify-center"
                  aria-label={t('nav.closeMenu')}
                >
                  <FontAwesomeIcon icon={faXmark} />
                </button>
              </div>

              <div className="flex-1 overflow-y-auto p-5 space-y-6">
                <div className="space-y-2.5">
                  <LanguageSwitcher fullWidth />
                  <div className="flex items-center justify-between px-1 pt-1">
                    <span className="text-xs font-medium text-ink-muted dark:text-ink-darkMuted">
                      {isRTL ? 'المظهر والصوت' : 'Theme & Sound'}
                    </span>
                    <div className="flex items-center gap-2">
                      <SoundToggle />
                      <ThemeToggle />
                    </div>
                  </div>
                </div>

                <div className="space-y-1">
                  {navLinks.map((link) => (
                    <NavLink
                      key={link.to}
                      to={link.to}
                      end={link.end}
                      className={({ isActive }) =>
                        `flex items-center justify-between px-3.5 py-2.5 rounded-2xl text-sm font-medium transition-colors ${
                          isActive
                            ? 'bg-brand-blush text-brand-deep border border-brand-rose/70 dark:bg-bambino-signature dark:text-white dark:border-[#FF69B4]/40 font-bold'
                            : 'text-ink dark:text-[#F0E2EA] hover:bg-brand-blush/50 dark:hover:bg-surface-darkElevated'
                        }`
                      }
                    >
                      <span>{link.label}</span>
                      <FontAwesomeIcon icon={arrowIcon} className="text-xs opacity-50" />
                    </NavLink>
                  ))}
                  <button type="button" onClick={handleReviewsClick} className="w-full flex items-center justify-between px-3.5 py-2.5 rounded-2xl text-sm font-semibold text-ink dark:text-[#F0E2EA] hover:bg-brand-blush/50 dark:hover:bg-surface-darkElevated">
                    <span>آراء عملائنا</span><FontAwesomeIcon icon={arrowIcon} className="text-xs opacity-50" />
                  </button>
                  {adminSession && (
                    <Link
                      to="/admin"
                      onClick={() => setMenuOpen(false)}
                      aria-label={lang === 'ar' ? 'لوحة تحكم الإدارة' : 'Admin Dashboard'}
                      className="flex items-center justify-between px-3.5 py-2.5 rounded-2xl text-sm font-bold bg-brand-plum text-white"
                    >
                      <span>{lang === 'ar' ? 'لوحة الإدارة' : 'Admin Dashboard'}</span>
                      <FontAwesomeIcon icon={faGaugeHigh} />
                    </Link>
                  )}
                </div>

                <div className="space-y-1">
                  <p className="text-xs font-semibold text-ink-muted dark:text-ink-darkMuted px-2 mb-2">
                    {t('nav.categories')}
                  </p>
                  {visibleCategories.map((cat) => (
                    <Link
                      key={cat.id}
                      to={`/categories/${cat.id}`}
                      className="flex items-center justify-between px-3.5 py-2 rounded-xl text-sm text-ink-soft dark:text-ink-darkMuted hover:text-brand-deep hover:bg-brand-blush/40 transition-colors"
                    >
                      <span>{pickText(cat.name, cat.nameEn)}</span>
                      <FontAwesomeIcon icon={arrowIcon} className="text-[10px] opacity-50" />
                    </Link>
                  ))}
                </div>
              </div>
            </motion.aside>
          </div>
        )}
      </AnimatePresence>
    </>
  );
}
