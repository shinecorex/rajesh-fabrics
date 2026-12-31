import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ChevronRight, MapPin } from 'lucide-react';
import { api } from '../api/client';
import { ProductImage, inr } from '../components/storefront';
import { useSeo } from '../hooks/useSeo';

interface Order {
  id: string; orderNumber: string; status: string; paymentStatus: string; paymentMethod: string;
  subtotal: string; discount: string; deliveryCharge: string; gstAmount: string; totalAmount: string;
  couponCode?: string | null; notes?: string | null; createdAt: string;
  address: { label: string; fullName: string; phone: string; line1: string; line2?: string | null; city: string; state: string; pincode: string; country: string };
  items: { id: string; productName: string; sku: string; colorName?: string | null; quantity: string; unitPrice: string; totalPrice: string; product?: { slug: string; images?: { url: string }[] } }[];
}

export default function OrderDetailPage() {
  const { id } = useParams();
  useSeo({ title: 'Order Details', noindex: true });
  const [order, setOrder] = useState<Order | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    api.get<{ order: Order }>(`/api/orders/${id}`).then((d) => setOrder(d.order)).catch((e) => setError(e.message));
  }, [id]);

  if (error) return <div className="mx-auto max-w-md px-6 py-24 text-center"><h1 className="font-display text-2xl text-navy-800">Order not found</h1><p className="mt-2 text-sm text-charcoal-700/60">{error}</p><Link to="/orders" className="mt-6 inline-block text-sm text-navy-800 underline">Back to orders</Link></div>;
  if (!order) return <div className="mx-auto max-w-4xl px-6 py-24"><div className="h-64 animate-pulse rounded-sm bg-ivory-200" /></div>;

  return (
    <div className="mx-auto max-w-4xl px-4 py-12 sm:px-6">
      <nav className="mb-4 flex items-center gap-1.5 text-xs uppercase tracking-widest text-charcoal-700/50">
        <Link to="/orders" className="hover:text-navy-800">My Orders</Link><ChevronRight size={12}/><span className="text-navy-800">{order.orderNumber}</span>
      </nav>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-mono text-2xl font-medium text-navy-800">{order.orderNumber}</h1>
          <p className="mt-1 text-sm text-charcoal-700/60">{new Date(order.createdAt).toLocaleString('en-IN', { day: 'numeric', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit' })}</p>
        </div>
        <div className="flex gap-2">
          <span className="rounded-full bg-navy-800 px-3 py-1 text-xs font-medium text-ivory-50">{order.status}</span>
          <span className="rounded-full border border-ivory-200 px-3 py-1 text-xs font-medium text-charcoal-700">{order.paymentMethod} · {order.paymentStatus}</span>
        </div>
      </div>

      <div className="mt-8 grid gap-6 lg:grid-cols-[1fr_320px]">
        <div className="space-y-6">
          <section className="rounded-sm border border-ivory-200 bg-white p-6">
            <h2 className="font-display text-lg text-navy-800">Items</h2>
            <ul className="mt-3 divide-y divide-ivory-100">
              {order.items.map((i) => (
                <li key={i.id} className="flex items-center gap-4 py-3">
                  <Link to={`/product/${i.product?.slug ?? '#'}`} className="block h-16 w-14 shrink-0 overflow-hidden bg-ivory-100">
                    <ProductImage src={i.product?.images?.[0]?.url} alt={i.productName} className="h-full w-full object-cover" />
                  </Link>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium text-navy-800">{i.productName}</p>
                    <p className="text-xs text-charcoal-700/50">{i.colorName ? `${i.colorName} · ` : ''}SKU {i.sku} · {Number(i.quantity)} × {inr(i.unitPrice)}</p>
                  </div>
                  <span className="text-sm font-medium">{inr(i.totalPrice)}</span>
                </li>
              ))}
            </ul>
          </section>
          <section className="rounded-sm border border-ivory-200 bg-white p-6">
            <h2 className="flex items-center gap-2 font-display text-lg text-navy-800"><MapPin size={16} className="text-gold-600" /> Delivery Address</h2>
            <p className="mt-3 text-sm text-charcoal-900/80">{order.address.fullName} <span className="text-charcoal-700/50">({order.address.label})</span><br />{order.address.line1}{order.address.line2 ? `, ${order.address.line2}` : ''}<br />{order.address.city}, {order.address.state} {order.address.pincode}, {order.address.country}<br /><span className="text-charcoal-700/60">{order.address.phone}</span></p>
            {order.notes && <p className="mt-3 rounded-sm bg-ivory-100 px-3 py-2 text-xs text-charcoal-700/70">Note: {order.notes}</p>}
          </section>
        </div>
        <aside className="h-fit rounded-sm border border-ivory-200 bg-white p-6">
          <h2 className="font-display text-lg text-navy-800">Payment Summary</h2>
          <dl className="mt-3 space-y-2 text-sm">
            <div className="flex justify-between"><dt className="text-charcoal-700/60">Subtotal</dt><dd>{inr(order.subtotal)}</dd></div>
            {Number(order.discount) > 0 && <div className="flex justify-between text-emerald-700"><dt>Discount{order.couponCode ? ` (${order.couponCode})` : ''}</dt><dd>−{inr(order.discount)}</dd></div>}
            <div className="flex justify-between"><dt className="text-charcoal-700/60">Delivery</dt><dd>{Number(order.deliveryCharge) === 0 ? 'FREE' : inr(order.deliveryCharge)}</dd></div>
            {Number(order.gstAmount) > 0 && <div className="flex justify-between"><dt className="text-charcoal-700/60">GST</dt><dd>{inr(order.gstAmount)}</dd></div>}
            <div className="flex justify-between border-t border-ivory-200 pt-2 text-base font-semibold text-navy-800"><dt>Total</dt><dd>{inr(order.totalAmount)}</dd></div>
          </dl>
        </aside>
      </div>
    </div>
  );
}
