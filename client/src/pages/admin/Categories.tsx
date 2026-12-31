import type { FormEvent } from 'react';
import { useCallback, useEffect, useState } from 'react';
import { Plus, Pencil, Trash2 } from 'lucide-react';
import { api } from '../../api/client';
import type { Category } from '../../api/client';
import {
  AdminCheckbox, AdminInput, AdminSelect, AdminTextarea,
  Badge, ConfirmDialog, EmptyState, Modal, Spinner, useToast,
} from '../../components/admin/ui';

interface CategoryForm {
  name: string; slug: string; description: string; imageUrl: string;
  parentId: string; sortOrder: string; isActive: boolean;
}
const empty: CategoryForm = { name: '', slug: '', description: '', imageUrl: '', parentId: '', sortOrder: '0', isActive: true };

export default function CategoriesPage() {
  const toast = useToast();
  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [modal, setModal] = useState<'new' | Category | null>(null);
  const [form, setForm] = useState<CategoryForm>(empty);
  const [saving, setSaving] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<Category | null>(null);
  const [deleting, setDeleting] = useState(false);

  const load = useCallback(async () => {
    setLoading(true); setError('');
    try {
      const d = await api.get<{ categories: Category[] }>('/api/admin/categories?includeInactive=true');
      setCategories(d.categories);
    } catch (e) { setError((e as Error).message); }
    finally { setLoading(false); }
  }, []);

  useEffect(() => { void load(); }, [load]);

  const roots = categories.filter((c) => !c.parentId);
  const childrenOf = (id: string) => categories.filter((c) => c.parentId === id);

  function openNew(parentId = '') {
    setForm({ ...empty, parentId });
    setModal('new');
  }

  function openEdit(c: Category) {
    setForm({
      name: c.name, slug: c.slug, description: c.description ?? '', imageUrl: c.imageUrl ?? '',
      parentId: c.parentId ?? '', sortOrder: String(c.sortOrder), isActive: c.isActive,
    });
    setModal(c);
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      const body = {
        name: form.name, slug: form.slug || undefined, description: form.description || null,
        imageUrl: form.imageUrl || null, parentId: form.parentId || null,
        sortOrder: Number(form.sortOrder), isActive: form.isActive,
      };
      if (modal === 'new') await api.post('/api/admin/categories', body);
      else await api.put(`/api/admin/categories/${(modal as Category).id}`, body);
      toast('success', modal === 'new' ? 'Category created' : 'Category updated');
      setModal(null);
      void load();
    } catch (err) { toast('error', (err as Error).message); }
    finally { setSaving(false); }
  }

  async function confirmDelete() {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await api.del(`/api/admin/categories/${deleteTarget.id}`);
      toast('success', 'Category deleted');
      setDeleteTarget(null);
      void load();
    } catch (e) {
      toast('error', (e as Error).message);
      setDeleteTarget(null);
    } finally { setDeleting(false); }
  }

  const set = <K extends keyof CategoryForm>(k: K, v: CategoryForm[K]) => setForm((f) => ({ ...f, [k]: v }));

  function renderRow(c: Category, depth = 0) {
    return (
      <div key={c.id}>
        <div className="flex items-center gap-3 border-b border-ivory-50/5 px-4 py-3 hover:bg-ivory-50/[0.02]" style={{ paddingLeft: `${1 + depth * 1.5}rem` }}>
          <div className="min-w-0 flex-1">
            <p className="text-sm text-ivory-50">
              {c.name} {depth > 0 && <span className="text-ivory-50/30">↳ sub-category</span>}
            </p>
            <p className="text-xs text-ivory-50/40">/{c.slug} · order {c.sortOrder} · {c._count?.products ?? 0} product(s)</p>
          </div>
          <Badge tone={c.isActive ? 'green' : 'neutral'}>{c.isActive ? 'Active' : 'Inactive'}</Badge>
          {depth === 0 && (
            <button onClick={() => openNew(c.id)} className="rounded-sm px-2 py-1 text-[11px] uppercase tracking-wider text-ivory-50/50 hover:bg-ivory-50/10 hover:text-ivory-50" title="Add sub-category">+ Sub</button>
          )}
          <button onClick={() => openEdit(c)} className="rounded-sm p-2 text-ivory-50/60 hover:bg-ivory-50/10 hover:text-ivory-50" title="Edit"><Pencil size={15} /></button>
          <button onClick={() => setDeleteTarget(c)} className="rounded-sm p-2 text-ivory-50/60 hover:bg-red-500/15 hover:text-red-300" title="Delete"><Trash2 size={15} /></button>
        </div>
        {depth === 0 && childrenOf(c.id).map((child) => renderRow(child, 1))}
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="font-display text-2xl text-ivory-50">Categories</h1>
          <p className="text-sm text-ivory-50/50">{categories.length} categor{categories.length === 1 ? 'y' : 'ies'} (incl. sub-categories)</p>
        </div>
        <button onClick={() => openNew()}
          className="inline-flex items-center gap-2 rounded-sm bg-gold-500 px-4 py-2.5 text-xs font-medium uppercase tracking-widest text-white hover:bg-gold-600">
          <Plus size={15} /> Add Category
        </button>
      </div>

      {error && <div className="rounded-sm border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-300">{error}</div>}
      {loading ? <Spinner /> : categories.length === 0 ? (
        <EmptyState title="No categories yet" hint="Create your first category to organize products." />
      ) : (
        <div className="overflow-hidden rounded-sm border border-ivory-50/10">{roots.map((c) => renderRow(c))}</div>
      )}

      <Modal open={!!modal} onClose={() => setModal(null)} title={modal === 'new' ? 'New category' : `Edit ${modal?.name ?? ''}`}>
        <form onSubmit={handleSubmit} className="space-y-4">
          <AdminInput label="Name *" required value={form.name} onChange={(e) => set('name', e.target.value)} />
          <AdminInput label="Slug" value={form.slug} onChange={(e) => set('slug', e.target.value)} placeholder="auto from name" />
          <AdminSelect label="Parent category" value={form.parentId} onChange={(e) => set('parentId', e.target.value)}>
            <option value="">— none (top level) —</option>
            {roots.filter((c) => c.id !== (modal as Category)?.id).map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </AdminSelect>
          <AdminInput label="Image URL" value={form.imageUrl} onChange={(e) => set('imageUrl', e.target.value)} placeholder="/uploads/... or https://..." />
          <AdminInput label="Display order" type="number" min="0" value={form.sortOrder} onChange={(e) => set('sortOrder', e.target.value)} />
          <AdminTextarea label="Description" value={form.description} onChange={(e) => set('description', e.target.value)} />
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
        title="Delete category" danger loading={deleting}
        message={`Delete "${deleteTarget?.name}"? Categories containing products or sub-categories cannot be deleted.`} />
    </div>
  );
}
