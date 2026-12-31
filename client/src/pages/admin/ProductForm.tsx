import type { FormEvent } from 'react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, Plus, Trash2, Star, Upload, GripVertical } from 'lucide-react';
import { api } from '../../api/client';
import type { ApiError, Category, Colour, Product, ProductImage } from '../../api/client';
import {
  AdminCheckbox, AdminInput, AdminSelect, AdminTextarea, Badge,
  ConfirmDialog, Spinner, useToast,
} from '../../components/admin/ui';

interface VariantForm {
  id?: string;
  colorId: string;
  colorName: string;
  sku: string;
  price: string;
  regularPrice: string;
  offerPrice: string;
  stock: string;
  isActive: boolean;
  isNew?: boolean;
}

const emptyVariant: VariantForm = {
  colorId: '', colorName: '', sku: '', price: '', regularPrice: '', offerPrice: '', stock: '0', isActive: true, isNew: true,
};

export default function ProductFormPage() {
  const { id } = useParams();
  const isEdit = !!id;
  const navigate = useNavigate();
  const toast = useToast();

  const [categories, setCategories] = useState<Category[]>([]);
  const [colours, setColours] = useState<Colour[]>([]);
  const [product, setProduct] = useState<Product | null>(null);
  const [loading, setLoading] = useState(isEdit);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  // Scalar fields
  const [form, setForm] = useState({
    name: '', slug: '', description: '', categoryId: '', material: '', fabricWidth: '',
    gsm: '', washCare: '', sellingUnit: 'METRE' as 'METRE' | 'PIECE',
    minQty: '1', qtyIncrement: '1', sku: '', regularPrice: '', offerPrice: '',
    stock: '0', isActive: true, featured: false,
  });

  const [variants, setVariants] = useState<VariantForm[]>([]);
  const [images, setImages] = useState<ProductImage[]>([]);
  const [uploading, setUploading] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const [deleteVariant, setDeleteVariant] = useState<VariantForm | null>(null);

  const set = <K extends keyof typeof form>(k: K, v: (typeof form)[K]) => setForm((f) => ({ ...f, [k]: v }));

  useEffect(() => {
    api.get<{ categories: Category[] }>('/api/admin/categories?includeInactive=true').then((d) => setCategories(d.categories)).catch(() => {});
    api.get<{ colours: Colour[] }>('/api/admin/colours').then((d) => setColours(d.colours.filter((c) => c.isActive))).catch(() => {});
  }, []);

  const loadProduct = useCallback(async () => {
    if (!id) return;
    setLoading(true);
    try {
      const { product: p } = await api.get<{ product: Product }>(`/api/admin/products/${id}`);
      setProduct(p);
      setForm({
        name: p.name, slug: p.slug, description: p.description ?? '', categoryId: p.categoryId,
        material: p.material ?? '', fabricWidth: p.fabricWidth ?? '', gsm: p.gsm?.toString() ?? '',
        washCare: p.washCare ?? '', sellingUnit: p.sellingUnit,
        minQty: Number(p.minQty).toString(), qtyIncrement: Number(p.qtyIncrement).toString(),
        sku: p.sku, regularPrice: Number(p.regularPrice).toString(), offerPrice: p.offerPrice ? Number(p.offerPrice).toString() : '',
        stock: Number(p.stock).toString(), isActive: p.isActive, featured: p.featured,
      });
      setVariants((p.variants ?? []).map((v) => ({
        id: v.id, colorId: v.colorId ?? '', colorName: v.colorName ?? '', sku: v.sku,
        price: Number(v.price).toString(), regularPrice: v.regularPrice ? Number(v.regularPrice).toString() : '',
        offerPrice: v.offerPrice ? Number(v.offerPrice).toString() : '',
        stock: Number(v.stock).toString(), isActive: v.isActive,
      })));
      setImages(p.images ?? []);
    } catch (e) { setError((e as Error).message); }
    finally { setLoading(false); }
  }, [id]);

  useEffect(() => { void loadProduct(); }, [loadProduct]);

  function payload() {
    return {
      name: form.name, slug: form.slug || undefined, description: form.description || null,
      categoryId: form.categoryId, material: form.material || null, fabricWidth: form.fabricWidth || null,
      gsm: form.gsm ? Number(form.gsm) : null, washCare: form.washCare || null,
      sellingUnit: form.sellingUnit, minQty: Number(form.minQty), qtyIncrement: Number(form.qtyIncrement),
      sku: form.sku, regularPrice: Number(form.regularPrice), offerPrice: form.offerPrice ? Number(form.offerPrice) : null,
      stock: Number(form.stock), isActive: form.isActive, featured: form.featured,
    };
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(''); setSaving(true);
    try {
      const p = payload();
      if (isEdit) {
        await api.put(`/api/admin/products/${id}`, p);
        toast('success', 'Product updated');
      } else {
        const res = await api.post<{ product: Product }>('/api/admin/products', p);
        toast('success', 'Product created — now add variants & images');
        navigate(`/control-panel-secure/products/${res.product.id}/edit`, { replace: true });
        return;
      }
      await loadProduct();
    } catch (err) {
      const ae = err as ApiError;
      setError(ae.message);
      toast('error', ae.message);
    } finally { setSaving(false); }
  }

  // ---------- Variants ----------
  function updateVariant(i: number, patch: Partial<VariantForm>) {
    setVariants((vs) => vs.map((v, idx) => (idx === i ? { ...v, ...patch } : v)));
  }

  async function saveVariant(v: VariantForm) {
    if (!product) return;
    if (!v.sku.trim() || !v.price) { toast('error', 'Variant needs SKU and price'); return; }
    try {
      const body = {
        colorId: v.colorId || null, colorName: v.colorName || null, sku: v.sku,
        price: Number(v.price), regularPrice: v.regularPrice ? Number(v.regularPrice) : null,
        offerPrice: v.offerPrice ? Number(v.offerPrice) : null,
        stock: Number(v.stock), isActive: v.isActive,
      };
      if (v.id) {
        await api.put(`/api/admin/products/${product.id}/variants/${v.id}`, body);
      } else {
        await api.post(`/api/admin/products/${product.id}/variants`, body);
      }
      toast('success', 'Variant saved');
      await loadProduct();
    } catch (e) { toast('error', (e as Error).message); }
  }

  async function confirmDeleteVariant() {
    if (!deleteVariant?.id || !product) return;
    try {
      await api.del(`/api/admin/products/${product.id}/variants/${deleteVariant.id}`);
      toast('success', 'Variant deleted');
      setDeleteVariant(null);
      await loadProduct();
    } catch (e) { toast('error', (e as Error).message); }
  }

  // ---------- Images ----------
  async function handleFiles(files: FileList | null) {
    if (!files?.length || !product) return;
    setUploading(true);
    try {
      for (const file of Array.from(files)) {
        const fd = new FormData();
        fd.append('images', file);
        const res = await api.upload<{ images: ProductImage[] }>(`/api/admin/products/${product.id}/images`, fd);
        setImages((prev) => [...prev, ...res.images]);
      }
      toast('success', `${files.length} image(s) uploaded`);
    } catch (e) { toast('error', (e as Error).message); }
    finally { setUploading(false); if (fileRef.current) fileRef.current.value = ''; }
  }

  async function moveImage(idx: number, dir: -1 | 1) {
    const j = idx + dir;
    if (j < 0 || j >= images.length) return;
    const next = [...images];
    [next[idx], next[j]] = [next[j], next[idx]];
    setImages(next);
    try {
      await api.put(`/api/admin/products/${product!.id}/images/order`, { orderedIds: next.map((i) => i.id) });
    } catch (e) { toast('error', (e as Error).message); }
  }

  async function deleteImage(img: ProductImage) {
    try {
      await api.del(`/api/admin/products/${product!.id}/images/${img.id}`);
      setImages((prev) => prev.filter((i) => i.id !== img.id));
      toast('success', 'Image deleted');
    } catch (e) { toast('error', (e as Error).message); }
  }

  if (loading) return <Spinner label="Loading product…" />;

  return (
    <div className="mx-auto max-w-4xl space-y-8">
      <div className="flex items-center gap-3">
        <Link to="/control-panel-secure/products" className="rounded-sm p-2 text-ivory-50/60 hover:bg-ivory-50/10"><ArrowLeft size={18} /></Link>
        <div>
          <h1 className="font-display text-2xl text-ivory-50">{isEdit ? 'Edit Product' : 'Add Product'}</h1>
          {product && <p className="text-xs text-ivory-50/40">{product.sku}</p>}
        </div>
      </div>

      {error && <div className="rounded-sm border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-300">{error}</div>}

      <form onSubmit={handleSubmit} className="space-y-6 rounded-sm border border-ivory-50/10 bg-navy-900/50 p-6">
        <h2 className="text-xs font-semibold uppercase tracking-[0.25em] text-gold-400">Basic information</h2>
        <div className="grid gap-4 sm:grid-cols-2">
          <AdminInput label="Product name *" required value={form.name} onChange={(e) => set('name', e.target.value)} />
          <AdminInput label="Slug" value={form.slug} onChange={(e) => set('slug', e.target.value)} placeholder="auto-generated if empty" />
          <AdminSelect label="Category *" required value={form.categoryId} onChange={(e) => set('categoryId', e.target.value)}>
            <option value="">Select category…</option>
            {categories.map((c) => <option key={c.id} value={c.id}>{c.parent ? `${c.parent.name} / ` : ''}{c.name}</option>)}
          </AdminSelect>
          <AdminInput label="SKU *" required value={form.sku} onChange={(e) => set('sku', e.target.value)} placeholder="e.g. RF-SUIT-001" />
          <AdminInput label="Fabric material" value={form.material} onChange={(e) => set('material', e.target.value)} placeholder="e.g. Wool, Cotton blend" />
          <AdminInput label="Fabric width" value={form.fabricWidth} onChange={(e) => set('fabricWidth', e.target.value)} placeholder="e.g. 60 inch" />
          <AdminInput label="GSM" type="number" min={1} value={form.gsm} onChange={(e) => set('gsm', e.target.value)} placeholder="e.g. 240" />
          <AdminSelect label="Selling unit" value={form.sellingUnit} onChange={(e) => set('sellingUnit', e.target.value as 'METRE' | 'PIECE')}>
            <option value="METRE">Metre (decimal qty, e.g. 2.5)</option>
            <option value="PIECE">Piece (whole units)</option>
          </AdminSelect>
          <AdminInput label="Minimum quantity" type="number" step="0.001" min="0.001" required value={form.minQty} onChange={(e) => set('minQty', e.target.value)} />
          <AdminInput label="Quantity increment" type="number" step="0.001" min="0.001" required value={form.qtyIncrement} onChange={(e) => set('qtyIncrement', e.target.value)} />
        </div>
        <AdminTextarea label="Description" value={form.description} onChange={(e) => set('description', e.target.value)} />
        <AdminTextarea label="Wash care instructions" value={form.washCare} onChange={(e) => set('washCare', e.target.value)} placeholder="e.g. Dry clean only" />

        <h2 className="pt-2 text-xs font-semibold uppercase tracking-[0.25em] text-gold-400">Pricing & stock</h2>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <AdminInput label="Regular price (₹) *" type="number" step="0.01" min="0" required value={form.regularPrice} onChange={(e) => set('regularPrice', e.target.value)} />
          <AdminInput label="Offer price (₹)" type="number" step="0.01" min="0" value={form.offerPrice} onChange={(e) => set('offerPrice', e.target.value)} placeholder="optional" />
          {variants.length === 0 && (
            <AdminInput label={`Stock (${form.sellingUnit.toLowerCase()})`} type="number" step="0.001" min="0" value={form.stock} onChange={(e) => set('stock', e.target.value)} />
          )}
          <div className="flex items-end gap-5 pb-1">
            <AdminCheckbox label="Active" checked={form.isActive} onChange={(v) => set('isActive', v)} />
            <AdminCheckbox label="Featured" checked={form.featured} onChange={(v) => set('featured', v)} />
          </div>
        </div>
        {variants.length > 0 && (
          <p className="text-xs text-ivory-50/40">Stock is managed per variant below — the product-level stock field is hidden.</p>
        )}

        <div className="flex justify-end gap-3 pt-2">
          <Link to="/control-panel-secure/products" className="rounded-sm border border-ivory-50/20 px-5 py-2.5 text-xs uppercase tracking-widest text-ivory-50/80 hover:bg-ivory-50/10">Cancel</Link>
          <button type="submit" disabled={saving}
            className="rounded-sm bg-gold-500 px-6 py-2.5 text-xs font-medium uppercase tracking-widest text-white hover:bg-gold-600 disabled:opacity-60">
            {saving ? 'Saving…' : isEdit ? 'Save changes' : 'Create product'}
          </button>
        </div>
      </form>

      {/* Variants — only after product exists */}
      {isEdit && product && (
        <section className="rounded-sm border border-ivory-50/10 bg-navy-900/50 p-6">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-xs font-semibold uppercase tracking-[0.25em] text-gold-400">Variants ({variants.length})</h2>
            <button type="button" onClick={() => setVariants((v) => [...v, { ...emptyVariant }])}
              className="inline-flex items-center gap-1.5 rounded-sm border border-ivory-50/20 px-3 py-1.5 text-xs uppercase tracking-wider text-ivory-50/80 hover:bg-ivory-50/10">
              <Plus size={13} /> Add variant
            </button>
          </div>
          {variants.length === 0 && <p className="text-sm text-ivory-50/40">No variants — this product sells at product-level price & stock.</p>}
          <div className="space-y-4">
            {variants.map((v, i) => (
              <div key={v.id ?? `new-${i}`} className="rounded-sm border border-ivory-50/10 bg-navy-950/40 p-4">
                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                  <AdminSelect label="Colour" value={v.colorId} onChange={(e) => {
                    const c = colours.find((x) => x.id === e.target.value);
                    updateVariant(i, { colorId: e.target.value, colorName: c?.name ?? v.colorName });
                  }}>
                    <option value="">— none / custom —</option>
                    {colours.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                  </AdminSelect>
                  {!v.colorId && (
                    <AdminInput label="Colour name" value={v.colorName} onChange={(e) => updateVariant(i, { colorName: e.target.value })} placeholder="e.g. Navy" />
                  )}
                  <AdminInput label="Variant SKU *" value={v.sku} onChange={(e) => updateVariant(i, { sku: e.target.value })} />
                  <AdminInput label="Price (₹) *" type="number" step="0.01" min="0" value={v.price} onChange={(e) => updateVariant(i, { price: e.target.value })} />
                  <AdminInput label="Regular price (₹)" type="number" step="0.01" min="0" value={v.regularPrice} onChange={(e) => updateVariant(i, { regularPrice: e.target.value })} />
                  <AdminInput label="Offer price (₹)" type="number" step="0.01" min="0" value={v.offerPrice} onChange={(e) => updateVariant(i, { offerPrice: e.target.value })} />
                  <AdminInput label={`Stock (${form.sellingUnit.toLowerCase()})`} type="number" step="0.001" min="0" value={v.stock} onChange={(e) => updateVariant(i, { stock: e.target.value })} />
                </div>
                <div className="mt-3 flex items-center justify-between">
                  <AdminCheckbox label="Active" checked={v.isActive} onChange={(val) => updateVariant(i, { isActive: val })} />
                  <div className="flex gap-2">
                    <button type="button" onClick={() => void saveVariant(v)}
                      className="rounded-sm bg-navy-700 px-4 py-1.5 text-xs uppercase tracking-widest text-ivory-50 hover:bg-navy-600">
                      {v.id ? 'Update' : 'Add'}
                    </button>
                    {!v.id ? (
                      <button type="button" onClick={() => setVariants((vs) => vs.filter((_, idx) => idx !== i))}
                        className="rounded-sm border border-ivory-50/20 px-3 py-1.5 text-xs text-ivory-50/60 hover:bg-ivory-50/10">Discard</button>
                    ) : (
                      <button type="button" onClick={() => setDeleteVariant(v)}
                        className="rounded-sm p-1.5 text-ivory-50/50 hover:bg-red-500/15 hover:text-red-300"><Trash2 size={15} /></button>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Images — only after product exists */}
      {isEdit && product && (
        <section className="rounded-sm border border-ivory-50/10 bg-navy-900/50 p-6">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-xs font-semibold uppercase tracking-[0.25em] text-gold-400">Images ({images.length})</h2>
            <div>
              <input ref={fileRef} type="file" accept="image/jpeg,image/png,image/webp,image/avif" multiple className="hidden"
                onChange={(e) => void handleFiles(e.target.files)} />
              <button type="button" disabled={uploading} onClick={() => fileRef.current?.click()}
                className="inline-flex items-center gap-1.5 rounded-sm bg-navy-700 px-4 py-2 text-xs uppercase tracking-widest text-ivory-50 hover:bg-navy-600 disabled:opacity-60">
                <Upload size={14} /> {uploading ? 'Uploading…' : 'Upload images'}
              </button>
            </div>
          </div>
          {images.length === 0 ? (
            <p className="text-sm text-ivory-50/40">No images yet. JPEG, PNG, WebP or AVIF up to 8 MB — converted to optimized WebP automatically.</p>
          ) : (
            <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
              {images.map((img, i) => (
                <div key={img.id} className="group relative overflow-hidden rounded-sm border border-ivory-50/10">
                  <img src={img.url} alt={img.altText ?? ''} className="aspect-square w-full object-cover" />
                  {i === 0 && <Badge tone="gold">Main</Badge>}
                  <div className="absolute inset-x-0 bottom-0 flex items-center justify-between bg-black/60 px-2 py-1.5 opacity-0 transition-opacity group-hover:opacity-100">
                    <div className="flex gap-1">
                      <button type="button" onClick={() => void moveImage(i, -1)} className="rounded-sm p-1 text-ivory-50/80 hover:bg-ivory-50/20" title="Move left"><GripVertical size={13} className="rotate-90" /></button>
                      <button type="button" onClick={() => void moveImage(i, 1)} className="rounded-sm p-1 text-ivory-50/80 hover:bg-ivory-50/20" title="Move right"><GripVertical size={13} className="-rotate-90" /></button>
                    </div>
                    <button type="button" onClick={() => void deleteImage(img)} className="rounded-sm p-1 text-red-300 hover:bg-red-500/20" title="Delete"><Trash2 size={13} /></button>
                  </div>
                  {i === 0 && <Star size={14} className="absolute right-2 top-2 fill-gold-400 text-gold-400" />}
                </div>
              ))}
            </div>
          )}
          <p className="mt-3 text-xs text-ivory-50/40">First image is the main product image. Use arrows to reorder.</p>
        </section>
      )}

      <ConfirmDialog open={!!deleteVariant} onClose={() => setDeleteVariant(null)} onConfirm={confirmDeleteVariant}
        title="Delete variant" danger
        message={`Delete variant "${deleteVariant?.sku}"?`} />
    </div>
  );
}
