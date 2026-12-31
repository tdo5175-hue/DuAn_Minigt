export interface Category {
  id: number;
  categoryId?: number;
  name: string;
  slug: string;
  description?: string | null;
  productCount?: number;
}

export interface Product {
  id: number;
  productId?: number;
  sku: string;
  carNumber?: string | null;
  name: string;
  slug: string;
  categoryId?: number | null;
  categoryName?: string | null;
  categorySlug?: string | null;
  brand?: string | null;
  scale?: string | null;
  packagingType?: 'both' | 'box_only' | 'card_only' | string;
  price: number;
  oldPrice?: number | null;
  priceBox?: number | null;
  priceCard?: number | null;
  discountPercent?: number | null;
  depositAmount?: number | null;
  depositPercent?: number | null;
  editionNote?: string | null;
  expectedDelivery?: string | null;
  stockBox?: number;
  stockCard?: number;
  stock: number;
  imageUrl?: string | null;
  cardImageUrl?: string | null;
  images?: string[];
  description?: string | null;
  status: 'in_stock' | 'pre_order' | 'sold_out' | string;
  isFeatured?: boolean;
  isNew?: boolean;
  isActive?: boolean;
  ribbonLabel?: string | null;
  ribbonColor?: string | null;
}

export interface HeroHotspot {
  id: string;
  x: number;
  y: number;
  product_id?: number;
  sku?: string;
}

export interface HeroLogoItem {
  url: string;
  mode?: string;
  x?: number;
  y?: number;
  height?: number;
  rot?: number;
  effect?: string;
  style?: string;
}

export interface HeroSlide {
  id: string;
  name?: string;
  type: 'hotspot' | 'spotlight' | 'collection' | string;
  enabled?: boolean;
  image_url?: string;
  bg_image?: string;
  bg_fit?: string;
  bg_position?: string;
  overlay_opacity?: number;
  product_image?: string;
  poster_image?: string;
  art_image?: string;
  logos?: HeroLogoItem[];
  badge?: string;
  title?: string;
  desc?: string;
  product_id?: number;
  sku?: string;
  btn1_label?: string;
  btn1_action?: string;
  btn1_value?: string;
  btn2_label?: string;
  btn2_action?: string;
  btn2_value?: string;
  hotspots?: HeroHotspot[];
  accent_color?: string;
}

export interface HeroBannersConfig {
  autoplay_seconds?: number;
  slides?: HeroSlide[];
}

export interface StoreSettings {
  store_name?: string;
  store_hotline?: string;
  store_email?: string;
  store_address?: string;
  announcement?: string;
  shipping_fee?: number;
  free_shipping_threshold?: number;
  hero_banners_config?: HeroBannersConfig;
}

export interface CartItem {
  productId: number;
  sku: string;
  name: string;
  imageUrl: string;
  packType: 'box' | 'card';
  unitPrice: number;
  quantity: number;
  maxStock: number;
  isPreOrder: boolean;
  packagingType?: string;
  priceBox?: number;
  priceCard?: number;
  stockBox?: number;
  stockCard?: number;
}

export interface AuthUser {
  id?: number;
  userId?: number;
  fullName: string;
  email: string;
  phone?: string | null;
  address?: string | null;
  role: 'customer' | 'admin' | string;
  isSuperAdmin?: boolean;
  pinVerified?: boolean;
  loyaltyPoints?: number;
  vipTier?: string;
  totalSpent?: number;
  orderCount?: number;
}

export interface OrderItem {
  productId?: number;
  sku?: string;
  productName?: string;
  name?: string;
  packType?: string;
  packagingOption?: string;
  quantity: number;
  unitPrice?: number;
  price?: number;
  imageUrl?: string;
}

export interface Order {
  id?: number;
  orderId?: number;
  code?: string;
  orderCode?: string;
  fullName?: string;
  phone?: string;
  email?: string;
  address?: string;
  shippingMethod?: 'SPX' | 'PICKUP' | string;
  pickupDate?: string | null;
  paymentMethod?: string;
  paymentStatus?: string;
  status: string;
  subtotal?: number;
  discountAmount?: number;
  voucherCode?: string | null;
  shippingFee?: number;
  total: number;
  depositAmount?: number;
  trackingCode?: string | null;
  trackingCarrier?: string | null;
  hasPreOrder?: boolean;
  createdAt?: string;
  items?: OrderItem[];
  customer?: {
    fullName?: string;
    phone?: string;
    email?: string;
    address?: string;
  };
}

