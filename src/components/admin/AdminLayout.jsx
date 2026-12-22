import { useState, useRef, useEffect } from 'react';
import { Link, NavLink, Navigate, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import {
  faArrowRightFromBracket,
  faBars,
  faBell,
  faBox,
  faChartLine,
  faCheckDouble,
  faClipboardList,
  faFlask,
  faGear,
  faImages,
  faChevronLeft,
  faChevronRight,
  faStore,
  faTicket,
  faTriangleExclamation,
  faUsers,
  faXmark,
} from '@fortawesome/free-solid-svg-icons';
import { useStore } from '../../context/StoreContext';
import BrandLogo from '../common/BrandLogo';
import { ThemeToggle, SoundToggle } from '../common/ThemeSoundControls';
import { timeAgoArabic } from '../../utils/formatters';

const NAV_ITEMS = [
  { group: 'الرئيسية', to: '/admin', label: 'نظرة عامة والإحصائيات', icon: faChartLine, end: true },
  { group: 'إدارة المتجر', to: '/admin/products', label: 'المنتجات والمخزون', icon: faBox },
  { group: 'إدارة المتجر', to: '/admin/orders', label: 'إدارة الطلبات', icon: faClipboardList },
  { group: 'إدارة المتجر', to: '/admin/coupons', label: 'إدارة الكوبونات', icon: faTicket },
  { group: 'العملاء والمحتوى', to: '/admin/customers', label: 'إدارة العملاء', icon: faUsers },
  { group: 'العملاء والمحتوى', to: '/admin/reviews', label: 'آراء العملاء', icon: faImages },
  { group: 'النظام', to: '/admin/notifications', label: 'الإشعارات والتنبيهات', icon: faBell },
  { group: 'النظام', to: '/admin/settings', label: 'إعدادات المتجر والنسخ', icon: faGear },
];

export default function AdminLayout() {
  const {
    adminSession,
    adminLogout,
    notifications,
    unreadNotificationCount,
    markNotificationRead,
    markAllNotificationsRead,
    simulateIncomingOrder,
  } = useStore();

  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(() => {
    try { return localStorage.getItem('bambino_admin_sidebar_collapsed') === '1'; } catch { return false; }
  });
  const [notifOpen, setNotifOpen] = useState(false);
  const notifRef = useRef(null);
  const mobileMenuButtonRef = useRef(null);
  const mobileDrawerRef = useRef(null);
  const location = useLocation();
  const navigate = useNavigate();

  useEffect(() => {
    setSidebarOpen(false);
    setNotifOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    const handleClickOutside = (e) => {
      if (notifRef.current && !notifRef.current.contains(e.target)) {
        setNotifOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  useEffect(() => {
    if (!sidebarOpen) return undefined;
    const previousFocus = document.activeElement;
    const focusable = mobileDrawerRef.current?.querySelector('a, button');
    focusable?.focus();
    const onKeyDown = (event) => {
      if (event.key === 'Escape') {
        setSidebarOpen(false);
        mobileMenuButtonRef.current?.focus();
        return;
      }
      if (event.key === 'Tab' && mobileDrawerRef.current) {
        const items = Array.from(mobileDrawerRef.current.querySelectorAll('a[href], button:not([disabled])')).filter((item) => item.getClientRects().length > 0);
        if (!items.length) return;
        const first = items[0];
        const last = items[items.length - 1];
        if (event.shiftKey && document.activeElement === first) {
          event.preventDefault();
          last.focus();
        } else if (!event.shiftKey && document.activeElement === last) {
          event.preventDefault();
          first.focus();
        }
      }
    };
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('keydown', onKeyDown);
      if (previousFocus && typeof previousFocus.focus === 'function') previousFocus.focus();
    };
  }, [sidebarOpen]);

  if (!adminSession) {
    return <Navigate to="/admin/login" replace />;
  }

  const currentTitle =
    NAV_ITEMS.find((i) =>
      i.end ? location.pathname === i.to : location.pathname.startsWith(i.to)
    )?.label || 'لوحة الإدارة';

  const SidebarContent = ({ isCollapsed = collapsed } = {}) => (
    <div className="h-full flex flex-col bg-white dark:bg-surface-darkCard text-ink dark:text-ink-dark border-l border-[#efe3e6] dark:border-white/10 rounded-r-[1.6rem] shadow-xl overflow-hidden">
      <div className={`p-3.5 min-h-[76px] flex items-center ${isCollapsed ? "justify-center" : "justify-between"} border-b border-[#efe3e6] dark:border-white/10`}>
        {!isCollapsed && (
          <Link to="/admin" aria-label="Bambino لوحة الإدارة">
            <BrandLogo />
          </Link>
        )}
        <button
          type="button"
          onClick={() => setCollapsed((value) => {
            const next = !value;
            try { localStorage.setItem('bambino_admin_sidebar_collapsed', next ? '1' : '0'); } catch {}
            return next;
          })}
          className="hidden lg:flex w-11 h-11 rounded-full border-2 border-brand-rose/60 bg-brand-blush text-brand-deep dark:border-white/25 dark:bg-white/10 dark:text-white items-center justify-center hover:text-white hover:bg-[#ff4fa3] hover:border-[#ff4fa3]/70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#ff8fc4] transition-all shadow-md"
          aria-label={isCollapsed ? 'توسيع القائمة' : 'تصغير القائمة'}
          title={isCollapsed ? 'توسيع القائمة' : 'تصغير القائمة'}
          aria-expanded={!isCollapsed}
        >
          <FontAwesomeIcon icon={isCollapsed ? faChevronLeft : faChevronRight} />
        </button>
        <button
          type="button"
          onClick={() => setSidebarOpen(false)}
          className="lg:hidden w-10 h-10 rounded-xl bg-brand-blush/60 dark:bg-surface-darkElevated flex items-center justify-center"
        >
          <FontAwesomeIcon icon={faXmark} />
        </button>
      </div>

      <nav className={`flex-1 p-3 space-y-2 overflow-y-auto ${isCollapsed ? "px-2" : "p-4"}`}>
        {NAV_ITEMS.map((item, index) => (
          <div key={item.to}>
            {!isCollapsed && (index === 0 || NAV_ITEMS[index - 1].group !== item.group) && (
              <p className={`px-3 ${index === 0 ? 'pt-1' : 'pt-5'} pb-2 text-[10px] font-semibold tracking-wide text-ink-muted dark:text-ink-darkMuted`}>{item.group}</p>
            )}
            <NavLink
              to={item.to}
              end={item.end}
              title={isCollapsed ? item.label : undefined}
              aria-label={item.label}
              className={({ isActive }) =>
                `relative flex items-center ${isCollapsed ? 'justify-center px-2' : 'justify-between px-4'} gap-3 py-3 rounded-xl text-sm font-medium transition-all ${
                  isActive
                    ? 'bg-[#fff0f7] text-[#c21872] border-r-[3px] border-[#ff4fa3] dark:bg-[#30223a] dark:text-[#ff8fc4] dark:border-[#ff4fa3] font-semibold shadow-[inset_0_0_18px_rgba(255,79,163,0.08)]'
                    : 'text-ink/80 dark:text-white/80 hover:bg-brand-blush/50 dark:hover:bg-white/5 hover:text-brand-deep dark:hover:text-white'
                }`
              }
            >
              <span className={`flex items-center ${isCollapsed ? 'justify-center' : 'gap-3'}`}>
                <FontAwesomeIcon icon={item.icon} className="w-4 text-[15px]" />
                {!isCollapsed && <span>{item.label}</span>}
              </span>
              {item.to === '/admin/notifications' && unreadNotificationCount > 0 && (
                <span className="min-w-[22px] h-5 px-1.5 rounded-full bg-amber-400 text-ink text-[11px] font-bold flex items-center justify-center tabular-nums">
                  {unreadNotificationCount}
                </span>
              )}
            </NavLink>
          </div>
        ))}

        {/* Simulator shortcut for easy testing */}
        <div className="pt-5 mt-5 border-t border-[#efe3e6] dark:border-white/10">
          <button
            type="button"
            onClick={() => simulateIncomingOrder()}
            className="w-full flex items-center justify-center gap-2 rounded-xl border border-dashed border-[#e7cbd8] bg-brand-blush/30 text-ink/80 dark:border-white/20 dark:bg-white/5 dark:text-white/80 py-2.5 px-3 text-xs font-semibold hover:bg-white/10 transition-colors"
          >
            <FontAwesomeIcon icon={faFlask} />
            {!isCollapsed && <span>محاكاة طلب جديد (اختبار الصوت)</span>}
          </button>
        </div>
      </nav>

      <div className={`p-3 border-t border-[#efe3e6] dark:border-white/10 space-y-2 ${isCollapsed ? "px-2" : ""}`}>
        <Link
          to="/"
          title={isCollapsed ? 'العودة للمتجر' : undefined}
          aria-label="العودة للمتجر"
          className="w-full flex items-center justify-center gap-2 rounded-xl py-2.5 text-sm font-medium text-ink/75 dark:text-white/75 hover:bg-brand-blush/50 dark:hover:bg-white/5 hover:text-brand-deep dark:hover:text-white transition-colors"
        >
          <FontAwesomeIcon icon={faStore} />
          {!isCollapsed && <span>العودة للمتجر</span>}
        </Link>
        <button
          type="button"
          title={isCollapsed ? 'تسجيل الخروج' : undefined}
          aria-label="تسجيل الخروج"
          onClick={() => {
            adminLogout();
            navigate('/');
          }}
          className="w-full flex items-center justify-center gap-2 rounded-xl py-2.5 text-sm font-medium text-rose-600 dark:text-rose-300 hover:bg-rose-500/10 transition-colors"
        >
          <FontAwesomeIcon icon={faArrowRightFromBracket} />
          {!isCollapsed && <span>تسجيل الخروج</span>}
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen flex bg-[#F8F4F5] dark:bg-surface-darkBg text-ink dark:text-ink-dark">
      {/* Desktop Sidebar */}
      <aside className={`hidden lg:block ${collapsed ? "w-[76px]" : "w-72"} shrink-0 sticky top-0 h-screen transition-[width] duration-300`}>
        <SidebarContent />
      </aside>

      {/* Mobile Sidebar Drawer */}
      <AnimatePresence>
        {sidebarOpen && (
          <div className="fixed inset-0 z-[80] lg:hidden" role="presentation">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setSidebarOpen(false)}
              className="absolute inset-0 bg-black/50 backdrop-blur-sm"
            />
            <motion.div
              initial={{ x: '100%' }}
              animate={{ x: 0 }}
              exit={{ x: '100%' }}
              transition={{ type: 'spring', damping: 30, stiffness: 300 }}
              className="absolute top-0 right-0 bottom-0 w-72 max-w-[85vw] shadow-2xl" ref={mobileDrawerRef} role="dialog" aria-modal="true" aria-label="قائمة إدارة Bambino"
            >
              <SidebarContent isCollapsed={false} />
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Main Content */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Topbar */}
        <header className="sticky top-0 z-40 h-16 px-4 sm:px-6 lg:px-8 bg-white/90 dark:bg-surface-darkCard/90 backdrop-blur-lg border-b border-[#efe3e6] dark:border-[#3d2e36] flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              ref={mobileMenuButtonRef}
              onClick={() => setSidebarOpen(true)}
              className="lg:hidden w-10 h-10 rounded-xl border border-[#efe3e6] dark:border-[#3d2e36] flex items-center justify-center"
              aria-label="فتح القائمة"
            >
              <FontAwesomeIcon icon={faBars} className="text-[15px]" />
            </button>
            <div className="min-w-0">
              <p className="text-[11px] text-ink-muted dark:text-ink-darkMuted truncate">
                لوحة الإدارة / {currentTitle}
              </p>
              <h1 className="font-heading font-bold text-base sm:text-lg text-ink dark:text-ink-dark truncate">
                {currentTitle}
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <SoundToggle />
            <ThemeToggle />

            {/* Notification Bell Dropdown */}
            <div className="relative" ref={notifRef}>
              <button
                type="button"
                onClick={() => setNotifOpen((o) => !o)}
                className="relative w-10 h-10 rounded-xl border border-[#efe3e6] dark:border-[#3d2e36] bg-white dark:bg-surface-darkElevated text-ink dark:text-ink-dark hover:border-brand-pink hover:text-brand-pink flex items-center justify-center transition-all"
                aria-label="مركز الإشعارات"
              >
                <FontAwesomeIcon icon={faBell} />
                {unreadNotificationCount > 0 && (
                  <motion.span
                    key={unreadNotificationCount}
                    initial={{ scale: 0.5 }}
                    animate={{ scale: 1 }}
                    className="absolute -top-1.5 -right-1.5 min-w-[20px] h-5 px-1 rounded-full bg-brand-pink text-white text-[11px] font-bold flex items-center justify-center tabular-nums shadow-sm"
                  >
                    {unreadNotificationCount}
                  </motion.span>
                )}
              </button>

              <AnimatePresence>
                {notifOpen && (
                  <motion.div
                    initial={{ opacity: 0, y: 10, scale: 0.97 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, y: 8, scale: 0.97 }}
                    transition={{ duration: 0.18 }}
                    className="absolute left-0 mt-2 w-80 sm:w-96 rounded-3xl bg-white dark:bg-surface-darkCard border border-[#efe3e6] dark:border-[#3d2e36] shadow-2xl overflow-hidden z-50"
                  >
                    <div className="px-4 py-3 border-b border-[#efe3e6] dark:border-[#3d2e36] flex items-center justify-between">
                      <span className="font-heading font-bold text-sm">
                        الإشعارات ({unreadNotificationCount} غير مقروء)
                      </span>
                      {unreadNotificationCount > 0 && (
                        <button
                          type="button"
                          onClick={markAllNotificationsRead}
                          className="text-[11px] font-semibold text-brand-pink hover:underline flex items-center gap-1"
                        >
                          <FontAwesomeIcon icon={faCheckDouble} />
                          <span>تحديد الكل كمقروء</span>
                        </button>
                      )}
                    </div>

                    <div className="max-h-80 overflow-y-auto divide-y divide-[#f2e8eb] dark:divide-[#382a32]">
                      {notifications.length === 0 ? (
                        <p className="p-6 text-center text-xs text-ink-muted">لا توجد إشعارات حالياً.</p>
                      ) : (
                        notifications.slice(0, 6).map((n) => (
                          <button
                            key={n.id}
                            type="button"
                            onClick={() => {
                              markNotificationRead(n.id);
                              setNotifOpen(false);
                              if (n.orderId) navigate(`/admin/orders?search=${n.orderId}`);
                              else navigate('/admin/notifications');
                            }}
                            className={`w-full text-right p-3.5 flex items-start gap-3 hover:bg-brand-blush/30 dark:hover:bg-surface-darkElevated/60 transition-colors ${
                              !n.read ? 'bg-brand-blush/25 dark:bg-brand-pink/10' : ''
                            }`}
                          >
                            <span
                              className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 text-sm ${
                                n.type === 'stock_alert'
                                  ? 'bg-amber-100 text-amber-600 dark:bg-amber-500/20 dark:text-amber-400'
                                  : 'bg-brand-blush text-brand-pink dark:bg-brand-pink/20 dark:text-brand-rose'
                              }`}
                            >
                              <FontAwesomeIcon
                                icon={n.type === 'stock_alert' ? faTriangleExclamation : faClipboardList}
                              />
                            </span>
                            <div className="flex-1 min-w-0">
                              <div className="flex items-center justify-between gap-2">
                                <p className="text-xs font-bold text-ink dark:text-ink-dark truncate">
                                  {n.title}
                                </p>
                                {!n.read && <span className="w-2 h-2 rounded-full bg-brand-pink shrink-0" />}
                              </div>
                              <p className="text-xs text-ink-muted dark:text-ink-darkMuted mt-0.5 line-clamp-2">
                                {n.message}
                              </p>
                              <p className="text-[10px] text-ink-muted/80 mt-1">{timeAgoArabic(n.createdAt)}</p>
                            </div>
                          </button>
                        ))
                      )}
                    </div>

                    <Link
                      to="/admin/notifications"
                      className="block text-center py-2.5 text-xs font-semibold text-brand-pink hover:bg-brand-blush/40 border-t border-[#efe3e6] dark:border-[#3d2e36]"
                    >
                      عرض كل الإشعارات
                    </Link>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>

            <div className="hidden sm:flex items-center gap-2 pr-2 border-r border-[#efe3e6] dark:border-[#3d2e36]">
              <span className="w-9 h-9 rounded-xl bg-brand-blush dark:bg-brand-pink/20 text-brand-deep dark:text-brand-rose font-heading font-bold flex items-center justify-center">
                A
              </span>
              <div className="leading-tight hidden md:block">
                <p className="text-xs font-bold text-ink dark:text-ink-dark">Admin</p>
                <p className="text-[10px] text-ink-muted">حساب تجريبي</p>
              </div>
            </div>
          </div>
        </header>

        {/* Page Body */}
        <main className="flex-1 px-3 pt-7 pb-5 sm:px-6 sm:pt-8 sm:pb-6 lg:px-8 lg:pt-9 lg:pb-8 max-w-[1600px] w-full mx-auto min-w-0">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
