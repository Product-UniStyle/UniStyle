import { safeLocalStorage } from '@/lib/safeStorage';

const BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:4000/api';
const TOKEN_KEY = 'unistyle-token';
const ADMIN_TOKEN_KEY = 'unistyle-admin-token';

export function getToken(): string | null {
  return safeLocalStorage.getItem(TOKEN_KEY);
}

export function setToken(token: string | null) {
  if (token) safeLocalStorage.setItem(TOKEN_KEY, token);
  else safeLocalStorage.removeItem(TOKEN_KEY);
}

export function getAdminToken(): string | null {
  return safeLocalStorage.getItem(ADMIN_TOKEN_KEY);
}

export function setAdminToken(token: string | null) {
  if (token) safeLocalStorage.setItem(ADMIN_TOKEN_KEY, token);
  else safeLocalStorage.removeItem(ADMIN_TOKEN_KEY);
}

export function getAdminRole(): 'admin' | 'editor' | null {
  const token = getAdminToken();
  if (!token) return null;
  try {
    const payload = JSON.parse(atob(token.split('.')[1]));
    return payload.role === 'admin' || payload.role === 'editor' ? payload.role : null;
  } catch {
    return null;
  }
}

export class ApiError extends Error {
  status: number;
  details?: unknown;
  constructor(message: string, status: number, details?: unknown) {
    super(message);
    this.status = status;
    this.details = details;
  }
}

async function request<T>(path: string, options: RequestInit = {}): Promise<T> {
  const token = getToken();
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(options.headers as Record<string, string> | undefined),
  };
  if (token) headers.Authorization = `Bearer ${token}`;

  const res = await fetch(`${BASE_URL}${path}`, { ...options, headers });

  if (res.status === 204) return undefined as T;

  const data = await res.json().catch(() => ({}));

  if (!res.ok) {
    throw new ApiError(data.error || 'Request failed', res.status, data.details);
  }

  return data as T;
}

// Separate from `request`: admin sessions use their own token (not the
// customer auth token), and CSV upload needs to send FormData instead of JSON.
async function adminRequest<T>(path: string, options: RequestInit = {}): Promise<T> {
  const token = getAdminToken();
  const isFormData = options.body instanceof FormData;
  const headers: Record<string, string> = {
    ...(isFormData ? {} : { 'Content-Type': 'application/json' }),
    ...(options.headers as Record<string, string> | undefined),
  };
  if (token) headers.Authorization = `Bearer ${token}`;

  const res = await fetch(`${BASE_URL}${path}`, { ...options, headers });

  if (res.status === 204) return undefined as T;

  const data = await res.json().catch(() => ({}));

  if (!res.ok) {
    // Session expired/invalid: drop the stale token and bounce to admin login
    // instead of surfacing a raw "Invalid or expired token" error in-place.
    if (res.status === 401 && path !== '/admin/login' && window.location.pathname !== '/admin/login') {
      setAdminToken(null);
      window.location.href = '/admin/login';
    }
    throw new ApiError(data.error || 'Request failed', res.status, data.details);
  }

  return data as T;
}

