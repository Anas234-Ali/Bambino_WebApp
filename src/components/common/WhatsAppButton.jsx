import { useStore } from '../../context/StoreContext';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { faWhatsapp } from '@fortawesome/free-brands-svg-icons';
import { motion } from 'framer-motion';
import { buildWhatsAppUrl } from '../../utils/whatsapp';
import { BRAND } from '../../utils/constants';

export function FloatingWhatsApp() {
  const { storeSettings } = useStore();
  const href = buildWhatsAppUrl(`مرحباً ${BRAND.name}، أرغب في الاستفسار عن المنتجات المتاحة.`, storeSettings?.whatsappIntl);

  return (
    <motion.a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      aria-label="تواصل معنا عبر واتساب"
      title="تواصل معنا عبر واتساب"
      initial={{ scale: 0.85, opacity: 0 }}
      animate={{ scale: 1, opacity: 1 }}
      transition={{ delay: 0.5, duration: 0.35 }}
      whileHover={{ scale: 1.08 }}
      whileTap={{ scale: 0.94 }}
      className="group fixed bottom-24 lg:bottom-7 left-4 lg:left-7 z-40 flex items-center gap-2.5 rounded-full bg-whatsapp hover:bg-whatsapp-dark text-white shadow-lg shadow-whatsapp/30 px-4 py-3.5 transition-colors no-print"
    >
      <FontAwesomeIcon icon={faWhatsapp} className="text-2xl" />
      <span className="hidden sm:inline-block text-sm font-semibold whitespace-nowrap max-w-0 overflow-hidden group-hover:max-w-[140px] transition-all duration-300">
        تواصل واتساب
      </span>
    </motion.a>
  );
}

export default function WhatsAppButton({
  href,
  label = 'تواصل عبر واتساب',
  className = '',
  variant = 'solid',
}) {
  const { storeSettings } = useStore();
  const url = href || buildWhatsAppUrl(`مرحباً ${BRAND.name}، أرغب في الاستفسار.`, storeSettings?.whatsappIntl);
  const styles =
    variant === 'outline'
      ? 'border border-whatsapp text-whatsapp hover:bg-whatsapp hover:text-white'
      : 'bg-whatsapp hover:bg-whatsapp-dark text-white shadow-soft hover:shadow-lg hover:shadow-whatsapp/25';

  return (
    <a
      href={url}
      target="_blank"
      rel="noopener noreferrer"
      className={`inline-flex items-center justify-center gap-2 rounded-2xl px-5 py-3 text-sm font-semibold transition-all duration-200 active:scale-[0.98] ${styles} ${className}`}
    >
      <FontAwesomeIcon icon={faWhatsapp} className="text-lg" />
      <span>{label}</span>
    </a>
  );
}