export interface CouponValidation {
  valid: boolean;
  code: string;
  discountAmount: number;
  discountType?: string;
  discountValue?: number;
  message?: string;
}

export interface PayosLinkData {
  checkoutUrl?: string | null;
  qrCode?: string | null;
  accountNumber?: string;
  accountName?: string;
  bin?: string;
  orderCode: string;
  amount: number;
  productPayable?: number;
  depositAmount?: number;
  remainingProductAmount?: number;
  shippingFee?: number;
  payableOnDelivery?: number;
  isPartialDeposit?: boolean;
  expiresAt?: number;
  isFallbackBankQr?: boolean;
}

export interface ChatProductCard {
  id?: number;
  productId?: number;
  sku: string;
  name: string;
  imageUrl?: string;
  priceBox?: number;
  priceCard?: number;
  price?: number;
  oldPrice?: number;
  discountPercent?: number;
  status?: string;
  stock?: number;
  stockBox?: number;
  stockCard?: number;
  packagingType?: string;
}

export interface ChatMessage {
  id?: number;
  sender_type: 'user' | 'bot' | 'admin' | 'system' | string;
  sender_name?: string;
  message: string;
  created_at?: string;
  matchedProductCards?: ChatProductCard[];
  suggestions?: string[];
  suggested_replies?: string[];
  needs_admin_reply?: boolean;
  escalation_resolved?: boolean;
  reply_to_preview?: string | null;
}

export function formatVND(value: number | string | null | undefined): string {
  const n = Math.round(Number(value || 0));
  if (!Number.isFinite(n)) return '0đ';
  return `${n.toLocaleString('vi-VN')}đ`;
}

export function resolveImageUrl(raw?: string | null): string {
  if (!raw) return '/image/logo-minigt.webp';
  const trimmed = String(raw).trim();
  if (!trimmed) return '/image/logo-minigt.webp';
  if (/^https?:\/\//i.test(trimmed) || trimmed.startsWith('data:')) return trimmed;
  return trimmed.startsWith('/') ? trimmed : `/${trimmed}`;
}

export function getEffectivePrices(p: Product) {
  const disc = Math.max(0, Math.min(80, Number(p.discountPercent || 0)));
  const rawBox = Number(p.priceBox || p.price || 0);
  const rawCard = Number(p.priceCard || 0);
  const applyDisc = (val: number) =>
    disc > 0 && val > 0 ? Math.round((val * (100 - disc)) / 100 / 1000) * 1000 : val;

  const boxPrice = rawBox > 0 ? applyDisc(rawBox) : Number(p.price || 0);
  const cardPrice = rawCard > 0 ? applyDisc(rawCard) : 0;

  return {
    discountPercent: disc,
    boxPrice,
    boxOldPrice: disc > 0 && rawBox > boxPrice ? rawBox : 0,
    cardPrice,
    cardOldPrice: disc > 0 && rawCard > cardPrice ? rawCard : 0,
    hasBox: String(p.packagingType || 'both').toLowerCase() !== 'card_only',
    hasCard:
      String(p.packagingType || 'both').toLowerCase() !== 'box_only' &&
      (cardPrice > 0 || Number(p.stockCard || 0) > 0),
  };
}

export function createIdempotencyKey(prefix = 'next-ord'): string {
  const rand =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID().replace(/-/g, '').slice(0, 16)
      : `${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
  return `${prefix}-${rand}`;
}

export function getVnPickupDates(days = 7): { value: string; label: string }[] {
  const vnNowMs = Date.now() + 7 * 3600 * 1000;
  const weekdayNames = ['CN', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7'];
  const list: { value: string; label: string }[] = [];
  for (let i = 0; i < days; i++) {
    const d = new Date(vnNowMs + i * 86400 * 1000);
    const yyyy = d.getUTCFullYear();
    const mm = String(d.getUTCMonth() + 1).padStart(2, '0');
    const dd = String(d.getUTCDate()).padStart(2, '0');
    const wd = weekdayNames[d.getUTCDay()];
    const suffix = i === 0 ? ' (Hôm nay)' : i === 1 ? ' (Ngày mai)' : '';
    list.push({
      value: `${yyyy}-${mm}-${dd}`,
      label: `${wd}, ${dd}/${mm}/${yyyy}${suffix}`,
    });
  }
  return list;
}
