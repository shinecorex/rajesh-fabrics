import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Search, Plus, Pencil, Trash2, Eye, Star } from 'lucide-react';
import { api } from '../../api/client';
import type { Product, Category, Pagination as Pag } from '../../api/client';
import { Badge, ConfirmDialog, EmptyState, Pagination, Spinner, useToast } from '../../components/admin/ui';

export default function ProductsPage() {
  const toast = useToast();
  const [products, setProducts] = useState<Product[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [pag, setPag] = useState<Pag>({ page: 1, pageSize: 20, total: 0, pages: 0 });
  const [search, setSearch] = useState('');
  const [debounced, setDebounced] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [status, setStatus] = useState('');
  const [sort, setSort] = useState('newest');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [deleteTarget, setDeleteTarget] = useState<Product | null>(null);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    const t = setTimeout(() => setDebounced(search), 350);
    return () => clearTimeout(t);
  }, [search]);

  const load = useCallback(async () => {
    setLoading(true); setError('');
    try {
      const params = new URLSearchParams({ page: String(pag.page), pageSize: '20' });
      if (debounced) params.set('search', debounced);
      if (categoryId) params.set('categoryId', categoryId);
      if (status) params.set('status', status);
      if (sort) params.set('sort', sort);
      const data = await api.get<{ products: Product[]; pagination: Pag }>(`/api/admin/products?${params}`);
      setProducts(data.products); setPag(data.pagination);
    } catch (e) { setError((e as Error).message); }
    finally { setLoading(false); }
  }, [pag.page, debounced, categoryId, status, sort]);

  useEffect(() => { void load(); }, [load]);
  useEffect(() => {
    api.get<{ categories: Category[] }>('/api/admin/categories').then((d) => setCategories(d.categories)).catch(() => {});
  }, []);

  useEffect(() => { setPag((p) => ({ ...p, page: 1 })); }, [debounced, categoryId, status, sort]);

  async function confirmDelete() {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await api.del(`/api/admin/products/${deleteTarget.id}`);
      toast('success', `"${deleteTarget.name}" deleted`);
      setDeleteTarget(null);
      void load();
    } catch (e) {
      toast('error', (e as Error).message);
      setDeleteTarget(null);
    } finally { setDeleting(false); }
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl text-ivory-50">Products</h1>
          <p className="text-sm text-ivory-50/50">{pag.total} product(s)</p>
        </div>
        <Link to="/control-panel-secure/products/new"
          className="inline-flex items-center gap-2 rounded-sm bg-gold-500 px-4 py-2.5 text-xs font-medium uppercase tracking-widest text-white hover:bg-gold-600">
          <Plus size={15} /> Add Product
        </Link>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap gap-3">
        <div className="relative min-w-56 flex-1">
          <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-ivory-50/40" />
          <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search name, SKU…"
            className="w-full rounded-sm border border-ivory-50/15 bg-navy-950/60 py-2.5 pl-9 pr-3 text-sm text-ivory-50 outline-none placeholder:text-ivory-50/30 focus:border-gold-400" />
        </div>
        <select value={categoryId} onChange={(e) => setCategoryId(e.target.value)}
          className="rounded-sm border border-ivory-50/15 bg-navy-950/60 px-3 py-2.5 text-sm text-ivory-50">
          <option value="">All categories</option>
          {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
        </select>
        <select value={status} onChange={(e) => setStatus(e.target.value)}
          className="rounded-sm border border-ivory-50/15 bg-navy-950/60 px-3 py-2.5 text-sm text-ivory-50">
          <option value="">All statuses</option>
          <option value="active">Active</option>
          <option value="inactive">Inactive</option>
        </select>
        <select value={sort} onChange={(e) => setSort(e.target.value)}
          className="rounded-sm border border-ivory-50/15 bg-navy-950/60 px-3 py-2.5 text-sm text-ivory-50">
          <option value="newest">Newest</option>
          <option value="name">Name A–Z</option>
          <option value="price_asc">Price: low → high</option>
          <option value="price_desc">Price: high → low</option>
          <option value="stock">Lowest stock</option>
        </select>
      </div>

      {error && <div className="rounded-sm border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-300">{error}</div>}
      {loading ? <Spinner /> : products.length === 0 ? (
        <EmptyState title="No products found" hint="Try adjusting filters or add a new product." />
      ) : (
        <div className="overflow-x-auto rounded-sm border border-ivory-50/10">
          <table className="w-full min-w-[760px] text-sm">
            <thead>
              <tr className="border-b border-ivory-50/10 bg-navy-950/40 text-left text-[11px] uppercase tracking-widest text-ivory-50/50">
                <th className="px-4 py-3">Product</th>
                <th className="px-4 py-3">Category</th>
                <th className="px-4 py-3">SKU</th>
                <th className="px-4 py-3">Price</th>
                <th className="px-4 py-3">Stock</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-ivory-50/5">
              {products.map((p) => {
                const img = p.images?.[0]?.url;
                const price = Number(p.offerPrice ?? p.regularPrice);
                const totalStock = p.variants?.length
                  ? p.variants.reduce((s, v) => s + Number(v.stock), 0)
                  : Number(p.stock);
                return (
                  <tr key={p.id} className="hover:bg-ivory-50/[0.02]">
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-3">
                        {img ? <img src={img} alt="" className="h-10 w-10 rounded-sm object-cover" />
                          : <div className="flex h-10 w-10 items-center justify-center rounded-sm bg-ivory-50/5 text-ivory-50/30">—</div>}
                        <div>
                          <p className="font-medium text-ivory-50">{p.name}</p>
                          <p className="text-xs text-ivory-50/40">{p.sellingUnit} · {p._count?.variants ?? 0} variant(s)</p>
                        </div>
                        {p.featured && <Star size={13} className="fill-gold-400 text-gold-400" />}
                      </div>
                    </td>
                    <td className="px-4 py-3 text-ivory-50/70">{p.category?.name ?? '—'}</td>
                    <td className="px-4 py-3 font-mono text-xs text-ivory-50/60">{p.sku}</td>
                    <td className="px-4 py-3 text-ivory-50">₹{price.toLocaleString('en-IN')}</td>
                    <td className="px-4 py-3">
                      <Badge tone={totalStock <= 0 ? 'red' : totalStock <= 5 ? 'gold' : 'green'}>{totalStock}</Badge>
                    </td>
                    <td className="px-4 py-3"><Badge tone={p.isActive ? 'green' : 'neutral'}>{p.isActive ? 'Active' : 'Inactive'}</Badge></td>
                    <td className="px-4 py-3">
                      <div className="flex justify-end gap-1">
                        <Link to={`/control-panel-secure/products/${p.id}/edit`} className="rounded-sm p-2 text-ivory-50/60 hover:bg-ivory-50/10 hover:text-ivory-50" title="Edit"><Pencil size={15} /></Link>
                        <Link to={`/control-panel-secure/products/${p.id}`} className="rounded-sm p-2 text-ivory-50/60 hover:bg-ivory-50/10 hover:text-ivory-50" title="View"><Eye size={15} /></Link>
                        <button onClick={() => setDeleteTarget(p)} className="rounded-sm p-2 text-ivory-50/60 hover:bg-red-500/15 hover:text-red-300" title="Delete"><Trash2 size={15} /></button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
      <Pagination page={pag.page} pages={pag.pages} onChange={(p) => setPag((x) => ({ ...x, page: p }))} />

      <ConfirmDialog open={!!deleteTarget} onClose={() => setDeleteTarget(null)} onConfirm={confirmDelete}
        title="Delete product" danger loading={deleting}
        message={`Delete "${deleteTarget?.name}"? This removes its variants and images. Products referenced by orders cannot be deleted.`} />
    </div>
  );
}
