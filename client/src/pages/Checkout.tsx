import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { MapPin, Plus, Tag, Check } from 'lucide-react';
import { api } from '../api/client';
import type { Address } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useCart } from '../context/CartContext';
import { inr } from '../components/storefront';
import { useSeo } from '../hooks/useSeo';

interface Totals { subtotal: number; discount: number; deliveryCharge: number; gstAmount: number; total: number; couponCode: string | null }

const emptyAddr = { label: 'Home', fullName: '', phone: '', line1: '', line2: '', city: '', state: '', pincode: '', isDefault: false };

export default function CheckoutPage() {
  useSeo({ title: 'Checkout', noindex: true });
  const { user } = useAuth();
  const { lines, refresh } = useCart();
  const navigate = useNavigate();

  const [addresses, setAddresses] = useState<Address[]>([]);
  const [addressId, setAddressId] = useState('');
  const [showNew, setShowNew] = useState(false);
  const [form, setForm] = useState(emptyAddr);
  const [formError, setFormError] = useState('');
  const [coupon, setCoupon] = useState('');
  const [applied, setApplied] = useState('');
  const [totals, setTotals] = useState<Totals | null>(null);
  const [couponError, setCouponError] = useState('');
  const [placing, setPlacing] = useState(false);
  const [error, setError] = useState('');
  const idempotencyKey = useState(() => sessionStorage.getItem('rf_order_key') ?? crypto.randomUUID())[0];

  useEffect(() => {
    api.get<{ addresses: Address[] }>('/api/addresses').then((d) => {
      setAddresses(d.addresses);
      const def = d.addresses.find((a) => a.isDefault) ?? d.addresses[0];
      if (def) setAddressId(def.id);
    }).catch(() => {});
    void refresh();
    sessionStorage.setItem('rf_order_key', idempotencyKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    api.get<Totals>(`/api/cart/summary${applied ? `?coupon=${encodeURIComponent(applied)}` : ''}`)
      .then(setTotals).catch(() => setTotals(null));
  }, [applied, lines.length]);

  async function saveAddress(e: React.FormEvent) {
    e.preventDefault(); setFormError('');
    try {
      const d = await api.post<{ address: Address }>('/api/addresses', form);
      setAddresses((p) => [...p, d.address]);
      setAddressId(d.address.id); setShowNew(false);
    } catch (err) { setFormError((err as Error).message); }
  }

  async function applyCoupon() {
    setCouponError('');
    if (!coupon.trim()) { setApplied(''); return; }
    try {
      const d = await api.get<Totals>(`/api/cart/summary?coupon=${encodeURIComponent(coupon.trim())}`);
      setTotals(d); setApplied(coupon.trim().toUpperCase()); setCoupon('');
    } catch (err) { setCouponError((err as Error).message); }
  }

  async function placeOrder() {
    if (!addressId || placing) return;
    setPlacing(true); setError('');
    try {
      const d = await api.post<{ order: { orderNumber: string } }>('/api/orders', {
        addressId, paymentMethod: 'COD', couponCode: applied || undefined, idempotencyKey,
      });
      sessionStorage.removeItem('rf_order_key');
      navigate(`/order-confirmation/${d.order.orderNumber}`, { replace: true });
    } catch (err) {
      setError((err as Error).message);
      setPlacing(false);
    }
  }

  if (!user) return null; // ProtectedRoute guards
  if (lines.length === 0) {
    return (
      <div className="mx-auto max-w-md px-6 py-24 text-center">
        <h1 className="font-display text-3xl text-navy-800">Nothing to checkout</h1>
        <Link to="/shop" className="mt-6 inline-block rounded-sm bg-navy-800 px-8 py-3 text-xs uppercase tracking-widest text-ivory-50">Browse fabrics</Link>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6">
      <h1 className="font-display text-3xl text-navy-800 sm:text-4xl">Checkout</h1>
      <div className="mt-2 flex items-center gap-2 text-xs uppercase tracking-widest text-charcoal-700/50">
        <Check size={13} className="text-emerald-600" /> Cart <span>→</span> Address <span>→</span> <span className="text-navy-800">Payment & Review</span>
      </div>

      <div className="mt-8 grid gap-10 lg:grid-cols-[1fr_400px]">
        <div className="space-y-8">
          {/* Delivery address */}
          <section className="rounded-sm border border-ivory-200 bg-white p-6">
            <h2 className="flex items-center gap-2 font-display text-xl text-navy-800"><MapPin size={18} className="text-gold-600" /> Delivery Address</h2>
            <div className="mt-4 space-y-2">
              {addresses.map((a) => (
                <label key={a.id} className={`flex cursor-pointer items-start gap-3 rounded-sm border p-4 ${addressId === a.id ? 'border-gold-500 bg-gold-500/5' : 'border-ivory-200 hover:border-navy-800/40'}`}>
                  <input type="radio" name="addr" checked={addressId === a.id} onChange={() => setAddressId(a.id)} className="mt-1 accent-gold-600" />
                  <span className="text-sm">
                    <span className="font-medium text-navy-800">{a.fullName} <span className="text-charcoal-700/50">· {a.label}</span></span>
                    <span className="block text-charcoal-700/70">{a.line1}{a.line2 ? `, ${a.line2}` : ''}, {a.city}, {a.state} {a.pincode}</span>
                    <span className="block text-charcoal-700/50">{a.phone}</span>
                  </span>
                </label>
              ))}
              {!showNew && (
                <button onClick={() => setShowNew(true)} className="flex items-center gap-2 rounded-sm border border-dashed border-ivory-200 px-4 py-3 text-xs uppercase tracking-widest text-navy-800 hover:border-gold-500">
                  <Plus size={14} /> Add new address
                </button>
              )}
            </div>
            {showNew && (
              <form onSubmit={saveAddress} className="mt-4 grid gap-3 rounded-sm border border-ivory-200 bg-ivory-50/50 p-4 sm:grid-cols-2">
                {([
                  ['label', 'Label (Home/Office)'], ['fullName', 'Full name'], ['phone', 'Mobile (10 digits)'],
                  ['line1', 'Address line 1'], ['line2', 'Address line 2 (optional)'], ['city', 'City'],
                  ['state', 'State'], ['pincode', 'Pincode (6 digits)'],
                ] as const).map(([k, ph]) => (
                  <input key={k} placeholder={ph} value={form[k]} required={k !== 'line2' && k !== 'label'}
                    onChange={(e) => setForm((f) => ({ ...f, [k]: e.target.value }))}
                    className="rounded-sm border border-ivory-200 bg-white px-3 py-2.5 text-sm outline-none focus:border-gold-500" />
                ))}
                <label className="flex items-center gap-2 text-sm text-charcoal-900/80 sm:col-span-2">
                  <input type="checkbox" checked={form.isDefault} onChange={(e) => setForm((f) => ({ ...f, isDefault: e.target.checked }))} className="accent-gold-600" />
                  Set as default address
                </label>
                {formError && <p className="text-sm text-red-600 sm:col-span-2">{formError}</p>}
                <div className="flex gap-2 sm:col-span-2">
                  <button type="submit" className="rounded-sm bg-navy-800 px-6 py-2.5 text-xs uppercase tracking-widest text-ivory-50">Save address</button>
                  <button type="button" onClick={() => setShowNew(false)} className="rounded-sm border border-ivory-200 px-6 py-2.5 text-xs uppercase tracking-widest text-charcoal-700/70">Cancel</button>
                </div>
              </form>
            )}
          </section>

          {/* Payment method */}
          <section className="rounded-sm border border-ivory-200 bg-white p-6">
            <h2 className="font-display text-xl text-navy-800">Payment Method</h2>
            <label className="mt-4 flex cursor-pointer items-center gap-3 rounded-sm border border-gold-500 bg-gold-500/5 p-4">
              <input type="radio" checked readOnly className="accent-gold-600" />
              <span className="text-sm font-medium text-navy-800">Cash on Delivery <span className="ml-2 text-xs font-normal text-emerald-700">Available</span></span>
            </label>
            <p className="mt-3 text-xs text-charcoal-700/50">UPI & cards via Razorpay arrive in the next release. Your order will be marked Placed (payment pending) for COD.</p>
          </section>
        </div>

        {/* Summary */}
        <aside className="h-fit rounded-sm border border-ivory-200 bg-white p-6 lg:sticky lg:top-28">
          <h2 className="font-display text-xl text-navy-800">Order Summary</h2>
          <ul className="mt-4 max-h-56 space-y-3 overflow-y-auto pr-1">
            {lines.map((l) => (
              <li key={l.key} className="flex justify-between gap-3 text-sm">
                <span className="min-w-0 truncate text-charcoal-900/80">{l.name} <span className="text-charcoal-700/50">× {l.quantity}{l.sellingUnit === 'METRE' ? 'm' : ''}</span></span>
                <span className="shrink-0 font-medium">{inr(l.lineTotal)}</span>
              </li>
            ))}
          </ul>

          <div className="mt-4 border-t border-ivory-200 pt-4">
            <div className="flex gap-2">
              <input value={coupon} onChange={(e) => setCoupon(e.target.value)} placeholder="Coupon code"
                className="flex-1 rounded-sm border border-ivory-200 px-3 py-2.5 text-sm uppercase outline-none focus:border-gold-500" />
              <button onClick={() => void applyCoupon()} className="rounded-sm border border-navy-800 px-4 text-xs uppercase tracking-widest text-navy-800 hover:bg-navy-800 hover:text-ivory-50">Apply</button>
            </div>
            {applied && <p className="mt-2 flex items-center gap-1 text-xs text-emerald-700"><Tag size={12} /> {applied} applied <button className="text-red-600" onClick={() => { setApplied(''); setCoupon(''); }}>remove</button></p>}
            {couponError && <p className="mt-2 text-xs text-red-600">{couponError}</p>}
          </div>

          {totals && (
            <dl className="mt-4 space-y-2 border-t border-ivory-200 pt-4 text-sm">
              <div className="flex justify-between"><dt className="text-charcoal-700/60">Subtotal</dt><dd>{inr(totals.subtotal)}</dd></div>
              {totals.discount > 0 && <div className="flex justify-between text-emerald-700"><dt>Discount</dt><dd>−{inr(totals.discount)}</dd></div>}
              <div className="flex justify-between"><dt className="text-charcoal-700/60">Delivery</dt><dd>{totals.deliveryCharge === 0 ? 'FREE' : inr(totals.deliveryCharge)}</dd></div>
              {totals.gstAmount > 0 && <div className="flex justify-between"><dt className="text-charcoal-700/60">GST</dt><dd>{inr(totals.gstAmount)}</dd></div>}
              <div className="flex justify-between border-t border-ivory-200 pt-3 text-base font-semibold text-navy-800"><dt>Total</dt><dd>{inr(totals.total)}</dd></div>
            </dl>
          )}

          {error && <p className="mt-3 rounded-sm bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}
          <button onClick={() => void placeOrder()} disabled={placing || !addressId || !totals}
            className="mt-5 w-full rounded-sm bg-navy-800 py-4 text-xs font-medium uppercase tracking-widest text-ivory-50 hover:bg-navy-700 disabled:cursor-not-allowed disabled:opacity-50">
            {placing ? 'Placing order…' : 'Place Order · COD'}
          </button>
          <p className="mt-3 text-center text-[11px] text-charcoal-700/40">Prices, stock & discounts are verified on the server.</p>
        </aside>
      </div>
    </div>
  );
}
