import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { faVolumeHigh, faVolumeXmark } from '@fortawesome/free-solid-svg-icons';
import { useTheme } from '../../context/ThemeContext';
import { useSound } from '../../context/SoundContext';

/**
 * Crisp, balanced outline Sun & Moon SVG icons (24x24 viewBox, strokeWidth=2)
 * matching the pill navigation design system with clear contrast in both themes.
 */
function SunOutlineIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      className="w-[16px] h-[16px] sm:w-[19px] sm:h-[19px] transition-transform duration-300 group-hover:rotate-12"
      aria-hidden="true"
    >
      <circle cx="12" cy="12" r="4" />
      <path d="M12 2v2.5" />
      <path d="M12 19.5V22" />
      <path d="m4.93 4.93 1.77 1.77" />
      <path d="m17.3 17.3 1.77 1.77" />
      <path d="M2 12h2.5" />
      <path d="M19.5 12H22" />
      <path d="m4.93 19.07 1.77-1.77" />
      <path d="m17.3 6.7 1.77-1.77" />
    </svg>
  );
}

function MoonOutlineIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      className="w-[15px] h-[15px] sm:w-[18px] sm:h-[18px] transition-transform duration-300 group-hover:-rotate-12"
      aria-hidden="true"
    >
      <path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z" />
    </svg>
  );
}

export function ThemeToggle({ className = '' }) {
  const { isDark, toggleTheme } = useTheme();
  return (
    <button
      type="button"
      onClick={toggleTheme}
      className={`group w-11 h-11 sm:w-10 sm:h-10 rounded-full flex items-center justify-center border border-[#f0d3e2] dark:border-white/20 bg-white/95 dark:bg-[#2A1B27] text-ink dark:text-[#FFE3F0] hover:border-brand-pink hover:text-brand-deep dark:hover:border-brand-rose dark:hover:text-white hover:shadow-[0_0_0_3px_rgba(255,20,147,0.14)] active:scale-95 transition-all duration-200 ${className}`}
      aria-label={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
      title={isDark ? 'Light Mode' : 'Dark Mode'}
    >
      {isDark ? <SunOutlineIcon /> : <MoonOutlineIcon />}
    </button>
  );
}

export function SoundToggle({ className = '' }) {
  const { soundEnabled, toggleSound, playSound } = useSound();
  const handleClick = () => {
    const willEnable = !soundEnabled;
    toggleSound();
    if (willEnable) {
      setTimeout(() => playSound('cart', true), 40);
    }
  };
  return (
    <button
      type="button"
      onClick={handleClick}
      className={`w-11 h-11 sm:w-10 sm:h-10 rounded-full flex items-center justify-center border transition-all duration-200 active:scale-95 ${
        soundEnabled
          ? 'border-brand-rose bg-brand-blush text-brand-deep dark:border-brand-pink/60 dark:bg-[#D90070] dark:text-white'
          : 'border-[#f0d3e2] dark:border-white/20 bg-white/95 dark:bg-[#2A1B27] text-ink-muted dark:text-[#E5D1DC] hover:text-ink dark:hover:text-white'
      } ${className}`}
      aria-label={soundEnabled ? 'Mute sounds' : 'Enable sounds'}
      title={soundEnabled ? 'Sound On' : 'Sound Off'}
    >
      <FontAwesomeIcon icon={soundEnabled ? faVolumeHigh : faVolumeXmark} className="text-[13px] sm:text-sm" />
    </button>
  );
}
