import { createContext, useCallback, useContext, useState } from 'react';
import type { ReactNode } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { X, CheckCircle2, AlertTriangle, Info } from 'lucide-react';

// ---------- Toast ----------
type ToastKind = 'success' | 'error' | 'info';
interface Toast { id: number; kind: ToastKind; message: string }

const ToastCtx = createContext<{ toast: (kind: ToastKind, message: string) => void } | null>(null);

export function useToast() {
  const ctx = useContext(ToastCtx);
  if (!ctx) throw new Error('useToast must be used inside ToastProvider');
  return ctx.toast;
}

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([]);
  const toast = useCallback((kind: ToastKind, message: string) => {
    const id = Date.now() + Math.random();
    setToasts((t) => [...t, { id, kind, message }]);
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 4500);
  }, []);
  const icons = { success: CheckCircle2, error: AlertTriangle, info: Info };
  const colors = { success: 'border-emerald-500/40 text-emerald-200', error: 'border-red-500/40 text-red-200', info: 'border-sky-500/40 text-sky-200' };
  return (
    <ToastCtx.Provider value={{ toast }}>
      {children}
      <div className="pointer-events-none fixed bottom-4 right-4 z-[100] flex w-80 flex-col gap-2">
        <AnimatePresence>
          {toasts.map((t) => {
            const Icon = icons[t.kind];
            return (
              <motion.div key={t.id} initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}
                className={`pointer-events-auto flex items-start gap-2 rounded-sm border bg-navy-900/95 px-4 py-3 text-sm shadow-lg backdrop-blur ${colors[t.kind]}`}>
                <Icon size={16} className="mt-0.5 shrink-0" />
                <span className="text-ivory-50/90">{t.message}</span>
              </motion.div>
            );
          })}
        </AnimatePresence>
      </div>
    </ToastCtx.Provider>
  );
}

