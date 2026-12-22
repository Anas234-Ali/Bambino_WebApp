import { Link } from 'react-router-dom';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { faFacebook, faWhatsapp } from '@fortawesome/free-brands-svg-icons';
import { faArrowUpRightFromSquare, faUserShield } from '@fortawesome/free-solid-svg-icons';
import BrandLogo from '../common/BrandLogo';
import { BRAND } from '../../utils/constants';
import { buildWhatsAppUrl } from '../../utils/whatsapp';
import { useLanguage } from '../../context/LanguageContext';
import { useStore } from '../../context/StoreContext';

/**
 * Refined Theme-Adaptive Footer:
 * - Generous desktop presence with Brand, Quick Links, Categories, Community, and clear Admin Login link
 * - Light surface in Light Mode, dark plum-to-pink gradient in Dark Mode
 */
export default function Footer() {
  const { t, lang, pickText } = useLanguage();
  const { storeSettings, visibleCategories } = useStore();
  const isAr = lang === 'ar';

  return (
    <footer className="mt-16 bg-gradient-to-b from-brand-blush/85 to-white dark:bg-bambino-dark text-ink dark:text-white/90 border-t border-[#f3dbe6] dark:border-white/10 pb-24 lg:pb-0 no-print">
      <div className="boutique-container py-12 sm:py-16 lg:py-20">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-10 lg:gap-8">
          {/* Brand Column */}
          <div className="lg:col-span-4 space-y-4">
            <BrandLogo size="lg" />
            <p className="font-heading font-bold text-base text-ink dark:text-white">
              Bambino Baby Stroller
            </p>
            <p className="text-sm text-ink-soft dark:text-white/75 leading-relaxed max-w-sm">
              {t('footer.about')}
            </p>
            <div className="flex flex-wrap items-center gap-2.5">
              <a
                href={buildWhatsAppUrl(
                  isAr ? 'مرحبًا، أرغب في الاستفسار.' : 'Hello, I would like to inquire.',
                  storeSettings?.whatsappIntl
                )}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 rounded-full bg-whatsapp hover:bg-whatsapp-dark text-white px-5 py-2.5 text-sm font-semibold transition-all shadow-soft"
              >
                <FontAwesomeIcon icon={faWhatsapp} className="text-[16px] sm:text-lg" />
                <span>{t('footer.waSupport')}</span>
              </a>
            </div>
          </div>

          {/* Quick Links */}
          <div className="lg:col-span-2">
            <h4 className="font-heading font-bold text-ink dark:text-white text-base mb-4">
              {t('footer.quickLinks')}
            </h4>
            <ul className="space-y-2.5 text-sm">
              {[
                { to: '/', label: t('nav.home') },
                { to: '/products', label: t('nav.products') },
                { to: '/categories', label: t('nav.categories') },
                { to: '/orders', label: isAr ? 'طلباتي' : 'My Orders' },
                { to: '/about', label: t('nav.about') },
                { to: '/contact', label: t('nav.contact') },
                { to: '/faq', label: t('nav.faq') },
                { to: '/#customer-reviews', label: 'آراء عملائنا' },
              ].map((link) => (
                <li key={link.to}>
                  <Link
                    to={link.to}
                    className="text-ink-soft dark:text-white/75 hover:text-brand-deep dark:hover:text-brand-rose transition-colors inline-block"
                  >
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          {/* Categories */}
          <div className="lg:col-span-3">
            <h4 className="font-heading font-bold text-ink dark:text-white text-base mb-4">
              {t('nav.categories')}
            </h4>
            <ul className="space-y-2.5 text-sm">
              {visibleCategories.slice(0, 5).map((cat) => (
                <li key={cat.id}>
                  <Link
                    to={`/categories/${cat.id}`}
                    className="text-ink-soft dark:text-white/75 hover:text-brand-deep dark:hover:text-brand-rose transition-colors inline-block"
                  >
                    {pickText(cat.name, cat.nameEn)}
                  </Link>
                </li>
              ))}
              <li>
                <Link
                  to="/privacy"
                  className="text-ink-muted dark:text-white/60 hover:text-brand-deep dark:hover:text-brand-rose transition-colors text-xs"
                >
                  {t('nav.privacy')} • {t('nav.terms')}
                </Link>
              </li>
            </ul>
          </div>

          {/* Community & Admin Access */}
          <div className="lg:col-span-3 space-y-4">
            <h4 className="font-heading font-bold text-ink dark:text-white text-base">
              {t('footer.community')}
            </h4>
            <a
              href={storeSettings?.facebookGroupUrl || BRAND.facebookGroupUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="group flex items-center gap-3 rounded-2xl bg-white dark:bg-white/10 hover:bg-brand-blush dark:hover:bg-white/15 border border-[#f3dbe6] dark:border-white/15 p-3.5 transition-all shadow-soft dark:shadow-none"
            >
              <span className="w-10 h-10 sm:w-11 sm:h-11 rounded-xl bg-[#1877F2] text-white flex items-center justify-center text-[17px] sm:text-xl shrink-0 shadow-sm">
                <FontAwesomeIcon icon={faFacebook} />
              </span>
              <div className="min-w-0 flex-1">
                <p className="text-sm font-bold text-ink dark:text-white group-hover:text-brand-deep dark:group-hover:text-brand-rose transition-colors flex items-center gap-1.5">
                  <span className="truncate">{t('footer.fbGroup')}</span>
                  <FontAwesomeIcon icon={faArrowUpRightFromSquare} className="text-[10px] opacity-70" />
                </p>
                <p className="text-xs text-ink-muted dark:text-white/65 truncate">
                  {t('footer.fbGroupHint')}
                </p>
              </div>
            </a>

            <Link
              to="/admin/login"
              className="inline-flex items-center gap-2 rounded-full border border-[#f0d3e2] dark:border-white/20 bg-white/80 dark:bg-white/5 hover:border-brand-pink hover:text-brand-deep dark:hover:text-brand-rose px-4 py-2 text-xs font-semibold text-ink-soft dark:text-white/80 transition-all"
            >
              <FontAwesomeIcon icon={faUserShield} />
              <span>{isAr ? 'دخول الإدارة' : 'Admin Login'}</span>
            </Link>
          </div>
        </div>

        <div className="mt-12 pt-6 border-t border-[#f3dbe6] dark:border-white/10 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-ink-muted dark:text-white/60">
          <p>
            © {new Date().getFullYear()} Bambino Baby Stroller. {t('footer.rights')}
          </p>
          <p>{t('footer.note')}</p>
        </div>
      </div>
    </footer>
  );
}
