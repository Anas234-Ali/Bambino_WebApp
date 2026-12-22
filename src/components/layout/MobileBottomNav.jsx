import { NavLink, useLocation } from 'react-router-dom';
import { motion } from 'framer-motion';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import {
  faHouse,
  faGrip,
  faHeart,
  faBagShopping,
} from '@fortawesome/free-solid-svg-icons';
import { useStore } from '../../context/StoreContext';
import { useLanguage } from '../../context/LanguageContext';

/**
 * Floating pill-shaped mobile bottom navigation bar inspired by the user's reference screenshot:
 * - Floating pill container with large rounded corners & subtle border/shadow
 * - Animated rounded pill active indicator (layoutId)
 * - Clean outline/solid icons with short clear labels
 * - Respects safe-area insets & adapts cleanly to Light & Dark modes
 */
export default function MobileBottomNav() {
  const { cartSummary, wishlist } = useStore();
  const { t } = useLanguage();
  const { pathname } = useLocation();

  const items = [
    { to: '/', label: t('nav.home'), icon: faHouse, match: (p) => p === '/' },
    {
      to: '/products',
      label: t('nav.products'),
      icon: faGrip,
      match: (p) => p.startsWith('/products') || p.startsWith('/categories'),
    },
    {
      to: '/wishlist',
      label: t('nav.wishlist'),
      icon: faHeart,
      badge: wishlist.length,
      match: (p) => p.startsWith('/wishlist'),
    },
    {
      to: '/cart',
      label: t('nav.cart'),
      icon: faBagShopping,
      badge: cartSummary.itemCount,
      match: (p) => p.startsWith('/cart') || p.startsWith('/checkout'),
    },
  ];

  return (
    <nav
      aria-label={t('nav.menu')}
      className="lg:hidden fixed bottom-0 inset-x-0 z-40 px-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] pointer-events-none no-print"
    >
      <div className="pointer-events-auto max-w-md mx-auto rounded-full bg-white/92 dark:bg-[#1E141C]/92 backdrop-blur-xl border border-[#f0d3e2] dark:border-white/10 shadow-[0_12px_36px_-8px_rgba(50,21,39,0.22)] dark:shadow-[0_16px_40px_-8px_rgba(0,0,0,0.65)] p-1">
        <div className="grid grid-cols-4 gap-1 relative">
          {items.map((item) => {
            const active = item.match(pathname);
            return (
              <NavLink
                key={item.to}
                to={item.to}
                className={`relative flex flex-col items-center justify-center gap-0.5 py-1.5 px-1 rounded-full text-[10.5px] font-semibold min-h-[48px] transition-colors duration-200 select-none ${
                  active
                    ? 'text-brand-deep dark:text-white font-bold'
                    : 'text-ink-muted dark:text-[#E2CFD9] hover:text-brand-deep dark:hover:text-white'
                }`}
              >
                {active && (
                  <motion.span
                    layoutId="bambinoMobileNavPill"
                    transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                    className="absolute inset-0 rounded-full bg-brand-blush border border-brand-rose/80 dark:bg-bambino-signature dark:border-[#FF69B4]/50 dark:shadow-[0_4px_14px_rgba(217,0,112,0.45)] -z-0"
                  />
                )}
                <span className="relative z-10 flex items-center justify-center">
                  <FontAwesomeIcon
                    icon={item.icon}
                    className={`text-[15px] sm:text-[17px] transition-transform duration-200 ${
                      active ? 'scale-105 text-brand-deep dark:text-white' : ''
                    }`}
                  />
                  {item.badge > 0 && (
                    <span className="absolute -top-1.5 -end-2.5 min-w-[16px] h-4 px-1 rounded-full bg-brand-pink text-white text-[10px] font-bold flex items-center justify-center tabular-nums shadow-sm">
                      {item.badge}
                    </span>
                  )}
                </span>
                <span className="relative z-10 truncate max-w-full leading-tight">
                  {item.label}
                </span>
              </NavLink>
            );
          })}
        </div>
      </div>
    </nav>
  );
}
