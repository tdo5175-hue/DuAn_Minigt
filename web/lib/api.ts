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

apiClient.interceptors.response.use(
  (res) => res,
  (err) => {
    if (typeof window !== 'undefined' && axios.isAxiosError(err) && err.response?.status === 401) {
      const url = String(err.config?.url || '');
      const isAuthAction = /\/auth\/(login|register)/.test(url);
      if (!isAuthAction && window.localStorage.getItem(CUSTOMER_TOKEN_KEY)) {
        window.localStorage.removeItem(CUSTOMER_TOKEN_KEY);
        window.localStorage.removeItem(CUSTOMER_USER_KEY);
        window.dispatchEvent(new Event('minigt:customer-expired'));
      }
    }
    return Promise.reject(err);
  }
);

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

adminApiClient.interceptors.response.use(
  (res) => res,
  (err) => {
    if (typeof window !== 'undefined' && axios.isAxiosError(err) && err.response?.status === 401) {
      const url = String(err.config?.url || '');
      const isAuthAction = /\/auth\/login|\/admin\/verify-pin/.test(url);
      if (!isAuthAction && window.localStorage.getItem(ADMIN_TOKEN_KEY)) {
        window.localStorage.removeItem(ADMIN_TOKEN_KEY);
        window.localStorage.removeItem(ADMIN_USER_KEY);
        window.dispatchEvent(new Event('minigt:admin-expired'));
      }
    }
    return Promise.reject(err);
  }
);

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
  async addReview(productId: number, rating: number, comment: string) {
    const { data } = await apiClient.post(`/api/products/${productId}/reviews`, { rating, comment });
    return data;
  },
};

export const adsApi = {
  async listActive() {
    const { data } = await apiClient.get('/api/ads/active');
    return (data?.data ?? []) as Array<{
      id?: number;
      adId?: number;
      title?: string;
      subtitle?: string;
      imageUrl?: string;
      image_url?: string;
      linkUrl?: string;
      link_url?: string;
      ctaText?: string;
      cta_text?: string;
    }>;
  },
};

