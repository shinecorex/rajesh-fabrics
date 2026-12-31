import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ChevronRight } from 'lucide-react';
import { api } from '../api/client';
import type { PublicCategory } from '../api/client';
import { useSeo } from '../hooks/useSeo';

export default function CategoriesPage() {
  useSeo({ title: 'Fabric Categories', canonical: '/categories' });
  const [categories, setCategories] = useState<PublicCategory[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api.get<{ categories: PublicCategory[] }>('/api/categories')
      .then((d) => setCategories(d.categories))
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6">
      <nav className="mb-4 flex items-center gap-1.5 text-xs uppercase tracking-widest text-charcoal-700/50">
        <Link to="/" className="hover:text-navy-800">Home</Link>
        <ChevronRight size={12} /><span className="text-navy-800">Categories</span>
      </nav>
      <h1 className="font-display text-3xl text-navy-800 sm:text-4xl">Fabric Categories</h1>
      <p className="mt-2 text-sm text-charcoal-700/60">Explore our curated collections of premium formalwear textiles.</p>

      {loading ? (
        <div className="mt-10 grid grid-cols-2 gap-5 sm:grid-cols-3 lg:grid-cols-4">
          {Array.from({ length: 8 }).map((_, i) => <div key={i} className="aspect-[4/3] animate-pulse rounded-sm bg-ivory-200" />)}
        </div>
      ) : categories.length === 0 ? (
        <div className="mt-10 rounded-sm border border-dashed border-ivory-200 bg-white px-6 py-20 text-center">
          <p className="font-display text-2xl text-navy-800">Categories coming soon</p>
          <p className="mt-2 text-sm text-charcoal-700/60">Our collection is being curated. Please check back shortly.</p>
        </div>
      ) : (
        <div className="mt-10 grid grid-cols-2 gap-5 sm:grid-cols-3 lg:grid-cols-4">
          {categories.map((c) => (
            <Link key={c.id} to={`/category/${c.slug}`} className="group">
              <div className="relative aspect-[4/3] overflow-hidden rounded-sm bg-ivory-100">
                {c.imageUrl ? (
                  <img src={c.imageUrl} alt={c.name} loading="lazy"
                    className="h-full w-full object-cover transition-transform duration-700 group-hover:scale-105" />
                ) : (
                  <div className="flex h-full items-center justify-center bg-gradient-to-br from-navy-800 to-navy-950">
                    <span className="font-display text-5xl text-gold-500/30">{c.name.charAt(0)}</span>
                  </div>
                )}
                <div className="absolute inset-0 bg-gradient-to-t from-navy-950/60 to-transparent" />
                <div className="absolute bottom-0 left-0 p-4">
                  <h2 className="font-display text-lg text-ivory-50">{c.name}</h2>
                  <p className="text-xs text-ivory-50/60">{c._count?.products ?? 0} fabrics</p>
                </div>
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
