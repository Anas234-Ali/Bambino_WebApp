import { useCallback, useEffect, useRef, useState } from 'react';
import { useLanguage } from '../../context/LanguageContext';

const EXIT_TRANSITION_MS = 480;
const MIN_SPLASH_DISPLAY_MS = 3000;

/**
 * Premium 4-stage cinematic Splash Screen for Bambino Baby Stroller.
 * - First visible screen on every site load / refresh (never repeats on route navigation).
 * - Matches exact brand colors, gradients, typography, and Light/Dark themes.
 * - CSS-first transform & opacity animations for smooth 60fps performance.
 * - Preloaded official logo with subtle 3D reveal + controlled diagonal light sweep.
 * - Staggered word reveal for "Bambino Baby Stroller" + animated brand underline.
 * - Automatically exits after the initial browser resources and fonts are ready.
 */
export default function SplashScreen({ onFinish }) {
  const { lang } = useLanguage();
  const isAr = lang === 'ar';
  const finishedRef = useRef(false);

  const [mounted, setMounted] = useState(() => {
    try {
      const path = window.location.pathname;
      if (path.startsWith('/admin') || path.startsWith('/receipt')) return false;
      return true;
    } catch {
      return false;
    }
  });

  const [exiting, setExiting] = useState(false);

  const finishImmediately = useCallback(() => {
    if (finishedRef.current) return;
    finishedRef.current = true;
    setExiting(true);
    const reduced =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    setTimeout(() => {
      setMounted(false);
      onFinish?.();
    }, reduced ? 80 : EXIT_TRANSITION_MS);
  }, [onFinish]);

  useEffect(() => {
    if (!mounted) {
      onFinish?.();
      return;
    }

    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const reduced =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

    let cancelled = false;
    let finishTimer = null;
    const startedAt = Date.now();

    const logoReady = new Promise((resolve) => {
      const logo = new Image();
      logo.onload = resolve;
      logo.onerror = resolve;
      logo.src = '/images/bambino-logo.png';
      if (logo.complete) resolve();
    });
    const fontsReady = Promise.resolve(document.fonts?.ready).catch(() => undefined);

    Promise.all([fontsReady, logoReady]).then(() => {
      const remaining = Math.max(0, MIN_SPLASH_DISPLAY_MS - (Date.now() - startedAt));
      finishTimer = window.setTimeout(() => {
        requestAnimationFrame(() => requestAnimationFrame(() => {
          if (!cancelled && !finishedRef.current) finishImmediately();
        }));
      }, remaining);
    });

    return () => {
      document.body.style.overflow = prevOverflow;
      cancelled = true;
      if (finishTimer) window.clearTimeout(finishTimer);
    };
  }, [mounted, finishImmediately, onFinish]);

  if (!mounted) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      aria-label={isAr ? 'جاري تحميل Bambino Baby Stroller' : 'Loading Bambino Baby Stroller'}
      className={`fixed inset-0 z-[120] overflow-hidden flex flex-col items-center justify-center select-none transition-all duration-[460ms] ease-[cubic-bezier(0.22,1,0.36,1)] ${
        exiting ? 'opacity-0 scale-[1.03] pointer-events-none' : 'opacity-100 scale-100'
      }`}
    >
      {/* Stage 1 — Layered Animated Theme-Aware Background */}
      <div
        aria-hidden="true"
        className="splash-bg-drift absolute inset-0 bg-[linear-gradient(135deg,#FFF9FC_0%,#FFF0F6_46%,#FFD6E8_100%)] dark:bg-[linear-gradient(145deg,#190C14_0%,#321527_54%,#5A1038_100%)]"
      />

      {/* Soft geometric arcs & organic depth shapes (zero expensive blur filters) */}
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
        <div
          className="splash-orbit absolute left-1/2 top-1/2 w-[115vmin] h-[115vmin] max-w-[920px] max-h-[920px] rounded-[42%] border border-[#FF1493]/12 dark:border-[#FFB6D9]/14 bg-[radial-gradient(circle_at_30%_30%,rgba(255,105,180,0.16),transparent_62%)] dark:bg-[radial-gradient(circle_at_30%_30%,rgba(217,0,112,0.28),transparent_60%)]"
        />
        <div
          className="splash-ring-1 absolute left-1/2 top-1/2 w-[68vmin] h-[68vmin] max-w-[540px] max-h-[540px] rounded-full border border-[#D90070]/16 dark:border-[#FF69B4]/22"
        />
        <div
          className="splash-ring-2 absolute left-1/2 top-1/2 w-[84vmin] h-[84vmin] max-w-[680px] max-h-[680px] rounded-full border border-dashed border-[#FF69B4]/20 dark:border-[#FFB6D9]/18"
        />
        {/* Subtle top-end curved accent */}
        <svg
          className="absolute -top-24 -right-24 w-72 h-72 sm:w-96 sm:h-96 opacity-35 dark:opacity-25 text-[#FFB6D9] dark:text-[#D90070]"
          viewBox="0 0 200 200"
          fill="currentColor"
        >
          <path d="M47.6,-64.2C61.3,-55.4,71.7,-41.2,76.3,-25.4C80.9,-9.6,79.7,7.8,73.1,22.8C66.5,37.8,54.5,50.5,40.4,59.5C26.2,68.5,10,73.8,-6.1,72.9C-22.2,72,-38.2,64.9,-50.6,54.1C-63,43.3,-71.8,28.8,-74.5,13.1C-77.2,-2.6,-73.8,-19.4,-65.2,-33.4C-56.6,-47.3,-42.8,-58.4,-28.3,-66.5C-13.8,-74.6,1.4,-79.7,16.5,-78.4C31.6,-77.1,33.9,-73,47.6,-64.2Z" transform="translate(100 100)" />
        </svg>
        {/* Subtle bottom-start curved accent */}
        <svg
          className="absolute -bottom-28 -left-24 w-64 h-64 sm:w-88 sm:h-88 opacity-30 dark:opacity-20 text-[#FF69B4] dark:text-[#791344]"
          viewBox="0 0 200 200"
          fill="currentColor"
        >
          <path d="M39.9,-53.4C53.4,-45.2,67.1,-35.8,73.1,-22.6C79.1,-9.5,77.3,7.3,70.7,21.7C64.2,36.1,52.8,48.1,39.4,57.4C26,66.7,10.6,73.3,-4.5,72.8C-19.6,72.3,-34.4,64.7,-47.1,54.4C-59.8,44.1,-70.4,31.1,-73.3,16.2C-76.2,1.3,-71.5,-15.4,-62.3,-28.9C-53.1,-42.4,-39.5,-52.7,-25.8,-60.7C-12,-68.7,1.8,-74.4,14.8,-71.8C27.8,-69.2,26.4,-61.6,39.9,-53.4Z" transform="translate(100 100)" />
        </svg>
      </div>

      {/* Main Cinematic Center Composition */}
      <div
        className={`relative z-10 flex flex-col items-center text-center px-6 max-w-xl w-full transition-transform duration-[460ms] ease-[cubic-bezier(0.22,1,0.36,1)] ${
          exiting ? 'scale-95 -translate-y-3' : 'scale-100 translate-y-0'
        }`}
      >
        {/* Stage 2 — Official Logo Crest with 3D Settle & Light Sweep */}
        <div className="splash-logo-reveal relative flex items-center justify-center p-2">
          <div className="relative overflow-hidden px-4 py-3 sm:px-8 sm:py-5 flex items-center justify-center">
            <img
              src="/images/bambino-logo.png"
              alt="Bambino Baby Stroller"
              width="320"
              height="120"
              className="h-14 sm:h-20 lg:h-24 w-auto object-contain select-none"
              draggable="false"
            />
            {/* Controlled diagonal light sweep */}
            <div
              aria-hidden="true"
              className="splash-light-sweep pointer-events-none absolute inset-y-0 left-0 w-1/2 bg-[linear-gradient(90deg,transparent,rgba(255,255,255,0.75),transparent)]"
            />
          </div>
        </div>

        {/* Stage 3 — Staggered Brand Name Reveal ("Bambino Baby Stroller") */}
        <div
          dir="ltr"
          className="mt-7 sm:mt-8 flex flex-wrap items-center justify-center gap-x-2.5 sm:gap-x-3 gap-y-1 font-heading font-extrabold tracking-tight text-[#321527] dark:text-[#FFF0F6]"
        >
          <span className="splash-word-1 text-2xl sm:text-4xl lg:text-[2.6rem] leading-none bg-[linear-gradient(135deg,#D90070_0%,#FF1493_60%,#FF69B4_100%)] dark:bg-[linear-gradient(135deg,#FFB6D9_0%,#FF69B4_60%,#FFFFFF_100%)] bg-clip-text text-transparent">
            Bambino
          </span>
          <span className="splash-word-2 text-2xl sm:text-4xl lg:text-[2.6rem] leading-none">
            Baby
          </span>
          <span className="splash-word-3 text-2xl sm:text-4xl lg:text-[2.6rem] leading-none">
            Stroller
          </span>
        </div>

        {/* Signature animated underline */}
        <div
          aria-hidden="true"
          className="splash-line-draw mt-3.5 h-[3px] w-36 sm:w-48 rounded-full bg-[linear-gradient(90deg,transparent_0%,#D90070_25%,#FF1493_50%,#FF69B4_75%,transparent_100%)]"
        />

        {/* Minimal thin loading track */}
        <div
          aria-hidden="true"
          className="mt-8 w-44 sm:w-56 h-[3px] rounded-full bg-[#321527]/10 dark:bg-white/15 overflow-hidden"
        >
          <div className="splash-progress-fill h-full w-full rounded-full bg-[linear-gradient(90deg,#D90070_0%,#FF1493_52%,#FF69B4_100%)]" />
        </div>
      </div>
    </div>
  );
}