export const notificationsApi = {
  async listCustomer(limit = 20) {
    const { data } = await apiClient.get('/api/notifications/customer', { params: { limit } });
    const payload = data?.data ?? data ?? {};
    const list = Array.isArray(payload?.notifications)
      ? payload.notifications
      : Array.isArray(payload?.items)
      ? payload.items
      : [];
    return {
      items: list as Array<{ id: number; title: string; message: string; is_read?: boolean; isRead?: boolean; created_at?: string }>,
      unreadCount: Number(payload?.unreadCount ?? 0),
    };
  },
  async markCustomerAllRead() {
    const { data } = await apiClient.post('/api/notifications/customer/read', { all: true });
    return data?.data ?? data;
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
    const payload = (data?.data ?? data ?? {}) as Record<string, unknown>;
    return {
      ...payload,
      valid: Boolean(payload.valid ?? true),
      code: String(payload.code || code).toUpperCase(),
      discountAmount: Number(payload.discountAmount ?? payload.discount ?? 0),
    } as CouponValidation;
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
  async getUnreadCount(sessionId: string) {
    const { data } = await apiClient.get('/api/chat/unread-count', { params: { sessionId } });
    return (data?.data ?? data ?? { unreadCount: 0, latestPreview: '' }) as {
      unreadCount: number;
      latestPreview?: string;
    };
  },
  async getMessages(sessionId: string, sinceId = 0, guestSessionId?: string) {
    const { data } = await apiClient.get('/api/chat/messages', {
      params: {
        sessionId,
        sinceId: sinceId > 0 ? sinceId : undefined,
        guestSessionId: guestSessionId || undefined,
      },
    });
    return (data?.data ?? data) as {
      unchanged?: boolean;
      incremental?: boolean;
      messages?: ChatMessage[];
      resolvedIds?: number[];
      catalogSig?: string;
      status?: string;
      pendingGuestMerge?: { guestSessionId: string; messageCount: number; preview?: string } | null;
      clearGuestSession?: boolean;
    };
  },
  async sendMessage(payload: {
    sessionId: string;
    guestSessionId?: string;
    message: string;
    customerName?: string;
    cartItems?: Array<{ productId: number; sku: string; name: string; packType: string; quantity: number; price: number }>;
  }) {
    const { data } = await apiClient.post('/api/chat/message', payload, { timeout: 35000 });
    return data?.data ?? data;
  },
  async mergeGuest(guestSessionId: string, action: 'merge' | 'discard') {
    const { data } = await apiClient.post('/api/chat/merge-guest', { guestSessionId, action });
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
  async getProducts(params?: { search?: string; page?: number; limit?: number; showHidden?: number }) {
    const { data } = await adminApiClient.get('/api/admin/products', { params });
    return {
      items: (data?.data ?? []) as Product[],
      summary: data?.summary || null,
    };
  },
  async getCategories() {
    const { data } = await adminApiClient.get('/api/admin/categories');
    return (data?.data ?? []) as Category[];
  },
  async createProduct(payload: Record<string, unknown>) {
    const { data } = await adminApiClient.post('/api/admin/products', payload);
    return (data?.data ?? data) as Product;
  },
  async updateProduct(productId: number, payload: Record<string, unknown>) {
    const { data } = await adminApiClient.put(`/api/admin/products/${productId}`, payload);
    return (data?.data ?? data) as Product;
  },
  async deleteProduct(productId: number) {
    const { data } = await adminApiClient.delete(`/api/admin/products/${productId}`);
    return data?.data ?? data;
  },
  async uploadProductImage(filename: string, dataUrl: string) {
    const { data } = await adminApiClient.post('/api/admin/upload-product-image', {
      filename,
      data: dataUrl,
    });
    return (data?.data ?? data) as { url: string; imageId: number };
  },
  async quickStock(productId: number, patch: { deltaBox?: number; deltaCard?: number; isActive?: boolean }) {
    const { data } = await adminApiClient.patch(`/api/admin/products/${productId}/quick-stock`, patch);
    return data?.data ?? data;
  },
  async updateUserRole(userId: number, role: 'admin' | 'customer', pin?: string) {
    const { data } = await adminApiClient.put(`/api/admin/users/${userId}/role`, {
      role,
      ...(pin ? { pin } : {}),
    });
    return data?.data ?? data;
  },
  async updateUserStatus(userId: number, isActive: boolean) {
    const { data } = await adminApiClient.put(`/api/admin/users/${userId}/status`, { isActive });
    return data?.data ?? data;
  },
  async exportAnalyticsCsv(range = '30d') {
    const res = await adminApiClient.get('/api/admin/analytics/export', {
      params: { range },
      responseType: 'blob',
    });
    const cd = String(res.headers['content-disposition'] || '');
    const m = cd.match(/filename="?([^"]+)"?/i);
    return {
      blob: res.data as Blob,
      filename: m?.[1] || `minigt-analytics-${range}.csv`,
    };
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
  async getUsers(params?: { search?: string; role?: string }) {
    const { data } = await adminApiClient.get('/api/admin/users', { params });
    return (data?.data ?? []) as Array<{
      userId: number;
      fullName: string;
      email: string;
      phone?: string;
      role: string;
      isSuperAdmin?: boolean;
      isActive?: boolean;
      totalOrders?: number;
      totalSpent?: number;
      loyaltyPoints?: number;
    }>;
  },
  async getUserOrders(userId: number) {
    const { data } = await adminApiClient.get(`/api/admin/users/${userId}/orders`);
    const payload = data?.data ?? data;
    if (Array.isArray(payload)) return payload as Order[];
    if (Array.isArray(payload?.orders)) return payload.orders as Order[];
    return [] as Order[];
  },
  async getAuditLogs(params?: { limit?: number; search?: string }) {
    const { data } = await adminApiClient.get('/api/admin/audit-logs', {
      params: { limit: 30, ...params },
    });
    return (data?.data ?? data?.logs ?? []) as Array<{
      id: number;
      admin_email?: string;
      admin_name?: string;
      action: string;
      target_type?: string;
      target_id?: string;
      summary: string;
      created_at?: string;
    }>;
  },
  async getCoupons() {
    const { data } = await adminApiClient.get('/api/admin/coupons');
    return {
      items: (data?.data ?? []) as Array<{
        couponId?: number;
        id?: number;
        code: string;
        description?: string;
        discountType: string;
        discountValue: number;
        minOrderValue?: number;
        usedCount?: number;
        usageLimit?: number;
        isActive: boolean;
      }>,
      vipTierCounts: (data?.vipTierCounts || {}) as Record<string, number>,
    };
  },
  async updateCouponActive(couponId: number, payload: Record<string, unknown>) {
    const { data } = await adminApiClient.put(`/api/admin/coupons/${couponId}`, payload);
    return data?.data ?? data;
  },
  async createCoupon(payload: {
    code: string;
    description?: string;
    discountType: 'fixed' | 'percent';
    discountValue: number;
    minOrderValue?: number;
    usageLimit?: number;
    isActive?: boolean;
  }) {
    const { data } = await adminApiClient.post('/api/admin/coupons', {
      ...payload,
      minOrderAmount: payload.minOrderValue ?? 0,
    });
    return data?.data ?? data;
  },
  async getNotifications(limit = 30) {
    const { data } = await adminApiClient.get('/api/admin/notifications', { params: { limit } });
    const payload = data?.data ?? data ?? {};
    const list = Array.isArray(payload?.notifications)
      ? payload.notifications
      : Array.isArray(payload?.items)
      ? payload.items
      : [];
    return {
      unreadCount: Number(payload?.unreadCount ?? 0),
      items: list as Array<{ id: number; title: string; message: string; isRead?: boolean; is_read?: boolean; createdAt?: string; created_at?: string }>,
    };
  },
  async markAllNotificationsRead() {
    const { data } = await adminApiClient.post('/api/admin/notifications/read', { all: true });
    return data?.data ?? data;
  },
  async getAiUsage() {
    const { data } = await adminApiClient.get('/api/admin/ai-usage');
    return data?.data ?? data;
  },
  async getChatConversations(params?: { status?: string; search?: string }) {
    const { data } = await adminApiClient.get('/api/chat/admin/conversations', { params });
    return {
      items: (Array.isArray(data?.data) ? data.data : []) as Array<{
        id: number;
        user_id?: number | null;
        customer_name?: string;
        customer_email?: string;
        customer_phone?: string;
        status: string;
        unread_admin?: number;
        pending_count?: number;
        total_messages?: number;
        is_pinned?: boolean;
        last_message?: string;
        last_sender_type?: string;
        last_message_time?: string;
        updated_at?: string;
      }>,
      summary: (data?.summary || {}) as Record<string, number>,
    };
  },
  async getChatMessages(conversationId: number) {
    const { data } = await adminApiClient.get(`/api/chat/admin/conversations/${conversationId}/messages`);
    const payload = data?.data ?? data ?? {};
    return {
      conversation: payload?.conversation || null,
      messages: (Array.isArray(payload?.messages) ? payload.messages : Array.isArray(payload) ? payload : []) as Array<{
        id: number;
        sender_type: string;
        sender_name?: string;
        message: string;
        needs_admin_reply?: boolean;
        escalation_resolved?: boolean;
        reply_to_preview?: string | null;
        created_at?: string;
      }>,
    };
  },
  async replyChat(conversationId: number, message: string, replyToMessageId?: number | null) {
    const { data } = await adminApiClient.post(`/api/chat/admin/conversations/${conversationId}/reply`, {
      message,
      ...(replyToMessageId ? { replyToMessageId } : {}),
    });
    return data?.data ?? data;
  },
  async updateChatStatus(conversationId: number, status: 'bot_active' | 'resolved' | 'admin_joined') {
    const { data } = await adminApiClient.put(`/api/chat/admin/conversations/${conversationId}/status`, { status });
    return data?.data ?? data;
  },
  async togglePinChat(conversationId: number) {
    const { data } = await adminApiClient.patch(`/api/chat/admin/conversations/${conversationId}/pin`, {});
    return data?.data ?? data;
  },
  async deleteChat(conversationId: number) {
    const { data } = await adminApiClient.delete(`/api/chat/admin/conversations/${conversationId}`);
    return data?.data ?? data;
  },
  async getSubscribers(params?: { search?: string; topic?: string }) {
    const { data } = await adminApiClient.get('/api/admin/subscribers', { params });
    return {
      items: (Array.isArray(data?.data) ? data.data : []) as Array<{
        SubscriberId?: number;
        Email: string;
        Topics?: string[];
        LastWave?: string;
        MailStatus?: string;
        CreatedAt?: string;
      }>,
      topicCounts: (data?.topicCounts || {}) as Record<string, number>,
    };
  },
  async getAds() {
    const { data } = await adminApiClient.get('/api/admin/ads');
    return (Array.isArray(data?.data) ? data.data : []) as Array<{
      id?: number;
      adId?: number;
      title?: string;
      subtitle?: string;
      imageUrl?: string;
      image_url?: string;
      linkUrl?: string;
      link_url?: string;
      isActive?: boolean;
      is_active?: boolean;
    }>;
  },
  async updateAd(adId: number, payload: Record<string, unknown>) {
    const { data } = await adminApiClient.put(`/api/admin/ads/${adId}`, payload);
    return data?.data ?? data;
  },
  async getSettings() {
    const { data } = await adminApiClient.get('/api/admin/settings');
    return (data?.data ?? data ?? {}) as StoreSettings;
  },
  async updateSettings(payload: Record<string, unknown>) {
    const { data } = await adminApiClient.put('/api/admin/settings', payload);
    return (data?.data ?? data ?? {}) as StoreSettings;
  },
  async getAppearance() {
    const { data } = await adminApiClient.get('/api/admin/settings/appearance');
    return (data?.data ?? data ?? {}) as { hero_banners_config?: StoreSettings['hero_banners_config'] };
  },
  async updateAppearance(payload: Record<string, unknown>) {
    const { data } = await adminApiClient.put('/api/admin/settings/appearance', payload);
    return data?.data ?? data;
  },
};
