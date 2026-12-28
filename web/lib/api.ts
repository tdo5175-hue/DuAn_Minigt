import axios, { AxiosError } from 'axios';
import type {
  AuthUser,
  Category,
  ChatMessage,
  CouponValidation,
  Order,
  PayosLinkData,
  Product,
  StoreSettings,
} from './types';

export const CUSTOMER_TOKEN_KEY = 'minigt_next_token';
export const CUSTOMER_USER_KEY = 'minigt_next_user';
export const ADMIN_TOKEN_KEY = 'minigt_next_admin_token';
export const ADMIN_USER_KEY = 'minigt_next_admin_user';

const PUBLIC_API_BASE = process.env.NEXT_PUBLIC_API_URL?.replace(/\/+$/, '') || '';

export const apiClient = axios.create({
  baseURL: PUBLIC_API_BASE,
  timeout: 15000,
  headers: { 'Content-Type': 'application/json' },
});

apiClient.interceptors.request.use((config) => {
  if (typeof window !== 'undefined') {
    const token = window.localStorage.getItem(CUSTOMER_TOKEN_KEY);
    if (token && !config.headers.Authorization) {
      config.headers.Authorization = `Bearer ${token}`;
    }
  }
  return config;
});

export const adminApiClient = axios.create({
  baseURL: PUBLIC_API_BASE,
  timeout: 15000,
  headers: { 'Content-Type': 'application/json' },
});

adminApiClient.interceptors.request.use((config) => {
  if (typeof window !== 'undefined') {
    const token = window.localStorage.getItem(ADMIN_TOKEN_KEY);
    if (token && !config.headers.Authorization) {
      config.headers.Authorization = `Bearer ${token}`;
    }
  }
  return config;
});

export function extractErrorMessage(err: unknown, fallback = 'Có lỗi xảy ra, vui lòng thử lại'): string {
  if (axios.isAxiosError(err)) {
    const axErr = err as AxiosError<{ message?: string; error?: string }>;
    return axErr.response?.data?.message || axErr.response?.data?.error || axErr.message || fallback;
  }
  if (err instanceof Error) return err.message || fallback;
  return fallback;
}

/**
 * Helper dùng riêng trong Next.js Server Components (SSR) gọi thẳng Express API.
 * Tự động fallback về null nếu backend chưa khởi động (ví dụ lúc chạy `next build`).
 */
