import { useStore } from '../../context/StoreContext';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import {
  faChevronDown,
  faClock,
  faHeart,
  faLocationDot,
  faPhone,
  faShieldHalved,
  faStar,
} from '@fortawesome/free-solid-svg-icons';
import { faWhatsapp } from '@fortawesome/free-brands-svg-icons';
import { BRAND } from '../../utils/constants';
import { buildWhatsAppUrl } from '../../utils/whatsapp';
import WhatsAppButton from '../../components/common/WhatsAppButton';

function PageShell({ title, subtitle, children }) {
  return (
    <div className="boutique-container py-10 sm:py-14 max-w-4xl">
      <nav className="text-xs text-ink-muted dark:text-ink-darkMuted mb-3 flex items-center gap-2">
        <Link to="/" className="hover:text-brand-pink">الرئيسية</Link>
        <span>/</span>
        <span className="text-ink dark:text-ink-dark font-medium">{title}</span>
      </nav>
      <div className="mb-10">
        <h1 className="font-heading font-extrabold text-3xl sm:text-4xl text-ink dark:text-ink-dark">
          {title}
        </h1>
        {subtitle && (
          <p className="text-base text-ink-muted dark:text-ink-darkMuted mt-2 leading-relaxed">
            {subtitle}
          </p>
        )}
      </div>
      {children}
    </div>
  );
}

export function AboutPage() {
  return (
    <PageShell
      title={`عن ${BRAND.name}`}
      subtitle="معرض بوتيك متخصص في اختيار أرقى عربات الأطفال ومستلزمات الأم والطفل بعناية وهدوء."
    >
      <div className="space-y-6">
        <div className="boutique-card p-6 sm:p-8 leading-relaxed text-ink-soft dark:text-ink-darkMuted space-y-4">
          <p>
            انطلق <strong className="text-ink dark:text-ink-dark">{BRAND.name}</strong> برؤية بسيطة: أن تكون تجربة اختيار مستلزمات طفلك الأولى مريحة، راقية، وواضحة بدون تعقيد. نختار كل عربة، سرير، وطقم قطني بمعايير دقيقة تجمع بين الأمان العملي والتصميم الأنيق الهادئ.
          </p>
          <p>
            نؤمن بخدمة العملاء الشخصية والمباشرة، لذلك أتحنا لكِ التصفح والتسوق كضيف دون إجبارك على إنشاء حساب، واستكمال تفاصيل التوصيل والدفع مباشرة مع فريق المعرض عبر واتساب.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          {[
            { icon: faShieldHalved, title: 'جودة وأمان موثوق', desc: 'منتجات مختارة بعناية لراحة وحماية طفلك يومياً.' },
            { icon: faHeart, title: 'ذوق Boutique راقٍ', desc: 'ألوان هادئة وتصاميم عملية تناسب كل أم عصرية.' },
            { icon: faStar, title: 'خدمة شخصية سريعة', desc: 'تواصل مباشر عبر واتساب لمساعدتك في الاختيار.' },
          ].map((card) => (
            <div key={card.title} className="boutique-card p-6 space-y-2.5">
              <span className="w-11 h-11 rounded-2xl bg-brand-blush dark:bg-brand-pink/20 text-brand-pink flex items-center justify-center text-lg">
                <FontAwesomeIcon icon={card.icon} />
              </span>
              <h3 className="font-heading font-bold text-base text-ink dark:text-ink-dark">{card.title}</h3>
              <p className="text-sm text-ink-muted dark:text-ink-darkMuted leading-relaxed">{card.desc}</p>
            </div>
          ))}
        </div>
      </div>
    </PageShell>
  );
}

