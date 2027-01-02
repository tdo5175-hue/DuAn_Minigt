'use client';

import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import {
  ADMIN_TOKEN_KEY,
  ADMIN_USER_KEY,
  CUSTOMER_TOKEN_KEY,
  CUSTOMER_USER_KEY,
} from '@/lib/api';
import { getEffectivePrices, resolveImageUrl, type AuthUser, type CartItem, type Product } from '@/lib/types';

const CART_KEY = 'minigt_next_cart';
const THEME_KEY = 'minigt_next_theme';
const WISHLIST_KEY = 'minigt_next_wishlist';

interface ToastItem {
  id: number;
  message: string;
  tone: 'success' | 'error' | 'info';
}

interface StoreContextValue {
  cart: CartItem[];
  cartCount: number;
  cartSubtotal: number;
  cartDrawerOpen: boolean;
  openCartDrawer: () => void;
  closeCartDrawer: () => void;
  wishlist: number[];
  wishlistCount: number;
  wishlistOpen: boolean;
  openWishlist: () => void;
  closeWishlist: () => void;
  toggleWishlist: (productOrId: Product | number) => void;
  isWishlisted: (productId: number) => boolean;
  openAiChat: () => void;
  quickViewProduct: Product | null;
  openQuickView: (product: Product) => void;
  closeQuickView: () => void;
  addToCart: (product: Product, packType?: 'box' | 'card', qty?: number) => void;
  updateCartQty: (productId: number, packType: 'box' | 'card', qty: number) => void;
  removeFromCart: (productId: number, packType: 'box' | 'card') => void;
  clearCart: () => void;
  user: AuthUser | null;
  token: string | null;
  loginUser: (token: string, user: AuthUser) => void;
  logoutUser: () => void;
  adminUser: AuthUser | null;
  adminToken: string | null;
  adminPinVerified: boolean;
  setAdminSession: (token: string, user: AuthUser, pinVerified: boolean) => void;
  logoutAdmin: () => void;
  theme: 'light' | 'dark';
  toggleTheme: () => void;
  pushToast: (message: string, tone?: 'success' | 'error' | 'info') => void;
}

const StoreContext = createContext<StoreContextValue | null>(null);

