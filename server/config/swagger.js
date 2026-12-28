/**
 * OPENAPI 3.0 SPECIFICATION & SWAGGER UI MOUNTER (/api-docs)
 * - Tương thích Local Node cổng 5000 & Vercel Serverless (/api-docs, /api-docs.json)
 * - Hỗ trợ Bearer JWT (Admin/Super Admin + PIN 6 số) & đồng bộ trực tiếp PostgreSQL
 */
const swaggerUi = require('swagger-ui-express');

const SWAGGER_CDN_BASE = 'https://cdnjs.cloudflare.com/ajax/libs/swagger-ui/5.17.14';

function resolveServerUrl(req) {
  if (!req || !req.get) return 'http://localhost:5000';
  const proto = String(req.headers['x-forwarded-proto'] || req.protocol || 'http').split(',')[0].trim();
  const host = String(req.headers['x-forwarded-host'] || req.get('host') || 'localhost:5000').split(',')[0].trim();
  return `${proto}://${host}`;
}

function buildOpenApiSpec(req) {
  const serverUrl = resolveServerUrl(req);
  const authSec = [{ BearerAuth: [] }];

  return {
    openapi: '3.0.3',
    info: {
      title: 'MINI GT STORE BIÊN HÒA — Backend API',
      version: '2.0.0',
      description: [
        'Tài liệu OpenAPI 3.0 cho hệ thống Storefront & Admin Portal MINI GT Store Biên Hòa.',
        '',
        '**Hướng dẫn bảo mật (`Authorize`):**',
        '- Đăng nhập khách hàng: `POST /api/auth/login` -> copy `token`.',
        '- Quản trị (Admin / Super Admin): đăng nhập qua `POST /api/auth/login`, sau đó gọi `POST /api/admin/verify-pin` với mã PIN 6 số để nhận JWT có `pin_verified: true`.',
        '- Các endpoint tài chính/doanh thu/phân quyền/audit yêu cầu **Super Admin cố định** (`403 SUPER_ADMIN_REQUIRED` với Admin thường).'
      ].join('\n')
    },
    servers: [
      { url: serverUrl, description: 'Current Server' }
    ],
    tags: [
      { name: 'Auth', description: 'Đăng nhập, đăng ký, hồ sơ & xác thực mã PIN 6 số' },
      { name: 'Products', description: 'Sản phẩm 1:64, metadata (ribbon, logo, thông số) & sắp xếp hiển thị' },
      { name: 'Orders', description: 'Đơn hàng, VietQR PayOS, SPX tracking & đồng bộ đa thiết bị' },
      { name: 'Analytics', description: 'Thống kê Super Admin (UTC+7 Asia/Ho_Chi_Minh) & xuất CSV' },
      { name: 'Ads', description: 'Quảng cáo theo thứ tự & thời hạn hiển thị' },
      { name: 'Settings / Themes / Menu', description: 'Cấu hình cửa hàng, chủ đề giao diện (kèm Chatbox) & menu CMS' },
      { name: 'Coupons', description: 'Mã giảm giá & đặc quyền hạng VIP' },
      { name: 'Admin Users & Audit', description: 'Quản lý tài khoản, phân quyền, đổi PIN & Hộp đen Audit Log' },
      { name: 'Chat', description: 'Trợ lý AI RAG & đồng bộ lịch sử chat' }
    ],
    components: {
      securitySchemes: {
        BearerAuth: {
          type: 'http',
          scheme: 'bearer',
          bearerFormat: 'JWT',
          description: 'Nhập JWT token (Admin cần token đã verify-pin cho API ghi/sửa/xóa)'
        }
      },
      schemas: {
        SpecAttribute: {
          type: 'object',
          properties: {
            label: { type: 'string', example: 'Tỷ lệ' },
            value: { type: 'string', example: '1:64 Diecast' }
          }
        },
        ThemeConfig: {
          type: 'object',
          properties: {
            theme_key: { type: 'string', enum: ['default', 'christmas', 'tet', 'f1_racing', 'halloween', 'black_friday'], example: 'christmas' },
            enable_effects: { type: 'boolean', example: true },
            theme_chatbot: { type: 'boolean', example: true }
          }
        },
        MenuConfig: {
          type: 'object',
          properties: {
            layout_preset: { type: 'string', example: 'classic_showroom' },
            items: { type: 'array', items: { type: 'object' } },
            hero_banner: { type: 'object' }
          }
        },
        StoreAdInput: {
          type: 'object',
          required: ['title', 'image_url'],
          properties: {
            title: { type: 'string', example: 'Flash Sale MINI GT Liberty Walk' },
            image_url: { type: 'string', example: '/image/hero-banner.jpg' },
            link_url: { type: 'string', example: '#catalog' },
            sort_order: { type: 'integer', example: 1 },
            duration_days: { type: 'integer', example: 7, description: 'Chọn nhanh số ngày (VD: 7, 15, 30)' },
            start_at: { type: 'string', format: 'date-time' },
            end_at: { type: 'string', format: 'date-time', nullable: true },
            is_active: { type: 'boolean', example: true }
          }
        }
      }
    },
    paths: {
      '/api/auth/login': {
        post: {
          tags: ['Auth'],
          summary: 'Đăng nhập (Khách hàng hoặc Admin)',
          requestBody: {
            required: true,
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  required: ['email', 'password'],
                  properties: { email: { type: 'string' }, password: { type: 'string' } }
                }
              }
            }
          },
          responses: { 200: { description: 'Trả về JWT token và thông tin tài khoản' } }
        }
      },
      '/api/auth/register': {
        post: {
          tags: ['Auth'],
          summary: 'Đăng ký tài khoản khách hàng mới',
          requestBody: {
            required: true,
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  required: ['fullName', 'email', 'password'],
                  properties: { fullName: { type: 'string' }, email: { type: 'string' }, phone: { type: 'string' }, password: { type: 'string' } }
                }
              }
            }
          },
          responses: { 201: { description: 'Đăng ký thành công' } }
        }
      },
      '/api/auth/me': {
        get: {
          tags: ['Auth'],
          summary: 'Lấy hồ sơ tài khoản đang đăng nhập & tích lũy VIP',
          security: authSec,
          responses: { 200: { description: 'Thông tin hồ sơ' }, 401: { description: 'Chưa xác thực' } }
        }
      },
      '/api/auth/profile': {
        put: {
          tags: ['Auth'],
          summary: 'Cập nhật hồ sơ & địa chỉ chuẩn VN',
          security: authSec,
          requestBody: { content: { 'application/json': { schema: { type: 'object' } } } },
          responses: { 200: { description: 'Cập nhật thành công' } }
        }
      },
      '/api/admin/verify-pin': {
        post: {
          tags: ['Auth'],
          summary: 'Xác thực mã PIN 6 số cho Admin / Super Admin',
          security: authSec,
          requestBody: {
            required: true,
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  required: ['pin'],
                  properties: { pin: { type: 'string', example: '210807' } }
                }
              }
            }
          },
          responses: { 200: { description: 'Mở khóa phiên Admin & trả token mới (pin_verified: true)' }, 401: { description: 'Sai PIN' }, 423: { description: 'Tạm khóa 15 phút sau 5 lần sai' } }
        }
      },
      '/api/products': {
        get: {
          tags: ['Products'],
          summary: 'Danh sách sản phẩm Public (kèm ribbon, logo & thông số kỹ thuật)',
          parameters: [
            { name: 'category', in: 'query', schema: { type: 'string' } },
            { name: 'search', in: 'query', schema: { type: 'string' } },
            { name: 'sort', in: 'query', schema: { type: 'string', enum: ['display_order', 'default', 'price_asc', 'price_desc', 'best_selling', 'newest'] } }
          ],
          responses: { 200: { description: 'Danh sách sản phẩm' } }
        }
      },
      '/api/products/{idOrSlug}': {
        get: {
          tags: ['Products'],
          summary: 'Chi tiết sản phẩm theo ID, Slug hoặc SKU',
          parameters: [{ name: 'idOrSlug', in: 'path', required: true, schema: { type: 'string' } }],
          responses: { 200: { description: 'Chi tiết sản phẩm' }, 404: { description: 'Không tìm thấy' } }
        }
      },
      '/api/admin/products': {
        get: {
          tags: ['Products'],
          summary: 'Admin danh sách sản phẩm',
          security: authSec,
          responses: { 200: { description: 'Danh sách sản phẩm Admin' }, 403: { description: 'Chưa xác thực PIN' } }
        },
        post: {
          tags: ['Products'],
          summary: 'Admin tạo sản phẩm mới (kèm ribbon, brand_logo_key, spec_attributes)',
          security: authSec,
          requestBody: {
            required: true,
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  required: ['sku', 'name', 'categoryId'],
                  properties: {
                    sku: { type: 'string', example: 'MGT00999' },
                    name: { type: 'string', example: 'Porsche 911 GT3 R #80' },
                    categoryId: { type: 'integer', example: 1 },
                    priceBox: { type: 'number', example: 350000 },
                    ribbon_label: { type: 'string', example: 'HOT 2026' },
                    ribbon_color: { type: 'string', example: '#e10600' },
                    brand_logo_key: { type: 'string', example: 'porsche' },
                    spec_attributes: { type: 'array', items: { $ref: '#/components/schemas/SpecAttribute' } }
                  }
                }
              }
            }
          },
          responses: { 201: { description: 'Tạo sản phẩm thành công & ghi audit log' } }
        }
      },
      '/api/admin/products/{id}': {
        put: {
          tags: ['Products'],
          summary: 'Admin cập nhật sản phẩm & metadata',
          security: authSec,
          parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'integer' } }],
          requestBody: { content: { 'application/json': { schema: { type: 'object' } } } },
          responses: { 200: { description: 'Cập nhật thành công' } }
        },
        delete: {
          tags: ['Products'],
          summary: 'Admin xóa/ẩn sản phẩm',
          security: authSec,
          parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'integer' } }],
          responses: { 200: { description: 'Đã xóa sản phẩm' } }
        }
      },
      '/api/admin/products/display-order': {
        put: {
          tags: ['Products'],
          summary: 'Cập nhật thứ tự hiển thị sản phẩm Trang 1, Trang 2...',
          security: authSec,
          requestBody: {
            required: true,
            content: { 'application/json': { schema: { type: 'object', properties: { orderedIds: { type: 'array', items: { type: 'integer' } } } } } }
          },
          responses: { 200: { description: 'Đã cập nhật thứ tự hiển thị' } }
        }
      },
      '/api/health': {
        get: {
          tags: ['Settings & CMS'],
          summary: 'Kiểm tra sức khỏe hệ thống, độ trễ PostgreSQL và trạng thái 4 tầng AI',
          responses: {
            200: { description: 'Hệ thống & CSDL hoạt động ổn định' },
            503: { description: 'Mất kết nối tạm thời tới CSDL' }
          }
        }
      },
      '/api/orders': {
        post: {
          tags: ['Orders'],
          summary: 'Tạo đơn hàng mới (hỗ trợ Idempotency-Key chống bấm đúp & tạo trùng đơn)',
          security: authSec,
          parameters: [
            {
              name: 'Idempotency-Key',
              in: 'header',
              required: false,
              description: 'Khóa duy nhất (8–128 ký tự) chống tạo trùng đơn hàng khi retry/bấm đúp',
              schema: { type: 'string', example: 'order-20261226-abc12345' }
            }
          ],
          requestBody: { content: { 'application/json': { schema: { type: 'object' } } } },
          responses: {
            201: { description: 'Tạo đơn hàng thành công' },
            200: { description: 'Trả lại đơn đã tạo trước đó khi trùng Idempotency-Key (header X-Idempotency-Replayed: true)' }
          }
        }
      },
      '/api/orders/my-orders': {
        get: {
          tags: ['Orders'],
          summary: 'Lấy danh sách đơn hàng của tài khoản đang đăng nhập',
          security: authSec,
          responses: { 200: { description: 'Danh sách đơn hàng' } }
        }
      },
      '/api/orders/{code}/items': {
        patch: {
          tags: ['Orders'],
          summary: 'Khách tăng/giảm số lượng sản phẩm khi đơn còn PENDING + UNPAID',
          security: authSec,
          parameters: [{ name: 'code', in: 'path', required: true, schema: { type: 'string' } }],
          requestBody: { content: { 'application/json': { schema: { type: 'object' } } } },
          responses: { 200: { description: 'Cập nhật thành công' } }
        }
      },
      '/api/admin/orders': {
        get: {
          tags: ['Orders'],
          summary: 'Admin danh sách đơn hàng (Admin thường bị lọc trường tiền)',
          security: authSec,
          responses: { 200: { description: 'Danh sách đơn hàng' } }
        }
      },
      '/api/admin/orders/{id}/status': {
        put: {
          tags: ['Orders'],
          summary: 'Admin cập nhật trạng thái đơn hàng',
          security: authSec,
          parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'integer' } }],
          requestBody: { content: { 'application/json': { schema: { type: 'object', properties: { status: { type: 'string' }, note: { type: 'string' } } } } } },
          responses: { 200: { description: 'Đã cập nhật trạng thái' } }
        }
      },
      '/api/admin/orders/{id}/tracking': {
        put: {
          tags: ['Orders'],
          summary: 'Admin gắn mã vận đơn SPX Express',
          security: authSec,
          parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'integer' } }],
          requestBody: { content: { 'application/json': { schema: { type: 'object', properties: { trackingCode: { type: 'string' } } } } } },
          responses: { 200: { description: 'Đã cập nhật mã SPX' } }
        }
      },
      '/api/admin/orders/{id}/cancel': {
        put: {
          tags: ['Orders'],
          summary: 'Admin hủy đơn hàng & hoàn tồn kho',
          security: authSec,
          parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'integer' } }],
          requestBody: { content: { 'application/json': { schema: { type: 'object', properties: { reason: { type: 'string' } } } } } },
          responses: { 200: { description: 'Đã hủy đơn' } }
        }
      },
      '/api/admin/analytics': {
        get: {
          tags: ['Analytics'],
          summary: 'Thống kê Super Admin (timezone Asia/Ho_Chi_Minh; Admin thường bị strip tài chính)',
          security: authSec,
          parameters: [
            { name: 'range', in: 'query', schema: { type: 'string', enum: ['today', '7d', '30d', '12m', 'custom'], default: '7d' } },
            { name: 'from', in: 'query', schema: { type: 'string', format: 'date', example: '2026-12-01' } },
            { name: 'to', in: 'query', schema: { type: 'string', format: 'date', example: '2026-12-16' } }
          ],
          responses: { 200: { description: 'Số liệu KPI tài chính/vận hành, timeseries, breakdown, top_products, low_stock_items' } }
        }
      },
      '/api/admin/dashboard': {
        get: {
          tags: ['Analytics'],
          summary: 'Dashboard Admin tổng quan (alias /api/admin/analytics)',
          security: authSec,
          parameters: [{ name: 'period', in: 'query', schema: { type: 'string', enum: ['today', '7d', '30d', '12m', 'custom'] } }],
          responses: { 200: { description: 'Dữ liệu Dashboard' } }
        }
      },
      '/api/admin/analytics/export': {
        get: {
          tags: ['Analytics'],
          summary: 'Xuất báo cáo thống kê CSV UTF-8 BOM (chỉ Super Admin)',
          security: authSec,
          parameters: [
            { name: 'range', in: 'query', schema: { type: 'string', enum: ['today', '7d', '30d', '12m', 'custom'], default: '7d' } },
            { name: 'from', in: 'query', schema: { type: 'string', format: 'date' } },
            { name: 'to', in: 'query', schema: { type: 'string', format: 'date' } }
          ],
          responses: { 200: { description: 'File CSV UTF-8 BOM' }, 403: { description: 'Chặn Admin cấp dưới (SUPER_ADMIN_REQUIRED)' } }
        }
      },
      '/api/ads/active': {
        get: {
          tags: ['Ads'],
          summary: 'Lấy quảng cáo đang bật và còn hạn theo giờ VN (sort_order ASC)',
          responses: { 200: { description: 'Danh sách quảng cáo đang hiển thị' } }
        }
      },
      '/api/admin/ads': {
        get: {
          tags: ['Ads'],
          summary: 'Admin danh sách toàn bộ quảng cáo',
          security: authSec,
          responses: { 200: { description: 'Danh sách quảng cáo' } }
        },
        post: {
          tags: ['Ads'],
          summary: 'Admin tạo quảng cáo mới (duration_days hoặc start_at/end_at)',
          security: authSec,
          requestBody: { required: true, content: { 'application/json': { schema: { $ref: '#/components/schemas/StoreAdInput' } } } },
          responses: { 201: { description: 'Tạo quảng cáo thành công' } }
        }
      },
      '/api/admin/ads/reorder': {
        put: {
          tags: ['Ads'],
          summary: 'Admin sắp xếp thứ tự hiển thị quảng cáo',
          security: authSec,
          requestBody: {
            required: true,
            content: { 'application/json': { schema: { type: 'object', properties: { orderedIds: { type: 'array', items: { type: 'integer' } } } } } }
          },
          responses: { 200: { description: 'Cập nhật thứ tự thành công' } }
        }
      },
      '/api/admin/ads/{id}': {
        put: {
          tags: ['Ads'],
          summary: 'Admin cập nhật quảng cáo',
          security: authSec,
          parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'integer' } }],
          requestBody: { content: { 'application/json': { schema: { $ref: '#/components/schemas/StoreAdInput' } } } },
          responses: { 200: { description: 'Cập nhật thành công' } }
        },
        delete: {
          tags: ['Ads'],
          summary: 'Admin xóa quảng cáo',
          security: authSec,
          parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'integer' } }],
          responses: { 200: { description: 'Đã xóa quảng cáo' } }
        }
      },
      '/api/settings/public': {
        get: {
          tags: ['Settings / Themes / Menu'],
          summary: 'Cấu hình công khai Storefront (store_theme_config, store_menu_config, ship, bank)',
          responses: { 200: { description: 'Cấu hình cửa hàng public' } }
        }
      },
      '/api/admin/settings': {
        get: {
          tags: ['Settings / Themes / Menu'],
          summary: 'Super Admin xem toàn bộ thiết lập cửa hàng',
          security: authSec,
          responses: { 200: { description: 'Thiết lập hệ thống' } }
        },
        put: {
          tags: ['Settings / Themes / Menu'],
          summary: 'Super Admin cập nhật thiết lập cửa hàng',
          security: authSec,
          requestBody: { content: { 'application/json': { schema: { type: 'object' } } } },
          responses: { 200: { description: 'Đã cập nhật thiết lập' } }
        }
      },
      '/api/admin/settings/appearance': {
        get: {
          tags: ['Settings / Themes / Menu'],
          summary: 'Admin xem cấu hình Chủ đề giao diện & Menu CMS',
          security: authSec,
          responses: { 200: { description: 'store_theme_config & store_menu_config' } }
        },
        put: {
          tags: ['Settings / Themes / Menu'],
          summary: 'Admin cập nhật chủ đề (christmas/tet/f1_racing/...) hoặc reset về default (đồng bộ cả Chatbox)',
          security: authSec,
          requestBody: {
            required: true,
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  properties: {
                    reset: { type: 'boolean', example: false },
                    store_theme_config: { $ref: '#/components/schemas/ThemeConfig' },
                    store_menu_config: { $ref: '#/components/schemas/MenuConfig' }
                  }
                }
              }
            }
          },
          responses: { 200: { description: 'Cập nhật/khôi phục giao diện & menu CMS thành công' } }
        }
      },
      '/api/coupons/validate': {
        post: {
          tags: ['Coupons'],
          summary: 'Kiểm tra và tính mức giảm của voucher / mã VIP',
          requestBody: { content: { 'application/json': { schema: { type: 'object', properties: { code: { type: 'string' }, subtotal: { type: 'number' } } } } } },
          responses: { 200: { description: 'Kết quả áp dụng voucher' } }
        }
      },
      '/api/admin/coupons': {
        get: { tags: ['Coupons'], summary: 'Admin danh sách voucher', security: authSec, responses: { 200: { description: 'Danh sách voucher' } } },
        post: {
          tags: ['Coupons'],
          summary: 'Admin tạo voucher mới',
          security: authSec,
          requestBody: { content: { 'application/json': { schema: { type: 'object' } } } },
          responses: { 201: { description: 'Tạo voucher thành công' } }
        }
      },
      '/api/admin/coupons/{id}': {
        put: {
          tags: ['Coupons'],
          summary: 'Admin cập nhật voucher',
          security: authSec,
          parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'integer' } }],
          requestBody: { content: { 'application/json': { schema: { type: 'object' } } } },
          responses: { 200: { description: 'Cập nhật voucher thành công' } }
        },
        delete: {
          tags: ['Coupons'],
          summary: 'Admin xóa voucher',
          security: authSec,
          parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'integer' } }],
          responses: { 200: { description: 'Đã xóa voucher' } }
        }
      },
      '/api/admin/users': {
        get: { tags: ['Admin Users & Audit'], summary: 'Super Admin danh sách tài khoản & phân quyền', security: authSec, responses: { 200: { description: 'Danh sách user' }, 403: { description: 'SUPER_ADMIN_REQUIRED' } } },
        post: {
          tags: ['Admin Users & Audit'],
          summary: 'Super Admin tạo tài khoản customer/admin (admin bắt buộc kèm PIN 6 số)',
          security: authSec,
          requestBody: { content: { 'application/json': { schema: { type: 'object' } } } },
          responses: { 201: { description: 'Tạo tài khoản thành công' } }
        }
      },
      '/api/admin/users/{id}': {
        put: {
          tags: ['Admin Users & Audit'],
          summary: 'Super Admin sửa thông tin tài khoản',
          security: authSec,
          parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'integer' } }],
          requestBody: { content: { 'application/json': { schema: { type: 'object' } } } },
          responses: { 200: { description: 'Cập nhật thành công' } }
        },
        delete: {
          tags: ['Admin Users & Audit'],
          summary: 'Super Admin xóa tài khoản (chặn xóa 2 Super Admin cố định)',
          security: authSec,
          parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'integer' } }],
          responses: { 200: { description: 'Đã xóa tài khoản' }, 403: { description: 'PROTECTED_SUPER_ADMIN' } }
        }
      },
      '/api/admin/users/{id}/role': {
        put: {
          tags: ['Admin Users & Audit'],
          summary: 'Super Admin nâng/hạ quyền Admin (nâng quyền bắt buộc cấp PIN 6 số)',
          security: authSec,
          parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'integer' } }],
          requestBody: { content: { 'application/json': { schema: { type: 'object', properties: { role: { type: 'string' }, pin: { type: 'string' } } } } } },
          responses: { 200: { description: 'Cập nhật phân quyền thành công' } }
        }
      },
      '/api/admin/users/{id}/pin': {
        put: {
          tags: ['Admin Users & Audit'],
          summary: 'Super Admin đổi/đặt lại mã PIN 6 số',
          security: authSec,
          parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'integer' } }],
          requestBody: { content: { 'application/json': { schema: { type: 'object', properties: { pin: { type: 'string' } } } } } },
          responses: { 200: { description: 'Đổi PIN thành công' } }
        }
      },
      '/api/admin/users/{id}/status': {
        put: {
          tags: ['Admin Users & Audit'],
          summary: 'Super Admin khóa/mở khóa tài khoản (chặn khóa Super Admin cố định)',
          security: authSec,
          parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'integer' } }],
          requestBody: { content: { 'application/json': { schema: { type: 'object', properties: { isActive: { type: 'boolean' } } } } } },
          responses: { 200: { description: 'Cập nhật trạng thái thành công' } }
        }
      },
      '/api/admin/audit-logs': {
        get: {
          tags: ['Admin Users & Audit'],
          summary: 'Hộp đen Nhật ký hoạt động bất biến (chỉ 2 Super Admin cố định)',
          security: authSec,
          parameters: [
            { name: 'adminEmail', in: 'query', schema: { type: 'string' } },
            { name: 'action', in: 'query', schema: { type: 'string' } },
            { name: 'from', in: 'query', schema: { type: 'string', format: 'date' } },
            { name: 'to', in: 'query', schema: { type: 'string', format: 'date' } },
            { name: 'page', in: 'query', schema: { type: 'integer' } },
            { name: 'limit', in: 'query', schema: { type: 'integer' } }
          ],
          responses: { 200: { description: 'Danh sách audit logs' }, 403: { description: 'SUPER_ADMIN_REQUIRED' } }
        }
      },
      '/api/chat': {
        post: {
          tags: ['Chat'],
          summary: 'Gửi tin nhắn tới Bé Bot AI RAG (trả lời gọn trọng tâm + recommended_products + suggested_replies)',
          security: authSec,
          requestBody: {
            required: true,
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  required: ['sessionId', 'message'],
                  properties: { sessionId: { type: 'string' }, message: { type: 'string' } }
                }
              }
            }
          },
          responses: { 200: { description: 'Phản hồi từ AI Chatbox' } }
        }
      },
      '/api/chat/messages': {
        get: {
          tags: ['Chat'],
          summary: 'Đồng bộ lịch sử hội thoại Chatbox',
          security: authSec,
          parameters: [
            { name: 'sessionId', in: 'query', schema: { type: 'string' } },
            { name: 'sinceId', in: 'query', schema: { type: 'integer' } }
          ],
          responses: { 200: { description: 'Lịch sử tin nhắn' } }
        }
      },
      '/api/auth/preferences': {
        put: {
          tags: ['Auth'],
          summary: 'Lưu tùy chọn tắt/bật chủ đề dịp lễ theo tài khoản',
          security: authSec,
          requestBody: {
            required: true,
            content: {
              'application/json': {
                schema: { type: 'object', properties: { disable_seasonal_theme: { type: 'boolean' } } }
              }
            }
          },
          responses: { 200: { description: 'Đã cập nhật preferences' } }
        }
      },
      '/api/analytics/track-click': {
        post: {
          tags: ['Analytics'],
          summary: 'Cộng dồn lượt click xem sản phẩm (nhẹ, không lưu raw log)',
          requestBody: {
            required: true,
            content: { 'application/json': { schema: { type: 'object', required: ['product_id'], properties: { product_id: { type: 'integer' } } } } }
          },
          responses: { 200: { description: 'Đã ghi nhận' } }
        }
      },
      '/api/admin/user-insights': {
        get: {
          tags: ['Analytics'],
          summary: 'Thống kê hành vi click & top mô hình (Chỉ Super Admin)',
          security: authSec,
          parameters: [
            { name: 'search', in: 'query', schema: { type: 'string' } },
            { name: 'page', in: 'query', schema: { type: 'integer' } },
            { name: 'limit', in: 'query', schema: { type: 'integer' } }
          ],
          responses: { 200: { description: 'Insights người dùng & top click' }, 403: { description: 'SUPER_ADMIN_REQUIRED' } }
        }
      },
      '/api/loyalty/overview': {
        get: {
          tags: ['Auth'],
          summary: 'Xem điểm tích lũy, nhiệm vụ & danh sách quà đổi',
          security: authSec,
          responses: { 200: { description: 'Tổng quan điểm tích lũy' } }
        }
      },
      '/api/loyalty/missions/claim': {
        post: {
          tags: ['Auth'],
          summary: 'Nhận điểm nhiệm vụ (chào mừng lần đầu, đăng nhập ngày, lướt 15s, sự kiện)',
          security: authSec,
          requestBody: {
            required: true,
            content: { 'application/json': { schema: { type: 'object', properties: { mission_code: { type: 'string' } } } } }
          },
          responses: { 200: { description: 'Nhận thưởng thành công' }, 409: { description: 'Đã nhận trong kỳ' } }
        }
      },
      '/api/loyalty/redeem': {
        post: {
          tags: ['Auth'],
          summary: 'Đổi điểm lấy voucher cá nhân hoặc mô hình thật',
          security: authSec,
          requestBody: {
            required: true,
            content: { 'application/json': { schema: { type: 'object', required: ['reward_id'], properties: { reward_id: { type: 'integer' } } } } }
          },
          responses: { 200: { description: 'Đổi quà thành công' } }
        }
      },
      '/api/admin/loyalty/dashboard': {
        get: {
          tags: ['Admin Users'],
          summary: 'Admin xem cấu hình X điểm, bảng xếp hạng, nhiệm vụ & quà đổi',
          security: authSec,
          responses: { 200: { description: 'Loyalty dashboard' } }
        }
      },
      '/api/admin/loyalty/config': {
        put: {
          tags: ['Admin Users'],
          summary: 'Admin chỉnh cấu hình số điểm X cho từng hành động',
          security: authSec,
          responses: { 200: { description: 'Đã cập nhật cấu hình' } }
        }
      },
      '/api/admin/loyalty/adjust-points': {
        post: {
          tags: ['Admin Users & Audit'],
          summary: 'Admin cộng/trừ điểm trực tiếp cho user kèm lý do',
          security: authSec,
          responses: { 200: { description: 'Đã điều chỉnh điểm' } }
        }
      },
      '/api/admin/products/{id}/quick-stock': {
        patch: {
          tags: ['Products'],
          summary: 'Cập nhật nhanh tồn kho Box/Card hoặc ẩn/hiện sản phẩm ngay trên bảng Admin',
          security: authSec,
          parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'integer' } }],
          requestBody: {
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  properties: {
                    stockBox: { type: 'integer' },
                    stockCard: { type: 'integer' },
                    deltaBox: { type: 'integer' },
                    deltaCard: { type: 'integer' },
                    isActive: { type: 'boolean' }
                  }
                }
              }
            }
          },
          responses: { 200: { description: 'Đã cập nhật tồn kho nhanh' } }
        }
      },
      '/api/admin/products/bulk-action': {
        put: {
          tags: ['Products'],
          summary: 'Thao tác hàng loạt sản phẩm (ẩn/hiện hoặc đặt % giảm giá chung)',
          security: authSec,
          requestBody: {
            required: true,
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  required: ['productIds', 'action'],
                  properties: {
                    productIds: { type: 'array', items: { type: 'integer' } },
                    action: { type: 'string', enum: ['set_active', 'set_discount'] },
                    isActive: { type: 'boolean' },
                    discountPercent: { type: 'integer', minimum: 0, maximum: 80 }
                  }
                }
              }
            }
          },
          responses: { 200: { description: 'Cập nhật hàng loạt thành công' } }
        }
      },
      '/api/admin/users/{id}/orders': {
        get: {
          tags: ['Admin Users & Audit'],
          summary: 'Hồ sơ Khách hàng 360° (đơn hàng cách ly UserId, thống kê VIP, điểm thưởng, Chat AI & top xem)',
          security: authSec,
          parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'integer' } }],
          responses: { 200: { description: 'Dữ liệu Customer 360°' } }
        }
      },
      '/api/admin/user-insights': {
        get: {
          tags: ['Analytics'],
          summary: 'Phân tích quan tâm chuẩn E-Commerce (KPI, CVR%, Lead nóng, tín hiệu tồn kho & lọc bỏ click Admin)',
          security: authSec,
          parameters: [
            { name: 'productFilter', in: 'query', schema: { type: 'string', enum: ['all', 'in_stock', 'pre_order', 'low_or_out', 'no_sale'] } },
            { name: 'productSort', in: 'query', schema: { type: 'string', enum: ['clicks_desc', 'accounts_desc', 'sold_desc', 'stock_asc', 'recent'] } },
            { name: 'customerSegment', in: 'query', schema: { type: 'string', enum: ['all', 'hot_leads', 'active_viewers', 'repeat_buyers'] } }
          ],
          responses: { 200: { description: 'Thống kê hành vi khách hàng' } }
        }
      },
      '/api/analytics/track-click': {
        post: {
          tags: ['Analytics'],
          summary: 'Ghi nhận lượt xem mô hình (tự động bỏ qua lượt Admin tự test)',
          requestBody: {
            required: true,
            content: {
              'application/json': {
                schema: { type: 'object', required: ['product_id'], properties: { product_id: { type: 'integer' } } }
              }
            }
          },
          responses: { 200: { description: 'Ghi nhận thành công hoặc ignored: admin_actor' } }
        }
      }
    }
  };
}

function mountSwagger(app) {
  app.get(['/api-docs.json', '/api/openapi.json'], (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    return res.status(200).json(buildOpenApiSpec(req));
  });

  const uiOptions = {
    explorer: false,
    swaggerOptions: {
      persistAuthorization: true,
      displayRequestDuration: true,
      docExpansion: 'list'
    },
    customSiteTitle: 'MINI GT Store — API Docs (OpenAPI 3.0)',
    ...(process.env.VERCEL
      ? {
          customCssUrl: `${SWAGGER_CDN_BASE}/swagger-ui.min.css`,
          customJs: [
            `${SWAGGER_CDN_BASE}/swagger-ui-bundle.min.js`,
            `${SWAGGER_CDN_BASE}/swagger-ui-standalone-preset.min.js`
          ]
        }
      : {})
  };

  app.use(['/api-docs', '/api/docs'], swaggerUi.serve, (req, res, next) => {
    const handler = swaggerUi.setup(buildOpenApiSpec(req), uiOptions);
    return handler(req, res, next);
  });
}

module.exports = {
  buildOpenApiSpec,
  mountSwagger
};
