import { Link, useParams } from 'react-router-dom';
import { faBoxOpen } from '@fortawesome/free-solid-svg-icons';
import ProductCard from '../../components/products/ProductCard';
import EmptyState from '../../components/common/EmptyState';
import { useStore } from '../../context/StoreContext';

export default function CategoryProductsPage() {
  const { categoryId } = useParams();
  const { visibleCategories, visibleProducts } = useStore();
  const category = visibleCategories.find((c) => c.id === categoryId);
  const items = visibleProducts.filter((p) => p.categoryId === categoryId);

  if (!category) {
    return (
      <div className="boutique-container py-16">
        <EmptyState
          icon={faBoxOpen}
          title="التصنيف غير موجود"
          description="لم نتمكن من العثور على هذا القسم. يمكنك استعراض جميع التصنيفات المتاحة."
          actionLabel="عرض التصنيفات"
          actionTo="/categories"
        />
      </div>
    );
  }

  return (
    <div className="boutique-container py-10 sm:py-12">
      <nav className="text-xs text-ink-muted dark:text-ink-darkMuted mb-4 flex items-center gap-2">
        <Link to="/" className="hover:text-brand-pink">الرئيسية</Link>
        <span>/</span>
        <Link to="/categories" className="hover:text-brand-pink">التصنيفات</Link>
        <span>/</span>
        <span className="text-ink dark:text-ink-dark font-medium">{category.name}</span>
      </nav>

      <div className="boutique-card overflow-hidden mb-10 grid grid-cols-1 md:grid-cols-12">
        <div className="md:col-span-8 p-6 sm:p-8 flex flex-col justify-center">
          <h1 className="font-heading font-extrabold text-3xl text-ink dark:text-ink-dark">
            {category.name}
          </h1>
          <p className="text-sm sm:text-base text-ink-muted dark:text-ink-darkMuted mt-2 leading-relaxed max-w-xl">
            {category.description}
          </p>
          <span className="text-xs font-semibold text-brand-pink dark:text-brand-rose mt-4 tabular-nums">
            {items.length} منتج في هذا القسم
          </span>
        </div>
        <div className="md:col-span-4 aspect-[16/10] md:aspect-auto bg-surface-cream dark:bg-surface-darkElevated">
          <img src={category.image} alt={category.name} className="w-full h-full object-cover" />
        </div>
      </div>

      {items.length === 0 ? (
        <EmptyState
          icon={faBoxOpen}
          title="لا توجد منتجات في هذا التصنيف حالياً"
          description="سيتم إضافة منتجات جديدة قريباً. تصفحي بقية الأقسام."
          actionLabel="كل المنتجات"
          actionTo="/products"
        />
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-5">
          {items.map((product, idx) => (
            <ProductCard key={product.id} product={product} index={idx} />
          ))}
        </div>
      )}
    </div>
  );
}
