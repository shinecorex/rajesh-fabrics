import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Heart } from 'lucide-react';
import type { StoreProduct } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { api } from '../api/client';
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';

export function inr(n: number | string | null | undefined): string {
  if (n == null) return '—';
  return `₹${Number(n).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

export function productStock(p: StoreProduct): number {
  if (p.variants?.length) {
    return p.variants.reduce((s, v) => s + Number(v.stock), 0);
  }
  return Number(p.stock);
}

export function productColors(p: StoreProduct) {
  const seen = new Map<string, { name: string; hex: string | null }>();
  for (const v of p.variants ?? []) {
    const name = v.color?.name ?? v.colorName;
    if (name && !seen.has(name)) seen.set(name, { name, hex: v.color?.hexCode ?? null });
  }
  return [...seen.values()];
}

export function ProductImage({ src, alt, className = '' }: { src?: string | null; alt: string; className?: string }) {
  const [failed, setFailed] = useState(false);
  if (!src || failed) {
    return (
      <div className={`flex items-center justify-center bg-gradient-to-br from-navy-800 to-navy-950 ${className}`}>
        <span className="font-display text-4xl text-gold-500/40 select-none">R</span>
      </div>
    );
  }
  return <img src={src} alt={alt} loading="lazy" onError={() => setFailed(true)} className={className} />;
}

export function ProductCard({ product, index = 0 }: { product: StoreProduct; index?: number }) {
  const img = product.images?.[0]?.url;
  const offer = product.offerPrice != null ? Number(product.offerPrice) : null;
  const regular = Number(product.regularPrice);
  const discount = offer != null && offer < regular ? Math.round((1 - offer / regular) * 100) : 0;
  const stock = productStock(product);
  const outOfStock = stock <= 0;
  const colors = productColors(product);

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: '-40px' }}
      transition={{ duration: 0.5, delay: Math.min(index * 0.05, 0.3) }}
      className="group relative"
    >
      <Link to={`/product/${product.slug}`} className="block">
        <div className="relative aspect-[3/4] overflow-hidden bg-ivory-100">
          <ProductImage src={img} alt={product.name}
            className="h-full w-full object-cover transition-transform duration-700 group-hover:scale-105" />
          <div className="absolute left-3 top-3 flex flex-col gap-1.5">
            {product.featured && (
              <span className="bg-gold-500 px-2.5 py-1 text-[10px] font-semibold uppercase tracking-widest text-white">Featured</span>
            )}
            {discount > 0 && (
              <span className="bg-navy-800 px-2.5 py-1 text-[10px] font-semibold uppercase tracking-widest text-gold-300">-{discount}%</span>
            )}
          </div>
          {outOfStock && (
            <div className="absolute inset-0 flex items-center justify-center bg-ivory-50/70 backdrop-blur-[1px]">
              <span className="border border-navy-800/30 bg-white/80 px-4 py-1.5 text-xs font-medium uppercase tracking-widest text-navy-800">
                Out of stock
              </span>
            </div>
          )}
        </div>
        <div className="mt-4 px-1">
          <p className="text-[11px] uppercase tracking-[0.2em] text-charcoal-700/50">{product.category?.name}</p>
          <h3 className="mt-1 font-display text-lg leading-snug text-navy-800 transition-colors group-hover:text-gold-600">
            {product.name}
          </h3>
          <div className="mt-1.5 flex items-baseline gap-2">
            <span className="text-sm font-medium text-navy-800">{inr(product.price)}</span>
            {offer != null && offer < regular && (
              <span className="text-xs text-charcoal-700/50 line-through">{inr(regular)}</span>
            )}
            <span className="text-[11px] uppercase tracking-wider text-charcoal-700/40">/ {product.sellingUnit === 'METRE' ? 'metre' : 'piece'}</span>
          </div>
          {colors.length > 0 && (
            <div className="mt-2 flex items-center gap-1.5">
              {colors.slice(0, 6).map((c) => (
                <span key={c.name} title={c.name}
                  className="h-3.5 w-3.5 rounded-full border border-charcoal-900/15"
                  style={{ backgroundColor: c.hex ?? '#d6d3cd' }} />
              ))}
              {colors.length > 6 && <span className="text-[10px] text-charcoal-700/50">+{colors.length - 6}</span>}
            </div>
          )}
        </div>
      </Link>
    </motion.div>
  );
}

/** Heart toggle — prompts login for guests, calls wishlist API for users. */
export function WishlistButton({ productId, initial = false, className = '' }: {
  productId: string; initial?: boolean; className?: string;
}) {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [active, setActive] = useState(initial);
  const [busy, setBusy] = useState(false);

  async function toggle(e: React.MouseEvent) {
    e.preventDefault();
    e.stopPropagation();
    if (!user) { navigate('/login', { state: { from: `/product` } }); return; }
    if (busy) return;
    setBusy(true);
    try {
      if (active) {
        await api.del(`/api/wishlist/${productId}`);
        setActive(false);
      } else {
        await api.post('/api/wishlist', { productId });
        setActive(true);
      }
    } catch { /* silent — Phase 4 can surface toast */ }
    finally { setBusy(false); }
  }

  return (
    <button onClick={toggle} aria-label={active ? 'Remove from wishlist' : 'Add to wishlist'}
      className={`rounded-full border p-2 backdrop-blur transition-colors ${
        active ? 'border-red-400 bg-red-50 text-red-500' : 'border-charcoal-900/10 bg-white/80 text-charcoal-900/60 hover:text-red-500'
      } ${className}`}>
      <Heart size={16} className={active ? 'fill-current' : ''} />
    </button>
  );
}
