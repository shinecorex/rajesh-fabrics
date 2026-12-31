import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { CheckCircle2, Package, MapPin, ArrowRight } from 'lucide-react';
import { api } from '../api/client';
import { inr } from '../components/storefront';
import { useSeo } from '../hooks/useSeo';

interface Order {
  id: string; orderNumber: string; status: string; paymentStatus: string; paymentMethod: string;
  subtotal: string; discount: string; deliveryCharge: string; gstAmount: string; totalAmount: string;
  createdAt: string; notes?: string | null;
  address: { fullName: string; phone: string; line1: string; line2?: string | null; city: string; state: string; pincode: string };
  items: { id: string; productName: string; sku: string; colorName?: string | null; quantity: string; unitPrice: string; totalPrice: string; product?: { slug: string; images?: { url: string }[] } }[];
  payments: { method: string; status: string; amount: string }[];
}

export default function OrderConfirmationPage() {
  const { orderNumber } = useParams();
  useSeo({ title: 'Order Confirmed', noindex: true });
  const [order, setOrder] = useState<Order | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    api.get<{ order: Order }>(`/api/orders/${orderNumber}`)
      .then((d) => setOrder(d.order))
      .catch((e) => setError(e.message));
  }, [orderNumber]);

  if (error) return <div className="mx-auto max-w-md px-6 py-24 text-center"><h1 className="font-display text-2xl text-navy-800">Order not found</h1><p className="mt-2 text-sm text-charcoal-700/60">{error}</p><Link to="/orders" className="mt-6 inline-block text-sm text-navy-800 underline">My Orders</Link></div>;
  if (!order) return <div className="mx-auto max-w-3xl px-6 py-24"><div className="h-64 animate-pulse rounded-sm bg-ivory-200" /></div>;

  return (
    <div className="mx-auto max-w-3xl px-4 py-14 sm:px-6">
      <div className="text-center">
        <CheckCircle2 size={52} className="mx-auto text-emerald-600" strokeWidth={1.5} />
        <h1 className="mt-4 font-display text-3xl text-navy-800 sm:text-4xl">Order Confirmed</h1>
        <p className="mt-2 text-sm text-charcoal-700/60">Thank you for shopping with Rajesh Fabrics.</p>
        <p className="mt-3 inline-block rounded-sm bg-navy-800 px-5 py-2 font-mono text-sm tracking-widest text-gold-300">{order.orderNumber}</p>
      </div>

      <div className="mt-10 space-y-6">
        <section className="rounded-sm border border-ivory-200 bg-white p-6">
          <h2 className="flex items-center gap-2 font-display text-lg text-navy-800"><Package size={17} className="text-gold-600" /> Items</h2>
          <ul className="mt-3 divide-y divide-ivory-100">
            {order.items.map((i) => (
              <li key={i.id} className="flex justify-between py-3 text-sm">
                <span>{i.productName}{i.colorName ? ` · ${i.colorName}` : ''} <span className="text-charcoal-700/50">× {Number(i.quantity)} · SKU {i.sku}</span></span>
                <span className="font-medium">{inr(i.totalPrice)}</span>
              </li>
            ))}
          </ul>
          <dl className="mt-3 space-y-1 border-t border-ivory-200 pt-3 text-sm">
            <div className="flex justify-between"><dt className="text-charcoal-700/60">Subtotal</dt><dd>{inr(order.subtotal)}</dd></div>
            {Number(order.discount) > 0 && <div className="flex justify-between text-emerald-700"><dt>Discount</dt><dd>−{inr(order.discount)}</dd></div>}
            <div className="flex justify-between"><dt className="text-charcoal-700/60">Delivery</dt><dd>{Number(order.deliveryCharge) === 0 ? 'FREE' : inr(order.deliveryCharge)}</dd></div>
            {Number(order.gstAmount) > 0 && <div className="flex justify-between"><dt className="text-charcoal-700/60">GST</dt><dd>{inr(order.gstAmount)}</dd></div>}
            <div className="flex justify-between border-t border-ivory-200 pt-2 text-base font-semibold text-navy-800"><dt>Total</dt><dd>{inr(order.totalAmount)}</dd></div>
          </dl>
        </section>

        <section className="grid gap-6 sm:grid-cols-2">
          <div className="rounded-sm border border-ivory-200 bg-white p-6">
            <h2 className="flex items-center gap-2 font-display text-lg text-navy-800"><MapPin size={17} className="text-gold-600" /> Delivery</h2>
            <p className="mt-3 text-sm text-charcoal-900/80">{order.address.fullName}<br />{order.address.line1}{order.address.line2 ? `, ${order.address.line2}` : ''}<br />{order.address.city}, {order.address.state} {order.address.pincode}<br /><span className="text-charcoal-700/60">{order.address.phone}</span></p>
          </div>
          <div className="rounded-sm border border-ivory-200 bg-white p-6">
            <h2 className="font-display text-lg text-navy-800">Status</h2>
            <dl className="mt-3 space-y-2 text-sm">
              <div className="flex justify-between"><dt className="text-charcoal-700/60">Order status</dt><dd className="font-medium">{order.status}</dd></div>
              <div className="flex justify-between"><dt className="text-charcoal-700/60">Payment</dt><dd className="font-medium">{order.paymentMethod} · {order.paymentStatus}</dd></div>
              <div className="flex justify-between"><dt className="text-charcoal-700/60">Placed on</dt><dd>{new Date(order.createdAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric' })}</dd></div>
            </dl>
            {order.paymentMethod === 'COD' && <p className="mt-3 text-xs text-charcoal-700/50">Pay in cash when your order is delivered.</p>}
          </div>
        </section>
      </div>

      <div className="mt-10 flex flex-wrap justify-center gap-3">
        <Link to="/orders" className="rounded-sm bg-navy-800 px-8 py-3.5 text-xs uppercase tracking-widest text-ivory-50 hover:bg-navy-700">View My Orders</Link>
        <Link to="/shop" className="inline-flex items-center gap-2 rounded-sm border border-navy-800 px-8 py-3.5 text-xs uppercase tracking-widest text-navy-800 hover:bg-navy-800 hover:text-ivory-50">Continue Shopping <ArrowRight size={13} /></Link>
      </div>
    </div>
  );
}
