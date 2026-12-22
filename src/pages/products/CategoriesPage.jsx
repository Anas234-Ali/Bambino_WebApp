import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { faArrowLeft } from '@fortawesome/free-solid-svg-icons';
import { useStore } from '../../context/StoreContext';

export default function CategoriesPage() {
  const { visibleCategories, visibleProducts } = useStore();

  return (
    <div className="boutique-container py-10 sm:py-12">
      <div className="mb-10">
        <nav className="text-xs text-ink-muted dark:text-ink-darkMuted mb-2 flex items-center gap-2">
          <Link to="/" className="hover:text-brand-pink">الرئيسية</Link>
          <span>/</span>
          <span className="text-ink dark:text-ink-dark font-medium">التصنيفات</span>
        </nav>
        <h1 className="font-heading font-extrabold text-3xl text-ink dark:text-ink-dark">
          تصنيفات متجر بامبينو
        </h1>
        <p className="text-sm text-ink-muted dark:text-ink-darkMuted mt-1.5">
          اختاري القسم المناسب للوصول السريع إلى المنتجات.
        </p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
        {visibleCategories.map((cat, idx) => {
          const count = visibleProducts.filter((p) => p.categoryId === cat.id).length;
          return (
            <motion.div
              key={cat.id}
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: idx * 0.05 }}
            >
              <Link
                to={`/categories/${cat.id}`}
                className="group boutique-card overflow-hidden block hover:shadow-boutiqueHover hover:-translate-y-1 transition-all duration-300"
              >
                <div className="aspect-[16/10] overflow-hidden relative bg-surface-cream dark:bg-surface-darkElevated">
                  <img
                    src={cat.image}
                    alt={cat.name}
                    className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-ink/50 via-transparent to-transparent" />
                  <span className="absolute bottom-3 right-3 rounded-full bg-white/95 dark:bg-surface-darkCard/95 text-brand-deep dark:text-brand-rose text-xs font-semibold px-3 py-1 tabular-nums">
                    {count} منتج
                  </span>
                </div>
                <div className="p-5 flex items-start justify-between gap-4">
                  <div>
                    <h2 className="font-heading font-bold text-lg text-ink dark:text-ink-dark group-hover:text-brand-pink transition-colors">
                      {cat.name}
                    </h2>
                    <p className="text-sm text-ink-muted dark:text-ink-darkMuted mt-1 leading-relaxed">
                      {cat.description}
                    </p>
                  </div>
                  <span className="w-10 h-10 rounded-xl bg-brand-blush/80 dark:bg-surface-darkElevated text-brand-deep dark:text-brand-rose flex items-center justify-center shrink-0 group-hover:bg-brand-pink group-hover:text-white transition-colors">
                    <FontAwesomeIcon icon={faArrowLeft} />
                  </span>
                </div>
              </Link>
            </motion.div>
          );
        })}
      </div>
    </div>
  );
}
