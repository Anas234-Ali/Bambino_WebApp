import { useState } from 'react';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { faCheckCircle, faTag, faXmark } from '@fortawesome/free-solid-svg-icons';
import { useStore } from '../../context/StoreContext';
import { formatPrice } from '../../utils/formatters';

export default function CouponBox({ customerPhone = '', compact = false }) {
  const { cartSummary, applyCoupon, removeCoupon } = useStore();
  const [codeInput, setCodeInput] = useState('');
  const [error, setError] = useState('');
  const [checking, setChecking] = useState(false);

  const applied = cartSummary.appliedCoupon;

  const handleApply = async (e) => {
    e?.preventDefault();
    setError('');
    setChecking(true);
    const res = await applyCoupon(codeInput, customerPhone);
    setChecking(false);
    if (!res.ok) {
      setError(res.error);
      return;
    }
    setCodeInput('');
  };

  if (applied) {
    return (
      <div className="rounded-2xl bg-emerald-50 dark:bg-emerald-500/15 border border-emerald-200 dark:border-emerald-500/30 p-3.5 flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 min-w-0">
          <span className="w-8 h-8 rounded-xl bg-emerald-100 dark:bg-emerald-500/25 text-emerald-700 dark:text-emerald-300 flex items-center justify-center shrink-0">
            <FontAwesomeIcon icon={faCheckCircle} />
          </span>
          <div className="min-w-0">
            <p className="text-xs font-bold text-emerald-900 dark:text-emerald-200 flex items-center gap-1.5">
              <span>{applied.code}</span>
              <span className="text-[10px] font-medium opacity-80">• مطبّق</span>
            </p>
            <p className="text-[11px] text-emerald-800/80 dark:text-emerald-300/80 tabular-nums">
              تم خصم {formatPrice(cartSummary.couponDiscount)}
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => removeCoupon()}
          className="text-xs font-semibold text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-500/15 px-2.5 py-1.5 rounded-xl transition-colors flex items-center gap-1 shrink-0"
          aria-label="إزالة الكوبون"
        >
          <FontAwesomeIcon icon={faXmark} />
          <span>إزالة</span>
        </button>
      </div>
    );
  }

  return (
    <div className={compact ? 'space-y-2' : 'space-y-2.5'}>
      <label className="text-xs font-semibold text-ink dark:text-ink-dark flex items-center gap-1.5">
        <FontAwesomeIcon icon={faTag} className="text-brand-pink" />
        <span>هل لديكِ كود خصم؟</span>
      </label>
      <div className="flex items-center gap-2">
        <input
          type="text"
          dir="ltr"
          value={codeInput}
          onChange={(e) => {
            setCodeInput(e.target.value.toUpperCase());
            if (error) setError('');
          }}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault();
              handleApply();
            }
          }}
          placeholder="WELCOME10"
          className="boutique-input py-2.5 text-sm uppercase tracking-wider text-right flex-1"
          aria-label="كود الكوبون"
        />
        <button
          type="button"
          disabled={checking}
          onClick={handleApply}
          className="btn-secondary py-2.5 px-4 text-xs sm:text-sm shrink-0 disabled:opacity-60"
        >
          {checking ? '...' : 'تطبيق'}
        </button>
      </div>
      {error && (
        <p className="text-xs text-rose-600 dark:text-rose-400 leading-relaxed">{error}</p>
      )}
    </div>
  );
}
