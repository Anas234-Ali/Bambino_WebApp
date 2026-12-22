import { useNavigate } from 'react-router-dom';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import {
  faBell,
  faCheckDouble,
  faClipboardList,
  faFlask,
  faTrash,
  faTriangleExclamation,
  faVolumeHigh,
} from '@fortawesome/free-solid-svg-icons';
import { useStore } from '../../context/StoreContext';
import { useSound } from '../../context/SoundContext';
import { timeAgoArabic } from '../../utils/formatters';

export default function AdminNotificationsPage() {
  const {
    notifications,
    unreadNotificationCount,
    markNotificationRead,
    markAllNotificationsRead,
    clearNotifications,
    simulateIncomingOrder,
  } = useStore();
  const { soundEnabled, toggleSound, playSound } = useSound();
  const navigate = useNavigate();

  return (
    <div className="space-y-6 max-w-4xl">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-heading font-extrabold text-2xl">
            مركز الإشعارات ({unreadNotificationCount} غير مقروء)
          </h2>
          <p className="text-xs text-ink-muted mt-0.5">
            تصلك التنبيهات الداخلية مع صوت فوري عند إنشاء طلب جديد.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => simulateIncomingOrder()}
            className="btn-primary py-2 px-4 text-xs"
          >
            <FontAwesomeIcon icon={faFlask} />
            <span>محاكاة طلب جديد</span>
          </button>
          <button
            type="button"
            onClick={markAllNotificationsRead}
            className="btn-secondary py-2 px-4 text-xs"
          >
            <FontAwesomeIcon icon={faCheckDouble} />
            <span>قراءة الكل</span>
          </button>
          <button
            type="button"
            onClick={clearNotifications}
            className="btn-outline py-2 px-4 text-xs text-rose-600 border-rose-200 hover:bg-rose-50"
          >
            <FontAwesomeIcon icon={faTrash} />
            <span>مسح الكل</span>
          </button>
        </div>
      </div>

      {/* Sound Settings Card */}
      <div className="boutique-card p-5 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <span className="w-11 h-11 rounded-2xl bg-brand-blush dark:bg-brand-pink/20 text-brand-pink flex items-center justify-center text-lg">
            <FontAwesomeIcon icon={faVolumeHigh} />
          </span>
          <div>
            <p className="font-heading font-bold text-sm">إعدادات أصوات الإشعارات</p>
            <p className="text-xs text-ink-muted">الحالة الحالية: {soundEnabled ? 'مفعّل' : 'مكتوم'}</p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => playSound('notification', true)}
            className="btn-outline py-2 px-4 text-xs"
          >
            معاينة الصوت
          </button>
          <button
            type="button"
            onClick={toggleSound}
            className={`rounded-2xl px-4 py-2 text-xs font-semibold transition-all ${
              soundEnabled
                ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-300'
                : 'bg-gray-100 text-gray-600 dark:bg-surface-darkElevated dark:text-ink-darkMuted'
            }`}
          >
            {soundEnabled ? 'كتم الصوت' : 'تفعيل الصوت'}
          </button>
        </div>
      </div>

      {/* Notifications Feed */}
      <div className="space-y-3">
        {notifications.length === 0 ? (
          <div className="boutique-card p-12 text-center text-ink-muted">
            <FontAwesomeIcon icon={faBell} className="text-3xl mb-3 opacity-40" />
            <p className="text-sm">لا توجد إشعارات حالياً.</p>
          </div>
        ) : (
          notifications.map((n) => (
            <button
              key={n.id}
              type="button"
              onClick={() => {
                markNotificationRead(n.id);
                if (n.orderId) navigate(`/admin/orders?search=${n.orderId}`);
              }}
              className={`w-full text-right boutique-card p-5 flex items-start gap-4 hover:shadow-boutiqueHover transition-all ${
                !n.read ? 'border-brand-rose dark:border-brand-pink/50 bg-brand-blush/25 dark:bg-brand-pink/10' : ''
              }`}
            >
              <span
                className={`w-11 h-11 rounded-2xl flex items-center justify-center shrink-0 text-base ${
                  n.type === 'stock_alert'
                    ? 'bg-amber-100 text-amber-600 dark:bg-amber-500/20 dark:text-amber-400'
                    : 'bg-brand-blush text-brand-pink dark:bg-brand-pink/20 dark:text-brand-rose'
                }`}
              >
                <FontAwesomeIcon icon={n.type === 'stock_alert' ? faTriangleExclamation : faClipboardList} />
              </span>
              <div className="flex-1 min-w-0">
                <div className="flex items-center justify-between gap-2">
                  <p className="font-heading font-bold text-base text-ink dark:text-ink-dark">{n.title}</p>
                  {!n.read && (
                    <span className="text-[11px] font-bold bg-brand-pink text-white px-2.5 py-0.5 rounded-full">
                      جديد
                    </span>
                  )}
                </div>
                <p className="text-sm text-ink-soft dark:text-ink-darkMuted mt-1">{n.message}</p>
                <p className="text-xs text-ink-muted mt-1.5">{timeAgoArabic(n.createdAt)}</p>
              </div>
            </button>
          ))
        )}
      </div>
    </div>
  );
}