// ---- Auth ----
export const api = {
  signup: (data: { email: string; password: string; firstName?: string; lastName?: string }) =>
    request<{ token: string; user: BackendUser }>('/auth/signup', { method: 'POST', body: JSON.stringify(data) }),

  login: (data: { email: string; password: string }) =>
    request<{ token: string; user: BackendUser }>('/auth/login', { method: 'POST', body: JSON.stringify(data) }),

  getMe: () => request<{ user: BackendUser }>('/auth/me'),

  patchMe: (data: {
    firstName?: string; lastName?: string; email?: string; phone?: string;
    dateOfBirth?: string; gender?: string; nationality?: string;
    preferences?: Partial<BackendUserPreferences>;
  }) =>
    request<{ user: BackendUser }>('/auth/me', { method: 'PATCH', body: JSON.stringify(data) }),

  addAddress: (data: BackendAddressInput) =>
    request<{ user: BackendUser }>('/auth/me/addresses', { method: 'POST', body: JSON.stringify(data) }),

  updateAddress: (addressId: string, data: Partial<BackendAddressInput>) =>
    request<{ user: BackendUser }>(`/auth/me/addresses/${addressId}`, { method: 'PATCH', body: JSON.stringify(data) }),

  removeAddress: (addressId: string) =>
    request<{ user: BackendUser }>(`/auth/me/addresses/${addressId}`, { method: 'DELETE' }),

  changePassword: (data: { currentPassword: string; newPassword: string }) =>
    request<void>('/auth/me/change-password', { method: 'POST', body: JSON.stringify(data) }),

  deleteAccount: () => request<void>('/auth/me', { method: 'DELETE' }),

  // ---- Products ----
  getProducts: (params: { category?: string; institution?: string; notInstitution?: string; gender?: string; search?: string; featured?: boolean; page?: number; limit?: number } = {}) => {
    const qs = new URLSearchParams();
    Object.entries(params).forEach(([k, v]) => { if (v !== undefined) qs.set(k, String(v)); });
    return request<{ products: BackendProduct[]; total: number; page: number; limit: number }>(`/products?${qs}`);
  },

  // One page of shop tiles plus the sidebar counts; `query` is built by useShop.
  getShop: (query: string) => request<ShopResponse>(`/products/shop?${query}`),

  getProductBySlug: (slug: string) => request<{ product: BackendProduct }>(`/products/${slug}`),

  getCategories: () => request<{ categories: string[]; accessoryCategories: string[]; universities: string[]; schools: string[] }>('/products/categories'),

  // ---- Cart ----
  getCart: () => request<{ items: BackendCartItem[] }>('/cart'),

  addToCart: (data: { productId: string; quantity?: number; size?: string; color?: string }) =>
    request<{ item: BackendCartItem }>('/cart', { method: 'POST', body: JSON.stringify(data) }),

  updateCartItem: (itemId: string, data: { quantity?: number; size?: string }) =>
    request<{ item: BackendCartItem }>(`/cart/${itemId}`, { method: 'PATCH', body: JSON.stringify(data) }),

  removeCartItem: (itemId: string) => request<void>(`/cart/${itemId}`, { method: 'DELETE' }),

  clearCart: () => request<void>('/cart', { method: 'DELETE' }),

  // ---- Wishlist ----
  getWishlist: () => request<{ items: BackendWishlistItem[] }>('/wishlist'),

  addToWishlist: (productId: string, color?: string) =>
    request<{ item: BackendWishlistItem }>('/wishlist', { method: 'POST', body: JSON.stringify({ productId, color }) }),

  // Omitting color removes every color variant of the product (e.g. Clear Wishlist).
  removeFromWishlist: (productId: string, color?: string) =>
    request<void>(`/wishlist/${productId}${color !== undefined ? `?color=${encodeURIComponent(color)}` : ''}`, { method: 'DELETE' }),

  // ---- Checkout / Orders ----
  createCheckoutSession: (data: {
    shippingAddress: BackendAddressInput;
    itemIds?: string[];
    shippingMethod: 'standard' | 'express';
    promoCode?: string;
    expectedTotal: number;
  }) =>
    request<{ orderId: string; redirectUrl?: string; url?: string }>('/checkout/create-session', {
      method: 'POST',
      body: JSON.stringify(data),
    }),

  getOrders: () => request<{ orders: BackendOrder[] }>('/orders'),

  // ---- Reviews ----
  getProductReviews: (productId: string) =>
    request<{ reviews: BackendReview[] }>(`/reviews/product/${productId}`),

  getMyReviews: () => request<{ reviews: BackendReview[]; awaiting: BackendAwaitingReview[] }>('/reviews/me'),

  createReview: (data: { productId: string; orderId: string; rating: number; comment: string }) =>
    request<{ review: BackendReview }>('/reviews', { method: 'POST', body: JSON.stringify(data) }),

  updateReview: (id: string, data: { rating?: number; comment?: string }) =>
    request<{ review: BackendReview }>(`/reviews/${id}`, { method: 'PATCH', body: JSON.stringify(data) }),

  // ---- Admin ----
  adminLogin: (data: { email: string; password: string }) =>
    adminRequest<{ token: string; role: 'admin' | 'editor' }>('/admin/login', { method: 'POST', body: JSON.stringify(data) }),

  getUploadUrl: (contentType: string, size: number) =>
    adminRequest<{ uploadUrl: string; publicUrl: string }>('/admin/upload-url', {
      method: 'POST',
      body: JSON.stringify({ contentType, size }),
    }),

  // Makes the WebP copy of an uploaded photo (the original is kept) and returns the link to save.
  getWebpUrl: (url: string) =>
    adminRequest<{ url: string; webp: boolean }>('/admin/upload-webp', {
      method: 'POST',
      body: JSON.stringify({ url }),
    }),

  getAdminUsers: () =>
    adminRequest<{ users: BackendStaffUser[] }>('/admin/users'),

  createAdminUser: (data: { email: string; password: string; role: 'admin' | 'editor'; firstName?: string; lastName?: string }) =>
    adminRequest<{ user: BackendStaffUser }>('/admin/users', { method: 'POST', body: JSON.stringify(data) }),

  updateUserRole: (id: string, role: 'admin' | 'editor' | 'customer') =>
    adminRequest<{ user: BackendStaffUser }>(`/admin/users/${id}/role`, { method: 'PATCH', body: JSON.stringify({ role }) }),

  deleteAdminUser: (id: string) =>
    adminRequest<void>(`/admin/users/${id}`, { method: 'DELETE' }),

  createProduct: (data: AdminProductInput) =>
    adminRequest<{ product: BackendProduct }>('/products', { method: 'POST', body: JSON.stringify(data) }),

  updateProduct: (id: string, data: Partial<AdminProductInput>) =>
    adminRequest<{ product: BackendProduct }>(`/products/${id}`, { method: 'PATCH', body: JSON.stringify(data) }),

  deleteProduct: (id: string) => adminRequest<void>(`/products/${id}`, { method: 'DELETE' }),

  importProductsCsv: (file: File, write: boolean) => {
    const form = new FormData();
    form.append('file', file);
    return adminRequest<ImportSheetResult>(`/products/import-sheet${write ? '?write=true' : ''}`, {
      method: 'POST',
      body: form,
    });
  },

  adjustStock: (data: { productId: string; change: number; reason?: string }) =>
    adminRequest<{ product: BackendProduct; log: BackendStockLog }>('/admin/inventory/adjust', {
      method: 'POST',
      body: JSON.stringify(data),
    }),

  getStockLogs: (params: { page?: number; limit?: number; productId?: string } = {}) => {
    const query = new URLSearchParams();
    if (params.page) query.set('page', String(params.page));
    if (params.limit) query.set('limit', String(params.limit));
    if (params.productId) query.set('productId', params.productId);
    const qs = query.toString();
    return adminRequest<{ logs: BackendStockLog[]; total: number; page: number; limit: number }>(
      `/admin/inventory/logs${qs ? `?${qs}` : ''}`
    );
  },

  getAdminOrders: (status?: string) =>
    adminRequest<{ orders: BackendAdminOrder[] }>(`/admin/orders${status ? `?status=${status}` : ''}`),

  updateOrderDeliveryStatus: (id: string, status: BackendOrder['status']) =>
    adminRequest<{ order: BackendAdminOrder }>(`/admin/orders/${id}/delivery-status`, {
      method: 'PATCH',
      body: JSON.stringify({ status }),
    }),

  sendDeliveryOtp: (id: string) =>
    adminRequest<{ sent: boolean }>(`/admin/orders/${id}/send-delivery-otp`, { method: 'POST' }),

  verifyDeliveryOtp: (id: string, otp: string) =>
    adminRequest<{ order: BackendAdminOrder }>(`/admin/orders/${id}/verify-delivery-otp`, {
      method: 'POST',
      body: JSON.stringify({ otp }),
    }),
};

