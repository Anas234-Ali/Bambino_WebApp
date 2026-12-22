import { AnimatePresence, motion } from 'framer-motion';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { faTriangleExclamation, faXmark } from '@fortawesome/free-solid-svg-icons';

export default function ConfirmModal({
  open,
  title = 'تأكيد الإجراء',
  message,
  confirmLabel = 'تأكيد',
  cancelLabel = 'إلغاء',
  danger = true,
  onConfirm,
  onCancel,
}) {
  return (
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onCancel}
            className="absolute inset-0 bg-ink/40 dark:bg-black/60 backdrop-blur-sm"
          />
          <motion.div
            initial={{ opacity: 0, scale: 0.94, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.94, y: 8 }}
            transition={{ duration: 0.2 }}
            className="relative z-10 w-full max-w-md rounded-3xl bg-white dark:bg-surface-darkCard border border-[#efe3e6] dark:border-[#3d2e36] p-6 shadow-2xl"
          >
            <button
              type="button"
              onClick={onCancel}
              className="absolute top-4 left-4 w-8 h-8 rounded-xl text-ink-muted hover:bg-brand-blush/50 dark:hover:bg-surface-darkElevated flex items-center justify-center"
              aria-label="إغلاق"
            >
              <FontAwesomeIcon icon={faXmark} />
            </button>

            <div className="flex items-start gap-4">
              <div
                className={`w-12 h-12 rounded-2xl flex items-center justify-center shrink-0 text-lg ${
                  danger
                    ? 'bg-rose-50 text-rose-600 dark:bg-rose-500/15 dark:text-rose-400'
                    : 'bg-brand-blush text-brand-pink dark:bg-brand-pink/20'
                }`}
              >
                <FontAwesomeIcon icon={faTriangleExclamation} />
              </div>
              <div className="flex-1">
                <h3 className="font-heading font-bold text-lg text-ink dark:text-ink-dark">{title}</h3>
                <p className="text-sm text-ink-muted dark:text-ink-darkMuted mt-1.5 leading-relaxed">
                  {message}
                </p>
              </div>
            </div>

            <div className="flex items-center justify-end gap-2.5 mt-6">
              <button type="button" onClick={onCancel} className="btn-outline py-2 px-4">
                {cancelLabel}
              </button>
              <button
                type="button"
                onClick={onConfirm}
                className={`rounded-2xl px-5 py-2.5 text-sm font-semibold text-white transition-all active:scale-[0.98] ${
                  danger ? 'bg-rose-600 hover:bg-rose-700' : 'bg-brand-pink hover:bg-brand-deep'
                }`}
              >
                {confirmLabel}
              </button>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
