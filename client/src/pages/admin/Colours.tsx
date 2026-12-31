import type { FormEvent } from 'react';
import { useCallback, useEffect, useState } from 'react';
import { Plus, Pencil, Trash2 } from 'lucide-react';
import { api } from '../../api/client';
import type { Colour } from '../../api/client';
import {
  AdminCheckbox, AdminInput, Badge, ConfirmDialog, EmptyState, Modal, Spinner, useToast,
} from '../../components/admin/ui';

interface ColourForm { name: string; hexCode: string; isActive: boolean }
const empty: ColourForm = { name: '', hexCode: '', isActive: true };

export default function ColoursPage() {
  const toast = useToast();
  const [colours, setColours] = useState<Colour[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [modal, setModal] = useState<'new' | Colour | null>(null);
  const [form, setForm] = useState<ColourForm>(empty);
  const [saving, setSaving] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<Colour | null>(null);
  const [deleting, setDeleting] = useState(false);

  const load = useCallback(async () => {
    setLoading(true); setError('');
    try {
      const d = await api.get<{ colours: Colour[] }>('/api/admin/colours');
      setColours(d.colours);
    } catch (e) { setError((e as Error).message); }
    finally { setLoading(false); }
  }, []);

  useEffect(() => { void load(); }, [load]);

  function openNew() { setForm(empty); setModal('new'); }
  function openEdit(c: Colour) { setForm({ name: c.name, hexCode: c.hexCode ?? '', isActive: c.isActive }); setModal(c); }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      const body = { name: form.name, hexCode: form.hexCode || null, isActive: form.isActive };
      if (modal === 'new') await api.post('/api/admin/colours', body);
      else await api.put(`/api/admin/colours/${(modal as Colour).id}`, body);
      toast('success', modal === 'new' ? 'Colour added' : 'Colour updated');
      setModal(null);
      void load();
    } catch (err) { toast('error', (err as Error).message); }
    finally { setSaving(false); }
  }

  async function confirmDelete() {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await api.del(`/api/admin/colours/${deleteTarget.id}`);
      toast('success', 'Colour deleted');
      setDeleteTarget(null);
      void load();
    } catch (e) { toast('error', (e as Error).message); setDeleteTarget(null); }
    finally { setDeleting(false); }
  }

  const set = <K extends keyof ColourForm>(k: K, v: ColourForm[K]) => setForm((f) => ({ ...f, [k]: v }));

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="font-display text-2xl text-ivory-50">Colours</h1>
          <p className="text-sm text-ivory-50/50">{colours.length} colour(s) — used by product variants</p>
        </div>
        <button onClick={openNew}
          className="inline-flex items-center gap-2 rounded-sm bg-gold-500 px-4 py-2.5 text-xs font-medium uppercase tracking-widest text-white hover:bg-gold-600">
          <Plus size={15} /> Add Colour
        </button>
      </div>

      {error && <div className="rounded-sm border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-300">{error}</div>}
      {loading ? <Spinner /> : colours.length === 0 ? (
        <EmptyState title="No colours yet" hint="Add colours to use in product variants." />
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {colours.map((c) => (
            <div key={c.id} className="flex items-center gap-3 rounded-sm border border-ivory-50/10 bg-navy-900/50 p-4">
              <span className="h-9 w-9 shrink-0 rounded-full border border-ivory-50/20"
                style={{ backgroundColor: c.hexCode ?? '#444' }} />
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm text-ivory-50">{c.name}</p>
                <p className="text-xs text-ivory-50/40">{c.hexCode ?? 'no code'} · {c._count?.variants ?? 0} variant(s)</p>
              </div>
              <Badge tone={c.isActive ? 'green' : 'neutral'}>{c.isActive ? 'On' : 'Off'}</Badge>
              <button onClick={() => openEdit(c)} className="rounded-sm p-1.5 text-ivory-50/60 hover:bg-ivory-50/10 hover:text-ivory-50" title="Edit"><Pencil size={14} /></button>
              <button onClick={() => setDeleteTarget(c)} className="rounded-sm p-1.5 text-ivory-50/60 hover:bg-red-500/15 hover:text-red-300" title="Delete"><Trash2 size={14} /></button>
            </div>
          ))}
        </div>
      )}

      <Modal open={!!modal} onClose={() => setModal(null)} title={modal === 'new' ? 'New colour' : `Edit ${modal?.name ?? ''}`}>
        <form onSubmit={handleSubmit} className="space-y-4">
          <AdminInput label="Name *" required value={form.name} onChange={(e) => set('name', e.target.value)} placeholder="e.g. Midnight Navy" />
          <div className="flex items-end gap-3">
            <div className="flex-1">
              <AdminInput label="Hex code" value={form.hexCode} onChange={(e) => set('hexCode', e.target.value)} placeholder="#1e2a4a" />
            </div>
            <span className="mb-1 h-9 w-9 shrink-0 rounded-full border border-ivory-50/20"
              style={{ backgroundColor: form.hexCode || '#333' }} />
          </div>
          <AdminCheckbox label="Active" checked={form.isActive} onChange={(v) => set('isActive', v)} />
          <div className="flex justify-end gap-3 pt-2">
            <button type="button" onClick={() => setModal(null)} className="rounded-sm border border-ivory-50/20 px-5 py-2 text-xs uppercase tracking-widest text-ivory-50/80 hover:bg-ivory-50/10">Cancel</button>
            <button type="submit" disabled={saving} className="rounded-sm bg-gold-500 px-5 py-2 text-xs uppercase tracking-widest text-white hover:bg-gold-600 disabled:opacity-60">
              {saving ? 'Saving…' : 'Save'}
            </button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog open={!!deleteTarget} onClose={() => setDeleteTarget(null)} onConfirm={confirmDelete}
        title="Delete colour" danger loading={deleting}
        message={`Delete "${deleteTarget?.name}"? Colours used by variants cannot be deleted — deactivate instead.`} />
    </div>
  );
}
