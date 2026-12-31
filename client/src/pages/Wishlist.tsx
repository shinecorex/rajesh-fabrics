import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Heart, Trash2, ShoppingBag } from 'lucide-react';
import { api } from '../api/client';
import type { StoreProduct } from '../api/client';
import { ProductImage, inr } from '../components/storefront';
import { useAuth } from '../context/AuthContext';
import { useSeo } from '../hooks/useSeo';

interface WishlistItem {
  id: string;
  createdAt: string;
  product: StoreProduct;
}

export default function WishlistPage() {
  useSeo({ title: 'My Wishlist', noindex: true });
  const { user, loading } = useAuth();
  const [items, setItems] = useState<WishlistItem[]>([]);
  const [loadingItems, setLoadingItems] = useState(true);

  const load = useCallback(async () => {
    if (!user) return;
    setLoadingItems(true);
    try {
      const d = await api.get<{ items: WishlistItem[] }>('/api/wishlist');
      setItems(d.items);
    } catch { setItems([]); }
    finally { setLoadingItems(false); }
  }, [user]);

  useEffect(() => { if (!loading) void load(); }, [load, loading]);

  async function remove(productId: string) {
    setItems((prev) => prev.filter((i) => i.product.id !== productId));
    try { await api.del(`/api/wishlist/${productId}`); } catch { void load(); }
  }

  if (loading || loadingItems) {
    return <div className="mx-auto max-w-5xl px-6 py-24"><div className="grid grid-cols-2 gap-5 md:grid-cols-3">{Array.from({ length: 3 }).map((_, i) => <div key={i} className="aspect-[3/4] animate-pulse rounded-sm bg-ivory-200" />)}</div></div>;
  }

  if (!user) {
    return (
      <div className="mx-auto flex max-w-md flex-col items-center px-6 py-24 text-center">
        <Heart size={40} className="text-gold-500" strokeWidth={1.5} />
        <h1 className="mt-6 font-display text-3xl text-navy-800">Your wishlist</h1>
        <p className="mt-3 text-sm text-charcoal-700/60">Sign in to save fabrics you love and pick them up later.</p>
        <Link to="/login" className="mt-8 rounded-sm bg-navy-800 px-8 py-3.5 text-xs uppercase tracking-widest text-ivory-50 hover:bg-navy-700">
          Sign In
        </Link>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-5xl px-4 py-14 sm:px-6">
      <h1 className="font-display text-3xl text-navy-800 sm:text-4xl">My Wishlist</h1>
      <p className="mt-2 text-sm text-charcoal-700/60">{items.length} saved item(s)</p>

      {items.length === 0 ? (
        <div className="mt-12 rounded-sm border border-dashed border-ivory-200 bg-white px-6 py-20 text-center">
          <ShoppingBag size={36} className="mx-auto text-charcoal-700/30" />
          <p className="mt-4 font-display text-2xl text-navy-800">Nothing saved yet</p>
          <p className="mt-2 text-sm text-charcoal-700/60">Tap the heart on any fabric to add it here.</p>
          <Link to="/shop" className="mt-6 inline-block rounded-sm bg-navy-800 px-8 py-3 text-xs uppercase tracking-widest text-ivory-50 hover:bg-navy-700">
            Browse fabrics
          </Link>
        </div>
      ) : (
        <div className="mt-8 grid grid-cols-2 gap-x-5 gap-y-8 md:grid-cols-3">
          {items.map(({ product }) => (
            <div key={product.id} className="group relative">
              <Link to={`/product/${product.slug}`} className="block">
                <div className="relative aspect-[3/4] overflow-hidden bg-ivory-100">
                  <ProductImage src={product.images?.[0]?.url} alt={product.name}
                    className="h-full w-full object-cover transition-transform duration-700 group-hover:scale-105" />
                </div>
                <div className="mt-3 px-1">
                  <h3 className="font-display text-base leading-snug text-navy-800">{product.name}</h3>
                  <p className="mt-1 text-sm font-medium text-navy-800">{inr(product.price)}</p>
                </div>
              </Link>
              <button onClick={() => void remove(product.id)} aria-label="Remove from wishlist"
                className="absolute right-2 top-2 rounded-full border border-charcoal-900/10 bg-white/85 p-2 text-red-500 backdrop-blur hover:bg-red-50">
                <Trash2 size={14} />
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
