import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import {
  faArrowLeft,
  faArrowRight,
  faBagShopping,
  faCartShopping,
  faGrip,
  faPlus,
  faShieldHeart,
  faChevronLeft,
  faChevronRight,
} from '@fortawesome/free-solid-svg-icons';
import { faWhatsapp } from '@fortawesome/free-brands-svg-icons';
import ProductCard from '../../components/products/ProductCard';
import SeoManager from '../../components/common/SeoManager';
import ProductEditorModal from '../../components/admin/ProductEditorModal';
import { useStore } from '../../context/StoreContext';
import { useLanguage } from '../../context/LanguageContext';
import { buildWhatsAppUrl } from '../../utils/whatsapp';

function SectionHeader({ eyebrow, title, subtitle, linkTo, linkLabel, isRTL }) {
  return (
    <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 mb-6">
      <div>
        {eyebrow && (
          <span className="inline-block text-xs font-bold text-brand-deep dark:text-brand-rose bg-brand-blush dark:bg-brand-pink/15 px-3 py-1 rounded-full mb-2">
            {eyebrow}
          </span>
        )}
        <h2 className="font-heading font-extrabold text-2xl sm:text-3xl text-ink dark:text-ink-dark">
          {title}
        </h2>
        {subtitle && (
          <p className="text-sm text-ink-muted dark:text-ink-darkMuted mt-1 max-w-xl">
            {subtitle}
          </p>
        )}
      </div>
      {linkTo && (
        <Link
          to={linkTo}
          className="inline-flex items-center gap-2 text-sm font-bold text-brand-deep dark:text-brand-rose hover:text-brand-pink transition-colors shrink-0 group"
        >
          <span>{linkLabel}</span>
          <FontAwesomeIcon
            icon={isRTL ? faArrowLeft : faArrowRight}
            className="text-xs transition-transform group-hover:scale-110"
          />
        </Link>
      )}
    </div>
  );
}

