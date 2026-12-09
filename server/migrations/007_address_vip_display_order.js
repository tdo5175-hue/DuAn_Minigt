/**
 * MIGRATION 007: ĐỊA CHỈ HÀNH CHÍNH CẤU TRÚC, TÍCH LŨY VIP (KHÔNG TÍNH SHIP) & THỨ TỰ HIỂN THỊ SẢN PHẨM
 * - Idempotent 100% (chạy lặp lại nhiều lần an toàn)
 * - Tương thích Supabase PostgreSQL
 * - Tuân thủ quy tắc: KHÔNG dùng Promise.all bên trong cùng 1 transaction node-postgres
 */
const db = require('../config/db');

async function migrate(closePool = true) {
  console.log('[Migration 007] Bắt đầu nâng cấp schema địa chỉ cấu trúc, VIP & display_order...');

  await db.withTransaction(async (q) => {
    // 1. Bổ sung cột địa chỉ cấu trúc & VIP cho bảng users
    await q(`
      ALTER TABLE users
        ADD COLUMN IF NOT EXISTS address_type VARCHAR(10) DEFAULT 'new',
        ADD COLUMN IF NOT EXISTS province_code VARCHAR(32),
        ADD COLUMN IF NOT EXISTS province_name VARCHAR(150),
        ADD COLUMN IF NOT EXISTS district_code VARCHAR(32),
        ADD COLUMN IF NOT EXISTS district_name VARCHAR(150),
        ADD COLUMN IF NOT EXISTS ward_code VARCHAR(32),
        ADD COLUMN IF NOT EXISTS ward_name VARCHAR(150),
        ADD COLUMN IF NOT EXISTS street_detail TEXT,
        ADD COLUMN IF NOT EXISTS vip_level INTEGER NOT NULL DEFAULT 1,
        ADD COLUMN IF NOT EXISTS total_spent NUMERIC(15, 2) NOT NULL DEFAULT 0
    `);

    // 2. Bổ sung cột địa chỉ cấu trúc cho bảng orders (giữ nguyên cột address cũ để tương thích ngược)
    await q(`
      ALTER TABLE orders
        ADD COLUMN IF NOT EXISTS address_type VARCHAR(10) DEFAULT 'new',
        ADD COLUMN IF NOT EXISTS province_code VARCHAR(32),
        ADD COLUMN IF NOT EXISTS province_name VARCHAR(150),
        ADD COLUMN IF NOT EXISTS district_code VARCHAR(32),
        ADD COLUMN IF NOT EXISTS district_name VARCHAR(150),
        ADD COLUMN IF NOT EXISTS ward_code VARCHAR(32),
        ADD COLUMN IF NOT EXISTS ward_name VARCHAR(150),
        ADD COLUMN IF NOT EXISTS street_detail TEXT
    `);

    // 3. Bổ sung cột display_order & index cho bảng products
    await q(`
      ALTER TABLE products
        ADD COLUMN IF NOT EXISTS display_order INTEGER
    `);

    await q(`
      CREATE INDEX IF NOT EXISTS idx_products_display_order
        ON products (display_order ASC NULLS LAST, productid ASC)
    `);

    // 4. Backfill display_order CHỈ cho các sản phẩm chưa có display_order (IS NULL)
    // Bảo toàn tuyệt đối thứ tự do Admin đã sắp xếp khi chạy lại migration
    await q(`
      WITH max_ord AS (
        SELECT COALESCE(MAX(display_order), 0) AS base_order
        FROM products
        WHERE display_order IS NOT NULL
      ),
      ranked AS (
        SELECT productid,
               ROW_NUMBER() OVER (ORDER BY COALESCE(isfeatured, false) DESC, productid ASC) AS rn
        FROM products
        WHERE display_order IS NULL
      )
      UPDATE products p
      SET display_order = max_ord.base_order + r.rn
      FROM ranked r, max_ord
      WHERE p.productid = r.productid AND p.display_order IS NULL
    `);

    // 5. Backfill address_type cho đơn hàng cũ chưa có address_type
    await q(`
      UPDATE orders
      SET address_type = CASE
        WHEN COALESCE(note, '') ~* '(ĐỊA CHỈ CŨ|DC CŨ|QUẬN/HUYỆN CŨ)' THEN 'old'
        ELSE 'new'
      END
      WHERE address_type IS NULL
    `);

    await q(`
      UPDATE users
      SET address_type = 'new'
      WHERE address_type IS NULL
    `);

    // 6. Tính lại total_spent & vip_level cho toàn bộ users theo công thức tiền hàng (loại trừ shippingfee)
    await q(`
      WITH user_spend AS (
        SELECT u.userid,
               COALESCE(SUM(
                 CASE WHEN UPPER(o.status) = 'DELIVERED'
                      THEN GREATEST(0, COALESCE(o.total, 0) - COALESCE(o.shippingfee, 0))
                      ELSE 0
                 END
               ), 0) AS spent
        FROM users u
        LEFT JOIN orders o
          ON UPPER(o.status) = 'DELIVERED'
         AND (
           o.userid = u.userid
           OR (
             (o.userid IS NULL OR o.userid = 0)
             AND (
               (u.email IS NOT NULL AND TRIM(u.email) <> '' AND o.email IS NOT NULL AND LOWER(TRIM(o.email)) = LOWER(TRIM(u.email)))
               OR (
                 u.phone IS NOT NULL AND REGEXP_REPLACE(u.phone, '[\\s.\\-()]', '', 'g') <> ''
                 AND o.phone IS NOT NULL AND REGEXP_REPLACE(o.phone, '[\\s.\\-()]', '', 'g') = REGEXP_REPLACE(u.phone, '[\\s.\\-()]', '', 'g')
               )
             )
           )
         )
        GROUP BY u.userid
      )
      UPDATE users u
      SET total_spent = us.spent,
          vip_level = CASE
            WHEN us.spent <= 200000 THEN 1
            WHEN us.spent <= 500000 THEN 2
            WHEN us.spent <= 1000000 THEN 3
            WHEN us.spent <= 5000000 THEN 4
            ELSE 5
          END
      FROM user_spend us
      WHERE u.userid = us.userid
    `);
  });

  console.log('[Migration 007] Hoàn tất nâng cấp schema địa chỉ, VIP & display_order!');

  if (closePool) {
    const pool = db.getPool();
    if (pool && typeof pool.end === 'function') {
      await pool.end();
    }
  }
}

if (require.main === module) {
  migrate(true)
    .then(() => process.exit(0))
    .catch((err) => {
      console.error('❌ [Migration 007] Lỗi:', err.message);
      process.exit(1);
    });
}

migrate.migrate = migrate;
module.exports = migrate;
