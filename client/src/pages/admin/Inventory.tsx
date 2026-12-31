import type { FormEvent } from 'react';
import { useCallback, useEffect, useState } from 'react';
import { Search, ArrowDownToLine, ArrowUpFromLine, Settings2 } from 'lucide-react';
import { api } from '../../api/client';
import type { InventoryMovement, ProductVariant, Pagination as Pag } from '../../api/client';
import {
  AdminInput, AdminSelect, Badge, Modal, Pagination, Spinner, useToast,
} from '../../components/admin/ui';

interface Overview {
  totalProducts: number; activeVariants: number; totalStock: number;
  lowStockVariants: number; outOfStockVariants: number; lowStockThreshold: number;
}

interface VariantRow extends ProductVariant {
  product?: { id: string; name: string; sku: string; sellingUnit: string; isActive: boolean };
}

const REASONS = ['Restock', 'Damage/Wastage', 'Correction', 'Opening stock', 'Return to stock', 'Other'];

export default function InventoryPage() {
  const toast = useToast();
  const [overview, setOverview] = useState<Overview | null>(null);
  const [variants, setVariants] = useState<VariantRow[]>([]);
  const [pag, setPag] = useState<Pag>({ page: 1, pageSize: 25, total: 0, pages: 0 });
  const [movements, setMovements] = useState<InventoryMovement[]>([]);
  const [movPag, setMovPag] = useState<Pag>({ page: 1, pageSize: 15, total: 0, pages: 0 });
  const [search, setSearch] = useState('');
  const [debounced, setDebounced] = useState('');
  const [stockFilter, setStockFilter] = useState('');
  const [tab, setTab] = useState<'stock' | 'history'>('stock');
  const [loading, setLoading] = useState(true);

  // Adjust modal
  const [adjustTarget, setAdjustTarget] = useState<VariantRow | null>(null);
  const [adjustForm, setAdjustForm] = useState({ direction: 'in' as 'in' | 'out', qty: '', reason: 'Restock', note: '' });
  const [adjusting, setAdjusting] = useState(false);

  // Threshold modal
  const [thresholdOpen, setThresholdOpen] = useState(false);
  const [threshold, setThreshold] = useState('5');
  const [savingThreshold, setSavingThreshold] = useState(false);

  useEffect(() => {
    const t = setTimeout(() => setDebounced(search), 350);
    return () => clearTimeout(t);
  }, [search]);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [ov, v, m] = await Promise.all([
        api.get<Overview>('/api/admin/inventory/overview'),
        api.get<{ variants: VariantRow[]; pagination: Pag }>(
          `/api/admin/inventory/variants?page=${pag.page}&pageSize=25${debounced ? `&search=${encodeURIComponent(debounced)}` : ''}${stockFilter ? `&stock=${stockFilter}` : ''}`),
        api.get<{ movements: InventoryMovement[]; pagination: Pag }>(
          `/api/admin/inventory/movements?page=${movPag.page}&pageSize=15`),
      ]);
      setOverview(ov); setVariants(v.variants); setPag(v.pagination);
      setMovements(m.movements); setMovPag(m.pagination);
      setThreshold(String(ov.lowStockThreshold));
    } catch (e) { toast('error', (e as Error).message); }
    finally { setLoading(false); }
  }, [pag.page, movPag.page, debounced, stockFilter, toast]);

  useEffect(() => { void load(); }, [load]);
  useEffect(() => { setPag((p) => ({ ...p, page: 1 })); }, [debounced, stockFilter]);
  useEffect(() => { setMovPag((p) => ({ ...p, page: 1 })); }, [tab]);

  async function submitAdjust(e: FormEvent) {
    e.preventDefault();
    if (!adjustTarget) return;
    const qty = Number(adjustForm.qty);
    if (!qty || qty <= 0) { toast('error', 'Enter a positive quantity'); return; }
    setAdjusting(true);
    try {
      await api.post('/api/admin/inventory/adjust', {
        productId: adjustTarget.productId,
        variantId: adjustTarget.id,
        delta: adjustForm.direction === 'in' ? qty : -qty,
        reason: adjustForm.reason,
        note: adjustForm.note || null,
      });
      toast('success', `Stock ${adjustForm.direction === 'in' ? 'increased' : 'decreased'} by ${qty}`);
      setAdjustTarget(null);
      setAdjustForm({ direction: 'in', qty: '', reason: 'Restock', note: '' });
      void load();
    } catch (err) { toast('error', (err as Error).message); }
    finally { setAdjusting(false); }
  }

  async function saveThreshold(e: FormEvent) {
    e.preventDefault();
    setSavingThreshold(true);
    try {
      await api.put('/api/admin/inventory/settings/low-stock', { threshold: Number(threshold) });
      toast('success', 'Low-stock threshold updated');
      setThresholdOpen(false);
      void load();
    } catch (err) { toast('error', (err as Error).message); }
    finally { setSavingThreshold(false); }
  }

  const statCards = overview ? [
    { label: 'Active products', value: overview.totalProducts },
    { label: 'Active variants', value: overview.activeVariants },
    { label: 'Total stock units', value: overview.totalStock },
    { label: 'Low stock', value: overview.lowStockVariants, warn: overview.lowStockVariants > 0 },
    { label: 'Out of stock', value: overview.outOfStockVariants, warn: overview.outOfStockVariants > 0 },
  ] : [];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl text-ivory-50">Inventory</h1>
          <p className="text-sm text-ivory-50/50">Stock levels and movement history</p>
        </div>
        <button onClick={() => setThresholdOpen(true)}
          className="inline-flex items-center gap-2 rounded-sm border border-ivory-50/20 px-4 py-2 text-xs uppercase tracking-widest text-ivory-50/80 hover:bg-ivory-50/10">
          <Settings2 size={14} /> Low-stock threshold
        </button>
      </div>

      {overview && (
        <div className="grid gap-4 sm:grid-cols-3 lg:grid-cols-5">
          {statCards.map((s) => (
            <div key={s.label} className={`rounded-sm border p-4 ${s.warn ? 'border-amber-500/30 bg-amber-500/10' : 'border-ivory-50/10 bg-navy-900/50'}`}>
              <p className="text-2xl font-light text-ivory-50">{s.value}</p>
              <p className="text-xs uppercase tracking-widest text-ivory-50/50">{s.label}</p>
            </div>
          ))}
        </div>
      )}

      <div className="flex gap-1 rounded-sm border border-ivory-50/10 bg-navy-950/40 p-1 w-fit">
        {(['stock', 'history'] as const).map((t) => (
          <button key={t} onClick={() => setTab(t)}
            className={`rounded-sm px-4 py-1.5 text-xs uppercase tracking-widest ${tab === t ? 'bg-gold-500 text-white' : 'text-ivory-50/60 hover:text-ivory-50'}`}>
            {t === 'stock' ? 'Stock levels' : 'Movement history'}
          </button>
        ))}
      </div>

      {tab === 'stock' && (
        <div className="space-y-4">
          <div className="flex flex-wrap gap-3">
            <div className="relative min-w-56 flex-1">
              <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-ivory-50/40" />
              <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search product, SKU, colour…"
                className="w-full rounded-sm border border-ivory-50/15 bg-navy-950/60 py-2.5 pl-9 pr-3 text-sm text-ivory-50 outline-none placeholder:text-ivory-50/30 focus:border-gold-400" />
            </div>
            <AdminSelect value={stockFilter} onChange={(e) => setStockFilter(e.target.value)} className="w-44">
              <option value="">All stock levels</option>
              <option value="in">In stock</option>
              <option value="low">Low stock</option>
              <option value="out">Out of stock</option>
            </AdminSelect>
          </div>

          {loading ? <Spinner /> : (
            <div className="overflow-x-auto rounded-sm border border-ivory-50/10">
              <table className="w-full min-w-[720px] text-sm">
                <thead>
                  <tr className="border-b border-ivory-50/10 bg-navy-950/40 text-left text-[11px] uppercase tracking-widest text-ivory-50/50">
                    <th className="px-4 py-3">Product / Variant</th>
                    <th className="px-4 py-3">SKU</th>
                    <th className="px-4 py-3">Colour</th>
                    <th className="px-4 py-3">Stock</th>
                    <th className="px-4 py-3">Unit</th>
                    <th className="px-4 py-3 text-right">Adjust</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-ivory-50/5">
                  {variants.map((v) => {
                    const stock = Number(v.stock);
                    const threshold = overview?.lowStockThreshold ?? 5;
                    return (
                      <tr key={v.id} className="hover:bg-ivory-50/[0.02]">
                        <td className="px-4 py-3">
                          <p className="text-ivory-50">{v.product?.name ?? '—'}</p>
                          <p className="text-xs text-ivory-50/40">{v.product?.isActive ? '' : 'inactive product · '}</p>
                        </td>
                        <td className="px-4 py-3 font-mono text-xs text-ivory-50/60">{v.sku}</td>
                        <td className="px-4 py-3 text-ivory-50/70">{v.color?.name ?? v.colorName ?? '—'}</td>
                        <td className="px-4 py-3">
                          <Badge tone={stock <= 0 ? 'red' : stock <= threshold ? 'gold' : 'green'}>{stock}</Badge>
                        </td>
                        <td className="px-4 py-3 text-ivory-50/50">{v.product?.sellingUnit ?? ''}</td>
                        <td className="px-4 py-3 text-right">
                          <button onClick={() => { setAdjustTarget(v); setAdjustForm({ direction: 'in', qty: '', reason: 'Restock', note: '' }); }}
                            className="rounded-sm border border-ivory-50/20 px-3 py-1.5 text-xs uppercase tracking-wider text-ivory-50/80 hover:bg-ivory-50/10">
                            Adjust
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                  {variants.length === 0 && (
                    <tr><td colSpan={6} className="px-4 py-10 text-center text-sm text-ivory-50/40">No variants match the current filters.</td></tr>
                  )}
                </tbody>
              </table>
            </div>
          )}
          <Pagination page={pag.page} pages={pag.pages} onChange={(p) => setPag((x) => ({ ...x, page: p }))} />
        </div>
      )}

      {tab === 'history' && (
        <div className="space-y-4">
          {loading ? <Spinner /> : (
            <div className="overflow-x-auto rounded-sm border border-ivory-50/10">
              <table className="w-full min-w-[720px] text-sm">
                <thead>
                  <tr className="border-b border-ivory-50/10 bg-navy-950/40 text-left text-[11px] uppercase tracking-widest text-ivory-50/50">
                    <th className="px-4 py-3">Date</th>
                    <th className="px-4 py-3">Product</th>
                    <th className="px-4 py-3">Variant / SKU</th>
                    <th className="px-4 py-3">Change</th>
                    <th className="px-4 py-3">Before → After</th>
                    <th className="px-4 py-3">Reason</th>
                    <th className="px-4 py-3">By</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-ivory-50/5">
                  {movements.map((m) => (
                    <tr key={m.id} className="hover:bg-ivory-50/[0.02]">
                      <td className="whitespace-nowrap px-4 py-3 text-ivory-50/60">{new Date(m.createdAt).toLocaleString('en-IN')}</td>
                      <td className="px-4 py-3 text-ivory-50">{m.product?.name ?? '—'}</td>
                      <td className="px-4 py-3 font-mono text-xs text-ivory-50/60">{m.variant?.sku ?? m.product?.sku ?? '—'}</td>
                      <td className="px-4 py-3">
                        <span className={Number(m.delta) > 0 ? 'text-emerald-300' : 'text-red-300'}>
                          {Number(m.delta) > 0 ? '+' : ''}{Number(m.delta)}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-ivory-50/60">{Number(m.stockBefore)} → {Number(m.stockAfter)}</td>
                      <td className="px-4 py-3 text-ivory-50/70">{m.reason}{m.note ? ` — ${m.note}` : ''}</td>
                      <td className="px-4 py-3 text-ivory-50/50">{m.actorEmail ?? 'system'}</td>
                    </tr>
                  ))}
                  {movements.length === 0 && (
                    <tr><td colSpan={7} className="px-4 py-10 text-center text-sm text-ivory-50/40">No stock movements yet.</td></tr>
                  )}
                </tbody>
              </table>
            </div>
          )}
          <Pagination page={movPag.page} pages={movPag.pages} onChange={(p) => setMovPag((x) => ({ ...x, page: p }))} />
        </div>
      )}

      {/* Adjust stock modal */}
      <Modal open={!!adjustTarget} onClose={() => setAdjustTarget(null)} title={`Adjust stock — ${adjustTarget?.product?.name ?? ''}`}>
        <form onSubmit={submitAdjust} className="space-y-4">
          <p className="text-sm text-ivory-50/60">
            Variant <span className="font-mono text-ivory-50">{adjustTarget?.sku}</span> · current stock{' '}
            <strong className="text-ivory-50">{adjustTarget ? Number(adjustTarget.stock) : ''}</strong>
          </p>
          <div className="grid grid-cols-2 gap-3">
            <button type="button" onClick={() => setAdjustForm((f) => ({ ...f, direction: 'in' }))}
              className={`flex items-center justify-center gap-2 rounded-sm border px-4 py-3 text-sm ${adjustForm.direction === 'in' ? 'border-emerald-500/50 bg-emerald-500/10 text-emerald-300' : 'border-ivory-50/15 text-ivory-50/60'}`}>
              <ArrowDownToLine size={16} /> Stock In
            </button>
            <button type="button" onClick={() => setAdjustForm((f) => ({ ...f, direction: 'out' }))}
              className={`flex items-center justify-center gap-2 rounded-sm border px-4 py-3 text-sm ${adjustForm.direction === 'out' ? 'border-red-500/50 bg-red-500/10 text-red-300' : 'border-ivory-50/15 text-ivory-50/60'}`}>
              <ArrowUpFromLine size={16} /> Stock Out
            </button>
          </div>
          <AdminInput label="Quantity *" type="number" step="0.001" min="0.001" required value={adjustForm.qty}
            onChange={(e) => setAdjustForm((f) => ({ ...f, qty: e.target.value }))} />
          <AdminSelect label="Reason *" value={adjustForm.reason} onChange={(e) => setAdjustForm((f) => ({ ...f, reason: e.target.value }))}>
            {REASONS.map((r) => <option key={r}>{r}</option>)}
          </AdminSelect>
          <AdminInput label="Note (optional)" value={adjustForm.note} onChange={(e) => setAdjustForm((f) => ({ ...f, note: e.target.value }))} />
          <div className="flex justify-end gap-3 pt-2">
            <button type="button" onClick={() => setAdjustTarget(null)} className="rounded-sm border border-ivory-50/20 px-5 py-2 text-xs uppercase tracking-widest text-ivory-50/80 hover:bg-ivory-50/10">Cancel</button>
            <button type="submit" disabled={adjusting} className="rounded-sm bg-gold-500 px-5 py-2 text-xs uppercase tracking-widest text-white hover:bg-gold-600 disabled:opacity-60">
              {adjusting ? 'Saving…' : 'Apply adjustment'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Threshold modal */}
      <Modal open={thresholdOpen} onClose={() => setThresholdOpen(false)} title="Low-stock threshold">
        <form onSubmit={saveThreshold} className="space-y-4">
          <p className="text-sm text-ivory-50/60">Variants at or below this stock level are flagged as low stock.</p>
          <AdminInput label="Threshold" type="number" min="0" step="1" required value={threshold}
            onChange={(e) => setThreshold(e.target.value)} />
          <div className="flex justify-end gap-3 pt-2">
            <button type="button" onClick={() => setThresholdOpen(false)} className="rounded-sm border border-ivory-50/20 px-5 py-2 text-xs uppercase tracking-widest text-ivory-50/80 hover:bg-ivory-50/10">Cancel</button>
            <button type="submit" disabled={savingThreshold} className="rounded-sm bg-gold-500 px-5 py-2 text-xs uppercase tracking-widest text-white hover:bg-gold-600 disabled:opacity-60">
              {savingThreshold ? 'Saving…' : 'Save'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
