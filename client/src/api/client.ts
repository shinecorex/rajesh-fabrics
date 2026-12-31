export interface ApiError extends Error {
  status: number;
  code?: string;
}

async function request<T>(path: string, options: RequestInit = {}): Promise<T> {
  const res = await fetch(path, {
    credentials: 'include',
    headers: { 'Content-Type': 'application/json', ...(options.headers ?? {}) },
    ...options,
  });

  const body = res.status === 204 ? null : await res.json().catch(() => null);

  if (!res.ok) {
    const err = new Error(body?.error ?? `Request failed (${res.status})`) as ApiError;
    err.status = res.status;
    err.code = body?.code;
    throw err;
  }
  return body as T;
}

/** Multipart upload — no JSON content-type so the browser sets the boundary. */
async function upload<T>(path: string, form: FormData): Promise<T> {
  const res = await fetch(path, { method: 'POST', credentials: 'include', body: form });
  const body = await res.json().catch(() => null);
  if (!res.ok) {
    const err = new Error(body?.error ?? `Upload failed (${res.status})`) as ApiError;
    err.status = res.status;
    err.code = body?.code;
    throw err;
  }
  return body as T;
}

export const api = {
  get: <T>(path: string) => request<T>(path),
  post: <T>(path: string, data?: unknown) =>
    request<T>(path, { method: 'POST', body: data === undefined ? undefined : JSON.stringify(data) }),
  put: <T>(path: string, data?: unknown) =>
    request<T>(path, { method: 'PUT', body: data === undefined ? undefined : JSON.stringify(data) }),
  patch: <T>(path: string, data?: unknown) =>
    request<T>(path, { method: 'PATCH', body: data === undefined ? undefined : JSON.stringify(data) }),
  del: <T>(path: string) => request<T>(path, { method: 'DELETE' }),
  upload,
};

export interface User {
  id: string;
  name: string;
  email: string;
  phone: string | null;
  role: 'CUSTOMER' | 'STAFF' | 'OWNER';
  emailVerified: boolean;
  createdAt: string;
}

export interface Address {
  id: string;
  label: string;
  fullName: string;
  phone: string;
  line1: string;
  line2: string | null;
  city: string;
  state: string;
  pincode: string;
  country: string;
  isDefault: boolean;
}

// ---- Admin types ----
export interface Category {
  id: string; name: string; slug: string; description: string | null;
  imageUrl: string | null; parentId: string | null; sortOrder: number;
  isActive: boolean; createdAt: string;
  parent?: { id: string; name: string } | null;
  children?: { id: string; name: string }[];
  _count?: { products: number; children: number };
}

export interface Colour {
  id: string; name: string; hexCode: string | null; isActive: boolean;
  _count?: { variants: number };
}

export interface ProductImage {
  id: string; url: string; altText: string | null; sortOrder: number;
}

export interface ProductVariant {
  id: string; productId: string; colorId: string | null; colorName: string | null;
  sku: string; price: string; regularPrice: string | null; offerPrice: string | null;
  stock: string; isActive: boolean;
  color?: { id: string; name: string; hexCode: string | null } | null;
}

export interface Product {
  id: string; name: string; slug: string; description: string | null;
  material: string | null; fabricWidth: string | null; gsm: number | null;
  washCare: string | null; sellingUnit: 'METRE' | 'PIECE';
  minQty: string; qtyIncrement: string; sku: string;
  regularPrice: string; offerPrice: string | null; stock: string;
  isActive: boolean; featured: boolean; createdAt: string;
  categoryId: string;
  category?: { id: string; name: string; slug: string };
  images?: ProductImage[];
  variants?: ProductVariant[];
  _count?: { variants: number; orderItems: number; cartItems: number; wishlist: number };
}

export interface Pagination {
  page: number; pageSize: number; total: number; pages: number;
}

export interface InventoryMovement {
  id: string; variantId: string | null; productId: string;
  delta: string; stockBefore: string; stockAfter: string;
  reason: string; note: string | null; actorEmail: string | null; createdAt: string;
  variant?: { id: string; sku: string; colorName: string | null } | null;
  product?: { id: string; name: string; sku: string } | null;
}

// ---- Public storefront types ----
export interface PublicCategory {
  id: string; name: string; slug: string; description: string | null;
  imageUrl: string | null; parentId: string | null; sortOrder: number; isActive: boolean;
  children?: PublicCategory[];
  _count?: { products: number };
  parent?: { id: string; name: string; slug: string } | null;
}

export interface PublicVariant {
  id: string; sku: string; colorId: string | null; colorName: string | null;
  price: string; regularPrice: string | null; offerPrice: string | null;
  stock: string;
  color?: { id: string; name: string; hexCode: string | null } | null;
}

export interface StoreProduct {
  id: string; name: string; slug: string; description: string | null;
  material: string | null; fabricWidth: string | null; gsm: number | null;
  washCare: string | null; sellingUnit: 'METRE' | 'PIECE';
  minQty: string; qtyIncrement: string; sku: string;
  regularPrice: string; offerPrice: string | null; stock: string;
  isActive: boolean; featured: boolean; createdAt: string;
  price: number; // computed effective price
  category?: { id: string; name: string; slug: string; parentId?: string | null; description?: string | null };
  images?: ProductImage[];
  variants?: PublicVariant[];
}

export interface ShopSettings {
  settings: Record<string, string>;
}