export async function serverFetchJson<T>(path: string, timeoutMs = 3500): Promise<T | null> {
  const origin = (process.env.API_ORIGIN || 'http://127.0.0.1:5000').replace(/\/+$/, '');
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(`${origin}${path.startsWith('/') ? path : `/${path}`}`, {
      cache: 'no-store',
      signal: controller.signal,
    });
    if (!res.ok) return null;
    return (await res.json()) as T;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

export const settingsApi = {
  async getPublic() {
    const { data } = await apiClient.get('/api/settings');
    return (data?.data ?? data ?? {}) as StoreSettings;
  },
};

export const newsletterApi = {
  async subscribe(email: string, topics: string[]) {
    const { data } = await apiClient.post('/api/newsletter', { email, topics });
    return {
      message: String(data?.message || 'Đăng ký nhận bản tin mở cọc thành công!'),
      data: data?.data ?? null,
    };
  },
};

export const productsApi = {
  async list(params?: Record<string, string | number | undefined>) {
    const { data } = await apiClient.get('/api/products', { params });
    return {
      items: (data?.data ?? data?.items ?? []) as Product[],
      meta: data?.meta || data?.pagination || null,
    };
  },
  async getOne(idOrSlug: string | number) {
    const { data } = await apiClient.get(`/api/products/${encodeURIComponent(String(idOrSlug))}`);
    return (data?.data ?? data) as Product;
  },
  async categories() {
    const { data } = await apiClient.get('/api/categories');
    return (data?.data ?? []) as Category[];
  },
};

export const authApi = {
  async login(email: string, password: string) {
    const { data } = await apiClient.post('/api/auth/login', { email, password });
    return {
      token: String(data?.token ?? data?.data?.token ?? ''),
      user: (data?.user ?? data?.data?.user) as AuthUser,
      message: String(data?.message || 'Đăng nhập thành công'),
    };
  },
  async register(payload: { fullName: string; email: string; password: string; phone?: string; address?: string }) {
    const { data } = await apiClient.post('/api/auth/register', payload);
    return {
      token: String(data?.token ?? data?.data?.token ?? ''),
      user: (data?.user ?? data?.data?.user) as AuthUser,
      message: String(data?.message || 'Đăng ký thành công'),
    };
  },
  async me() {
    const { data } = await apiClient.get('/api/auth/me');
    return (data?.user ?? data?.data?.user ?? data?.data) as AuthUser;
  },
};

export const couponsApi = {
  async listPublic() {
    const { data } = await apiClient.get('/api/coupons');
    return (data?.data ?? []) as Array<{
      code: string;
      description?: string;
      discountType: string;
      discountValue: number;
      minOrderValue?: number;
    }>;
  },
  async validate(code: string, subtotal: number, phone?: string, email?: string) {
    const { data } = await apiClient.post('/api/coupons/validate', {
      code,
      subtotal,
      phone,
      email,
    });
    return (data?.data ?? data) as CouponValidation;
  },
};

export const ordersApi = {
  async create(payload: Record<string, unknown>, idempotencyKey: string) {
    const { data } = await apiClient.post('/api/orders', payload, {
      headers: { 'Idempotency-Key': idempotencyKey },
    });
    return (data?.order ?? data?.data) as Order;
  },
  async createPayosLink(orderCode: string) {
    const { data } = await apiClient.post(`/api/orders/${encodeURIComponent(orderCode)}/payos-link`, {});
    return (data?.data ?? data) as PayosLinkData;
  },
  async checkStatus(orderCode: string) {
    const { data } = await apiClient.get(`/api/orders/check-status/${encodeURIComponent(orderCode)}`);
    return data?.data ?? data;
  },
  async lookup(params: { code?: string; phone?: string }) {
    const { data } = await apiClient.get('/api/orders', { params });
    return (data?.data ?? []) as Order[];
  },
  async myOrders() {
    const { data } = await apiClient.get('/api/orders/my-orders');
    return (data?.data ?? data?.orders ?? []) as Order[];
  },
};

export const chatApi = {
  async getMessages(sessionId: string, sinceId = 0) {
    const { data } = await apiClient.get('/api/chat/messages', {
      params: { sessionId, sinceId: sinceId > 0 ? sinceId : undefined },
    });
    return (data?.data ?? data) as {
      unchanged?: boolean;
      incremental?: boolean;
      messages?: ChatMessage[];
      status?: string;
    };
  },
  async sendMessage(payload: {
    sessionId: string;
    message: string;
    customerName?: string;
    cartItems?: Array<{ productId: number; sku: string; name: string; packType: string; quantity: number; price: number }>;
  }) {
    const { data } = await apiClient.post('/api/chat/message', payload, { timeout: 35000 });
    return data?.data ?? data;
  },
};

export const analyticsApi = {
  trackClick(productId: number) {
    apiClient.post('/api/analytics/track-click', { product_id: productId }).catch(() => {});
  },
};

export const adminApi = {
  async login(email: string, password: string) {
    const { data } = await adminApiClient.post('/api/auth/login', { email, password });
    return {
      token: String(data?.token ?? data?.data?.token ?? ''),
      user: (data?.user ?? data?.data?.user) as AuthUser,
    };
  },
  async verifyPin(pin: string) {
    const { data } = await adminApiClient.post('/api/admin/verify-pin', { pin });
    return {
      token: String(data?.token ?? data?.data?.token ?? ''),
      user: (data?.user ?? data?.data?.user) as AuthUser,
    };
  },
  async getStats() {
    const { data } = await adminApiClient.get('/api/admin/stats');
    return data?.data ?? data;
  },
  async getProducts(params?: { search?: string; page?: number; limit?: number }) {
    const { data } = await adminApiClient.get('/api/admin/products', { params });
    return {
      items: (data?.data ?? []) as Product[],
      summary: data?.summary || null,
    };
  },
  async quickStock(productId: number, patch: { deltaBox?: number; deltaCard?: number; isActive?: boolean }) {
    const { data } = await adminApiClient.patch(`/api/admin/products/${productId}/quick-stock`, patch);
    return data?.data ?? data;
  },
  async getOrders(params?: { status?: string; search?: string; limit?: number }) {
    const { data } = await adminApiClient.get('/api/admin/orders', { params });
    return {
      items: (data?.data ?? []) as Order[],
      counts: data?.counts || null,
    };
  },
  async updateOrderStatus(orderId: number | string, status: string, trackingCode?: string) {
    const { data } = await adminApiClient.put(`/api/admin/orders/${orderId}/status`, {
      status,
      ...(trackingCode ? { trackingCode, carrier: 'SPX Express' } : {}),
    });
    return data?.data ?? data;
  },
  async getUserInsights() {
    const { data } = await adminApiClient.get('/api/admin/user-insights', {
      params: { limit: 20, topLimit: 10 },
    });
    return data?.data ?? data;
  },
};
