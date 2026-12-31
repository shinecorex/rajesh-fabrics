import { Link } from 'react-router-dom';
import { Minus, Plus, Trash2, ShoppingBag, ArrowRight } from 'lucide-react';
import { useCart } from '../context/CartContext';
import { ProductImage, inr } from '../components/storefront';
import { useSeo } from '../hooks/useSeo';
import { useAuth } from '../context/AuthContext';

export default function CartPage() {
  useSeo({ title: 'Shopping Cart', noindex: true });
  const { lines, subtotal, setQty, remove, clear, loading } = useCart();
  const { user } = useAuth();

  if (loading) return <div className="mx-auto max-w-5xl px-6 py-24"><div className="h-64 animate-pulse rounded-sm bg-ivory-200" /></div>;

  if (lines.length === 0) {
    return (
      <div className="mx-auto flex max-w-md flex-col items-center px-6 py-24 text-center">
        <ShoppingBag size={44} className="text-gold-500" strokeWidth={1.25} />
        <h1 className="mt-6 font-display text-3xl text-navy-800">Your cart is empty</h1>
        <p className="mt-3 text-sm text-charcoal-700/60">Discover premium fabrics curated for the modern wardrobe.</p>
        <Link to="/shop" className="mt-8 inline-flex items-center gap-2 rounded-sm bg-navy-800 px-8 py-3.5 text-xs uppercase tracking-widest text-ivory-50 hover:bg-navy-700">
          Continue Shopping <ArrowRight size={14} />
        </Link>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6">
      <h1 className="font-display text-3xl text-navy-800 sm:text-4xl">Shopping Cart</h1>
      <p className="mt-2 text-sm text-charcoal-700/60">{lines.length} item(s) · prices & stock revalidated at checkout</p>

      <div className="mt-8 grid gap-10 lg:grid-cols-[1fr_360px]">
        <div className="space-y-4">
          {lines.map((l) => {
            const step = l.qtyIncrement || 1;
            const maxQty = l.stock === Infinity ? undefined : l.stock;
            return (
              <div key={l.key} className="flex gap-4 rounded-sm border border-ivory-200 bg-white p-4">
                <Link to={`/product/${l.slug}`} className="block h-24 w-20 shrink-0 overflow-hidden bg-ivory-100">
                  <ProductImage src={l.imageUrl} alt={l.name} className="h-full w-full object-cover" />
                </Link>
                <div className="min-w-0 flex-1">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <Link to={`/product/${l.slug}`} className="font-display text-base text-navy-800 hover:text-gold-600">{l.name}</Link>
                      <p className="mt-0.5 text-xs text-charcoal-700/50">
                        {l.colorName && <>{l.colorName} · </>}SKU {l.sku} · {l.sellingUnit === 'METRE' ? 'per metre' : 'per piece'}
                      </p>
                    </div>
                    <button onClick={() => void remove(l.key)} className="p-1.5 text-charcoal-700/40 hover:text-red-500" aria-label="Remove"><Trash2 size={16} /></button>
                  </div>
                  <div className="mt-3 flex items-center justify-between">
                    <div className="flex items-center rounded-sm border border-ivory-200">
                      <button onClick={() => void setQty(l.key, Math.max(l.minQty, +(l.quantity - step).toFixed(3)))} className="px-3 py-2 text-charcoal-700/60 hover:text-navy-800" aria-label="Decrease"><Minus size={14} /></button>
                      <span className="min-w-14 border-x border-ivory-200 px-3 py-2 text-center text-sm font-medium">
                        {l.sellingUnit === 'PIECE' ? l.quantity : String(+l.quantity.toFixed(3))}
                      </span>
                      <button onClick={() => {
                        const next = +(l.quantity + step).toFixed(3);
                        if (maxQty != null && next > maxQty) return;
                        void setQty(l.key, next);
                      }} className="px-3 py-2 text-charcoal-700/60 hover:text-navy-800" aria-label="Increase"><Plus size={14} /></button>
                    </div>
                    <div className="text-right">
                      <p className="text-sm font-medium text-navy-800">{inr(l.unitPrice)}</p>
                      <p className="text-sm font-semibold text-navy-800">{inr(l.lineTotal)}</p>
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
          <button onClick={() => void clear()} className="text-xs uppercase tracking-widest text-red-600 hover:text-red-700">Clear cart</button>
        </div>

        <aside className="h-fit rounded-sm border border-ivory-200 bg-white p-6 lg:sticky lg:top-28">
          <h2 className="font-display text-xl text-navy-800">Order Summary</h2>
          <dl className="mt-4 space-y-2 text-sm">
            <div className="flex justify-between"><dt className="text-charcoal-700/60">Subtotal</dt><dd className="font-medium">{inr(subtotal)}</dd></div>
            <div className="flex justify-between"><dt className="text-charcoal-700/60">Delivery</dt><dd className="text-charcoal-700/60">Calculated at checkout</dd></div>
            <div className="flex justify-between"><dt className="text-charcoal-700/60">GST</dt><dd className="text-charcoal-700/60">Calculated at checkout</dd></div>
          </dl>
          {!user && (
            <p className="mt-4 rounded-sm bg-ivory-100 px-3 py-2 text-xs text-charcoal-700/70">
              You'll be asked to sign in at checkout — your cart will be saved to your account.
            </p>
          )}
          <Link to="/checkout"
            className="mt-6 flex w-full items-center justify-center gap-2 rounded-sm bg-navy-800 py-4 text-xs font-medium uppercase tracking-widest text-ivory-50 hover:bg-navy-700">
            Proceed to Checkout <ArrowRight size={14} />
          </Link>
          <Link to="/shop" className="mt-3 block text-center text-xs uppercase tracking-widest text-charcoal-700/60 hover:text-navy-800">
            Continue shopping
          </Link>
        </aside>
      </div>
    </div>
  );
}