export function StoreProvider({ children }: { children: React.ReactNode }) {
  const [cart, setCart] = useState<CartItem[]>([]);
  const [cartDrawerOpen, setCartDrawerOpen] = useState(false);
  const [wishlist, setWishlist] = useState<number[]>([]);
  const [wishlistOpen, setWishlistOpen] = useState(false);
  const [quickViewProduct, setQuickViewProduct] = useState<Product | null>(null);
  const [user, setUser] = useState<AuthUser | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [adminUser, setAdminUser] = useState<AuthUser | null>(null);
  const [adminToken, setAdminToken] = useState<string | null>(null);
  const [adminPinVerified, setAdminPinVerified] = useState(false);
  const [theme, setTheme] = useState<'light' | 'dark'>('light');
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    try {
      const savedCart = window.localStorage.getItem(CART_KEY);
      if (savedCart) {
        const parsed = JSON.parse(savedCart);
        if (Array.isArray(parsed)) setCart(parsed);
      }
      const savedWish = window.localStorage.getItem(WISHLIST_KEY);
      if (savedWish) {
        const parsedWish = JSON.parse(savedWish);
        if (Array.isArray(parsedWish)) {
          setWishlist(parsedWish.map((x) => Number(x)).filter((n) => Number.isFinite(n) && n > 0));
        }
      }
      const savedToken = window.localStorage.getItem(CUSTOMER_TOKEN_KEY);
      const savedUser = window.localStorage.getItem(CUSTOMER_USER_KEY);
      if (savedToken && savedUser) {
        setToken(savedToken);
        setUser(JSON.parse(savedUser));
      }
      const savedAdminToken = window.localStorage.getItem(ADMIN_TOKEN_KEY);
      const savedAdminUser = window.localStorage.getItem(ADMIN_USER_KEY);
      if (savedAdminToken && savedAdminUser) {
        const parsedAdmin = JSON.parse(savedAdminUser) as AuthUser;
        setAdminToken(savedAdminToken);
        setAdminUser(parsedAdmin);
        setAdminPinVerified(Boolean(parsedAdmin?.pinVerified));
      }
      const savedTheme = window.localStorage.getItem(THEME_KEY);
      if (savedTheme === 'dark' || savedTheme === 'light') {
        setTheme(savedTheme);
        document.documentElement.dataset.theme = savedTheme;
      }
    } catch {
      // Ignore corrupt localStorage entries
    }
    setHydrated(true);
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    try {
      window.localStorage.setItem(CART_KEY, JSON.stringify(cart));
    } catch {
      // Ignore quota errors
    }
  }, [cart, hydrated]);

  useEffect(() => {
    if (!hydrated) return;
    try {
      window.localStorage.setItem(WISHLIST_KEY, JSON.stringify(wishlist));
    } catch {
      // Ignore quota errors
    }
  }, [wishlist, hydrated]);

  const pushToast = useCallback((message: string, tone: 'success' | 'error' | 'info' = 'info') => {
    const id = Date.now() + Math.floor(Math.random() * 1000);
    setToasts((prev) => {
      if (prev.some((t) => t.message === message)) return prev;
      return [...prev.slice(-2), { id, message, tone }];
    });
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3400);
  }, []);

  // Tự động xóa phiên React ngay khi Axios bắt được 401 (JWT hết hạn)
  useEffect(() => {
    const onAdminExpired = () => {
      setAdminToken(null);
      setAdminUser(null);
      setAdminPinVerified(false);
      pushToast('Phiên quản trị đã hết hạn, vui lòng đăng nhập lại.', 'error');
    };
    const onCustomerExpired = () => {
      setToken(null);
      setUser(null);
      pushToast('Phiên đăng nhập đã hết hạn, vui lòng đăng nhập lại.', 'info');
    };
    window.addEventListener('minigt:admin-expired', onAdminExpired);
    window.addEventListener('minigt:customer-expired', onCustomerExpired);
    return () => {
      window.removeEventListener('minigt:admin-expired', onAdminExpired);
      window.removeEventListener('minigt:customer-expired', onCustomerExpired);
    };
  }, [pushToast]);

  const addToCart = useCallback(
    (product: Product, requestedPack?: 'box' | 'card', qty = 1) => {
      const pid = Number(product.id || product.productId || 0);
      if (!pid) return;
      const pricing = getEffectivePrices(product);
      const isPreOrder = String(product.status || '').toLowerCase() === 'pre_order';
      const stockBox = Number(product.stockBox ?? product.stock ?? 0);
      const stockCard = Number(product.stockCard ?? 0);

      let pack: 'box' | 'card' = requestedPack || (pricing.hasBox ? 'box' : 'card');
      if (!isPreOrder) {
        if (pack === 'box' && stockBox <= 0 && pricing.hasCard && stockCard > 0) pack = 'card';
        if (pack === 'card' && stockCard <= 0 && pricing.hasBox && stockBox > 0) pack = 'box';
      }

      const maxStock = isPreOrder ? 20 : pack === 'card' ? stockCard : stockBox || Number(product.stock || 0);
      if (!isPreOrder && maxStock <= 0) {
        pushToast(`Mẫu #${product.sku} hiện đã hết hàng phiên bản ${pack === 'card' ? 'Card' : 'Box'}!`, 'error');
        return;
      }

      const unitPrice = pack === 'card' && pricing.cardPrice > 0 ? pricing.cardPrice : pricing.boxPrice;
      setCart((prev) => {
        const idx = prev.findIndex((it) => it.productId === pid && it.packType === pack);
        if (idx >= 0) {
          const next = [...prev];
          const nextQty = Math.min(maxStock, next[idx].quantity + Math.max(1, qty));
          if (nextQty === next[idx].quantity) {
            pushToast(`Đã đạt số lượng tối đa trong kho (${maxStock})`, 'info');
          } else {
            pushToast(`Đã tăng số lượng #${product.sku} (${pack.toUpperCase()}) lên ${nextQty}`, 'success');
          }
          next[idx] = { ...next[idx], quantity: nextQty, maxStock, unitPrice };
          return next;
        }
        pushToast(`Đã thêm #${product.sku} (${pack.toUpperCase()}) vào giỏ hàng`, 'success');
        return [
          ...prev,
          {
            productId: pid,
            sku: product.sku,
            name: product.name,
            imageUrl: resolveImageUrl(pack === 'card' && product.cardImageUrl ? product.cardImageUrl : product.imageUrl),
            packType: pack,
            unitPrice,
            quantity: Math.min(maxStock, Math.max(1, qty)),
            maxStock,
            isPreOrder,
            packagingType: product.packagingType,
            priceBox: pricing.boxPrice,
            priceCard: pricing.cardPrice,
            stockBox,
            stockCard,
          },
        ];
      });
    },
    [pushToast]
  );

  const updateCartQty = useCallback(
    (productId: number, packType: 'box' | 'card', qty: number) => {
      if (qty <= 0) {
        setCart((prev) => prev.filter((it) => !(it.productId === productId && it.packType === packType)));
        return;
      }
      setCart((prev) =>
        prev.map((it) => {
          if (it.productId !== productId || it.packType !== packType) return it;
          const clamped = Math.min(Math.max(1, qty), it.maxStock || 99);
          if (qty > (it.maxStock || 99)) {
            pushToast(`Shop chỉ còn tối đa ${it.maxStock} chiếc cho mẫu này`, 'info');
          }
          return { ...it, quantity: clamped };
        })
      );
    },
    [pushToast]
  );

  const removeFromCart = useCallback((productId: number, packType: 'box' | 'card') => {
    setCart((prev) => prev.filter((it) => !(it.productId === productId && it.packType === packType)));
  }, []);

  const clearCart = useCallback(() => setCart([]), []);

  const toggleWishlist = useCallback(
    (productOrId: Product | number) => {
      const pid =
        typeof productOrId === 'number'
          ? productOrId
          : Number(productOrId.id || productOrId.productId || 0);
      if (!pid) return;
      const label = typeof productOrId === 'number' ? `#${pid}` : `#${productOrId.sku}`;
      setWishlist((prev) => {
        if (prev.includes(pid)) {
          pushToast(`Đã bỏ ${label} khỏi danh sách yêu thích`, 'info');
          return prev.filter((id) => id !== pid);
        }
        pushToast(`❤️ Đã lưu ${label} vào danh sách xe mơ ước`, 'success');
        return [pid, ...prev];
      });
    },
    [pushToast]
  );

  const isWishlisted = useCallback((productId: number) => wishlist.includes(Number(productId)), [wishlist]);

  const openAiChat = useCallback(() => {
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('minigt:open-chat'));
    }
  }, []);

  const loginUser = useCallback((nextToken: string, nextUser: AuthUser) => {
    setToken(nextToken);
    setUser(nextUser);
    window.localStorage.setItem(CUSTOMER_TOKEN_KEY, nextToken);
    window.localStorage.setItem(CUSTOMER_USER_KEY, JSON.stringify(nextUser));
  }, []);

  const logoutUser = useCallback(() => {
    setToken(null);
    setUser(null);
    window.localStorage.removeItem(CUSTOMER_TOKEN_KEY);
    window.localStorage.removeItem(CUSTOMER_USER_KEY);
    pushToast('Đã đăng xuất tài khoản khách hàng', 'info');
  }, [pushToast]);

  const setAdminSession = useCallback((nextToken: string, nextUser: AuthUser, pinVerified: boolean) => {
    const mergedUser = { ...nextUser, pinVerified };
    setAdminToken(nextToken);
    setAdminUser(mergedUser);
    setAdminPinVerified(pinVerified);
    window.localStorage.setItem(ADMIN_TOKEN_KEY, nextToken);
    window.localStorage.setItem(ADMIN_USER_KEY, JSON.stringify(mergedUser));
  }, []);

  const logoutAdmin = useCallback(() => {
    setAdminToken(null);
    setAdminUser(null);
    setAdminPinVerified(false);
    window.localStorage.removeItem(ADMIN_TOKEN_KEY);
    window.localStorage.removeItem(ADMIN_USER_KEY);
    pushToast('Đã đăng xuất phiên Quản trị', 'info');
  }, [pushToast]);

  const toggleTheme = useCallback(() => {
    setTheme((prev) => {
      const next = prev === 'dark' ? 'light' : 'dark';
      document.documentElement.dataset.theme = next;
      window.localStorage.setItem(THEME_KEY, next);
      return next;
    });
  }, []);

  const cartCount = cart.reduce((sum, it) => sum + it.quantity, 0);
  const cartSubtotal = cart.reduce((sum, it) => sum + it.unitPrice * it.quantity, 0);

  return (
    <StoreContext.Provider
      value={{
        cart,
        cartCount,
        cartSubtotal,
        cartDrawerOpen,
        openCartDrawer: () => setCartDrawerOpen(true),
        closeCartDrawer: () => setCartDrawerOpen(false),
        wishlist,
        wishlistCount: wishlist.length,
        wishlistOpen,
        openWishlist: () => setWishlistOpen(true),
        closeWishlist: () => setWishlistOpen(false),
        toggleWishlist,
        isWishlisted,
        openAiChat,
        quickViewProduct,
        openQuickView: (p) => setQuickViewProduct(p),
        closeQuickView: () => setQuickViewProduct(null),
        addToCart,
        updateCartQty,
        removeFromCart,
        clearCart,
        user,
        token,
        loginUser,
        logoutUser,
        adminUser,
        adminToken,
        adminPinVerified,
        setAdminSession,
        logoutAdmin,
        theme,
        toggleTheme,
        pushToast,
      }}
    >
      {children}
      {toasts.length > 0 && (
        <div className="toast-stack" aria-live="polite">
          {toasts.map((t) => (
            <div key={t.id} className={`toast-item toast-${t.tone}`}>
              {t.message}
            </div>
          ))}
        </div>
      )}
    </StoreContext.Provider>
  );
}

export function useStore() {
  const ctx = useContext(StoreContext);
  if (!ctx) throw new Error('useStore must be used inside StoreProvider');
  return ctx;
}
