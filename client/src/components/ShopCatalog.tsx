import { useCallback, useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Grid3X3, List, SlidersHorizontal, X } from 'lucide-react';
import { api } from '../api/client';
import type { PublicCategory, StoreProduct, Pagination, Colour } from '../api/client';
import { ProductCard, inr } from './storefront';

interface CatalogProps {
  /** fixed category slug/id to scope the catalog (category pages) */
  fixedCategory?: string;
  title?: string;
  subtitle?: string;
}

const SORTS = [
  { value: 'newest', label: 'Newest first' },
  { value: 'price_asc', label: 'Price: low → high' },
  { value: 'price_desc', label: 'Price: high → low' },
  { value: 'name', label: 'Name A–Z' },
];

export default function ShopCatalog({ fixedCategory, title = 'Shop', subtitle }: CatalogProps) {
  const [params, setParams] = useSearchParams();
  const [products, setProducts] = useState<StoreProduct[]>([]);
  const [pagination, setPagination] = useState<Pagination>({ page: 1, pageSize: 24, total: 0, pages: 0 });
  const [categories, setCategories] = useState<PublicCategory[]>([]);
  const [colours, setColours] = useState<Colour[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [layout, setLayout] = useState<'grid' | 'list'>('grid');
  const [filtersOpen, setFiltersOpen] = useState(false);

  const q = {
    search: params.get('q') ?? '',
    category: fixedCategory ?? params.get('category') ?? '',
    colour: params.get('colour') ?? '',
    material: params.get('material') ?? '',
    minPrice: params.get('min') ?? '',
    maxPrice: params.get('max') ?? '',
    unit: params.get('unit') ?? '',
    stock: params.get('stock') ?? '',
    featured: params.get('featured') ?? '',
    sort: params.get('sort') ?? 'newest',
    page: params.get('page') ?? '1',
  };

  const setParam = useCallback((key: string, value: string) => {
    setParams((prev) => {
      const next = new URLSearchParams(prev);
      if (value) next.set(key, value); else next.delete(key);
      if (key !== 'page') next.delete('page');
      return next;
    }, { replace: false });
  }, [setParams]);

  useEffect(() => {
    api.get<{ categories: PublicCategory[] }>('/api/categories').then((d) => setCategories(d.categories)).catch(() => {});
    api.get<{ colours: Colour[] }>('/api/colours').then((d) => setColours(d.colours)).catch(() => {});
  }, []);

  const load = useCallback(async () => {
    setLoading(true); setError('');
    try {
      const sp = new URLSearchParams({ page: q.page, pageSize: '24' });
      for (const [k, v] of Object.entries(q)) {
        if (v && k !== 'page') {
          if (k === 'category' && fixedCategory) continue;
          sp.set(k === 'minPrice' ? 'minPrice' : k === 'maxPrice' ? 'maxPrice' : k, v);
        }
      }
      if (fixedCategory) sp.set('category', fixedCategory);
      const data = await api.get<{ products: StoreProduct[]; pagination: Pagination }>(`/api/products?${sp}`);
      setProducts(data.products); setPagination(data.pagination);
    } catch (e) { setError((e as Error).message); }
    finally { setLoading(false); }
  }, [q.page, q.search, q.category, q.colour, q.material, q.minPrice, q.maxPrice, q.unit, q.stock, q.featured, q.sort, fixedCategory]);

  useEffect(() => { void load(); }, [load]);

  const materials = useMemo(() => {
    const set = new Set<string>();
    products.forEach((p) => p.material && set.add(p.material));
    return [...set].sort();
  }, [products]);

  const hasFilters = !!(q.search || q.colour || q.material || q.minPrice || q.maxPrice || q.unit || q.stock || q.featured || (!fixedCategory && q.category));

  const filterPanel = (
    <div className="space-y-6">
      {!fixedCategory && (
        <div>
          <h4 className="mb-2 text-xs font-semibold uppercase tracking-[0.2em] text-charcoal-700/60">Category</h4>
          <select value={q.category} onChange={(e) => setParam('category', e.target.value)}
            className="w-full rounded-sm border border-ivory-200 bg-white px-3 py-2.5 text-sm outline-none focus:border-gold-500">
            <option value="">All categories</option>
            {categories.map((c) => (
              <option key={c.id} value={c.slug}>{c.name}</option>
            ))}
          </select>
        </div>
      )}
      {colours.length > 0 && (
        <div>
          <h4 className="mb-2 text-xs font-semibold uppercase tracking-[0.2em] text-charcoal-700/60">Colour</h4>
          <select value={q.colour} onChange={(e) => setParam('colour', e.target.value)}
            className="w-full rounded-sm border border-ivory-200 bg-white px-3 py-2.5 text-sm outline-none focus:border-gold-500">
            <option value="">All colours</option>
            {colours.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
        </div>
      )}
      <div>
        <h4 className="mb-2 text-xs font-semibold uppercase tracking-[0.2em] text-charcoal-700/60">Price (₹)</h4>
        <div className="flex items-center gap-2">
          <input type="number" min="0" placeholder="Min" value={q.minPrice}
            onChange={(e) => setParam('minPrice', e.target.value)}
            className="w-full rounded-sm border border-ivory-200 bg-white px-3 py-2 text-sm outline-none focus:border-gold-500" />
          <span className="text-charcoal-700/40">–</span>
          <input type="number" min="0" placeholder="Max" value={q.maxPrice}
            onChange={(e) => setParam('maxPrice', e.target.value)}
            className="w-full rounded-sm border border-ivory-200 bg-white px-3 py-2 text-sm outline-none focus:border-gold-500" />
        </div>
      </div>
      <div>
        <h4 className="mb-2 text-xs font-semibold uppercase tracking-[0.2em] text-charcoal-700/60">Selling unit</h4>
        <div className="flex gap-2">
          {['', 'METRE', 'PIECE'].map((u) => (
            <button key={u} onClick={() => setParam('unit', u)}
              className={`flex-1 rounded-sm border px-2 py-2 text-xs uppercase tracking-wider ${q.unit === u ? 'border-navy-800 bg-navy-800 text-ivory-50' : 'border-ivory-200 text-charcoal-700/70 hover:border-navy-800'}`}>
              {u === '' ? 'All' : u === 'METRE' ? 'Metre' : 'Piece'}
            </button>
          ))}
        </div>
      </div>
      <div>
        <h4 className="mb-2 text-xs font-semibold uppercase tracking-[0.2em] text-charcoal-700/60">Availability</h4>
        <label className="flex items-center gap-2 text-sm text-charcoal-900/80">
          <input type="checkbox" checked={q.stock === 'in'} onChange={(e) => setParam('stock', e.target.checked ? 'in' : '')}
            className="h-4 w-4 accent-gold-500" />
          In stock only
        </label>
      </div>
      {materials.length > 0 && (
        <div>
          <h4 className="mb-2 text-xs font-semibold uppercase tracking-[0.2em] text-charcoal-700/60">Material</h4>
          <select value={q.material} onChange={(e) => setParam('material', e.target.value)}
            className="w-full rounded-sm border border-ivory-200 bg-white px-3 py-2.5 text-sm outline-none focus:border-gold-500">
            <option value="">All materials</option>
            {materials.map((m) => <option key={m} value={m}>{m}</option>)}
          </select>
        </div>
      )}
      {hasFilters && (
        <button onClick={() => setParams(fixedCategory ? { category: fixedCategory } : {})}
          className="flex w-full items-center justify-center gap-2 rounded-sm border border-red-200 px-4 py-2.5 text-xs uppercase tracking-widest text-red-600 hover:bg-red-50">
          <X size={14} /> Clear filters
        </button>
      )}
    </div>
  );

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6">
      <div className="mb-8">
        <h1 className="font-display text-3xl text-navy-800 sm:text-4xl">{title}</h1>
        {subtitle && <p className="mt-2 text-sm text-charcoal-700/60">{subtitle}</p>}
        {q.search && <p className="mt-2 text-sm text-charcoal-700/60">Results for “{q.search}” — {pagination.total} product(s)</p>}
      </div>

      <div className="flex flex-col gap-8 lg:flex-row">
        {/* Desktop filters */}
        <aside className="hidden w-60 shrink-0 lg:block">
          <div className="sticky top-28 rounded-sm border border-ivory-200 bg-white p-5">{filterPanel}</div>
        </aside>

        <div className="min-w-0 flex-1">
          {/* Toolbar */}
          <div className="mb-6 flex items-center justify-between gap-3">
            <button onClick={() => setFiltersOpen(true)}
              className="inline-flex items-center gap-2 rounded-sm border border-ivory-200 bg-white px-4 py-2 text-xs uppercase tracking-widest text-navy-800 lg:hidden">
              <SlidersHorizontal size={14} /> Filters
            </button>
            <div className="flex items-center gap-3 ml-auto">
              <select value={q.sort} onChange={(e) => setParam('sort', e.target.value)}
                className="rounded-sm border border-ivory-200 bg-white px-3 py-2 text-sm outline-none focus:border-gold-500">
                {SORTS.map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}
              </select>
              <div className="hidden items-center rounded-sm border border-ivory-200 sm:flex">
                <button onClick={() => setLayout('grid')} className={`p-2 ${layout === 'grid' ? 'bg-navy-800 text-ivory-50' : 'text-charcoal-700/60'}`} aria-label="Grid"><Grid3X3 size={15} /></button>
                <button onClick={() => setLayout('list')} className={`p-2 ${layout === 'list' ? 'bg-navy-800 text-ivory-50' : 'text-charcoal-700/60'}`} aria-label="List"><List size={15} /></button>
              </div>
            </div>
          </div>

          {error && <div className="mb-6 rounded-sm border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{error}</div>}

          {loading ? (
            <div className="grid grid-cols-2 gap-x-5 gap-y-10 md:grid-cols-3 xl:grid-cols-4">
              {Array.from({ length: 8 }).map((_, i) => (
                <div key={i} className="animate-pulse">
                  <div className="aspect-[3/4] rounded-sm bg-ivory-200" />
                  <div className="mt-4 h-3 w-1/3 rounded bg-ivory-200" />
                  <div className="mt-2 h-4 w-3/4 rounded bg-ivory-200" />
                  <div className="mt-2 h-3 w-1/2 rounded bg-ivory-200" />
                </div>
              ))}
            </div>
          ) : products.length === 0 ? (
            <div className="rounded-sm border border-dashed border-ivory-200 bg-white px-6 py-20 text-center">
              <p className="font-display text-2xl text-navy-800">No fabrics found</p>
              <p className="mt-2 text-sm text-charcoal-700/60">
                {q.search ? `Nothing matched “${q.search}”. Try a different term or browse all fabrics.` : 'No products match the selected filters.'}
              </p>
              {hasFilters && (
                <button onClick={() => setParams(fixedCategory ? { category: fixedCategory } : {})}
                  className="mt-6 rounded-sm bg-navy-800 px-6 py-3 text-xs uppercase tracking-widest text-ivory-50 hover:bg-navy-700">
                  Clear filters
                </button>
              )}
            </div>
          ) : layout === 'grid' ? (
            <div className="grid grid-cols-2 gap-x-4 gap-y-8 sm:gap-x-5 md:grid-cols-3 xl:grid-cols-4">
              {products.map((p, i) => <ProductCard key={p.id} product={p} index={i} />)}
            </div>
          ) : (
            <div className="space-y-4">
              {products.map((p) => (
                <a key={p.id} href={`/product/${p.slug}`}
                  className="flex gap-4 rounded-sm border border-ivory-200 bg-white p-3 transition-shadow hover:shadow-md">
                  <div className="h-28 w-24 shrink-0 overflow-hidden bg-ivory-100">
                    {p.images?.[0]?.url
                      ? <img src={p.images[0].url} alt={p.name} loading="lazy" className="h-full w-full object-cover" />
                      : <div className="flex h-full items-center justify-center bg-navy-800 font-display text-2xl text-gold-500/40">R</div>}
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="text-[11px] uppercase tracking-[0.2em] text-charcoal-700/50">{p.category?.name}</p>
                    <h3 className="mt-1 truncate font-display text-lg text-navy-800">{p.name}</h3>
                    <p className="mt-1 text-sm font-medium text-navy-800">{inr(p.price)}
                      <span className="ml-2 text-xs font-normal text-charcoal-700/50">/ {p.sellingUnit === 'METRE' ? 'metre' : 'piece'}</span>
                    </p>
                  </div>
                </a>
              ))}
            </div>
          )}

          {/* Pagination */}
          {pagination.pages > 1 && (
            <div className="mt-10 flex items-center justify-center gap-2">
              {Array.from({ length: Math.min(pagination.pages, 7) }, (_, i) => {
                const page = pagination.pages <= 7 ? i + 1
                  : pagination.page <= 4 ? i + 1
                  : pagination.page >= pagination.pages - 3 ? pagination.pages - 6 + i
                  : pagination.page - 3 + i;
                return (
                  <button key={page} onClick={() => setParam('page', String(page))}
                    className={`h-9 w-9 rounded-sm text-sm ${pagination.page === page ? 'bg-navy-800 text-ivory-50' : 'border border-ivory-200 text-charcoal-700/70 hover:border-navy-800'}`}>
                    {page}
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Mobile filter drawer */}
      {filtersOpen && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <div className="absolute inset-0 bg-black/50" onClick={() => setFiltersOpen(false)} />
          <div className="absolute right-0 top-0 h-full w-80 max-w-[85vw] overflow-y-auto bg-white p-6 shadow-2xl">
            <div className="mb-6 flex items-center justify-between">
              <h3 className="font-display text-xl text-navy-800">Filters</h3>
              <button onClick={() => setFiltersOpen(false)} className="rounded-full p-2 hover:bg-ivory-100" aria-label="Close"><X size={18} /></button>
            </div>
            {filterPanel}
          </div>
        </div>
      )}
    </div>
  );
}