// ---- Backend response shapes ----
export interface BackendAddressInput {
  label?: string;
  fullName: string;
  line1: string;
  line2?: string;
  city: string;
  state?: string;
  postalCode: string;
  country: string;
  phone?: string;
  isDefault?: boolean;
}

export interface BackendAddress extends BackendAddressInput {
  _id: string;
}

export interface BackendUserPreferences {
  emailNotifications: boolean;
  smsNotifications: boolean;
  language: string;
  currency: string;
}

export interface BackendUser {
  _id: string;
  email: string;
  role?: 'customer' | 'editor' | 'admin';
  firstName?: string;
  lastName?: string;
  phone?: string;
  dateOfBirth?: string;
  gender?: string;
  nationality?: string;
  preferences?: BackendUserPreferences;
  addresses: BackendAddress[];
  createdAt?: string;
}

export interface BackendStaffUser {
  _id: string;
  email: string;
  role: 'admin' | 'editor';
  firstName?: string;
  lastName?: string;
  createdAt?: string;
}

export interface BackendProduct {
  _id: string;
  slug: string;
  name: string;
  description: string;
  price: number; // cents
  compareAt?: number; // cents
  category: string;
  institution?: string;
  institutionType?: 'university' | 'school';
  gender?: ('men' | 'women')[];
  images: string[];
  sizes: string[];
  colors: { name: string; hex: string; images?: string[] }[];
  stock: number;
  featured: boolean;
  isAccessory: boolean;
  rating?: number;
  reviewCount?: number;
  badge?: string;
  countdownEnd?: string;
}

