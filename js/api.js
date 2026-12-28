/**
 * MINI GT STORE - UNIFIED API CLIENT & REAL-TIME SYNC ENGINE
 * Thư viện gọi API dùng chung cho cả Khách hàng (index.html) và Admin Panel (admin/index.html)
 * - Tách biệt hoàn toàn Session Admin (truy cập trực tiếp /admin/index.html) và Khách hàng
 * - Đồng bộ Thời gian thực (Real-time BroadcastChannel + Storage Event) giữa Khách hàng <-> Admin
 * - Hỗ trợ đầy đủ cấu trúc Giá Box / Giá Card (+40k-100k) & Giảm giá % trực tiếp
 * - Tự động Fallback LocalStorage toàn diện khi mở qua Live Server (127.0.0.1:5500)
 */
(function (global) {
  'use strict';
  const isLocalEnvironment = () => {
    if (!global.location) return false;
    const h = (global.location.hostname || '').toLowerCase();
    return h === 'localhost' ||
           h === '127.0.0.1' ||
           h === '0.0.0.0' ||
           h.startsWith('192.168.') ||
           h.startsWith('10.') ||
           /^172\.(1[6-9]|2\d|3[0-1])\./.test(h) ||
           h.endsWith('.local') ||
           global.location.protocol === 'file:';
  };

  const isDirectNodeServer = () => {
    try {
      if (!global.location) return false;
      if (String(global.location.port) === '5000') return true;
      if (localStorage.getItem('minigt_connect_port_5000') === 'true') return true;
      if (global.MINIGT_API_BASE) return true;
      return false;
    } catch (e) {
      return false;
    }
  };

  const getApiBase = () => {
    if (global.MINIGT_API_BASE) return global.MINIGT_API_BASE.replace(/\/+$/, '');

    // 1. Nếu mở trực tiếp trên chính cổng của server Node.js nội bộ (Port 5000)
    if (global.location && String(global.location.port) === '5000') {
      return '';
    }

    // 2. Môi trường cục bộ & Điện thoại kết nối qua LAN / Wi-Fi / Hotspot (Live Server 5500, 192.168.x.x, localhost, file:):
    if (isLocalEnvironment()) {
      const host = (global.location && global.location.hostname) ? global.location.hostname : '';
      const targetHost = (!host || host === '0.0.0.0' || global.location.protocol === 'file:') ? '127.0.0.1' : host;
      return `http://${targetHost}:5000`;
    }

    // 3. Mọi domain production (Vercel hoặc domain riêng over HTTP/HTTPS): LUÔN dùng relative same-origin /api/...
    if (global.location && /^https?:$/i.test(global.location.protocol || '')) {
      return '';
    }

    // 4. Fallback khi chạy ngoài HTTP(S)
    return 'https://projectnhom2.vercel.app';
  };

  const CLOUD_BACKEND_URL = 'https://projectnhom2.vercel.app';
  const API_BASE = getApiBase();
  let localServerOffline = false;
  try {
    if (!isDirectNodeServer()) {
      const sessionOff = typeof sessionStorage !== 'undefined' && sessionStorage.getItem('minigt_local_offline') === 'true';
      const localTs = typeof localStorage !== 'undefined' ? Number(localStorage.getItem('minigt_local_offline_timestamp') || 0) : 0;
      // Nhớ trạng thái server 5000 offline trong 1 tiếng để mở tab mới không bị nghẽn mạng chờ timeout (chỉ áp dụng khi không chạy trực tiếp trên server Node)
      localServerOffline = sessionOff || (Date.now() - localTs < 60 * 60 * 1000);
    }
  } catch (_) {}
  const SHARED_ORDERS_KEY = 'minigt_shared_orders_v3';
  const SHARED_PRODUCTS_KEY = 'minigt_products_catalog_v6_canonical';
  const SHARED_CATEGORIES_KEY = 'minigt_shared_categories_v2';
  const SHARED_SETTINGS_KEY = 'minigt_store_settings_v2';
  const SHARED_USERS_KEY = 'minigt_users_list_v2';
  const SHARED_SUBSCRIBERS_KEY = 'minigt_subscribers_v2';
  const SHARED_COUPONS_KEY = 'minigt_shared_coupons_v1';
  const MY_ORDER_CODES_KEY = 'minigt_my_order_codes';
  const REALTIME_EVENT_KEY = 'minigt_realtime_event';

  // Kênh đồng bộ thời gian thực giữa các Tab (Khách hàng <-> Admin)
  let syncChannel = null;
  try {
    if (typeof BroadcastChannel !== 'undefined') {
      syncChannel = new BroadcastChannel('minigt_realtime_sync');
    }
  } catch (e) {
    syncChannel = null;
  }

  const isAdminContext = (endpoint = '') => {
    const path = (global.location && global.location.pathname) ? global.location.pathname.toLowerCase() : '';
    if (endpoint && (endpoint.startsWith('/api/admin') || endpoint.includes('/chat/admin'))) return true;
    return path.includes('/admin');
  };

  class ApiError extends Error {
    constructor(message, status = 0, code = 'NETWORK_ERROR', details = null, data = null) {
      super(message);
      this.name = 'ApiError';
      this.status = status;
      this.code = code;
      this.details = details;
      this.data = data;
    }
  }

  // Quản lý Token độc lập cho Admin và Khách hàng
  const getToken = (endpoint = '') => {
    // Không tự tạo token giả vì server sẽ từ chối token không hợp lệ.
    // Admin chỉ sử dụng token quản trị riêng.
    try {
      if (isAdminContext(endpoint)) {
        return localStorage.getItem('minigt_admin_token') || null;
      }

      return localStorage.getItem('minigt_token') || null;
    } catch (e) {
      return null;
    }
  };

  const getCurrentUser = (endpoint = '') => {
    try {
      if (isAdminContext(endpoint)) {
        const rawAdmin = localStorage.getItem('minigt_admin_user');
        if (rawAdmin) return JSON.parse(rawAdmin);
      }
      const raw = localStorage.getItem('minigt_user');
      return raw ? JSON.parse(raw) : null;
    } catch (e) {
      return null;
    }
  };

  const setAuthSession = (token, user) => {
    try {
      const isAdminRole = user && String(user.role || user.Role || '').toLowerCase() === 'admin';
      if (isAdminContext() || isAdminRole) {
        if (token) localStorage.setItem('minigt_admin_token', token);
        else localStorage.removeItem('minigt_admin_token');

        if (user) localStorage.setItem('minigt_admin_user', JSON.stringify(user));
        else localStorage.removeItem('minigt_admin_user');
      }

      if (!isAdminContext()) {
        if (token) localStorage.setItem('minigt_token', token);
        else localStorage.removeItem('minigt_token');

        if (user) localStorage.setItem('minigt_user', JSON.stringify(user));
        else localStorage.removeItem('minigt_user');
      }
    } catch (e) {
      console.warn('Không thể ghi localStorage:', e);
    }
  };

  const clearAuthSession = () => {
    try {
      if (isAdminContext()) {
        localStorage.removeItem('minigt_admin_token');
        localStorage.removeItem('minigt_admin_user');
        localStorage.removeItem('minigt_admin_ephemeral');
        if (typeof sessionStorage !== 'undefined') sessionStorage.removeItem('minigt_admin_session_active');
      } else {
        localStorage.removeItem('minigt_token');
        localStorage.removeItem('minigt_user');
        localStorage.removeItem('minigt_customer_phone');
        localStorage.removeItem('minigt_customer_name');
        localStorage.removeItem('minigt_last_phone');
        localStorage.removeItem('minigt_my_order_codes');
        localStorage.removeItem('minigt_my_order_codes_guest');
      }
    } catch (e) {
      console.warn('Lỗi khi xóa session:', e);
    }
  };

  // =====================================================================
  // DỮ LIỆU TÀI KHOẢN HỘI VIÊN & QUẢN TRỊ (SHARED USERS DATABASE)
  // =====================================================================
  const DEFAULT_USERS_DATA = [
    {
      userId: 1,
      id: 1,
      fullName: 'Đỗ Quốc Thịnh (Admin)',
      email: 'quocthinh.admin@minigt.vn',
      phone: '0988164164',
      address: '38/2 Võ Thị Sáu, P. Quyết Thắng, TP. Biên Hòa, Đồng Nai',
      totalOrders: 12,
      totalSpent: 8450000,
      role: 'admin',
      isSuperAdmin: true,
      isFixedSuperAdmin: true,
      hasPin: true,
      notes: '',
      tier: 'Quản Trị Viên',
      points: 9999,
      isActive: true,
      avatarUrl: 'image/DoQuocThinh_anhthe.jpg',
      createdAt: '2026-01-15T08:00:00Z'
    },
    {
      userId: 2,
      id: 2,
      fullName: 'Nguyễn Đình Nam',
      email: 'dinhnam.admin@minigt.vn',
      phone: '0977164164',
      address: 'Biên Hòa, Đồng Nai',
      totalOrders: 9,
      totalSpent: 6200000,
      role: 'admin',
      isSuperAdmin: true,
      isFixedSuperAdmin: true,
      hasPin: true,
      notes: '',
      tier: 'Quản Trị Viên',
      points: 9999,
      isActive: true,
      avatarUrl: 'image/Anh_The_Dinh_Nam.jpg',
      createdAt: '2026-01-16T09:30:00Z'
    },
    {
      userId: 3,
      id: 3,
      fullName: 'Trần Minh Quân',
      email: 'minhquan.collector@gmail.com',
      phone: '0912345678',
      address: 'Quận 1, TP. Hồ Chí Minh',
      totalOrders: 5,
      totalSpent: 2450000,
      role: 'customer',
      tier: 'Gold Collector',
      points: 350,
      isActive: true,
      avatarUrl: 'image/anh-clone.jpg',
      createdAt: '2026-03-10T14:20:00Z'
    },
    {
      userId: 4,
      id: 4,
      fullName: 'Lê Hoàng Long',
      email: 'hoanglong.diecast@gmail.com',
      phone: '0938112233',
      address: 'TP. Thủ Dầu Một, Bình Dương',
      totalOrders: 3,
      totalSpent: 1380000,
      role: 'customer',
      tier: 'Collector',
      points: 150,
      isActive: true,
      avatarUrl: 'image/anh-clone.jpg',
      createdAt: '2026-04-02T11:10:00Z'
    },
    {
      userId: 5,
      id: 5,
      fullName: 'VIP Collector Biên Hòa',
      email: 'collector@gmail.com',
      phone: '0988123456',
      address: '123 Võ Thị Sáu, P. Quyết Thắng, TP. Biên Hòa, Đồng Nai',
      totalOrders: 8,
      totalSpent: 4500000,
      role: 'customer',
      tier: 'Diamond Member',
      points: 500,
      isActive: true,
      avatarUrl: 'image/anh-clone.jpg',
      createdAt: '2026-04-10T10:00:00Z'
    },
    {
      userId: 6,
      id: 6,
      fullName: 'AO Racing Fan Club',
      email: 'rexy.fan@gmail.com',
      phone: '0909686868',
      address: '45 Nguyễn Ái Quốc, P. Tân Phong, TP. Biên Hòa',
      totalOrders: 4,
      totalSpent: 2150000,
      role: 'customer',
      tier: 'Gold Collector',
      points: 280,
      isActive: true,
      avatarUrl: 'image/anh-clone.jpg',
      createdAt: '2026-05-01T15:30:00Z'
    }
  ];

  const DEFAULT_SUBSCRIBERS_DATA = [
    { SubscriberId: 1, subscriberId: 1, id: 1, Email: 'collector.bienhoa@gmail.com', email: 'collector.bienhoa@gmail.com', CreatedAt: '2026-05-01T08:30:00Z', createdAt: '2026-05-01T08:30:00Z' },
    { SubscriberId: 2, subscriberId: 2, id: 2, Email: 'lbwk.fanclub.vn@gmail.com', email: 'lbwk.fanclub.vn@gmail.com', CreatedAt: '2026-05-12T10:15:00Z', createdAt: '2026-05-12T10:15:00Z' },
    { SubscriberId: 3, subscriberId: 3, id: 3, Email: 'porsche.gt3.vietnam@gmail.com', email: 'porsche.gt3.vietnam@gmail.com', CreatedAt: '2026-06-02T16:40:00Z', createdAt: '2026-06-02T16:40:00Z' }
  ];

  const getSharedSubscribers = () => {
    try {
      const raw = localStorage.getItem(SHARED_SUBSCRIBERS_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      }
    } catch (_) {}
    try {
      localStorage.setItem(SHARED_SUBSCRIBERS_KEY, JSON.stringify(DEFAULT_SUBSCRIBERS_DATA));
    } catch (_) {}
    return DEFAULT_SUBSCRIBERS_DATA;
  };

  const saveSharedSubscribers = (subs) => {
    try {
      localStorage.setItem(SHARED_SUBSCRIBERS_KEY, JSON.stringify(subs));
      emitRealtimeSync('subscribers_updated', { count: subs.length });
    } catch (e) {
      console.warn('Không thể lưu subscribers vào localStorage:', e);
    }
    return subs;
  };

  const getSharedUsers = () => {
    try {
      let users = [];
      const saved = localStorage.getItem(SHARED_USERS_KEY);
      if (saved) {
        try {
          const parsed = JSON.parse(saved);
          if (Array.isArray(parsed) && parsed.length > 0) users = parsed;
        } catch (_) {}
      }

      // Khôi phục từ các key lưu trữ trước đó nếu key v2 trống
      if (!users.length) {
        const legacyKeys = ['minigt_users_list', 'minigt_users', 'minigt_users_v1'];
        for (const k of legacyKeys) {
          try {
            const raw = localStorage.getItem(k);
            if (raw) {
              const p = JSON.parse(raw);
              if (Array.isArray(p) && p.length > 0) {
                users = p;
                break;
              }
            }
          } catch (_) {}
        }
      }

      // Khởi tạo danh sách mặc định ban đầu nếu chưa có người dùng nào
      if (!users.length) {
        users = JSON.parse(JSON.stringify(DEFAULT_USERS_DATA));
      }

      // TỰ ĐỘNG KHÔI PHỤC VÀ ĐỒNG BỘ TÀI KHOẢN ĐANG ĐĂNG NHẬP (Self-healing từ minigt_user)
      // Đảm bảo không bao giờ bị mất tài khoản người dùng vừa tạo hoặc đang đăng nhập
      try {
        const rawLocalUser = localStorage.getItem('minigt_user');
        if (rawLocalUser) {
          const localUser = JSON.parse(rawLocalUser);
          if (localUser && (localUser.email || localUser.phone || localUser.id || localUser.userId)) {
            const cleanEmail = (localUser.email || '').trim().toLowerCase();
            const cleanPhone = (localUser.phone || '').replace(/\D/g, '');
            const existingIdx = users.findIndex(u => {
              const uEmail = (u.email || '').trim().toLowerCase();
              const uPhone = (u.phone || '').replace(/\D/g, '');
              const emailMatch = cleanEmail && uEmail && cleanEmail === uEmail;
              const phoneMatch = cleanPhone && uPhone && cleanPhone === uPhone;
              const idMatch = (localUser.userId && (String(u.userId) === String(localUser.userId) || String(u.id) === String(localUser.userId))) ||
                              (localUser.id && (String(u.userId) === String(localUser.id) || String(u.id) === String(localUser.id)));
              return emailMatch || phoneMatch || idMatch;
            });

            if (existingIdx >= 0) {
              users[existingIdx] = Object.assign({}, users[existingIdx], localUser);
            } else {
              users.unshift(Object.assign({
                id: localUser.userId || localUser.id || Date.now(),
                userId: localUser.userId || localUser.id || Date.now(),
                fullName: localUser.fullName || 'Hội viên MINI GT',
                email: localUser.email || '',
                phone: localUser.phone || '',
                address: localUser.address || '',
                addressType: localUser.addressType || 'NEW',
                oldAddressNote: localUser.oldAddressNote || '',
                role: localUser.role || 'customer',
                tier: localUser.tier || 'Collector',
                points: localUser.points || 100,
                totalOrders: localUser.totalOrders || 0,
                totalSpent: localUser.totalSpent || 0,
                avatarUrl: localUser.avatarUrl || 'image/anh-clone.jpg',
                isActive: localUser.isActive !== false,
                createdAt: localUser.createdAt || new Date().toISOString()
              }, localUser));
            }
          }
        }
      } catch (_) {}

      // Chuẩn hóa và lưu lại cả 2 key để backup vĩnh viễn
      try {
        localStorage.setItem(SHARED_USERS_KEY, JSON.stringify(users));
        localStorage.setItem('minigt_users_list', JSON.stringify(users));
      } catch (_) {}

      return users;
    } catch (e) {
      return DEFAULT_USERS_DATA;
    }
  };

  const saveSharedUsers = (users) => {
    try {
      localStorage.setItem(SHARED_USERS_KEY, JSON.stringify(users));
      localStorage.setItem('minigt_users_list', JSON.stringify(users));
      emitRealtimeSync('USER_UPDATED', { count: users.length });
      emitRealtimeSync('users_updated', { count: users.length });
    } catch (e) {
      console.warn('Không thể lưu users vào localStorage:', e);
    }
  };

  // =====================================================================
  // DANH MỤC MẶC ĐỊNH & CHUẨN HÓA SẢN PHẨM (BOX vs CARD + GIẢM TRỰC TIẾP %)
  // =====================================================================
  const DEFAULT_CATEGORIES_DATA = [
    { id: 1, CategoryId: 1, slug: 'liberty-walk', Slug: 'liberty-walk', name: 'Liberty Walk LBWK', Name: 'Liberty Walk LBWK', description: 'Phong cách độ thân rộng Widebody huyền thoại từ Nhật Bản', sortOrder: 1, SortOrder: 1, imageUrl: 'image/Minigt_Lambo_LBWK.jpg' },
    { id: 2, CategoryId: 2, slug: 'f1-racing', Slug: 'f1-racing', name: 'Formula 1 Racing', Name: 'Formula 1 Racing', description: 'Xe đua Công thức 1 bản quyền chính thức các đội đua hàng đầu', sortOrder: 2, SortOrder: 2, imageUrl: 'image/f1_redbull.jpg' },
    { id: 3, CategoryId: 3, slug: 'gt-racing', Slug: 'gt-racing', name: 'IMSA & GT3 Racing', Name: 'IMSA & GT3 Racing', description: 'Những chiến binh đường đua sức bền 24h & AO Racing', sortOrder: 3, SortOrder: 3, imageUrl: 'image/roxy_rexy_minigt.webp' },
    { id: 4, CategoryId: 4, slug: 'box-sets', Slug: 'box-sets', name: 'Box Sets & Combo', Name: 'Box Sets & Combo', description: 'Bộ sưu tập nhiều xe và hộp quà giới hạn đặc biệt', sortOrder: 4, SortOrder: 4, imageUrl: 'image/huracan.webp' },
    { id: 5, CategoryId: 5, slug: 'partner', Slug: 'partner', name: 'Pop Race & Secret Chase', Name: 'Pop Race & Secret Chase', description: 'Thương hiệu đối tác: Pop Race, Kaido House & Secret Chase 1/24', sortOrder: 5, SortOrder: 5, imageUrl: 'image/Poprace_Supra_Secret.webp' },
    { id: 6, CategoryId: 6, slug: 'minigt', Slug: 'minigt', name: 'MiniGT', Name: 'MiniGT', description: 'Mô hình xe Mini GT 1:64 chính hãng', sortOrder: 6, SortOrder: 6, imageUrl: 'image/1391.webp' },
    { id: 7, CategoryId: 7, slug: 'fast-furious', Slug: 'fast-furious', name: 'FAST & THE FURIOUS', Name: 'FAST & THE FURIOUS', description: 'Bộ sưu tập xe Fast & Furious hành động đỉnh cao', sortOrder: 7, SortOrder: 7, imageUrl: 'image/Poprace_Skyline_Chase.webp' }
  ];

  const getSharedCategories = () => {
    try {
      const raw = localStorage.getItem(SHARED_CATEGORIES_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      }
    } catch (e) {}
    try {
      localStorage.setItem(SHARED_CATEGORIES_KEY, JSON.stringify(DEFAULT_CATEGORIES_DATA));
    } catch (e) {}
    return DEFAULT_CATEGORIES_DATA;
  };

  const saveSharedCategories = (cats) => {
    try {
      localStorage.setItem(SHARED_CATEGORIES_KEY, JSON.stringify(cats));
    } catch (e) {}
    return cats;
  };

  const DEFAULT_COUPONS_DATA = [
    {
      couponId: 1,
      id: 1,
      code: 'MINIGT30K',
      description: 'Ưu đãi đặt cọc khai trương showroom Biên Hòa',
      discountType: 'amount',
      discountValue: 30000,
      minOrderAmount: 300000,
      maxDiscount: 30000,
      usageLimit: 200,
      usedCount: 14,
      isActive: true,
      endDate: '2026-12-31'
    },
    {
      couponId: 2,
      id: 2,
      code: 'SANXE50K',
      description: 'Giảm ngay 50.000đ cho đơn hàng xe đua từ 600.000đ',
      discountType: 'amount',
      discountValue: 50000,
      minOrderAmount: 600000,
      maxDiscount: 50000,
      usageLimit: 100,
      usedCount: 28,
      isActive: true,
      endDate: '2026-12-31'
    },
    {
      couponId: 3,
      id: 3,
      code: 'MINIGT10P',
      description: 'Mã giảm giá 10% đặc biệt tri ân collector Biên Hòa',
      discountType: 'percent',
      discountValue: 10,
      minOrderAmount: 500000,
      maxDiscount: 120000,
      usageLimit: 80,
      usedCount: 9,
      isActive: true,
      endDate: '2026-12-31'
    }
  ];

  const getSharedCoupons = () => {
    try {
      const raw = localStorage.getItem(SHARED_COUPONS_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      }
      localStorage.setItem(SHARED_COUPONS_KEY, JSON.stringify(DEFAULT_COUPONS_DATA));
      return DEFAULT_COUPONS_DATA;
    } catch (e) {
      return DEFAULT_COUPONS_DATA;
    }
  };

  const saveSharedCoupons = (coupons) => {
    try {
      localStorage.setItem(SHARED_COUPONS_KEY, JSON.stringify(coupons));
      emitRealtimeSync('COUPONS_UPDATED', { count: coupons.length });
    } catch (e) {}
    return coupons;
  };

  const CATEGORY_MAP = {
    1: { id: 1, name: 'Liberty Walk LBWK', slug: 'liberty-walk' },
    2: { id: 2, name: 'Formula 1 Racing', slug: 'f1-racing' },
    3: { id: 3, name: 'IMSA & GT3 Racing', slug: 'gt-racing' },
    4: { id: 4, name: 'Box Sets & Combo', slug: 'box-sets' },
    5: { id: 5, name: 'Pop Race & Secret Chase', slug: 'partner' },
    6: { id: 6, name: 'MiniGT', slug: 'minigt' },
    7: { id: 7, name: 'FAST & THE FURIOUS', slug: 'fast-furious' }
  };

  const DEFAULT_CATALOG_PRODUCTS = [
    {
      id: 2, ProductId: 2, Sku: "MGT01413", CarNumber: "1413",
      Name: "Aston Martin AMR24 #18 Lance Stroll F1 Las Vegas GP",
      Slug: "aston-martin-amr24-18-lance-stroll-las-vegas-gp",
      CategoryId: 2, CategorySlug: "f1-racing", CategoryName: "Formula 1 Racing",
      Brand: "MINI GT", Scale: "1:64", PackagingType: "both",
      PriceBox: 380000, PriceCard: 440000, DiscountPercent: 10,
      Price: 342000, OldPrice: 380000,
      DepositAmount: 0, DepositPercent: 0,
      ExpectedDelivery: "Tháng 11/2026",
      EditionNote: "LHD Edition (Verified 2026)",
      PreOrderDeadline: null,
      Stock: 22, StockBox: 13, StockCard: 9,
      ImageUrl: "/api/images/86",
      CardImageUrl: "/api/images/85",
      Images: ["/api/images/86","/api/images/85","/api/images/23","/api/images/25"],
      Description: "Bản quyền Aston Martin F1 Team chính hãng TSM-Model\nLưu ý bản Card sẽ là mã MGT1114",
      Status: "in_stock", IsFeatured: 1, IsNew: 1,
      soldCount: 3, soldBox: 2, soldCard: 1
    },
    {
      id: 3, ProductId: 3, Sku: "MGT01396", CarNumber: "1396",
      Name: "Aston Martin AMR24 #14 Fernando Alonso 2024 F1 Las Vegas GP",
      Slug: "aston-martin-amr24-14-fernando-alonso-las-vegas-gp",
      CategoryId: 2, CategorySlug: "f1-racing", CategoryName: "Formula 1 Racing",
      Brand: "MINI GT", Scale: "1:64", PackagingType: "both",
      PriceBox: 420000, PriceCard: 480000, DiscountPercent: 0,
      Price: 420000, OldPrice: null,
      DepositAmount: 0, DepositPercent: 0,
      ExpectedDelivery: "Tháng 11/2026",
      EditionNote: "Bản Đua Đêm Las Vegas GP",
      PreOrderDeadline: null,
      Stock: 19, StockBox: 12, StockCard: 7,
      ImageUrl: "/api/images/26",
      CardImageUrl: "/api/images/84",
      Images: ["/api/images/26","/api/images/27","/api/images/84"],
      Description: "Phiên bản xe đua F1 của huyền thoại Fernando Alonso #14 tại chặng đua đêm Las Vegas 2024.\nLưu ý bản Card sẽ là Mã MGT1113",
      Status: "in_stock", IsFeatured: 1, IsNew: 1,
      soldCount: 6, soldBox: 6, soldCard: 0
    },
    {
      id: 4, ProductId: 4, Sku: "MGT00550", CarNumber: "550",
      Name: "Oracle Red Bull Racing RB18 #1 Max Verstappen 2022 Monaco GP",
      Slug: "oracle-red-bull-racing-rb18-1-max-verstappen-monaco-gp",
      CategoryId: 2, CategorySlug: "f1-racing", CategoryName: "Formula 1 Racing",
      Brand: "MINI GT", Scale: "1:64", PackagingType: "both",
      PriceBox: 820000, PriceCard: 1080000, DiscountPercent: 10,
      Price: 738000, OldPrice: 820000,
      DepositAmount: 0, DepositPercent: 0,
      ExpectedDelivery: "Tháng 5/2025",
      EditionNote: "World Champion Edition • Box & Card",
      PreOrderDeadline: null,
      Stock: 10, StockBox: 6, StockCard: 4,
      ImageUrl: "image/f1_redbull.jpg",
      CardImageUrl: "/api/images/54",
      Images: ["image/f1_redbull.jpg","/api/images/54"],
      Description: "Chiếc xe vô địch thế giới F1 Red Bull RB18 #1 của Max Verstappen với chi tiết khí động học tỉ lệ 1:64 sắc nét.",
      Status: "in_stock", IsFeatured: 1, IsNew: 1,
      soldCount: 9, soldBox: 8, soldCard: 1
    },
    {
      id: 5, ProductId: 5, Sku: "MGT01055", CarNumber: "1055",
      Name: "LB★WORKS Lamborghini Huracán GT Gravity Racing",
      Slug: "lb-works-lamborghini-huracan-gt-gravity-racing-5",
      CategoryId: 1, CategorySlug: "liberty-walk", CategoryName: "Liberty Walk LBWK",
      Brand: "MINI GT", Scale: "1:64", PackagingType: "both",
      PriceBox: 350000, PriceCard: 410000, DiscountPercent: 5,
      Price: 333000, OldPrice: 350000,
      DepositAmount: 0, DepositPercent: 0,
      ExpectedDelivery: "Tháng 8/2025",
      EditionNote: "Liberty Walk Widebody #5",
      PreOrderDeadline: null,
      Stock: 13, StockBox: 5, StockCard: 8,
      ImageUrl: "image/mgt01055.webp",
      CardImageUrl: "/api/images/55",
      Images: ["image/mgt01055.webp","/api/images/55"],
      Description: "Siêu phẩm độ thân rộng Liberty Walk Lamborghini Huracán GT màu tím xanh Gravity Racing cực kỳ nổi bật.",
      Status: "in_stock", IsFeatured: 1, IsNew: 1,
      soldCount: 4, soldBox: 3, soldCard: 1
    },
    {
      id: 6, ProductId: 6, Sku: "MGT01143", CarNumber: "1143",
      Name: "Porsche 911 GT3 R #77 AO Racing \"Skeleton\" 2024 IMSA Petit Le Mans",
      Slug: "porsche-911-gt3-r-77-ao-racing-skeleton-2024-imsa",
      CategoryId: 3, CategorySlug: "gt-racing", CategoryName: "IMSA & GT3 Racing",
      Brand: "MINI GT", Scale: "1:64", PackagingType: "both",
      PriceBox: 390000, PriceCard: 470000, DiscountPercent: 0,
      Price: 390000, OldPrice: null,
      DepositAmount: 117000, DepositPercent: 30,
      ExpectedDelivery: "Tháng 11/2026 (Có thể trễ hơn dự kiến)",
      EditionNote: "Bản Giới Hạn Halloween Skeleton #77",
      PreOrderDeadline: null,
      Stock: 27, StockBox: 19, StockCard: 8,
      ImageUrl: "/api/images/31",
      CardImageUrl: "/api/images/56",
      Images: ["/api/images/31","/api/images/32","/api/images/56"],
      Description: "Phiên bản giới hạn Halloween Petit Le Mans với đồ họa bộ xương khủng long Rexy trên nền đen mờ.",
      Status: "in_stock", IsFeatured: 1, IsNew: 1,
      soldCount: 1, soldBox: 1, soldCard: 0
    },
    {
      id: 7, ProductId: 7, Sku: "MGT01052", CarNumber: "1052",
      Name: "Porsche 911 GT3 R #77 AO Racing \"Roxy\" 2024 IMSA Road America",
      Slug: "porsche-911-gt3-r-77-ao-racing-roxy-2024-imsa",
      CategoryId: 3, CategorySlug: "gt-racing", CategoryName: "IMSA & GT3 Racing",
      Brand: "MINI GT", Scale: "1:64", PackagingType: "both",
      PriceBox: 360000, PriceCard: 420000, DiscountPercent: 5,
      Price: 342000, OldPrice: 360000,
      DepositAmount: 0, DepositPercent: 0,
      ExpectedDelivery: "Tháng 9/2025",
      EditionNote: "Khủng Long Hồng Roxy #77",
      PreOrderDeadline: null,
      Stock: 11, StockBox: 6, StockCard: 5,
      ImageUrl: "/api/images/28",
      CardImageUrl: "/api/images/57",
      Images: ["/api/images/28","/api/images/29","/api/images/57"],
      Description: "Mẫu Porsche 911 GT3 R khủng long hồng Roxy #77 siêu hot của đội đua AO Racing tại giải IMSA.",
      Status: "in_stock", IsFeatured: 1, IsNew: 1,
      soldCount: 9, soldBox: 9, soldCard: 0
    },
    {
      id: 8, ProductId: 8, Sku: "MGT00713", CarNumber: "713",
      Name: "Porsche 911 GT3 R #80 AO Racing \"Rexy\" 2023 IMSA Sebring 12h",
      Slug: "porsche-911-gt3-r-80-ao-racing-rexy-2024-imsa",
      CategoryId: 3, CategorySlug: "gt-racing", CategoryName: "IMSA & GT3 Racing",
      Brand: "MINI GT", Scale: "1:64", PackagingType: "both",
      PriceBox: 2000000, PriceCard: 2300000, DiscountPercent: 0,
      Price: 2000000, OldPrice: null,
      DepositAmount: 0, DepositPercent: 0,
      ExpectedDelivery: "Tháng 3/2025",
      EditionNote: "Khủng Long Xanh Rexy #80 Best-Seller",
      PreOrderDeadline: null,
      Stock: 5, StockBox: 2, StockCard: 3,
      ImageUrl: "/api/images/30",
      CardImageUrl: "/api/images/58",
      Images: ["/api/images/30","/api/images/58"],
      Description: "Huyền thoại khủng long xanh Rexy #80 AO Racing được săn đón nhất trong giới sưu tầm MINI GT 1:64.",
      Status: "in_stock", IsFeatured: 1, IsNew: 0,
      soldCount: 6, soldBox: 6, soldCard: 0
    },
    {
      id: 10, ProductId: 10, Sku: "MGT00465", CarNumber: "465",
      Name: "LB-Super Silhouette Nissan S15 Silvia Presentation",
      Slug: "lb-super-silhouette-nissan-s15-silvia-presentation",
      CategoryId: 1, CategorySlug: "liberty-walk", CategoryName: "Liberty Walk LBWK",
      Brand: "MINI GT", Scale: "1:64", PackagingType: "both",
      PriceBox: 999999, PriceCard: 1700000, DiscountPercent: 0,
      Price: 999999, OldPrice: null,
      DepositAmount: 0, DepositPercent: 0,
      ExpectedDelivery: "Tháng 11/2024",
      EditionNote: "Liberty Walk Group 5 Silhouette",
      PreOrderDeadline: null,
      Stock: 8, StockBox: 6, StockCard: 2,
      ImageUrl: "image/Minigt_s15chop_lbwk.jpg",
      CardImageUrl: "/api/images/70",
      Images: ["image/Minigt_s15chop_lbwk.jpg","/api/images/70"],
      Description: "Biểu tượng JDM Nissan Silvia S15 độ bodykit Super Silhouette hầm hố từ nhà độ Liberty Walk Nhật Bản và Card Nhật LIMITED CỰC HIẾM.",
      Status: "in_stock", IsFeatured: 1, IsNew: 1,
      soldCount: 2, soldBox: 2, soldCard: 0
    },
    {
      id: 12, ProductId: 12, Sku: "PR640325", CarNumber: "325",
      Name: "Pop Race Top Secret GT300 Toyota Supra (A80) Silver Chrome",
      Slug: "pop-race-toyota-supra-top-secret-gt300-silver-chrome",
      CategoryId: 5, CategorySlug: "partner", CategoryName: "Pop Race & Secret Chase",
      Brand: "Pop Race", Scale: "1:64", PackagingType: "box_only",
      PriceBox: 480000, PriceCard: 480000, DiscountPercent: 0,
      Price: 480000, OldPrice: null,
      DepositAmount: 0, DepositPercent: 30,
      ExpectedDelivery: "Tháng 7/2025",
      EditionNote: "Secret Chase 1/24 • Mở Nắp Ca-pô Động Cơ 2JZ",
      PreOrderDeadline: null,
      Stock: 10, StockBox: 10, StockCard: 0,
      ImageUrl: "image/Poprace_Supra_Secret.webp",
      CardImageUrl: null,
      Images: ["image/Poprace_Supra_Secret.webp"],
      Description: "Phiên bản mạ Chrome bạc đặc biệt của Top Secret Supra GT300, mở được nắp ca-pô chiêm ngưỡng khối động cơ 2JZ.",
      Status: "in_stock", IsFeatured: 1, IsNew: 1,
      soldCount: 1, soldBox: 1, soldCard: 0
    },
    {
      id: 17, ProductId: 17, Sku: "MGT01055-JP", CarNumber: "1055",
      Name: "LB★WORKS Lamborghini Huracán GT Gravity (Card Nhật)",
      Slug: "lb-works-lamborghini-huracan-gt-gravity-blister-card",
      CategoryId: 1, CategorySlug: "liberty-walk", CategoryName: "Liberty Walk LBWK",
      Brand: "MINI GT", Scale: "1:64", PackagingType: "card_only",
      PriceBox: 410000, PriceCard: 410000, DiscountPercent: 0,
      Price: 410000, OldPrice: null,
      DepositAmount: 0, DepositPercent: 0,
      ExpectedDelivery: "Tháng 8/2025",
      EditionNote: "Vỉ Nhựa Blister Card Art Nguyên Seal",
      PreOrderDeadline: null,
      Stock: 5, StockBox: 0, StockCard: 5,
      ImageUrl: "image/minig_lambo_lbwk.webp",
      CardImageUrl: null,
      Images: ["image/minig_lambo_lbwk.webp"],
      Description: "Phiên bản đóng gói Vỉ nhựa cứng Blister Card cao cấp kèm ảnh bìa nghệ thuật Liberty Walk chống cấn góc 100%. Bản độc quyền chỉ bán ở Nhật Bản",
      Status: "in_stock", IsFeatured: 1, IsNew: 1,
      soldCount: 1, soldBox: 0, soldCard: 1
    },
    {
      id: 34, ProductId: 34, Sku: "MGT1215", CarNumber: "1215",
      Name: "BMW M4 GT3 EVO #90 FIST Team AAI 2025 China GT",
      Slug: "bmw-m4-gt3-evo-90-fist-team-aai-2025-china-gt",
      CategoryId: 3, CategorySlug: "gt-racing", CategoryName: "IMSA & GT3 Racing",
      Brand: "MINI GT", Scale: "1:64", PackagingType: "box_only",
      PriceBox: 200000, PriceCard: 200000, DiscountPercent: 5,
      Price: 190000, OldPrice: 200000,
      DepositAmount: 0, DepositPercent: 0,
      ExpectedDelivery: null,
      EditionNote: "RHD Edition",
      PreOrderDeadline: null,
      Stock: 0, StockBox: 0, StockCard: 0,
      ImageUrl: "/api/images/10",
      CardImageUrl: null,
      Images: ["/api/images/10","/api/images/16","/api/images/17","/api/images/19","/api/images/18"],
      Description: "BMW M4 GT3 EVO #90 FIST Team AAI 2025 China GT, với phối màu xanh đổi màu cực đẹp và chi tiết",
      Status: "sold_out", IsFeatured: 1, IsNew: 1,
      soldCount: 6, soldBox: 6, soldCard: 0
    },
    {
      id: 35, ProductId: 35, Sku: "PR101", CarNumber: "1201",
      Name: "POPRACE 1:64 LAMBORGHINI HURACÁN STO",
      Slug: "poprace-1-64-lamborghini-huracan-sto",
      CategoryId: 5, CategorySlug: "partner", CategoryName: "Pop Race & Secret Chase",
      Brand: "Pop Race", Scale: "1:64", PackagingType: "box_only",
      PriceBox: 380000, PriceCard: 380000, DiscountPercent: 5,
      Price: 361000, OldPrice: 380000,
      DepositAmount: 0, DepositPercent: 0,
      ExpectedDelivery: null,
      EditionNote: "Nguyên Seal Nhà Máy",
      PreOrderDeadline: null,
      Stock: 9, StockBox: 9, StockCard: 0,
      ImageUrl: "image/Poprace_Lambo_Secret.webp",
      CardImageUrl: null,
      Images: ["image/Poprace_Lambo_Secret.webp"],
      Description: "POPRACE 1:64 LAMBORGHINI HURACÁN STO BLU LAUFEY/ARANCIO XANTO PR01201",
      Status: "in_stock", IsFeatured: 1, IsNew: 1,
      soldCount: 1, soldBox: 1, soldCard: 0
    },
    {
      id: 36, ProductId: 36, Sku: "MGT1250", CarNumber: "1250",
      Name: "Toyota Supra BOMEX \" The Fast and the Furious\" Brian O'Conner",
      Slug: "toyota-supra-bomex-the-fast-and-the-furious-brian-o-conner",
      CategoryId: 7, CategorySlug: "fast-the-furious", CategoryName: "FAST & THE FURIOUS",
      Brand: "MINI GT", Scale: "1:64", PackagingType: "card_only",
      PriceBox: 1000000, PriceCard: 1000000, DiscountPercent: 0,
      Price: 1000000, OldPrice: null,
      DepositAmount: 0, DepositPercent: 0,
      ExpectedDelivery: null,
      EditionNote: "Box & Blister",
      PreOrderDeadline: null,
      Stock: 8, StockBox: 0, StockCard: 8,
      ImageUrl: "/api/images/68",
      CardImageUrl: "/api/images/68",
      Images: ["/api/images/68","/api/images/69","/api/images/11"],
      Description: "Toyota Supra BOMEX \" The Fast and the Furious\" Brian O'Conner",
      Status: "in_stock", IsFeatured: 1, IsNew: 1,
      soldCount: 0, soldBox: 0, soldCard: 0
    },
    {
      id: 37, ProductId: 37, Sku: "MG1132", CarNumber: "1132",
      Name: "Toyota Supra (A80) Top Secret GT-300 Top Secret Red Chrome",
      Slug: "toyota-supra-a80-top-secret-gt-300-top-secret-red-chrome",
      CategoryId: 6, CategorySlug: "minigt", CategoryName: "MiniGT",
      Brand: "MINI GT", Scale: "1:64", PackagingType: "both",
      PriceBox: 300000, PriceCard: 350000, DiscountPercent: 10,
      Price: 270000, OldPrice: 300000,
      DepositAmount: 0, DepositPercent: 0,
      ExpectedDelivery: null,
      EditionNote: "Box & Blister",
      PreOrderDeadline: null,
      Stock: 8, StockBox: 4, StockCard: 4,
      ImageUrl: "/api/images/12",
      CardImageUrl: "/api/images/62",
      Images: ["/api/images/12","/api/images/62"],
      Description: "Toyota Supra (A80) Top Secret GT-300 Top Secret Red Chrome",
      Status: "in_stock", IsFeatured: 1, IsNew: 1,
      soldCount: 1, soldBox: 1, soldCard: 0
    },
    {
      id: 38, ProductId: 38, Sku: "PR102", CarNumber: "102",
      Name: "Mô hình xe Nissan Skyline GT-R R32 1:64 POP RACE",
      Slug: "mo-hinh-xe-nissan-skyline-gt-r-r32-1-64-pop-race",
      CategoryId: 5, CategorySlug: "partner", CategoryName: "Pop Race & Secret Chase",
      Brand: "Pop Race", Scale: "1:64", PackagingType: "box_only",
      PriceBox: 350000, PriceCard: 350000, DiscountPercent: 10,
      Price: 315000, OldPrice: 350000,
      DepositAmount: 0, DepositPercent: 0,
      ExpectedDelivery: null,
      EditionNote: "",
      PreOrderDeadline: null,
      Stock: 10, StockBox: 10, StockCard: 0,
      ImageUrl: "/api/images/13",
      CardImageUrl: null,
      Images: ["/api/images/13"],
      Description: "Mô hình xe Nissan Skyline GT-R R32 1:64 POP RACE",
      Status: "in_stock", IsFeatured: 1, IsNew: 1,
      soldCount: 8, soldBox: 8, soldCard: 0
    },
    {
      id: 49, ProductId: 49, Sku: "MGT363", CarNumber: "363",
      Name: "Lamborghini Aventador SVJ Roadster",
      Slug: "lamborghini-aventador-svj-roadster",
      CategoryId: 6, CategorySlug: "minigt", CategoryName: "MiniGT",
      Brand: "MINI GT", Scale: "1:64", PackagingType: "both",
      PriceBox: 350000, PriceCard: 570000, DiscountPercent: 10,
      Price: 315000, OldPrice: 350000,
      DepositAmount: 0, DepositPercent: 0,
      ExpectedDelivery: null,
      EditionNote: "Box & Card",
      PreOrderDeadline: null,
      Stock: 5, StockBox: 3, StockCard: 2,
      ImageUrl: "/api/images/36",
      CardImageUrl: "/api/images/63",
      Images: ["/api/images/36","/api/images/37","/api/images/38","/api/images/63"],
      Description: "Mô hình xe ô tô Lamborghini Aventador SVJ Roadster 2019 1:64 của MiniGT là một tác phẩm nghệ thuật mini hoàn hảo dành cho những người yêu thích xe hơi và các mô hình thu nhỏ. Với tỷ lệ 1:64, mô hình này mang đến một bản sao chi tiết và chính xác của chiếc Lamborghini Aventador SVJ Roadster, nổi bật với thiết kế sắc sảo và những đặc điểm độc đáo của mẫu xe thể thao này.",
      Status: "in_stock", IsFeatured: 1, IsNew: 0,
      soldCount: 0, soldBox: 0, soldCard: 0
    },
    {
      id: 50, ProductId: 50, Sku: "MGT1060", CarNumber: "1060",
      Name: "Xe Mini GT CARD Ver MGT01060 Porsche 911 (992) GT3 RS Weissach Package Guards Red",
      Slug: "porsche-911-gt3-rs",
      CategoryId: 6, CategorySlug: "minigt", CategoryName: "MiniGT",
      Brand: "MINI GT", Scale: "1:64", PackagingType: "both",
      PriceBox: 350000, PriceCard: 400000, DiscountPercent: 0,
      Price: 350000, OldPrice: null,
      DepositAmount: 0, DepositPercent: 0,
      ExpectedDelivery: null,
      EditionNote: "Box & Blister",
      PreOrderDeadline: null,
      Stock: 6, StockBox: 4, StockCard: 2,
      ImageUrl: "/api/images/39",
      CardImageUrl: "/api/images/64",
      Images: ["/api/images/39","/api/images/40","/api/images/41","/api/images/64"],
      Description: "Xe Mini GT CARD Ver MGT01060 Porsche 911 (992) GT3 RS Weissach Package Guards Red",
      Status: "in_stock", IsFeatured: 1, IsNew: 1,
      soldCount: 0, soldBox: 0, soldCard: 0
    },
    {
      id: 51, ProductId: 51, Sku: "MGT1100", CarNumber: "1100",
      Name: "Lamborghini Countach LB-WORKS",
      Slug: "lamborghini-countach-lb-works",
      CategoryId: 1, CategorySlug: "liberty-walk", CategoryName: "Liberty Walk LBWK",
      Brand: "MINI GT", Scale: "1:64", PackagingType: "both",
      PriceBox: 250000, PriceCard: 330000, DiscountPercent: 10,
      Price: 225000, OldPrice: 250000,
      DepositAmount: 0, DepositPercent: 0,
      ExpectedDelivery: null,
      EditionNote: "Widebody Aero",
      PreOrderDeadline: null,
      Stock: 10, StockBox: 5, StockCard: 5,
      ImageUrl: "/api/images/42",
      CardImageUrl: "/api/images/65",
      Images: ["/api/images/42","/api/images/43","/api/images/44","/api/images/65"],
      Description: "Lamborghini Countach LB-WORKS RED 2024 Tokyo Auto Salon. Lamborghini Countach LB-WORKS RED 2024 Tokyo Auto Salon",
      Status: "in_stock", IsFeatured: 0, IsNew: 0,
      soldCount: 0, soldBox: 0, soldCard: 0
    },
    {
      id: 52, ProductId: 52, Sku: "MGT1185", CarNumber: "1185",
      Name: "Nissan LB-Super Silhouette S15 SILVIA #555 Team MINI GT Liberty Walk 2025 Formula Drift Halloween Special",
      Slug: "nissan-lb-super-silhouette-s15-silvia-555-team-mini-gt-liberty-walk-2025-formula-drift-halloween-special",
      CategoryId: 1, CategorySlug: "liberty-walk", CategoryName: "Liberty Walk LBWK",
      Brand: "MINI GT", Scale: "1:64", PackagingType: "both",
      PriceBox: 240000, PriceCard: 320000, DiscountPercent: 15,
      Price: 204000, OldPrice: 240000,
      DepositAmount: 0, DepositPercent: 0,
      ExpectedDelivery: null,
      EditionNote: "Box & Blister",
      PreOrderDeadline: null,
      Stock: 9, StockBox: 4, StockCard: 5,
      ImageUrl: "/api/images/45",
      CardImageUrl: "/api/images/48",
      Images: ["/api/images/45","/api/images/46","/api/images/47","/api/images/48"],
      Description: "Nissan LB-Super Silhouette S15 SILVIA #555 Team MINI GT Liberty Walk 2025 Formula Drift Halloween Special",
      Status: "in_stock", IsFeatured: 1, IsNew: 1,
      soldCount: 3, soldBox: 0, soldCard: 3
    },
    {
      id: 55, ProductId: 55, Sku: "MGT0618", CarNumber: "618",
      Name: "Nissan S15 Silvia LB-Super Silhouette #23 2022 Goodwood Festival of Speed Limited Edition",
      Slug: "nissan-s15-silvia-lb-super-silhouette-23-2022-goodwood-festival-of-speed-limited-edition",
      CategoryId: 1, CategorySlug: "liberty-walk", CategoryName: "Liberty Walk LBWK",
      Brand: "MINI GT", Scale: "1:64", PackagingType: "both",
      PriceBox: 550000, PriceCard: 788888, DiscountPercent: 10,
      Price: 495000, OldPrice: 550000,
      DepositAmount: 0, DepositPercent: 0,
      ExpectedDelivery: null,
      EditionNote: "",
      PreOrderDeadline: null,
      Stock: 20, StockBox: 10, StockCard: 10,
      ImageUrl: "/api/images/60",
      CardImageUrl: "/api/images/61",
      Images: ["/api/images/60","/api/images/61"],
      Description: "True Scale Miniatures Model Car Compatible with Nissan S15 Silvia LB-Super Silhouette #23 2022 Goodwood Festival of Speed Limited Edition 1/64 Diecast Model Car MGT00618",
      Status: "in_stock", IsFeatured: 1, IsNew: 1,
      soldCount: 0, soldBox: 0, soldCard: 0
    },
    {
      id: 56, ProductId: 56, Sku: "MGT01391", CarNumber: "01391",
      Name: "Mini GT - Toyota Vellfire 40 KUHL Metallic Pink 2025",
      Slug: "mini-gt-toyota-vellfire-40-kuhl-metallic-pink-2025",
      CategoryId: 6, CategorySlug: "minigt", CategoryName: "MiniGT",
      Brand: "MINI GT", Scale: "1:64", PackagingType: "box_only",
      PriceBox: 350000, PriceCard: 350000, DiscountPercent: 0,
      Price: 350000, OldPrice: null,
      DepositAmount: 105000, DepositPercent: 30,
      ExpectedDelivery: "Tháng 03/2027 (Có thể trễ hơn dự kiến)",
      EditionNote: "Bản Độ Thân Rộng KUHL Metallic Pink",
      PreOrderDeadline: null,
      Stock: 10, StockBox: 10, StockCard: 0,
      ImageUrl: "/api/images/71",
      CardImageUrl: null,
      Images: ["/api/images/71","/api/images/72"],
      Description: "Mô hình xe độ Toyota Vellfire 40 KUHL Metallic Pink màu hồng cánh sen chính hãng MINI GT 1:64",
      Status: "pre_order", IsFeatured: 1, IsNew: 1,
      soldCount: 0, soldBox: 0, soldCard: 0
    },
    {
      id: 57, ProductId: 57, Sku: "MGT01392", CarNumber: "1392",
      Name: "(PRE-ORDER) Mini GT 1:64 Scania 770S Hooklift Flatbed Orange",
      Slug: "pre-order-mini-gt-1-64-scania-770s-hooklift-flatbed-orange",
      CategoryId: 6, CategorySlug: "minigt", CategoryName: "MiniGT",
      Brand: "MINI GT", Scale: "1:64", PackagingType: "box_only",
      PriceBox: 2399999, PriceCard: 2399999, DiscountPercent: 0,
      Price: 2399999, OldPrice: null,
      DepositAmount: 720000, DepositPercent: 30,
      ExpectedDelivery: "Tháng 04/2027 (Có thể trễ hơn dự kiến)",
      EditionNote: "Xe Đầu Kéo Cẩu Sàn Trượt B8x4NA",
      PreOrderDeadline: null,
      Stock: 5, StockBox: 5, StockCard: 0,
      ImageUrl: "/api/images/73",
      CardImageUrl: null,
      Images: ["/api/images/73","/api/images/74","/api/images/75","/api/images/76","/api/images/77"],
      Description: "Mô hình xe tải chở hàng cẩu sàn trượt Scania 770S B8x4NA Hooklift Flatbed màu cam Orange chính hãng MINI GT 1:64",
      Status: "pre_order", IsFeatured: 1, IsNew: 1,
      soldCount: 0, soldBox: 0, soldCard: 0
    },
    {
      id: 58, ProductId: 58, Sku: "MGT01393", CarNumber: "1393",
      Name: "(Preorder) Mini GT 1:64 Lotus 78 #5 Mario Andretti 1977 US GP West Winner",
      Slug: "preorder-mini-gt-1-64-lotus-78-5-mario-andretti-1977-us-gp-west-winner",
      CategoryId: 2, CategorySlug: "f1-racing", CategoryName: "Formula 1 Racing",
      Brand: "MINI GT", Scale: "1:64", PackagingType: "box_only",
      PriceBox: 350000, PriceCard: 350000, DiscountPercent: 0,
      Price: 350000, OldPrice: null,
      DepositAmount: 105000, DepositPercent: 30,
      ExpectedDelivery: "Tháng 04/2027 (Có thể trễ hơn dự kiến)",
      EditionNote: "Huyền Thoại F1 US GP West Winner",
      PreOrderDeadline: null,
      Stock: 4, StockBox: 4, StockCard: 0,
      ImageUrl: "/api/images/78",
      CardImageUrl: null,
      Images: ["/api/images/78","/api/images/79"],
      Description: "Mô hình xe đua F1 Team Lotus 78 #5 Mario Andretti bản Winner vô địch 1977 US GP West chính hãng MINI GT 1:64",
      Status: "pre_order", IsFeatured: 0, IsNew: 0,
      soldCount: 7, soldBox: 7, soldCard: 0
    },
    {
      id: 59, ProductId: 59, Sku: "MGT01394", CarNumber: "1394",
      Name: "[Preorder] Mini GT 1:64 Lamborghini Temerario Viola Pasifae",
      Slug: "preorder-mini-gt-1-64-lamborghini-temerario-viola-pasifae",
      CategoryId: 6, CategorySlug: "minigt", CategoryName: "MiniGT",
      Brand: "MINI GT", Scale: "1:64", PackagingType: "box_only",
      PriceBox: 350000, PriceCard: 350000, DiscountPercent: 0,
      Price: 350000, OldPrice: null,
      DepositAmount: 105000, DepositPercent: 30,
      ExpectedDelivery: "Tháng 05/2027 (Có thể trễ hơn dự kiến)",
      EditionNote: "Siêu Xe Hybrid V8 Viola Pasifae",
      PreOrderDeadline: null,
      Stock: 3, StockBox: 3, StockCard: 0,
      ImageUrl: "/api/images/80",
      CardImageUrl: null,
      Images: ["/api/images/80","/api/images/81"],
      Description: "Mô hình siêu xe hybrid Lamborghini Temerario màu tím Viola Pasifae chính hãng MINI GT 1:64",
      Status: "pre_order", IsFeatured: 1, IsNew: 0,
      soldCount: 3, soldBox: 3, soldCard: 0
    },
    {
      id: 60, ProductId: 60, Sku: "MGT01395", CarNumber: "1395",
      Name: "[Preorder] Mini GT 1:64 Bugatti EB110 GT Azzurro Metallizzato Mondial de l’Automobile 1992",
      Slug: "preorder-mini-gt-1-64-bugatti-eb110-gt-azzurro-metallizzato-mondial-de-l-automobile-1992",
      CategoryId: 6, CategorySlug: "minigt", CategoryName: "MiniGT",
      Brand: "MINI GT", Scale: "1:64", PackagingType: "box_only",
      PriceBox: 320000, PriceCard: 320000, DiscountPercent: 0,
      Price: 320000, OldPrice: null,
      DepositAmount: 96000, DepositPercent: 30,
      ExpectedDelivery: "Tháng 04/2027 (Có thể trễ hơn dự kiến)",
      EditionNote: "Triển lãm Mondial de l'Automobile 1992",
      PreOrderDeadline: null,
      Stock: 6, StockBox: 6, StockCard: 0,
      ImageUrl: "/api/images/82",
      CardImageUrl: null,
      Images: ["/api/images/82","/api/images/83"],
      Description: "Mô hình siêu xe Bugatti EB110 GT màu xanh Azzurro Metallizzato triển lãm Mondial de l Automobile 1992 chính hãng MINI GT 1:64",
      Status: "pre_order", IsFeatured: 0, IsNew: 0,
      soldCount: 0, soldBox: 0, soldCard: 0
    }
  ];

  const resolveImageUrlForClient = (rawUrl) => {
    let url = String(rawUrl || '').trim();
    if (!url || url === 'null' || url === 'undefined') return '';

    // Khớp tất cả dạng /api/images/:id, api/images/:id, /images/:id, images/:id hoặc url tuyệt đối chứa /images/:id
    const apiMatch = url.match(/^(?:https?:\/\/[^\/]+(?::\d+)?)?\/?(?:api\/)?images\/(\d+)(?:\?.*)?$/i);
    if (apiMatch) {
      const imgId = apiMatch[1];
      // Nếu chạy trên Vercel / Production web:
      if (!isLocalEnvironment()) {
        return `/api/images/${imgId}`;
      }
      // Nếu đang mở trực tiếp trên chính cổng của Backend Node (5000):
      if (global.location && String(global.location.port) === '5000') {
        return `/api/images/${imgId}`;
      }
      // Khi mở qua Live Server (5500, 5501...), file:// hoặc LAN:
      // Live Server là máy chủ file tĩnh, không có route /api/images/:id -> trỏ thẳng Backend Cloud Vercel để tránh lỗi 404
      const isLiveServer = global.location && ['5500', '5501', '5502', '5503', '5504', '5505'].includes(String(global.location.port));
      if (isLiveServer || localServerOffline) {
        return `${CLOUD_BACKEND_URL.replace(/\/+$/, '')}/api/images/${imgId}`;
      }
      const host = (API_BASE && !localServerOffline)
        ? API_BASE.replace(/\/+$/, '')
        : CLOUD_BACKEND_URL.replace(/\/+$/, '');
      return `${host}/api/images/${imgId}`;
    }

    // Nếu ảnh là URL localhost nhưng đang chạy trên môi trường không phải local -> chuyển thành tương đối
    if (/^https?:\/\/(?:127\.0\.0\.1|localhost):5000\//i.test(url)) {
      if (!isLocalEnvironment()) {
        return url.replace(/^https?:\/\/[^\/]+/, '');
      }
    }

    if (url.startsWith('/') && API_BASE && !localServerOffline && (url.startsWith('/api/') || url.startsWith('/images/'))) {
      if (isLocalEnvironment()) {
        return `${API_BASE.replace(/\/+$/, '')}${url}`;
      }
      return url;
    }

    return url;
  };

  const computeOfflineSoldStatsMap = () => {
    const map = {};
    try {
      const orders = typeof getSharedOrders === 'function' ? getSharedOrders() : [];
      for (const o of orders) {
        const st = String(o.status || o.Status || '').toUpperCase();
        const pst = String(o.paymentStatus || o.PaymentStatus || '').toUpperCase();
        if (st === 'CANCELLED' || pst === 'REFUNDED') continue;
        const items = Array.isArray(o.items) ? o.items : [];
        for (const it of items) {
          const pid = Number(it.productId || it.ProductId || 0);
          if (!pid) continue;
          const qty = Math.max(0, parseInt(it.quantity ?? it.Quantity ?? 0, 10) || 0);
          if (!qty) continue;
          if (!map[pid]) map[pid] = { soldCount: 0, soldBox: 0, soldCard: 0 };
          map[pid].soldCount += qty;
          const pack = String(it.packagingOption || it.PackagingOption || it.packType || 'box').toLowerCase();
          if (pack.includes('card')) map[pid].soldCard += qty;
          else map[pid].soldBox += qty;
        }
      }
    } catch (_) {}
    return map;
  };

  // Hàm chuẩn hóa sản phẩm: tính toán trực tiếp giá sau giảm từ % giảm giá cho cả Box và Card
  const normalizeProductObject = (raw) => {
    if (!raw || typeof raw !== 'object') return raw;
    const id = Number(raw.id || raw.ProductId || Date.now());
    const sku = String(raw.sku || raw.Sku || `MGT${id}`).trim();
    const name = String(raw.name || raw.Name || 'Mô hình MINI GT 1:64').trim();
    const catId = Number(raw.categoryId || raw.CategoryId || (raw.category && raw.category.id) || 1);
    const rawExtraCats = raw.categoryIds || raw.CategoryIds || raw.extraCategoryIds || raw.ExtraCategoryIds || (raw.category && raw.category.ids) || null;
    const categoryIds = [catId];
    const pushCatId = (v) => {
      const n = parseInt(v, 10);
      if (!Number.isNaN(n) && n > 0 && !categoryIds.includes(n)) categoryIds.push(n);
    };
    if (Array.isArray(rawExtraCats)) {
      rawExtraCats.forEach(pushCatId);
    } else if (typeof rawExtraCats === 'string' && rawExtraCats.trim()) {
      try {
        const parsed = JSON.parse(rawExtraCats);
        if (Array.isArray(parsed)) parsed.forEach(pushCatId);
        else pushCatId(parsed);
      } catch (_) {
        rawExtraCats.split(',').forEach(s => pushCatId(s.trim()));
      }
    }
    const allCats = (typeof getSharedCategories === 'function') ? getSharedCategories() : [];
    const resolveCatInfoById = (cid) => {
      const found = allCats.find(c => Number(c.id || c.CategoryId) === Number(cid)) || CATEGORY_MAP[cid];
      if (found) {
        return {
          id: Number(found.id || found.CategoryId || cid),
          name: found.name || found.Name || `Danh mục #${cid}`,
          slug: found.slug || found.Slug || `cat-${cid}`
        };
      }
      return { id: Number(cid), name: `Danh mục #${cid}`, slug: `cat-${cid}` };
    };
    const categoriesList = categoryIds.map(resolveCatInfoById);
    const foundCat = allCats.find(c => Number(c.id || c.CategoryId) === catId || (c.slug || c.Slug) === String(raw.CategorySlug || raw.categorySlug || '')) || CATEGORY_MAP[catId];
    const catInfo = foundCat ? {
      id: Number(foundCat.id || foundCat.CategoryId || catId),
      ids: categoryIds,
      name: foundCat.name || foundCat.Name || raw.CategoryName || 'MINI GT 1:64',
      slug: foundCat.slug || foundCat.Slug || raw.CategorySlug || 'minigt'
    } : {
      id: catId,
      ids: categoryIds,
      name: raw.CategoryName || (raw.category && raw.category.name) || 'MINI GT 1:64',
      slug: raw.CategorySlug || (raw.category && raw.category.slug) || 'minigt'
    };

    const packagingType = raw.packagingType || raw.PackagingType || 'both';

    // Giá gốc Bản Box (Hộp giấy)
    const rawBoxVal = raw.priceBox ?? raw.PriceBox ?? raw.basePriceBox ?? raw.oldPrice ?? raw.OldPrice ?? raw.price ?? raw.Price ?? 320000;
    const basePriceBox = Math.max(50000, Number(rawBoxVal));

    // Giá gốc Bản Card (Vỉ Blister)
    let basePriceCard;
    if (packagingType === 'box_only') {
      basePriceCard = basePriceBox;
    } else if (packagingType === 'card_only') {
      const rawCardVal = raw.priceCard ?? raw.PriceCard ?? raw.basePriceCard ?? raw.price ?? raw.Price;
      basePriceCard = rawCardVal != null ? Number(rawCardVal) : basePriceBox;
    } else {
      const rawCardVal = raw.priceCard ?? raw.PriceCard ?? raw.basePriceCard;
      basePriceCard = (rawCardVal != null && Number(rawCardVal) > 0) ? Number(rawCardVal) : basePriceBox;
    }

    // % giảm giá trực tiếp
    const discountPercent = Math.max(0, Math.min(80, Number(raw.discountPercent ?? raw.DiscountPercent ?? 0)));

    // Giá sau giảm làm tròn đến 1.000đ
    const finalPriceBox = discountPercent > 0
      ? Math.round(((basePriceBox * (100 - discountPercent)) / 100) / 1000) * 1000
      : (raw.finalPriceBox ?? raw.FinalPriceBox ?? (raw.price && !raw.oldPrice ? Number(raw.price) : basePriceBox));
    const finalPriceCard = discountPercent > 0
      ? Math.round(((basePriceCard * (100 - discountPercent)) / 100) / 1000) * 1000
      : (raw.finalPriceCard ?? raw.FinalPriceCard ?? basePriceCard);

    const defaultIsCard = packagingType === 'card_only';
    const effectivePrice = defaultIsCard ? finalPriceCard : finalPriceBox;
    const effectiveOldPrice = discountPercent > 0 ? (defaultIsCard ? basePriceCard : basePriceBox) : (raw.oldPrice ?? raw.OldPrice ?? null);

    const rawStock = Number(raw.stock ?? raw.Stock ?? 0);
    const rawB = raw.stockBox ?? raw.StockBox ?? raw.stockbox;
    const rawC = raw.stockCard ?? raw.StockCard ?? raw.stockcard;
    let stockBox = rawB != null ? Math.max(0, Number(rawB)) : (packagingType === 'card_only' ? 0 : Math.ceil(rawStock / 2));
    let stockCard = rawC != null ? Math.max(0, Number(rawC)) : (packagingType === 'box_only' ? 0 : Math.floor(rawStock / 2));
    if (packagingType === 'box_only') stockCard = 0;
    if (packagingType === 'card_only') stockBox = 0;
    let stock = (rawB != null || rawC != null) ? (stockBox + stockCard) : rawStock;

    let status = String(raw.status || raw.Status || 'in_stock').toLowerCase();
    const isPreOrder = status === 'pre_order';
    if (stock <= 0 && !isPreOrder) status = 'sold_out';

    const hasBox = packagingType !== 'card_only' && (isPreOrder || stockBox > 0);
    const hasCard = packagingType !== 'box_only' && (isPreOrder || stockCard > 0);

    let rawImgInput = raw.image || raw.imageUrl || raw.ImageUrl || '';
    let rawImagesArr = [];
    if (Array.isArray(raw.images)) rawImagesArr = raw.images;
    else if (Array.isArray(raw.Images)) rawImagesArr = raw.Images;
    else if (typeof raw.images === 'string' && raw.images.trim()) {
      try {
        const parsed = JSON.parse(raw.images);
        if (Array.isArray(parsed)) rawImagesArr = parsed;
      } catch (_) {
        rawImagesArr = [raw.images];
      }
    }

    const cleanedImages = rawImagesArr
      .map(u => resolveImageUrlForClient(u))
      .filter(Boolean);

    let image = resolveImageUrlForClient(rawImgInput) || cleanedImages[0] || 'image/hero-banner.jpg';
    let images;
    if (!cleanedImages.length) {
      images = [image];
    } else if (cleanedImages[0] === image) {
      images = cleanedImages;
    } else {
      const rest = cleanedImages.filter((u, idx) => !(idx === 0 && u === image));
      images = [image, ...rest];
    }
    image = images[0] || image;

    const rawCardImgInput = raw.cardImageUrl ?? raw.CardImageUrl ?? raw.cardimageurl ?? null;
    const cardImageUrl = rawCardImgInput ? resolveImageUrlForClient(rawCardImgInput) : null;
    if (cardImageUrl && !images.includes(cardImageUrl)) {
      images.push(cardImageUrl);
    }

    const rawSoldVal = raw.soldCount ?? raw.SoldCount ?? raw.unitsSold ?? raw.UnitsSold;
    const soldCount = rawSoldVal !== undefined && rawSoldVal !== null
      ? Math.max(0, parseInt(rawSoldVal, 10) || 0)
      : 0;
    const soldBox = Math.max(0, parseInt(raw.soldBox ?? raw.SoldBox ?? 0, 10) || 0);
    const soldCard = Math.max(0, parseInt(raw.soldCard ?? raw.SoldCard ?? 0, 10) || 0);

    let depositPercent = Math.max(0, Math.min(100, Number(raw.depositPercent ?? raw.DepositPercent ?? 0)));
    let depositAmount = Number(raw.depositAmount ?? raw.DepositAmount ?? 0);
    if (status === 'pre_order') {
      if (depositPercent <= 0 && depositAmount > 0 && effectivePrice > 0) {
        depositPercent = Math.min(100, Math.max(10, Math.round((depositAmount / effectivePrice) * 100)));
      } else if (depositPercent <= 0) {
        depositPercent = 30;
      }
      if (depositAmount <= 0) {
        depositAmount = Math.round(((effectivePrice * depositPercent) / 100) / 1000) * 1000;
      }
    } else {
      depositPercent = 0;
      depositAmount = 0;
    }
    const expectedDelivery = raw.expectedDelivery ?? raw.ExpectedDelivery ?? null;
    const editionNote = raw.editionNote ?? raw.EditionNote ?? '';
    const preOrderDeadline = raw.preOrderDeadline ?? raw.PreOrderDeadline ?? null;
    const brand = raw.brand || raw.Brand || 'MINI GT';
    const scale = raw.scale || raw.Scale || '1:64';
    const description = raw.description || raw.Description || '';
    const isFeatured = Boolean(raw.isFeatured ?? raw.IsFeatured);
    const isNew = Boolean(raw.isNew ?? raw.IsNew);
    const rawDisplayOrder = raw.displayOrder ?? raw.DisplayOrder ?? raw.display_order;
    const displayOrder = (rawDisplayOrder !== undefined && rawDisplayOrder !== null && rawDisplayOrder !== '' && Number.isFinite(Number(rawDisplayOrder)))
      ? Number(rawDisplayOrder)
      : null;
    const ribbonLabel = String(raw.ribbonLabel ?? raw.ribbon_label ?? raw.RibbonLabel ?? '').trim().slice(0, 40);
    const ribbonColor = String(raw.ribbonColor ?? raw.ribbon_color ?? raw.RibbonColor ?? '').trim().slice(0, 30);
    const brandLogoKey = String(raw.brandLogoKey ?? raw.brand_logo_key ?? raw.BrandLogoKey ?? '').trim().slice(0, 500);
    let rawSpecs = raw.specAttributes ?? raw.spec_attributes ?? raw.SpecAttributes ?? [];
    if (typeof rawSpecs === 'string' && rawSpecs.trim()) {
      try { rawSpecs = JSON.parse(rawSpecs); } catch (_) { rawSpecs = []; }
    }
    const specAttributes = (Array.isArray(rawSpecs) ? rawSpecs : [])
      .filter(it => it && typeof it === 'object')
      .map(it => ({
        label: String(it.label ?? it.name ?? '').trim().slice(0, 60),
        value: String(it.value ?? it.val ?? '').trim().slice(0, 160)
      }))
      .filter(it => it.label || it.value)
      .slice(0, 20);
    const carNumber = raw.carNumber || raw.CarNumber || sku.replace(/\D/g, '').replace(/^0+/, '') || '64';

    const normalized = {
      id,
      ProductId: id,
      sku,
      Sku: sku,
      carNumber,
      CarNumber: carNumber,
      name,
      Name: name,
      slug: raw.slug || raw.Slug || '',
      Slug: raw.slug || raw.Slug || '',
      categoryId: catInfo.id,
      CategoryId: catInfo.id,
      categoryIds,
      CategoryIds: categoryIds,
      ExtraCategoryIds: JSON.stringify(categoryIds),
      categories: categoriesList,
      Categories: categoriesList,
      CategorySlug: catInfo.slug,
      CategoryName: catInfo.name,
      category: catInfo,
      brand,
      Brand: brand,
      scale,
      Scale: scale,
      packagingType,
      PackagingType: packagingType,
      priceBox: basePriceBox,
      PriceBox: basePriceBox,
      priceCard: basePriceCard,
      PriceCard: basePriceCard,
      discountPercent,
      DiscountPercent: discountPercent,
      hasDiscount: discountPercent > 0,
      HasDiscount: discountPercent > 0,
      finalPriceBox,
      FinalPriceBox: finalPriceBox,
      finalPriceCard,
      FinalPriceCard: finalPriceCard,
      price: effectivePrice,
      Price: effectivePrice,
      oldPrice: effectiveOldPrice,
      OldPrice: effectiveOldPrice,
      depositPercent,
      DepositPercent: depositPercent,
      depositAmount,
      DepositAmount: depositAmount,
      expectedDelivery,
      ExpectedDelivery: expectedDelivery,
      editionNote,
      EditionNote: editionNote,
      ribbonLabel,
      ribbon_label: ribbonLabel,
      ribbonColor,
      ribbon_color: ribbonColor,
      brandLogoKey,
      brand_logo_key: brandLogoKey,
      specAttributes,
      spec_attributes: specAttributes,
      preOrderDeadline,
      PreOrderDeadline: preOrderDeadline,
      stockBox,
      StockBox: stockBox,
      stockbox: stockBox,
      stockCard,
      StockCard: stockCard,
      stockcard: stockCard,
      hasBox,
      HasBox: hasBox,
      hasCard,
      HasCard: hasCard,
      stock,
      Stock: stock,
      status,
      Status: status,
      image,
      imageUrl: image,
      ImageUrl: image,
      cardImageUrl,
      CardImageUrl: cardImageUrl,
      images,
      Images: images,
      description,
      Description: description,
      isFeatured,
      IsFeatured: isFeatured ? 1 : 0,
      isNew,
      IsNew: isNew ? 1 : 0,
      displayOrder,
      DisplayOrder: displayOrder,
      soldCount,
      SoldCount: soldCount,
      soldBox,
      SoldBox: soldBox,
      soldCard,
      SoldCard: soldCard
    };

    if (Array.isArray(raw.reviews)) normalized.reviews = raw.reviews;
    if (raw.ratingAvg !== undefined) normalized.ratingAvg = Number(raw.ratingAvg || 0);
    if (raw.reviewCount !== undefined) normalized.reviewCount = Number(raw.reviewCount || 0);
    if (Array.isArray(raw.related)) {
      normalized.related = raw.related.map(r => (r && r.id && r.images) ? r : normalizeProductObject(r));
    }
    return normalized;
  };

  const getSharedProducts = () => {
    try {
      const raw = localStorage.getItem(SHARED_PRODUCTS_KEY) || localStorage.getItem('minigt_products_catalog_v4_canonical');
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed) && parsed.length > 0) {
          const healed = parsed.map(p => {
            const pid = Number(p.id || p.ProductId);
            if (pid === 13 && String(p.ImageUrl || p.imageUrl || p.image).includes('Lambo')) {
              p.ImageUrl = 'image/Poprace_Skyline.webp';
              p.imageUrl = 'image/Poprace_Skyline.webp';
              p.image = 'image/Poprace_Skyline.webp';
            } else if (pid === 14 && String(p.ImageUrl || p.imageUrl || p.image).includes('Ultraman')) {
              p.ImageUrl = 'image/Toyota_Yaris_TrendsHobby.webp';
              p.imageUrl = 'image/Toyota_Yaris_TrendsHobby.webp';
              p.image = 'image/Toyota_Yaris_TrendsHobby.webp';
            }
            // Sửa lỗi danh mục LBWK bị gán nhầm cho Vellfire KUHL, Scania, Temerario, Bugatti trong LocalStorage cũ
            if (pid === 56 || pid === 57 || pid === 59 || pid === 60) {
              if (p.CategoryId === 1 || p.categoryId === 1 || p.CategorySlug === 'liberty-walk' || p.categorySlug === 'liberty-walk') {
                p.CategoryId = 6;
                p.categoryId = 6;
                p.CategorySlug = 'minigt';
                p.categorySlug = 'minigt';
                p.CategoryName = 'MiniGT';
                p.categoryName = 'MiniGT';
              }
            }
            // Chuẩn hóa Lotus 78 #5 Mario Andretti về đúng danh mục Formula 1 Racing
            if (pid === 58) {
              p.CategoryId = 2;
              p.categoryId = 2;
              p.CategorySlug = 'f1-racing';
              p.categorySlug = 'f1-racing';
              p.CategoryName = 'Formula 1 Racing';
              p.categoryName = 'Formula 1 Racing';
            }
            // Chuẩn hóa Red Bull RB18 Max Verstappen về đúng Formula 1 Racing
            if (pid === 4) {
              p.CategoryId = 2;
              p.categoryId = 2;
              p.CategorySlug = 'f1-racing';
              p.categorySlug = 'f1-racing';
              p.CategoryName = 'Formula 1 Racing';
              p.categoryName = 'Formula 1 Racing';
            }
            // Khắc phục triệt để chuỗi 'undefined' ở CategorySlug/CategoryName
            if (p.CategorySlug === 'undefined' || p.categorySlug === 'undefined') {
              const catMap = { 1: { s: 'liberty-walk', n: 'Liberty Walk LBWK' }, 2: { s: 'f1-racing', n: 'Formula 1 Racing' }, 3: { s: 'gt-racing', n: 'IMSA & GT3 Racing' }, 4: { s: 'box-sets', n: 'Box Sets & Combo' }, 5: { s: 'partner', n: 'Pop Race & Secret Chase' }, 6: { s: 'minigt', n: 'MiniGT' } };
              const cInfo = catMap[p.CategoryId || p.categoryId] || { s: 'minigt', n: 'MiniGT' };
              p.CategorySlug = cInfo.s;
              p.categorySlug = cInfo.s;
              p.CategoryName = cInfo.n;
              p.categoryName = cInfo.n;
            }
            return normalizeProductObject(p);
          });
          localStorage.setItem(SHARED_PRODUCTS_KEY, JSON.stringify(healed));
          return healed;
        }
      }
    } catch (e) {}
    const seeded = DEFAULT_CATALOG_PRODUCTS.map(normalizeProductObject);
    try {
      localStorage.setItem(SHARED_PRODUCTS_KEY, JSON.stringify(seeded));
    } catch (e) {}
    return seeded;
  };

  const saveSharedProducts = (products) => {
    try {
      const normalized = products.map(normalizeProductObject);
      localStorage.setItem(SHARED_PRODUCTS_KEY, JSON.stringify(normalized));
      return normalized;
    } catch (e) {
      return products;
    }
  };

  // =====================================================================
  // BỘ ĐỒNG BỘ ĐƠN HÀNG SHARED LOCALSTORAGE & REALTIME EVENT
  // =====================================================================
  const DEFAULT_INITIAL_ORDERS = [
    {
      id: 101,
      code: 'MGT-20261019-9801',
      fullName: 'Trần Minh Quân',
      phone: '0912345678',
      email: 'minhquan.collector@gmail.com',
      address: '38/2 Võ Thị Sáu, P. Quang Vinh, TP. Biên Hòa, Đồng Nai',
      addressType: 'NEW',
      addressTypeLabel: 'Địa chỉ MỚI (Sau sáp nhập)',
      oldAddressNote: 'Phường Hòa Bình cũ đã sáp nhập vào P. Quang Vinh',
      newAddressEquivalent: '38/2 Võ Thị Sáu, P. Quang Vinh, TP. Biên Hòa, Đồng Nai',
      city: 'Đồng Nai',
      district: 'TP. Biên Hòa',
      paymentMethod: 'DEPOSIT',
      paymentStatus: 'PARTIALLY_PAID',
      status: 'CONFIRMED',
      hasPreOrder: true,
      preOrderExpected: 'Tháng 11/2026',
      subtotal: 760000,
      shippingFee: 11000,
      totalAmount: 771000,
      depositAmount: 228000,
      createdAt: new Date(Date.now() - 3600000 * 2).toISOString(),
      items: [
        {
          productId: 1,
          sku: 'MGT00780',
          name: 'LB★WORKS Nissan GT-R R35 Type 2 Magic Purple (Pre-Order 2026)',
          productName: 'LB★WORKS Nissan GT-R R35 Type 2 Magic Purple (Pre-Order 2026)',
          ProductName: 'LB★WORKS Nissan GT-R R35 Type 2 Magic Purple (Pre-Order 2026)',
          packagingOption: 'box',
          packagingLabel: 'Bản Box (Hộp giấy)',
          unitPrice: 380000,
          quantity: 2,
          lineTotal: 760000,
          productImage: 'image/Minigt_s15chop_lbwk.jpg',
          imageUrl: 'image/Minigt_s15chop_lbwk.jpg',
          ImageUrl: 'image/Minigt_s15chop_lbwk.jpg',
          image: 'image/Minigt_s15chop_lbwk.jpg',
          isPreOrder: true
        }
      ]
    },
    {
      id: 102,
      code: 'MGT-20261019-8722',
      fullName: 'Lê Hoàng Long',
      phone: '0988776655',
      email: 'hoanglong.diecast@gmail.com',
      address: '15 Cách Mạng Tháng 8, P. Thanh Bình, TP. Biên Hòa, Đồng Nai',
      addressType: 'OLD',
      addressTypeLabel: 'Địa chỉ CŨ (Trước sáp nhập)',
      oldAddressNote: 'P. Thanh Bình cũ ➔ nay thuộc P. Quyết Thắng mới',
      newAddressEquivalent: '15 Cách Mạng Tháng 8, P. Quyết Thắng, TP. Biên Hòa, Đồng Nai',
      city: 'Đồng Nai',
      district: 'TP. Biên Hòa',
      paymentMethod: 'DEPOSIT',
      paymentStatus: 'UNPAID',
      status: 'PENDING',
      hasPreOrder: true,
      preOrderExpected: 'Tháng 11/2026',
      subtotal: 440000,
      shippingFee: 11000,
      totalAmount: 451000,
      depositAmount: 132000,
      createdAt: new Date(Date.now() - 3600000 * 5).toISOString(),
      items: [
        {
          productId: 8,
          sku: 'MGT00782',
          name: 'Porsche 911 GT3 R Rexy #80 AO Racing 2024 IMSA (Pre-Order)',
          productName: 'Porsche 911 GT3 R Rexy #80 AO Racing 2024 IMSA (Pre-Order)',
          ProductName: 'Porsche 911 GT3 R Rexy #80 AO Racing 2024 IMSA (Pre-Order)',
          packagingOption: 'card',
          packagingLabel: 'Bản Card (Vỉ Blister)',
          unitPrice: 440000,
          quantity: 1,
          lineTotal: 440000,
          productImage: 'image/rexy.jpg',
          imageUrl: 'image/rexy.jpg',
          ImageUrl: 'image/rexy.jpg',
          image: 'image/rexy.jpg',
          isPreOrder: true
        }
      ]
    },
    {
      id: 103,
      code: 'MGT-20261019-7611',
      fullName: 'Nguyễn Văn Hùng',
      phone: '0903112233',
      email: 'hungnguyen.diecast@gmail.com',
      address: '124 Bùi Thị Xuân, P. Võ Thị Sáu, Quận 3, TP. Hồ Chí Minh',
      addressType: 'NEW',
      addressTypeLabel: 'Địa chỉ MỚI (Sau sáp nhập)',
      oldAddressNote: 'Trước sáp nhập là Phường 7, Quận 3',
      newAddressEquivalent: '124 Bùi Thị Xuân, P. Võ Thị Sáu, Quận 3, TP. Hồ Chí Minh',
      city: 'TP. Hồ Chí Minh',
      district: 'Quận 3',
      paymentMethod: 'COD',
      paymentStatus: 'UNPAID',
      status: 'SHIPPING',
      trackingCode: 'SPX840192830VN',
      trackingCarrier: 'SPX Express',
      hasPreOrder: false,
      subtotal: 350000,
      shippingFee: 11000,
      totalAmount: 361000,
      depositAmount: 0,
      createdAt: new Date(Date.now() - 3600000 * 24).toISOString(),
      items: [
        {
          productId: 5,
          sku: 'MGT01055',
          name: 'LB★WORKS Lamborghini Huracán GT Widebody Light Blue',
          productName: 'LB★WORKS Lamborghini Huracán GT Widebody Light Blue',
          ProductName: 'LB★WORKS Lamborghini Huracán GT Widebody Light Blue',
          packagingOption: 'box',
          packagingLabel: 'Bản Box (Hộp giấy)',
          unitPrice: 350000,
          quantity: 1,
          lineTotal: 350000,
          productImage: 'image/mgt01055.webp',
          imageUrl: 'image/mgt01055.webp',
          ImageUrl: 'image/mgt01055.webp',
          image: 'image/mgt01055.webp',
          isPreOrder: false
        }
      ]
    }
  ];

  const getSharedOrders = () => {
    try {
      const raw = localStorage.getItem(SHARED_ORDERS_KEY);
      if (raw) {
        const list = JSON.parse(raw);
        if (Array.isArray(list) && list.length > 0) return list;
      }
      const seeded = DEFAULT_INITIAL_ORDERS.map(normalizeOrderObject);
      saveSharedOrders(seeded);
      return seeded;
    } catch (e) {
      return DEFAULT_INITIAL_ORDERS.map(normalizeOrderObject);
    }
  };

  const saveSharedOrders = (orders) => {
    try {
      localStorage.setItem(SHARED_ORDERS_KEY, JSON.stringify(orders.slice(0, 200)));
    } catch (e) {
      console.warn('Không thể lưu bộ đệm đơn hàng:', e);
    }
  };

  const getUserOrderCodesKey = () => {
    try {
      const u = getCurrentUser('');
      if (u) {
        const uKey = u.userId || u.id || u.email;
        if (uKey) return 'minigt_my_order_codes_' + uKey;
      }
    } catch (_) {}
    return 'minigt_my_order_codes_guest';
  };

  const getMyOrderCodes = () => {
    try {
      const key = getUserOrderCodesKey();
      const raw = localStorage.getItem(key);
      const arr = raw ? JSON.parse(raw) : [];
      return Array.isArray(arr) ? arr : [];
    } catch (e) {
      return [];
    }
  };

  const addMyOrderCode = (code) => {
    if (!code) return;
    try {
      const clean = String(code).trim().toUpperCase();
      const key = getUserOrderCodesKey();
      const codes = getMyOrderCodes();
      if (!codes.includes(clean)) {
        codes.unshift(clean);
        localStorage.setItem(key, JSON.stringify(codes.slice(0, 50)));
      }
    } catch (e) {}
  };

  const STATUS_LABELS = {
    PENDING: 'Chờ xác nhận',
    CONFIRMED: 'Admin đã duyệt đơn',
    PREPARING: 'Đang đóng gói bảo vệ Blister',
    SHIPPING: 'Đang giao hàng (SPX Express)',
    DELIVERED: 'Giao hàng thành công',
    CANCELLED: 'Đã hủy'
  };

  const PAYMENT_STATUS_LABELS = {
    UNPAID: 'Chưa thanh toán',
    PARTIALLY_PAID: 'Đã thu cọc',
    PAID: 'Đã thanh toán đủ',
    REFUND_PENDING: 'Chờ hoàn tiền',
    REFUNDED: 'Đã hoàn tiền'
  };

  const normalizeOrderObject = (ord) => {
    if (!ord || typeof ord !== 'object') return ord;
    const code = ord.code || ord.orderCode || ord.OrderCode || '';
    const status = String(ord.status || ord.Status || 'PENDING').toUpperCase();
    const paymentMethod = String(ord.paymentMethod || ord.PaymentMethod || 'COD').toUpperCase();
    const paymentStatus = String(ord.paymentStatus || ord.PaymentStatus || 'UNPAID').toUpperCase();
    const trackingCode = ord.trackingCode || ord.TrackingCode || null;
    const trackingCarrier = ord.trackingCarrier || ord.TrackingCarrier || 'SPX Express';
    const isApproved = ['CONFIRMED', 'PREPARING', 'SHIPPING', 'DELIVERED'].includes(status) || Boolean(trackingCode);
    const totalAmount = Number(ord.totalAmount ?? ord.TotalAmount ?? ord.total ?? ord.Total ?? 0);
    const shippingFee = Number(ord.shippingFee ?? ord.ShippingFee ?? 0);
    const subtotal = Number(ord.subtotal ?? ord.Subtotal ?? Math.max(0, totalAmount - shippingFee));
    const noteStr = String(ord.note ?? ord.Note ?? '');
    const protectorFee = Number(ord.protectorFee ?? (/PROTECT|BẢO VỆ|PVC\s*15K/i.test(noteStr) ? 15000 : 0));
    const productPayable = Number(ord.productPayable ?? Math.max(0, totalAmount - shippingFee));
    const discountAmount = Number(ord.discountAmount ?? Math.max(0, subtotal + protectorFee - productPayable));
    const rawDeposit = Number(ord.depositAmount ?? ord.totalDeposit ?? ord.DepositAmount ?? 0);
    const isPartialDeposit = paymentMethod === 'DEPOSIT' || (rawDeposit > 0 && rawDeposit < productPayable);
    const isFullTransfer = !isPartialDeposit && paymentMethod !== 'COD';
    const depositAmount = isPartialDeposit
      ? (rawDeposit > 0 && rawDeposit <= productPayable ? rawDeposit : Math.round(productPayable * 0.3))
      : 0;
    const qrTransferAmount = Number(ord.qrTransferAmount ?? (paymentMethod === 'COD' ? 0 : (isPartialDeposit ? depositAmount : productPayable)));
    const paidToShopAmount = Number(ord.paidToShopAmount ?? (
      paymentStatus === 'PAID'
        ? productPayable
        : ((paymentStatus === 'PARTIALLY_PAID' || paymentStatus === 'DEPOSIT_PAID') ? depositAmount : 0)
    ));
    const remainingProductAmount = Number(ord.remainingProductAmount ?? (
      (status === 'CANCELLED' || paymentStatus === 'PAID')
        ? 0
        : (isPartialDeposit ? Math.max(0, productPayable - depositAmount) : (paymentMethod === 'COD' ? productPayable : 0))
    ));
    const shippingPayableOnDelivery = Number(ord.shippingPayableOnDelivery ?? (
      (status === 'DELIVERED' || status === 'CANCELLED') ? 0 : shippingFee
    ));
    const payableOnDelivery = Number(ord.payableOnDelivery ?? (
      (status === 'DELIVERED' || status === 'CANCELLED') ? 0 : (remainingProductAmount + shippingPayableOnDelivery)
    ));
    const spxCodForShop = Number(ord.spxCodForShop ?? (
      (status === 'DELIVERED' || status === 'CANCELLED' || paymentStatus === 'PAID') ? 0 : remainingProductAmount
    ));
    const remainingAmount = payableOnDelivery;

    let approvalNotice = null;
    if (trackingCode) {
      approvalNotice = `Admin đã duyệt đơn & bàn giao cho ${trackingCarrier} — Mã vận đơn: ${trackingCode}`;
    } else if (isApproved) {
      approvalNotice = `Admin đã duyệt đơn hàng #${code}. Kiện hàng đang được đóng gói chống sốc chuẩn Collector!`;
    }

    const fullName = ord.fullName || ord.FullName || (ord.customer && ord.customer.fullName) || 'Khách hàng';
    const phone = ord.phone || ord.Phone || (ord.customer && ord.customer.phone) || '';
    const email = ord.email || ord.Email || (ord.customer && ord.customer.email) || '';
    const address = ord.address || ord.Address || (ord.shipping && ord.shipping.address) || (ord.customer && ord.customer.address) || '';
    const rawAddrType = ord.addressType ?? ord.AddressType ?? ord.address_type ?? (ord.isOldAddress ? 'old' : 'new');
    const isOldAddress = String(rawAddrType).trim().toLowerCase() === 'old';
    const addressType = isOldAddress ? 'old' : 'new';
    const addressTypeLabel = isOldAddress ? 'Địa chỉ CŨ (Trước sáp nhập)' : 'Địa chỉ MỚI (Sau sáp nhập)';
    const oldAddressNote = ord.oldAddressNote || ord.OldAddressNote || '';
    const newAddressEquivalent = ord.newAddressEquivalent || ord.NewAddressEquivalent || '';
    const provinceCode = ord.provinceCode ?? ord.ProvinceCode ?? ord.province_code ?? null;
    const provinceName = ord.provinceName ?? ord.ProvinceName ?? ord.province_name ?? ord.city ?? ord.City ?? (ord.shipping && ord.shipping.city) ?? (ord.customer && ord.customer.city) ?? '';
    const districtCode = isOldAddress ? (ord.districtCode ?? ord.DistrictCode ?? ord.district_code ?? null) : null;
    const districtName = isOldAddress ? (ord.districtName ?? ord.DistrictName ?? ord.district_name ?? ord.district ?? ord.District ?? (ord.shipping && ord.shipping.district) ?? (ord.customer && ord.customer.district) ?? '') : null;
    const wardCode = ord.wardCode ?? ord.WardCode ?? ord.ward_code ?? null;
    const wardName = ord.wardName ?? ord.WardName ?? ord.ward_name ?? null;
    const streetDetail = ord.streetDetail ?? ord.StreetDetail ?? ord.street_detail ?? null;
    const city = provinceName;
    const district = districtName || '';
    const codAmount = payableOnDelivery;
    const preOrderNotified = Boolean(ord.preOrderNotified ?? ord.PreOrderNotified) || ['PREPARING', 'SHIPPING', 'DELIVERED'].includes(status);
    const wasPreOrder = Boolean(
      ord.wasPreOrder ??
      ord.hasPreOrder ??
      ord.HasPreOrder ??
      (Array.isArray(ord.items) && ord.items.some(i => i.isPreOrder || i.Status === 'pre_order' || String(i.status || '').toLowerCase() === 'pre_order'))
    );
    const hasPreOrder = Boolean(wasPreOrder && !preOrderNotified);
    const isStockArrived = Boolean(wasPreOrder && preOrderNotified);
    const preOrderExpected = ord.preOrderExpected || ord.PreOrderExpected || (wasPreOrder ? 'Tháng 11/2026' : null);

    return Object.assign({}, ord, {
      id: Number(ord.id || ord.orderId || ord.OrderId || Date.now()),
      orderId: Number(ord.orderId || ord.id || ord.OrderId || Date.now()),
      OrderId: Number(ord.OrderId || ord.id || ord.orderId || Date.now()),
      wasPreOrder,
      isStockArrived,
      hasPreOrder,
      HasPreOrder: hasPreOrder,
      preOrderNotified,
      PreOrderNotified: preOrderNotified,
      preOrderExpected,
      PreOrderExpected: preOrderExpected,
      code,
      orderCode: code,
      OrderCode: code,
      fullName,
      FullName: fullName,
      phone,
      Phone: phone,
      email,
      Email: email,
      address,
      Address: address,
      addressType,
      AddressType: addressType,
      address_type: addressType,
      isOldAddress,
      addressTypeLabel,
      AddressTypeLabel: addressTypeLabel,
      provinceCode,
      province_code: provinceCode,
      provinceName: provinceName || null,
      province_name: provinceName || null,
      districtCode,
      district_code: districtCode,
      districtName: districtName || null,
      district_name: districtName || null,
      wardCode,
      ward_code: wardCode,
      wardName,
      ward_name: wardName,
      streetDetail,
      street_detail: streetDetail,
      oldAddressNote,
      OldAddressNote: oldAddressNote,
      newAddressEquivalent,
      NewAddressEquivalent: newAddressEquivalent,
      city,
      City: city,
      district,
      District: district,
      customer: {
        id: ord.userId || ord.UserId || null,
        fullName,
        phone,
        email,
        address,
        addressType,
        isOldAddress,
        addressTypeLabel,
        provinceCode,
        provinceName: provinceName || null,
        districtCode,
        districtName: districtName || null,
        wardCode,
        wardName,
        streetDetail,
        oldAddressNote,
        newAddressEquivalent,
        city,
        district
      },
      status,
      Status: status,
      statusLabel: STATUS_LABELS[status] || status,
      paymentMethod,
      PaymentMethod: paymentMethod,
      paymentStatus,
      PaymentStatus: paymentStatus,
      paymentStatusLabel: PAYMENT_STATUS_LABELS[paymentStatus] || paymentStatus,
      subtotal,
      shippingFee,
      protectorFee,
      discountAmount,
      productPayable,
      isPartialDeposit,
      isFullTransfer,
      qrTransferAmount,
      paidToShopAmount,
      remainingProductAmount,
      shippingPayableOnDelivery,
      payableOnDelivery,
      spxCodForShop,
      total: totalAmount,
      totalAmount,
      TotalAmount: totalAmount,
      depositAmount,
      totalDeposit: depositAmount,
      DepositAmount: depositAmount,
      remainingAmount,
      RemainingAmount: remainingAmount,
      codAmount,
      trackingCode,
      TrackingCode: trackingCode,
      trackingCarrier,
      TrackingCarrier: trackingCarrier,
      trackingUrl: trackingCode ? 'https://spx.vn/vi' : null,
      isApproved,
      hasTracking: Boolean(trackingCode),
      approvalNotice,
      createdAt: ord.createdAt || ord.CreatedAt || new Date().toISOString(),
      CreatedAt: ord.CreatedAt || ord.createdAt || new Date().toISOString(),
      updatedAt: ord.updatedAt || ord.UpdatedAt || new Date().toISOString(),
      UpdatedAt: ord.UpdatedAt || ord.updatedAt || new Date().toISOString(),
      items: Array.isArray(ord.items) ? ord.items.map((it, idx) => {
        const pid = it.productId || it.ProductId || it.id || (idx + 1);
        let pName = it.name || it.Name || it.productName || it.ProductName || '';
        let pImg = it.image || it.imageUrl || it.ImageUrl || it.productImage || '';
        if ((!pName || !pImg || pImg.includes('hero-banner')) && pid) {
          const matchP = DEFAULT_CATALOG_PRODUCTS.find(p => p.id == pid || p.ProductId == pid);
          if (matchP) {
            if (!pName || pName === 'Mô hình 1:64') pName = matchP.Name;
            if (!pImg || pImg.includes('hero-banner')) pImg = matchP.ImageUrl;
          }
        }
        if (!pName) pName = 'Mô hình MINI GT 1:64';
        if (!pImg) pImg = 'image/hero-banner.jpg';
        const pSku = it.sku || it.Sku || it.productSku || '';
        const pack = String(it.packagingOption || it.PackagingOption || it.packType || it.PackType || 'box').toLowerCase();
        const uPrice = Number(it.unitPrice ?? it.UnitPrice ?? it.price ?? it.Price ?? 0);
        const qty = Number(it.quantity ?? it.Quantity ?? 1);
        const lTotal = Number(it.lineTotal ?? it.LineTotal ?? (uPrice * qty));
        return Object.assign({}, it, {
          productId: pid,
          ProductId: pid,
          sku: pSku,
          Sku: pSku,
          productSku: pSku,
          name: pName,
          Name: pName,
          productName: pName,
          ProductName: pName,
          image: pImg,
          imageUrl: pImg,
          ImageUrl: pImg,
          productImage: pImg,
          packagingOption: pack,
          PackagingOption: pack,
          packType: pack,
          PackType: pack,
          unitPrice: uPrice,
          UnitPrice: uPrice,
          quantity: qty,
          Quantity: qty,
          lineTotal: lTotal,
          LineTotal: lTotal
        });
      }) : [],
      history: Array.isArray(ord.history) ? ord.history : (Array.isArray(ord.timeline) ? ord.timeline.map(t => ({
        to: t.statusLabel || t.newStatus,
        note: t.note || '',
        createdAt: t.createdAt || new Date().toISOString()
      })) : [])
    });
  };

  const upsertSharedOrder = (ord) => {
    if (!ord) return null;
    const normalized = normalizeOrderObject(ord);
    if (!normalized.code) return normalized;
    const list = getSharedOrders();
    const idx = list.findIndex(o =>
      (o.code && o.code === normalized.code) ||
      (o.id && normalized.id && Number(o.id) === Number(normalized.id))
    );
    if (idx >= 0) {
      const mergedItems = (normalized.items && normalized.items.length > 0)
        ? normalized.items
        : (list[idx].items || []);
      list[idx] = Object.assign({}, list[idx], normalized, { items: mergedItems });
    } else {
      list.unshift(normalized);
    }
    saveSharedOrders(list);
    return idx >= 0 ? list[idx] : normalized;
  };

  const upsertSharedOrdersBatch = (orders) => {
    if (!Array.isArray(orders) || orders.length === 0) return [];
    try {
      const list = getSharedOrders();
      const map = new Map();
      list.forEach(o => {
        const k = o.code || o.orderCode || o.OrderCode || o.id;
        if (k) map.set(String(k), o);
      });

      orders.forEach(ord => {
        if (!ord) return;
        const normalized = normalizeOrderObject(ord);
        const k = normalized.code || normalized.id;
        if (!k) return;
        const keyStr = String(k);
        if (map.has(keyStr)) {
          const existing = map.get(keyStr);
          const mergedItems = (normalized.items && normalized.items.length > 0)
            ? normalized.items
            : (existing.items || []);
          map.set(keyStr, Object.assign({}, existing, normalized, { items: mergedItems }));
        } else {
          map.set(keyStr, normalized);
        }
      });

      const mergedList = Array.from(map.values()).sort((a, b) => {
        const da = new Date(a.createdAt || a.CreatedAt || 0).getTime();
        const db = new Date(b.createdAt || b.CreatedAt || 0).getTime();
        return db - da;
      });

      saveSharedOrders(mergedList);
      return mergedList;
    } catch (e) {
      console.warn('Lỗi upsertSharedOrdersBatch:', e);
      return orders;
    }
  };

  const TAB_INSTANCE_ID = `tab_${Date.now()}_${Math.random().toString(36).substring(2, 8)}`;
  const seenRealtimeEventIds = new Set();
  const maxSeenEventIds = 250;

  const dispatchUniqueRealtimeEvent = (eventData) => {
    if (!eventData || typeof eventData !== 'object') return;
    const evtId = eventData.id || `${eventData.type}_${eventData.timestamp || Date.now()}_${JSON.stringify(eventData.payload || '').slice(0, 40)}`;
    if (seenRealtimeEventIds.has(evtId)) {
      return; // Ngăn chặn triệt để trùng lặp sự kiện giữa BroadcastChannel và Storage Event
    }
    seenRealtimeEventIds.add(evtId);
    if (seenRealtimeEventIds.size > maxSeenEventIds) {
      const first = seenRealtimeEventIds.values().next().value;
      if (first) seenRealtimeEventIds.delete(first);
    }
    if (global.dispatchEvent) {
      global.dispatchEvent(new CustomEvent('minigt:realtime', { detail: eventData }));
    }
  };

  const emitRealtimeSync = (type, payload) => {
    const eventData = {
      id: `evt_${Date.now()}_${Math.random().toString(36).substring(2, 9)}`,
      type,
      payload,
      sourceTabId: TAB_INSTANCE_ID,
      timestamp: Date.now()
    };
    seenRealtimeEventIds.add(eventData.id);
    try {
      if (syncChannel) {
        syncChannel.postMessage(eventData);
      }
    } catch (e) {}
    try {
      localStorage.setItem(REALTIME_EVENT_KEY, JSON.stringify(eventData));
    } catch (e) {}
    if (global.dispatchEvent) {
      global.dispatchEvent(new CustomEvent('minigt:realtime', { detail: eventData }));
    }
  };

  // Lắng nghe sự kiện từ Tab bên kia (Admin <-> Khách hàng) kèm cơ chế Dedup chống lặp
  if (syncChannel) {
    syncChannel.onmessage = (ev) => {
      if (ev && ev.data) {
        dispatchUniqueRealtimeEvent(ev.data);
      }
    };
  }
  if (global.addEventListener) {
    global.addEventListener('storage', (ev) => {
      if (ev.key === REALTIME_EVENT_KEY && ev.newValue) {
        try {
          const data = JSON.parse(ev.newValue);
          dispatchUniqueRealtimeEvent(data);
        } catch (e) {}
      }
    });
  }

  // Tự động đồng bộ dữ liệu đơn hàng khi API trả về thành công
  const syncOrderSideEffects = (endpoint, method, responseData) => {
    if (!responseData || !responseData.success) return;
    const d = responseData.data;

    if (method === 'POST' && endpoint === '/api/orders' && d) {
      const saved = upsertSharedOrder(d);
      addMyOrderCode(saved.code);
      if (saved.voucherCode || (d && d.voucherCode)) {
        const vCode = String(saved.voucherCode || d.voucherCode).trim().toUpperCase();
        const coupons = getSharedCoupons();
        const found = coupons.find(c => c.code.toUpperCase() === vCode);
        if (found) {
          found.usedCount = (found.usedCount || 0) + 1;
          saveSharedCoupons(coupons);
        }
      }
      emitRealtimeSync('ORDER_CREATED', saved);
      return;
    }

    if ((method === 'PUT' || method === 'PATCH') && endpoint.includes('/orders/') && d) {
      const orderPayload = d.order ? d.order : d;
      const saved = upsertSharedOrder(orderPayload);
      emitRealtimeSync('ORDER_UPDATED', saved);
      return;
    }

    if (method === 'POST' && endpoint.includes('/notifications/customer/read')) {
      emitRealtimeSync('CUSTOMER_NOTIFICATIONS_UPDATED', d || {});
      return;
    }

    if (method === 'GET' && Array.isArray(d) && endpoint.includes('/orders')) {
      d.forEach(item => upsertSharedOrder(item));
    } else if (method === 'GET' && d && (d.code || d.OrderCode) && endpoint.includes('/orders')) {
      upsertSharedOrder(d);
    }

    // Tự động đồng bộ sản phẩm vào bộ nhớ dùng chung khi admin thêm mới, sửa hoặc xóa
    if ((method === 'PUT' || method === 'POST') && endpoint.includes('/admin/products') && d) {
      if (endpoint.includes('/bulk-categories') && Array.isArray(d.productIds) && Array.isArray(d.categoryIds)) {
        const all = getSharedProducts();
        const pids = d.productIds.map(Number);
        const cids = d.categoryIds.map(Number).filter(n => n > 0);
        const mode = String(d.mode || 'replace').toLowerCase();
        for (let i = 0; i < all.length; i++) {
          const pid = Number(all[i].id || all[i].ProductId);
          if (!pids.includes(pid)) continue;
          const curIds = Array.isArray(all[i].categoryIds) && all[i].categoryIds.length
            ? all[i].categoryIds.slice()
            : [Number(all[i].categoryId || all[i].CategoryId || 1)];
          let nextIds = cids;
          if (mode === 'add') nextIds = Array.from(new Set([...curIds, ...cids]));
          else if (mode === 'remove') {
            nextIds = curIds.filter(id => !cids.includes(id));
            if (!nextIds.length) nextIds = [curIds[0] || 1];
          }
          all[i] = normalizeProductObject(Object.assign({}, all[i], {
            categoryId: nextIds[0],
            CategoryId: nextIds[0],
            categoryIds: nextIds,
            CategoryIds: nextIds,
            ExtraCategoryIds: JSON.stringify(nextIds)
          }));
        }
        saveSharedProducts(all);
        emitRealtimeSync('PRODUCTS_UPDATED', d);
      } else if (/\/admin\/products\/\d+\/categories/.test(endpoint) && Array.isArray(d.categoryIds)) {
        const all = getSharedProducts();
        const targetPid = Number(d.productId || d.id || (endpoint.match(/\/admin\/products\/(\d+)\/categories/) || [])[1]);
        const cids = d.categoryIds.map(Number).filter(n => n > 0);
        const idx = all.findIndex(p => Number(p.id || p.ProductId) === targetPid);
        if (idx >= 0 && cids.length) {
          all[idx] = normalizeProductObject(Object.assign({}, all[idx], {
            categoryId: cids[0],
            CategoryId: cids[0],
            categoryIds: cids,
            CategoryIds: cids,
            ExtraCategoryIds: JSON.stringify(cids)
          }));
          saveSharedProducts(all);
        }
        emitRealtimeSync('PRODUCTS_UPDATED', d);
      } else if (d.name || d.Name || d.sku || d.Sku) {
        const all = getSharedProducts();
        const norm = normalizeProductObject(d);
        const pid = norm.id || norm.ProductId;
        const idx = all.findIndex(p => Number(p.id || p.ProductId) === Number(pid));
        if (idx >= 0) {
          all[idx] = norm;
        } else {
          all.unshift(norm);
        }
        saveSharedProducts(all);
        emitRealtimeSync('PRODUCTS_UPDATED', norm);
      }
    } else if (method === 'DELETE' && endpoint.includes('/admin/products/')) {
      const delMatch = endpoint.match(/\/admin\/products\/(\d+)/);
      const delId = Number((d && (d.productId || d.id)) || (delMatch && delMatch[1]) || 0);
      if (delId > 0) {
        const nextAll = getSharedProducts().filter(p => Number(p.id || p.ProductId) !== delId);
        saveSharedProducts(nextAll);
      }
      emitRealtimeSync('PRODUCTS_UPDATED', { deletedProductId: delId });
    } else if (method !== 'GET' && endpoint.includes('/admin/coupons')) {
      emitRealtimeSync('COUPONS_UPDATED', d || {});
    } else if (method !== 'GET' && endpoint.includes('/admin/settings')) {
      emitRealtimeSync('SETTINGS_UPDATED', d || {});
    } else if (method === 'POST' && endpoint.includes('/chat/merge-guest')) {
      emitRealtimeSync('CHAT_GUEST_MERGED', d || {});
    } else if (endpoint.includes('/chat/message') && d && d.clearGuestSession) {
      emitRealtimeSync('CHAT_GUEST_MERGED', { autoMerged: true, conversationId: d.conversationId || null });
    }
  };

  // =====================================================================
  // FALLBACK ENGINE TOÀN DIỆN (Khi chạy trên 127.0.0.1:5500 Live Server)
  // =====================================================================
  const parseUrlAndQuery = (rawEndpoint) => {
    const [pathPart, queryPart] = rawEndpoint.split('?');
    const params = {};
    if (queryPart) {
      const usp = new URLSearchParams(queryPart);
      usp.forEach((v, k) => { params[k] = v; });
    }
    return { path: pathPart, params };
  };

  const handleOfflineFallback = (endpoint, options) => {
    const method = (options.method || 'GET').toUpperCase();
    const { path, params } = parseUrlAndQuery(endpoint);
    let body = {};
    if (options.body) {
      try {
        body = typeof options.body === 'string' ? JSON.parse(options.body) : options.body;
      } catch (e) {}
    }

    // 0. XÁC THỰC ADMIN & KHÁCH HÀNG (POST /api/auth/login, /api/auth/register, /api/auth/google, GET /api/auth/me)
    if (method === 'GET' && path === '/api/auth/me') {
      const u = getCurrentUser(endpoint);
      if (u) {
        u.hasPassword = Boolean(u.hasPassword || (u.password && u.password !== 'google_oauth_pass'));
        return { success: true, data: u, user: u };
      }
      return { success: false, message: 'Chưa đăng nhập' };
    }

    if (method === 'POST' && path === '/api/auth/login') {
      return {
        success: false,
        code: 'OFFLINE_AUTH_BLOCKED',
        message: 'Không thể kết nối đến máy chủ xác thực. Vui lòng kiểm tra kết nối mạng và thử lại!'
      };
    }

    if (method === 'POST' && path === '/api/auth/register') {
      return {
        success: false,
        code: 'OFFLINE_AUTH_BLOCKED',
        message: 'Không thể kết nối đến máy chủ để đăng ký tài khoản. Vui lòng kiểm tra kết nối mạng và thử lại!'
      };
    }

    if (method === 'GET' && path === '/api/auth/google/config') {
      return {
        success: true,
        clientId: '670662206600-el2nstl8uokismch5grjt9f2g6m9rfdr.apps.googleusercontent.com'
      };
    }

    if (method === 'POST' && path === '/api/auth/google') {
      return {
        success: false,
        code: 'OFFLINE_AUTH_BLOCKED',
        message: 'Không thể kết nối đến máy chủ để xác thực tài khoản Google. Vui lòng thử lại!'
      };
    }

    if (method === 'POST' && path === '/api/auth/send-login-otp') {
      return {
        success: false,
        code: 'SERVER_UNAVAILABLE',
        message: 'Không thể kết nối máy chủ để gửi mã OTP xác thực. Vui lòng thử lại!'
      };
    }

    if (method === 'POST' && path === '/api/auth/login-otp') {
      return {
        success: false,
        code: 'SERVER_UNAVAILABLE',
        message: 'Không thể kết nối máy chủ để xác thực mã OTP. Vui lòng thử lại!'
      };
    }

    if (method === 'POST' && path === '/api/auth/forgot') {
      return {
        success: false,
        code: 'SERVER_UNAVAILABLE',
        message: 'Không thể kết nối máy chủ để gửi mã OTP xác thực qua Gmail. Vui lòng kiểm tra kết nối mạng và thử lại.'
      };
    }

    if (method === 'POST' && path === '/api/auth/reset-password') {
      return {
        success: false,
        code: 'SERVER_UNAVAILABLE',
        message: 'Không thể kết nối máy chủ để xác thực OTP và đặt lại mật khẩu. Vui lòng thử lại khi có kết nối mạng.'
      };
    }

    if (method === 'PUT' && path === '/api/auth/profile') {
      return {
        success: false,
        code: 'SERVER_UNAVAILABLE',
        message: 'Không thể kết nối máy chủ để lưu thay đổi hồ sơ/mật khẩu. Thao tác chưa được đồng bộ.'
      };
    }

    // 1. DANH SÁCH SẢN PHẨM KHÁCH HÀNG & ADMIN (GET /api/products, GET /api/admin/products, POST/PUT/DELETE)
    const applyRealOfflineSoldStats = (items) => {
      const soldMap = computeOfflineSoldStatsMap();
      return items.map(p => {
        const s = soldMap[Number(p.id || p.ProductId)] || { soldCount: 0, soldBox: 0, soldCard: 0 };
        return Object.assign({}, p, {
          soldCount: s.soldCount,
          SoldCount: s.soldCount,
          soldBox: s.soldBox,
          SoldBox: s.soldBox,
          soldCard: s.soldCard,
          SoldCard: s.soldCard
        });
      });
    };

    if (method === 'GET' && path === '/api/products') {
      let list = applyRealOfflineSoldStats(getSharedProducts());
      if (params.sort === 'best_selling') {
        list.sort((a, b) => (b.soldCount || 0) - (a.soldCount || 0));
      }
      return { success: true, data: list };
    }

    const publicProdDetailMatch = path.match(/^\/api\/products\/([^\/]+)$/);
    if (method === 'GET' && publicProdDetailMatch && publicProdDetailMatch[1] !== 'categories') {
      const key = decodeURIComponent(publicProdDetailMatch[1]).trim();
      const list = applyRealOfflineSoldStats(getSharedProducts());
      const found = list.find(p =>
        String(p.id) === key ||
        (p.slug && p.slug.toLowerCase() === key.toLowerCase()) ||
        (p.sku && p.sku.toLowerCase() === key.toLowerCase())
      );
      if (found) {
        const related = list.filter(p => p.categoryId === found.categoryId && p.id !== found.id).slice(0, 4);
        return {
          success: true,
          data: Object.assign({}, found, {
            reviews: Array.isArray(found.reviews) ? found.reviews : [],
            ratingAvg: found.ratingAvg || 0,
            reviewCount: Array.isArray(found.reviews) ? found.reviews.length : 0,
            related
          })
        };
      }
      return { success: false, message: 'Không tìm thấy sản phẩm yêu cầu' };
    }

    if (method === 'GET' && path === '/api/admin/products') {
      let list = applyRealOfflineSoldStats(getSharedProducts());
      const q = String(params.search || '').trim().toLowerCase();
      const cat = String(params.category || 'all').toLowerCase();
      const st = String(params.status || 'all').toLowerCase();
      const stk = String(params.stock || 'all').toLowerCase();
      const sort = String(params.sort || 'newest').toLowerCase();

      if (q) {
        list = list.filter(p => {
          const name = String(p.name || p.Name || '').toLowerCase();
          const sku = String(p.sku || p.Sku || '').toLowerCase();
          const carNum = String(p.carNumber || p.CarNumber || '').toLowerCase();
          const brand = String(p.brand || p.Brand || '').toLowerCase();
          const catName = String(p.categoryName || p.CategoryName || (p.category && p.category.name) || '').toLowerCase();
          const edition = String(p.editionNote || p.EditionNote || '').toLowerCase();
          return name.includes(q) || sku.includes(q) || carNum.includes(q) || brand.includes(q) || catName.includes(q) || edition.includes(q);
        });
      }
      if (cat !== 'all') {
        list = list.filter(p => {
          if (p.CategorySlug === cat || String(p.categoryId) === cat) return true;
          if (Array.isArray(p.categories) && p.categories.some(c => String(c.slug || '').toLowerCase() === cat || String(c.id) === cat)) return true;
          if (Array.isArray(p.categoryIds) && p.categoryIds.some(cid => String(cid) === cat)) return true;
          return false;
        });
      }
      if (st !== 'all') {
        list = list.filter(p => p.status === st);
      }
      if (stk === 'in_stock') {
        list = list.filter(p => p.stock > 5);
      } else if (stk === 'low_stock') {
        list = list.filter(p => p.stock > 0 && p.stock <= 5);
      } else if (stk === 'out_of_stock') {
        list = list.filter(p => p.stock <= 0);
      }

      if (sort === 'price_asc') list.sort((a, b) => a.price - b.price);
      else if (sort === 'price_desc') list.sort((a, b) => b.price - a.price);
      else if (sort === 'stock_asc') list.sort((a, b) => a.stock - b.stock);
      else if (sort === 'best_selling') list.sort((a, b) => (b.soldCount || 0) - (a.soldCount || 0));
      else list.sort((a, b) => b.id - a.id);

      const page = Math.max(1, Number(params.page || 1));
      const limit = Math.max(1, Number(params.limit || 20));
      const total = list.length;
      const totalPages = Math.max(1, Math.ceil(total / limit));
      const paged = list.slice((page - 1) * limit, page * limit);

      return {
        success: true,
        data: paged,
        pagination: { page, limit, total, totalPages }
      };
    }

    if (method === 'PUT' && path === '/api/admin/products/bulk-categories') {
      const rawPids = Array.isArray(body.productIds) ? body.productIds : [];
      const rawCids = Array.isArray(body.categoryIds) ? body.categoryIds : (body.categoryId ? [body.categoryId] : []);
      const mode = String(body.mode || 'replace').toLowerCase();
      const pids = rawPids.map(v => parseInt(v, 10)).filter(n => !Number.isNaN(n) && n > 0);
      const cids = rawCids.map(v => parseInt(v, 10)).filter(n => !Number.isNaN(n) && n > 0);
      if (!pids.length || !cids.length) {
        return { success: false, message: 'Vui lòng chọn ít nhất 1 xe và 1 danh mục!' };
      }
      const all = getSharedProducts();
      let updatedCount = 0;
      for (let i = 0; i < all.length; i++) {
        const pid = Number(all[i].id || all[i].ProductId);
        if (!pids.includes(pid)) continue;
        const currentIds = Array.isArray(all[i].categoryIds) && all[i].categoryIds.length
          ? all[i].categoryIds.slice()
          : [Number(all[i].categoryId || all[i].CategoryId || 1)];
        let nextIds = [];
        if (mode === 'add') {
          nextIds = Array.from(new Set([...currentIds, ...cids]));
        } else if (mode === 'remove') {
          nextIds = currentIds.filter(id => !cids.includes(id));
          if (!nextIds.length) nextIds = [currentIds[0] || 1];
        } else {
          nextIds = Array.from(new Set(cids));
        }
        all[i] = normalizeProductObject(Object.assign({}, all[i], {
          categoryId: nextIds[0],
          CategoryId: nextIds[0],
          categoryIds: nextIds,
          CategoryIds: nextIds,
          ExtraCategoryIds: JSON.stringify(nextIds)
        }));
        updatedCount++;
      }
      saveSharedProducts(all);
      emitRealtimeSync('PRODUCTS_UPDATED', { bulkCategoriesUpdated: true, productIds: pids, categoryIds: cids, mode });
      return {
        success: true,
        message: `Đã cập nhật danh mục cho ${updatedCount} mẫu xe thành công!`,
        data: { updatedCount, productIds: pids, categoryIds: cids, mode }
      };
    }

    const adminProdCatMatch = path.match(/^\/api\/admin\/products\/(\d+)\/categories$/);
    if (method === 'PUT' && adminProdCatMatch) {
      const pid = Number(adminProdCatMatch[1]);
      const rawCids = Array.isArray(body.categoryIds) ? body.categoryIds : (body.categoryId ? [body.categoryId] : []);
      const cids = Array.from(new Set(rawCids.map(v => parseInt(v, 10)).filter(n => !Number.isNaN(n) && n > 0)));
      if (!cids.length) {
        return { success: false, message: 'Vui lòng chọn ít nhất 1 danh mục!' };
      }
      const all = getSharedProducts();
      const idx = all.findIndex(p => Number(p.id || p.ProductId) === pid);
      if (idx < 0) return { success: false, message: 'Không tìm thấy sản phẩm' };
      const updated = normalizeProductObject(Object.assign({}, all[idx], {
        categoryId: cids[0],
        CategoryId: cids[0],
        categoryIds: cids,
        CategoryIds: cids,
        ExtraCategoryIds: JSON.stringify(cids)
      }));
      all[idx] = updated;
      saveSharedProducts(all);
      emitRealtimeSync('PRODUCTS_UPDATED', updated);
      return {
        success: true,
        message: 'Đã cập nhật danh mục cho xe thành công!',
        data: updated
      };
    }

    const adminProdDetailMatch = path.match(/^\/api\/admin\/products\/(\d+)$/);
    if (method === 'GET' && adminProdDetailMatch) {
      const pid = Number(adminProdDetailMatch[1]);
      const found = applyRealOfflineSoldStats(getSharedProducts()).find(p => Number(p.id) === pid);
      if (found) return { success: true, data: found };
      return { success: false, message: 'Không tìm thấy sản phẩm' };
    }

    if (method === 'POST' && path === '/api/admin/upload-product-image') {
      return {
        success: false,
        message: 'Mất kết nối máy chủ: Không thể tải ảnh lên CSDL. Hệ thống không lưu chuỗi Base64 trực tiếp vào sản phẩm.'
      };
    }

    if (method === 'POST' && path === '/api/admin/products') {
      const all = getSharedProducts();
      const nextId = all.reduce((max, p) => Math.max(max, Number(p.id) || 0), 0) + 1;
      const incomingImgs = Array.isArray(body.images) ? body.images.filter(Boolean) : [];
      const primaryImg = incomingImgs[0] || body.imageUrl || body.image || 'image/hero-banner.jpg';
      const created = normalizeProductObject(Object.assign({}, body, {
        id: nextId,
        ProductId: nextId,
        image: primaryImg,
        imageUrl: primaryImg,
        images: incomingImgs.length ? incomingImgs : [primaryImg],
        soldCount: 0
      }));
      all.unshift(created);
      saveSharedProducts(all);
      emitRealtimeSync('PRODUCTS_UPDATED', created);
      return { success: true, message: 'Đã thêm mô hình mới thành công!', data: created };
    }

    if (method === 'PUT' && adminProdDetailMatch) {
      const pid = Number(adminProdDetailMatch[1]);
      const all = getSharedProducts();
      const idx = all.findIndex(p => Number(p.id || p.ProductId) === pid);
      const hasIncomingImgs = Array.isArray(body.images);
      const incomingImgs = hasIncomingImgs ? body.images.filter(Boolean) : null;
      if (idx >= 0) {
        const primaryImg = (incomingImgs && incomingImgs[0]) || body.imageUrl || body.image || all[idx].image || all[idx].imageUrl;
        const finalImgs = incomingImgs && incomingImgs.length
          ? incomingImgs
          : (Array.isArray(all[idx].images) && all[idx].images.length
              ? [primaryImg, ...all[idx].images.slice(1)]
              : [primaryImg]);
        const updated = normalizeProductObject(Object.assign({}, all[idx], body, {
          id: pid,
          ProductId: pid,
          image: primaryImg,
          imageUrl: primaryImg,
          images: finalImgs
        }));
        all[idx] = updated;
        saveSharedProducts(all);
        emitRealtimeSync('PRODUCTS_UPDATED', updated);
        return { success: true, message: 'Đã cập nhật mô hình thành công!', data: updated };
      }
      // Nếu sản phẩm chưa có trong danh sách local, upsert thêm mới luôn
      const primaryImg = (incomingImgs && incomingImgs[0]) || body.imageUrl || body.image || 'image/hero-banner.jpg';
      const upserted = normalizeProductObject(Object.assign({}, body, {
        id: pid,
        ProductId: pid,
        image: primaryImg,
        imageUrl: primaryImg,
        images: incomingImgs && incomingImgs.length ? incomingImgs : [primaryImg]
      }));
      all.unshift(upserted);
      saveSharedProducts(all);
      emitRealtimeSync('PRODUCTS_UPDATED', upserted);
      return { success: true, message: 'Đã cập nhật mô hình thành công!', data: upserted };
    }

    const adminProdCloneMatch = path.match(/^\/api\/admin\/products\/(\d+)\/clone$/);
    if (method === 'POST' && adminProdCloneMatch) {
      const pid = Number(adminProdCloneMatch[1]);
      const all = getSharedProducts();
      const src = all.find(p => Number(p.id) === pid);
      if (src) {
        const nextId = all.reduce((max, p) => Math.max(max, Number(p.id) || 0), 0) + 1;
        const cloned = normalizeProductObject(Object.assign({}, src, {
          id: nextId,
          ProductId: nextId,
          sku: `${src.sku}-COPY`,
          name: `${src.name} (Bản sao)`
        }));
        all.unshift(cloned);
        saveSharedProducts(all);
        emitRealtimeSync('PRODUCTS_UPDATED', cloned);
        return { success: true, message: 'Đã nhân bản mô hình thành công!', data: cloned };
      }
    }

    if (method === 'DELETE' && adminProdDetailMatch) {
      const pid = Number(adminProdDetailMatch[1]);
      const all = getSharedProducts().filter(p => Number(p.id) !== pid);
      saveSharedProducts(all);
      emitRealtimeSync('PRODUCTS_UPDATED', { deletedId: pid });
      return { success: true, message: 'Đã xóa sản phẩm khỏi danh mục' };
    }

    // 1b. DANH MỤC SẢN PHẨM (GET /api/categories, GET /api/admin/categories, POST /api/admin/categories)
    if (method === 'GET' && (path === '/api/categories' || path === '/api/admin/categories')) {
      const cats = getSharedCategories();
      const prods = getSharedProducts();
      const enriched = cats.map(c => {
        const cid = Number(c.id || c.CategoryId);
        const count = prods.filter(p => Number(p.categoryId || p.CategoryId) === cid).length;
        return {
          id: cid,
          CategoryId: cid,
          slug: c.slug || c.Slug,
          Slug: c.slug || c.Slug,
          name: c.name || c.Name,
          Name: c.name || c.Name,
          description: c.description || c.Description || '',
          Description: c.description || c.Description || '',
          imageUrl: c.imageUrl || c.ImageUrl || '',
          sortOrder: Number(c.sortOrder || c.SortOrder || 0),
          SortOrder: Number(c.sortOrder || c.SortOrder || 0),
          productCount: count,
          ProductCount: count
        };
      });
      return { success: true, data: enriched };
    }

    if (method === 'POST' && (path === '/api/categories' || path === '/api/admin/categories')) {
      const allCats = getSharedCategories();
      const nextId = allCats.reduce((max, c) => Math.max(max, Number(c.id || c.CategoryId) || 0), 0) + 1;
      const cleanName = String(body.name || body.Name || '').trim();
      const cleanSlug = (body.slug && String(body.slug).trim())
        ? String(body.slug).trim().toLowerCase()
        : cleanName.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[đĐ]/g, 'd').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
      const existing = allCats.find(c => (c.slug || c.Slug) === cleanSlug);
      let catItem;
      if (existing) {
        existing.name = cleanName;
        existing.Name = cleanName;
        if (body.description) existing.description = body.description;
        catItem = existing;
      } else {
        catItem = {
          id: nextId,
          CategoryId: nextId,
          name: cleanName,
          Name: cleanName,
          slug: cleanSlug || ('cat-' + Date.now()),
          Slug: cleanSlug || ('cat-' + Date.now()),
          description: body.description || '',
          Description: body.description || '',
          sortOrder: allCats.length + 1,
          SortOrder: allCats.length + 1,
          imageUrl: body.imageUrl || ''
        };
        allCats.push(catItem);
      }
      saveSharedCategories(allCats);
      return { success: true, data: catItem, message: 'Đã lưu danh mục thành công!' };
    }

    // 2. Tạo đơn hàng mới (POST /api/orders)
    if (method === 'POST' && path === '/api/orders') {
      const now = new Date();
      const dateStr = now.toISOString().slice(0, 10).replace(/-/g, '');
      const rand = Math.floor(1000 + Math.random() * 9000);
      const code = `MGT-${dateStr}-${rand}`;
      const items = (body.items || []).map((it, idx) => {
        const pid = it.productId || idx + 1;
        let pName = it.name || it.productName || it.ProductName || '';
        let pImg = it.image || it.imageUrl || it.ImageUrl || it.productImage || '';
        if ((!pName || !pImg || pImg.includes('hero-banner')) && pid) {
          const matchP = DEFAULT_CATALOG_PRODUCTS.find(p => p.id == pid || p.ProductId == pid);
          if (matchP) {
            if (!pName || pName === 'Mô hình 1:64') pName = matchP.Name;
            if (!pImg || pImg.includes('hero-banner')) pImg = matchP.ImageUrl;
          }
        }
        if (!pName) pName = `Mô hình Mini GT #${pid}`;
        if (!pImg) pImg = 'image/hero-banner.jpg';
        const pSku = it.sku || `MGT-${pid}`;
        const pack = String(it.packagingOption || it.packType || 'box').toLowerCase();
        const uPrice = Number(it.price || it.unitPrice || 320000);
        const qty = Number(it.quantity || 1);
        return {
          id: idx + 1,
          productId: pid,
          ProductId: pid,
          sku: pSku,
          Sku: pSku,
          productSku: pSku,
          name: pName,
          Name: pName,
          productName: pName,
          ProductName: pName,
          image: pImg,
          imageUrl: pImg,
          ImageUrl: pImg,
          productImage: pImg,
          packagingOption: pack,
          PackagingOption: pack,
          packType: pack,
          PackType: pack,
          packagingLabel: it.packagingLabel || (pack === 'card' ? 'Bản Card (Vỉ Blister)' : 'Bản Box (Hộp giấy)'),
          orderType: it.orderType || 'IN_STOCK',
          unitPrice: uPrice,
          UnitPrice: uPrice,
          depositPrice: Number(it.deposit || 0),
          quantity: qty,
          Quantity: qty,
          lineTotal: uPrice * qty,
          LineTotal: uPrice * qty
        };
      });
      const subtotal = items.reduce((s, i) => s + i.lineTotal, 0) || Number(body.totalAmount || 350000);
      const shippingFee = body.shippingFee !== undefined ? Number(body.shippingFee) : 11000;
      const totalAmount = Number(body.totalAmount || (subtotal + shippingFee));
      const payMethod = body.paymentMethod === 'FULL_TRANSFER' ? 'BANK_TRANSFER' : (body.paymentMethod || 'COD');
      const depositAmount = payMethod === 'DEPOSIT' ? Number(body.depositAmount || Math.round(totalAmount * 0.3)) : 0;

      // Trừ tồn kho Box / Card sản phẩm chuẩn xác
      const catalog = getSharedProducts();
      for (const item of items) {
        const prod = catalog.find(p => Number(p.id || p.ProductId) === Number(item.productId));
        if (prod) {
          const pack = String(item.packagingOption || item.packType || 'box').toLowerCase();
          const isPre = prod.status === 'pre_order' || item.orderType === 'PRE_ORDER';
          if (!isPre) {
            const avail = pack === 'card' ? Number(prod.stockCard ?? prod.StockCard ?? 0) : Number(prod.stockBox ?? prod.StockBox ?? 0);
            if (avail < item.quantity) {
              const packLabel = pack === 'card' ? 'Bản Vỉ Card' : 'Bản Hộp Box';
              return {
                success: false,
                code: 'OUT_OF_STOCK',
                message: `Mẫu xe "${prod.name || prod.Name}" (${packLabel}) hiện chỉ còn ${avail} xe trong kho (bạn đặt ${item.quantity})!`
              };
            }
            if (pack === 'card') {
              prod.stockCard = Math.max(0, avail - item.quantity);
              prod.StockCard = prod.stockCard;
              prod.stockcard = prod.stockCard;
            } else {
              prod.stockBox = Math.max(0, avail - item.quantity);
              prod.StockBox = prod.stockBox;
              prod.stockbox = prod.stockBox;
            }
            prod.stock = Math.max(0, (prod.stockBox || 0) + (prod.stockCard || 0));
            prod.Stock = prod.stock;
            prod.hasBox = (prod.stockBox || 0) > 0;
            prod.hasCard = (prod.stockCard || 0) > 0;
            if (prod.stock === 0) {
              prod.status = 'sold_out';
              prod.Status = 'sold_out';
            }
          }
        }
      }
      saveSharedProducts(catalog);
      emitRealtimeSync('PRODUCTS_UPDATED', { type: 'STOCK_DEDUCTED' });

      const rawOrderAddrType = body.address_type ?? body.addressType ?? 'new';
      const orderIsOld = String(rawOrderAddrType).trim().toLowerCase() === 'old';
      const normalizedOrderAddrType = orderIsOld ? 'old' : 'new';
      const newOrder = normalizeOrderObject({
        id: Date.now(),
        code,
        fullName: body.fullName || 'Khách hàng',
        phone: body.phone || '',
        email: body.email || '',
        address: body.address || '',
        addressType: normalizedOrderAddrType,
        address_type: normalizedOrderAddrType,
        provinceCode: body.provinceCode ?? body.province_code ?? null,
        provinceName: body.provinceName ?? body.province_name ?? body.city ?? null,
        districtCode: orderIsOld ? (body.districtCode ?? body.district_code ?? null) : null,
        districtName: orderIsOld ? (body.districtName ?? body.district_name ?? body.district ?? null) : null,
        wardCode: body.wardCode ?? body.ward_code ?? null,
        wardName: body.wardName ?? body.ward_name ?? null,
        streetDetail: body.streetDetail ?? body.street_detail ?? null,
        oldAddressNote: body.oldAddressNote || '',
        newAddressEquivalent: body.newAddressEquivalent || '',
        city: body.provinceName || body.province_name || body.city || '',
        district: orderIsOld ? (body.districtName || body.district_name || body.district || '') : '',
        note: body.note || '',
        paymentMethod: payMethod,
        paymentStatus: 'UNPAID',
        status: 'PENDING',
        subtotal,
        shippingFee,
        totalAmount,
        depositAmount,
        items,
        createdAt: now.toISOString(),
        timeline: [{
          newStatus: 'PENDING',
          statusLabel: 'Chờ xác nhận',
          note: 'Đơn hàng được khởi tạo thành công',
          createdAt: now.toISOString()
        }]
      });

      upsertSharedOrder(newOrder);
      addMyOrderCode(newOrder.code);
      emitRealtimeSync('ORDER_CREATED', newOrder);

      // Cập nhật thống kê khách hàng và đồng bộ danh sách khách hàng dùng chung (phân lập đúng theo UserId/Email)
      try {
        const users = getSharedUsers();
        const oUid = Number(newOrder.userId || 0);
        const oEmail = (body.email || '').trim().toLowerCase();
        const oPhone = (body.phone || '').trim();
        const target = users.find(u => {
          const uId = Number(u.userId || u.id || 0);
          if (oUid > 0 && uId > 0) return oUid === uId;
          const uEmail = (u.email || '').trim().toLowerCase();
          return Boolean(oEmail && uEmail && oEmail === uEmail);
        });
        if (target) {
          target.totalOrders = (Number(target.totalOrders) || 0) + 1;
          if (body.address && !target.address) target.address = body.address;
          if (body.addressType || body.address_type) target.addressType = normalizedOrderAddrType;
          if (body.oldAddressNote) target.oldAddressNote = body.oldAddressNote;
        } else if (oEmail || oPhone) {
          users.unshift({
            id: Date.now(),
            userId: Date.now(),
            fullName: body.fullName || 'Khách hàng',
            email: oEmail,
            phone: body.phone || '',
            address: body.address || '',
            addressType: normalizedOrderAddrType,
            oldAddressNote: body.oldAddressNote || '',
            role: 'customer',
            tier: 'Collector',
            points: 100,
            totalOrders: 1,
            totalSpent: 0,
            avatarUrl: 'image/anh-clone.jpg',
            isActive: true,
            createdAt: now.toISOString()
          });
        }
        saveSharedUsers(users);
      } catch (_) {}

      return {
        success: true,
        message: 'Đặt hàng thành công!',
        data: newOrder
      };
    }

    // 3. Admin lấy danh sách đơn hàng (GET /api/admin/orders)
    if (method === 'GET' && path.startsWith('/api/admin/orders')) {
      const idMatch = path.match(/^\/api\/admin\/orders\/(\d+)$/);
      const allOrders = getSharedOrders().map(normalizeOrderObject);

      if (idMatch) {
        const oid = Number(idMatch[1]);
        const found = allOrders.find(o => Number(o.id) === oid || Number(o.orderId) === oid);
        if (found) return { success: true, data: found };
      }

      const preOrdersList = allOrders.filter(o => o.hasPreOrder || o.HasPreOrder || o.paymentMethod === 'DEPOSIT');

      const counts = {
        all: allOrders.length,
        pending: allOrders.filter(o => o.status === 'PENDING').length,
        confirmed: allOrders.filter(o => o.status === 'CONFIRMED').length,
        preparing: allOrders.filter(o => o.status === 'PREPARING').length,
        shipping: allOrders.filter(o => o.status === 'SHIPPING').length,
        delivered: allOrders.filter(o => o.status === 'DELIVERED').length,
        cancelled: allOrders.filter(o => o.status === 'CANCELLED').length,
        preOrder: preOrdersList.length
      };

      const preStages = {
        all: preOrdersList.length,
        needDeposit: preOrdersList.filter(o => o.paymentStatus === 'UNPAID' && o.status !== 'CANCELLED').length,
        waitingGoods: preOrdersList.filter(o => (o.status === 'CONFIRMED' || o.paymentStatus === 'PARTIALLY_PAID') && !o.preOrderNotified && o.status !== 'CANCELLED').length,
        goodsArrived: preOrdersList.filter(o => (o.preOrderNotified || o.status === 'PREPARING') && o.status !== 'SHIPPING' && o.status !== 'DELIVERED' && o.status !== 'CANCELLED').length,
        shipped: preOrdersList.filter(o => o.status === 'SHIPPING').length
      };

      let filtered = allOrders;
      if (params.status && params.status !== 'ALL') {
        if (params.status === 'PRE_ORDER' || params.status === 'PREORDER') {
          filtered = preOrdersList;
          if (params.preStage && params.preStage !== 'ALL') {
            if (params.preStage === 'NEED_DEPOSIT') {
              filtered = filtered.filter(o => o.paymentStatus === 'UNPAID' && o.status !== 'CANCELLED');
            } else if (params.preStage === 'WAITING_GOODS') {
              filtered = filtered.filter(o => (o.status === 'CONFIRMED' || o.paymentStatus === 'PARTIALLY_PAID') && !o.preOrderNotified && o.status !== 'CANCELLED');
            } else if (params.preStage === 'GOODS_ARRIVED') {
              filtered = filtered.filter(o => (o.preOrderNotified || o.status === 'PREPARING') && o.status !== 'SHIPPING' && o.status !== 'DELIVERED' && o.status !== 'CANCELLED');
            } else if (params.preStage === 'SHIPPED') {
              filtered = filtered.filter(o => o.status === 'SHIPPING');
            }
          }
        } else {
          filtered = filtered.filter(o => o.status === params.status);
        }
      }
      if (params.paymentStatus && params.paymentStatus !== 'ALL') {
        filtered = filtered.filter(o => o.paymentStatus === params.paymentStatus);
      }
      if (params.paymentMethod && params.paymentMethod !== 'ALL') {
        filtered = filtered.filter(o => o.paymentMethod === params.paymentMethod);
      }
      if (params.addressType && String(params.addressType).toUpperCase() !== 'ALL') {
        const isOld = String(params.addressType).trim().toLowerCase() === 'old';
        filtered = filtered.filter(o => isOld ? (String(o.addressType || '').toLowerCase() === 'old' || o.isOldAddress) : (String(o.addressType || '').toLowerCase() !== 'old' && !o.isOldAddress));
      }
      if (params.spxStatus && params.spxStatus !== 'ALL') {
        if (params.spxStatus === 'UNASSIGNED') {
          filtered = filtered.filter(o => !o.trackingCode);
        } else if (params.spxStatus === 'ASSIGNED') {
          filtered = filtered.filter(o => Boolean(o.trackingCode));
        }
      }
      if (params.search) {
        const q = params.search.toLowerCase();
        filtered = filtered.filter(o =>
          (o.code && o.code.toLowerCase().includes(q)) ||
          (o.fullName && o.fullName.toLowerCase().includes(q)) ||
          (o.phone && o.phone.includes(q))
        );
      }

      return {
        success: true,
        data: filtered,
        counts,
        preStages,
        pagination: { page: 1, limit: 50, total: filtered.length, totalPages: 1 }
      };
    }

    // 4. Admin Dashboard Thống kê (GET /api/admin/dashboard & /api/stats)
    if (method === 'GET' && (path === '/api/admin/dashboard' || path === '/api/stats')) {
      const allOrders = getSharedOrders().map(normalizeOrderObject);
      const allProds = getSharedProducts();
      const allUsers = getSharedUsers();
      const allSubs = getSharedSubscribers();

      const totalRev = allOrders
        .filter(o => o.status !== 'CANCELLED')
        .reduce((sum, o) => sum + (o.totalAmount || 0), 0) || 15480000;
      const totalDep = allOrders
        .filter(o => o.paymentMethod === 'DEPOSIT' && o.status !== 'CANCELLED')
        .reduce((sum, o) => sum + (o.depositAmount || 0), 0) || 4650000;

      const customerCount = allUsers.filter(u => String(u.role || '').toLowerCase() !== 'admin').length || allUsers.length;

      return {
        success: true,
        data: {
          stats: {
            totalRevenue: totalRev,
            totalDeposits: totalDep,
            totalOrders: allOrders.length,
            totalProducts: allProds.length,
            totalCustomers: customerCount,
            totalSubscribers: allSubs.length,
            lowStockProducts: allProds.filter(p => p.stock > 0 && p.stock <= 5).length,
            pendingOrders: allOrders.filter(o => o.status === 'PENDING').length,
            confirmedOrders: allOrders.filter(o => o.status === 'CONFIRMED').length,
            preparingOrders: allOrders.filter(o => o.status === 'PREPARING').length,
            shippingOrders: allOrders.filter(o => o.status === 'SHIPPING').length,
            deliveredOrders: allOrders.filter(o => o.status === 'DELIVERED').length,
            cancelledOrders: allOrders.filter(o => o.status === 'CANCELLED').length
          },
          recentOrders: allOrders.slice(0, 10),
          bestSellers: applyRealOfflineSoldStats(allProds)
            .filter(p => (p.soldCount || 0) > 0)
            .sort((a, b) => (b.soldCount || 0) - (a.soldCount || 0))
            .slice(0, 5)
            .map(p => ({
              id: p.id,
              name: p.name,
              sku: p.sku,
              price: p.price,
              unitsSold: p.soldCount || 0,
              soldCount: p.soldCount || 0,
              revenue: (p.soldCount || 0) * p.price,
              stock: p.stock,
              image: p.image,
              imageUrl: p.image
            }))
        }
      };
    }

    // 5. Khách hàng & Bản tin & Settings trong Admin
    if (method === 'GET' && path === '/api/admin/users') {
      let users = getSharedUsers();
      if (params.search) {
        const q = params.search.toLowerCase();
        users = users.filter(u =>
          (u.fullName && u.fullName.toLowerCase().includes(q)) ||
          (u.email && u.email.toLowerCase().includes(q)) ||
          (u.phone && u.phone.includes(q)) ||
          (u.address && u.address.toLowerCase().includes(q))
        );
      }
      return { success: true, data: users };
    }

    const userStatusMatch = path.match(/^\/api\/admin\/users\/([^\/]+)\/(status|role)$/);
    if (method === 'PUT' && userStatusMatch) {
      const targetId = userStatusMatch[1];
      const field = userStatusMatch[2];
      const users = getSharedUsers();
      const targetUser = users.find(u => String(u.userId) === String(targetId) || String(u.id) === String(targetId));
      if (targetUser) {
        if (field === 'status' && typeof body.isActive !== 'undefined') {
          targetUser.isActive = Boolean(body.isActive);
        } else if (field === 'role' && body.role) {
          targetUser.role = String(body.role).toLowerCase();
        }
        saveSharedUsers(users);
        return { success: true, message: 'Đã cập nhật thông tin tài khoản thành công!', data: targetUser };
      }
      return { success: false, message: 'Không tìm thấy người dùng!' };
    }

    const userDeleteMatch = path.match(/^\/api\/admin\/users\/([^\/]+)$/);
    if (method === 'DELETE' && userDeleteMatch) {
      const targetId = userDeleteMatch[1];
      let users = getSharedUsers();
      const prevLen = users.length;
      users = users.filter(u => String(u.userId) !== String(targetId) && String(u.id) !== String(targetId));
      if (users.length < prevLen) {
        saveSharedUsers(users);
        return { success: true, message: 'Đã xóa tài khoản khách hàng thành công!' };
      }
      return { success: false, message: 'Không tìm thấy tài khoản cần xóa!' };
    }

    if (method === 'GET' && path === '/api/admin/subscribers') {
      return { success: true, data: getSharedSubscribers() };
    }

    if (method === 'DELETE' && path.startsWith('/api/admin/subscribers/')) {
      const subId = path.split('/').pop();
      let subs = getSharedSubscribers();
      subs = subs.filter(s => String(s.SubscriberId || s.subscriberId || s.id) !== String(subId));
      saveSharedSubscribers(subs);
      return { success: true, message: 'Đã xóa email khỏi danh sách bản tin' };
    }

    if (method === 'GET' && path === '/api/admin/newsletter-template') {
      let tpl = null;
      try { tpl = JSON.parse(localStorage.getItem('minigt_nl_template_fallback') || 'null'); } catch (_) {}
      return {
        success: true,
        data: tpl || {
          batchName: 'Đợt mở cọc MINI GT & LBWK sắp tới',
          subject: '[MINI GT BIÊN HÒA] Xác nhận đăng ký nhận lịch mở cọc — {batch_name}',
          body: 'Xin chào {email},\n\nCảm ơn bạn đã đăng ký nhận thông báo sớm cho {batch_name} tại {store_name}.\nHotline: {hotline}'
        }
      };
    }

    if (method === 'PUT' && path === '/api/admin/newsletter-template') {
      const saved = {
        batchName: body.batchName || 'Đợt mở cọc sắp tới',
        subject: body.subject || '',
        body: body.body || ''
      };
      try { localStorage.setItem('minigt_nl_template_fallback', JSON.stringify(saved)); } catch (_) {}
      return { success: true, data: saved, message: 'Đã lưu mẫu email bản tin mở cọc (local)' };
    }

    if (method === 'GET' && (path === '/api/settings' || path === '/api/admin/settings')) {
      const defaultSet = {
        store_name: 'MINI GT STORE BIÊN HÒA',
        store_hotline: '0981.903.400',
        store_email: 'quocthinh.admin@minigt.vn',
        store_address: '38/2 Võ Thị Sáu, P. Quyết Thắng, TP. Biên Hòa, Đồng Nai',
        shipping_fee: 11000,
        free_shipping_threshold: 1000000,
        deposit_rate: 0.3,
        low_stock_threshold: 5,
        bank_id: 'MB',
        bank_name: 'Ngân hàng Quân Đội (MB Bank)',
        bank_account_no: '87654321082007',
        bank_account_name: 'DO QUOC THINH',
        preorder_deadline: 'Tháng 12/2026',
        announcement: '🔥 CHÀO MỪNG ĐẾN VỚI SĂN XE BIÊN HÒA - ĐẠI LÝ CHÍNH HÃNG MINI GT VIỆT NAM!'
      };
      try {
        const raw = localStorage.getItem(SHARED_SETTINGS_KEY);
        if (raw) return { success: true, data: Object.assign({}, defaultSet, JSON.parse(raw)) };
      } catch (e) {}
      return { success: true, data: defaultSet };
    }

    if (method === 'PUT' && path === '/api/admin/settings') {
      try {
        localStorage.setItem(SHARED_SETTINGS_KEY, JSON.stringify(body));
      } catch (e) {}
      emitRealtimeSync('SETTINGS_UPDATED', body);
      return { success: true, message: 'Đã lưu thiết lập cửa hàng thành công!', data: body };
    }

    // 5b. QUẢN LÝ MÃ GIẢM GIÁ & VOUCHER (GET/POST /api/coupons, GET/POST/PUT/DELETE /api/admin/coupons)
    if (method === 'GET' && path === '/api/coupons') {
      const list = getSharedCoupons().filter(c => c.isActive !== false);
      return { success: true, data: list };
    }

    if (method === 'POST' && path === '/api/coupons/validate') {
      const code = String(body.code || '').trim().toUpperCase();
      const subtotal = Number(body.subtotal || 0);
      const user = body.user || null;

      // 1. Kiểm tra mã VIP đặc quyền (VIP1 - VIP5)
      const VIP_TIER_COUPONS = {
        VIP1: { code: 'VIP1', requiredLevel: 1, tierName: 'Hạng Đồng', discountPercent: 0, description: 'Đặc quyền Hạng Đồng: Tích điểm hội viên', maxDiscount: 0 },
        VIP2: { code: 'VIP2', requiredLevel: 2, tierName: 'Hạng Bạc', discountPercent: 2, description: 'Đặc quyền Hạng Bạc: Giảm 2% tổng đơn hàng', maxDiscount: 50000 },
        VIP3: { code: 'VIP3', requiredLevel: 3, tierName: 'Hạng Vàng', discountPercent: 4, description: 'Đặc quyền Hạng Vàng: Giảm 4% tổng đơn hàng', maxDiscount: 100000 },
        VIP4: { code: 'VIP4', requiredLevel: 4, tierName: 'VIP Bạch Kim', discountPercent: 7, description: 'Đặc quyền VIP Bạch Kim: Giảm 7% tổng đơn + Mở khóa Ship COD', maxDiscount: 150000 },
        VIP5: { code: 'VIP5', requiredLevel: 5, tierName: 'VIP Kim Cương', discountPercent: 10, description: 'Đặc quyền VIP Kim Cương: Giảm 10% kịch trần cao nhất hệ thống', maxDiscount: 300000 }
      };
      const tierNamesByLevel = { 1: 'Hạng Đồng', 2: 'Hạng Bạc', 3: 'Hạng Vàng', 4: 'VIP Bạch Kim', 5: 'VIP Kim Cương' };

      if (VIP_TIER_COUPONS[code]) {
        const vipCfg = VIP_TIER_COUPONS[code];
        if (!user) {
          return { success: false, message: `Mã "${code}" là đặc quyền của ${vipCfg.tierName}. Vui lòng ĐĂNG NHẬP để áp dụng!` };
        }
        const spent = Math.max(0, Number(user.totalSpent || user.deliveredSpent || 0));
        let userLevel = 1;
        if (spent > 5000000) userLevel = 5;
        else if (spent > 1000000) userLevel = 4;
        else if (spent > 500000) userLevel = 3;
        else if (spent > 200000) userLevel = 2;

        if (userLevel < vipCfg.requiredLevel) {
          return { success: false, message: `🔒 Mã "${code}" chỉ dành riêng cho ${vipCfg.tierName} trở lên. Cấp hiện tại của bạn là ${tierNamesByLevel[userLevel]}. Hãy mua thêm để nâng cấp!` };
        }
        if (vipCfg.discountPercent === 0) {
          return { success: false, message: 'Hội viên Hạng Đồng đang ở cấp khởi đầu. Khi tích lũy trên 200.000đ bạn sẽ lên Hạng Bạc và nhận mã giảm 2%!' };
        }
        let discount = Math.round(subtotal * (vipCfg.discountPercent / 100));
        if (vipCfg.maxDiscount && discount > vipCfg.maxDiscount) discount = vipCfg.maxDiscount;
        return {
          success: true,
          message: `Áp dụng mã đặc quyền ${code} thành công!`,
          data: {
            code,
            isVip: true,
            discount,
            discountType: 'percent',
            discountValue: vipCfg.discountPercent,
            description: `${vipCfg.tierName}: Giảm ${vipCfg.discountPercent}%`
          }
        };
      }

      // 2. Kiểm tra mã do Admin tạo
      const coupons = getSharedCoupons();
      const c = coupons.find(item => item.code.toUpperCase() === code);
      if (!c) {
        return { success: false, message: `Mã giảm giá "${code}" không tồn tại hoặc đã bị hủy! Hệ thống chỉ áp dụng mã do Admin phát hành hoặc mã đặc quyền VIP.` };
      }
      if (c.isActive === false) {
        return { success: false, message: `Mã giảm giá "${code}" hiện đang tạm ngừng áp dụng.` };
      }
      if (c.endDate) {
        const exp = new Date(c.endDate + 'T23:59:59');
        if (Date.now() > exp.getTime()) {
          return { success: false, message: `Mã giảm giá "${code}" đã hết hạn sử dụng (${c.endDate}).` };
        }
      }
      if (c.usageLimit > 0 && c.usedCount >= c.usageLimit) {
        return { success: false, message: `Mã giảm giá "${code}" đã hết lượt sử dụng theo chương trình khuyến mãi.` };
      }

      // Kiểm tra khách hàng đã dùng mã này trước đó chưa (áp dụng cho mã 1 lần hoặc theo sđt/tài khoản)
      const myOrders = getSharedOrders();
      const phone = body.phone || user?.phone;
      const alreadyUsed = myOrders.some(o => 
        (o.voucherCode === code || (o.note && o.note.includes(code))) && 
        o.status !== 'CANCELLED' && 
        ((user && user.id && o.userId === user.id) || (phone && o.phone === phone))
      );
      if (alreadyUsed) {
        return { success: false, message: `Bạn đã sử dụng mã giảm giá "${code}" cho một đơn hàng trước đó. Mỗi khách hàng chỉ được sử dụng 1 lần!` };
      }

      if (c.minOrderAmount > 0 && subtotal < c.minOrderAmount) {
        return { success: false, message: `Đơn hàng chưa đạt giá trị tối thiểu ${new Intl.NumberFormat('vi-VN').format(c.minOrderAmount)}đ để áp dụng mã "${code}".` };
      }

      let discount = 0;
      if (c.discountType === 'percent') {
        const pct = Math.min(10, Math.max(1, Number(c.discountValue || 0))); // Tối đa 10%
        discount = Math.round(subtotal * (pct / 100));
        if (c.maxDiscount && discount > c.maxDiscount) discount = c.maxDiscount;
      } else {
        discount = Math.min(subtotal, Number(c.discountValue || 0));
      }

      return {
        success: true,
        message: `Áp dụng mã ${c.code} thành công!`,
        data: {
          code: c.code,
          isVip: false,
          discount,
          discountType: c.discountType,
          discountValue: c.discountValue,
          description: c.description || `Giảm ngay ${discount}đ`
        }
      };
    }

    if (method === 'GET' && path === '/api/admin/coupons') {
      const list = getSharedCoupons();
      return { success: true, data: list };
    }

    if (method === 'POST' && path === '/api/admin/coupons') {
      const coupons = getSharedCoupons();
      const code = String(body.code || '').trim().toUpperCase();
      if (!code || code.length < 3) {
        return { success: false, message: 'Mã giảm giá phải có tối thiểu 3 ký tự!' };
      }
      if (coupons.some(c => c.code.toUpperCase() === code)) {
        return { success: false, message: `Mã giảm giá "${code}" đã tồn tại! Vui lòng đặt mã khác.` };
      }
      const newCoupon = {
        couponId: Date.now(),
        id: Date.now(),
        code,
        description: String(body.description || '').trim(),
        discountType: body.discountType === 'percent' ? 'percent' : 'amount',
        discountValue: body.discountType === 'percent' ? Math.min(10, Number(body.discountValue || 0)) : Number(body.discountValue || 0),
        minOrderAmount: Math.max(0, Number(body.minOrderAmount || 0)),
        maxDiscount: body.maxDiscount ? Number(body.maxDiscount) : null,
        usageLimit: Math.max(1, Number(body.usageLimit || 100)),
        usedCount: 0,
        endDate: body.endDate || null,
        isActive: body.isActive !== false,
        createdAt: new Date().toISOString()
      };
      coupons.unshift(newCoupon);
      saveSharedCoupons(coupons);
      return { success: true, message: `Tạo mã giảm giá "${code}" thành công!`, data: newCoupon };
    }

    const couponEditMatch = path.match(/^\/api\/admin\/coupons\/(\d+)$/);
    if (couponEditMatch) {
      const cid = Number(couponEditMatch[1]);
      const coupons = getSharedCoupons();
      const idx = coupons.findIndex(c => Number(c.couponId || c.id) === cid);

      if (method === 'PUT') {
        if (idx >= 0) {
          coupons[idx] = Object.assign({}, coupons[idx], body);
          if (coupons[idx].discountType === 'percent' && coupons[idx].discountValue > 10) {
            coupons[idx].discountValue = 10;
          }
          saveSharedCoupons(coupons);
          return { success: true, message: 'Cập nhật mã giảm giá thành công!', data: coupons[idx] };
        }
        return { success: false, message: 'Không tìm thấy mã giảm giá để cập nhật' };
      }

      if (method === 'DELETE') {
        if (idx >= 0) {
          coupons.splice(idx, 1);
          saveSharedCoupons(coupons);
          return { success: true, message: 'Đã xóa mã giảm giá thành công!' };
        }
        return { success: false, message: 'Không tìm thấy mã để xóa' };
      }
    }

    // 6. Health Check (GET /api/health)
    if (method === 'GET' && path === '/api/health') {
      return { success: true, message: 'Local storage & Live sync engine active', status: 'OK' };
    }

    const prodConvertMatch = path.match(/^\/api\/admin\/products\/(\d+)\/convert-to-instock$/);
    if (method === 'PUT' && prodConvertMatch) {
      const pid = Number(prodConvertMatch[1]);
      const allProds = getSharedProducts();
      const p = allProds.find(x => Number(x.id) === pid || Number(x.productId) === pid);
      if (p) {
        p.status = 'in_stock';
        p.Status = 'in_stock';
        saveSharedProducts(allProds);
      }
      const allOrders = getSharedOrders();
      allOrders.forEach(o => {
        if (Array.isArray(o.items) && o.items.some(it => Number(it.productId || it.ProductId || it.id) === pid)) {
          o.preOrderNotified = true;
          o.PreOrderNotified = true;
          o.hasPreOrder = false;
          o.HasPreOrder = false;
          o.isStockArrived = true;
          if (o.status === 'PENDING' || o.status === 'CONFIRMED') {
            o.status = 'PREPARING';
          }
        }
      });
      saveSharedOrders(allOrders);
      emitRealtimeSync('PRODUCTS_UPDATED', {});
      emitRealtimeSync('ORDERS_UPDATED', {});
      return { success: true, message: `Đã chuyển mô hình "${p ? p.name : pid}" sang hàng có sẵn tại kho!` };
    }

    // 7. Admin cập nhật trạng thái / mã vận đơn SPX / thanh toán
    const adminOrderMatch = path.match(/^\/api\/admin\/orders\/(\d+)\/(status|tracking|confirm-payment|payment|preorder-arrived|cancel|address-type)/);
    if (method === 'PUT' && adminOrderMatch) {
      const oid = Number(adminOrderMatch[1]);
      const action = adminOrderMatch[2];
      const allOrders = getSharedOrders();
      const target = allOrders.find(o => Number(o.id) === oid || Number(o.orderId) === oid);

      if (target) {
        if (action === 'status') {
          target.status = String(body.status || 'CONFIRMED').toUpperCase();
          if (body.trackingCode) target.trackingCode = String(body.trackingCode).trim().toUpperCase();
          if (body.carrier) target.trackingCarrier = body.carrier;
          if (['CONFIRMED', 'PREPARING', 'SHIPPING'].includes(target.status) && target.paymentStatus === 'UNPAID') {
            target.paymentStatus = target.paymentMethod === 'DEPOSIT' ? 'PARTIALLY_PAID' : (target.paymentMethod === 'BANK_TRANSFER' ? 'PAID' : 'UNPAID');
          }
        } else if (action === 'tracking') {
          target.trackingCode = String(body.trackingCode || '').trim().toUpperCase();
          target.trackingCarrier = body.carrier || 'SPX Express';
          if (body.autoShip) {
            target.status = 'SHIPPING';
          } else if (target.status === 'PENDING') {
            target.status = 'CONFIRMED';
          }
        } else if (action === 'confirm-payment' || action === 'payment') {
          target.paymentStatus = body.kind === 'deposit' ? 'PARTIALLY_PAID' : 'PAID';
          if (body.kind === 'deposit') {
            target.depositPaidAt = new Date().toISOString();
          } else {
            target.fullPaidAt = new Date().toISOString();
          }
          if (target.status === 'PENDING') target.status = 'CONFIRMED';
        } else if (action === 'preorder-arrived') {
          target.preOrderNotified = true;
          target.PreOrderNotified = true;
          target.hasPreOrder = false;
          target.HasPreOrder = false;
          target.isStockArrived = true;
          target.status = 'PREPARING';

          // Chuyển đổi tất cả sản phẩm trong đơn từ pre_order sang in_stock
          try {
            const allProds = getSharedProducts();
            if (Array.isArray(target.items)) {
              let prodChanged = false;
              target.items.forEach(it => {
                const pid = it.productId || it.ProductId || it.id;
                const prod = allProds.find(p => (p.id == pid || p.productId == pid));
                if (prod && prod.status === 'pre_order') {
                  prod.status = 'in_stock';
                  prod.Status = 'in_stock';
                  prodChanged = true;
                }
              });
              if (prodChanged) {
                saveSharedProducts(allProds);
                emitRealtimeSync('PRODUCTS_UPDATED', {});
              }
            }
          } catch (_) {}
        } else if (action === 'cancel') {
          target.status = 'CANCELLED';
          target.cancelReason = body.cancelReason || 'Admin hủy đơn';
        } else if (action === 'address-type') {
          const isOld = String(body.addressType ?? body.address_type ?? 'new').trim().toLowerCase() === 'old';
          target.addressType = isOld ? 'old' : 'new';
          target.address_type = target.addressType;
          target.isOldAddress = isOld;
          target.addressTypeLabel = isOld ? 'Địa chỉ CŨ (Trước sáp nhập)' : 'Địa chỉ MỚI (Sau sáp nhập)';
          if (body.oldAddressNote !== undefined) target.oldAddressNote = body.oldAddressNote;
          if (body.newAddressEquivalent !== undefined) target.newAddressEquivalent = body.newAddressEquivalent;
        }
        target.updatedAt = new Date().toISOString();
        const saved = upsertSharedOrder(target);
        emitRealtimeSync('ORDER_UPDATED', saved);
        return {
          success: true,
          message: action === 'preorder-arrived'
            ? `Đã cập nhật: Hàng Pre-Order cho đơn #${saved.code} đã về kho! Sẵn sàng đóng gói & gán SPX.`
            : (action === 'confirm-payment'
              ? (body.kind === 'deposit' ? `Đã xác nhận nhận cọc cho đơn #${saved.code} thành công!` : `Đã xác nhận nhận đủ tiền 100% cho đơn #${saved.code}!`)
              : 'Đã cập nhật đơn hàng thành công!'),
          data: saved
        };
      }
    }

    // 8. Khách hàng kiểm tra trạng thái đơn / danh sách đơn của tôi / tra cứu
    if (method === 'GET' && path.startsWith('/api/orders/')) {
      const allOrders = getSharedOrders().map(normalizeOrderObject);

      if (path.startsWith('/api/orders/my-orders')) {
        const u = getCurrentUser('');
        if (u) {
          const myUid = Number(u.userId || u.id || 0);
          const myEmail = String(u.email || u.Email || '').trim().toLowerCase();
          const myOrders = allOrders.filter(o => {
            const uid = Number(o.userId || o.UserId || (o.customer && (o.customer.userId || o.customer.id)) || 0);
            if (uid > 0 && myUid > 0) {
              return uid === myUid;
            }
            if (uid > 0 && myUid > 0 && uid !== myUid) {
              return false;
            }
            const uEmail = String(o.email || o.Email || (o.customer && o.customer.email) || '').trim().toLowerCase();
            return Boolean(!uid && myEmail && uEmail && uEmail === myEmail);
          });
          return { success: true, data: myOrders };
        }

        const requestedCodes = params.codes ? params.codes.split(',').map(s => s.trim().toUpperCase()) : [];
        const myCodes = Array.from(new Set([...getMyOrderCodes().map(c => c.toUpperCase()), ...requestedCodes]));
        const myOrders = allOrders.filter(o => {
          const uid = Number(o.userId || o.UserId || (o.customer && (o.customer.userId || o.customer.id)) || 0);
          const code = (o.code || o.orderCode || o.OrderCode || '').toUpperCase();
          const matchCode = myCodes.includes(code);
          const matchPhone = !uid && params.phone && o.phone && o.phone.includes(params.phone);
          return matchCode || matchPhone;
        });
        return { success: true, data: myOrders };
      }

      const checkMatch = path.match(/\/api\/orders\/(?:check-status|track)\/([^?]+)/);
      if (checkMatch) {
        const q = decodeURIComponent(checkMatch[1]).trim().toUpperCase();
        const matched = allOrders.filter(o =>
          (o.code && o.code.toUpperCase() === q) ||
          (o.phone && o.phone.includes(q)) ||
          (o.trackingCode && o.trackingCode.toUpperCase() === q)
        );
        if (path.includes('/check-status/')) {
          return matched[0] ? { success: true, data: matched[0] } : { success: false, data: null };
        }
        return { success: true, data: matched };
      }

      const detailMatch = path.match(/^\/api\/orders\/([^/?]+)$/);
      if (detailMatch) {
        const code = decodeURIComponent(detailMatch[1]).trim().toUpperCase();
        const found = allOrders.find(o => o.code && o.code.toUpperCase() === code);
        if (found) return { success: true, data: found };
      }
    }

    // 8.5 Tạo link thanh toán tự động VietQR PayOS
    const payosLinkMatch = path.match(/^\/api\/orders\/([^/]+)\/payos-link/);
    if (method === 'POST' && payosLinkMatch) {
      const code = decodeURIComponent(payosLinkMatch[1]).trim().toUpperCase();
      const allOrders = getSharedOrders();
      const target = allOrders.find(o => (o.code && o.code.toUpperCase() === code) || (o.orderCode && o.orderCode.toUpperCase() === code));
      const payAmount = (target && (target.hasPreOrder || target.HasPreOrder) && target.depositAmount) ? target.depositAmount : (target ? (target.total || target.totalAmount) : 100000);
      const safeOrderCode = Number(String(Date.now()).slice(-8));
      const qrData = `https://img.vietqr.io/image/970422-0922888999-compact2.png?amount=${payAmount}&addInfo=MGT%20${code}&accountName=SAN%20XE%20BIEN%20HOA`;
      return {
        success: true,
        data: {
          checkoutUrl: `https://pay.payos.vn/web/${safeOrderCode}`,
          qrCode: qrData,
          accountNumber: '0922888999',
          accountName: 'SÂN XE BIÊN HÒA',
          amount: payAmount,
          description: `MGT ${code}`,
          orderCode: safeOrderCode
        }
      };
    }

    // 9. Khách hàng cập nhật địa chỉ / xác nhận đã nhận hàng / hủy đơn
    const custActionMatch = path.match(/^\/api\/orders\/([^/]+)\/(cancel|confirm-received|shipping-info)/);
    if (method === 'PUT' && custActionMatch) {
      const code = decodeURIComponent(custActionMatch[1]).trim().toUpperCase();
      const act = custActionMatch[2];
      const allOrders = getSharedOrders();
      const target = allOrders.find(o => o.code && o.code.toUpperCase() === code);
      if (target) {
        if (act === 'cancel') {
          const rawReason = String(body.cancelReason || body.reason || 'Khách hàng chủ động hủy đơn').trim();
          const reasonText = /^khách(\s+hàng)?/i.test(rawReason) ? rawReason : `Khách hàng hủy: ${rawReason}`;
          target.status = 'CANCELLED';
          target.cancelReason = reasonText;
          target.CancelReason = reasonText;
          if (!Array.isArray(target.history)) target.history = [];
          target.history.unshift({
            to: 'CANCELLED',
            status: 'CANCELLED',
            newStatus: 'CANCELLED',
            note: reasonText,
            by: 'Khách hàng',
            changedByName: 'Khách hàng',
            createdAt: new Date().toISOString()
          });
        } else if (act === 'confirm-received') {
          target.status = 'DELIVERED';
          target.paymentStatus = 'PAID';
        } else if (act === 'shipping-info') {
          if (body.fullName) target.fullName = body.fullName;
          if (body.phone) target.phone = body.phone;
          if (body.address) target.address = body.address;
          if (body.city) target.city = body.city;
          if (body.district) target.district = body.district;
          if (body.note !== undefined) target.note = body.note;
          if (body.addressType || body.address_type) {
            const isOld = String(body.address_type ?? body.addressType).trim().toLowerCase() === 'old';
            target.addressType = isOld ? 'old' : 'new';
            target.address_type = target.addressType;
            target.isOldAddress = isOld;
            if (!isOld) {
              target.districtCode = null;
              target.district_code = null;
              target.districtName = null;
              target.district_name = null;
            }
          }
          ['provinceCode', 'provinceName', 'districtCode', 'districtName', 'wardCode', 'wardName', 'streetDetail'].forEach((k) => {
            const snake = k.replace(/[A-Z]/g, (m) => '_' + m.toLowerCase());
            if (body[k] !== undefined || body[snake] !== undefined) {
              const v = body[k] !== undefined ? body[k] : body[snake];
              target[k] = v;
              target[snake] = v;
            }
          });
          if (body.oldAddressNote !== undefined) target.oldAddressNote = body.oldAddressNote;
        }
        target.updatedAt = new Date().toISOString();
        const saved = upsertSharedOrder(target);
        emitRealtimeSync('ORDER_UPDATED', saved);
        return { success: true, message: 'Cập nhật đơn hàng thành công!', data: saved };
      }
    }

    return null;
  };

  function isServerAuthoritativeMutation(method, endpoint) {
    const m = String(method || 'GET').toUpperCase();
    if (m === 'GET' || m === 'HEAD' || m === 'OPTIONS') return false;
    const cleanPath = String(endpoint || '').split('?')[0].toLowerCase();
    // Cho phép đồng bộ giỏ hàng/wishlist tạm hoặc chat AI khi offline, nhưng CHẶN báo thành công giả cho mọi thao tác nghiệp vụ quan trọng
    if (cleanPath.endsWith('/api/auth/sync-state') || cleanPath.endsWith('/api/chat')) {
      return false;
    }
    return true;
  }

  async function request(endpoint, options = {}) {
    const method = (options.method || 'GET').toUpperCase();
    const rawBody = options.body;
    const isCriticalWrite = isServerAuthoritativeMutation(method, endpoint);

    // Chỉ dùng offline fallback tức thời cho các truy vấn ĐỌC (GET) nếu người dùng chủ động bật minigt_offline_force
    if (!isCriticalWrite && (isLocalEnvironment() && localStorage.getItem('minigt_offline_force') === 'true')) {
      const fallbackResult = handleOfflineFallback(endpoint, { method, body: rawBody });
      if (fallbackResult) return fallbackResult;
    }

    const isHttp = endpoint.startsWith('http');
    const directNode = isDirectNodeServer();
    // Khi chạy trực tiếp trên server Node (port 5000 hoặc MINIGT_API_BASE): luôn gọi thẳng local, tuyệt đối không failover sang Cloud Vercel
    const shouldUseCloudFirst = !directNode && isLocalEnvironment() && localServerOffline && !isHttp && API_BASE && API_BASE !== CLOUD_BACKEND_URL;
    let primaryUrl = isHttp
      ? endpoint
      : (shouldUseCloudFirst ? (CLOUD_BACKEND_URL + endpoint) : (API_BASE + endpoint));

    const headers = Object.assign({
      'Accept': 'application/json'
    }, options.headers || {});

    const token = getToken(endpoint);
    if (token && !headers['Authorization']) {
      headers['Authorization'] = `Bearer ${token}`;
    }

    if (options.body && typeof options.body === 'object' && !(options.body instanceof FormData)) {
      headers['Content-Type'] = 'application/json';
      options.body = JSON.stringify(options.body);
    }

    const config = Object.assign({}, options, { headers });
    if (method === 'GET' && (endpoint.includes('/products') || endpoint.includes('/chat') || endpoint.includes('/settings') || endpoint.includes('/ads')) && !config.cache) {
      config.cache = 'no-store';
    }

    let response;
    // Chỉ đặt timeout ngắn 1500ms cho GET probe khi đang ở Live Server (không phải direct Node server) để failover nhanh nếu port 5000 chưa bật.
    // Tuyệt đối không ngắt ở 1500ms đối với direct Node server hoặc các thao tác ghi (POST/PUT/PATCH/DELETE).
    const isShortLocalGetProbe = !directNode && !isCriticalWrite && method === 'GET' && isLocalEnvironment() && !shouldUseCloudFirst && !isHttp && primaryUrl.includes(':5000');
    const isLocalWriteWithFloor = !directNode && isCriticalWrite && isLocalEnvironment() && !shouldUseCloudFirst && !isHttp && primaryUrl.includes(':5000');
    try {
      if (isShortLocalGetProbe || isLocalWriteWithFloor) {
        const controller = new AbortController();
        const timeoutMs = isShortLocalGetProbe ? 1500 : 15000;
        const timeoutId = setTimeout(() => controller.abort(), timeoutMs);
        const localConfig = Object.assign({}, config, { signal: controller.signal });
        try {
          response = await fetch(primaryUrl, localConfig);
        } finally {
          clearTimeout(timeoutId);
        }
      } else {
        response = await fetch(primaryUrl, config);
      }

      if (response && response.ok && !shouldUseCloudFirst && isLocalEnvironment()) {
        localServerOffline = false;
        try {
          sessionStorage.removeItem('minigt_local_offline');
          localStorage.removeItem('minigt_local_offline_timestamp');
        } catch (_) {}
      }
    } catch (netErr) {
      // Chỉ failover sang Cloud Backend Vercel khi KHÔNG phải direct Node server (port 5000 / MINIGT_API_BASE)
      // và không tự ý failover nếu đây là thao tác ghi bị timeout sau khi server vẫn có thể đang xử lý.
      const canFailoverToCloud = !directNode && isLocalEnvironment() && !isHttp && API_BASE && API_BASE !== CLOUD_BACKEND_URL && !shouldUseCloudFirst && !(isCriticalWrite && netErr && netErr.name === 'AbortError');
      if (canFailoverToCloud) {
        localServerOffline = true;
        try {
          sessionStorage.setItem('minigt_local_offline', 'true');
          localStorage.setItem('minigt_local_offline_timestamp', String(Date.now()));
        } catch (_) {}
        try {
          const cloudUrl = CLOUD_BACKEND_URL + endpoint;
          response = await fetch(cloudUrl, config);
          if (response && (response.ok || response.status < 500)) {
            // Kết nối Cloud Backend thành công
          }
        } catch (cloudErr) {
          // Cả port 5000 và Cloud Backend đều không kết nối được
          response = null;
        }
      }

      if (!response) {
        if (!isCriticalWrite && isLocalEnvironment()) {
          localServerOffline = true;
          try { sessionStorage.setItem('minigt_local_offline', 'true'); } catch (_) {}
          const fallbackResult = handleOfflineFallback(endpoint, {
            method,
            body: rawBody
          });
          if (fallbackResult) {
            return fallbackResult;
          }
        }

        console.warn('[API ERROR]:', endpoint, netErr);
        throw new ApiError(
          isCriticalWrite
            ? 'Mất kết nối tới máy chủ! Thao tác chưa được lưu hoặc đồng bộ lên hệ thống, vui lòng kiểm tra mạng và thử lại.'
            : 'Không thể kết nối đến máy chủ. Vui lòng kiểm tra kết nối mạng!',
          0,
          'NETWORK_ERROR'
        );
      }
    }
    
    const contentType = response.headers.get('content-type') || '';
    let data = null;

    if (contentType.includes('application/json')) {
      try {
        data = await response.json();
      } catch (jsonErr) {
        data = { success: false, message: 'Dữ liệu máy chủ trả về không đúng định dạng JSON' };
      }
    } else {
      if (!isCriticalWrite) {
        const fallbackResult = handleOfflineFallback(endpoint, { method, body: rawBody });
        if (fallbackResult) return fallbackResult;
      }
      const text = await response.text();
      data = {
        success: false,
        message: isCriticalWrite
          ? 'Máy chủ không phản hồi dữ liệu hợp lệ (thao tác chưa được đồng bộ). Vui lòng thử lại!'
          : (text.slice(0, 300) || `Lỗi HTTP: ${response.status}`),
        data: null
      };
    }

    if (!response.ok) {
      const errorCode = (data && data.code) ? data.code : 'API_ERROR';
      const errorMsg = data && (data.message || data.error) ? (data.message || data.error) : `Lỗi máy chủ (${response.status})`;
      if (response.status === 403 && errorCode === 'PIN_REQUIRED' && typeof global.dispatchEvent === 'function') {
        try {
          global.dispatchEvent(new CustomEvent('minigt:pin_required', { detail: data || {} }));
        } catch (_) {}
      }
      throw new ApiError(errorMsg, response.status, errorCode, (data && data.details) || null, data || null);
    }

    if (data && typeof data === 'object' && endpoint.includes('/api/auth/forgot')) {
      delete data.otp;
      delete data.devOtp;
      if (typeof data.message === 'string' && (data.message.includes('tự động điền') || data.message.includes('Mã OTP khôi phục') || data.message.includes('Mã dự phòng'))) {
        data.message = `Mã xác thực OTP gồm 6 chữ số đã được gửi trực tiếp tới Gmail (${data.email || ''}). Vui lòng mở Gmail để lấy mã xác nhận!`;
      }
    }

    // Nếu lấy danh sách hoặc chi tiết sản phẩm từ backend, chuẩn hóa Giá Box / Giá Card, % Giảm giá, Ảnh Gallery & Đã bán thật
    if (method === 'GET' && endpoint.includes('/products') && data && Array.isArray(data.data)) {
      data.data = data.data.map(normalizeProductObject);
      // Đồng bộ ngược danh sách sản phẩm sống từ PostgreSQL vào LocalStorage để không bao giờ bị tồn đọng xe đã xóa / giá cũ
      if (/^\/(?:api\/)?products(?:\?(?:limit=\d+|_=\d+)(?:&(?:limit=\d+|_=\d+))*)?$/i.test(endpoint)) {
        try { saveSharedProducts(data.data); } catch (_) {}
      }
    } else if (
      !endpoint.includes('/reviews') &&
      (endpoint.includes('/products/') || endpoint === '/api/admin/products' || endpoint === '/admin/products') &&
      data &&
      data.data &&
      typeof data.data === 'object' &&
      !Array.isArray(data.data) &&
      (data.data.sku !== undefined || data.data.Sku !== undefined || data.data.name !== undefined || data.data.Name !== undefined)
    ) {
      data.data = normalizeProductObject(data.data);
    }

    // Đồng bộ tài khoản người dùng đăng nhập thành công vào Shared Users LocalStorage
    if (data && data.success && (endpoint.includes('/api/auth/login') || endpoint.includes('/api/auth/google') || endpoint.includes('/api/auth/profile'))) {
      const u = data.user || data.data?.user || (data.data && (data.data.id || data.data.userId) ? data.data : null);
      if (u && (u.email || u.Email)) {
        try {
          const allU = getSharedUsers();
          const cleanEmail = (u.email || u.Email || '').trim().toLowerCase();
          const existIdx = allU.findIndex(x => (x.email && x.email.toLowerCase() === cleanEmail) || (u.id && (x.id == u.id || x.userId == u.id)));
          if (existIdx >= 0) {
            allU[existIdx] = Object.assign({}, allU[existIdx], u);
          } else {
            allU.unshift(u);
          }
          saveSharedUsers(allU);
        } catch (_) {}
      }
    }

    syncOrderSideEffects(endpoint, method, data);

    return data;
  }

  const resolveUrl = (endpoint = '') => {
    const ep = String(endpoint || '');
    if (!ep || ep.startsWith('http')) return ep;
    const shouldUseCloudFirst = isLocalEnvironment() && localServerOffline && API_BASE && API_BASE !== CLOUD_BACKEND_URL;
    return shouldUseCloudFirst ? (CLOUD_BACKEND_URL + ep) : (API_BASE + ep);
  };

  const api = {
    BASE_URL: API_BASE,
    CLOUD_BACKEND_URL,
    resolveUrl,
    resolveImageUrl: resolveImageUrlForClient,
    ApiError,
    isLocalEnvironment,   // <-- Thêm dòng này để hết lỗi TypeError ở admin.js:134
    isDirectNodeServer,   // <-- Thêm dòng này
    isAdminContext,
    getToken,
    getCurrentUser,
    setAuthSession,
    clearAuthSession,
    getSharedOrders,
    upsertSharedOrder,
    upsertSharedOrdersBatch,
    getSharedProducts,
    saveSharedProducts,
    getSharedUsers,
    saveSharedUsers,
    getSharedSubscribers,
    saveSharedSubscribers,
    getSharedCategories,
    saveSharedCategories,
    normalizeProductObject,
    getMyOrderCodes,
    addMyOrderCode,
    emitRealtimeSync,
    TAB_INSTANCE_ID,
    normalizeOrderObject,
    isLocalServerOffline: () => localServerOffline,
    isOffline: () => localServerOffline,

    notifications: {
      getCustomer(params = {}) {
        return api.get('/api/notifications/customer', params);
      },
      markCustomerRead(payload = {}) {
        return api.post('/api/notifications/customer/read', payload);
      }
    },

    orders: {
      updateItems(orderCode, items) {
        const cleanCode = encodeURIComponent(String(orderCode || '').trim().toUpperCase());
        const body = Array.isArray(items) ? { items } : (items || {});
        return api.patch(`/api/orders/${cleanCode}/items`, body);
      }
    },

    verifyAdminPin(pin) {
      return api.post('/api/admin/verify-pin', { pin: String(pin ?? '').trim() });
    },

    createAdminUser(payload = {}) {
      return api.post('/api/admin/users', payload);
    },

    updateAdminUser(id, payload = {}) {
      return api.put(`/api/admin/users/${encodeURIComponent(id)}`, payload);
    },

    updateAdminUserPin(id, pin) {
      return api.put(`/api/admin/users/${encodeURIComponent(id)}/pin`, { pin: String(pin ?? '').trim() });
    },

    updateAdminUserRole(id, role, pin) {
      const body = { role };
      if (pin !== undefined && pin !== null && String(pin).trim() !== '') {
        body.pin = String(pin).trim();
      }
      return api.put(`/api/admin/users/${encodeURIComponent(id)}/role`, body);
    },

    getAuditLogs(params = {}) {
      return api.get('/api/admin/audit-logs', params);
    },

    get(url, params = {}) {
      let finalUrl = url;
      const query = Object.entries(params)
        .filter(([_, v]) => v !== undefined && v !== null && v !== '')
        .map(([k, v]) => `${encodeURIComponent(k)}=${encodeURIComponent(v)}`)
        .join('&');
      if (query) {
        finalUrl += (url.includes('?') ? '&' : '?') + query;
      }
      return request(finalUrl, { method: 'GET' });
    },

    post(url, body = {}) {
      return request(url, { method: 'POST', body });
    },

    put(url, body = {}) {
      return request(url, { method: 'PUT', body });
    },

    patch(url, body = {}) {
      return request(url, { method: 'PATCH', body });
    },

    delete(url) {
      return request(url, { method: 'DELETE' });
    }
  };

  // Khi ở môi trường local nhưng server 5000 đang offline:
  // Thăm dò nhẹ định kỳ để tự động kết nối lại cổng 5000 ngay khi người dùng khởi động server
  if (isLocalEnvironment() && typeof window !== 'undefined') {
    const probeLocalServerHealth = async () => {
      if (!localServerOffline) return;
      try {
        const pingHost = (window.location && window.location.hostname && window.location.hostname !== '0.0.0.0' && window.location.protocol !== 'file:')
          ? window.location.hostname
          : '127.0.0.1';
        const pingRes = await fetch(`http://${pingHost}:5000/api/health`, { cache: 'no-store' });
        if (pingRes.ok) {
          localServerOffline = false;
          try { sessionStorage.removeItem('minigt_local_offline'); } catch (_) {}
          emitRealtimeSync('SERVER_RECONNECTED', { time: Date.now() });
        }
      } catch (_) {}
    };
    setInterval(probeLocalServerHealth, 15000);
  }

  global.api = api;
  global.upsertSharedOrdersBatch = upsertSharedOrdersBatch;
})(typeof window !== 'undefined' ? window : this);
