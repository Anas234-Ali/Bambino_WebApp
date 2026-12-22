import { createContext, useContext, useState, useCallback } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import {
  faCheckCircle,
  faCircleInfo,
  faTriangleExclamation,
  faXmark,
  faHeart,
  faBagShopping,
} from '@fortawesome/free-solid-svg-icons';

const ToastContext = createContext(null);

const ICON_MAP = {
  success: { icon: faCheckCircle, cls: 'text-emerald-500 bg-emerald-50 dark:bg-emerald-500/15' },
  error: { icon: faTriangleExclamation, cls: 'text-rose-500 bg-rose-50 dark:bg-rose-500/15' },
  info: { icon: faCircleInfo, cls: 'text-sky-500 bg-sky-50 dark:bg-sky-500/15' },
  cart: { icon: faBagShopping, cls: 'text-brand-pink bg-brand-blush dark:bg-brand-pink/20' },
  wishlist: { icon: faHeart, cls: 'text-brand-pink bg-brand-blush dark:bg-brand-pink/20' },
};

export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([]);

  const removeToast = useCallback((id) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const showToast = useCallback(
    (message, type = 'success', duration = 3200) => {
      const id = `toast-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      setToasts((prev) => [...prev.slice(-3), { id, message, type }]);
      setTimeout(() => removeToast(id), duration);
    },
    [removeToast]
  );

  return (
    <ToastContext.Provider value={{ showToast, removeToast }}>
      {children}
      <div
        className="fixed top-20 left-4 z-[90] flex flex-col gap-2.5 max-w-sm w-[calc(100vw-2rem)] pointer-events-none no-print"
        aria-live="polite"
      >
        <AnimatePresence>
          {toasts.map((toast) => {
            const meta = ICON_MAP[toast.type] || ICON_MAP.success;
            return (
              <motion.div
                key={toast.id}
                initial={{ opacity: 0, y: -12, scale: 0.96 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: -8, scale: 0.95 }}
                transition={{ duration: 0.22 }}
                className="pointer-events-auto flex items-center gap-3 rounded-2xl bg-white/95 dark:bg-surface-darkCard/95 backdrop-blur-md border border-[#efe3e6] dark:border-[#3d2e36] px-4 py-3 shadow-boutiqueHover"
              >
                <span className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${meta.cls}`}>
                  <FontAwesomeIcon icon={meta.icon} />
                </span>
                <p className="text-sm font-medium text-ink dark:text-ink-dark flex-1 leading-snug">
                  {toast.message}
                </p>
                <button
                  type="button"
                  onClick={() => removeToast(toast.id)}
                  className="text-ink-muted hover:text-ink dark:hover:text-ink-dark p-1 rounded-lg transition-colors"
                  aria-label="إغلاق التنبيه"
                >
                  <FontAwesomeIcon icon={faXmark} />
                </button>
              </motion.div>
            );
          })}
        </AnimatePresence>
      </div>
    </ToastContext.Provider>
  );
}

export function useToast() {
  const ctx = useContext(ToastContext);
  if (!ctx) throw new Error('useToast must be used inside ToastProvider');
  return ctx;
}
