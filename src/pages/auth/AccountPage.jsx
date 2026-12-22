import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import {
  faArrowRightFromBracket,
  faKey,
  faLocationDot,
  faPlus,
  faShieldHalved,
  faTrash,
  faUser,
} from '@fortawesome/free-solid-svg-icons';
import { useAuth } from '../../context/AuthContext';
import { useLanguage } from '../../context/LanguageContext';
import { useToast } from '../../context/ToastContext';
import { authApi, userApi } from '../../services/api';
import SeoManager from '../../components/common/SeoManager';

const EGYPT_GOVERNORATES = [
  'القاهرة', 'الجيزة', 'الإسكندرية', 'الدقهلية', 'الشرقية', 'الغربية',
  'المنوفية', 'القليوبية', 'البحيرة', 'كفر الشيخ', 'دمياط', 'بورسعيد',
  'الإسماعيلية', 'السويس', 'الفيوم', 'بني سويف', 'المنيا', 'أسيوط',
  'سوهاج', 'قنا', 'الأقصر', 'أسوان', 'البحر الأحمر', 'مطروح',
  'شمال سيناء', 'جنوب سيناء', 'الوادي الجديد',
];

export default function AccountPage() {
  const { user, isAuthenticated, login, register, logout, logoutAll, refreshUser } = useAuth();
  const { lang } = useLanguage();
  const { showToast } = useToast();
  const isAr = lang === 'ar';
  const navigate = useNavigate();

  // Auth form state
  const [authTab, setAuthTab] = useState('login'); // 'login' | 'register' | 'forgot'
  const [authBusy, setAuthBusy] = useState(false);
  const [authError, setAuthError] = useState('');
  const [authMsg, setAuthMsg] = useState('');
  const [loginForm, setLoginForm] = useState({ identifier: '', password: '' });
  const [regForm, setRegForm] = useState({ fullName: '', email: '', phone: '', password: '' });
  const [forgotEmail, setForgotEmail] = useState('');

  // Authenticated profile state
  const [profileTab, setProfileTab] = useState('profile'); // 'profile' | 'addresses' | 'security'
  const [profileForm, setProfileForm] = useState({ fullName: '', phone: '' });
  const [addresses, setAddresses] = useState([]);
  const [sessions, setSessions] = useState([]);
  const [addrForm, setAddrForm] = useState({
    label: 'المنزل',
    recipientName: '',
    phone: '',
    governorate: 'القاهرة',
    area: '',
    streetAddress: '',
    isDefault: true,
  });
  const [passForm, setPassForm] = useState({ currentPassword: '', newPassword: '' });

  useEffect(() => {
    if (!isAuthenticated || !user) return;
    setProfileForm({ fullName: user.fullName || '', phone: user.phone || '' });
    userApi.listAddresses().then((r) => setAddresses(Array.isArray(r?.data) ? r.data : [])).catch(() => {});
    userApi.listSessions().then((r) => setSessions(Array.isArray(r?.data) ? r.data : [])).catch(() => {});
  }, [isAuthenticated, user]);

  const handleLogin = async (e) => {
    e.preventDefault();
    setAuthError('');
    setAuthBusy(true);
    try {
      const logged = await login(loginForm.identifier, loginForm.password);
      showToast(isAr ? `أهلاً بك يا ${logged.fullName}` : `Welcome back, ${logged.fullName}`, 'success');
      if (['admin', 'staff'].includes(logged.role)) navigate('/admin');
    } catch (err) {
      setAuthError(err.message);
    } finally {
      setAuthBusy(false);
    }
  };

  const handleRegister = async (e) => {
    e.preventDefault();
    setAuthError('');
    setAuthBusy(true);
    try {
      const created = await register(regForm);
      showToast(isAr ? `تم إنشاء حسابك بنجاح، أهلاً ${created.fullName}` : 'Account created!', 'success');
    } catch (err) {
      setAuthError(err.message);
    } finally {
      setAuthBusy(false);
    }
  };

  const handleForgot = async (e) => {
    e.preventDefault();
    setAuthError('');
    setAuthMsg('');
    setAuthBusy(true);
    try {
      const res = await authApi.forgotPassword(forgotEmail);
      setAuthMsg(res?.message || (isAr ? 'تم إرسال طلب إعادة التعيين.' : 'Reset request processed.'));
    } catch (err) {
      setAuthError(err.message);
    } finally {
      setAuthBusy(false);
    }
  };

  const handleUpdateProfile = async (e) => {
    e.preventDefault();
    try {
      await userApi.updateProfile(profileForm);
      await refreshUser();
      showToast(isAr ? 'تم تحديث بيانات الحساب' : 'Profile updated', 'success');
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const handleAddAddress = async (e) => {
    e.preventDefault();
    try {
      const res = await userApi.createAddress(addrForm);
      if (res?.data) {
        const list = await userApi.listAddresses();
        setAddresses(Array.isArray(list?.data) ? list.data : []);
        setAddrForm({ label: 'المنزل', recipientName: '', phone: '', governorate: 'القاهرة', area: '', streetAddress: '', isDefault: false });
        showToast(isAr ? 'تمت إضافة العنوان' : 'Address added', 'success');
      }
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const handleDeleteAddress = async (id) => {
    try {
      await userApi.deleteAddress(id);
      setAddresses((prev) => prev.filter((a) => a.id !== id));
      showToast(isAr ? 'تم حذف العنوان' : 'Address deleted', 'info');
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const handleChangePassword = async (e) => {
    e.preventDefault();
    try {
      await authApi.changePassword(passForm.currentPassword, passForm.newPassword);
      setPassForm({ currentPassword: '', newPassword: '' });
      showToast(isAr ? 'تم تغيير كلمة المرور بنجاح' : 'Password updated', 'success');
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  if (!isAuthenticated) {
    return (
      <div className="boutique-container py-10 sm:py-16 max-w-lg pb-28">
        <SeoManager noindex />
        <div className="boutique-card p-6 sm:p-8 space-y-6">
          <div className="text-center space-y-1">
            <h1 className="font-heading font-extrabold text-2xl text-ink dark:text-ink-dark">
              {isAr ? 'حسابي في Bambino' : 'My Bambino Account'}
            </h1>
            <p className="text-xs sm:text-sm text-ink-muted">
              {isAr ? 'سجّل الدخول لحفظ السلة والمفضلة ومتابعة طلباتك من أي جهاز.' : 'Sign in to sync your cart, wishlist, and orders across devices.'}
            </p>
          </div>

          <div className="flex rounded-2xl bg-brand-blush/50 dark:bg-surface-darkElevated p-1 gap-1">
            {[
              { id: 'login', label: isAr ? 'تسجيل الدخول' : 'Sign In' },
              { id: 'register', label: isAr ? 'حساب جديد' : 'Register' },
              { id: 'forgot', label: isAr ? 'نسيت كلمة المرور' : 'Reset' },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => { setAuthTab(tab.id); setAuthError(''); setAuthMsg(''); }}
                className={`flex-1 py-2 rounded-xl text-xs font-bold transition-all ${
                  authTab === tab.id
                    ? 'bg-white dark:bg-surface-darkCard text-brand-deep dark:text-brand-rose shadow-sm'
                    : 'text-ink-muted hover:text-ink'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {authError && (
            <p className="text-xs font-medium text-rose-600 bg-rose-50 dark:bg-rose-500/15 px-3.5 py-2.5 rounded-xl">
              {authError}
            </p>
          )}
          {authMsg && (
            <p className="text-xs font-medium text-emerald-700 bg-emerald-50 dark:bg-emerald-500/15 px-3.5 py-2.5 rounded-xl">
              {authMsg}
            </p>
          )}

          {authTab === 'login' && (
            <form onSubmit={handleLogin} className="space-y-4">
              <div>
                <label className="boutique-label">{isAr ? 'البريد الإلكتروني أو اسم المستخدم' : 'Email or Username'}</label>
                <input
                  required
                  value={loginForm.identifier}
                  onChange={(e) => setLoginForm({ ...loginForm, identifier: e.target.value })}
                  className="boutique-input"
                  dir="ltr"
                />
              </div>
              <div>
                <label className="boutique-label">{isAr ? 'كلمة المرور' : 'Password'}</label>
                <input
                  required
                  type="password"
                  value={loginForm.password}
                  onChange={(e) => setLoginForm({ ...loginForm, password: e.target.value })}
                  className="boutique-input"
                  dir="ltr"
                />
              </div>
              <button type="submit" disabled={authBusy} className="btn-primary w-full py-3">
                {authBusy ? '...' : isAr ? 'دخول' : 'Sign In'}
              </button>
            </form>
          )}

          {authTab === 'register' && (
            <form onSubmit={handleRegister} className="space-y-3.5">
              <div>
                <label className="boutique-label">{isAr ? 'الاسم بالكامل' : 'Full Name'}</label>
                <input required value={regForm.fullName} onChange={(e) => setRegForm({ ...regForm, fullName: e.target.value })} className="boutique-input" />
              </div>
              <div>
                <label className="boutique-label">{isAr ? 'البريد الإلكتروني' : 'Email'}</label>
                <input required type="email" dir="ltr" value={regForm.email} onChange={(e) => setRegForm({ ...regForm, email: e.target.value })} className="boutique-input" />
              </div>
              <div>
                <label className="boutique-label">{isAr ? 'رقم الموبايل (اختياري)' : 'Phone (Optional)'}</label>
                <input dir="ltr" maxLength={11} placeholder="01XXXXXXXXX" value={regForm.phone} onChange={(e) => setRegForm({ ...regForm, phone: e.target.value.replace(/\D/g, '').slice(0, 11) })} className="boutique-input" />
              </div>
              <div>
                <label className="boutique-label">{isAr ? 'كلمة المرور (8 أحرف وأرقام على الأقل)' : 'Password (min 8 chars + number)'}</label>
                <input required type="password" minLength={8} dir="ltr" value={regForm.password} onChange={(e) => setRegForm({ ...regForm, password: e.target.value })} className="boutique-input" />
              </div>
              <button type="submit" disabled={authBusy} className="btn-primary w-full py-3">
                {authBusy ? '...' : isAr ? 'إنشاء حساب' : 'Create Account'}
              </button>
            </form>
          )}

          {authTab === 'forgot' && (
            <form onSubmit={handleForgot} className="space-y-4">
              <div>
                <label className="boutique-label">{isAr ? 'البريد الإلكتروني المسجل' : 'Registered Email'}</label>
                <input required type="email" dir="ltr" value={forgotEmail} onChange={(e) => setForgotEmail(e.target.value)} className="boutique-input" />
              </div>
              <button type="submit" disabled={authBusy} className="btn-primary w-full py-3">
                {authBusy ? '...' : isAr ? 'إرسال رابط إعادة التعيين' : 'Send Reset Link'}
              </button>
            </form>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="boutique-container py-8 sm:py-12 max-w-4xl space-y-6 pb-28">
      <SeoManager noindex />
      <div className="boutique-card p-5 sm:p-7 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3.5">
          <span className="w-12 h-12 rounded-2xl bg-bambino-signature text-white font-heading font-bold text-lg flex items-center justify-center uppercase">
            {(user.fullName || 'U')[0]}
          </span>
          <div>
            <h1 className="font-heading font-extrabold text-xl text-ink dark:text-ink-dark">{user.fullName}</h1>
            <p className="text-xs text-ink-muted" dir="ltr">{user.email}</p>
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          {['admin', 'staff'].includes(user.role) && (
            <Link to="/admin" className="btn-primary py-2 px-4 text-xs">
              {isAr ? 'لوحة الإدارة' : 'Admin Dashboard'}
            </Link>
          )}
          <Link to="/orders" className="btn-secondary py-2 px-4 text-xs">
            {isAr ? 'طلباتي' : 'My Orders'}
          </Link>
          <button type="button" onClick={async () => { await logout(); navigate('/'); }} className="btn-outline py-2 px-4 text-xs text-rose-600 border-rose-200">
            <FontAwesomeIcon icon={faArrowRightFromBracket} />
            <span>{isAr ? 'خروج' : 'Logout'}</span>
          </button>
        </div>
      </div>

      <div className="flex gap-2 flex-wrap">
        {[
          { id: 'profile', icon: faUser, label: isAr ? 'البيانات الشخصية' : 'Profile' },
          { id: 'addresses', icon: faLocationDot, label: isAr ? 'العناوين المحفوظة' : 'Addresses' },
          { id: 'security', icon: faShieldHalved, label: isAr ? 'الأمان والجلسات' : 'Security & Sessions' },
        ].map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setProfileTab(tab.id)}
            className={`px-4 py-2 rounded-full text-xs font-bold flex items-center gap-2 transition-all ${
              profileTab === tab.id ? 'bg-bambino-signature text-white' : 'boutique-card text-ink-soft hover:text-brand-deep'
            }`}
          >
            <FontAwesomeIcon icon={tab.icon} />
            <span>{tab.label}</span>
          </button>
        ))}
      </div>

      {profileTab === 'profile' && (
        <form onSubmit={handleUpdateProfile} className="boutique-card p-6 space-y-4 max-w-xl">
          <div>
            <label className="boutique-label">{isAr ? 'الاسم بالكامل' : 'Full Name'}</label>
            <input required value={profileForm.fullName} onChange={(e) => setProfileForm({ ...profileForm, fullName: e.target.value })} className="boutique-input" />
          </div>
          <div>
            <label className="boutique-label">{isAr ? 'رقم الموبايل' : 'Phone'}</label>
            <input dir="ltr" maxLength={11} value={profileForm.phone} onChange={(e) => setProfileForm({ ...profileForm, phone: e.target.value.replace(/\D/g, '').slice(0, 11) })} className="boutique-input" />
          </div>
          <button type="submit" className="btn-primary">{isAr ? 'حفظ التعديلات' : 'Save Changes'}</button>
        </form>
      )}

      {profileTab === 'addresses' && (
        <div className="space-y-4">
          <div className="grid sm:grid-cols-2 gap-3">
            {addresses.map((a) => (
              <div key={a.id} className="boutique-card p-4 flex justify-between gap-3">
                <div className="text-xs space-y-1">
                  <p className="font-bold text-sm">{a.label} {a.isDefault && <span className="text-emerald-600 text-[10px]">({isAr ? 'افتراضي' : 'Default'})</span>}</p>
                  <p>{a.recipientName} • <span dir="ltr">{a.phone}</span></p>
                  <p className="text-ink-muted">{a.governorate} — {a.area} — {a.streetAddress}</p>
                </div>
                <button type="button" onClick={() => handleDeleteAddress(a.id)} className="text-rose-500 hover:bg-rose-50 w-8 h-8 rounded-lg self-start">
                  <FontAwesomeIcon icon={faTrash} />
                </button>
              </div>
            ))}
          </div>
          <form onSubmit={handleAddAddress} className="boutique-card p-5 space-y-3">
            <h3 className="font-bold text-sm flex items-center gap-2"><FontAwesomeIcon icon={faPlus} /> {isAr ? 'إضافة عنوان جديد' : 'Add Address'}</h3>
            <div className="grid sm:grid-cols-2 gap-3">
              <input placeholder={isAr ? 'اسم العنوان (المنزل/العمل)' : 'Label'} value={addrForm.label} onChange={(e) => setAddrForm({ ...addrForm, label: e.target.value })} className="boutique-input py-2 text-sm" />
              <input required placeholder={isAr ? 'اسم المستلم' : 'Recipient name'} value={addrForm.recipientName} onChange={(e) => setAddrForm({ ...addrForm, recipientName: e.target.value })} className="boutique-input py-2 text-sm" />
              <input required dir="ltr" maxLength={11} placeholder="01XXXXXXXXX" value={addrForm.phone} onChange={(e) => setAddrForm({ ...addrForm, phone: e.target.value.replace(/\D/g, '').slice(0, 11) })} className="boutique-input py-2 text-sm" />
              <select value={addrForm.governorate} onChange={(e) => setAddrForm({ ...addrForm, governorate: e.target.value })} className="boutique-input py-2 text-sm">
                {EGYPT_GOVERNORATES.map((g) => <option key={g} value={g}>{g}</option>)}
              </select>
              <input required placeholder={isAr ? 'المنطقة / المدينة' : 'Area'} value={addrForm.area} onChange={(e) => setAddrForm({ ...addrForm, area: e.target.value })} className="boutique-input py-2 text-sm" />
              <input required placeholder={isAr ? 'العنوان بالتفصيل' : 'Street Address'} value={addrForm.streetAddress} onChange={(e) => setAddrForm({ ...addrForm, streetAddress: e.target.value })} className="boutique-input py-2 text-sm" />
            </div>
            <button type="submit" className="btn-primary py-2 px-5 text-xs">{isAr ? 'حفظ العنوان' : 'Save Address'}</button>
          </form>
        </div>
      )}

      {profileTab === 'security' && (
        <div className="grid md:grid-cols-2 gap-5">
          <form onSubmit={handleChangePassword} className="boutique-card p-5 space-y-3">
            <h3 className="font-bold text-sm flex items-center gap-2"><FontAwesomeIcon icon={faKey} /> {isAr ? 'تغيير كلمة المرور' : 'Change Password'}</h3>
            <input required type="password" dir="ltr" placeholder={isAr ? 'كلمة المرور الحالية' : 'Current password'} value={passForm.currentPassword} onChange={(e) => setPassForm({ ...passForm, currentPassword: e.target.value })} className="boutique-input py-2 text-sm" />
            <input required type="password" minLength={8} dir="ltr" placeholder={isAr ? 'كلمة المرور الجديدة' : 'New password'} value={passForm.newPassword} onChange={(e) => setPassForm({ ...passForm, newPassword: e.target.value })} className="boutique-input py-2 text-sm" />
            <button type="submit" className="btn-primary py-2 px-5 text-xs">{isAr ? 'تحديث كلمة المرور' : 'Update Password'}</button>
          </form>

          <div className="boutique-card p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="font-bold text-sm">{isAr ? `الجلسات النشطة (${sessions.length})` : `Active Sessions (${sessions.length})`}</h3>
              <button type="button" onClick={async () => { await logoutAll(); navigate('/'); }} className="text-xs font-bold text-rose-600 hover:underline">
                {isAr ? 'تسجيل الخروج من الكل' : 'Logout All'}
              </button>
            </div>
            <div className="space-y-2 max-h-56 overflow-y-auto">
              {sessions.map((s) => (
                <div key={s.family} className="text-xs p-2.5 rounded-xl bg-brand-blush/30 dark:bg-surface-darkElevated flex justify-between items-center gap-2">
                  <div className="min-w-0">
                    <p className="font-semibold truncate">{s.userAgent || 'Browser'}</p>
                    <p className="text-ink-muted" dir="ltr">{s.createdByIp || '—'}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
