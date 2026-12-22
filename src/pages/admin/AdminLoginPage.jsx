import { useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import {
  faArrowRight,
  faEye,
  faEyeSlash,
  faLock,
  faRightToBracket,
  faUser,
} from '@fortawesome/free-solid-svg-icons';
import { useStore } from '../../context/StoreContext';
import { useLanguage } from '../../context/LanguageContext';
import BrandLogo from '../../components/common/BrandLogo';
import SeoManager from '../../components/common/SeoManager';
import { ThemeToggle } from '../../components/common/ThemeSoundControls';
import LanguageSwitcher from '../../components/common/LanguageSwitcher';

/**
 * Real backend Admin & Staff Login page (JWT + HttpOnly refresh cookie).
 * Credentials are NEVER hardcoded or displayed in the UI.
 */
export default function AdminLoginPage() {
  const { adminSession, adminLogin } = useStore();
  const { lang } = useLanguage();
  const isAr = lang === 'ar';
  const navigate = useNavigate();

  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPass, setShowPass] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  if (adminSession) {
    return <Navigate to="/admin" replace />;
  }

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    if (!username.trim() || !password) {
      setError(isAr ? 'يرجى إدخال اسم المستخدم وكلمة المرور.' : 'Please enter username and password.');
      return;
    }
    setLoading(true);
    const res = await adminLogin(username.trim(), password);
    setLoading(false);
    if (res.ok) {
      navigate('/admin', { replace: true });
    } else {
      setError(res.error || (isAr ? 'بيانات الدخول غير صحيحة.' : 'Invalid credentials.'));
    }
  };

  return (
    <div className="min-h-screen flex flex-col justify-center items-center p-4 bg-bambino-soft dark:bg-none dark:bg-surface-darkBg relative">
      <SeoManager noindex />

      <div className="absolute top-5 end-5 flex items-center gap-2">
        <LanguageSwitcher />
        <ThemeToggle />
      </div>

      <motion.div
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        className="w-full max-w-md boutique-card p-7 sm:p-9 space-y-6"
      >
        <div className="flex flex-col items-center text-center gap-3">
          <BrandLogo size="lg" />
          <div className="mt-1">
            <h1 className="font-heading font-extrabold text-2xl text-ink dark:text-ink-dark">
              {isAr ? 'لوحة إدارة Bambino' : 'Bambino Admin Login'}
            </h1>
            <p className="text-sm text-ink-muted dark:text-ink-darkMuted mt-1">
              {isAr ? 'سجّل الدخول لإدارة المنتجات والطلبات والإعدادات.' : 'Sign in to manage products, orders, and settings.'}
            </p>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label htmlFor="admin-user" className="boutique-label">
              {isAr ? 'اسم المستخدم أو البريد الإلكتروني' : 'Username or Email'}
            </label>
            <div className="relative">
              <FontAwesomeIcon
                icon={faUser}
                className="absolute start-4 top-1/2 -translate-y-1/2 text-ink-muted text-sm"
              />
              <input
                id="admin-user"
                type="text"
                autoComplete="username"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                className="boutique-input ps-11"
                placeholder="admin"
              />
            </div>
          </div>

          <div>
            <label htmlFor="admin-pass" className="boutique-label">
              {isAr ? 'كلمة المرور' : 'Password'}
            </label>
            <div className="relative">
              <FontAwesomeIcon
                icon={faLock}
                className="absolute start-4 top-1/2 -translate-y-1/2 text-ink-muted text-sm"
              />
              <input
                id="admin-pass"
                type={showPass ? 'text' : 'password'}
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="boutique-input ps-11 pe-11"
                placeholder="••••••••"
              />
              <button
                type="button"
                onClick={() => setShowPass((s) => !s)}
                className="absolute end-3.5 top-1/2 -translate-y-1/2 text-ink-muted hover:text-brand-deep p-1"
                aria-label={showPass ? 'Hide password' : 'Show password'}
              >
                <FontAwesomeIcon icon={showPass ? faEyeSlash : faEye} />
              </button>
            </div>
          </div>

          {error && (
            <p className="text-xs font-medium text-rose-600 dark:text-rose-400 bg-rose-50 dark:bg-rose-500/15 px-3.5 py-2.5 rounded-xl">
              {error}
            </p>
          )}

          <button type="submit" disabled={loading} className="btn-primary w-full py-3.5 text-base">
            <FontAwesomeIcon icon={faRightToBracket} />
            <span>{isAr ? 'دخول' : 'Sign In'}</span>
          </button>
        </form>

        <div className="text-center pt-1">
          <Link
            to="/"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-ink-muted hover:text-brand-deep transition-colors"
          >
            <FontAwesomeIcon icon={faArrowRight} className={isAr ? '' : 'rotate-180'} />
            <span>{isAr ? 'العودة للمتجر' : 'Back to Store'}</span>
          </Link>
        </div>
      </motion.div>
    </div>
  );
}
