import { createContext, useContext, useEffect, useState, useCallback } from 'react';
import type { ReactNode } from 'react';
import { api } from '../api/client';
import { useAuth } from './AuthContext';

export interface CartLine {
  key: string;              // cartItemId for users, synthetic for guests
  productId: string;
  variantId: string | null;
  quantity: number;
  unitPrice: number;        // server price for users; snapshot hint for guests
  lineTotal: number;
  name: string;
  slug: string;
  imageUrl: string | null;
  colorName: string | null;
  sku: string;
  sellingUnit: string;
  minQty: number;
  qtyIncrement: number;
  stock: number;
  guest?: boolean;
}

interface CartContextValue {
  lines: CartLine[];
  count: number;
  subtotal: number;
  loading: boolean;
  add: (p: { productId: string; variantId?: string | null; quantity: number; snapshot?: Partial<CartLine> }) => Promise<void>;
  setQty: (key: string, quantity: number) => Promise<void>;
  remove: (key: string) => Promise<void>;
  clear: () => Promise<void>;
  refresh: () => Promise<void>;
}

const CartContext = createContext<CartContextValue | null>(null);
const GUEST_KEY = 'rf_guest_cart';

interface GuestItem { productId: string; variantId: string | null; quantity: number; snapshot?: Partial<CartLine> }

function readGuest(): GuestItem[] {
  try { return JSON.parse(localStorage.getItem(GUEST_KEY) ?? '[]'); } catch { return []; }
}
function writeGuest(items: GuestItem[]) {
  localStorage.setItem(GUEST_KEY, JSON.stringify(items));
}

function mapServerLine(l: any): CartLine {
  return {
    key: l.cartItemId,
    productId: l.productId,
    variantId: l.variantId,
    quantity: Number(l.quantity),
    unitPrice: l.unitPrice,
    lineTotal: l.lineTotal,
    name: l.product.name,
    slug: l.product.slug,
    imageUrl: l.product.images?.[0]?.url ?? null,
    colorName: l.variant?.color?.name ?? l.variant?.colorName ?? null,
    sku: l.variant?.sku ?? l.product.sku,
    sellingUnit: l.product.sellingUnit,
    minQty: Number(l.product.minQty),
    qtyIncrement: Number(l.product.qtyIncrement),
    stock: Number(l.variant?.stock ?? 0),
  };
}

function mapGuestLine(g: GuestItem, i: number): CartLine {
  const s = g.snapshot ?? {};
  return {
    key: `g${i}`,
    productId: g.productId,
    variantId: g.variantId,
    quantity: g.quantity,
    unitPrice: s.unitPrice ?? 0,
    lineTotal: (s.unitPrice ?? 0) * g.quantity,
    name: s.name ?? 'Fabric',
    slug: s.slug ?? '',
    imageUrl: s.imageUrl ?? null,
    colorName: s.colorName ?? null,
    sku: s.sku ?? '',
    sellingUnit: s.sellingUnit ?? 'METRE',
    minQty: s.minQty ?? 1,
    qtyIncrement: s.qtyIncrement ?? 1,
    stock: s.stock ?? Infinity,
    guest: true,
  };
}

export function CartProvider({ children }: { children: ReactNode }) {
  const { user, loading: authLoading } = useAuth();
  const [lines, setLines] = useState<CartLine[]>([]);
  const [loading, setLoading] = useState(true);
  const [merged, setMerged] = useState(false);

  const refresh = useCallback(async () => {
    if (!user) {
      setLines(readGuest().map(mapGuestLine));
      setLoading(false);
      return;
    }
    try {
      const d = await api.get<{ items: any[] }>('/api/cart');
      setLines(d.items.map(mapServerLine));
    } catch { setLines([]); }
    finally { setLoading(false); }
  }, [user]);

  // Merge guest cart once after login
  useEffect(() => {
    if (authLoading || !user || merged) return;
    const guest = readGuest();
    if (guest.length === 0) { setMerged(true); void refresh(); return; }
    api.post('/api/cart/merge', { items: guest.map((g) => ({ productId: g.productId, variantId: g.variantId, quantity: g.quantity })) })
      .then(() => { writeGuest([]); setMerged(true); void refresh(); })
      .catch(() => { setMerged(true); void refresh(); });
  }, [authLoading, user, merged, refresh]);

  useEffect(() => { if (!authLoading && (!user || merged)) void refresh(); }, [authLoading, user, merged, refresh]);

  async function add(p: { productId: string; variantId?: string | null; quantity: number; snapshot?: Partial<CartLine> }) {
    if (!user) {
      const items = readGuest();
      const idx = items.findIndex((g) => g.productId === p.productId && (g.variantId ?? null) === (p.variantId ?? null));
      if (idx >= 0) items[idx].quantity += p.quantity;
      else items.push({ productId: p.productId, variantId: p.variantId ?? null, quantity: p.quantity, snapshot: p.snapshot });
      writeGuest(items);
      setLines(items.map(mapGuestLine));
      return;
    }
    await api.post('/api/cart/items', { productId: p.productId, variantId: p.variantId ?? null, quantity: p.quantity });
    await refresh();
  }

  async function setQty(key: string, quantity: number) {
    const line = lines.find((l) => l.key === key);
    if (!line) return;
    if (line.guest) {
      const items = readGuest();
      const realIdx = lines.filter((l) => l.guest).findIndex((l) => l.key === key);
      if (items[realIdx]) { items[realIdx].quantity = quantity; writeGuest(items); setLines(items.map(mapGuestLine)); }
      return;
    }
    await api.patch(`/api/cart/items/${key}`, { quantity });
    await refresh();
  }

  async function remove(key: string) {
    const line = lines.find((l) => l.key === key);
    if (line?.guest) {
      const items = readGuest().filter((g) => !(g.productId === line.productId && (g.variantId ?? null) === (line.variantId ?? null)));
      writeGuest(items); setLines(items.map(mapGuestLine)); return;
    }
    await api.del(`/api/cart/items/${key}`);
    await refresh();
  }

  async function clear() {
    if (!user) { writeGuest([]); setLines([]); return; }
    await api.del('/api/cart');
    await refresh();
  }

  const count = lines.reduce((s, l) => s + l.quantity, 0);
  const subtotal = lines.reduce((s, l) => s + l.lineTotal, 0);

  return (
    <CartContext.Provider value={{ lines, count, subtotal, loading, add, setQty, remove, clear, refresh }}>
      {children}
    </CartContext.Provider>
  );
}

export function useCart() {
  const ctx = useContext(CartContext);
  if (!ctx) throw new Error('useCart must be used inside CartProvider');
  return ctx;
}
