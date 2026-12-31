import { useCallback, useEffect, useState } from 'react';
import { MapPin, Plus, Star, Trash2, Pencil } from 'lucide-react';
import { api } from '../api/client';
import type { Address } from '../api/client';
import { useSeo } from '../hooks/useSeo';

const empty = { label: 'Home', fullName: '', phone: '', line1: '', line2: '', city: '', state: '', pincode: '', isDefault: false };
type Form = typeof empty;

export default function AddressesPage() {
  useSeo({ title: 'My Addresses', noindex: true });
  const [addresses, setAddresses] = useState<Address[]>([]);
  const [editing, setEditing] = useState<string | 'new' | null>(null);
  const [form, setForm] = useState<Form>(empty);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    try { setAddresses((await api.get<{ addresses: Address[] }>('/api/addresses')).addresses); } catch { /* noop */ }
  }, []);
  useEffect(() => { void load(); }, [load]);

  function startEdit(a?: Address) {
    setError('');
    setForm(a ? { label: a.label, fullName: a.fullName, phone: a.phone, line1: a.line1, line2: a.line2 ?? '', city: a.city, state: a.state, pincode: a.pincode, isDefault: a.isDefault } : empty);
    setEditing(a ? a.id : 'new');
  }

  async function save(e: React.FormEvent) {
    e.preventDefault(); setBusy(true); setError('');
    try {
      if (editing === 'new') await api.post('/api/addresses', form);
      else await api.put(`/api/addresses/${editing}`, form);
      setEditing(null); await load();
    } catch (err) { setError((err as Error).message); }
    finally { setBusy(false); }
  }

  async function remove(id: string) {
    if (!confirm('Delete this address?')) return;
    try { await api.del(`/api/addresses/${id}`); await load(); } catch (err) { alert((err as Error).message); }
  }

  return (
    <div className="mx-auto max-w-3xl px-4 py-14 sm:px-6">
      <div className="flex items-center justify-between">
        <h1 className="font-display text-3xl text-navy-800">My Addresses</h1>
        {editing === null && <button onClick={() => startEdit()} className="inline-flex items-center gap-2 rounded-sm bg-navy-800 px-5 py-2.5 text-xs uppercase tracking-widest text-ivory-50"><Plus size={14} /> Add address</button>}
      </div>

      <div className="mt-8 space-y-4">
        {addresses.map((a) => (
          <div key={a.id} className="rounded-sm border border-ivory-200 bg-white p-5">
            <div className="flex items-start justify-between">
              <div>
                <p className="font-medium text-navy-800">{a.fullName} {a.isDefault && <span className="ml-2 rounded-full bg-gold-500/15 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-gold-700">Default</span>}</p>
                <p className="mt-1 text-sm text-charcoal-700/70">{a.line1}{a.line2 ? `, ${a.line2}` : ''}, {a.city}, {a.state} {a.pincode}</p>
                <p className="mt-1 text-xs text-charcoal-700/50">{a.phone} · {a.label}</p>
              </div>
              <div className="flex gap-1">
                <button onClick={() => startEdit(a)} className="rounded-full p-2 text-charcoal-700/50 hover:bg-ivory-100" aria-label="Edit"><Pencil size={15} /></button>
                <button onClick={() => void remove(a.id)} className="rounded-full p-2 text-charcoal-700/50 hover:bg-red-50 hover:text-red-600" aria-label="Delete"><Trash2 size={15} /></button>
              </div>
            </div>
          </div>
        ))}
        {addresses.length === 0 && editing === null && (
          <div className="rounded-sm border border-dashed border-ivory-200 bg-white px-6 py-16 text-center">
            <MapPin size={32} className="mx-auto text-charcoal-700/30" />
            <p className="mt-3 font-display text-xl text-navy-800">No saved addresses</p>
            <p className="mt-1 text-sm text-charcoal-700/60">Add an address to speed up checkout.</p>
          </div>
        )}
      </div>

      {editing !== null && (
        <form onSubmit={save} className="mt-6 rounded-sm border border-ivory-200 bg-white p-6">
          <h2 className="font-display text-lg text-navy-800">{editing === 'new' ? 'New address' : 'Edit address'}</h2>
          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            {([['label','Label'],['fullName','Full name'],['phone','Mobile'],['line1','Address line 1'],['line2','Address line 2'],['city','City'],['state','State'],['pincode','Pincode']] as const).map(([k,ph]) => (
              <input key={k} placeholder={ph} value={form[k]} required={k !== 'line2' && k !== 'label'}
                onChange={(e) => setForm((f) => ({ ...f, [k]: e.target.value }))}
                className="rounded-sm border border-ivory-200 px-3 py-2.5 text-sm outline-none focus:border-gold-500" />
            ))}
            <label className="flex items-center gap-2 text-sm text-charcoal-900/80 sm:col-span-2">
              <input type="checkbox" checked={form.isDefault} onChange={(e) => setForm((f) => ({ ...f, isDefault: e.target.checked }))} className="accent-gold-600" />
              Set as default <Star size={12} className="text-gold-500" />
            </label>
          </div>
          {error && <p className="mt-3 text-sm text-red-600">{error}</p>}
          <div className="mt-4 flex gap-2">
            <button type="submit" disabled={busy} className="rounded-sm bg-navy-800 px-6 py-2.5 text-xs uppercase tracking-widest text-ivory-50 disabled:opacity-50">{busy ? 'Saving…' : 'Save'}</button>
            <button type="button" onClick={() => setEditing(null)} className="rounded-sm border border-ivory-200 px-6 py-2.5 text-xs uppercase tracking-widest text-charcoal-700/70">Cancel</button>
          </div>
        </form>
      )}
    </div>
  );
}