export function ContactPage() {
  const { storeSettings } = useStore();
  return (
    <PageShell
      title="تواصل معنا"
      subtitle="فريق معرض بامبينو يسعد دائماً بالإجابة على جميع استفساراتك مباشرة عبر واتساب."
    >
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="boutique-card p-7 space-y-5">
          <div className="w-14 h-14 rounded-2xl bg-whatsapp/15 text-whatsapp flex items-center justify-center text-3xl">
            <FontAwesomeIcon icon={faWhatsapp} />
          </div>
          <div>
            <h2 className="font-heading font-bold text-xl text-ink dark:text-ink-dark">
              تواصل فوري عبر واتساب
            </h2>
            <p className="text-sm text-ink-muted dark:text-ink-darkMuted mt-1.5 leading-relaxed">
              لا يلزم إضافة أي منتج إلى السلة للتواصل معنا. اسألينا عن المقاسات، الألوان، التوفر، أو تفاصيل التوصيل.
            </p>
          </div>
          <p className="text-sm font-semibold text-whatsapp-dark dark:text-whatsapp">
            خدمة عملاء مباشرة طوال ساعات العمل
          </p>
          <WhatsAppButton
            href={buildWhatsAppUrl(`مرحباً ${BRAND.name}، أرغب في الاستفسار.`, storeSettings?.whatsappIntl)}
            label="ابدئي المحادثة الآن"
            className="w-full py-3.5"
          />
        </div>

        <div className="boutique-card p-7 space-y-5">
          <h2 className="font-heading font-bold text-xl text-ink dark:text-ink-dark">
            بيانات المعرض
          </h2>
          <ul className="space-y-4 text-sm">
            <li className="flex items-start gap-3">
              <span className="w-10 h-10 rounded-xl bg-brand-blush dark:bg-surface-darkElevated text-brand-pink flex items-center justify-center shrink-0">
                <FontAwesomeIcon icon={faPhone} />
              </span>
              <div>
                <p className="text-xs text-ink-muted">الدعم والتواصل</p>
                <a
                  href={buildWhatsAppUrl(`مرحباً ${BRAND.name}، أرغب في الاستفسار.`, storeSettings?.whatsappIntl)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="font-semibold text-whatsapp-dark dark:text-whatsapp hover:underline"
                >
                  تواصل معنا عبر واتساب
                </a>
              </div>
            </li>
            <li className="flex items-start gap-3">
              <span className="w-10 h-10 rounded-xl bg-brand-blush dark:bg-surface-darkElevated text-brand-pink flex items-center justify-center shrink-0">
                <FontAwesomeIcon icon={faClock} />
              </span>
              <div>
                <p className="text-xs text-ink-muted">مواعيد العمل</p>
                <p className="font-semibold text-ink dark:text-ink-dark">{BRAND.showroomHours}</p>
              </div>
            </li>
            <li className="flex items-start gap-3">
              <span className="w-10 h-10 rounded-xl bg-brand-blush dark:bg-surface-darkElevated text-brand-pink flex items-center justify-center shrink-0">
                <FontAwesomeIcon icon={faLocationDot} />
              </span>
              <div>
                <p className="text-xs text-ink-muted">الموقع</p>
                <p className="font-semibold text-ink dark:text-ink-dark">{BRAND.showroomLocation}</p>
              </div>
            </li>
          </ul>
        </div>
      </div>
    </PageShell>
  );
}

const FAQ_ITEMS = [
  {
    q: 'هل أحتاج إلى إنشاء حساب للطلب من المتجر؟',
    a: 'لا على الإطلاق. التسوق في بامبينو متاح كضيف بالكامل؛ سلتك ومفضلتك تُحفظ محلياً على جهازك، وعند إتمام الطلب نحتاج الاسم ورقم الموبايل فقط.',
  },
  {
    q: 'كيف يتم تحديد العنوان وطريقة الدفع والتوصيل؟',
    a: 'بعد تسجيل طلبك تحصلين على رقم طلب فريد وإيصال إلكتروني، وتفتح محادثة واتساب مباشرة مع المعرض للاتفاق على العنوان وطريقة الدفع وموعد التوصيل المناسب لكِ.',
  },
  {
    q: 'هل يمكنني تحميل الإيصال كصورة أو PDF؟',
    a: 'نعم، صفحة الإيصال تتيح لكِ المعاينة المباشرة، التحميل كصورة PNG عالية الجودة، التحميل بصيغة PDF، ونسخ رابط الإيصال لمشاركته.',
  },
  {
    q: 'ماذا تعني علامة "غير متوفر" على بعض المنتجات؟',
    a: 'المنتجات التي نفدت كميتها تبقى ظاهرة لسهولة الاطلاع عليها، مع إيقاف إمكانية الشراء مؤقتاً حتى إعادة توفرها. يمكنك الاستفسار عن موعد التوفر عبر واتساب.',
  },
  {
    q: 'هل يمكنني التواصل مع المعرض دون إضافة منتجات للسلة؟',
    a: 'بالتأكيد! زر واتساب العائم وزر "تواصل معنا" يفتحان محادثة مباشرة مع المعرض في أي وقت.',
  },
];

export function FaqPage() {
  const [openIdx, setOpenIdx] = useState(0);
  return (
    <PageShell
      title="الأسئلة الشائعة"
      subtitle="إجابات واضحة على أكثر الأسئلة شيوعاً حول التسوق والطلبات في بامبينو."
    >
      <div className="space-y-3">
        {FAQ_ITEMS.map((item, idx) => {
          const open = openIdx === idx;
          return (
            <div key={item.q} className="boutique-card overflow-hidden">
              <button
                type="button"
                onClick={() => setOpenIdx(open ? -1 : idx)}
                className="w-full p-5 flex items-center justify-between gap-4 text-right font-heading font-bold text-base text-ink dark:text-ink-dark hover:text-brand-pink transition-colors"
              >
                <span>{item.q}</span>
                <FontAwesomeIcon
                  icon={faChevronDown}
                  className={`text-sm transition-transform duration-200 ${open ? 'rotate-180 text-brand-pink' : 'opacity-60'}`}
                />
              </button>
              {open && (
                <div className="px-5 pb-5 text-sm text-ink-soft dark:text-ink-darkMuted leading-relaxed border-t border-[#f3e9ec] dark:border-[#3d2e36] pt-3">
                  {item.a}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </PageShell>
  );
}

export function PrivacyPage() {
  return (
    <PageShell title="سياسة الخصوصية" subtitle="نحترم خصوصيتك ونلتزم بحماية بيانات التواصل الخاصة بكِ.">
      <div className="boutique-card p-6 sm:p-8 space-y-5 text-sm text-ink-soft dark:text-ink-darkMuted leading-relaxed">
        <section>
          <h2 className="font-heading font-bold text-lg text-ink dark:text-ink-dark mb-2">1. البيانات التي نجمعها</h2>
          <p>يجمع المتجر في الوقت الحالي الاسم ورقم الموبايل فقط عند تقديم الطلب كضيف، بهدف التواصل معكِ وتأكيد التفاصيل عبر واتساب.</p>
        </section>
        <section>
          <h2 className="font-heading font-bold text-lg text-ink dark:text-ink-dark mb-2">2. التخزين المحلي (LocalStorage)</h2>
          <p>تُحفظ سلة التسوق والمفضلة وتفضيلات المظهر والصوت محلياً داخل متصفحك لتحسين تجربتك دون الحاجة لإنشاء حساب.</p>
        </section>
        <section>
          <h2 className="font-heading font-bold text-lg text-ink dark:text-ink-dark mb-2">3. مشاركة البيانات</h2>
          <p>لا نبيع أو نشارك بيانات العملاء مع أي أطراف خارجية غير مرتبطة بتنفيذ طلبك وتوصيله.</p>
        </section>
      </div>
    </PageShell>
  );
}

export function TermsPage() {
  return (
    <PageShell title="الشروط والأحكام" subtitle="الضوابط العامة لاستخدام متجر Bambino Baby Stroller.">
      <div className="boutique-card p-6 sm:p-8 space-y-5 text-sm text-ink-soft dark:text-ink-darkMuted leading-relaxed">
        <section>
          <h2 className="font-heading font-bold text-lg text-ink dark:text-ink-dark mb-2">1. تسجيل الطلبات</h2>
          <p>تسجيل الطلب عبر الموقع يمنحك رقم طلب فريد وإيصالاً مبدئياً، ولا يُعد الطلب مؤكداً نهائياً إلا بعد التواصل والتأكيد مع فريق المعرض عبر واتساب.</p>
        </section>
        <section>
          <h2 className="font-heading font-bold text-lg text-ink dark:text-ink-dark mb-2">2. الأسعار والتوفر</h2>
          <p>تُعرض جميع الأسعار بالجنيه المصري (EGP). نعمل على تحديث المخزون باستمرار، وفي حال عدم توفر أحد المنتجات سيتم إبلاغك فوراً قبل التأكيد.</p>
        </section>
        <section>
          <h2 className="font-heading font-bold text-lg text-ink dark:text-ink-dark mb-2">3. التوصيل والدفع</h2>
          <p>تُحدد مناطق التوصيل ورسوم الشحن وطرق الدفع المتاحة بعد التواصل المباشر مع المعرض عبر واتساب.</p>
        </section>
      </div>
    </PageShell>
  );
}
