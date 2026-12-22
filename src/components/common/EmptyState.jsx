import { Link } from 'react-router-dom';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';

export default function EmptyState({ icon, title, description, actionLabel, actionTo, onAction }) {
  return (
    <div className="boutique-card p-10 sm:p-14 text-center flex flex-col items-center justify-center max-w-lg mx-auto">
      <div className="w-20 h-20 rounded-3xl bg-brand-blush/80 dark:bg-surface-darkElevated text-brand-pink dark:text-brand-rose flex items-center justify-center text-3xl mb-5">
        <FontAwesomeIcon icon={icon} />
      </div>
      <h3 className="font-heading font-bold text-xl text-ink dark:text-ink-dark">{title}</h3>
      <p className="text-sm text-ink-muted dark:text-ink-darkMuted mt-2 leading-relaxed max-w-sm">
        {description}
      </p>
      {actionLabel && actionTo && (
        <Link to={actionTo} className="btn-primary mt-6">
          {actionLabel}
        </Link>
      )}
      {actionLabel && !actionTo && onAction && (
        <button type="button" onClick={onAction} className="btn-primary mt-6">
          {actionLabel}
        </button>
      )}
    </div>
  );
}