export interface ShopResponse {
  entries: { productId: string; color: string | null }[];
  products: BackendProduct[];
  total: number;
  page: number;
  pages: number;
  limit: number;
  facets: {
    gender: Record<string, number>;
    institution: Record<string, number>;
    category: Record<string, number>;
    accessories: number;
    size: Record<string, number>;
    color: Record<string, number>;
    discount: Record<string, number>;
    availability: { in: number; out: number };
  };
  options: {
    categories: string[];
    accessoryCategories: string[];
    universities: string[];
    schools: string[];
    sizes: string[];
    colors: { name: string; hex: string }[];
    minPrice: number;
    maxPrice: number;
  };
}

export interface BackendCartItem {
  _id: string;
  productId: BackendProduct;
  quantity: number;
  size?: string;
  color?: string;
}

export interface BackendWishlistItem {
  _id: string;
  productId: BackendProduct;
  color?: string | null;
}

export interface BackendOrderItem {
  // null when the product this order line referenced was later deleted.
  productId: BackendProduct | null;
  quantity: number;
  size?: string;
  color?: string;
  price: number;
}

export interface BackendOrder {
  _id: string;
  status: 'PENDING' | 'PAID' | 'SHIPPED' | 'DELIVERED' | 'CANCELLED' | 'REFUNDED';
  total: number;
  shippingAddress: BackendAddressInput;
  items: BackendOrderItem[];
  createdAt: string;
  updatedAt: string;
}

export interface BackendAdminOrder extends Omit<BackendOrder, 'status'> {
  status: 'PENDING' | 'PAID' | 'SHIPPED' | 'DELIVERED' | 'CANCELLED';
  // Populated from Order.userId — null when that user account was deleted after the order was placed.
  userId: { _id: string; firstName?: string; lastName?: string; email: string; phone?: string } | null;
  deliveryVerifiedAt?: string;
}

export interface BackendStockLog {
  _id: string;
  productId: string;
  productName: string;
  change: number;
  previousStock: number;
  newStock: number;
  reason: string;
  updatedBy: string;
  createdAt: string;
}

export interface BackendReview {
  _id: string;
  userId: string;
  // null when the reviewed product was later deleted.
  productId: BackendProduct | null;
  orderId: string;
  rating: number;
  comment: string;
  createdAt: string;
}

export interface BackendAwaitingReview {
  orderId: string;
  deliveredAt: string;
  product: BackendProduct;
}

export interface AdminProductInput {
  name: string;
  description: string;
  price: number; // cents
  compareAt?: number; // cents
  category: string;
  institution?: string;
  institutionType?: 'university' | 'school';
  gender?: ('men' | 'women')[];
  images: string[];
  sizes: string[];
  colors: { name: string; hex: string; images: string[] }[];
  stock: number;
  featured: boolean;
  isAccessory: boolean;
  rating?: number;
  reviewCount?: number;
  badge?: string;
}

export interface ImportSheetResult {
  dryRun: boolean;
  totalRows: number;
  validProducts: number;
  skipped: number;
  imported?: number;
  warnings: string[];
  products?: AdminProductInput[];
}
