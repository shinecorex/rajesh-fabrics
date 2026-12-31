import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Package, FolderTree, Palette, Boxes, Users, AlertTriangle } from 'lucide-react';
import { api } from '../../api/client';
import { Spinner, Badge } from '../../components/admin/ui';

interface Stats {
  products: { total: number; active: number };
  categories: number;
  colours: number;
  variants: { total: number; active: number };
  stock: { total: number; lowStock: number; outOfStock: number };
  customers: number;
  recentProducts: { id: string; name: string; sku: string; isActive: boolean; createdAt: string;
    images: { url: string }[] }[];
}

export default function AdminDashboard() {
  const [stats, setStats] = useState<Stats | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    api.get<Stats>('/api/admin/dashboard/stats').then(setStats).catch((e) => setError(e.message));
  }, []);

  if (error) return <div className="rounded-sm border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-300">{error}</div>;
  if (!stats) return <Spinner />;

  const cards = [
    { label: 'Products', value: `${stats.products.active}/${stats.products.total}`, icon: Package, to: '/control-panel-secure/products' },
    { label: 'Categories', value: stats.categories, icon: FolderTree, to: '/control-panel-secure/categories' },
    { label: 'Colours', value: stats.colours, icon: Palette, to: '/control-panel-secure/colours' },
    { label: 'Variants', value: `${stats.variants.active}/${stats.variants.total}`, icon: Boxes, to: '/control-panel-secure/inventory' },
    { label: 'Total Stock', value: stats.stock.total, icon: Boxes, to: '/control-panel-secure/inventory' },
    { label: 'Customers', value: stats.customers, icon: Users, to: '/control-panel-secure/dashboard' },
  ];

  return (
    <div className="space-y-8">
      <div>
        <h1 className="font-display text-2xl text-ivory-50">Dashboard</h1>
        <p className="text-sm text-ivory-50/50">Store overview at a glance</p>
      </div>

      {(stats.stock.lowStock > 0 || stats.stock.outOfStock > 0) && (
        <div className="flex items-center gap-3 rounded-sm border border-amber-500/30 bg-amber-500/10 px-4 py-3 text-sm text-amber-200">
          <AlertTriangle size={16} />
          {stats.stock.outOfStock} variant(s) out of stock · {stats.stock.lowStock} low on stock —
          <Link to="/control-panel-secure/inventory" className="ml-auto font-medium underline">Review inventory</Link>
        </div>
      )}

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {cards.map(({ label, value, icon: Icon, to }) => (
          <Link key={label} to={to}
            className="rounded-sm border border-ivory-50/10 bg-navy-900/50 p-5 transition-colors hover:border-gold-500/40">
            <Icon className="text-gold-400" size={20} />
            <p className="mt-3 text-2xl font-light text-ivory-50">{value}</p>
            <p className="text-xs uppercase tracking-widest text-ivory-50/50">{label}</p>
          </Link>
        ))}
      </div>

      <div className="rounded-sm border border-ivory-50/10 bg-navy-900/50">
        <div className="flex items-center justify-between border-b border-ivory-50/10 px-5 py-3">
          <h2 className="text-sm font-semibold uppercase tracking-widest text-ivory-50/70">Recently added products</h2>
          <Link to="/control-panel-secure/products/new" className="text-xs uppercase tracking-widest text-gold-400 hover:text-gold-300">+ Add product</Link>
        </div>
        {stats.recentProducts.length === 0 ? (
          <p className="px-5 py-8 text-sm text-ivory-50/40">No products yet. Add your first fabric to get started.</p>
        ) : (
          <ul className="divide-y divide-ivory-50/5">
            {stats.recentProducts.map((p) => (
              <li key={p.id} className="flex items-center gap-4 px-5 py-3">
                {p.images[0] ? (
                  <img src={p.images[0].url} alt="" className="h-10 w-10 rounded-sm object-cover" />
                ) : (
                  <div className="flex h-10 w-10 items-center justify-center rounded-sm bg-ivory-50/5 text-ivory-50/30"><Package size={16} /></div>
                )}
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm text-ivory-50">{p.name}</p>
                  <p className="text-xs text-ivory-50/40">{p.sku}</p>
                </div>
                <Badge tone={p.isActive ? 'green' : 'neutral'}>{p.isActive ? 'Active' : 'Inactive'}</Badge>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
