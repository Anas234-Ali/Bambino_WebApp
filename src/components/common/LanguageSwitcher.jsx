import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { faGlobe } from '@fortawesome/free-solid-svg-icons';
import { useLanguage } from '../../context/LanguageContext';

/**
 * Sleek pill-shaped language switcher matching the uploaded header controls reference:
 * Circular globe icon + concise AR / EN label on desktop, full label inside mobile drawer.
 */
export default function LanguageSwitcher({ className = '', fullWidth = false }) {
  const { lang, toggleLang, t } = useLanguage();
  const shortLabel = lang === 'ar' ? 'AR' : 'EN';
  const fullLabel = lang === 'ar' ? 'English' : 'العربية';

  return (
    <button
      type="button"
      onClick={toggleLang}
      aria-label={t('controls.langLabel')}
      title={t('controls.langLabel')}
      className={`inline-flex items-center justify-center gap-2 rounded-full border border-[#f0d3e2] dark:border-white/12 bg-white/90 dark:bg-[#2A1B27] text-ink dark:text-white hover:border-brand-pink hover:text-brand-deep dark:hover:border-brand-rose hover:shadow-[0_0_0_3px_rgba(255,20,147,0.12)] font-semibold transition-all duration-200 active:scale-95 ${
        fullWidth ? 'w-full min-h-[44px] py-2.5 px-4 text-sm' : 'h-10 px-3.5 text-xs'
      } ${className}`}
    >
      <FontAwesomeIcon icon={faGlobe} className="text-brand-pink dark:text-brand-rose text-sm" />
      <span>{fullWidth ? fullLabel : shortLabel}</span>
    </button>
  );
}
