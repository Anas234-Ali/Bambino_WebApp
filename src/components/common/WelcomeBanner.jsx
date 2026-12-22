import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { faHeart, faXmark } from '@fortawesome/free-solid-svg-icons';
import { useLanguage } from '../../context/LanguageContext';

const VISIT_KEY = 'bambino_visit_state_v1';

/**
 * Non-blocking welcome banner with frequency cap:
 * - First visit: introduces Bambino briefly
 * - Returning visit: shows gentle welcome-back message at most once every 24h
 */
export default function WelcomeBanner() {
  const { t } = useLanguage();
  const [mode, setMode] = useState(null); // 'first' | 'back' | null

  useEffect(() => {
    try {
      const raw = localStorage.getItem(VISIT_KEY);
      const now = Date.now();
      if (!raw) {
        setMode('first');
        localStorage.setItem(VISIT_KEY, JSON.stringify({ count: 1, lastShown: now }));
        return;
      }
      const parsed = JSON.parse(raw);
      const hoursSince = (now - (parsed.lastShown || 0)) / (1000 * 60 * 60);
      if (hoursSince >= 24) {
        setMode('back');
        localStorage.setItem(
          VISIT_KEY,
          JSON.stringify({ count: (parsed.count || 1) + 1, lastShown: now })
        );
      }
    } catch {
      // ignore storage restrictions
    }
  }, []);

  if (!mode) return null;

  return (
    <AnimatePresence>
      <motion.div
        initial={{ opacity: 0, y: -8 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, y: -8 }}
        className="boutique-container pt-3 no-print"
      >
        <div className="rounded-2xl bg-gradient-to-l from-brand-blush/85 via-white to-sky-50/70 dark:from-surface-darkCard dark:via-surface-darkElevated dark:to-surface-darkCard border border-brand-rose/40 dark:border-[#3d2e36] px-4 py-3 flex items-center justify-between gap-3 shadow-soft">
          <div className="flex items-center gap-3 min-w-0">
            <span className="w-9 h-9 rounded-xl bg-brand-pink text-white flex items-center justify-center shrink-0">
              <FontAwesomeIcon icon={faHeart} className="text-sm" />
            </span>
            <div className="min-w-0">
              <p className="font-heading font-bold text-sm text-ink dark:text-ink-dark">
                {mode === 'first' ? t('welcome.firstTitle') : t('welcome.backTitle')}
              </p>
              <p className="text-xs text-ink-muted dark:text-ink-darkMuted truncate sm:whitespace-normal">
                {mode === 'first' ? t('welcome.firstDesc') : t('welcome.backDesc')}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setMode(null)}
            aria-label={t('welcome.dismiss')}
            className="w-8 h-8 rounded-xl text-ink-muted hover:text-ink hover:bg-brand-blush/50 dark:hover:bg-surface-darkCard flex items-center justify-center shrink-0 transition-colors"
          >
            <FontAwesomeIcon icon={faXmark} />
          </button>
        </div>
      </motion.div>
    </AnimatePresence>
  );
}
