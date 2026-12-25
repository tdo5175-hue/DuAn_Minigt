-- =====================================================================
-- CƠ SỞ DỮ LIỆU: MINI GT STORE BIÊN HÒA (SĂN XE BIÊN HÒA)
-- HỆ QUẢN TRỊ: PostgreSQL 15+ / Supabase Cloud
-- PHẠM VI: Toàn bộ 27 bảng nghiệp vụ + View vw_productlist + Dữ liệu mẫu
-- ĐỒ ÁN CUỐI KHÓA — TRƯỜNG ĐẠI HỌC LẠC HỒNG (LHU)
-- Nhóm 2: Đỗ Quốc Thịnh & Nguyễn Đình Nam
-- =====================================================================

BEGIN;

-- =====================================================================
-- 1. NHÓM DANH MỤC & SẢN PHẨM (QUAN HỆ 1-N: Categories -> Products -> ProductImages)
-- =====================================================================
CREATE TABLE IF NOT EXISTS categories (
    categoryid  SERIAL PRIMARY KEY,
    slug        VARCHAR(50) NOT NULL UNIQUE,
    name        VARCHAR(100) NOT NULL,
    description VARCHAR(255),
    imageurl    VARCHAR(255),
    sortorder   INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS products (
    productid        SERIAL PRIMARY KEY,
    sku              VARCHAR(30) NOT NULL UNIQUE,
    carnumber        VARCHAR(20),
    name             VARCHAR(200) NOT NULL,
    slug             VARCHAR(200) NOT NULL,
    categoryid       INTEGER NOT NULL REFERENCES categories(categoryid) ON UPDATE CASCADE,
    brand            VARCHAR(100) NOT NULL DEFAULT 'MINI GT',
    scale            VARCHAR(20) NOT NULL DEFAULT '1:64',
    packagingtype    VARCHAR(20) NOT NULL DEFAULT 'both',
    pricebox         NUMERIC(18,2) NOT NULL DEFAULT 0,
    pricecard        NUMERIC(18,2) NOT NULL DEFAULT 0,
    discountpercent  INTEGER NOT NULL DEFAULT 0,
    price            NUMERIC(18,2) NOT NULL DEFAULT 0,
    oldprice         NUMERIC(18,2),
    depositamount    NUMERIC(18,2),
    editionnote      VARCHAR(150),
    preorderdeadline DATE,
    stockbox         INTEGER NOT NULL DEFAULT 0,
    stockcard        INTEGER NOT NULL DEFAULT 0,
    stock            INTEGER NOT NULL DEFAULT 0,
    imageurl         TEXT NOT NULL,
    cardimageurl     TEXT,
    description      TEXT,
    status           VARCHAR(20) NOT NULL DEFAULT 'in_stock',
    releasedate      DATE,
    expecteddelivery VARCHAR(100),
    depositpercent   INTEGER DEFAULT 30,
    isfeatured       BOOLEAN NOT NULL DEFAULT FALSE,
    isnew            BOOLEAN NOT NULL DEFAULT FALSE,
    isactive         BOOLEAN NOT NULL DEFAULT TRUE,
    extracategoryids TEXT,
    display_order    INTEGER,
    ribbon_label     TEXT,
    ribbon_color     TEXT,
    ribbon_rot       INTEGER,
    brand_logo_key   TEXT,
    spec_attributes  JSONB NOT NULL DEFAULT '[]'::jsonb,
    box_img_scale    INTEGER,
    card_img_scale   INTEGER,
    createdat        TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updatedat        TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS idx_products_category ON products (categoryid);
CREATE INDEX IF NOT EXISTS idx_products_status_active ON products (isactive, status);
CREATE INDEX IF NOT EXISTS idx_products_display_order ON products (display_order ASC NULLS LAST, productid DESC);

CREATE TABLE IF NOT EXISTS productimages (
    imageid   SERIAL PRIMARY KEY,
    productid INTEGER NOT NULL REFERENCES products(productid) ON DELETE CASCADE,
    imageurl  TEXT NOT NULL,
    sortorder INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS uploadedimages (
    imageid   SERIAL PRIMARY KEY,
    filename  VARCHAR(255) NOT NULL,
    mimetype  VARCHAR(50) DEFAULT 'image/webp',
    data      TEXT NOT NULL,
    filesize  INTEGER NOT NULL DEFAULT 0,
    createdat TIMESTAMP NOT NULL DEFAULT NOW()
);

-- =====================================================================
-- 2. NHÓM NGƯỜI DÙNG, PHÂN QUYỀN 2 CẤP, PIN 6 SỐ & ĐỊA CHỈ HÀNH CHÍNH VN
-- =====================================================================
CREATE TABLE IF NOT EXISTS users (
    userid                 SERIAL PRIMARY KEY,
    fullname               VARCHAR(100) NOT NULL,
    email                  VARCHAR(150) NOT NULL UNIQUE,
    passwordhash           VARCHAR(255),
    googleid               VARCHAR(100),
    avatarurl              VARCHAR(500) DEFAULT 'image/anh-clone.jpg',
    phone                  VARCHAR(20),
    address                VARCHAR(255),
    authprovider           VARCHAR(20) NOT NULL DEFAULT 'local',
    role                   VARCHAR(20) NOT NULL DEFAULT 'customer',
    isactive               BOOLEAN NOT NULL DEFAULT TRUE,
    createdat              TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    lastloginat            TIMESTAMPTZ,
    cartdata               JSONB DEFAULT '[]'::jsonb,
    wishlistdata           JSONB DEFAULT '[]'::jsonb,
    profilemeta            JSONB DEFAULT '{}'::jsonb,
    stateupdatedat         TIMESTAMP DEFAULT NOW(),
    address_type           VARCHAR(10) DEFAULT 'new',
    province_code          VARCHAR(32),
    province_name          VARCHAR(150),
    district_code          VARCHAR(32),
    district_name          VARCHAR(150),
    ward_code              VARCHAR(32),
    ward_name              VARCHAR(150),
    street_detail          TEXT,
    vip_level              INTEGER NOT NULL DEFAULT 1,
    total_spent            NUMERIC(18,2) NOT NULL DEFAULT 0,
    is_super_admin         BOOLEAN NOT NULL DEFAULT FALSE,
    admin_pin_hash         TEXT,
    pin_failed_attempts    INTEGER NOT NULL DEFAULT 0,
    pin_locked_until       TIMESTAMPTZ,
    admin_notes            TEXT,
    disable_seasonal_theme BOOLEAN NOT NULL DEFAULT FALSE,
    last_active_at         TIMESTAMPTZ,
    loyalty_points         INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS otp_codes (
    identifier VARCHAR(255) PRIMARY KEY,
    otp        VARCHAR(16) NOT NULL,
    expires_at BIGINT NOT NULL,
    created_at TIMESTAMP DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS productreviews (
    reviewid  SERIAL PRIMARY KEY,
    productid INTEGER NOT NULL REFERENCES products(productid) ON DELETE CASCADE,
    userid    INTEGER NOT NULL REFERENCES users(userid) ON DELETE CASCADE,
    rating    SMALLINT NOT NULL CHECK (rating BETWEEN 1 AND 5),
    comment   VARCHAR(1000),
    createdat TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- =====================================================================
-- 3. NHÓM ĐƠN HÀNG & CHI TIẾT ĐƠN HÀNG (QUAN HỆ 1-N & N-N: Orders <-> Products)
-- =====================================================================
CREATE TABLE IF NOT EXISTS orders (
    orderid          SERIAL PRIMARY KEY,
    ordercode        VARCHAR(30) NOT NULL UNIQUE,
    userid           INTEGER REFERENCES users(userid) ON DELETE SET NULL,
    fullname         VARCHAR(100) NOT NULL,
    phone            VARCHAR(20) NOT NULL,
    email            VARCHAR(150),
    address          VARCHAR(255) NOT NULL,
    note             VARCHAR(500),
    shippingmethod   VARCHAR(20) NOT NULL DEFAULT 'SPX',
    paymentmethod    VARCHAR(30) NOT NULL DEFAULT 'BANK_TRANSFER',
    paymentstatus    VARCHAR(20) NOT NULL DEFAULT 'UNPAID',
    cancelreason     VARCHAR(255),
    receiptimage     VARCHAR(500),
    subtotal         NUMERIC(18,2) NOT NULL DEFAULT 0,
    shippingfee      NUMERIC(18,2) NOT NULL DEFAULT 0,
    total            NUMERIC(18,2) NOT NULL DEFAULT 0,
    depositamount    NUMERIC(18,2) NOT NULL DEFAULT 0,
    stockreserved    BOOLEAN NOT NULL DEFAULT FALSE,
    trackingcode     VARCHAR(100),
    trackingcarrier  VARCHAR(50),
    haspreorder      BOOLEAN NOT NULL DEFAULT FALSE,
    preorderexpected VARCHAR(100),
    preordernotified BOOLEAN NOT NULL DEFAULT FALSE,
    status           VARCHAR(30) NOT NULL DEFAULT 'PENDING',
    address_type     VARCHAR(10) DEFAULT 'new',
    province_code    VARCHAR(32),
    province_name    VARCHAR(150),
    district_code    VARCHAR(32),
    district_name    VARCHAR(150),
    ward_code        VARCHAR(32),
    ward_name        VARCHAR(150),
    street_detail    TEXT,
    pickup_date      DATE,
    pickup_expires_at TIMESTAMPTZ,
    createdat        TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updatedat        TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS idx_orders_user_created ON orders (userid, createdat DESC);
CREATE INDEX IF NOT EXISTS idx_orders_status_created ON orders (status, createdat DESC);

CREATE TABLE IF NOT EXISTS orderitems (
    orderitemid     SERIAL PRIMARY KEY,
    orderid         INTEGER NOT NULL REFERENCES orders(orderid) ON DELETE CASCADE,
    productid       INTEGER NOT NULL REFERENCES products(productid) ON UPDATE CASCADE,
    productname     VARCHAR(200) NOT NULL,
    packagingoption VARCHAR(20) NOT NULL DEFAULT 'box',
    unitprice       NUMERIC(18,2) NOT NULL,
    quantity        INTEGER NOT NULL DEFAULT 1 CHECK (quantity > 0),
    linetotal       NUMERIC(18,2)
);

CREATE INDEX IF NOT EXISTS idx_orderitems_order ON orderitems (orderid);
CREATE INDEX IF NOT EXISTS idx_orderitems_product ON orderitems (productid);

CREATE TABLE IF NOT EXISTS orderstatushistory (
    historyid  SERIAL PRIMARY KEY,
    orderid    INTEGER NOT NULL REFERENCES orders(orderid) ON DELETE CASCADE,
    fromstatus VARCHAR(30),
    tostatus   VARCHAR(30) NOT NULL,
    note       VARCHAR(500),
    changedby  INTEGER REFERENCES users(userid) ON DELETE SET NULL,
    createdat  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- =====================================================================
-- 4. MÃ GIẢM GIÁ, ĐIỂM TÍCH LŨY & NHIỆM VỤ ĐỔI QUÀ (LOYALTY)
-- =====================================================================
CREATE TABLE IF NOT EXISTS coupons (
    couponid       SERIAL PRIMARY KEY,
    code           VARCHAR(50) NOT NULL UNIQUE,
    description    VARCHAR(255) NOT NULL,
    discounttype   VARCHAR(20) NOT NULL DEFAULT 'amount',
    discountvalue  NUMERIC(18,2) NOT NULL,
    minorderamount NUMERIC(18,2) DEFAULT 0,
    maxdiscount    NUMERIC(18,2),
    usagelimit     INTEGER DEFAULT 100,
    usedcount      INTEGER DEFAULT 0,
    startdate      TIMESTAMP DEFAULT NOW(),
    enddate        TIMESTAMP,
    isactive       BOOLEAN DEFAULT TRUE,
    owner_user_id  INTEGER REFERENCES users(userid) ON DELETE SET NULL,
    createdat      TIMESTAMP DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS coupon_usages (
    usage_id   SERIAL PRIMARY KEY,
    coupon_id  INTEGER REFERENCES coupons(couponid) ON DELETE SET NULL,
    code       VARCHAR(50) NOT NULL,
    order_id   INTEGER REFERENCES orders(orderid) ON DELETE SET NULL,
    order_code VARCHAR(100),
    user_id    INTEGER REFERENCES users(userid) ON DELETE SET NULL,
    phone      VARCHAR(50),
    email      VARCHAR(150),
    created_at TIMESTAMP DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS loyalty_missions (
    id                  SERIAL PRIMARY KEY,
    code                VARCHAR(80) NOT NULL UNIQUE,
    title               TEXT NOT NULL,
    description         TEXT NOT NULL DEFAULT '',
    mission_type        VARCHAR(40) NOT NULL,
    points_reward       INTEGER NOT NULL DEFAULT 5,
    start_at            TIMESTAMPTZ,
    end_at              TIMESTAMPTZ,
    max_claims_per_user INTEGER DEFAULT 1,
    is_system           BOOLEAN NOT NULL DEFAULT FALSE,
    is_active           BOOLEAN NOT NULL DEFAULT TRUE,
    created_at          TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at          TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS loyalty_mission_claims (
    id             SERIAL PRIMARY KEY,
    user_id        INTEGER NOT NULL REFERENCES users(userid) ON DELETE CASCADE,
    mission_code   VARCHAR(80) NOT NULL,
    period_key     VARCHAR(80) NOT NULL,
    points_awarded INTEGER NOT NULL,
    created_at     TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (user_id, mission_code, period_key)
);

CREATE TABLE IF NOT EXISTS loyalty_rewards (
    id               SERIAL PRIMARY KEY,
    title            TEXT NOT NULL,
    description      TEXT NOT NULL DEFAULT '',
    reward_type      VARCHAR(20) NOT NULL,
    points_cost      INTEGER NOT NULL,
    discount_type    VARCHAR(20) DEFAULT 'amount',
    discount_value   NUMERIC(18,2) DEFAULT 0,
    min_order_amount NUMERIC(18,2) DEFAULT 0,
    max_discount     NUMERIC(18,2),
    valid_days       INTEGER DEFAULT 30,
    product_id       INTEGER REFERENCES products(productid) ON DELETE SET NULL,
    pack_type        VARCHAR(16) DEFAULT 'box',
    stock_limit      INTEGER,
    redeemed_count   INTEGER NOT NULL DEFAULT 0,
    image_url        TEXT,
    is_active        BOOLEAN NOT NULL DEFAULT TRUE,
    created_at       TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at       TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS loyalty_redemptions (
    id              SERIAL PRIMARY KEY,
    user_id         INTEGER NOT NULL REFERENCES users(userid) ON DELETE CASCADE,
    reward_id       INTEGER REFERENCES loyalty_rewards(id) ON DELETE SET NULL,
    reward_type     VARCHAR(20) NOT NULL,
    reward_title    TEXT NOT NULL,
    points_spent    INTEGER NOT NULL,
    coupon_code     VARCHAR(50),
    order_id        INTEGER REFERENCES orders(orderid) ON DELETE SET NULL,
    order_code      VARCHAR(40),
    redemption_code VARCHAR(40),
    status          VARCHAR(30) NOT NULL DEFAULT 'PENDING_CONTACT',
    created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS loyalty_transactions (
    id            SERIAL PRIMARY KEY,
    user_id       INTEGER NOT NULL REFERENCES users(userid) ON DELETE CASCADE,
    delta_points  INTEGER NOT NULL,
    balance_after INTEGER NOT NULL,
    type          VARCHAR(50) NOT NULL,
    reference_id  VARCHAR(100),
    note          TEXT,
    created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- =====================================================================
-- 5. HỆ THỐNG AI CHATBOX 4 TẦNG, THÔNG BÁO 2 CHIỀU & QUOTA AI
-- =====================================================================
CREATE TABLE IF NOT EXISTS chat_conversations (
    id                      SERIAL PRIMARY KEY,
    session_id              VARCHAR(100) NOT NULL UNIQUE,
    user_id                 INTEGER REFERENCES users(userid) ON DELETE SET NULL,
    customer_name           VARCHAR(150) DEFAULT 'Khách hàng',
    customer_email          VARCHAR(150),
    customer_phone          VARCHAR(40),
    status                  VARCHAR(50) DEFAULT 'bot_active',
    unread_admin            INTEGER DEFAULT 0,
    unread_customer         INTEGER DEFAULT 0,
    pending_admin_count     INTEGER DEFAULT 0,
    last_escalated_at       TIMESTAMP,
    last_escalated_question TEXT,
    is_pinned               BOOLEAN NOT NULL DEFAULT FALSE,
    pinned_at               TIMESTAMP,
    pinned_by               INTEGER REFERENCES users(userid) ON DELETE SET NULL,
    created_at              TIMESTAMP DEFAULT NOW(),
    updated_at              TIMESTAMP DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS chat_messages (
    id                  SERIAL PRIMARY KEY,
    conversation_id     INTEGER NOT NULL REFERENCES chat_conversations(id) ON DELETE CASCADE,
    sender_type         VARCHAR(20) NOT NULL,
    sender_name         VARCHAR(150) NOT NULL,
    message             TEXT NOT NULL,
    is_escalation       BOOLEAN DEFAULT FALSE,
    needs_admin_reply   BOOLEAN DEFAULT FALSE,
    escalation_resolved BOOLEAN DEFAULT FALSE,
    escalation_reason   VARCHAR(60),
    context_snapshot    JSONB,
    reply_to_message_id INTEGER,
    reply_to_preview    TEXT,
    created_at          TIMESTAMP DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_chat_messages_conv ON chat_messages (conversation_id, id ASC);

CREATE TABLE IF NOT EXISTS ai_usage_daily (
    usage_date        DATE NOT NULL,
    provider          VARCHAR(32) NOT NULL,
    api_calls         INTEGER NOT NULL DEFAULT 0,
    chat_replies      INTEGER NOT NULL DEFAULT 0,
    tool_calls        INTEGER NOT NULL DEFAULT 0,
    rate_limit_429    INTEGER NOT NULL DEFAULT 0,
    errors            INTEGER NOT NULL DEFAULT 0,
    prompt_tokens     BIGINT NOT NULL DEFAULT 0,
    completion_tokens BIGINT NOT NULL DEFAULT 0,
    total_latency_ms  BIGINT NOT NULL DEFAULT 0,
    last_model        VARCHAR(80),
    last_error        TEXT,
    updated_at        TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    PRIMARY KEY (usage_date, provider)
);

CREATE TABLE IF NOT EXISTS notifications (
    id         SERIAL PRIMARY KEY,
    audience   VARCHAR(20) NOT NULL DEFAULT 'customer',
    user_id    INTEGER REFERENCES users(userid) ON DELETE CASCADE,
    order_id   INTEGER REFERENCES orders(orderid) ON DELETE SET NULL,
    order_code VARCHAR(50),
    event_type VARCHAR(50) NOT NULL,
    title      VARCHAR(255) NOT NULL,
    message    TEXT NOT NULL,
    title_en   VARCHAR(255),
    message_en TEXT,
    metadata   JSONB DEFAULT '{}'::jsonb,
    is_read    BOOLEAN NOT NULL DEFAULT FALSE,
    read_at    TIMESTAMP,
    created_at TIMESTAMP NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_notif_customer_unread ON notifications (audience, user_id, is_read, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_notif_admin_feed ON notifications (audience, is_read, created_at DESC);

-- =====================================================================
-- 6. QUẢNG CÁO POPUP, CÀI ĐẶT CMS, BẢN TIN, PHÂN TÍCH QUAN TÂM & AUDIT LOG
-- =====================================================================
CREATE TABLE IF NOT EXISTS store_ads (
    id            SERIAL PRIMARY KEY,
    title         TEXT DEFAULT '',
    image_url     TEXT NOT NULL,
    link_url      TEXT DEFAULT '',
    sort_order    INTEGER NOT NULL DEFAULT 1,
    display_width INTEGER NOT NULL DEFAULT 640,
    aspect_ratio  VARCHAR(20) NOT NULL DEFAULT 'auto',
    image_fit     VARCHAR(16) NOT NULL DEFAULT 'contain',
    start_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    end_at        TIMESTAMPTZ,
    is_active     BOOLEAN NOT NULL DEFAULT TRUE,
    created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at    TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS settings (
    settingkey   VARCHAR(100) PRIMARY KEY,
    settingvalue TEXT,
    updatedat    TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS newsletter (
    subscriberid   SERIAL PRIMARY KEY,
    email          VARCHAR(150) NOT NULL UNIQUE,
    createdat      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    lastmailsentat TIMESTAMPTZ,
    mailstatus     VARCHAR(30) DEFAULT 'pending'
);

CREATE TABLE IF NOT EXISTS product_click_stats (
    product_id         INTEGER PRIMARY KEY REFERENCES products(productid) ON DELETE CASCADE,
    total_clicks       INTEGER NOT NULL DEFAULT 0,
    unique_user_clicks INTEGER NOT NULL DEFAULT 0,
    last_clicked_at    TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS user_product_clicks (
    user_id         INTEGER NOT NULL REFERENCES users(userid) ON DELETE CASCADE,
    product_id      INTEGER NOT NULL REFERENCES products(productid) ON DELETE CASCADE,
    click_count     INTEGER NOT NULL DEFAULT 0,
    last_clicked_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    PRIMARY KEY (user_id, product_id)
);

CREATE TABLE IF NOT EXISTS admin_audit_logs (
    id          SERIAL PRIMARY KEY,
    admin_id    INTEGER REFERENCES users(userid) ON DELETE SET NULL,
    admin_email VARCHAR(255) NOT NULL,
    admin_name  VARCHAR(255) NOT NULL DEFAULT '',
    admin_role  VARCHAR(50) NOT NULL DEFAULT 'admin',
    action      VARCHAR(100) NOT NULL,
    target_type VARCHAR(100),
    target_id   VARCHAR(120),
    summary     TEXT NOT NULL DEFAULT '',
    ip_address  VARCHAR(100),
    created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_audit_logs_created ON admin_audit_logs (created_at DESC);

-- =====================================================================
-- 7. VIEW TỔNG HỢP SẢN PHẨM & DANH MỤC
-- =====================================================================
CREATE OR REPLACE VIEW vw_productlist AS
SELECT
    p.productid, p.sku, p.carnumber, p.name, p.slug, p.brand, p.scale,
    p.packagingtype, p.pricebox, p.pricecard, p.discountpercent,
    p.price, p.oldprice, p.depositamount, p.stockbox, p.stockcard, p.stock,
    p.editionnote, p.preorderdeadline, p.imageurl, p.description, p.status,
    p.isfeatured, p.isnew, p.isactive, p.createdat, p.updatedat,
    c.categoryid, c.slug AS categoryslug, c.name AS categoryname
FROM products p
JOIN categories c ON c.categoryid = p.categoryid;

-- =====================================================================
-- 8. DỮ LIỆU MẪU KHỞI TẠO (IDEMPOTENT SEED DATA)
-- =====================================================================
INSERT INTO categories (slug, name, description, sortorder) VALUES
    ('pre-order', 'Pre-Order 2026', 'Các mẫu xe đặt cọc trước chính hãng TSM-Model', 1),
    ('lbwk', 'Liberty Walk LBWK', 'Dòng xe độ thân rộng Widebody Liberty Walk', 2),
    ('f1-racing', 'Formula 1 Racing', 'Xe đua F1 chính hãng Red Bull, Mercedes, Aston Martin', 3),
    ('secret-chase', 'Secret Chase & Limited', 'Phiên bản giới hạn, Chase và AO Racing', 4),
    ('jdm-street', 'JDM & Street Tuners', 'Xe thể thao đường phố Nhật Bản 1:64', 5)
ON CONFLICT (slug) DO NOTHING;

INSERT INTO products (
    sku, carnumber, name, slug, categoryid, brand, scale, packagingtype,
    pricebox, pricecard, discountpercent, price, stockbox, stockcard, stock,
    imageurl, description, status, isfeatured, isnew, display_order
)
SELECT
    v.sku, v.carnumber, v.name, v.slug, c.categoryid, v.brand, '1:64', 'both',
    v.pricebox, v.pricecard, v.discountpercent, v.pricebox, v.stockbox, v.stockcard,
    (v.stockbox + v.stockcard), v.imageurl, v.description, v.status, TRUE, TRUE, v.disp
FROM (VALUES
    ('MGT00465', '465', 'Nissan Silvia S15 LB-Super Silhouette Presentation', 'nissan-silvia-s15-lbwk-465', 'lbwk', 'MINI GT', 350000, 420000, 0, 8, 5, 'image/s15-465.jpg', 'Mẫu xe độ thân rộng Widebody chính thức từ LB-WORKS Japan tỷ lệ 1:64.', 'in_stock', 1),
    ('MGT00550', '550', 'Oracle Red Bull Racing RB18 #1 Max Verstappen', 'red-bull-rb18-verstappen-550', 'f1-racing', 'MINI GT', 390000, 460000, 10, 6, 4, 'image/rb18-550.jpg', 'Xe đua Công thức 1 vô địch thế giới Max Verstappen tỷ lệ 1:64.', 'in_stock', 2),
    ('MGT00712', '712', 'Porsche 911 GT3 R #80 AO Racing Rexy', 'porsche-911-gt3-r-rexy-712', 'secret-chase', 'MINI GT', 380000, 450000, 0, 5, 3, 'image/rexy-80.jpg', 'Phiên bản khủng long xanh Rexy #80 nổi tiếng giải IMSA.', 'in_stock', 3),
    ('MGT00877', '877', 'Porsche 911 GT3 R #77 AO Racing Roxy Pink', 'porsche-911-gt3-r-roxy-877', 'pre-order', 'MINI GT', 390000, 460000, 0, 10, 6, 'image/roxy-77.jpg', 'Phiên bản khủng long hồng Roxy #77 đặt cọc trước 30%.', 'pre_order', 4)
) AS v(sku, carnumber, name, slug, cat_slug, brand, pricebox, pricecard, discountpercent, stockbox, stockcard, imageurl, description, status, disp)
JOIN categories c ON c.slug = v.cat_slug
ON CONFLICT (sku) DO NOTHING;

INSERT INTO coupons (code, description, discounttype, discountvalue, minorderamount, maxdiscount, usagelimit, isactive, enddate) VALUES
    ('MINIGT30K', 'Giảm 30.000đ cho đơn mô hình từ 350.000đ', 'amount', 30000, 350000, 30000, 200, TRUE, '2026-12-31'),
    ('SANXE10', 'Giảm 10% (tối đa 50.000đ) cho đơn từ 500.000đ', 'percent', 10, 500000, 50000, 100, TRUE, '2026-12-31')
ON CONFLICT (code) DO NOTHING;

INSERT INTO settings (settingkey, settingvalue) VALUES
    ('store_name', 'MINI GT STORE BIÊN HÒA'),
    ('store_address', '38/2 Võ Thị Sáu, P. Quyết Thắng, TP. Biên Hòa, Đồng Nai'),
    ('store_hotline', '0981903400'),
    ('shipping_fee', '11000'),
    ('free_shipping_threshold', '1000000'),
    ('low_stock_threshold', '5'),
    ('ai_daily_quota_limit', '500'),
    ('ai_groq_daily_quota_limit', '1000'),
    ('ai_cf_daily_quota_limit', '250')
ON CONFLICT (settingkey) DO NOTHING;

INSERT INTO loyalty_missions (code, title, description, mission_type, points_reward, max_claims_per_user, is_system, is_active) VALUES
    ('DAILY_CHECKIN', 'Điểm danh mỗi ngày', 'Đăng nhập và nhận điểm thưởng hằng ngày tại MINI GT Biên Hòa', 'daily_checkin', 5, 1, TRUE, TRUE),
    ('FIRST_ORDER', 'Hoàn tất đơn hàng đầu tiên', 'Thưởng điểm khi giao thành công đơn đầu tiên trên hệ thống', 'first_order', 30, 1, TRUE, TRUE)
ON CONFLICT (code) DO NOTHING;

-- Tài khoản mẫu (Mật khẩu demo được hash bằng bcrypt; vui lòng đổi ngay khi triển khai thật)
INSERT INTO users (fullname, email, passwordhash, role, is_super_admin, vip_level, loyalty_points) VALUES
    ('Đỗ Quốc Thịnh (Super Admin)', 'quocthinh.admin@minigt.vn', '$2a$10$N9qo8uLOickgx2ZMRZoMyeIjZAgcfl7p92ldGxad68LJZdL17lhWy', 'super_admin', TRUE, 5, 100),
    ('Nguyễn Đình Nam (Super Admin)', 'dinhnam.admin@minigt.vn', '$2a$10$N9qo8uLOickgx2ZMRZoMyeIjZAgcfl7p92ldGxad68LJZdL17lhWy', 'super_admin', TRUE, 5, 100),
    ('Khách Hàng Demo', 'khachhang.demo@minigt.vn', '$2a$10$N9qo8uLOickgx2ZMRZoMyeIjZAgcfl7p92ldGxad68LJZdL17lhWy', 'customer', FALSE, 2, 50)
ON CONFLICT (email) DO NOTHING;

COMMIT;
