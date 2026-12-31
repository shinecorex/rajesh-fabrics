import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ChevronRight } from 'lucide-react';
import { api } from '../api/client';
import type { PublicCategory } from '../api/client';
import ShopCatalog from '../components/ShopCatalog';
import { useSeo } from '../hooks/useSeo';

export default function CategoryPage() {
  const { slug } = useParams();
  const [category, setCategory] = useState<PublicCategory | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    setCategory(null); setError('');
    api.get<{ category: PublicCategory }>(`/api/categories/${slug}`)
      .then((d) => setCategory(d.category))
      .catch((e) => setError(e.message));
  }, [slug]);

  useSeo({
    title: category ? `${category.name} Fabrics` : 'Category',
    description: category?.description?.slice(0, 160) ?? undefined,
    canonical: `/category/${slug}`,
  });

  return (
    <div>
      {/* Breadcrumb + category header */}
      <div className="border-b border-ivory-200 bg-white">
        <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6">
          <nav className="mb-3 flex items-center gap-1.5 text-xs uppercase tracking-widest text-charcoal-700/50" aria-label="Breadcrumb">
            <Link to="/" className="hover:text-navy-800">Home</Link>
            <ChevronRight size={12} />
            <Link to="/categories" className="hover:text-navy-800">Categories</Link>
            {category?.parent && (
              <>
                <ChevronRight size={12} />
                <Link to={`/category/${category.parent.slug}`} className="hover:text-navy-800">{category.parent.name}</Link>
              </>
            )}
            <ChevronRight size={12} />
            <span className="text-navy-800">{category?.name ?? '…'}</span>
          </nav>
          {error ? (
            <p className="text-sm text-red-600">{error}</p>
          ) : category ? (
            <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
              <div>
                <h1 className="font-display text-3xl text-navy-800 sm:text-4xl">{category.name}</h1>
                {category.description && (
                  <p className="mt-2 max-w-2xl text-sm text-charcoal-700/70">{category.description}</p>
                )}
              </div>
              <p className="text-sm text-charcoal-700/50">{category._count?.products ?? 0} fabric(s)</p>
            </div>
          ) : (
            <div className="h-10 w-64 animate-pulse rounded bg-ivory-200" />
          )}
        </div>
      </div>

      {/* Subcategory chips */}
      {category?.children && category.children.length > 0 && (
        <div className="mx-auto max-w-7xl px-4 pt-6 sm:px-6">
          <div className="flex flex-wrap gap-2">
            {category.children.map((c) => (
              <Link key={c.id} to={`/category/${c.slug}`}
                className="rounded-full border border-ivory-200 bg-white px-4 py-1.5 text-xs uppercase tracking-wider text-charcoal-700/70 hover:border-gold-500 hover:text-navy-800">
                {c.name}
              </Link>
            ))}
          </div>
        </div>
      )}

      <ShopCatalog fixedCategory={slug} />
    </div>
  );
}
