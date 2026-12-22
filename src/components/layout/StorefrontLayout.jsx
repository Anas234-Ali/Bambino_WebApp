import { Outlet, useLocation } from 'react-router-dom';
import Header from './Header';
import Footer from './Footer';
import MobileBottomNav from './MobileBottomNav';
import WelcomeBanner from '../common/WelcomeBanner';
import { FloatingWhatsApp } from '../common/WhatsAppButton';

export default function StorefrontLayout() {
  const { pathname } = useLocation();

  // Hide floating WhatsApp CTA on purchase/product/cart/checkout/receipt flows
  const hideFloatingWa =
    pathname.startsWith('/products/') ||
    pathname.startsWith('/cart') ||
    pathname.startsWith('/checkout') ||
    pathname.startsWith('/receipt');

  return (
    <div className="min-h-screen flex flex-col bg-surface-warm dark:bg-surface-darkBg text-ink dark:text-ink-dark">
      <Header />
      <WelcomeBanner />
      <main className="flex-1">
        <Outlet />
      </main>
      <Footer />
      <MobileBottomNav />
      {!hideFloatingWa && <FloatingWhatsApp />}
    </div>
  );
}
