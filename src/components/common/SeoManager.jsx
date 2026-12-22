import { useEffect } from 'react';
import { useLanguage } from '../../context/LanguageContext';

function setMeta(selector, attr, value) {
  let el = document.querySelector(selector);
  if (!el && value) {
    el = document.createElement('meta');
    if (selector.includes('property=')) {
      el.setAttribute('property', selector.match(/property="([^"]+)"/)[1]);
    } else if (selector.includes('name=')) {
      el.setAttribute('name', selector.match(/name="([^"]+)"/)[1]);
    }
    document.head.appendChild(el);
  }
  if (el && value) el.setAttribute(attr, value);
}

/**
 * Keeps the browser tab title STRICTLY "Bambino" on every single route,
 * while updating meta description / Open Graph / robots appropriately.
 */
export default function SeoManager({
  description,
  image = '/images/bambino-logo.png',
  noindex = false,
  type = 'website',
  jsonLd = null,
}) {
  const { lang } = useLanguage();

  useEffect(() => {
    // Browser tab title must ALWAYS be exactly "Bambino Baby Stroller"
    document.title = 'Bambino Baby Stroller';

    const desc =
      description ||
      (lang === 'ar'
        ? 'Bambino Baby Stroller – متجر لمنتجات ومستلزمات الأطفال وعربات البيبي، تصفح المنتجات واختر المناسب لك بسهولة.'
        : 'Bambino Baby Stroller – baby strollers and essentials store. Browse products and choose with ease.');

    setMeta('meta[name="description"]', 'content', desc);
    setMeta('meta[name="robots"]', 'content', noindex ? 'noindex,nofollow' : 'index,follow');

    setMeta('meta[property="og:title"]', 'content', 'Bambino Baby Stroller');
    setMeta('meta[property="og:description"]', 'content', desc);
    setMeta('meta[property="og:type"]', 'content', type);
    setMeta('meta[property="og:site_name"]', 'content', 'Bambino Baby Stroller');
    setMeta('meta[property="og:locale"]', 'content', lang === 'ar' ? 'ar_EG' : 'en_US');
    if (image) setMeta('meta[property="og:image"]', 'content', image);

    setMeta('meta[name="twitter:card"]', 'content', 'summary_large_image');
    setMeta('meta[name="twitter:title"]', 'content', 'Bambino Baby Stroller');
    setMeta('meta[name="twitter:description"]', 'content', desc);
    if (image) setMeta('meta[name="twitter:image"]', 'content', image);

    const ldId = 'bambino-jsonld';
    let script = document.getElementById(ldId);
    if (jsonLd) {
      if (!script) {
        script = document.createElement('script');
        script.type = 'application/ld+json';
        script.id = ldId;
        document.head.appendChild(script);
      }
      script.textContent = JSON.stringify(jsonLd);
    } else if (script) {
      script.remove();
    }
  }, [description, image, noindex, type, jsonLd, lang]);

  return null;
}
