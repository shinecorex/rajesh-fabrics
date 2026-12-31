import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, Pencil, Package } from 'lucide-react';
import { api } from '../../api/client';
import type { Product } from '../../api/client';
import { Badge, Spinner } from '../../components/admin/ui';

export default function ProductDetailPage() {
  const { id } = useParams();
  const [product, setProduct] = useState<Product | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    api.get<{ product: Product }>(`/api/admin/products/${id}`)
      .then((d) => setProduct(d.product))
      .catch((e) => setError(e.message));
  }, [id]);

  if (error) return <div className="rounded-sm border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-300">{error}</div>;
  if (!product) return <Spinner label="Loading product…" />;

  const inr = (n: number | string | null | undefined) =>
    n == null ? '—' : `₹${Number(n).toLocaleString('en-IN', { minimumFractionDigits: 2 })}`;

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <Link to="/control-panel-secure/products" className="rounded-sm p-2 text-ivory-50/60 hover:bg-ivory-50/10"><ArrowLeft size={18} /></Link>
          <div>
            <h1 className="font-display text-2xl text-ivory-50">{product.name}</h1>
            <p className="font-mono text-xs text-ivory-50/40">{product.sku} · {product.slug}</p>
          </div>
        </div>
        <Link to={`/control-panel-secure/products/${product.id}/edit`}
          className="inline-flex items-center gap-2 rounded-sm bg-gold-500 px-4 py-2 text-xs uppercase tracking-widest text-white hover:bg-gold-600">
          <Pencil size={14} /> Edit
        </Link>
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="space-y-4 lg:col-span-2">
          <section className="rounded-sm border border-ivory-50/10 bg-navy-900/50 p-6">
            <h2 className="mb-4 text-xs font-semibold uppercase tracking-[0.25em] text-gold-400">Details</h2>
            <dl className="grid grid-cols-2 gap-x-6 gap-y-3 text-sm">
              {[
                ['Category', product.category?.name ?? '—'],
                ['Material', product.material ?? '—'],
                ['Fabric width', product.fabricWidth ?? '—'],
                ['GSM', product.gsm?.toString() ?? '—'],
                ['Selling unit', product.sellingUnit],
                ['Min qty / increment', `${Number(product.minQty)} / ${Number(product.qtyIncrement)}`],
                ['Regular price', inr(product.regularPrice)],
                ['Offer price', inr(product.offerPrice)],
              ].map(([k, v]) => (
                <div key={k}><dt className="text-ivory-50/40">{k}</dt><dd className="text-ivory-50">{v}</dd></div>
              ))}
            </dl>
            {product.description && <p className="mt-4 whitespace-pre-line text-sm text-ivory-50/70">{product.description}</p>}
            {product.washCare && <p className="mt-2 text-sm text-ivory-50/50"><span className="text-ivory-50/40">Wash care:</span> {product.washCare}</p>}
          </section>

          <section className="rounded-sm border border-ivory-50/10 bg-navy-900/50 p-6">
            <h2 className="mb-4 text-xs font-semibold uppercase tracking-[0.25em] text-gold-400">Variants ({product.variants?.length ?? 0})</h2>
            {!product.variants?.length ? (
              <p className="text-sm text-ivory-50/40">No variants — sold at product level. Stock: {Number(product.stock)} {product.sellingUnit.toLowerCase()}(s).</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead><tr className="border-b border-ivory-50/10 text-left text-[11px] uppercase tracking-widest text-ivory-50/40">
                    <th className="pb-2 pr-4">Colour</th><th className="pb-2 pr-4">SKU</th>
                    <th className="pb-2 pr-4">Price</th><th className="pb-2 pr-4">Stock</th><th className="pb-2">Status</th>
                  </tr></thead>
                  <tbody className="divide-y divide-ivory-50/5">
                    {product.variants.map((v) => (
                      <tr key={v.id}>
                        <td className="py-2.5 pr-4 text-ivory-50">{v.color?.name ?? v.colorName ?? '—'}</td>
                        <td className="py-2.5 pr-4 font-mono text-xs text-ivory-50/60">{v.sku}</td>
                        <td className="py-2.5 pr-4 text-ivory-50">{inr(v.offerPrice ?? v.price)}</td>
                        <td className="py-2.5 pr-4"><Badge tone={Number(v.stock) <= 0 ? 'red' : Number(v.stock) <= 5 ? 'gold' : 'green'}>{Number(v.stock)}</Badge></td>
                        <td className="py-2.5"><Badge tone={v.isActive ? 'green' : 'neutral'}>{v.isActive ? 'Active' : 'Inactive'}</Badge></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </div>

        <div className="space-y-4">
          <section className="rounded-sm border border-ivory-50/10 bg-navy-900/50 p-5">
            <h2 className="mb-3 text-xs font-semibold uppercase tracking-[0.25em] text-gold-400">Images ({product.images?.length ?? 0})</h2>
            {product.images?.length ? (
              <div className="grid grid-cols-2 gap-2">
                {product.images.map((img, i) => (
                  <img key={img.id} src={img.url} alt={img.altText ?? product.name}
                    className={`aspect-square w-full rounded-sm object-cover ${i === 0 ? 'ring-2 ring-gold-400' : ''}`} />
                ))}
              </div>
            ) : <p className="flex items-center gap-2 text-sm text-ivory-50/40"><Package size={14} /> No images</p>}
          </section>
          <section className="rounded-sm border border-ivory-50/10 bg-navy-900/50 p-5 text-sm">
            <h2 className="mb-3 text-xs font-semibold uppercase tracking-[0.25em] text-gold-400">Status</h2>
            <div className="flex flex-wrap gap-2">
              <Badge tone={product.isActive ? 'green' : 'neutral'}>{product.isActive ? 'Active' : 'Inactive'}</Badge>
              {product.featured && <Badge tone="gold">Featured</Badge>}
            </div>
            <p className="mt-3 text-xs text-ivory-50/40">
              Referenced by {product._count?.orderItems ?? 0} order item(s), {product._count?.cartItems ?? 0} cart item(s), {product._count?.wishlist ?? 0} wishlist item(s).
            </p>
          </section>
        </div>
      </div>
    </div>
  );
}
