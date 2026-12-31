import { useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ChevronRight, Minus, Plus, Ruler, ShieldCheck, Truck } from 'lucide-react';
import { api } from '../api/client';
import type { StoreProduct, PublicVariant } from '../api/client';
import { ProductImage, WishlistButton, inr, productStock } from '../components/storefront';
import { useSeo } from '../hooks/useSeo';
import { useAuth } from '../context/AuthContext';
import { useCart } from '../context/CartContext';

function variantPrice(v: PublicVariant): number {
  return Number(v.offerPrice ?? v.price);
}

export default function ProductDetailPage() {
  const { slug } = useParams();
  const { user } = useAuth();
  const { add: addToCart } = useCart();
  const [added, setAdded] = useState(false);
  const [product, setProduct] = useState<StoreProduct | null>(null);
  const [error, setError] = useState('');
  const [activeImg, setActiveImg] = useState(0);
  const [variantId, setVariantId] = useState<string | null>(null);
  const [qty, setQty] = useState(1);
  const [wishlistActive, setWishlistActive] = useState(false);

  useEffect(() => {
    setProduct(null); setError(''); setVariantId(null); setActiveImg(0); setQty(1);
    api.get<{ product: StoreProduct }>(`/api/products/${slug}`)
      .then((d) => {
        setProduct(d.product);
        const first = d.product.variants?.find((v) => Number(v.stock) > 0) ?? d.product.variants?.[0];
        setVariantId(first?.id ?? null);
      })
      .catch((e) => setError(e.message));
  }, [slug]);

  // Wishlist state
  useEffect(() => {
    if (!user || !product) return;
    api.get<{ items: { product: { id: string } }[] }>('/api/wishlist')
      .then((d) => setWishlistActive(d.items.some((i) => i.product.id === product.id)))
      .catch(() => {});
  }, [user, product]);

  const variants = useMemo(() => product?.variants ?? [], [product]);
  const selected: PublicVariant | null = variants.find((v) => v.id === variantId) ?? null;

  const unit = product?.sellingUnit ?? 'METRE';
  const minQty = product ? Number(product.minQty) : 1;
  const increment = product ? Number(product.qtyIncrement) : 1;
  const stock = selected ? Number(selected.stock) : product ? productStock(product) : 0;
  const price = selected ? variantPrice(selected) : product?.price ?? 0;
  const regularPrice = selected ? Number(selected.regularPrice ?? selected.price) : Number(product?.regularPrice ?? 0);
  const outOfStock = stock <= 0;

  // Clamp qty to rules
  function clampQty(n: number) {
    if (!product) return;
    if (unit === 'PIECE') n = Math.round(n);
    n = Math.max(minQty, n);
    // align to increment
    const steps = Math.floor((n - minQty) / increment + 1e-6);
    n = minQty + steps * increment;
    if (n > stock && stock > 0) n = Math.max(minQty, Math.floor((stock - minQty) / increment + 1e-6) * increment + minQty);
    if (unit === 'PIECE') n = Math.round(n);
    setQty(n);
  }

  useEffect(() => { if (product) clampQty(qty); /* eslint-disable-next-line */ }, [variantId, product?.id]);

  const images = product?.images ?? [];

  useSeo({
    title: product ? product.name : 'Product',
    description: product?.description?.slice(0, 160) ?? product?.material ?? undefined,
    canonical: product ? `/product/${product.slug}` : undefined,
    ogImage: images[0]?.url,
    jsonLd: product ? {
      '@context': 'https://schema.org',
      '@type': 'Product',
      name: product.name,
      description: product.description ?? undefined,
      sku: selected?.sku ?? product.sku,
      image: images.map((i) => i.url),
      brand: { '@type': 'Brand', name: 'Rajesh Fabrics' },
      offers: {
        '@type': 'Offer',
        price: price.toFixed(2),
        priceCurrency: 'INR',
        availability: outOfStock ? 'https://schema.org/OutOfStock' : 'https://schema.org/InStock',
      },
    } : undefined,
  });

  if (error) {
    return (
      <div className="mx-auto max-w-3xl px-6 py-24 text-center">
        <h1 className="font-display text-3xl text-navy-800">Product not found</h1>
        <p className="mt-3 text-sm text-charcoal-700/60">{error}</p>
        <Link to="/shop" className="mt-8 inline-block rounded-sm bg-navy-800 px-8 py-3 text-xs uppercase tracking-widest text-ivory-50">Browse fabrics</Link>
      </div>
    );
  }
  if (!product) {
    return (
      <div className="mx-auto max-w-7xl px-6 py-16">
        <div className="grid gap-10 lg:grid-cols-2">
          <div className="aspect-[3/4] animate-pulse rounded-sm bg-ivory-200" />
          <div className="space-y-4">
            <div className="h-4 w-1/4 animate-pulse rounded bg-ivory-200" />
            <div className="h-9 w-3/4 animate-pulse rounded bg-ivory-200" />
            <div className="h-6 w-1/3 animate-pulse rounded bg-ivory-200" />
            <div className="h-24 w-full animate-pulse rounded bg-ivory-200" />
          </div>
        </div>
      </div>
    );
  }

  const discount = regularPrice > price ? Math.round((1 - price / regularPrice) * 100) : 0;
  const qtyStep = unit === 'PIECE' ? 1 : increment;

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6">
      {/* Breadcrumb */}
      <nav className="mb-8 flex flex-wrap items-center gap-1.5 text-xs uppercase tracking-widest text-charcoal-700/50" aria-label="Breadcrumb">
        <Link to="/" className="hover:text-navy-800">Home</Link>
        <ChevronRight size={12} />
        <Link to="/shop" className="hover:text-navy-800">Shop</Link>
        {product.category && (
          <>
            <ChevronRight size={12} />
            <Link to={`/category/${product.category.slug}`} className="hover:text-navy-800">{product.category.name}</Link>
          </>
        )}
        <ChevronRight size={12} />
        <span className="max-w-[200px] truncate text-navy-800">{product.name}</span>
      </nav>

      <div className="grid gap-10 lg:grid-cols-2 lg:gap-16">
        {/* Gallery */}
        <div>
          <div className="relative aspect-[3/4] overflow-hidden rounded-sm bg-ivory-100">
            <ProductImage src={images[activeImg]?.url} alt={product.name} className="h-full w-full object-cover" />
            {discount > 0 && (
              <span className="absolute left-4 top-4 bg-gold-500 px-3 py-1.5 text-xs font-semibold uppercase tracking-widest text-white">-{discount}%</span>
            )}
          </div>
          {images.length > 1 && (
            <div className="mt-3 grid grid-cols-5 gap-2 sm:grid-cols-6">
              {images.map((img, i) => (
                <button key={img.id} onClick={() => setActiveImg(i)}
                  className={`aspect-square overflow-hidden rounded-sm border-2 transition-colors ${i === activeImg ? 'border-gold-500' : 'border-transparent hover:border-ivory-200'}`}>
                  <ProductImage src={img.url} alt={img.altText ?? product.name} className="h-full w-full object-cover" />
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Details */}
        <div>
          {product.featured && <p className="text-xs font-semibold uppercase tracking-[0.3em] text-gold-600">Featured</p>}
          <h1 className="mt-2 font-display text-3xl leading-tight text-navy-800 sm:text-4xl">{product.name}</h1>
          <p className="mt-1 text-sm text-charcoal-700/50">{product.category?.name}{product.material ? ` · ${product.material}` : ''}</p>

          <div className="mt-5 flex items-baseline gap-3">
            <span className="font-display text-3xl text-navy-800">{inr(price)}</span>
            {discount > 0 && <span className="text-lg text-charcoal-700/40 line-through">{inr(regularPrice)}</span>}
            <span className="text-sm text-charcoal-700/50">/ {unit === 'METRE' ? 'metre' : 'piece'}</span>
          </div>

          {/* Variant / colour selection */}
          {variants.length > 0 && (
            <div className="mt-7">
              <p className="mb-3 text-xs font-semibold uppercase tracking-[0.2em] text-charcoal-700/60">
                Colour {selected && <span className="normal-case tracking-normal text-charcoal-700/50">— {selected.color?.name ?? selected.colorName}</span>}
              </p>
              <div className="flex flex-wrap gap-2.5">
                {variants.map((v) => {
                  const vStock = Number(v.stock);
                  const disabled = vStock <= 0;
                  const active = v.id === variantId;
                  const label = v.color?.name ?? v.colorName ?? v.sku;
                  return (
                    <button key={v.id} disabled={disabled} onClick={() => setVariantId(v.id)} title={disabled ? `${label} — out of stock` : label}
                      className={`flex items-center gap-2 rounded-full border px-4 py-2 text-sm transition-all ${
                        active ? 'border-navy-800 bg-navy-800 text-ivory-50' : 'border-ivory-200 bg-white text-charcoal-900/80 hover:border-navy-800'
                      } ${disabled ? 'cursor-not-allowed opacity-40 line-through' : ''}`}>
                      {v.color?.hexCode && (
                        <span className="h-3.5 w-3.5 rounded-full border border-black/10" style={{ backgroundColor: v.color.hexCode }} />
                      )}
                      {label}
                    </button>
                  );
                })}
              </div>
              {selected && (
                <p className="mt-2 text-xs text-charcoal-700/50">
                  SKU: <span className="font-mono">{selected.sku}</span>
                  {' · '}Stock: <span className={stock <= 0 ? 'text-red-600' : ''}>{stock} {unit === 'METRE' ? 'm' : 'pcs'}</span>
                </p>
              )}
            </div>
          )}

          {/* Availability */}
          <div className="mt-5">
            {outOfStock ? (
              <p className="text-sm font-medium text-red-600">Currently out of stock</p>
            ) : stock <= 5 ? (
              <p className="text-sm font-medium text-amber-600">Only {stock} {unit === 'METRE' ? 'metre(s)' : 'piece(s)'} left</p>
            ) : (
              <p className="text-sm font-medium text-emerald-700">In stock — ready to ship</p>
            )}
          </div>

          {/* Quantity + actions */}
          {!outOfStock && (
            <div className="mt-7 flex flex-wrap items-center gap-4">
              <div className="flex items-center rounded-sm border border-ivory-200">
                <button onClick={() => clampQty(qty - qtyStep)} className="px-4 py-3 text-charcoal-700/60 hover:text-navy-800" aria-label="Decrease"><Minus size={16} /></button>
                <span className="min-w-16 border-x border-ivory-200 px-4 py-3 text-center text-sm font-medium">
                  {unit === 'PIECE' ? qty : qty.toFixed(2).replace(/\.?0+$/, '')}
                </span>
                <button onClick={() => clampQty(qty + qtyStep)} className="px-4 py-3 text-charcoal-700/60 hover:text-navy-800" aria-label="Increase"><Plus size={16} /></button>
              </div>
              <span className="text-xs text-charcoal-700/50">
                Min {minQty} · steps of {increment} {unit === 'METRE' ? 'm' : 'pc'}
              </span>
            </div>
          )}

          <div className="mt-6 flex flex-wrap gap-3">
            <button disabled={outOfStock || added}
              onClick={() => {
                if (!selected) return;
                void addToCart({
                  productId: product.id, variantId: selected.id, quantity: qty,
                  snapshot: {
                    name: product.name, slug: product.slug, imageUrl: images[0]?.url ?? null,
                    colorName: selected.color?.name ?? selected.colorName ?? null, sku: selected.sku,
                    sellingUnit: unit, minQty, qtyIncrement: increment,
                    unitPrice: price, stock,
                  },
                }).then(() => { setAdded(true); setTimeout(() => setAdded(false), 2000); });
              }}
              className="flex-1 rounded-sm bg-navy-800 px-8 py-4 text-sm font-medium uppercase tracking-widest text-ivory-50 transition-colors hover:bg-navy-700 disabled:cursor-not-allowed disabled:opacity-50">
              {outOfStock ? 'Out of Stock' : added ? 'Added to Bag ✓' : `Add to Bag — ${inr(price * qty)}${unit === 'METRE' ? ' / m' : ''}`}
            </button>
            <WishlistButton productId={product.id} initial={wishlistActive}
              className="!p-4" />
          </div>

          {/* Specs */}
          <dl className="mt-10 grid grid-cols-2 gap-x-6 gap-y-4 border-t border-ivory-200 pt-8 text-sm sm:grid-cols-3">
            {[
              ['Material', product.material],
              ['Width', product.fabricWidth],
              ['GSM', product.gsm ? `${product.gsm} GSM` : null],
              ['Selling unit', unit === 'METRE' ? 'Per metre' : 'Per piece'],
              ['Min. order', `${minQty} ${unit === 'METRE' ? 'm' : 'pc'}`],
              ['SKU', selected?.sku ?? product.sku],
            ].filter(([, v]) => v != null).map(([k, v]) => (
              <div key={k as string}>
                <dt className="text-[11px] uppercase tracking-widest text-charcoal-700/50">{k}</dt>
                <dd className="mt-1 font-medium text-navy-800">{v}</dd>
              </div>
            ))}
          </dl>

          {product.washCare && (
            <div className="mt-6 rounded-sm border border-ivory-200 bg-ivory-100/50 p-4 text-sm text-charcoal-900/80">
              <span className="font-medium text-navy-800">Wash care: </span>{product.washCare}
            </div>
          )}
          {product.description && (
            <div className="mt-6">
              <h2 className="text-xs font-semibold uppercase tracking-[0.25em] text-charcoal-700/60">Description</h2>
              <p className="mt-3 whitespace-pre-line text-sm leading-relaxed text-charcoal-900/80">{product.description}</p>
            </div>
          )}

          {/* Trust */}
          <div className="mt-8 grid grid-cols-3 gap-3 border-t border-ivory-200 pt-6">
            {[
              { icon: Truck, text: 'Pan-India shipping' },
              { icon: ShieldCheck, text: 'Quality inspected' },
              { icon: Ruler, text: 'Sold by metre or piece' },
            ].map(({ icon: Icon, text }) => (
              <div key={text} className="flex items-center gap-2 text-xs text-charcoal-700/60">
                <Icon size={15} className="shrink-0 text-gold-600" /> {text}
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