export default function HomePage() {
  const { visibleProducts, visibleCategories, adminSession, reviews, storeSettings } = useStore();
  const { t, lang, isRTL, pickText } = useLanguage();
  const [addModalOpen, setAddModalOpen] = useState(false);
  const [reviewIndex, setReviewIndex] = useState(0);
  const [reviewPaused, setReviewPaused] = useState(false);
  const reviewTouchStart = useRef(null);
  const [reviewVisible, setReviewVisible] = useState(() => typeof window !== 'undefined' && window.innerWidth <= 340 ? 1 : 2);
  const publicReviews = [...(reviews || [])].filter((review) => review.active !== false && review.image && !/customer-review-0[67]\.jpg(?:$|[?#])/i.test(review.image)).sort((a, b) => Number(a.order || 0) - Number(b.order || 0));

  useEffect(() => {
    const updateVisible = () => setReviewVisible(window.innerWidth <= 340 ? 1 : 2);
    window.addEventListener('resize', updateVisible);
    return () => window.removeEventListener('resize', updateVisible);
  }, []);

  useEffect(() => {
    if (publicReviews.length <= reviewVisible || reviewPaused) return;
    const reducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (reducedMotion) return;
    const timer = window.setInterval(() => setReviewIndex((current) => (current + reviewVisible) % publicReviews.length), 6200);
    return () => window.clearInterval(timer);
  }, [publicReviews.length, reviewVisible, reviewPaused]);

  // Avoid repeating the same products across sections
  const featuredProducts = visibleProducts.filter((p) => p.featured).slice(0, 4);
  const featuredIds = new Set(featuredProducts.map((p) => p.id));
  const newArrivals = visibleProducts
    .filter((p) => p.newArrival && !featuredIds.has(p.id))
    .slice(0, 4);
  const usedIds = new Set([...featuredIds, ...newArrivals.map((p) => p.id)]);
  const collectionPreview = visibleProducts.filter((p) => !usedIds.has(p.id)).slice(0, 4);

  const arrowIcon = isRTL ? faArrowLeft : faArrowRight;

  return (
    <div className="pb-6">
      <SeoManager image="/images/bambino-logo.png" />

      {/* Storefront Admin-Only Quick Add Product Button */}
      {adminSession && (
        <div className="boutique-container pt-4 flex justify-end">
          <button
            type="button"
            onClick={() => setAddModalOpen(true)}
            className="btn-primary py-2.5 px-5 text-xs sm:text-sm"
          >
            <FontAwesomeIcon icon={faPlus} />
            <span>{lang === 'ar' ? 'إضافة منتج جديد' : 'Quick Add Product'}</span>
          </button>
        </div>
      )}

      {/* 1. CREATIVE HERO WITH SIGNATURE GRADIENT & ORGANIC SHAPES */}
      <section className="relative overflow-hidden bg-bambino-soft dark:bg-none dark:bg-surface-darkBg pt-5 pb-12 sm:pt-8 sm:pb-16 lg:pt-12 lg:pb-20">
        {/* Decorative floating organic blobs */}
        <div className="pointer-events-none absolute -top-20 -end-20 w-72 h-72 rounded-full bg-brand-pink/15 blur-3xl" />
        <div className="pointer-events-none absolute bottom-0 -start-16 w-64 h-64 rounded-full bg-brand-supporting/15 blur-3xl" />

        <div className="boutique-container grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-center relative z-10">
          {/* Image */}
          <motion.div
            initial={{ opacity: 0, scale: 0.96 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.45 }}
            className="order-1 lg:order-2 lg:col-span-6"
          >
            <div className="relative rounded-[2.25rem] p-3 bg-white/90 dark:bg-surface-darkCard border border-brand-rose/60 dark:border-[#452438] shadow-boutiqueHover aspect-[4/4] sm:aspect-[5/4] flex items-center justify-center overflow-hidden">
              <img
                src="/images/products/bambino-25.jpeg"
                alt="Bambino"
                className="w-full h-full object-contain rounded-[1.75rem]"
              />
              <div className="absolute bottom-5 inset-x-5 rounded-2xl bg-brand-plum/85 backdrop-blur-md text-white px-4 py-3 flex items-center justify-between gap-3">
                <span className="font-heading font-bold text-sm sm:text-base">
                  {t('hero.cardTitle')}
                </span>
                <Link
                  to="/categories/cat-strollers"
                  className="w-10 h-10 rounded-xl bg-bambino-signature text-white flex items-center justify-center shrink-0 hover:brightness-110"
                  aria-label={t('hero.ctaCategories')}
                >
                  <FontAwesomeIcon icon={arrowIcon} />
                </Link>
              </div>
            </div>
          </motion.div>

          {/* Copy */}
          <motion.div
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.45, delay: 0.05 }}
            className="order-2 lg:order-1 lg:col-span-6 space-y-5 text-center lg:text-start"
          >
            <div className="inline-flex items-center gap-2 rounded-full bg-white dark:bg-surface-darkCard border border-brand-rose/70 dark:border-[#452438] px-4 py-1.5 shadow-soft text-xs font-bold text-brand-deep dark:text-brand-rose">
              <FontAwesomeIcon icon={faShieldHeart} />
              <span>{t('hero.badge')}</span>
            </div>

            <h1 className="font-heading font-extrabold text-3xl sm:text-5xl leading-[1.2] text-ink dark:text-ink-dark">
              {t('hero.title1')}
              <span className="block bg-bambino-signature bg-clip-text text-transparent mt-1">
                {t('hero.title2')}
              </span>
            </h1>

            <p className="text-base text-ink-soft dark:text-ink-darkMuted leading-relaxed max-w-xl mx-auto lg:mx-0">
              {t('hero.desc')}
            </p>

            <div className="flex flex-wrap items-center justify-center lg:justify-start gap-3 pt-1">
              <Link to="/products" className="btn-primary px-7 py-3.5 text-sm sm:text-base">
                <FontAwesomeIcon icon={faBagShopping} />
                <span>{t('hero.ctaShop')}</span>
              </Link>
              <Link to="/categories" className="btn-outline py-3.5 px-6 text-sm sm:text-base">
                <span>{t('hero.ctaCategories')}</span>
              </Link>
            </div>
          </motion.div>
        </div>

        {/* Curved Wave Divider */}
        <svg
          className="absolute bottom-0 inset-x-0 w-full h-8 sm:h-12 text-surface-warm dark:text-surface-darkBg pointer-events-none"
          viewBox="0 0 1440 80"
          preserveAspectRatio="none"
          aria-hidden="true"
        >
          <path
            fill="currentColor"
            d="M0,32 C320,88 720,0 1440,48 L1440,80 L0,80 Z"
          />
        </svg>
      </section>

      {/* 2. STORE BENEFITS */}
      <section className="boutique-container -mt-2 mb-14 relative z-10">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {[
            {
              icon: faBagShopping,
              title: lang === 'ar' ? 'تشكيلة منتجات متنوعة' : 'Diverse Selection',
              desc:
                lang === 'ar'
                  ? 'اكتشف مجموعة متنوعة من مستلزمات الأطفال.'
                  : 'Explore a curated range of baby essentials.',
            },
            {
              icon: faGrip,
              title: lang === 'ar' ? 'تصفح سهل للمنتجات' : 'Easy Browsing',
              desc:
                lang === 'ar'
                  ? 'قارن الموديلات والألوان واختر الأنسب ليك.'
                  : 'Compare models and colors to find your best fit.',
            },
            {
              icon: faCartShopping,
              title: lang === 'ar' ? 'طلب سريع وبسيط' : 'Fast & Simple Ordering',
              desc:
                lang === 'ar'
                  ? 'اختار منتجاتك وأكمل طلبك بخطوات سهلة.'
                  : 'Select your items and complete your order in easy steps.',
            },
          ].map((b) => (
            <div
              key={b.title}
              className="group boutique-card p-5 flex items-center gap-4 hover:shadow-boutiqueHover hover:border-brand-rose dark:hover:border-brand-pink/50 hover:-translate-y-0.5 transition-all duration-300"
            >
              <span className="w-12 h-12 rounded-2xl bg-bambino-signature text-white flex items-center justify-center text-lg shrink-0 shadow-soft group-hover:scale-105 transition-transform">
                <FontAwesomeIcon icon={b.icon} />
              </span>
              <div className="min-w-0">
                <h3 className="font-heading font-bold text-sm sm:text-base text-ink dark:text-ink-dark">
                  {b.title}
                </h3>
                <p className="text-xs sm:text-sm text-ink-muted dark:text-ink-darkMuted mt-0.5 leading-relaxed">
                  {b.desc}
                </p>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* 3. SHOP BY CATEGORY */}
      <section className="boutique-container mb-16">
        <SectionHeader
          eyebrow={t('home.categoriesEyebrow')}
          title={t('home.categoriesTitle')}
          subtitle={t('home.categoriesSub')}
          linkTo="/categories"
          linkLabel={t('home.viewAll')}
          isRTL={isRTL}
        />
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5 sm:gap-5">
          {visibleCategories.map((cat) => (
            <Link
              key={cat.id}
              to={`/categories/${cat.id}`}
              className="group boutique-card overflow-hidden hover:shadow-boutiqueHover hover:border-brand-rose hover:-translate-y-0.5 transition-all"
            >
              <div className="aspect-[4/3] overflow-hidden bg-white dark:bg-surface-darkElevated p-2">
                <img
                  src={cat.image}
                  alt={pickText(cat.name, cat.nameEn)}
                  loading="lazy"
                  className="w-full h-full object-contain transition-transform duration-500 group-hover:scale-105"
                />
              </div>
              <div className="p-3.5 text-center border-t border-[#f8e8f0] dark:border-[#3b1e30]">
                <h3 className="font-heading font-bold text-sm sm:text-base text-ink dark:text-ink-dark group-hover:text-brand-deep transition-colors">
                  {pickText(cat.name, cat.nameEn)}
                </h3>
              </div>
            </Link>
          ))}
        </div>
      </section>

      {/* 4. FEATURED PRODUCTS */}
      {featuredProducts.length > 0 && (
        <section className="boutique-container mb-16">
          <SectionHeader
            eyebrow={t('home.featuredEyebrow')}
            title={t('home.featuredTitle')}
            subtitle={t('home.featuredSub')}
            linkTo="/products"
            linkLabel={t('home.viewAll')}
            isRTL={isRTL}
          />
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-5">
            {featuredProducts.map((p, idx) => (
              <ProductCard key={p.id} product={p} index={idx} />
            ))}
          </div>
        </section>
      )}

      {/* 5. NEW ARRIVALS */}
      {newArrivals.length > 0 && (
        <section className="boutique-container mb-16">
          <SectionHeader
            eyebrow={t('home.newEyebrow')}
            title={t('home.newTitle')}
            subtitle={t('home.newSub')}
            linkTo="/products?filter=new"
            linkLabel={t('home.viewAll')}
            isRTL={isRTL}
          />
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-5">
            {newArrivals.map((p, idx) => (
              <ProductCard key={p.id} product={p} index={idx} />
            ))}
          </div>
        </section>
      )}

      {/* 6. CREATIVE BRAND BANNER */}
      <section className="boutique-container mb-16">
        <div className="rounded-[2.2rem] bg-bambino-dark text-white p-8 sm:p-12 relative overflow-hidden shadow-boutiqueHover">
          <div className="pointer-events-none absolute -top-16 -end-16 w-64 h-64 rounded-full bg-brand-pink/25 blur-3xl" />
          <div className="relative z-10 flex flex-col md:flex-row items-center justify-between gap-6 text-center md:text-start">
            <div className="space-y-2.5 max-w-xl">
              <h2 className="font-heading font-extrabold text-2xl sm:text-3xl">
                {lang === 'ar' ? 'تحتاجين مساعدة في اختيار العربة المناسبة؟' : 'Need help picking the right stroller?'}
              </h2>
              <p className="text-sm sm:text-base text-brand-rose/90 leading-relaxed">
                {lang === 'ar'
                  ? 'فريق بامبينو جاهز للإجابة على استفساراتك ومساعدتك في اختيار الموديل واللون الأنسب لاحتياجاتك.'
                  : 'Our team is happy to help you pick the best model and color for your daily needs.'}
              </p>
            </div>
            <a
              href={buildWhatsAppUrl(
                lang === 'ar' ? 'مرحباً بامبينو، أحتاج مساعدة في اختيار منتج مناسب.' : 'Hello Bambino, I need help choosing a stroller.',
                storeSettings?.whatsappIntl
              )}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2.5 rounded-2xl bg-whatsapp hover:bg-whatsapp-dark text-white font-bold px-7 py-3.5 shadow-lg shrink-0 transition-all"
            >
              <FontAwesomeIcon icon={faWhatsapp} className="text-xl" />
              <span>{lang === 'ar' ? 'تواصل عبر واتساب' : 'Chat on WhatsApp'}</span>
            </a>
          </div>
        </div>
      </section>

      {/* 7. MORE FROM THE COLLECTION */}
      {collectionPreview.length > 0 && (
        <section className="boutique-container mb-14">
          <SectionHeader
            eyebrow={lang === 'ar' ? 'تشكيلة متنوعة' : 'Collection'}
            title={lang === 'ar' ? 'المزيد من منتجات بامبينو' : 'More From Bambino'}
            linkTo="/products"
            linkLabel={t('home.viewAll')}
            isRTL={isRTL}
          />
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-5">
            {collectionPreview.map((p, idx) => (
              <ProductCard key={p.id} product={p} index={idx} />
            ))}
          </div>
        </section>
      )}

      {/* 8. AUTHENTIC CUSTOMER REVIEW GALLERY */}
      {publicReviews.length > 0 && (
        <section id="customer-reviews" className="boutique-container mb-16 scroll-mt-28" aria-label={lang === 'ar' ? 'آراء عملائنا' : 'Customer reviews'}>
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 mb-6">
            <div>
              <span className="inline-block text-xs font-bold text-brand-deep dark:text-brand-rose bg-brand-blush dark:bg-brand-pink/15 px-3 py-1 rounded-full mb-2">{lang === 'ar' ? 'تجارب حقيقية' : 'Real experiences'}</span>
              <h2 className="font-heading font-extrabold text-2xl sm:text-3xl text-ink dark:text-ink-dark">{lang === 'ar' ? 'آراء عملائنا' : 'Customer Reviews'}</h2>
              <p className="text-sm text-ink-muted dark:text-ink-darkMuted mt-1">{lang === 'ar' ? 'تجارب حقيقية من عملائنا مع Bambino' : 'Real customer experiences with Bambino'}</p>
            </div>
            {publicReviews.length > reviewVisible && (
              <div className="flex gap-2" dir="ltr">
                <button type="button" aria-label="Previous reviews" onClick={() => setReviewIndex((i) => (i - reviewVisible + publicReviews.length) % publicReviews.length)} className="w-10 h-10 rounded-full border border-brand-rose/60 bg-white dark:bg-surface-darkCard hover:bg-brand-blush transition-colors"><FontAwesomeIcon icon={faChevronLeft}/></button>
                <button type="button" aria-label="Next reviews" onClick={() => setReviewIndex((i) => (i + reviewVisible) % publicReviews.length)} className="w-10 h-10 rounded-full border border-brand-rose/60 bg-white dark:bg-surface-darkCard hover:bg-brand-blush transition-colors"><FontAwesomeIcon icon={faChevronRight}/></button>
              </div>
            )}
          </div>
          <div
            className="review-gallery-grid"
            onMouseEnter={() => setReviewPaused(true)}
            onMouseLeave={() => setReviewPaused(false)}
            onFocus={() => setReviewPaused(true)}
            onBlur={(event) => { if (!event.currentTarget.contains(event.relatedTarget)) setReviewPaused(false); }}
            onTouchStart={(event) => { reviewTouchStart.current = event.changedTouches[0]?.clientX ?? null; setReviewPaused(true); }}
            onTouchEnd={(event) => {
              const start = reviewTouchStart.current;
              const end = event.changedTouches[0]?.clientX;
              if (start != null && end != null && Math.abs(end - start) > 42 && publicReviews.length > reviewVisible) {
                const direction = end < start ? 1 : -1;
                setReviewIndex((current) => (current + direction * reviewVisible + publicReviews.length) % publicReviews.length);
              }
              reviewTouchStart.current = null;
              setReviewPaused(false);
            }}
          >
            {Array.from({ length: Math.min(reviewVisible, publicReviews.length) }, (_, slot) => {
              const review = publicReviews[(reviewIndex + slot) % publicReviews.length];
              return (
                <motion.div key={`${review.id}-${slot}`} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.28 }} data-review-card="true" className="boutique-card p-2 sm:p-3 overflow-hidden">
                  <div className="rounded-2xl overflow-hidden bg-white dark:bg-surface-darkElevated min-h-[240px] sm:min-h-[300px] flex items-center justify-center">
                    <img
                      src={review.image}
                      alt={review.title || (lang === 'ar' ? 'صورة حقيقية من آراء عملاء بامبينو' : 'Authentic Bambino customer review')}
                      loading="lazy"
                      decoding="async"
                      className="block w-full h-auto max-h-[480px] object-contain"
                      onError={(event) => {
                        event.currentTarget.closest('[data-review-card]')?.classList.add('hidden');
                      }}
                    />
                  </div>
                  {review.title && <p className="px-2 pt-2 text-xs sm:text-sm font-semibold text-center">{review.title}</p>}
                </motion.div>
              );
            })}
          </div>
          {publicReviews.length > reviewVisible && (
            <div className="flex justify-center gap-1.5 mt-4" aria-label="Review slides">
              {publicReviews.map((review, index) => <button key={review.id} type="button" onClick={() => setReviewIndex(index)} aria-label={`Show review ${index + 1}`} className={`h-1.5 rounded-full transition-all ${index === reviewIndex ? 'w-7 bg-brand-pink' : 'w-1.5 bg-brand-rose/50'}`}/>)}
            </div>
          )}
        </section>
      )}

      {/* Storefront Quick Add Modal (Admin only) */}
      {adminSession && (
        <ProductEditorModal open={addModalOpen} product={null} onClose={() => setAddModalOpen(false)} />
      )}
    </div>
  );
}
