import { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { authApi } from '../../services/api';
import { useLanguage } from '../../context/LanguageContext';
import { useToast } from '../../context/ToastContext';
import SeoManager from '../../components/common/SeoManager';

export default function ResetPasswordPage() {
  const [searchParams] = useSearchParams();
  const token = searchParams.get('token') || '';
  const { lang } = useLanguage();
  const { showToast } = useToast();
  const navigate = useNavigate();
  const isAr = lang === 'ar';

  const [newPassword, setNewPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      await authApi.resetPassword(token, newPassword);
      showToast(isAr ? 'تم تحديث كلمة المرور بنجاح.' : 'Password updated.', 'success');
      navigate('/account');
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="boutique-container py-16 max-w-md">
      <SeoManager noindex />
      <div className="boutique-card p-6 sm:p-8 space-y-5">
        <h1 className="font-heading font-extrabold text-xl text-center">
          {isAr ? 'إعادة تعيين كلمة المرور' : 'Reset Password'}
        </h1>
        {!token ? (
          <p className="text-xs text-rose-600 text-center">
            {isAr ? 'رابط إعادة التعيين غير مكتمل.' : 'Missing reset token.'}
          </p>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            <input
              required
              type="password"
              minLength={8}
              dir="ltr"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              placeholder={isAr ? 'كلمة المرور الجديدة (8 أحرف + رقم)' : 'New password'}
              className="boutique-input"
            />
            {error && <p className="text-xs text-rose-600">{error}</p>}
            <button type="submit" disabled={busy} className="btn-primary w-full py-3">
              {busy ? '...' : isAr ? 'حفظ كلمة المرور' : 'Save Password'}
            </button>
          </form>
        )}
        <div className="text-center">
          <Link to="/account" className="text-xs font-semibold text-brand-deep hover:underline">
            {isAr ? 'العودة لتسجيل الدخول' : 'Back to Sign In'}
          </Link>
        </div>
      </div>
    </div>
  );
}