// ---------- Modal ----------
export function Modal({ open, onClose, title, children, wide }: {
  open: boolean; onClose: () => void; title: string; children: ReactNode; wide?: boolean;
}) {
  return (
    <AnimatePresence>
      {open && (
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
          className="fixed inset-0 z-[90] flex items-center justify-center bg-black/60 p-4" onClick={onClose}>
          <motion.div initial={{ scale: 0.96, y: 12 }} animate={{ scale: 1, y: 0 }} exit={{ scale: 0.96, y: 12 }}
            className={`max-h-[90vh] w-full overflow-y-auto rounded-sm border border-ivory-50/10 bg-navy-900 p-6 shadow-2xl ${wide ? 'max-w-3xl' : 'max-w-md'}`}
            onClick={(e) => e.stopPropagation()}>
            <div className="mb-4 flex items-center justify-between">
              <h3 className="font-display text-lg text-ivory-50">{title}</h3>
              <button onClick={onClose} className="rounded-full p-1 text-ivory-50/60 hover:bg-ivory-50/10 hover:text-ivory-50" aria-label="Close">
                <X size={18} />
              </button>
            </div>
            {children}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

// ---------- Confirm dialog ----------
export function ConfirmDialog({ open, onClose, onConfirm, title, message, danger, loading }: {
  open: boolean; onClose: () => void; onConfirm: () => void;
  title: string; message: string; danger?: boolean; loading?: boolean;
}) {
  return (
    <Modal open={open} onClose={onClose} title={title}>
      <p className="text-sm text-ivory-50/70">{message}</p>
      <div className="mt-6 flex justify-end gap-3">
        <button onClick={onClose} className="rounded-sm border border-ivory-50/20 px-5 py-2 text-xs uppercase tracking-widest text-ivory-50/80 hover:bg-ivory-50/10">
          Cancel
        </button>
        <button onClick={onConfirm} disabled={loading}
          className={`rounded-sm px-5 py-2 text-xs uppercase tracking-widest text-white disabled:opacity-60 ${danger ? 'bg-red-600 hover:bg-red-700' : 'bg-gold-500 hover:bg-gold-600'}`}>
          {loading ? 'Working…' : 'Confirm'}
        </button>
      </div>
    </Modal>
  );
}

// ---------- Badge ----------
export function Badge({ children, tone = 'neutral' }: { children: ReactNode; tone?: 'neutral' | 'green' | 'red' | 'gold' | 'blue' }) {
  const tones = {
    neutral: 'bg-ivory-50/10 text-ivory-50/70',
    green: 'bg-emerald-500/15 text-emerald-300',
    red: 'bg-red-500/15 text-red-300',
    gold: 'bg-gold-500/15 text-gold-300',
    blue: 'bg-sky-500/15 text-sky-300',
  };
  return <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-[11px] font-medium uppercase tracking-wider ${tones[tone]}`}>{children}</span>;
}

// ---------- Pagination ----------
export function Pagination({ page, pages, onChange }: { page: number; pages: number; onChange: (p: number) => void }) {
  if (pages <= 1) return null;
  return (
    <div className="mt-4 flex items-center justify-between text-sm text-ivory-50/60">
      <span>Page {page} of {pages}</span>
      <div className="flex gap-2">
        <button disabled={page <= 1} onClick={() => onChange(page - 1)}
          className="rounded-sm border border-ivory-50/20 px-3 py-1.5 text-xs uppercase tracking-wider hover:bg-ivory-50/10 disabled:opacity-40">Prev</button>
        <button disabled={page >= pages} onClick={() => onChange(page + 1)}
          className="rounded-sm border border-ivory-50/20 px-3 py-1.5 text-xs uppercase tracking-wider hover:bg-ivory-50/10 disabled:opacity-40">Next</button>
      </div>
    </div>
  );
}

// ---------- Shared form controls (dark admin theme) ----------
const inputCls = 'w-full rounded-sm border border-ivory-50/15 bg-navy-950/60 px-3 py-2.5 text-sm text-ivory-50 outline-none placeholder:text-ivory-50/30 focus:border-gold-400';

export function AdminInput({ label, ...rest }: { label?: string } & React.InputHTMLAttributes<HTMLInputElement>) {
  return (
    <label className="block">
      {label && <span className="mb-1 block text-xs font-medium uppercase tracking-wider text-ivory-50/60">{label}</span>}
      <input {...rest} className={`${inputCls} ${rest.className ?? ''}`} />
    </label>
  );
}

export function AdminSelect({ label, children, ...rest }: { label?: string; children: ReactNode } & React.SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <label className="block">
      {label && <span className="mb-1 block text-xs font-medium uppercase tracking-wider text-ivory-50/60">{label}</span>}
      <select {...rest} className={`${inputCls} ${rest.className ?? ''}`}>{children}</select>
    </label>
  );
}

export function AdminTextarea({ label, ...rest }: { label?: string } & React.TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return (
    <label className="block">
      {label && <span className="mb-1 block text-xs font-medium uppercase tracking-wider text-ivory-50/60">{label}</span>}
      <textarea rows={4} {...rest} className={`${inputCls} ${rest.className ?? ''}`} />
    </label>
  );
}

export function AdminCheckbox({ label, checked, onChange }: { label: string; checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <label className="flex items-center gap-2 text-sm text-ivory-50/80">
      <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)}
        className="h-4 w-4 accent-gold-500" />
      {label}
    </label>
  );
}

export function Spinner({ label = 'Loading…' }: { label?: string }) {
  return (
    <div className="flex items-center justify-center gap-3 py-16 text-ivory-50/60">
      <div className="h-6 w-6 animate-spin rounded-full border-2 border-gold-500 border-t-transparent" />
      {label}
    </div>
  );
}

export function EmptyState({ title, hint }: { title: string; hint?: string }) {
  return (
    <div className="rounded-sm border border-dashed border-ivory-50/15 px-6 py-14 text-center">
      <p className="font-display text-lg text-ivory-50/70">{title}</p>
      {hint && <p className="mt-1 text-sm text-ivory-50/40">{hint}</p>}
    </div>
  );
}
