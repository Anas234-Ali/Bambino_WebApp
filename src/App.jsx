import { lazy, Suspense, useEffect, useState } from 'react';
import { BrowserRouter, Routes, Route, useLocation, Navigate } from 'react-router-dom';
import { MotionConfig } from 'framer-motion';
import { LanguageProvider } from './context/LanguageContext';
import { ThemeProvider } from './context/ThemeContext';
import { SoundProvider } from './context/SoundContext';
import { ToastProvider } from './context/ToastContext';
import { AuthProvider } from './context/AuthContext';
import { StoreProvider } from './context/StoreContext';
import SplashScreen from './components/common/SplashScreen';
import StorefrontLayout from './components/layout/StorefrontLayout';

// Eager primary storefront page for instant first paint
import HomePage from './pages/storefront/HomePage';

// Code-split routes for optimal performance
const AllProductsPage = lazy(() => import('./pages/products/AllProductsPage'));
const CategoriesPage = lazy(() => import('./pages/products/CategoriesPage'));
const CategoryProductsPage = lazy(() => import('./pages/products/CategoryProductsPage'));
const ProductDetailsPage = lazy(() => import('./pages/products/ProductDetailsPage'));
const WishlistPage = lazy(() => import('./pages/cart/WishlistPage'));
const CartPage = lazy(() => import('./pages/cart/CartPage'));
const CheckoutPage = lazy(() => import('./pages/checkout/CheckoutPage'));
const ReceiptPage = lazy(() => import('./pages/receipt/ReceiptPage'));
const MyOrdersPage = lazy(() => import('./pages/orders/MyOrdersPage'));
const AccountPage = lazy(() => import('./pages/auth/AccountPage'));
const ResetPasswordPage = lazy(() => import('./pages/auth/ResetPasswordPage'));
const InfoAbout = lazy(() => import('./pages/storefront/InfoPages').then((m) => ({ default: m.AboutPage })));
const InfoContact = lazy(() => import('./pages/storefront/InfoPages').then((m) => ({ default: m.ContactPage })));
const InfoFaq = lazy(() => import('./pages/storefront/InfoPages').then((m) => ({ default: m.FaqPage })));
const InfoPrivacy = lazy(() => import('./pages/storefront/InfoPages').then((m) => ({ default: m.PrivacyPage })));
const InfoTerms = lazy(() => import('./pages/storefront/InfoPages').then((m) => ({ default: m.TermsPage })));

// Admin (lazy loaded so customers never download admin/chart bundles)
const AdminLayout = lazy(() => import('./components/admin/AdminLayout'));
const AdminLoginPage = lazy(() => import('./pages/admin/AdminLoginPage'));
const AdminOverviewPage = lazy(() => import('./pages/admin/AdminOverviewPage'));
const AdminProductsPage = lazy(() => import('./pages/admin/AdminProductsPage'));
const AdminCouponsPage = lazy(() => import('./pages/admin/AdminCouponsPage'));
const AdminOrdersPage = lazy(() => import('./pages/admin/AdminOrdersPage'));
const AdminCustomersPage = lazy(() => import('./pages/admin/AdminCustomersPage'));
const AdminNotificationsPage = lazy(() => import('./pages/admin/AdminNotificationsPage'));
const AdminSettingsPage = lazy(() => import('./pages/admin/AdminSettingsPage'));
const AdminReviewsPage = lazy(() => import('./pages/admin/AdminReviewsPage'));

function RouteFallback() {
  return (
    <div className="min-h-[50vh] flex items-center justify-center">
      <div className="w-9 h-9 rounded-full border-4 border-brand-blush border-t-brand-pink animate-spin" />
    </div>
  );
}

function ScrollToTop() {
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'instant' });
  }, [pathname]);
  return null;
}

export default function App() {
  const [showSplash, setShowSplash] = useState(() => {
    try {
      const p = window.location.pathname;
      return !p.startsWith('/admin') && !p.startsWith('/receipt');
    } catch {
      return true;
    }
  });

  return (
    <MotionConfig reducedMotion="user">
      <LanguageProvider>
        <ThemeProvider>
          <SoundProvider>
            <ToastProvider>
              <AuthProvider>
                <StoreProvider>
                {showSplash && <SplashScreen onFinish={() => setShowSplash(false)} />}
                <div
                  aria-hidden={showSplash}
                  className={
                    showSplash
                      ? 'opacity-0 pointer-events-none select-none overflow-hidden h-screen'
                      : 'opacity-100 transition-opacity duration-500 ease-out'
                  }
                >
                  <BrowserRouter>
                  <ScrollToTop />
                  <Suspense fallback={<RouteFallback />}>
                    <Routes>
                      {/* Storefront */}
                      <Route element={<StorefrontLayout />}>
                        <Route path="/" element={<HomePage />} />
                        <Route path="/products" element={<AllProductsPage />} />
                        <Route path="/products/:productId" element={<ProductDetailsPage />} />
                        <Route path="/categories" element={<CategoriesPage />} />
                        <Route path="/categories/:categoryId" element={<CategoryProductsPage />} />
                        <Route path="/wishlist" element={<WishlistPage />} />
                        <Route path="/cart" element={<CartPage />} />
                        <Route path="/checkout" element={<CheckoutPage />} />
                        <Route path="/receipt/:orderId" element={<ReceiptPage />} />
                        <Route path="/orders" element={<MyOrdersPage />} />
                        <Route path="/orders/:orderId" element={<MyOrdersPage />} />
                        <Route path="/account" element={<AccountPage />} />
                        <Route path="/login" element={<AccountPage />} />
                        <Route path="/register" element={<AccountPage />} />
                        <Route path="/reset-password" element={<ResetPasswordPage />} />
                        <Route path="/about" element={<InfoAbout />} />
                        <Route path="/contact" element={<InfoContact />} />
                        <Route path="/faq" element={<InfoFaq />} />
                        <Route path="/privacy" element={<InfoPrivacy />} />
                        <Route path="/terms" element={<InfoTerms />} />
                      </Route>

                      {/* Admin (not linked publicly; protected by demo gate) */}
                      <Route path="/admin/login" element={<AdminLoginPage />} />
                      <Route path="/admin" element={<AdminLayout />}>
                        <Route index element={<AdminOverviewPage />} />
                        <Route path="orders" element={<AdminOrdersPage />} />
                        <Route path="products" element={<AdminProductsPage />} />
                        <Route path="coupons" element={<AdminCouponsPage />} />
                        <Route path="customers" element={<AdminCustomersPage />} />
                        <Route path="reviews" element={<AdminReviewsPage />} />
                        <Route path="notifications" element={<AdminNotificationsPage />} />
                        <Route path="settings" element={<AdminSettingsPage />} />
                      </Route>

                      <Route path="*" element={<Navigate to="/" replace />} />
                    </Routes>
                  </Suspense>
                </BrowserRouter>
                </div>
              </StoreProvider>
              </AuthProvider>
            </ToastProvider>
          </SoundProvider>
        </ThemeProvider>
      </LanguageProvider>
    </MotionConfig>
  );
}
