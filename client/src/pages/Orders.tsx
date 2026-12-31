import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Package, ChevronRight } from 'lucide-react';
import { api } from '../api/client';
import { inr } from '../components/storefront';
import { useSeo } from '../hooks/useSeo';

interface OrderRow {
  id: string; orderNumber: string; status: string; paymentStatus: string; paymentMethod: string;
  totalAmount: string; itemCount: number; city: string; state: string; createdAt: string;
}

const statusColor: Record<string, string> = {
  PLACED: 'bg-amber-100 text-amber-800', CONFIRMED: 'bg-blue-100 text-blue-800',
  PACKED: 'bg-indigo-100 text-indigo-800', SHIPPED: 'bg-violet-100 text-violet-800',
  DELIVERED: 'bg-emerald-100 text-emerald-800', CANCELLED: 'bg-red-100 text-red-700',
};

export default function OrdersPage() {
  useSeo({ title: 'My Orders', noindex: true });
  const [orders, setOrders] = useState<OrderRow[]>([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    try { setOrders((await api.get<{ orders: OrderRow[] }>('/api/orders')).orders); }
    catch { setOrders([]); }
    finally { setLoading(false); }
  }, []);
  useEffect(() => { void load(); }, [load]);

  return (
    <div className="mx-auto max-w-4xl px-4 py-14 sm:px-6">
      <h1 className="font-display text-3xl text-navy-800 sm:text-4xl">My Orders</h1>
      {loading ? (
        <div className="mt-8 space-y-3">{Array.from({ length: 3 }).map((_, i) => <div key={i} className="h-20 animate-pulse rounded-sm bg-ivory-200" />)}</div>
      ) : orders.length === 0 ? (
        <div className="mt-10 rounded-sm border border-dashed border-ivory-200 bg-white px-6 py-20 text-center">
          <Package size={36} className="mx-auto text-charcoal-700/30" />
          <p className="mt-4 font-display text-2xl text-navy-800">No orders yet</p>
          <Link to="/shop" className="mt-6 inline-block rounded-sm bg-navy-800 px-8 py-3 text-xs uppercase tracking-widest text-ivory-50">Start shopping</Link>
        </div>
      ) : (
        <ul className="mt-8 space-y-3">
          {orders.map((o) => (
            <li key={o.id}>
              <Link to={`/orders/${o.id}`} className="flex items-center justify-between gap-4 rounded-sm border border-ivory-200 bg-white p-5 transition-shadow hover:shadow-md">
                <div>
                  <p className="font-mono text-sm font-medium text-navy-800">{o.orderNumber}</p>
                  <p className="mt-1 text-xs text-charcoal-700/60">
                    {new Date(o.createdAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })} · {o.itemCount} item(s) · {o.city}, {o.state}
                  </p>
                </div>
                <div className="flex items-center gap-4">
                  <div className="text-right">
                    <p className="font-medium text-navy-800">{inr(o.totalAmount)}</p>
                    <span className={`mt-1 inline-block rounded-full px-2.5 py-0.5 text-[11px] font-medium ${statusColor[o.status] ?? 'bg-ivory-100 text-charcoal-700'}`}>{o.status}</span>
                  </div>
                  <ChevronRight size={16} className="text-charcoal-700/40" />
                </div>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
