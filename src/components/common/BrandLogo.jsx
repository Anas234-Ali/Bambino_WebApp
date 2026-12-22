/**
 * Official extracted Bambino logo component used consistently across
 * Navbar, Footer, Splash Screen, Receipt, Admin Login, and Admin Dashboard.
 */
export default function BrandLogo({ size = 'md', inverse = false, className = '' }) {
  const heightClass =
    size === 'xl'
      ? 'h-16 sm:h-20'
      : size === 'lg'
      ? 'h-12 sm:h-14'
      : size === 'sm'
      ? 'h-8 sm:h-9'
      : 'h-10 sm:h-11';

  return (
    <span className={`inline-flex items-center justify-center select-none ${className}`}>
      <img
        src="/images/bambino-logo.png"
        alt="Bambino"
        className={`${heightClass} w-auto object-contain transition-transform duration-300 group-hover:scale-[1.03]`}
        draggable="false"
      />
    </span>
  );
}
