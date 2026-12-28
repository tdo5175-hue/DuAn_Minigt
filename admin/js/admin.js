/**
 * MINI GT STORE - ADMIN PORTAL APPLICATION SCRIPT
 * Quản lý Dashboard, Sản phẩm, Đơn hàng, Khách hàng, Bản tin và Cài đặt cửa hàng
 * Kiến trúc module sạch sẽ, sử dụng api.js thống nhất, bảo mật tuyệt đối
 */

(function () {
  'use strict';

  // State quản lý ứng dụng Admin
  let currentAdminUser = null;
  let activeTab = 'dashboard';
  let isSidebarOpen = false;

  // Bộ lọc sản phẩm
  const productFilter = {
    search: '',
    category: 'all',
    status: 'all',
    stock: 'all',
    sort: 'display_order',
    page: 1,
    limit: 15
  };

  // Bộ lọc đơn hàng
  const orderFilter = {
    status: 'ALL',
    paymentStatus: 'ALL',
    paymentMethod: 'ALL',
    addressType: 'ALL',
    spxStatus: 'ALL',
    slaFilter: 'ALL',
    sortBy: 'newest',
    dateRange: 'ALL',
    search: '',
    page: 1,
    limit: 10
  };

  let cachedProducts = [];
  let cachedOrders = [];
  let cachedOrderSla = null;
  let cachedDashboardWaitingChats = 0;
  let activeInlineSpxOrderId = null;
  let cachedDashboardStats = null;
  let cachedRecentOrders = [];
  let cachedBestSellers = [];
  let cachedSubscribers = [];
  let currentDetailOrderId = null;
  let currentActionOrderId = null;
  let currentActionOrderData = null;

  // Debounce helper
  function debounce(fn, delay = 350) {
    let timer = null;
    return function (...args) {
      if (timer) clearTimeout(timer);
      timer = setTimeout(() => fn.apply(this, args), delay);
    };
  }

  // =====================================================================
  // I18N DICTIONARY FOR ADMIN PORTAL (VI / EN)
  // =====================================================================
  const ADMIN_I18N = {
  vi: {
    "sidebar_brand_title": "MINI GT BIÊN HÒA",
    "sidebar_brand_subtitle": "Hệ Thống Quản Trị Store",
    "nav_group_ops": "VẬN HÀNH",
    "nav_group_customers": "KHÁCH HÀNG & ƯU ĐÃI",
    "nav_group_store": "CỬA HÀNG",
    "nav_group_governance": "QUẢN TRỊ",
    "nav_dashboard": "Tổng quan hệ thống",
    "nav_products": "Sản phẩm & Kho hàng",
    "nav_orders": "Đơn hàng & SPX",
    "nav_users": "Tài khoản & Phân quyền",
    "nav_coupons": "Mã giảm giá & Voucher",
    "nav_chat": "Hỗ trợ & AI Chat",
    "nav_subscribers": "Đăng ký Bản tin",
    "nav_ads": "Quảng cáo Popup",
    "nav_settings": "Cài đặt cửa hàng",
    "nav_about": "Giới thiệu Đề tài & Tác giả",
    "sidebar_view_store": "Xem Store",
    "btn_logout": "Đăng xuất",
    "dash_title": "Tổng Quan Quản Trị Store",
    "prod_title": "Quản Lý Sản Phẩm & Kho Hàng",
    "ord_title": "Xử Lý Đơn Hàng & Vận Đơn SPX",
    "users_title": "Quản Lý Khách Hàng & Phân Quyền",
    "chat_title": "Hỗ Trợ Khách Hàng & AI Chatbot",
    "subscribers_title": "Bản Tin & Khách Hàng Tiềm Năng",
    "settings_title": "Cài Đặt Cửa Hàng & Thanh Toán",
    "topbar_display_settings": "Cài Đặt Hiển Thị",
    "topbar_display_settings_tip": "Cài đặt giao diện & ngôn ngữ",
    "topbar_theme": "Giao diện",
    "topbar_theme_dark": "Tối",
    "topbar_theme_light": "Sáng",
    "topbar_lang": "Ngôn ngữ",
    "topbar_authors": "Nhóm Tác Giả",
    "topbar_view_store": "Xem Cửa Hàng",
    "topbar_server_live": "Đồng bộ thời gian thực",
    "topbar_server_pill_tip": "Trạng thái máy chủ",
    "topbar_connecting": "Đang kết nối...",
    "topbar_server_online": "Supabase Cloud (Online)",
    "topbar_server_offline": "Local Storage (Offline)",
    "topbar_notif_btn_tip": "Thông báo đơn hàng mới",
    "topbar_notif_sound_tip": "Bật/Tắt âm thanh chuông báo",
    "topbar_notif_clear_tip": "Xóa toàn bộ thông báo cũ",
    "notif_title": "Thông Báo Đơn Hàng",
    "notif_mark_all": "Đánh dấu đã đọc",
    "notif_view_all": "Xem Tất Cả Đơn Hàng ➔",
    "kpi_revenue": "Tổng Doanh Thu",
    "kpi_revenue_desc": "Đơn hoàn tất & cọc đã thu",
    "kpi_deposit": "Tiền Cọc Pre-Order",
    "kpi_deposit_desc": "Giữ slot các đợt phát hành",
    "kpi_orders": "Tổng Đơn Hàng",
    "kpi_orders_desc": "Tất cả các trạng thái",
    "kpi_products": "Mẫu Xe Đang Bán",
    "kpi_products_desc": "Mô hình tỉ lệ 1:64",
    "kpi_customers": "Khách Hàng",
    "kpi_customers_desc": "Thành viên & Khách mua",
    "kpi_subscribers": "Đăng Ký Nhận Tin",
    "kpi_subscribers_desc": "Email quan tâm đợt xe mới",
    "btn_quick_add_product": "Thêm Mô Hình Mới",
    "btn_sync_orders": "Đồng Bộ Đơn",
    "recent_orders_title": "Đơn Hàng Gần Đây Cần Xử Lý",
    "recent_orders_subtitle": "Theo dõi nhanh các đơn mới đặt cọc, cần đóng gói và lên vận đơn SPX",
    "btn_view_all_orders": "Xem tất cả ➔",
    "th_order_code": "Mã Đơn",
    "th_customer": "Khách Hàng",
    "th_total": "Tổng Tiền",
    "th_payment": "Thanh Toán",
    "th_order_status": "Trạng Thái",
    "th_created_at": "Ngày Đặt",
    "th_actions": "Thao Tác",
    "best_sellers_title": "Mô Hình Bán Chạy Nhất",
    "best_sellers_subtitle": "Dựa trên số lượt đặt mua thực tế",
    "filter_search_placeholder": "Tìm kiếm theo tên xe, mã SKU (VD: MGT01413)...",
    "filter_cat_all": "Tất cả danh mục",
    "filter_status_all": "Tất cả trạng thái",
    "filter_status_instock": "Có sẵn giao ngay",
    "filter_status_preorder": "Đang mở Pre-Order",
    "filter_status_soldout": "Đã hết hàng",
    "filter_stock_all": "Tất cả kho",
    "filter_stock_low": "Sắp hết hàng (≤ 5 chiếc)",
    "filter_stock_out": "Hết hàng tồn (0 chiếc)",
    "filter_sort_newest": "Mới nhất",
    "filter_sort_price_asc": "Giá: Thấp đến Cao",
    "filter_sort_price_desc": "Giá: Cao đến Thấp",
    "filter_sort_stock_desc": "Tồn kho: Nhiều nhất",
    "order_tab_all": "Tất Cả",
    "order_tab_pending": "Chờ Duyệt",
    "order_tab_confirmed": "Đã Duyệt",
    "order_tab_preparing": "Đang Đóng Gói",
    "order_tab_shipping": "Đang Giao SPX",
    "order_tab_delivered": "Đã Giao Thành Công",
    "order_tab_cancelled": "Đã Hủy",
    "prod_modal_add_title": "Thêm Mô Hình Mới",
    "prod_modal_edit_title": "Chỉnh Sửa Mô Hình",
    "prod_modal_sku": "Mã SKU *",
    "prod_modal_car_number": "Số xe (Car # / Serial)",
    "prod_modal_category": "Danh mục *",
    "prod_modal_btn_new_cat": "Tạo danh mục mới",
    "prod_modal_new_cat_title": "Thêm Danh Mục Mới:",
    "prod_modal_new_cat_placeholder": "Tên danh mục (VD: JDM Street, Supercars...)",
    "prod_modal_slug_placeholder": "Slug (Tự động tạo)",
    "prod_modal_btn_save_cat": "Lưu Danh Mục",
    "prod_modal_name": "Tên mô hình đầy đủ *",
    "prod_modal_name_placeholder": "Aston Martin AMR24 #18 Lance Stroll F1 Las Vegas GP",
    "prod_modal_brand": "Thương hiệu *",
    "prod_modal_brand_custom": "-- Thương hiệu khác (Nhập tay) --",
    "prod_modal_brand_custom_placeholder": "Nhập tên thương hiệu khác (ví dụ: GCD, CM Model, Schuco...)",
    "prod_modal_scale": "Tỉ lệ",
    "prod_modal_pkg_config_title": "Cấu hình Giá Bản Box & Bản Card (Blister) • Khuyến mãi %",
    "prod_modal_pkg_config_desc": "Linh hoạt: Bản Box và Bản Card có thể để giá bằng nhau hoặc Card cộng thêm chênh lệch tùy theo bạn cấu hình.",
    "prod_modal_discount_none": "Không giảm giá (0%)",
    "prod_modal_discount_sale": "Giảm giá trực tiếp (%)",
    "prod_modal_packaging": "Quy cách đóng gói mở bán *",
    "prod_modal_pkg_both": "Có cả Bản Box & Bản Card (Khách tự chọn)",
    "prod_modal_pkg_box": "Chỉ có Bản Box (Hộp giấy)",
    "prod_modal_pkg_card": "Chỉ có Bản Card (Vỉ Blister)",
    "prod_modal_discount_percent_lbl": "Phần trăm giảm giá trực tiếp (%)",
    "prod_modal_quick_discount": "Chọn nhanh % trừ vào tiền:",
    "prod_modal_price_box": "Giá gốc Bản BOX - Hộp giấy (VNĐ) *",
    "prod_modal_preset": "Mẫu:",
    "prod_modal_box_disabled": "Mẫu này chỉ bán Bản Card (Tự động đồng bộ bằng giá Card)",
    "prod_modal_price_card": "Giá gốc Bản CARD - Vỉ Blister (VNĐ) *",
    "prod_modal_card_preset": "Mẫu Card:",
    "prod_modal_card_equal": "(=) Bằng giá Box",
    "prod_modal_card_disabled": "Mẫu này chỉ bán Bản Box (Không áp dụng Bản Card)",
    "prod_modal_edition": "Ghi chú phiên bản (Edition Note)",
    "prod_modal_status": "Tình trạng mở bán *",
    "prod_modal_status_instock": "Có sẵn giao ngay",
    "prod_modal_status_preorder": "Pre-Order (Đang mở cọc)",
    "prod_modal_status_soldout": "Hết hàng (Sold Out)",
    "prod_modal_preorder_config": "Cấu hình Đợt Hàng & Mức Cọc Pre-Order (Chỉ khi mở cọc)",
    "prod_modal_expected_delivery": "Dự kiến hàng về (Tháng / Năm) *",
    "prod_modal_preview_label": "Hiển thị:",
    "prod_modal_deposit_req": "Mức cọc yêu cầu (% & VNĐ) *",
    "prod_modal_deposit_placeholder": "Số tiền cọc VNĐ",
    "prod_modal_deposit_hint": "Hai chiều tự tính: Bấm chọn % hoặc gõ số tiền VNĐ (10% – 100%, không vượt giá xe).",
    "prod_modal_stock_title": "Kiểm Kho Thực Tế (Số Lượng Box & Card Còn Lại) *",
    "prod_modal_stock_box": "Tồn kho thực tế Bản BOX (Hộp giấy)",
    "prod_modal_stock_card": "Tồn kho thực tế Bản CARD (Vỉ Blister)",
    "prod_modal_images_title": "Bộ sưu tập hình ảnh sản phẩm (Thêm nhiều ảnh)",
    "prod_modal_images_desc": "Ảnh 1 là ảnh bìa chính • Ảnh 2, 3, 4... hiển thị ở hàng bên dưới.",
    "prod_modal_btn_clear_images": "Xóa tất cả ảnh",
    "prod_modal_pick_images": "Chọn nhiều ảnh từ máy...",
    "prod_modal_img_url_placeholder": "Dán đường dẫn ảnh (VD: image/rexy.jpg hoặc https://...)",
    "prod_modal_add_url": "Thêm URL",
    "prod_modal_select_preset": "-- Chọn từ ảnh có sẵn --",
    "prod_modal_featured": "Đánh dấu Mô hình Nổi Bật (Featured)",
    "prod_modal_new_release": "Đánh dấu Hàng Mới Về (New Release)",
    "prod_modal_desc": "Mô tả chi tiết sản phẩm",
    "prod_modal_desc_placeholder": "Chi tiết xe, bản quyền hãng, quy cách đóng gói...",
    "prod_modal_btn_save": "Lưu Mô Hình",
    "btn_cancel": "Hủy",
    "btn_close": "Đóng",
    "cancel_modal_title": "Xác Nhận Hủy Đơn Hàng",
    "cancel_modal_notice": "Lưu ý: Đơn hàng này đã thu tiền trước đó. Sau khi xác nhận hủy, hệ thống sẽ tự động chuyển trạng thái thanh toán sang CHỜ HOÀN TIỀN (REFUND_PENDING) để kế toán hoàn trả cho khách.",
    "cancel_modal_reason_lbl": "Lý do hủy đơn hàng",
    "cancel_reason_cust_request": "Khách yêu cầu hủy đơn",
    "cancel_reason_unpaid": "Chưa nhận được tiền CK / Cọc qua MB Bank",
    "cancel_reason_out_of_stock": "Hết hàng từ nhà phân phối Mini GT",
    "cancel_reason_no_contact": "Không liên lạc được số điện thoại khách",
    "cancel_reason_wrong_addr": "Thông tin địa chỉ nhận hàng không chính xác",
    "cancel_modal_placeholder": "Nhập hoặc chọn nhanh lý do hủy bên trên...",
    "cancel_modal_hint": "Lý do này sẽ hiển thị trực tiếp và rõ ràng cho khách hàng kèm Hotline/Zalo hỗ trợ 0981.903.400.",
    "cancel_modal_btn_confirm": "Xác Nhận Hủy Đơn",
    "ship_modal_title": "Quản Lý Vận Đơn SPX Express",
    "ship_modal_dispatch_title": "Thông tin gửi kiện cho Shipper SPX:",
    "ship_modal_btn_copy": "Sao chép thông tin",
    "ship_modal_steps_title": "Các bước tạo đơn nhanh trên SPX Express:",
    "ship_modal_step1": "Bước 1: Bấm \"Sao chép thông tin\" ở trên để lấy tên, SĐT, địa chỉ & tiền COD.",
    "ship_modal_step2": "Bước 2: Bấm Mở trang SPX Express (spx.vn/vi) hoặc mở App SPX trên điện thoại để dán thông tin tạo vận đơn.",
    "ship_modal_step3": "Bước 3: Sao chép mã vận đơn từ SPX (VD: SPXVN...), dán vào ô bên dưới và bấm \"Bắt Đầu Giao Hàng\".",
    "ship_modal_tracking_lbl": "Mã vận đơn SPX Express (Tracking Code)",
    "ship_modal_tracking_placeholder": "Dán mã SPXVN... vào đây",
    "ship_modal_btn_paste": "Dán mã",
    "ship_modal_liability_notice": "Lưu ý chuyển giao trách nhiệm: Khi bưu tá (shipper) SPX tới lấy kiện hàng từ shop, mã vận đơn đã gửi tới khách, trách nhiệm bảo quản đơn hàng và tiến độ giao phát thuộc về đơn vị SPX Express.",
    "ship_modal_btn_save_only": "Lưu Mã Vận Đơn",
    "ship_modal_btn_start": "Bắt Đầu Giao Hàng (SPX) ➔",
    "coupon_modal_title": "Tạo Mã Giảm Giá Mới",
    "coupon_modal_code_lbl": "Mã Giảm Giá (Code)",
    "coupon_modal_code_placeholder": "Ví dụ: MINIGT50K, HE2026...",
    "coupon_modal_code_hint": "Mã viết liền không dấu, hệ thống tự động viết hoa (VD: MINIGT50K).",
    "coupon_modal_desc_lbl": "Nội dung / Mô tả chương trình ưu đãi",
    "coupon_modal_desc_placeholder": "Ví dụ: Giảm ngay 50.000đ mừng tuần lễ xe đua IMSA...",
    "coupon_modal_type_lbl": "Hình thức giảm giá",
    "coupon_type_amount": "Giảm số tiền cố định (VNĐ)",
    "coupon_type_percent": "Giảm theo phần trăm (%) - Tối đa 10%",
    "coupon_modal_val_lbl": "Số tiền giảm (VNĐ)",
    "coupon_modal_val_placeholder": "VD: 50000",
    "coupon_modal_min_order": "Đơn hàng tối thiểu (VNĐ)",
    "coupon_modal_max_discount": "Giảm tối đa (VNĐ)",
    "coupon_modal_usage_limit": "Giới hạn lượt dùng",
    "coupon_modal_end_date": "Ngày hết hạn",
    "coupon_modal_active_lbl": "Kích hoạt mã ngay",
    "coupon_modal_btn_save": "Lưu Mã Giảm Giá",
    "user_orders_loading": "Đang tải hồ sơ & lịch sử mua hàng của khách...",
    "user_orders_title": "Hồ Sơ & Lịch Sử Mua Hàng Của Khách",
    "order_status_pending": "Chờ duyệt",
    "order_status_confirmed": "Đã duyệt",
    "order_status_preparing": "Đang đóng gói",
    "order_status_shipping": "Đang giao SPX",
    "order_status_delivered": "Đã giao thành công",
    "order_status_cancelled": "Đã hủy",
    "pay_vietqr_auto_paid": "VietQR Tự động • Đã thanh toán",
    "pay_vietqr_auto_deposit": "VietQR Tự động • Đã cọc",
    "pay_payos_refund_pending": "PayOS: Chờ hoàn tiền",
    "pay_payos_refunded": "PayOS: Đã hoàn tiền",
    "pay_payos_awaiting_scan": "VietQR PayOS (Chờ quét)",
    "pay_auto_reconcile": "Hệ thống tự động đối soát",
    "pay_full_paid": "Đã nhận đủ tiền",
    "pay_partially_paid": "Đã nhận cọc",
    "pay_refund_pending": "Chờ hoàn tiền",
    "pay_refunded": "Đã hoàn tiền",
    "pay_check_mbbank": "Check TK MB Bank",
    "pay_check_mbbank_hint": "Kiểm tra TK trước khi duyệt!",
    "pay_cod_on_delivery": "Thu COD khi giao",
    "btn_approve": "Duyệt",
    "btn_pack": "Đóng gói",
    "btn_edit_spx": "Sửa SPX",
    "btn_assign_spx": "Gán SPX",
    "btn_delivered": "Đã giao",
    "btn_detail": "Chi tiết",
    "btn_print": "In đơn",
    "btn_confirm_paid": "Xác nhận thu tiền",
    "btn_refund": "Hoàn tiền",
    "btn_cancel_order": "Hủy đơn",
    "btn_edit": "Sửa",
    "btn_delete": "Xóa",
    "btn_lock": "Khóa",
    "btn_unlock": "Mở",
    "btn_demote_cust": "Hạ Cust",
    "btn_promote_admin": "Lên Admin",
    "btn_view_history": "Lịch sử",
    "view_user_orders_title": "Xem lịch sử mua hàng của khách",
    "status_sold_out": "Hết hàng",
    "status_in_stock": "Có sẵn",
    "stock_out": "Hết",
    "stock_low": "Sắp hết",
    "pack_box_only": "Chỉ Box",
    "pack_card_only": "Chỉ Card",
    "pack_both": "Box & Card",
    "no_box_sale": "(Không bán Box)",
    "out_of_box": "Hết Box",
    "no_card_sale": "(Không bán Card)",
    "out_of_card": "Hết Card",
    "standard_edition": "Bản tiêu chuẩn",
    "cust_fallback_name": "Hội viên MINI GT",
    "cust_joined": "Tham gia",
    "cust_addr_old": "Địa chỉ CŨ (Trước sáp nhập)",
    "cust_addr_new": "Địa chỉ MỚI (Sau sáp nhập)",
    "orders_unit": "đơn",
    "user_active": "Hoạt động",
    "user_locked": "Bị khóa",
    "date_unknown": "Đơn không rõ ngày",
    "date_today": "Hôm nay",
    "date_yesterday": "Hôm qua",
    "date_prefix": "Ngày",
    "orders_empty": "Không tìm thấy đơn hàng nào phù hợp với bộ lọc",
    "no_sales_data": "Chưa có dữ liệu bán hàng",
    "no_orders_yet": "Khách hàng chưa có đơn hàng nào",
    "th_total_orders": "Tổng Đơn Hàng",
    "user_joined_date": "Ngày Tham Gia",
    "phone_lbl": "Điện thoại",
    "address_lbl": "Địa chỉ",
    "account_status_lbl": "Trạng thái",
    "th_items_count": "Số Lượng",
    "items_unit": "mẫu",
    "topbar_notifications": "Thông Báo Đơn Hàng",
    "topbar_notif_clear_all": "Xóa hết",
    "topbar_notif_mark_read": "Đã xem",
    "topbar_notif_empty": "Không có thông báo mới",
    "topbar_notif_view_orders": "Xem Tất Cả Đơn Hàng ➔",
    "dash_kpi_net_revenue": "Doanh Thu Thực Thu",
    "dash_kpi_deposit": "Tiền Cọc Pre-Order",
    "dash_kpi_total_orders": "Tổng Đơn Hàng",
    "dash_kpi_models_in_stock": "Mẫu Xe Đang Bán",
    "dash_kpi_customers": "Khách Hàng Thành Viên",
    "dash_kpi_subscribers": "Đăng Ký Nhận Tin",
    "dash_flow_status": "Tiến Trình Xử Lý Đơn",
    "dash_recent_orders": "Đơn Hàng Gần Đây Cần Xử Lý",
    "dash_view_all_orders": "Xem tất cả ➔",
    "dash_best_sellers": "Mô Hình Bán Chạy Nhất",
    "btn_refresh": "Làm Mới",
    "col_order_code": "Mã Đơn",
    "col_customer": "Khách Hàng",
    "col_total": "Tổng Tiền",
    "col_payment": "Thanh Toán",
    "col_status": "Trạng Thái",
    "col_time": "Ngày Đặt",
    "col_actions": "Thao Tác",
    "col_photo": "Ảnh",
    "col_sku": "Mã SKU",
    "col_model_name": "Tên Mô Hình",
    "col_category_brand": "Danh Mục / Hãng",
    "col_price": "Giá Bán",
    "col_stock": "Tồn Kho",
    "col_special": "Đặc Điểm",
    "col_order_code_time": "Mã Đơn & Thời Gian",
    "col_customer_phone": "Khách Hàng & SĐT",
    "col_model_pack": "Mô Hình & Quy Cách",
    "col_total_deposit": "Tổng Tiền & Cọc",
    "col_payment_status": "Thanh Toán",
    "col_status_spx": "Trạng Thái & SPX",
    "col_action_processing": "Xử Lý Tiến Trình",
    "col_id": "ID",
    "col_email": "Email",
    "col_phone": "Số Điện Thoại",
    "col_address": "Địa Chỉ",
    "col_total_orders": "Tổng Đơn",
    "col_total_spent": "Tổng Chi Tiêu",
    "col_vip_tier": "Hạng Thành Viên",
    "col_role": "Vai Trò",
    "col_coupon_code": "Mã Giảm Giá",
    "col_coupon_desc": "Nội Dung / Chương Trình",
    "col_coupon_type": "Loại Ưu Đãi",
    "col_coupon_value": "Mức Giảm",
    "col_coupon_min_order": "Đơn Tối Thiểu",
    "col_coupon_usage": "Lượt Dùng",
    "col_coupon_expiry": "Hạn Sử Dụng",
    "col_subscribed_at": "Ngày Đăng Ký",
    "prod_btn_add": "Thêm Mô Hình Mới",
    "prod_btn_display_order": "Sắp xếp Trang chủ",
    "sort_display_order": "Mặc định (Trang chủ)",
    "display_order_modal_title": "Sắp Xếp Hiển Thị Trang Chủ (8 xe / trang)",
    "display_order_modal_desc": "Kéo thả hoặc dùng nút thao tác để sắp xếp vị trí hiển thị mặc định ngoài Storefront. Trang 1 (1–8) hiển thị đầu tiên.",
    "display_order_loading": "Đang tải danh sách sản phẩm...",
    "display_order_empty": "Chưa có sản phẩm nào đang hoạt động.",
    "display_order_btn_save": "Lưu thứ tự hiển thị",
    "display_order_saving": "Đang lưu...",
    "display_order_save_success": "Đã lưu thứ tự hiển thị Trang chủ và đồng bộ Storefront!",
    "display_order_page_prefix": "Trang",
    "display_order_pos_prefix": "Vị trí",
    "display_order_btn_top1": "Lên đầu Trang 1",
    "display_order_btn_up": "Lên",
    "display_order_btn_down": "Xuống",
    "display_order_move_to_page": "Sang Trang",
    "display_order_btn_move": "Chuyển",
    "display_order_total_suffix": "mô hình đang bán",
    "od_fin_goods_only": "Tổng chi tiêu tính VIP (Không gồm ship)",
    "prod_search_placeholder": "Tìm theo tên xe, mã SKU (VD: MGT01413)...",
    "filter_all_categories": "Tất cả danh mục",
    "filter_all_statuses": "Tất cả trạng thái",
    "status_pre_order": "Đang mở Pre-Order",
    "prod_show_hidden": "Hiển thị cả sản phẩm đang ẩn",
    "filter_stock_many": "Còn nhiều hàng (> 5 chiếc)",
    "sort_newest": "Mới nhất",
    "sort_best_selling": "Bán chạy nhất",
    "sort_price_asc": "Giá: Thấp đến Cao",
    "sort_price_desc": "Giá: Cao đến Thấp",
    "sort_stock_asc": "Tồn kho: Ít đến Nhiều",
    "orders_title": "Quản Lý Đơn Hàng & Vận Đơn SPX",
    "orders_subtitle": "Theo dõi tiến trình duyệt đơn, khớp lệnh VietQR PayOS tự động và bàn giao shipper SPX",
    "orders_btn_export_csv": "Xuất Excel / CSV",
    "order_tab_pre_order": "Pre-Order",
    "preorder_filter_title": "Giai Đoạn Hàng Pre-Order",
    "preorder_filter_hint": "Phân loại theo đợt hàng để gom đơn hoặc báo hàng về",
    "pre_stage_all": "Tất cả giai đoạn",
    "pre_stage_need_deposit": "Cần thu tiền cọc",
    "pre_stage_waiting_goods": "Đang chờ hàng về kho",
    "pre_stage_goods_arrived": "Hàng đã về kho Biên Hòa",
    "pre_stage_shipped": "Đã giao trả cọc & hàng",
    "orders_search_placeholder": "Tìm theo mã đơn (MG...), SĐT khách, tên khách...",
    "filter_pay_all": "Tất cả thanh toán",
    "filter_pay_unpaid": "Chưa thanh toán",
    "filter_pay_partial": "Đã nhận cọc",
    "filter_pay_paid": "Đã thanh toán đủ",
    "filter_pay_refund_pending": "Chờ hoàn tiền",
    "filter_pay_refunded": "Đã hoàn tiền",
    "filter_method_all": "Tất cả phương thức",
    "filter_method_payos": "VietQR PayOS (Tự động)",
    "filter_method_cod": "Ship COD (Thu tiền khi nhận)",
    "filter_method_deposit": "Cọc chuyển khoản (Pre-Order)",
    "filter_method_bank": "Chuyển khoản đủ 100%",
    "filter_payos_tooltip": "Chỉ lọc các đơn thanh toán tự động qua PayOS",
    "btn_payos_orders": "Đơn PayOS",
    "filter_addr_all": "-- Tất cả địa chỉ --",
    "filter_addr_new": "Địa chỉ MỚI (Sau sáp nhập)",
    "filter_addr_old": "Địa chỉ CŨ (Trước sáp nhập)",
    "filter_spx_all": "Tất cả SPX",
    "filter_spx_unassigned": "Chưa có mã vận đơn SPX",
    "filter_spx_assigned": "Đã có mã vận đơn SPX",
    "users_search_placeholder": "Tìm theo họ tên, email, số điện thoại...",
    "coupons_vip_title": "Mã Giảm Giá & Voucher Tri Ân VIP",
    "coupons_vip_badge": "Hệ Thống Voucher",
    "coupons_title": "Quản Lý Mã Giảm Giá & Voucher VIP",
    "coupons_subtitle": "Tạo mã khuyến mãi kích cầu mua sắm và chăm sóc hội viên",
    "coupons_btn_add": "Tạo Mã Giảm Giá Mới",
    "subscribers_search_placeholder": "Tìm theo email người đăng ký...",
    "settings_btn_save": "Lưu Cấu Hình Cửa Hàng",
    "settings_sec_store": "1. Thông Tin Cửa Hàng & Vận Hành",
    "settings_lbl_store_name": "Tên cửa hàng *",
    "settings_lbl_hotline": "Hotline / Zalo *",
    "settings_lbl_email": "Email liên hệ *",
    "settings_lbl_address": "Địa chỉ cửa hàng *",
    "settings_lbl_shipping_fee": "Phí ship đồng giá SPX (VNĐ) *",
    "settings_lbl_low_stock": "Ngưỡng cảnh báo sắp hết hàng (chiếc) *",
    "settings_sec_bank": "2. Thông Tin Tài Khoản Ngân Hàng Nhận Tiền & VietQR",
    "settings_lbl_bank_id": "Mã ngân hàng (VietQR Bank BIN) *",
    "settings_lbl_bank_name": "Tên ngân hàng *",
    "settings_lbl_account_no": "Số tài khoản nhận tiền *",
    "settings_lbl_account_name": "Tên chủ tài khoản (In hoa không dấu) *",
    "settings_lbl_preorder_deadline": "Đợt hàng Pre-Order mặc định",
    "settings_lbl_announcement": "Thông báo nổi bật đầu trang chủ",
    "auth_security_tag": "Bảo mật SSL 256-Bit",
    "auth_title": "Đăng nhập Quản trị",
    "auth_subtitle": "Nhập tài khoản nội bộ để truy cập hệ thống quản lý cửa hàng.",
    "auth_email_lbl": "Email hoặc Số điện thoại",
    "auth_password_lbl": "Mật khẩu",
    "auth_remember_me": "Duy trì phiên đăng nhập",
    "auth_forgot_password": "Quên mật khẩu?",
    "auth_forgot_notice": "Vui lòng liên hệ Super Admin để được đặt lại mật khẩu hoặc mở khóa mã PIN 6 số.",
    "auth_btn_submit": "Đăng nhập",
    "auth_back_to_store": "Quay về cửa hàng MINI GT",
    "about_title": "Giới Thiệu Đề Tài & Nhóm Tác Giả",
    "default_title": "Hệ Thống Quản Trị MINI GT",
    "btn_preorder_arrived": "Báo Hàng Về",
    "badge_arrived": "Đã về kho",
    "cust_addr_old_hint": "Khách chọn Địa chỉ CŨ trước sáp nhập - Khi tạo đơn SPX cần đối chiếu hoặc báo khách!",
    "cust_addr_new_hint": "Địa chỉ MỚI chuẩn sau sáp nhập",
    "deposit_lbl": "Cọc",
    "cod_rem_lbl": "COD còn",
    "pay_cod_100": "Thu COD 100%",
    "pay_full_100": "Thanh toán Full",
    "pay_method_deposit": "Cọc MB Bank",
    "pay_method_cod": "Ship COD",
    "pay_method_bank": "Chuyển khoản",
    "items_more": "mẫu xe khác...",
    "coupon_modal_edit_title": "Sửa Mã Giảm Giá",
    "coupon_type_pct": "Giảm theo %",
    "coupon_type_amt": "Giảm tiền mặt",
    "coupon_no_min": "Không yêu cầu",
    "coupon_expired": "Đã hết hạn",
    "coupon_no_exp": "Vô thời hạn",
    "coupon_active": "Đang Bật",
    "coupon_inactive": "Đã Tắt",
    "coupons_empty": "Chưa có mã giảm giá nào do Admin tạo. Bấm nút \"+ Tạo Mã Giảm Giá Mới\" để thêm mã ưu đãi!",
    "subscribers_empty": "Không có người đăng ký nào",
    "subscribers_th_id": "Mã",
    "subscribers_th_email": "Email Khách Hàng",
    "subscribers_th_date": "Ngày Đăng Ký",
    "subscribers_th_action": "Thao Tác",
    "subscribers_th_mail_status": "Trạng Thái Mail",
    "nl_mail_sent": "Đã gửi email",
    "nl_mail_pending": "Chờ cấu hình / Lưu DB",
    "nl_tpl_title": "Mẫu Email Tự Động Bản Tin Mở Cọc",
    "nl_tpl_subtitle": "Khi khách hàng đăng ký email ở trang chủ, hệ thống sẽ tự động gửi ngay nội dung này tới hộp thư của khách.",
    "nl_tpl_batch_label": "Tên đợt mở cọc ({batch_name})",
    "nl_tpl_batch_ph": "VD: Đợt mở cọc MINI GT & LBWK Tháng 01/2027",
    "nl_tpl_subject_label": "Tiêu đề Email (Subject) *",
    "nl_tpl_subject_ph": "VD: [MINI GT BIÊN HÒA] Lịch mở cọc {batch_name}",
    "nl_tpl_body_label": "Nội dung Email gửi khách *",
    "nl_tpl_body_ph": "Nhập nội dung email...",
    "nl_tpl_vars_hint": "Chèn biến:",
    "nl_tpl_btn_save": "Lưu mẫu email",
    "nl_tpl_test_ph": "Email nhận thử...",
    "nl_tpl_btn_test": "Gửi thử",
    "nl_tpl_preview_title": "Xem trước Email gửi khách",
    "dash_kpi_pending_orders": "Đơn Hàng Mới (Chờ Duyệt)",
    "dash_kpi_pending_title": "Nhấn để xem các đơn chờ duyệt",
    "dash_kpi_pending_hint": "Nhấn để lọc đơn PENDING ➔",
    "dash_kpi_completion_rate": "Tỉ Lệ Hoàn Thành",
    "dash_completed_orders_unit": "đơn giao thành công",
    "dash_chart_title": "Thống Kê Doanh Thu & Đơn Hàng Theo Thời Gian",
    "dash_chart_subtitle": "Doanh thu thực thu (cột đỏ) & tổng số đơn hàng (đường xanh)",
    "dash_chart_legend_rev": "Doanh thu (VNĐ)",
    "dash_chart_legend_ord": "Số đơn hàng",
    "dash_chart_legend_deliv": "Giao thành công",
    "chart_period_7d": "7 ngày",
    "chart_period_30d": "30 ngày",
    "chart_period_12m": "12 tháng",
    "dash_live_sync": "Live • Tự động đồng bộ",
    "dash_recent_empty_filter": "Không có đơn hàng nào ở trạng thái này",
    "filter_date_all": "Tất cả thời gian",
    "filter_date_today": "Hôm nay",
    "filter_date_yesterday": "Hôm qua",
    "filter_date_7d": "7 ngày gần đây",
    "filter_date_30d": "30 ngày gần đây",
    "sort_orders_newest": "Mới nhất (Mặc định)",
    "sort_orders_oldest": "Cũ nhất trước (Chống trôi đơn)",
    "sort_orders_pending_longest": "Chờ duyệt lâu nhất (>24h)",
    "sort_orders_total_desc": "Giá trị: Cao đến Thấp",
    "sort_orders_total_asc": "Giá trị: Thấp đến Cao",
    "orders_refresh_tooltip": "Tải lại danh sách đơn hàng",
    "vip1_tier_lbl": "Hạng Đồng",
    "vip2_tier_lbl": "Hạng Bạc",
    "vip3_tier_lbl": "Hạng Vàng",
    "vip4_tier_lbl": "VIP Bạch Kim",
    "vip5_tier_lbl": "VIP Kim Cương",
    "vip1_disc": "Giảm 0%",
    "vip2_disc": "Giảm 2%",
    "vip3_disc": "Giảm 4%",
    "vip4_disc": "Giảm 7%",
    "vip5_disc": "Giảm 10% (MAX)",
    "vip_spend_lbl": "Chi tiêu:",
    "vip_code_lbl": "Mã:",
    "vip_cod_locked": "Khóa Ship COD",
    "vip_cod_unlocked": "MỞ KHÓA SHIP COD",
    "vip2_cap": "Tối đa 50K",
    "vip3_cap": "Tối đa 100K",
    "vip5_spend": "Từ 5.001.000đ trở lên",
    "chat_kpi_pending": "Câu hỏi chờ Admin giải đáp",
    "chat_kpi_pending_tip": "Bấm để lọc các cuộc hội thoại có câu hỏi chờ Admin",
    "chat_kpi_active": "Admin đang hỗ trợ",
    "chat_kpi_active_tip": "Bấm để lọc các cuộc hội thoại Admin đang trực tiếp hỗ trợ",
    "chat_kpi_bot": "Bé Bot AI tự giải đáp",
    "chat_kpi_bot_tip": "Bấm để xem các hội thoại Bé Bot AI đã tự giải đáp",
    "chat_kpi_total": "Tổng hội thoại thực tế",
    "chat_kpi_total_tip": "Tổng số cuộc hội thoại thực tế của khách hàng",
    "chat_inbox_title": "Hộp Thư Khách Hàng",
    "chat_search_placeholder": "Tìm tên khách, SĐT, nội dung câu hỏi...",
    "chat_filter_all": "Tất cả",
    "chat_filter_waiting": "Cần trả lời",
    "chat_filter_active": "Đang chat",
    "chat_filter_bot": "AI tự động",
    "chat_loading_list": "Đang tải danh sách hội thoại thực tế...",
    "chat_select_prompt": "Chọn một cuộc hội thoại bên trái",
    "chat_select_sub": "Hệ thống tự động ghim rõ các câu hỏi khó Bé Bot chưa hiểu kèm ngữ cảnh tin nhắn trước đó để Admin giải đáp nhanh nhất.",
    "chat_btn_pin": "Ghim / Lưu cuộc trò chuyện",
    "chat_btn_unpin": "Đã ghim (Bỏ ghim)",
    "chat_btn_pin_tip": "Ghim / Lưu cuộc trò chuyện (Miễn tự xóa sau 7 ngày)",
    "chat_pinned_badge": "Đã ghim (Lưu vĩnh viễn)",
    "chat_guest_7d_badge": "Khách vãng lai • Tự xóa sau 7 ngày",
    "chat_customer_perm_badge": "Khách hàng • Lưu vĩnh viễn",
    "chat_btn_resolve": "Hoàn tất",
    "chat_btn_resolve_tip": "Đánh dấu đã giải quyết xong toàn bộ câu hỏi",
    "chat_btn_bot": "Giao Bé Bot",
    "chat_btn_bot_tip": "Chuyển trạng thái về cho Bé Bot AI tự động",
    "chat_btn_delete": "Xóa",
    "chat_btn_delete_tip": "Xóa cuộc hội thoại này",
    "chat_placeholder_title": "Trung Tâm Giải Đáp Khách Hàng & Bé Bot AI 1:64",
    "chat_placeholder_desc": "Bấm chọn một khách hàng ở cột bên trái để xem toàn bộ ngữ cảnh hội thoại, câu hỏi Bé Bot chuyển lên và phản hồi trực tiếp cho khách.",
    "chat_replying_to": "Đang trả lời câu hỏi của khách:",
    "chat_clear_quote": "Bỏ trích dẫn câu hỏi này",
    "chat_quick_templates": "Mẫu nhanh:",
    "chat_qr_greet": "Chào & Giải đáp",
    "chat_qr_instock": "Báo sẵn hàng",
    "chat_qr_ask_order": "Xin mã đơn / SĐT",
    "chat_qr_done": "Báo đã xử lý",
    "chat_reply_placeholder": "Nhập câu trả lời trực tiếp gửi tới khách hàng (Enter để gửi)...",
    "chat_btn_send_reply": "Gửi Phản Hồi",
    "chat_delete_title": "Xóa cuộc hội thoại?",
    "chat_delete_msg": "Bạn có chắc chắn muốn xóa vĩnh viễn cuộc hội thoại này khỏi hộp thư hỗ trợ không?",
    "chat_delete_confirm": "Xóa hội thoại",
    "chat_deleted_toast": "Đã xóa cuộc hội thoại!",
    "chat_pin_saved_toast": "Đã ghim và lưu vĩnh viễn cuộc trò chuyện!",
    "chat_unpinned_toast": "Đã bỏ ghim cuộc trò chuyện.",
    "chat_empty_list": "Chưa có cuộc hội thoại nào phù hợp trong danh mục này.",
    "chat_guest_fallback": "Khách vãng lai",
    "chat_session_prefix": "Phiên",
    "chat_msgs_count": "câu khách hỏi",
    "chat_new_badge": "mới",
    "chat_total_msgs": "Tổng",
    "chat_msgs_unit": "tin nhắn",
    "chat_bot_name": "Bé Bot AI Săn Xe",
    "chat_admin_name": "Admin Showroom",
    "about_badge": "ĐỒ ÁN MÔN HỌC THIẾT KẾ WEB • TRƯỜNG ĐẠI HỌC LẠC HỒNG (LHU)",
    "about_hero_title": "XÂY DỰNG HỆ THỐNG THƯƠNG MẠI ĐIỆN TỬ & QUẢN LÝ ĐẶT CỌC XE MÔ HÌNH TỈ LỆ 1:64 — MINI GT STORE BIÊN HÒA",
    "about_hero_subtitle": "Nền tảng thương mại điện tử Full-stack chuyên biệt cho cộng đồng sưu tầm xe die-cast 1:64 (Mini GT, Pop Race, Kaido House, LBWK), tích hợp Bé Bot AI 4 tầng, cổng thanh toán VietQR PayOS tự động 24/7 (tự hủy quá 5 phút), chuẩn hóa địa chỉ 63/34 tỉnh thành sáp nhập và quản trị vận hành SPX Express thời gian thực.",
    "about_stat_tests": "Test tự động Pass",
    "about_stat_ai": "Bé Bot AI dự phòng",
    "about_stat_addr": "Tỉnh thành cũ & mới",
    "about_stat_vip": "VIP & Điểm thưởng",
    "about_stat_qr": "Giữ kho PayOS tự động",
    "about_stat_pay": "Duyệt VietQR tức thì",
    "about_member1_ribbon": "THÀNH VIÊN 01 • TRƯỞNG NHÓM & FULL-STACK LEAD",
    "about_member1_role": "Trưởng Nhóm • Full-Stack Developer & System Architect",
    "about_member2_ribbon": "THÀNH VIÊN 02 • CỐ VẤN NGHIỆP VỤ & KIỂM THỬ (BA / QA)",
    "about_member2_role": "Thành Viên • Cố Vấn Nghiệp Vụ Bán Hàng, Quy Trình Đơn & UAT",
    "about_org": "Khoa Công Nghệ Thông Tin — Đại học Lạc Hồng",
    "about_tasks_heading": "Hạng mục phụ trách chính trong dự án:",
    "about_m1_t1": "Kiến trúc Backend & CSDL: Thiết kế lược đồ Supabase PostgreSQL, RESTful API Node.js/Express, khóa giao dịch tồn kho (FOR UPDATE), Idempotency-Key & 18 bài test tự động.",
    "about_m1_t2": "Bé Bot AI 4 Tầng & Thanh toán PayOS: Xây dựng trợ lý AI gọi tool DB (Gemini 3.x ➔ Groq ➔ Cloudflare ➔ Local Mini-Agent), kiểm tra địa chỉ 63/34 tỉnh thành và cổng VietQR tự động hủy quá 5 phút.",
    "about_m1_t3": "Cổng Quản Trị 360° & Storefront: Triển khai toàn bộ giao diện Light/Dark song ngữ, đồng bộ đa thiết bị, Hồ sơ Khách Hàng 360°, Phân tích quan tâm, Voucher VIP & vận đơn SPX Express.",
    "about_m1_t4": "Bảo mật, Phân quyền & Triển khai: Xây dựng xác thực JWT, mã PIN 6 số bảo vệ Super Admin, Nhật ký hoạt động (Audit Log), tài liệu Swagger API và deploy lên Vercel Cloud.",
    "about_m2_t1": "Phân tích Nghiệp vụ Đơn hàng & Thanh toán: Tư vấn luồng bán thực tế cho shop mô hình 1:64 — đặt cọc Pre-Order 30%, thanh toán Full 100% VietQR, quy tắc giữ đơn 5 phút và quy trình giao vận SPX Express.",
    "about_m2_t2": "Chính sách Bán hàng & Kịch bản CSKH: Đề xuất cơ cấu 5 hạng VIP Collector, ngưỡng áp Voucher, chính sách bảo hành/không thu xe ký gửi và kịch bản tư vấn khách hàng làm nền tri thức cho Bé Bot AI.",
    "about_m2_t3": "Chuẩn hóa Dữ liệu Sản phẩm 1:64: Phối hợp rà soát mã SKU (MGT/PR/KH), phân loại bản Hộp giấy (Box) vs Vỉ nhựa (Card), mức giá niêm yết/khuyến mãi và bộ sưu tập Showroom.",
    "about_m2_t4": "Kiểm thử Trải nghiệm Thực tế (UAT): Đóng vai khách mua & vận hành shop để test xuyên suốt đặt hàng, quét QR, tích điểm VIP, tra cứu đơn trên điện thoại và góp ý tối ưu trải nghiệm.",
    "about_arch_heading": "Kiến Trúc Hệ Thống & Luồng Vận Hành Khép Kín",
    "about_flow1_t": "Storefront & Bé Bot AI",
    "about_flow1_d": "Khách xem xe Box/Card, hỏi Bé Bot 4 tầng, kiểm địa chỉ 63/34 tỉnh và chốt đơn nhanh.",
    "about_flow2_t": "Express API & Bảo Mật",
    "about_flow2_d": "Kiểm tra JWT, Rate Limit, Idempotency-Key chống đặt trùng và xác thực Voucher/VIP.",
    "about_flow3_t": "Supabase & PayOS 24/7",
    "about_flow3_d": "Khóa kho FOR UPDATE, sinh VietQR giữ xe 5 phút, Webhook duyệt đơn & báo Chat tự động.",
    "about_flow4_t": "Admin 360° & SPX Express",
    "about_flow4_d": "Admin quản lý Hồ sơ 360°, gắn mã vận đơn SPX, khách nhận thông báo & tích điểm VIP ngay.",
    "about_features_heading": "Tổng Quan Đề Tài & Các Chức Năng Trọng Tâm Của Hệ Thống",
    "about_f1_title": "1. Chuẩn Hóa Kho Mô Hình 1:64 (Box & Card)",
    "about_f1_desc": "Quản lý chi tiết mã SKU quốc tế (MGT/PR/KH), tồn kho tách riêng bản Hộp giấy (Box) & Vỉ nhựa (Card), chỉnh tồn kho nhanh inline và thao tác hàng loạt.",
    "about_f2_title": "2. PayOS VietQR 24/7 & Giữ Kho 5 Phút",
    "about_f2_desc": "Hỗ trợ thanh toán Full 100% hoặc Đặt cọc 30% + COD tự động qua PayOS Webhook; tự cảnh báo phút cuối và tự động hủy hoàn kho nếu quá 5 phút chưa thanh toán.",
    "about_f3_title": "3. Bé Bot AI 4 Tầng & Địa Chỉ 63/34 Tỉnh",
    "about_f3_desc": "Tự động luân chuyển Gemini 3.x ➔ Groq ➔ Cloudflare ➔ PostgreSQL Mini-Agent không gián đoạn; tự đối chiếu chuẩn địa chỉ 63 tỉnh cũ & 34 tỉnh mới sáp nhập khi lên đơn.",
    "about_f4_title": "4. Hồ Sơ Khách Hàng 360° & Phân Tích Quan Tâm",
    "about_f4_desc": "Xem trọn lịch sử đơn, điểm thưởng, ghi chú nội bộ và lịch sử Chat AI của từng khách; đo tỷ lệ chốt (CVR%) và lọc Lead nóng xem nhiều chưa mua.",
    "about_f5_title": "5. Hạng VIP 5 Cấp, Voucher & Bản Tin Mở Cọc",
    "about_f5_desc": "Tự động xét 5 hạng VIP theo chi tiêu thực (không gồm ship), tích điểm đổi quà, quản lý mã giảm giá thông minh và gửi email mở cọc theo từng chủ đề quan tâm.",
    "about_f6_title": "6. Bảo Mật Đa Lớp & 18 Kịch Bản Kiểm Thử",
    "about_f6_desc": "Phân quyền Super Admin cố định kèm mã PIN 6 số, Nhật ký hoạt động (Audit Log), chống race-condition bằng advisory lock và 18 bài test tự động đạt 100%.",
    "auth_denied_title": "TỪ CHỐI TRUY CẬP: Không có quyền Quản trị!",
    "auth_denied_default": "Tài khoản này không có quyền Quản trị viên.",
    "auth_denied_back_btn": "Quay Về Trang Mua Sắm",
    "auth_ssl_badge": "(Cổng bảo mật SSL)",
    "auth_email_placeholder": "Nhập email tài khoản quản trị...",
    "auth_password_placeholder": "Nhập mật khẩu quản trị viên...",
    "auth_pw_show": "Hiện",
    "auth_pw_hide": "Ẩn",
    "auth_forgot_toast": "Quên mật khẩu? Vui lòng liên hệ Trưởng nhóm Đỗ Quốc Thịnh (0988 164 164) để cấp lại.",
    "auth_cloud_badge": "Cơ sở dữ liệu Supabase PostgreSQL Cloud • Bảo mật",
    "toast_title_success": "Thành công",
    "toast_title_error": "Thông báo lỗi",
    "toast_title_warning": "Cảnh báo",
    "toast_title_info": "Quản trị Admin",
    "confirm_default_title": "Xác nhận thao tác",
    "confirm_default_msg": "Bạn có chắc chắn muốn thực hiện thao tác này không?",
    "confirm_btn_ok": "Xác nhận",
    "confirm_btn_cancel": "Hủy bỏ",
    "confirm_processing": "Đang xử lý...",
    "copy_info_btn": "Copy thông tin",
    "copy_info_title": "Copy SĐT, Họ tên, Địa chỉ (3 dòng)",
    "copy_info_success": "Đã copy 3 dòng thông tin khách hàng!",
    "order_alert_new_title": "ĐƠN HÀNG MỚI!",
    "order_alert_transfer_title": "KHÁCH BÁO ĐÃ CHUYỂN KHOẢN!",
    "order_alert_payment_title": "CẬP NHẬT THANH TOÁN!",
    "order_alert_btn_view": "Xem đơn ngay",
    "order_alert_btn_dismiss": "Đã hiểu",
    "notif_marked_all_read": "Đã đánh dấu đã đọc tất cả thông báo",
    "notif_cleared_all": "Đã xóa toàn bộ thông báo quản trị",
    "pay_full_paid_badge": "ĐÃ THANH TOÁN 100%",
    "pay_received_shop": "Đã nhận đủ tiền vào TK Shop",
    "pay_partial_badge": "ĐÃ NHẬN TIỀN CỌC",
    "pay_received_mb": "Đã nhận cọc vào TK MB Bank",
    "pay_spx_cod_collect": "Bưu tá SPX thu tiền khi phát",
    "pay_cust_reported_mb": "KHÁCH BÁO ĐÃ CK MB!",
    "pay_check_mb_now": "Check TK MB Bank • Duyệt ngay",
    "pay_unpaid_badge": "CHƯA CHUYỂN KHOẢN",
    "pay_unpaid_auto_cancel": "Check TK MB Bank • (Tự hủy sau 5p)",
    "pre_waiting_deposit": "Chờ duyệt cọc",
    "pre_waiting_goods": "Chờ hãng gửi về",
    "pre_goods_arrived": "Hàng đã về kho",
    "btn_receive_deposit_approve": "Nhận Cọc & Duyệt",
    "btn_receive_full_approve": "Nhận Tiền & Duyệt",
    "btn_manual_approve": "Duyệt thủ công",
    "btn_approve_cod": "Duyệt COD",
    "btn_lock_spx": "Gán SPX (Khóa)",
    "btn_receive_full": "Nhận Đủ",
    "btn_restore_approve": "Khôi phục & Duyệt",
    "order_detail_title": "CHI TIẾT ĐƠN HÀNG",
    "order_detail_locked": "ĐÃ KHÓA",
    "order_detail_locked_notice": "ĐƠN HÀNG ĐÃ GIAO THÀNH CÔNG VÀ KHÁCH ĐÃ NHẬN ĐƯỢC HÀNG",
    "order_detail_locked_desc": "Đơn hàng đã hoàn tất toàn bộ quy trình giao phát và đối soát. Hệ thống đã KHÓA TOÀN BỘ CHỈNH SỬA.",
    "order_items_title": "Danh Sách Mô Hình Trong Đơn:",
    "th_product": "Sản phẩm",
    "th_unit_price": "Đơn giá",
    "th_line_total": "Thành tiền",
    "order_history_empty": "Chưa có lịch sử trạng thái",
    "order_qty_updated": "Đã cập nhật số lượng và tính lại giá đơn hàng!",
    "no_customers_found": "Không tìm thấy khách hàng nào",
    "auth_fill_required": "Vui lòng nhập đầy đủ Email và Mật khẩu",
    "auth_verifying": "Đang xác thực quyền...",
    "auth_not_admin": "Tài khoản này không có quyền Quản trị viên!",
    "auth_welcome_admin": "Chào mừng Quản trị viên",
    "auth_login_failed": "Không thể xác thực tài khoản quản trị trên máy chủ. Vui lòng kiểm tra kết nối hoặc mật khẩu!",
    "auth_logout_title": "Đăng xuất Cổng Quản Trị?",
    "auth_logout_msg": "Bạn có chắc chắn muốn kết thúc phiên làm việc và đăng xuất khỏi hệ thống quản trị không?",
    "auth_logout_stay": "Ở lại",
    "auth_logged_out": "Đã đăng xuất",
    "od_note_lbl": "Ghi chú:",
    "od_cust_note_lbl": "Ghi chú khách:",
    "od_addr_reconcile_hdr": "ĐỐI SOÁT ĐỊA CHỈ NHẬN HÀNG",
    "od_addr_lbl": "Địa chỉ:",
    "od_old_note_lbl": "Ghi chú cũ:",
    "od_new_equiv_lbl": "Quy đổi chuẩn mới:",
    "od_copy_spx_title": "Copy địa chỉ theo định dạng chuẩn để dán vào App SPX Express hoặc GHTK",
    "od_copy_spx_btn": "Copy SPX Address",
    "od_copy_zalo_title": "Copy tin nhắn soạn sẵn gửi Zalo/SMS cho khách để xác nhận địa chỉ",
    "od_copy_zalo_btn": "Copy Zalo Msg",
    "od_toggle_addr_title": "Chuyển đổi trạng thái đơn giữa Địa chỉ Mới và Cũ",
    "od_switch_to": "Đổi sang",
    "od_pre_arrived_badge": "Hàng đã về kho Biên Hòa",
    "od_pre_waiting_badge": "Đang chờ hãng xuất xưởng",
    "od_pre_expected_lbl": "Dự kiến phát hàng:",
    "od_pre_expected_fallback": "Theo thông báo hãng",
    "od_pre_deposit_lbl": "Tiền cọc:",
    "od_pre_status_lbl": "Trạng thái:",
    "od_pre_paid_deposit": "✓ Đã nhận cọc",
    "od_pre_paid_full": "✓ Đã thanh toán full 100%",
    "od_pre_unpaid_deposit": "Chưa nhận cọc",
    "od_pre_mark_arrived_btn": "Báo Hàng Pre-Order Đã Về Kho Biên Hòa",
    "od_fin_title": "BẢNG ĐỐI SOÁT DOANH THU & THU HỘ COD (SPX EXPRESS)",
    "od_fin_ship_tag": "Phí ship 11k của SPX Express",
    "od_fin_subtotal": "Tổng tiền mô hình xe:",
    "od_fin_discount": "Giảm giá Voucher:",
    "od_fin_shop_payable": "Tiền xe thực nhận của Shop:",
    "od_fin_spx_ship": "Phí ship SPX Express (11k):",
    "od_fin_spx_keeps": "(SPX nhận & giữ cước)",
    "od_fin_customer_total": "Tổng đơn khách trả:",
    "od_fin_deposit_paid": "Khách đã cọc trước:",
    "od_fin_in_bank": "(Đã vào STK Shop)",
    "od_fin_remaining": "Tiền xe còn lại chưa thu:",
    "od_fin_cod_collect": "Shipper SPX thu hộ khi phát hàng (COD):",
    "od_fin_shop_revenue": "Doanh thu Shop nhận trọn vẹn:",
    "od_payos_title": "Cổng Thanh Toán Tự Động VietQR PayOS",
    "od_payos_paid": "✓ Đã nhận đủ tiền (Tự động)",
    "od_payos_partial": "✓ Đã nhận cọc VietQR",
    "od_payos_waiting": "Đang chờ khách quét mã VietQR",
    "od_payos_method_lbl": "Phương thức thanh toán:",
    "od_payos_method_val": "Quét mã VietQR Ngân hàng (PayOS 24/7)",
    "od_payos_received_lbl": "Số tiền thực nhận qua cổng:",
    "od_payos_not_received": "Chưa nhận tiền",
    "od_payos_matched_at": "Thời gian khớp lệnh PayOS:",
    "page_doc_title": "MINI GT Admin Portal — Quản Trị Cửa Hàng Mô Hình",
    "btn_close_menu": "Đóng menu",
    "dash_completed_init": "0 / 0 đơn giao thành công",
    "dash_low_stock_init": "0 mẫu sắp hết",
    "settings_ph_preorder_deadline": "Ví dụ: Tháng 11/2026 hoặc 2026-11-30",
    "settings_ph_announcement": "Đợt mở đặt trước: Liberty Walk LBWK, F1 Las Vegas...",
    "prod_modal_pkg_config_desc_html": "Linh hoạt: Bản <strong>Box</strong> và Bản <strong>Card</strong> có thể để giá bằng nhau hoặc Card cộng thêm chênh lệch tùy theo bạn cấu hình.",
    "prod_modal_discount_zero": "Đang để: 0%",
    "prod_modal_edition_placeholder": "VD: LB★WORKS (LBWK), Chase 1/24...",
    "prod_modal_tag_sealed": "Nguyên Seal",
    "prod_modal_btn_add_tag": "Nhập nhãn riêng...",
    "month_01": "Tháng 01", "month_02": "Tháng 02", "month_03": "Tháng 03", "month_04": "Tháng 04",
    "month_05": "Tháng 05", "month_06": "Tháng 06", "month_07": "Tháng 07", "month_08": "Tháng 08",
    "month_09": "Tháng 09", "month_10": "Tháng 10", "month_11": "Tháng 11", "month_12": "Tháng 12",
    "year_2026": "Năm 2026", "year_2027": "Năm 2027", "year_2028": "Năm 2028",
    "prod_modal_total_stock_init": "Tổng tồn: 0 chiếc",
    "prod_modal_stock_box_ph": "VD: 10",
    "prod_modal_stock_card_ph": "VD: 5",
    "prod_modal_stock_box_na": "Bản Box: Không áp dụng (0)",
    "prod_modal_stock_card_na": "Bản Card: Không áp dụng (0)",
    "prod_modal_images_zero": "0 ảnh",
    "prod_modal_images_desc_html": "<strong>Ảnh 1</strong> là ảnh bìa chính &bull; <strong>Ảnh 2, 3, 4...</strong> hiển thị ở hàng bên dưới.",
    "prod_modal_clear_images_tip": "Xóa toàn bộ danh sách ảnh",
    "prod_modal_pick_images_tip": "Mở thư mục máy tính chọn một hoặc nhiều ảnh cùng lúc",
    "cancel_modal_notice_html": "<strong>Lưu ý:</strong> Đơn hàng này đã thu tiền trước đó. Sau khi xác nhận hủy, hệ thống sẽ tự động chuyển trạng thái thanh toán sang <strong>CHỜ HOÀN TIỀN (REFUND_PENDING)</strong> để kế toán hoàn trả cho khách.",
    "cancel_modal_hint_html": "Lý do này sẽ hiển thị trực tiếp và rõ ràng cho khách hàng kèm Hotline/Zalo hỗ trợ <strong>0981.903.400</strong>.",
    "ship_modal_loading_order": "Đang tải thông tin đơn...",
    "ship_modal_btn_copy_tip": "Sao chép toàn bộ tên, SĐT, địa chỉ, COD",
    "ship_modal_step1_html": "<strong style=\"color:#ea580c;\">Bước 1:</strong> Bấm <strong style=\"color:#c2410c;\">\"Sao chép thông tin\"</strong> ở trên để lấy tên, SĐT, địa chỉ &amp; tiền COD.",
    "ship_modal_step2_html": "<strong style=\"color:#ea580c;\">Bước 2:</strong> Bấm <a href=\"https://spx.vn/vi\" target=\"_blank\" style=\"color:#ea580c; font-weight:700; text-decoration:underline;\">Mở trang SPX Express (spx.vn/vi) ↗</a> hoặc mở App SPX trên điện thoại để dán thông tin tạo vận đơn.",
    "ship_modal_step3_html": "<strong style=\"color:#ea580c;\">Bước 3:</strong> Sao chép mã vận đơn từ SPX (VD: SPXVN...), dán vào ô bên dưới và bấm <strong style=\"color:#ea580c;\">\"Bắt Đầu Giao Hàng\"</strong>.",
    "ship_modal_liability_notice_html": "<strong>Lưu ý chuyển giao trách nhiệm:</strong> Khi bưu tá (shipper) SPX tới lấy kiện hàng từ shop, mã vận đơn đã gửi tới khách, trách nhiệm bảo quản đơn hàng và tiến độ giao phát thuộc về đơn vị SPX Express.",
    "coupon_modal_min_order_ph": "0 (Không yêu cầu)",
    "coupon_modal_max_discount_ph": "Để trống nếu không giới hạn",
    "confirm_input_default_lbl": "Ghi chú",
    "confirm_input_default_ph": "Nhập thông tin...",
    "lightbox_counter_init": "Ảnh 1 / 1",
    "copy_success_default": "Đã sao chép vào bộ nhớ tạm!",
    "copy_fail_manual": "Không thể sao chép tự động, vui lòng copy thủ công",
    "confirm_input_required": "Vui lòng nhập đầy đủ thông tin yêu cầu!",
    "cancel_tag_timeout": "Quá hạn 5p",
    "cancel_tag_customer": "Khách hủy",
    "cancel_tag_admin": "Shop hủy",
    "cancel_title_timeout": "Hệ thống tự động hủy (quá hạn 5 phút chưa thanh toán)",
    "cancel_title_customer": "Khách hàng chủ động hủy đơn",
    "cancel_title_admin": "Quản trị viên đã hủy đơn",
    "cancel_no_reason": "Không ghi rõ lý do",
    "order_pending_urgent": "Chờ duyệt >",
    "order_pending_urgent_tip": "Đơn đã đặt hơn 24 giờ chưa được duyệt - Cần ưu tiên xử lý gấp để tránh trôi đơn!",
    "order_phone_hide_tip": "Ẩn số điện thoại bảo mật",
    "order_phone_show_tip": "Hiện đầy đủ số điện thoại",
    "order_at_shop": "Tại shop",
    "order_shipper_collect": "Shipper thu:",
    "order_collect_cod": "Thu COD:",
    "order_paid_to_shop": "Đã CK tiền xe cho Shop",
    "order_bank_100": "CK 100% tiền xe",
    "order_track_spx": "Tra cứu SPX ↗",
    "order_spx_waiting_stock": "Chờ hàng về kho",
    "order_spx_unassigned": "Chưa gán SPX",
    "order_spx_assign_tip": "Nhấn để gán mã vận đơn SPX Express cho đơn này",
    "order_copy_code_tip": "Sao chép mã đơn",
    "order_no_items": "(Chưa có sản phẩm)",
    "display_order_drag_tip": "Kéo thả",
    "chat_pending_panel_title": "CÂU HỎI KHÁCH BÁO LÊN ADMIN CHƯA GIẢI ĐÁP",
    "chat_pending_panel_hint": "Kèm ngữ cảnh tin nhắn trước đó • Bấm \"Trả lời câu này\" để phản hồi đúng câu hỏi",
    "chat_prior_context_title": "Ngữ cảnh các tin nhắn ngay trước câu hỏi này:",
    "chat_asked_at": "Hỏi lúc",
    "chat_question_prefix": "Câu hỏi cần giải đáp:",
    "chat_btn_reply_this": "Trả lời câu này",
    "chat_btn_mark_done": "Đã xử lý",
    "chat_btn_quote": "Trích dẫn",
    "chat_bot_need_reply": "Bot chưa hiểu • Cần trả lời",
    "chat_escalated_done": "Đã phản hồi",
    "chat_no_messages": "Chưa có tin nhắn nào trong cuộc hội thoại này.",
    "nav_audit_logs": "Nhật ký hoạt động",
    "nav_user_insights": "Phân tích quan tâm",
    "users_subtitle": "Quản lý tài khoản Khách hàng, Admin vận hành, mã PIN 6 số và bảo vệ 2 Super Admin cố định",
    "users_filter_role_all": "-- Tất cả vai trò --",
    "users_filter_role_admin": "Quản trị (Admin)",
    "users_filter_role_customer": "Khách hàng",
    "users_btn_create": "Tạo tài khoản",
    "badge_super_admin_fixed": "Super Admin (Cố định)",
    "btn_change_pin": "Đổi PIN",
    "pin_status_has": "Đã có PIN",
    "pin_status_none": "Chưa có PIN",
    "pin_status_locked": "Tạm khóa PIN",
    "user_modal_create_title": "Tạo Tài Khoản Mới",
    "user_modal_edit_title": "Chỉnh Sửa Thông Tin Tài Khoản",
    "user_modal_fullname": "Họ và tên",
    "user_role_customer": "Khách hàng (customer)",
    "user_role_admin": "Admin vận hành (admin)",
    "user_modal_pin_lbl": "Mã PIN 6 số bắt buộc cho Admin",
    "user_modal_pin_hint": "Mã PIN được mã hóa bcrypt và dùng để mở khóa cổng Admin.",
    "user_modal_notes": "Ghi chú nội bộ (Admin Notes)",
    "user_modal_btn_save": "Lưu Tài Khoản",
    "pin_modal_change_title": "Đổi / Đặt Lại Mã PIN 6 Số",
    "pin_modal_promote_title": "Thăng Cấp Lên Admin (Bắt Buộc PIN 6 Số)",
    "pin_modal_change_sub": "Nhập mã PIN mới gồm đúng 6 chữ số cho tài khoản Admin.",
    "pin_modal_promote_sub": "Vui lòng thiết lập mã PIN 6 chữ số trước khi thăng cấp tài khoản này lên Admin.",
    "pin_modal_input_lbl": "Mã PIN 6 chữ số",
    "pin_modal_input_hint": "Chỉ chấp nhận đúng 6 chữ số (0–9).",
    "pin_modal_btn_save": "Xác Nhận Lưu PIN",
    "pin_gate_tag": "BẢO MẬT 2 LỚP • MÃ PIN 6 SỐ",
    "pin_gate_title": "Xác Thực Mã PIN Quản Trị",
    "pin_gate_subtitle": "Nhập mã PIN gồm 6 chữ số để mở khóa phiên làm việc Admin",
    "pin_gate_input_lbl": "Mã PIN bảo mật (6 chữ số)",
    "pin_gate_hint": "Lưu ý: Nhập sai quá 5 lần liên tiếp sẽ tạm khóa xác thực PIN trong 15 phút.",
    "pin_gate_btn_unlock": "Mở Khóa Quản Trị",
    "pin_gate_not_set": "Tài khoản này chưa được thiết lập mã PIN 6 số. Vui lòng liên hệ Super Admin để cấp PIN trước khi đăng nhập.",
    "pin_gate_unlock_success": "Xác thực mã PIN thành công! Đã mở khóa cổng Quản trị.",
    "audit_title": "Nhật ký hoạt động",
    "audit_subtitle": "Ghi nhận bất biến toàn bộ thao tác đăng nhập, xác thực PIN và chỉnh sửa dữ liệu theo giờ Việt Nam (UTC+7)",
    "audit_btn_reset": "Đặt lại lọc",
    "audit_filter_all_actors": "-- Tất cả tài khoản Admin --",
    "audit_filter_all_actions": "-- Tất cả hành động --",
    "audit_from_date": "Từ:",
    "audit_to_date": "Đến:",
    "audit_search_placeholder": "Tìm theo chi tiết, đối tượng, email...",
    "audit_col_time": "Thời gian (VN)",
    "audit_col_actor": "Người thực hiện",
    "audit_col_action": "Hành động",
    "audit_col_target": "Đối tượng",
    "audit_col_summary": "Chi tiết thay đổi",
    "audit_empty": "Chưa có bản ghi nhật ký nào phù hợp với bộ lọc.",
    "err_super_admin_only": "Chỉ Super Admin mới có quyền truy cập chức năng này!",
    "dash_kpi_customers_tip": "Nhấn để mở Quản lý Tài khoản",
    "pin_gate_invalid_format": "Vui lòng nhập chính xác 6 chữ số (0–9).",
    "pin_gate_verifying": "Đang xác thực mã PIN...",
    "pin_gate_verify_failed": "Không thể xác thực mã PIN.",
    "pin_gate_wrong_pin": "Mã PIN không chính xác.",
    "pin_gate_remaining_attempts": "Còn lại",
    "pin_gate_locked_msg": "Tài khoản tạm khóa xác thực PIN do nhập sai nhiều lần. Vui lòng thử lại sau",
    "pin_gate_locked_toast": "Tài khoản tạm khóa xác thực PIN.",
    "pin_gate_unlock_ready": "Hết thời gian tạm khóa. Vui lòng nhập lại mã PIN 6 số.",
    "pin_gate_session_required": "Phiên làm việc yêu cầu xác thực lại mã PIN 6 số.",
    "badge_subordinate_admin": "Admin vận hành",
    "confirm_demote_title": "Hạ quyền tài khoản xuống Khách hàng?",
    "confirm_demote_msg": "Bạn có chắc chắn muốn hạ quyền tài khoản này xuống CUSTOMER và thu hồi quyền Admin / mã PIN không?",
    "btn_delete_permanent": "Xóa vĩnh viễn",
    "user_err_fullname": "Họ và tên phải có ít nhất 2 ký tự.",
    "user_err_email": "Vui lòng nhập địa chỉ Email hợp lệ.",
    "user_err_password": "Mật khẩu phải có tối thiểu 6 ký tự.",
    "user_err_pin_6": "Mã PIN phải gồm đúng 6 chữ số (0–9).",
    "user_create_success": "Đã tạo tài khoản thành công!",
    "user_update_success": "Đã cập nhật thông tin tài khoản!",
    "user_promote_success": "Đã thăng cấp lên Admin và thiết lập mã PIN 6 số!",
    "user_pin_change_success": "Đã cập nhật mã PIN 6 số thành công!",
    "users_load_error": "Không thể tải danh sách tài khoản: ",
    "user_not_found": "Không tìm thấy thông tin tài khoản.",
    "user_role_admin_short": "Admin",
    "user_role_customer_short": "Customer",
    "btn_change_pin_tip": "Đổi / Đặt lại mã PIN 6 số",
    "btn_delete_account": "Xóa tài khoản",
    "audit_load_error": "Không thể tải nhật ký hoạt động",
    "audit_pagination_total": "Tổng cộng",
    "audit_pagination_records": "bản ghi",
    "pagination_page": "Trang",
    "dash_range_today": "Hôm nay",
    "dash_range_7d": "7 ngày",
    "dash_range_30d": "30 ngày",
    "dash_range_12m": "12 tháng",
    "dash_range_custom": "Từ ngày – Đến ngày",
    "btn_apply": "Áp dụng",
    "dash_btn_export_csv": "Xuất Excel (CSV)",
    "dash_kpi_net_revenue": "Doanh Thu Thực Thu",
    "dash_kpi_completion_rate": "Hoàn Thành Đơn Đã Chốt",
    "dash_kpi_customers": "Khách Hàng Thành Viên",
    "dash_status_breakdown_title": "Phân Bổ Trạng Thái Đơn Hàng",
    "dash_payment_breakdown_title": "Phương Thức Thanh Toán (PayOS vs COD)",
    "dash_low_stock_title": "Cảnh Báo Xe Sắp Hết Hàng",
    "dash_btn_view_low_stock": "Lọc kho ➔",
    "ads_title": "Quản Lý Quảng Cáo Popup Storefront",
    "ads_subtitle": "Khách hàng xem tuần tự từ Quảng cáo 1 ➔ 2 ➔ 3 và có thể tắt toàn bộ trong 24h.",
    "ads_btn_add": "Thêm Quảng Cáo",
    "cms_theme_title": "Chủ Đề Giao Diện Storefront & Trang Phục Bé Bot AI",
    "cms_btn_reset_default": "Khôi phục Giao diện Mặc định",
    "cms_btn_save_theme": "Lưu Chủ Đề",
    "cms_menu_title": "Chỉnh Sửa Menu, Banner & Bố Cục Trang Chủ",
    "cms_btn_save_menu": "Lưu Menu & Bố Cục",
    "prod_modal_live_preview": "Xem trước Thẻ Sản Phẩm",
    "prod_modal_ribbon_lbl": "Cờ dải góc phải (Ribbon)",
    "prod_modal_logo_lbl": "Logo hãng / dòng xe gắn bên phải ảnh",
    "prod_modal_specs_title": "Thông số & Thuộc tính sản phẩm",
    "kpi_tt_goods": "Tiền hàng thực thu:",
    "kpi_tt_ship": "Phí ship thu hộ:",
    "kpi_tt_deposit": "Cọc Pre-Order giữ:",
    "kpi_tt_aov": "Giá trị đơn TB (AOV):",
    "dash_low_stock_ok": "✓ Tồn kho ổn định, chưa có mẫu nào dưới ngưỡng cảnh báo.",
    "dash_low_stock_edit": "Sửa kho"
},
  en: {
    "sidebar_brand_title": "MINI GT BIEN HOA",
    "sidebar_brand_subtitle": "Store Admin Portal",
    "nav_group_ops": "OPERATIONS",
    "nav_group_customers": "CUSTOMERS & PROMOS",
    "nav_group_store": "STOREFRONT",
    "nav_group_governance": "GOVERNANCE",
    "nav_dashboard": "Dashboard Overview",
    "nav_products": "Products & Stock",
    "nav_orders": "Orders & SPX",
    "nav_users": "Customers & Roles",
    "nav_coupons": "VIP Coupons & Vouchers",
    "nav_chat": "Support & AI Chat",
    "nav_subscribers": "Newsletter CRM",
    "nav_ads": "Popup Ads",
    "nav_settings": "Store Settings",
    "nav_about": "Project & Authors",
    "sidebar_view_store": "View Store",
    "btn_logout": "Sign Out",
    "dash_title": "Store Administration Overview",
    "prod_title": "Product Catalog & Inventory",
    "ord_title": "Order Processing & SPX Logistics",
    "users_title": "Customer Accounts & Roles",
    "chat_title": "Customer Support & AI Chatbot",
    "subscribers_title": "Newsletter CRM & Leads",
    "settings_title": "Store Settings & Operations",
    "topbar_display_settings": "Display Settings",
    "topbar_display_settings_tip": "Theme & language preferences",
    "topbar_theme": "Theme",
    "topbar_theme_dark": "Dark",
    "topbar_theme_light": "Light",
    "topbar_lang": "Language",
    "topbar_authors": "Authors",
    "topbar_view_store": "View Storefront",
    "topbar_server_live": "Real-time Sync Active",
    "topbar_server_pill_tip": "Server connection status",
    "topbar_connecting": "Connecting...",
    "topbar_server_online": "Supabase Cloud (Online)",
    "topbar_server_offline": "Local Storage (Offline)",
    "topbar_notif_btn_tip": "New order notifications",
    "topbar_notif_sound_tip": "Toggle order alert sound",
    "topbar_notif_clear_tip": "Clear all notifications",
    "notif_title": "Order Notifications",
    "notif_mark_all": "Mark all as read",
    "notif_view_all": "View All Orders ➔",
    "kpi_revenue": "Total Revenue",
    "kpi_revenue_desc": "Completed orders & received deposits",
    "kpi_deposit": "Pre-Order Deposits",
    "kpi_deposit_desc": "Held slots for upcoming releases",
    "kpi_orders": "Total Orders",
    "kpi_orders_desc": "Across all order statuses",
    "kpi_products": "Catalog Models",
    "kpi_products_desc": "Active 1:64 scale diecast models",
    "kpi_customers": "Members & Collectors",
    "kpi_customers_desc": "Registered collectors & buyers",
    "kpi_subscribers": "Newsletter CRM",
    "kpi_subscribers_desc": "Interested collector leads",
    "btn_quick_add_product": "Add New Model",
    "btn_sync_orders": "Live Sync",
    "recent_orders_title": "Recent Orders Requiring Attention",
    "recent_orders_subtitle": "Review deposits, confirm packaging & generate SPX waybills",
    "btn_view_all_orders": "View all orders ➔",
    "th_order_code": "Order Code",
    "th_customer": "Customer",
    "th_total": "Total",
    "th_payment": "Payment",
    "th_order_status": "Status",
    "th_created_at": "Date",
    "th_actions": "Actions",
    "best_sellers_title": "Top Selling Models",
    "best_sellers_subtitle": "Based on verified checkout numbers",
    "filter_search_placeholder": "Search by SKU, car name, car #...",
    "filter_cat_all": "All Categories",
    "filter_status_all": "All Statuses",
    "filter_status_instock": "In Stock (Ready)",
    "filter_status_preorder": "Pre-Order",
    "filter_status_soldout": "Sold Out",
    "filter_stock_all": "All Stock Levels",
    "filter_stock_low": "Low Stock (≤ 5 units)",
    "filter_stock_out": "Out of Stock (0 units)",
    "filter_sort_newest": "Newest Releases",
    "filter_sort_price_asc": "Price: Low to High",
    "filter_sort_price_desc": "Price: High to Low",
    "filter_sort_stock_desc": "Stock: High to Low",
    "order_tab_all": "All Orders",
    "order_tab_pending": "Pending",
    "order_tab_confirmed": "Confirmed",
    "order_tab_preparing": "Packaging",
    "order_tab_shipping": "Shipping SPX",
    "order_tab_delivered": "Delivered",
    "order_tab_cancelled": "Cancelled",
    "prod_modal_add_title": "Add New Model",
    "prod_modal_edit_title": "Edit Model Details",
    "prod_modal_sku": "SKU Code *",
    "prod_modal_car_number": "Car # / Serial",
    "prod_modal_category": "Category *",
    "prod_modal_btn_new_cat": "Create new category",
    "prod_modal_new_cat_title": "Add New Category:",
    "prod_modal_new_cat_placeholder": "Category name (e.g. JDM Street, Supercars...)",
    "prod_modal_slug_placeholder": "Slug (Auto generated)",
    "prod_modal_btn_save_cat": "Save Category",
    "prod_modal_name": "Full Model Name *",
    "prod_modal_name_placeholder": "Aston Martin AMR24 #18 Lance Stroll F1 Las Vegas GP",
    "prod_modal_brand": "Brand *",
    "prod_modal_brand_custom": "-- Custom Brand (Manual entry) --",
    "prod_modal_brand_custom_placeholder": "Enter custom brand name (e.g. GCD, CM Model, Schuco...)",
    "prod_modal_scale": "Scale",
    "prod_modal_pkg_config_title": "Pricing for Box & Card (Blister) • Discount %",
    "prod_modal_pkg_config_desc": "Flexible: Box and Card editions can have equal or differential prices.",
    "prod_modal_discount_none": "No discount (0%)",
    "prod_modal_discount_sale": "Direct discount (%)",
    "prod_modal_packaging": "Packaging Available *",
    "prod_modal_pkg_both": "Both Box & Card Available (Customer Choice)",
    "prod_modal_pkg_box": "Box Edition Only (Paper Box)",
    "prod_modal_pkg_card": "Card Edition Only (Blister Pack)",
    "prod_modal_discount_percent_lbl": "Direct discount percentage (%)",
    "prod_modal_quick_discount": "Quick discount % preset:",
    "prod_modal_price_box": "Original Box Price (VND) *",
    "prod_modal_preset": "Presets:",
    "prod_modal_box_disabled": "Card edition only for this model",
    "prod_modal_price_card": "Original Card Price (VND) *",
    "prod_modal_card_preset": "Card Presets:",
    "prod_modal_card_equal": "(=) Same as Box",
    "prod_modal_card_disabled": "Box edition only for this model",
    "prod_modal_edition": "Edition Note",
    "prod_modal_status": "Release Status *",
    "prod_modal_status_instock": "In Stock (Ready to ship)",
    "prod_modal_status_preorder": "Pre-Order (Taking deposits)",
    "prod_modal_status_soldout": "Sold Out",
    "prod_modal_preorder_config": "Pre-Order Batch & Required Deposit Config",
    "prod_modal_expected_delivery": "Expected Delivery (Month / Year) *",
    "prod_modal_preview_label": "Display:",
    "prod_modal_deposit_req": "Required Deposit (% & VND) *",
    "prod_modal_deposit_placeholder": "Deposit amount VND",
    "prod_modal_deposit_hint": "Two-way sync: Select % or enter VND amount (10% – 100%, cannot exceed car price).",
    "prod_modal_stock_title": "Real Stock Verification (Box & Card Quantity Remaining) *",
    "prod_modal_stock_box": "Physical Stock: BOX (Paper Box)",
    "prod_modal_stock_card": "Physical Stock: CARD (Blister Pack)",
    "prod_modal_images_title": "Product Image Gallery (Multi-image)",
    "prod_modal_images_desc": "Image 1 is primary. Images 2, 3, 4... appear in thumbnail row below.",
    "prod_modal_btn_clear_images": "Clear All Images",
    "prod_modal_pick_images": "Choose Files from Computer...",
    "prod_modal_img_url_placeholder": "Paste image URL (e.g. image/rexy.jpg or https://...)",
    "prod_modal_add_url": "Add URL",
    "prod_modal_select_preset": "-- Select Preset Image --",
    "prod_modal_featured": "Mark as Featured Model",
    "prod_modal_new_release": "Mark as New Release",
    "prod_modal_desc": "Detailed Product Description",
    "prod_modal_desc_placeholder": "Vehicle details, official license, packaging...",
    "prod_modal_btn_save": "Save Model",
    "btn_cancel": "Cancel",
    "btn_close": "Close",
    "cancel_modal_title": "Confirm Order Cancellation",
    "cancel_modal_notice": "Notice: This order had prior payments. Upon cancellation, payment status will automatically change to REFUND_PENDING for accounting reconciliation.",
    "cancel_modal_reason_lbl": "Cancellation Reason",
    "cancel_reason_cust_request": "Customer requested cancellation",
    "cancel_reason_unpaid": "MB Bank transfer/deposit not received",
    "cancel_reason_out_of_stock": "Out of stock from distributor",
    "cancel_reason_no_contact": "Customer phone unreachable",
    "cancel_reason_wrong_addr": "Incorrect shipping address",
    "cancel_modal_placeholder": "Enter or select cancellation reason above...",
    "cancel_modal_hint": "This reason will be displayed directly to the customer along with Hotline/Zalo support 0981.903.400.",
    "cancel_modal_btn_confirm": "Confirm Cancel Order",
    "ship_modal_title": "SPX Express Waybill Management",
    "ship_modal_dispatch_title": "Parcel dispatch info for SPX Shipper:",
    "ship_modal_btn_copy": "Copy dispatch info",
    "ship_modal_steps_title": "Steps to create waybill on SPX Express:",
    "ship_modal_step1": "Step 1: Click \"Copy dispatch info\" above for customer name, phone, address & COD.",
    "ship_modal_step2": "Step 2: Open SPX Express (spx.vn/vi) or SPX App on your phone to paste information.",
    "ship_modal_step3": "Step 3: Copy waybill tracking code from SPX (e.g. SPXVN...), paste below and click \"Start Shipping\".",
    "ship_modal_tracking_lbl": "SPX Express Tracking Code",
    "ship_modal_tracking_placeholder": "Paste SPXVN... code here",
    "ship_modal_btn_paste": "Paste code",
    "ship_modal_liability_notice": "Liability handover notice: Once the SPX courier picks up the parcel from the shop and tracking is issued, parcel care and transit schedule are handled by SPX Express.",
    "ship_modal_btn_save_only": "Save Tracking Code Only",
    "ship_modal_btn_start": "Start Shipping (SPX) ➔",
    "coupon_modal_title": "Create New Discount Coupon",
    "coupon_modal_code_lbl": "Coupon Code",
    "coupon_modal_code_placeholder": "E.g.: MINIGT50K, SUMMER2026...",
    "coupon_modal_code_hint": "Letters and numbers without spaces, auto capitalized (e.g. MINIGT50K).",
    "coupon_modal_desc_lbl": "Promotion Title / Description",
    "coupon_modal_desc_placeholder": "E.g.: Direct 50,000 VND discount celebrating IMSA race week...",
    "coupon_modal_type_lbl": "Discount Type",
    "coupon_type_amount": "Fixed Amount Discount (VND)",
    "coupon_type_percent": "Percentage Discount (%) - Max 10%",
    "coupon_modal_val_lbl": "Discount Value (VND)",
    "coupon_modal_val_placeholder": "E.g.: 50000",
    "coupon_modal_min_order": "Minimum Order (VND)",
    "coupon_modal_max_discount": "Maximum Discount (VND)",
    "coupon_modal_usage_limit": "Usage Limit",
    "coupon_modal_end_date": "Expiration Date",
    "coupon_modal_active_lbl": "Activate coupon immediately",
    "coupon_modal_btn_save": "Save Coupon",
    "user_orders_loading": "Loading customer profile & order history...",
    "user_orders_title": "Customer Profile & Lifetime Orders",
    "order_status_pending": "Pending",
    "order_status_confirmed": "Confirmed",
    "order_status_preparing": "Packaging",
    "order_status_shipping": "Shipping SPX",
    "order_status_delivered": "Delivered",
    "order_status_cancelled": "Cancelled",
    "pay_vietqr_auto_paid": "VietQR Auto • Paid",
    "pay_vietqr_auto_deposit": "VietQR Auto • Deposited",
    "pay_payos_refund_pending": "PayOS: Refund Pending",
    "pay_payos_refunded": "PayOS: Refunded",
    "pay_payos_awaiting_scan": "VietQR PayOS (Awaiting Scan)",
    "pay_auto_reconcile": "System Auto Reconciliation",
    "pay_full_paid": "Full Payment Received",
    "pay_partially_paid": "Deposit Received",
    "pay_refund_pending": "Refund Pending",
    "pay_refunded": "Refunded",
    "pay_check_mbbank": "Check MB Bank App",
    "pay_check_mbbank_hint": "Verify Account Before Approving!",
    "pay_cod_on_delivery": "Collect COD on Delivery",
    "btn_approve": "Approve",
    "btn_pack": "Pack",
    "btn_edit_spx": "Edit SPX",
    "btn_assign_spx": "Assign SPX",
    "btn_delivered": "Delivered",
    "btn_detail": "Details",
    "btn_print": "Print Invoice",
    "btn_confirm_paid": "Confirm Payment",
    "btn_refund": "Refund",
    "btn_cancel_order": "Cancel Order",
    "btn_edit": "Edit",
    "btn_delete": "Delete",
    "btn_lock": "Lock",
    "btn_unlock": "Unlock",
    "btn_demote_cust": "Demote Cust",
    "btn_promote_admin": "Promote Admin",
    "btn_view_history": "History",
    "view_user_orders_title": "View customer purchase history",
    "status_sold_out": "Sold Out",
    "status_in_stock": "In Stock",
    "stock_out": "Out",
    "stock_low": "Low",
    "pack_box_only": "Box Only",
    "pack_card_only": "Card Only",
    "pack_both": "Box & Card",
    "no_box_sale": "(No Box sale)",
    "out_of_box": "Out of Box",
    "no_card_sale": "(No Card sale)",
    "out_of_card": "Out of Card",
    "standard_edition": "Standard Edition",
    "cust_fallback_name": "MINI GT Member",
    "cust_joined": "Joined",
    "cust_addr_old": "Old Address (Pre-merger)",
    "cust_addr_new": "New Address (Post-merger)",
    "orders_unit": "orders",
    "user_active": "Active",
    "user_locked": "Locked",
    "date_unknown": "Unknown Date",
    "date_today": "Today",
    "date_yesterday": "Yesterday",
    "date_prefix": "Date",
    "orders_empty": "No orders found matching the filter criteria",
    "no_sales_data": "No sales data yet",
    "no_orders_yet": "Customer has not placed any orders yet",
    "th_total_orders": "Total Orders",
    "user_joined_date": "Joined Date",
    "phone_lbl": "Phone",
    "address_lbl": "Address",
    "account_status_lbl": "Account Status",
    "th_items_count": "Quantity",
    "items_unit": "items",
    "topbar_notifications": "Order Notifications",
    "topbar_notif_clear_all": "Clear all",
    "topbar_notif_mark_read": "Mark all read",
    "topbar_notif_empty": "No new notifications",
    "topbar_notif_view_orders": "View All Orders ➔",
    "dash_kpi_net_revenue": "Net Revenue",
    "dash_kpi_deposit": "Pre-Order Deposits",
    "dash_kpi_total_orders": "Total Orders",
    "dash_kpi_models_in_stock": "Models in Stock",
    "dash_kpi_customers": "Registered Customers",
    "dash_kpi_subscribers": "Newsletter Leads",
    "dash_flow_status": "Order Flow Status",
    "dash_recent_orders": "Recent Orders Requiring Attention",
    "dash_view_all_orders": "View all ➔",
    "dash_best_sellers": "Top Selling Models",
    "btn_refresh": "Refresh",
    "col_order_code": "Order Code",
    "col_customer": "Customer",
    "col_total": "Total",
    "col_payment": "Payment",
    "col_status": "Status",
    "col_time": "Date & Time",
    "col_actions": "Actions",
    "col_photo": "Photo",
    "col_sku": "SKU",
    "col_model_name": "Model Name",
    "col_category_brand": "Category / Brand",
    "col_price": "Price",
    "col_stock": "Stock",
    "col_special": "Tags",
    "col_order_code_time": "Order & Time",
    "col_customer_phone": "Customer & Phone",
    "col_model_pack": "Models & Packaging",
    "col_total_deposit": "Total & Deposit",
    "col_payment_status": "Payment Status",
    "col_status_spx": "Status & SPX",
    "col_action_processing": "Process Action",
    "col_id": "ID",
    "col_email": "Email",
    "col_phone": "Phone Number",
    "col_address": "Address",
    "col_total_orders": "Total Orders",
    "col_total_spent": "Total Spent",
    "col_vip_tier": "VIP Tier",
    "col_role": "Role",
    "col_coupon_code": "Coupon Code",
    "col_coupon_desc": "Description",
    "col_coupon_type": "Discount Type",
    "col_coupon_value": "Discount Value",
    "col_coupon_min_order": "Min Order",
    "col_coupon_usage": "Usage",
    "col_coupon_expiry": "Expiry Date",
    "col_subscribed_at": "Subscribed Date",
    "prod_btn_add": "Add New Model",
    "prod_btn_display_order": "Homepage Order",
    "sort_display_order": "Default (Homepage Order)",
    "display_order_modal_title": "Homepage Display Order Manager (8 / page)",
    "display_order_modal_desc": "Drag & drop or use action buttons to arrange the default Storefront order. Page 1 (1–8) appears first.",
    "display_order_loading": "Loading products...",
    "display_order_empty": "No active products found.",
    "display_order_btn_save": "Save Display Order",
    "display_order_saving": "Saving...",
    "display_order_save_success": "Homepage display order saved and synced to Storefront!",
    "display_order_page_prefix": "Page",
    "display_order_pos_prefix": "Slot",
    "display_order_btn_top1": "Top of Page 1",
    "display_order_btn_up": "Up",
    "display_order_btn_down": "Down",
    "display_order_move_to_page": "Move to Page",
    "display_order_btn_move": "Move",
    "display_order_total_suffix": "active models",
    "od_fin_goods_only": "VIP Goods Spend (Excl. Shipping)",
    "prod_search_placeholder": "Search by model name, SKU (e.g. MGT01413)...",
    "filter_all_categories": "All Categories",
    "filter_all_statuses": "All Statuses",
    "status_pre_order": "Taking Pre-Orders",
    "prod_show_hidden": "Show hidden models",
    "filter_stock_many": "High stock (> 5 units)",
    "sort_newest": "Newest Releases",
    "sort_best_selling": "Best Selling",
    "sort_price_asc": "Price: Low to High",
    "sort_price_desc": "Price: High to Low",
    "sort_stock_asc": "Stock: Low to High",
    "orders_title": "Order Processing & SPX Logistics",
    "orders_subtitle": "Monitor approvals, VietQR PayOS auto-reconciliation, and SPX courier dispatch",
    "orders_btn_export_csv": "Export CSV / Excel",
    "order_tab_pre_order": "Pre-Order",
    "preorder_filter_title": "Pre-Order Fulfillment Stage",
    "preorder_filter_hint": "Filter by batch stage for batching or arrival notice",
    "pre_stage_all": "All Stages",
    "pre_stage_need_deposit": "Needs Deposit",
    "pre_stage_waiting_goods": "Awaiting Batch Arrival",
    "pre_stage_goods_arrived": "Batch Arrived in Store",
    "pre_stage_shipped": "Fulfilled & Shipped",
    "orders_search_placeholder": "Search by order # (MG...), phone, customer name...",
    "filter_pay_all": "All Payments",
    "filter_pay_unpaid": "Unpaid",
    "filter_pay_partial": "Deposit Paid",
    "filter_pay_paid": "Paid in Full",
    "filter_pay_refund_pending": "Refund Pending",
    "filter_pay_refunded": "Refunded",
    "filter_method_all": "All Methods",
    "filter_method_payos": "VietQR PayOS (Auto)",
    "filter_method_cod": "Cash on Delivery (COD)",
    "filter_method_deposit": "Pre-Order Deposit",
    "filter_method_bank": "Direct Bank Transfer",
    "filter_payos_tooltip": "Filter orders paid via VietQR PayOS",
    "btn_payos_orders": "PayOS Orders",
    "filter_addr_all": "-- All Addresses --",
    "filter_addr_new": "New Address (Post-merger)",
    "filter_addr_old": "Old Address (Pre-merger)",
    "filter_spx_all": "All SPX",
    "filter_spx_unassigned": "No SPX Tracking",
    "filter_spx_assigned": "SPX Tracking Assigned",
    "users_search_placeholder": "Search by name, email, phone number...",
    "coupons_vip_title": "VIP Vouchers & Loyalty Coupons",
    "coupons_vip_badge": "Voucher Engine",
    "coupons_title": "VIP Coupons & Voucher Codes",
    "coupons_subtitle": "Create promotional discount codes and VIP collector rewards",
    "coupons_btn_add": "Create New Coupon",
    "subscribers_search_placeholder": "Search subscriber email...",
    "settings_btn_save": "Save Store Settings",
    "settings_sec_store": "1. Store Operations & Contact",
    "settings_lbl_store_name": "Store Name *",
    "settings_lbl_hotline": "Hotline / Zalo *",
    "settings_lbl_email": "Support Email *",
    "settings_lbl_address": "Store Address *",
    "settings_lbl_shipping_fee": "Standard SPX Flat Shipping Fee (VND) *",
    "settings_lbl_low_stock": "Low Stock Alert Threshold (units) *",
    "settings_sec_bank": "2. Bank Account & VietQR Payment Configuration",
    "settings_lbl_bank_id": "Bank Code (VietQR Bank BIN) *",
    "settings_lbl_bank_name": "Bank Name *",
    "settings_lbl_account_no": "Bank Account Number *",
    "settings_lbl_account_name": "Account Holder Name (Uppercase) *",
    "settings_lbl_preorder_deadline": "Default Pre-Order Release Batch",
    "settings_lbl_announcement": "Storefront Announcement Bar Banner",
    "auth_security_tag": "SSL 256-Bit Encrypted",
    "auth_title": "Admin Sign In",
    "auth_subtitle": "Enter your internal account credentials to access the store portal.",
    "auth_email_lbl": "Email or Phone",
    "auth_password_lbl": "Password",
    "auth_remember_me": "Keep me signed in",
    "auth_forgot_password": "Forgot password?",
    "auth_forgot_notice": "Please contact a Super Admin to reset your password or unlock your 6-digit PIN.",
    "auth_btn_submit": "Sign In",
    "auth_back_to_store": "Return to MINI GT Store",
    "about_title": "Project Overview & Dev Team",
    "default_title": "MINI GT Store Admin Portal",
    "btn_preorder_arrived": "Pre-Order Arrived",
    "badge_arrived": "In Warehouse",
    "cust_addr_old_hint": "Customer selected OLD address before merger - verify before booking SPX!",
    "cust_addr_new_hint": "Standard NEW address after merger",
    "deposit_lbl": "Deposit",
    "cod_rem_lbl": "Remaining COD",
    "pay_cod_100": "Collect 100% COD",
    "pay_full_100": "Paid in Full",
    "pay_method_deposit": "MB Bank Deposit",
    "pay_method_cod": "Cash on Delivery",
    "pay_method_bank": "Bank Transfer",
    "items_more": "more models...",
    "coupon_modal_edit_title": "Edit Discount Coupon",
    "coupon_type_pct": "Percent (%)",
    "coupon_type_amt": "Cash Discount",
    "coupon_no_min": "No Minimum",
    "coupon_expired": "Expired",
    "coupon_no_exp": "No Expiry",
    "coupon_active": "Active",
    "coupon_inactive": "Inactive",
    "coupons_empty": "No discount coupons created yet. Click \"+ Create New Discount Coupon\" to add one!",
    "subscribers_empty": "No newsletter subscribers found",
    "subscribers_th_id": "ID",
    "subscribers_th_email": "Subscriber Email",
    "subscribers_th_date": "Subscribed Date",
    "subscribers_th_action": "Action",
    "subscribers_th_mail_status": "Mail Status",
    "nl_mail_sent": "Auto-email Sent",
    "nl_mail_pending": "Saved (Pending SMTP)",
    "nl_tpl_title": "Pre-Order Alert Auto-Email Template",
    "nl_tpl_subtitle": "Automatically sent to the customer's inbox immediately after subscribing on the storefront.",
    "nl_tpl_batch_label": "Pre-Order Batch Name ({batch_name})",
    "nl_tpl_batch_ph": "e.g. MINI GT & LBWK Batch Jan 2027",
    "nl_tpl_subject_label": "Email Subject *",
    "nl_tpl_subject_ph": "e.g. [MINI GT STORE] Pre-order alert — {batch_name}",
    "nl_tpl_body_label": "Email Body *",
    "nl_tpl_body_ph": "Enter email body...",
    "nl_tpl_vars_hint": "Insert variable:",
    "nl_tpl_btn_save": "Save Template",
    "nl_tpl_test_ph": "Test recipient email...",
    "nl_tpl_btn_test": "Send Test",
    "nl_tpl_preview_title": "Customer Email Preview",
    "dash_kpi_pending_orders": "New / Pending Orders",
    "dash_kpi_pending_title": "Click to view pending orders",
    "dash_kpi_pending_hint": "Click to filter PENDING orders ➔",
    "dash_kpi_completion_rate": "Completion Rate",
    "dash_completed_orders_unit": "orders delivered",
    "dash_chart_title": "Revenue & Orders Statistics Over Time",
    "dash_chart_subtitle": "Net collected revenue (crimson bars) & order count (blue line)",
    "dash_chart_legend_rev": "Revenue (VND)",
    "dash_chart_legend_ord": "Orders",
    "dash_chart_legend_deliv": "Delivered",
    "chart_period_7d": "7 Days",
    "chart_period_30d": "30 Days",
    "chart_period_12m": "12 Months",
    "dash_live_sync": "Live • Auto-synced",
    "dash_recent_empty_filter": "No orders in this status",
    "filter_date_all": "All Time",
    "filter_date_today": "Today",
    "filter_date_yesterday": "Yesterday",
    "filter_date_7d": "Last 7 Days",
    "filter_date_30d": "Last 30 Days",
    "sort_orders_newest": "Newest First (Default)",
    "sort_orders_oldest": "Oldest First (Prevent Missed Orders)",
    "sort_orders_pending_longest": "Pending Longest (>24h)",
    "sort_orders_total_desc": "Total: High to Low",
    "sort_orders_total_asc": "Total: Low to High",
    "orders_refresh_tooltip": "Reload orders list",
    "vip1_tier_lbl": "Bronze Tier",
    "vip2_tier_lbl": "Silver Tier",
    "vip3_tier_lbl": "Gold Tier",
    "vip4_tier_lbl": "Platinum VIP",
    "vip5_tier_lbl": "Diamond VIP",
    "vip1_disc": "0% Off",
    "vip2_disc": "2% Off",
    "vip3_disc": "4% Off",
    "vip4_disc": "7% Off",
    "vip5_disc": "10% Off (MAX)",
    "vip_spend_lbl": "Spent:",
    "vip_code_lbl": "Code:",
    "vip_cod_locked": "COD Locked",
    "vip_cod_unlocked": "COD UNLOCKED",
    "vip2_cap": "Max 50K",
    "vip3_cap": "Max 100K",
    "vip5_spend": "5,001,000đ & above",
    "chat_kpi_pending": "Questions Waiting for Admin",
    "chat_kpi_pending_tip": "Click to filter conversations waiting for Admin",
    "chat_kpi_active": "Admin Active Chats",
    "chat_kpi_active_tip": "Click to filter chats handled by Admin",
    "chat_kpi_bot": "AI Bot Auto-Resolved",
    "chat_kpi_bot_tip": "Click to view conversations answered by AI Bot",
    "chat_kpi_total": "Total Conversations",
    "chat_kpi_total_tip": "Total customer conversations",
    "chat_inbox_title": "Customer Inbox",
    "chat_search_placeholder": "Search customer name, phone, question...",
    "chat_filter_all": "All",
    "chat_filter_waiting": "Needs Reply",
    "chat_filter_active": "Active",
    "chat_filter_bot": "AI Auto",
    "chat_loading_list": "Loading conversations...",
    "chat_select_prompt": "Select a conversation on the left",
    "chat_select_sub": "Escalated questions and prior message context are pinned here for rapid Admin response.",
    "chat_btn_pin": "Save / Pin conversation",
    "chat_btn_unpin": "Pinned (Unpin)",
    "chat_btn_pin_tip": "Save / Pin conversation permanently (exempt from 7-day auto-delete)",
    "chat_pinned_badge": "Pinned (Saved permanently)",
    "chat_guest_7d_badge": "Guest • Auto-deletes after 7d",
    "chat_customer_perm_badge": "Customer • Saved permanently",
    "chat_btn_resolve": "Resolve",
    "chat_btn_resolve_tip": "Mark all pending questions as resolved",
    "chat_btn_bot": "Hand to AI Bot",
    "chat_btn_bot_tip": "Return conversation to AI Bot",
    "chat_btn_delete": "Delete",
    "chat_btn_delete_tip": "Delete this conversation",
    "chat_placeholder_title": "Customer Support & AI Bot 1:64 Center",
    "chat_placeholder_desc": "Select a customer on the left to inspect conversation context, escalated questions, and reply directly.",
    "chat_replying_to": "Replying to customer question:",
    "chat_clear_quote": "Clear quoted question",
    "chat_quick_templates": "Quick Replies:",
    "chat_qr_greet": "Greet & Answer",
    "chat_qr_instock": "In Stock Ready",
    "chat_qr_ask_order": "Ask Order # / Phone",
    "chat_qr_done": "Issue Resolved",
    "chat_reply_placeholder": "Type a direct reply to the customer (Press Enter to send)...",
    "chat_btn_send_reply": "Send Reply",
    "chat_delete_title": "Delete Conversation?",
    "chat_delete_msg": "Are you sure you want to permanently delete this conversation from the support inbox?",
    "chat_delete_confirm": "Delete Conversation",
    "chat_deleted_toast": "Conversation deleted!",
    "chat_pin_saved_toast": "Conversation pinned & saved permanently!",
    "chat_unpinned_toast": "Conversation unpinned.",
    "chat_empty_list": "No conversations match this filter.",
    "chat_guest_fallback": "Guest Visitor",
    "chat_session_prefix": "Session",
    "chat_msgs_count": "customer msgs",
    "chat_new_badge": "new",
    "chat_total_msgs": "Total",
    "chat_msgs_unit": "messages",
    "chat_bot_name": "San Xe AI Assistant",
    "chat_admin_name": "Store Admin",
    "about_badge": "WEB DESIGN CAPSTONE PROJECT • LAC HONG UNIVERSITY (LHU)",
    "about_hero_title": "1:64 DIECAST E-COMMERCE & PRE-ORDER MANAGEMENT PLATFORM — MINI GT STORE BIEN HOA",
    "about_hero_subtitle": "A specialized Full-stack e-commerce platform for 1:64 diecast collectors (Mini GT, Pop Race, Kaido House, LBWK), featuring a 4-Tier AI Assistant, automated 24/7 PayOS VietQR payments (with 5-minute auto-cancel), 63/34 Vietnam province address validation, and real-time SPX Express fulfillment.",
    "about_stat_tests": "Automated Tests Pass",
    "about_stat_ai": "4-Tier AI Cascade",
    "about_stat_addr": "VN Provinces (Old/New)",
    "about_stat_vip": "VIP Tiers & Loyalty",
    "about_stat_qr": "PayOS Stock Hold",
    "about_stat_pay": "Instant VietQR Approval",
    "about_member1_ribbon": "MEMBER 01 • PROJECT LEADER & FULL-STACK LEAD",
    "about_member1_role": "Team Lead • Full-Stack Developer & System Architect",
    "about_member2_ribbon": "MEMBER 02 • BUSINESS ANALYST & QA (BA / QA)",
    "about_member2_role": "Member • E-Commerce Business Advisor, Order Workflow & UAT",
    "about_org": "Faculty of Information Technology — Lac Hong University",
    "about_tasks_heading": "Key Project Responsibilities:",
    "about_m1_t1": "Backend & Database Architecture: Designed Supabase PostgreSQL schema, Node.js/Express RESTful APIs, FOR UPDATE inventory locking, Idempotency-Key & 18 automated tests.",
    "about_m1_t2": "4-Tier AI Assistant & PayOS Checkout: Built DB tool-calling AI (Gemini 3.x ➔ Groq ➔ Cloudflare ➔ Local Mini-Agent), 63/34 Vietnamese address validator, and 5-minute PayOS VietQR lifecycle.",
    "about_m1_t3": "Admin 360° Portal & Storefront: Built responsive Light/Dark bilingual UI, multi-device sync, Customer 360° profiles, Interest Analytics, VIP Vouchers & SPX fulfillment.",
    "about_m1_t4": "Security, RBAC & Deployment: Implemented JWT auth, 6-digit Super Admin PIN, Audit Logs, Swagger OpenAPI docs, and Vercel Cloud production deployment.",
    "about_m2_t1": "Order & Payment Business Analysis: Advised real-world 1:64 retail workflows — 30% Pre-Order deposits, 100% VietQR full payments, 5-minute hold rules, and SPX Express shipping operations.",
    "about_m2_t2": "Retail Policies & Support Playbook: Proposed the 5-tier Collector VIP structure, voucher thresholds, warranty/no-trade-in policies, and customer Q&A scenarios powering the AI Assistant.",
    "about_m2_t3": "1:64 Product Data Standardization: Reviewed SKU conventions (MGT/PR/KH), Box vs Blister Card packaging variants, MSRP/discount tiers, and showroom collections.",
    "about_m2_t4": "User Acceptance Testing (UAT): Tested end-to-end ordering, QR payments, VIP rewards, and mobile tracking from both customer and store-owner perspectives.",
    "about_arch_heading": "System Architecture & Closed-Loop Fulfillment Flow",
    "about_flow1_t": "Storefront & AI Bot",
    "about_flow1_d": "Collectors browse Box/Card models, chat with 4-tier AI, validate 63/34 addresses & order.",
    "about_flow2_t": "Express API & Security",
    "about_flow2_d": "Enforces JWT, Rate Limiting, Idempotency-Key deduplication, and VIP/Voucher validation.",
    "about_flow3_t": "Supabase & PayOS 24/7",
    "about_flow3_d": "Locks stock via FOR UPDATE, holds QR for 5 mins, confirms via Webhook & notifies Chat.",
    "about_flow4_t": "Admin 360° & SPX Express",
    "about_flow4_d": "Admins inspect 360° profiles, assign SPX tracking codes, and award VIP loyalty points.",
    "about_features_heading": "Project Overview & Core System Capabilities",
    "about_f1_title": "1. Standardized 1:64 Inventory (Box & Card)",
    "about_f1_desc": "Tracks international SKUs (MGT/PR/KH), separate Box & Blister Card stock levels, inline quick stock adjustment, and bulk actions.",
    "about_f2_title": "2. 24/7 PayOS VietQR & 5-Min Stock Hold",
    "about_f2_desc": "Supports 100% full transfer or 30% deposit + COD via PayOS Webhook; warns in the final minute and auto-cancels to restore stock after 5 minutes.",
    "about_f3_title": "3. 4-Tier AI Assistant & 63/34 VN Addresses",
    "about_f3_desc": "Cascades seamlessly across Gemini 3.x ➔ Groq ➔ Cloudflare ➔ PostgreSQL Mini-Agent with smart validation of old 63 and merged 34 Vietnamese provinces.",
    "about_f4_title": "4. Customer 360° & Interest Analytics",
    "about_f4_desc": "Unified modal showing orders, VIP progress, loyalty transactions, internal notes, AI chat, and product conversion/hot-lead analytics.",
    "about_f5_title": "5. 5-Tier VIP, Vouchers & Release Newsletters",
    "about_f5_desc": "Auto-calculates 5 VIP tiers from delivered goods spend, manages smart coupons, loyalty rewards, and topic-targeted pre-order email waves.",
    "about_f6_title": "6. Multi-Layer Security & 18 Automated Tests",
    "about_f6_desc": "Protected Super Admin RBAC with 6-digit PIN, Audit Logs, PostgreSQL advisory locks, and 18/18 passing automated tests.",
    "auth_denied_title": "ACCESS DENIED: Admin privileges required!",
    "auth_denied_default": "This account does not have Administrator privileges.",
    "auth_denied_back_btn": "Return to Storefront",
    "auth_ssl_badge": "(SSL Secured)",
    "auth_email_placeholder": "Enter administrator email...",
    "auth_password_placeholder": "Enter administrator password...",
    "auth_pw_show": "Show",
    "auth_pw_hide": "Hide",
    "auth_forgot_toast": "Forgot password? Please contact Project Lead Do Quoc Thinh (0988 164 164) to reset.",
    "auth_cloud_badge": "Supabase PostgreSQL Cloud • Secured",
    "toast_title_success": "Success",
    "toast_title_error": "Error",
    "toast_title_warning": "Warning",
    "toast_title_info": "Admin Portal",
    "confirm_default_title": "Confirm Action",
    "confirm_default_msg": "Are you sure you want to perform this action?",
    "confirm_btn_ok": "Confirm",
    "confirm_btn_cancel": "Cancel",
    "confirm_processing": "Processing...",
    "copy_info_btn": "Copy Info",
    "copy_info_title": "Copy Phone, Name, Address (3 lines)",
    "copy_info_success": "Copied 3-line customer info!",
    "order_alert_new_title": "NEW ORDER RECEIVED!",
    "order_alert_transfer_title": "TRANSFER REPORTED!",
    "order_alert_payment_title": "PAYMENT CONFIRMED!",
    "order_alert_btn_view": "View Order",
    "order_alert_btn_dismiss": "Dismiss",
    "notif_marked_all_read": "Marked all notifications as read",
    "notif_cleared_all": "Cleared all admin notifications",
    "pay_full_paid_badge": "PAID 100%",
    "pay_received_shop": "Full payment received",
    "pay_partial_badge": "DEPOSIT RECEIVED",
    "pay_received_mb": "Deposit received in MB Bank",
    "pay_spx_cod_collect": "SPX courier collects on delivery",
    "pay_cust_reported_mb": "CUSTOMER REPORTED TRANSFER!",
    "pay_check_mb_now": "Verify MB Bank & Approve",
    "pay_unpaid_badge": "UNPAID",
    "pay_unpaid_auto_cancel": "Check MB Bank • (Auto-cancel 5m)",
    "pre_waiting_deposit": "Awaiting Deposit",
    "pre_waiting_goods": "Awaiting Manufacturer",
    "pre_goods_arrived": "Arrived in Warehouse",
    "btn_receive_deposit_approve": "Confirm Deposit & Approve",
    "btn_receive_full_approve": "Confirm Paid & Approve",
    "btn_manual_approve": "Manual Approve",
    "btn_approve_cod": "Approve COD",
    "btn_lock_spx": "Assign SPX (Locked)",
    "btn_receive_full": "Confirm Full Paid",
    "btn_restore_approve": "Restore & Approve",
    "order_detail_title": "ORDER DETAILS",
    "order_detail_locked": "LOCKED",
    "order_detail_locked_notice": "ORDER DELIVERED & RECEIVED BY CUSTOMER",
    "order_detail_locked_desc": "This order has completed delivery and reconciliation. Editing is locked to preserve invoice integrity.",
    "order_items_title": "Models in This Order:",
    "th_product": "Product",
    "th_unit_price": "Unit Price",
    "th_line_total": "Line Total",
    "order_history_empty": "No status history yet",
    "order_qty_updated": "Updated item quantity and recalculated order total!",
    "no_customers_found": "No customers found",
    "auth_fill_required": "Please enter both Email and Password",
    "auth_verifying": "Verifying permissions...",
    "auth_not_admin": "This account does not have Administrator privileges!",
    "auth_welcome_admin": "Welcome Administrator",
    "auth_login_failed": "Unable to authenticate admin account on server. Please check connection or password!",
    "auth_logout_title": "Sign out of Admin Portal?",
    "auth_logout_msg": "Are you sure you want to end your session and sign out of the admin portal?",
    "auth_logout_stay": "Stay",
    "auth_logged_out": "Signed out",
    "od_note_lbl": "Note:",
    "od_cust_note_lbl": "Customer Note:",
    "od_addr_reconcile_hdr": "SHIPPING ADDRESS RECONCILIATION",
    "od_addr_lbl": "Address:",
    "od_old_note_lbl": "Legacy Note:",
    "od_new_equiv_lbl": "New Standard Address:",
    "od_copy_spx_title": "Copy formatted address for SPX Express or GHTK App",
    "od_copy_spx_btn": "Copy SPX Address",
    "od_copy_zalo_title": "Copy pre-composed Zalo/SMS confirmation message for customer",
    "od_copy_zalo_btn": "Copy Zalo Msg",
    "od_toggle_addr_title": "Toggle order address classification between New and Old",
    "od_switch_to": "Switch to",
    "od_pre_arrived_badge": "Arrived at Bien Hoa Warehouse",
    "od_pre_waiting_badge": "Awaiting Manufacturer Release",
    "od_pre_expected_lbl": "Expected Dispatch:",
    "od_pre_expected_fallback": "Per manufacturer schedule",
    "od_pre_deposit_lbl": "Deposit:",
    "od_pre_status_lbl": "Status:",
    "od_pre_paid_deposit": "✓ Deposit received",
    "od_pre_paid_full": "✓ Paid 100%",
    "od_pre_unpaid_deposit": "Deposit pending",
    "od_pre_mark_arrived_btn": "Mark Pre-Order Stock Arrived",
    "od_fin_title": "REVENUE & COD RECONCILIATION (SPX EXPRESS)",
    "od_fin_ship_tag": "SPX Express 11k Shipping Fee",
    "od_fin_subtotal": "Models Subtotal:",
    "od_fin_discount": "Voucher Discount:",
    "od_fin_shop_payable": "Net Model Revenue (Shop):",
    "od_fin_spx_ship": "SPX Express Shipping (11k):",
    "od_fin_spx_keeps": "(Collected & kept by SPX)",
    "od_fin_customer_total": "Customer Order Total:",
    "od_fin_deposit_paid": "Pre-paid Deposit:",
    "od_fin_in_bank": "(In Shop Bank)",
    "od_fin_remaining": "Remaining Model Balance:",
    "od_fin_cod_collect": "SPX Courier COD Collection:",
    "od_fin_shop_revenue": "Total Shop Net Revenue:",
    "od_payos_title": "Automated VietQR PayOS Gateway",
    "od_payos_paid": "✓ Full Payment Received (Auto)",
    "od_payos_partial": "✓ VietQR Deposit Received",
    "od_payos_waiting": "Waiting for VietQR Scan",
    "od_payos_method_lbl": "Payment Method:",
    "od_payos_method_val": "Bank VietQR Scan (PayOS 24/7)",
    "od_payos_received_lbl": "Amount Received via Gateway:",
    "od_payos_not_received": "Not received yet",
    "od_payos_matched_at": "PayOS Match Time:",
    "page_doc_title": "MINI GT Admin Portal — Store Management",
    "btn_close_menu": "Close menu",
    "dash_completed_init": "0 / 0 orders delivered",
    "dash_low_stock_init": "0 low stock",
    "settings_ph_preorder_deadline": "E.g.: Nov 2026 or 2026-11-30",
    "settings_ph_announcement": "Pre-Order batch: Liberty Walk LBWK, F1 Las Vegas...",
    "prod_modal_pkg_config_desc_html": "Flexible: <strong>Box</strong> and <strong>Card</strong> editions can have equal or differential prices.",
    "prod_modal_discount_zero": "Current: 0%",
    "prod_modal_edition_placeholder": "E.g.: LB★WORKS (LBWK), Chase 1/24...",
    "prod_modal_tag_sealed": "Factory Sealed",
    "prod_modal_btn_add_tag": "Custom tag...",
    "month_01": "Month 01", "month_02": "Month 02", "month_03": "Month 03", "month_04": "Month 04",
    "month_05": "Month 05", "month_06": "Month 06", "month_07": "Month 07", "month_08": "Month 08",
    "month_09": "Month 09", "month_10": "Month 10", "month_11": "Month 11", "month_12": "Month 12",
    "year_2026": "Year 2026", "year_2027": "Year 2027", "year_2028": "Year 2028",
    "prod_modal_total_stock_init": "Total stock: 0 pcs",
    "prod_modal_stock_box_ph": "E.g.: 10",
    "prod_modal_stock_card_ph": "E.g.: 5",
    "prod_modal_stock_box_na": "Box Edition: N/A (0)",
    "prod_modal_stock_card_na": "Card Edition: N/A (0)",
    "prod_modal_images_zero": "0 images",
    "prod_modal_images_desc_html": "<strong>Image 1</strong> is primary &bull; <strong>Images 2, 3, 4...</strong> appear below.",
    "prod_modal_clear_images_tip": "Clear all images",
    "prod_modal_pick_images_tip": "Open folder to select one or multiple images",
    "cancel_modal_notice_html": "<strong>Notice:</strong> This order had prior payments. Upon cancellation, payment status will automatically change to <strong>REFUND_PENDING</strong> for accounting reconciliation.",
    "cancel_modal_hint_html": "This reason will be displayed directly to the customer along with Hotline/Zalo support <strong>0981.903.400</strong>.",
    "ship_modal_loading_order": "Loading order info...",
    "ship_modal_btn_copy_tip": "Copy full name, phone, address, COD",
    "ship_modal_step1_html": "<strong style=\"color:#ea580c;\">Step 1:</strong> Click <strong style=\"color:#c2410c;\">\"Copy dispatch info\"</strong> above for name, phone, address &amp; COD.",
    "ship_modal_step2_html": "<strong style=\"color:#ea580c;\">Step 2:</strong> Click <a href=\"https://spx.vn/vi\" target=\"_blank\" style=\"color:#ea580c; font-weight:700; text-decoration:underline;\">Open SPX Express (spx.vn/vi) ↗</a> or open the SPX App to paste and create the waybill.",
    "ship_modal_step3_html": "<strong style=\"color:#ea580c;\">Step 3:</strong> Copy the tracking code from SPX (e.g. SPXVN...), paste below and click <strong style=\"color:#ea580c;\">\"Start Shipping (SPX)\"</strong>.",
    "ship_modal_liability_notice_html": "<strong>Liability handover notice:</strong> Once the SPX courier picks up the parcel from the shop and tracking is issued, parcel care and transit schedule are handled by SPX Express.",
    "coupon_modal_min_order_ph": "0 (No minimum)",
    "coupon_modal_max_discount_ph": "Leave blank for unlimited",
    "confirm_input_default_lbl": "Note",
    "confirm_input_default_ph": "Enter details...",
    "lightbox_counter_init": "Image 1 / 1",
    "copy_success_default": "Copied to clipboard!",
    "copy_fail_manual": "Auto-copy unavailable, please copy manually",
    "confirm_input_required": "Please enter all required information!",
    "cancel_tag_timeout": "5m Timeout",
    "cancel_tag_customer": "Customer Cancelled",
    "cancel_tag_admin": "Shop Cancelled",
    "cancel_title_timeout": "Auto-cancelled by system (5-minute payment timeout)",
    "cancel_title_customer": "Cancelled by customer",
    "cancel_title_admin": "Cancelled by administrator",
    "cancel_no_reason": "No reason provided",
    "order_pending_urgent": "Pending >",
    "order_pending_urgent_tip": "Order pending for over 24 hours — prioritize to prevent missed orders!",
    "order_phone_hide_tip": "Mask phone number",
    "order_phone_show_tip": "Reveal full phone number",
    "order_at_shop": "In-store pickup",
    "order_shipper_collect": "Courier COD:",
    "order_collect_cod": "Collect COD:",
    "order_paid_to_shop": "Paid 100% to Shop",
    "order_bank_100": "100% Bank Transfer",
    "order_track_spx": "Track SPX ↗",
    "order_spx_waiting_stock": "Awaiting stock",
    "order_spx_unassigned": "No SPX tracking",
    "order_spx_assign_tip": "Click to assign SPX Express tracking code",
    "order_copy_code_tip": "Copy order code",
    "order_no_items": "(No items)",
    "display_order_drag_tip": "Drag & drop",
    "chat_pending_panel_title": "ESCALATED CUSTOMER QUESTIONS FOR ADMIN",
    "chat_pending_panel_hint": "Includes prior context • Click \"Reply to this\" to answer directly",
    "chat_prior_context_title": "Messages right before this question:",
    "chat_asked_at": "Asked at",
    "chat_question_prefix": "Question:",
    "chat_btn_reply_this": "Reply to this",
    "chat_btn_mark_done": "Mark Resolved",
    "chat_btn_quote": "Quote",
    "chat_bot_need_reply": "Bot escalated • Needs reply",
    "chat_escalated_done": "Replied",
    "chat_no_messages": "No messages in this conversation yet.",
    "nav_audit_logs": "Activity Log",
    "nav_user_insights": "Interest Analytics",
    "users_subtitle": "Manage Customer & Admin accounts, 6-digit PIN security, and fixed Super Admin protection",
    "users_filter_role_all": "-- All Roles --",
    "users_filter_role_admin": "Admin",
    "users_filter_role_customer": "Customer",
    "users_btn_create": "Create Account",
    "badge_super_admin_fixed": "Super Admin (Cố định)",
    "btn_change_pin": "Change PIN",
    "pin_status_has": "PIN Set",
    "pin_status_none": "No PIN",
    "pin_status_locked": "PIN Locked",
    "user_modal_create_title": "Create New Account",
    "user_modal_edit_title": "Edit Account Details",
    "user_modal_fullname": "Full Name",
    "user_role_customer": "Customer (customer)",
    "user_role_admin": "Operational Admin (admin)",
    "user_modal_pin_lbl": "Mandatory 6-Digit PIN for Admin",
    "user_modal_pin_hint": "PIN is hashed with bcrypt and required to unlock Admin Portal.",
    "user_modal_notes": "Admin Notes",
    "user_modal_btn_save": "Save Account",
    "pin_modal_change_title": "Change / Reset 6-Digit PIN",
    "pin_modal_promote_title": "Promote to Admin (6-Digit PIN Required)",
    "pin_modal_change_sub": "Enter a new 6-digit PIN for this Admin account.",
    "pin_modal_promote_sub": "Set a mandatory 6-digit PIN before promoting this user to Admin.",
    "pin_modal_input_lbl": "6-Digit PIN",
    "pin_modal_input_hint": "Must be exactly 6 numeric digits (0–9).",
    "pin_modal_btn_save": "Confirm & Save PIN",
    "pin_gate_tag": "2-FACTOR SECURITY • 6-DIGIT PIN",
    "pin_gate_title": "Admin PIN Verification",
    "pin_gate_subtitle": "Enter your 6-digit PIN to unlock the Admin Portal session",
    "pin_gate_input_lbl": "Security PIN (6 digits)",
    "pin_gate_hint": "Note: 5 consecutive failed attempts will lock PIN verification for 15 minutes.",
    "pin_gate_btn_unlock": "Unlock Admin Portal",
    "pin_gate_not_set": "This account does not have a 6-digit PIN yet. Please contact a Super Admin to set your PIN.",
    "pin_gate_unlock_success": "PIN verified! Admin Portal unlocked.",
    "audit_title": "Activity Log",
    "audit_subtitle": "Immutable audit trail of logins, PIN checks, and data mutations in Vietnam Time (UTC+7)",
    "audit_btn_reset": "Reset Filters",
    "audit_filter_all_actors": "-- All Admin Actors --",
    "audit_filter_all_actions": "-- All Actions --",
    "audit_from_date": "From:",
    "audit_to_date": "To:",
    "audit_search_placeholder": "Search summary, target, actor email...",
    "audit_col_time": "Time (VN)",
    "audit_col_actor": "Actor",
    "audit_col_action": "Action",
    "audit_col_target": "Target",
    "audit_col_summary": "Change Details",
    "audit_empty": "No audit log entries match your filters.",
    "err_super_admin_only": "Only Super Admins have permission to access this section!",
    "dash_kpi_customers_tip": "Click to open Accounts & Roles",
    "pin_gate_invalid_format": "Please enter exactly 6 numeric digits (0–9).",
    "pin_gate_verifying": "Verifying PIN...",
    "pin_gate_verify_failed": "Unable to verify PIN.",
    "pin_gate_wrong_pin": "Incorrect PIN.",
    "pin_gate_remaining_attempts": "Remaining",
    "pin_gate_locked_msg": "PIN verification is temporarily locked due to failed attempts. Retry in",
    "pin_gate_locked_toast": "PIN verification temporarily locked.",
    "pin_gate_unlock_ready": "Lockout expired. Please enter your 6-digit PIN again.",
    "pin_gate_session_required": "Your session requires 6-digit PIN verification.",
    "badge_subordinate_admin": "Operational Admin",
    "confirm_demote_title": "Demote account to Customer?",
    "confirm_demote_msg": "Are you sure you want to demote this account to CUSTOMER and revoke its Admin access & PIN?",
    "btn_delete_permanent": "Delete Permanently",
    "user_err_fullname": "Full name must be at least 2 characters.",
    "user_err_email": "Please enter a valid email address.",
    "user_err_password": "Password must be at least 6 characters.",
    "user_err_pin_6": "PIN must be exactly 6 numeric digits (0–9).",
    "user_create_success": "Account created successfully!",
    "user_update_success": "Account updated successfully!",
    "user_promote_success": "Promoted to Admin with 6-digit PIN!",
    "user_pin_change_success": "6-digit PIN updated successfully!",
    "users_load_error": "Failed to load accounts: ",
    "user_not_found": "Account not found.",
    "user_role_admin_short": "Admin",
    "user_role_customer_short": "Customer",
    "btn_change_pin_tip": "Change / Reset 6-Digit PIN",
    "btn_delete_account": "Delete Account",
    "audit_load_error": "Failed to load audit logs",
    "audit_pagination_total": "Total",
    "audit_pagination_records": "records",
    "pagination_page": "Page",
    "dash_range_today": "Today",
    "dash_range_7d": "7 days",
    "dash_range_30d": "30 days",
    "dash_range_12m": "12 months",
    "dash_range_custom": "Custom Range",
    "btn_apply": "Apply",
    "dash_btn_export_csv": "Export Excel (CSV)",
    "dash_kpi_net_revenue": "Collected Revenue",
    "dash_kpi_completion_rate": "Resolved Completion Rate",
    "dash_kpi_customers": "Registered Customers",
    "dash_status_breakdown_title": "Order Status Breakdown",
    "dash_payment_breakdown_title": "Payment Methods (PayOS vs COD)",
    "dash_low_stock_title": "Low Stock Alerts",
    "dash_btn_view_low_stock": "Filter Stock ➔",
    "ads_title": "Storefront Popup Ads Manager",
    "ads_subtitle": "Visitors see ads sequentially (1 ➔ 2 ➔ 3) with a 24h dismiss option.",
    "ads_btn_add": "Add Popup Ad",
    "cms_theme_title": "Storefront Themes & AI Chatbot Costumes",
    "cms_btn_reset_default": "Restore Default Theme",
    "cms_btn_save_theme": "Save Theme",
    "cms_menu_title": "Navigation Menu, Hero Banner & Layout Presets",
    "cms_btn_save_menu": "Save Menu & Layout",
    "prod_modal_live_preview": "Live Product Card Preview",
    "prod_modal_ribbon_lbl": "Top-Right Corner Ribbon",
    "prod_modal_logo_lbl": "Right-Side Brand / Series Logo",
    "prod_modal_specs_title": "Product Specs & Attributes",
    "kpi_tt_goods": "Net Goods Rev:",
    "kpi_tt_ship": "Shipping Fee:",
    "kpi_tt_deposit": "Pre-Order Deposits:",
    "kpi_tt_aov": "Avg Order Value (AOV):",
    "dash_low_stock_ok": "✓ Stock levels are healthy, no low-stock items.",
    "dash_low_stock_edit": "Edit Stock"
}
};

  function getAdminLang() {
    return (localStorage.getItem('minigt_lang') || 'vi') === 'en' ? 'en' : 'vi';
  }
  window.getAdminLang = getAdminLang;

  function t(key, fallback = '') {
    const lang = localStorage.getItem('minigt_lang') || 'vi';
    if (ADMIN_I18N[lang] && ADMIN_I18N[lang][key] != null) {
      return ADMIN_I18N[lang][key];
    }
    if (ADMIN_I18N.vi && ADMIN_I18N.vi[key] != null) {
      return ADMIN_I18N.vi[key];
    }
    return fallback;
  }
  window.tAdmin = t;

  // =====================================================================
  // 1. TIỆN ÍCH HIỂN THỊ & TOAST
  // =====================================================================
  function formatVND(n) {
    if (n == null || isNaN(n)) return '0đ';
    return new Intl.NumberFormat('vi-VN').format(Math.round(n)) + 'đ';
  }

  function escapeHtml(str) {
    if (!str) return '';
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#039;');
  }

  function isOrderOldAddress(order) {
    if (!order) return false;
    const raw = order.addressType ?? order.AddressType ?? order.address_type ?? order.customer?.addressType ?? '';
    const norm = String(raw).trim().toLowerCase();
    if (norm === 'old') return true;
    if (norm === 'new') return false;
    return Boolean(order.isOldAddress ?? order.isoldaddress ?? order.customer?.isOldAddress);
  }

  function getCustomerVipInfo(totalSpent = 0) {
    const spent = Math.max(0, Number(totalSpent) || 0);
    const isEn = typeof getAdminLang === 'function' ? getAdminLang() === 'en' : ((localStorage.getItem('minigt_lang') || 'vi') === 'en');
    if (spent <= 200000) {
      return {
        level: 1,
        label: isEn ? 'Bronze Tier' : 'Hạng Đồng',
        tierName: '0 - 200K',
        color: '#475569',
        bg: '#f1f5f9',
        border: '#cbd5e1',
        icon: 'fa-shield'
      };
    } else if (spent <= 500000) {
      return {
        level: 2,
        label: isEn ? 'Silver Tier' : 'Hạng Bạc',
        tierName: '201K - 500K',
        color: '#0284c7',
        bg: '#e0f2fe',
        border: '#bae6fd',
        icon: 'fa-medal'
      };
    } else if (spent <= 1000000) {
      return {
        level: 3,
        label: isEn ? 'Gold Tier' : 'Hạng Vàng',
        tierName: '501K - 1TR',
        color: '#d97706',
        bg: '#fef3c7',
        border: '#fde68a',
        icon: 'fa-award'
      };
    } else if (spent <= 5000000) {
      return {
        level: 4,
        label: isEn ? 'Platinum VIP' : 'VIP Bạch Kim',
        tierName: '1TR001K - 5TR',
        color: '#7c3aed',
        bg: '#f3e8ff',
        border: '#ddd6fe',
        icon: 'fa-gem'
      };
    } else {
      return {
        level: 5,
        label: isEn ? 'Diamond VIP' : 'VIP Kim Cương',
        tierName: '5TR001K - 10TR+',
        color: '#dc2626',
        bg: '#fee2e2',
        border: '#fca5a5',
        icon: 'fa-crown'
      };
    }
  }
  window.getCustomerVipInfo = getCustomerVipInfo;

  function adminToast(message, type = 'info', title = null) {
    if (!message) return;
    let container = document.getElementById('adminToastContainer');
    if (!container) {
      container = document.createElement('div');
      container.id = 'adminToastContainer';
      container.style.cssText = 'position:fixed; top:24px; right:24px; z-index:999999; display:flex; flex-direction:column; gap:10px; pointer-events:none; max-width:420px; width:100%;';
      document.body.appendChild(container);
    }

    const msgClean = String(message).trim();
    // Chống lặp toast cùng nội dung đang hiển thị
    const existing = Array.from(container.querySelectorAll('.admin-toast-text')).map(el => el.textContent.trim());
    if (existing.includes(msgClean)) return;

    // Giới hạn tối đa 3 toast xếp chồng
    while (container.children.length >= 3) {
      if (container.firstElementChild) {
        container.firstElementChild.remove();
      } else {
        break;
      }
    }

    const toast = document.createElement('div');
    const validTypes = ['success', 'error', 'warning', 'info'];
    const typeKey = validTypes.includes(type) ? type : 'info';

    let iconHtml = '<i class="fa-solid fa-circle-info"></i>';
    let defaultTitle = t('toast_title_info', 'Quản trị Admin');
    let accentColor = '#2563eb';
    let iconBg = '#eff6ff';
    if (typeKey === 'success') {
      iconHtml = '<i class="fa-solid fa-circle-check"></i>';
      defaultTitle = t('toast_title_success', 'Thành công');
      accentColor = '#10b981';
      iconBg = '#ecfdf5';
    } else if (typeKey === 'error') {
      iconHtml = '<i class="fa-solid fa-circle-exclamation"></i>';
      defaultTitle = t('toast_title_error', 'Thông báo lỗi');
      accentColor = '#ef4444';
      iconBg = '#fef2f2';
    } else if (typeKey === 'warning') {
      iconHtml = '<i class="fa-solid fa-triangle-exclamation"></i>';
      defaultTitle = t('toast_title_warning', 'Cảnh báo');
      accentColor = '#f59e0b';
      iconBg = '#fffbeb';
    }

    const finalTitle = title || defaultTitle;

    toast.style.cssText = `background:#ffffff; color:#0f172a; padding:12px 14px; border-radius:12px; border:1px solid #e2e8f0; border-left:4px solid ${accentColor}; box-shadow:0 14px 35px -6px rgba(15,23,42,0.16), 0 4px 10px rgba(15,23,42,0.05); font-size:12.5px; display:flex; align-items:flex-start; gap:10px; pointer-events:auto; transition:all 0.28s cubic-bezier(0.16,1,0.3,1); transform:translateY(-14px) scale(0.96); opacity:0;`;
    toast.innerHTML = `
      <div style="width:30px; height:30px; border-radius:8px; background:${iconBg}; color:${accentColor}; display:flex; align-items:center; justify-content:center; font-size:15px; flex-shrink:0; margin-top:1px;">
        ${iconHtml}
      </div>
      <div style="flex:1; min-width:0;">
        <div style="font-size:11px; font-weight:800; color:${accentColor}; text-transform:uppercase; letter-spacing:0.4px; margin-bottom:2px;">
          ${escapeHtml(finalTitle)}
        </div>
        <div class="admin-toast-text" style="color:#334155; font-weight:600; line-height:1.4; word-break:break-word;">
          ${escapeHtml(msgClean)}
        </div>
      </div>
      <button type="button" aria-label="Đóng" onclick="this.closest('div').remove();" style="border:none; background:transparent; color:#94a3b8; font-size:14px; cursor:pointer; padding:2px; margin-top:-2px;">
        <i class="fa-solid fa-xmark"></i>
      </button>
    `;

    container.appendChild(toast);
    requestAnimationFrame(() => {
      toast.style.transform = 'translateY(0) scale(1)';
      toast.style.opacity = '1';
    });

    setTimeout(() => {
      toast.style.opacity = '0';
      toast.style.transform = 'translateY(-10px) scale(0.96)';
      setTimeout(() => toast.remove(), 260);
    }, 3800);
  }
  window.adminToast = adminToast;

  // =====================================================================
  // 1b. HỆ THỐNG THÔNG BÁO ĐƠN HÀNG ĐA THIẾT BỊ (DB-BACKED) & POPUP NỔI BẬT
  // =====================================================================
  let adminOrderSoundEnabled = localStorage.getItem('minigt_admin_order_sound') !== 'false';
  let audioCtx = null;
  let adminNotifications = [];
  let adminNotifUnreadCount = 0;
  let lastKnownAdminNotifId = 0;
  let hasBootedAdminNotifs = false;
  let adminNotifPollTimer = null;
  let isPollingAdminNotifs = false;
  let pendingAdminNotifResync = false;
  const shownOrderAlertKeys = new Set();
  const adminKnownOrderCodes = new Set();

  function getAdminNotifSessionKeys() {
    const uid = String(currentAdminUser?.id || currentAdminUser?.userId || currentAdminUser?.email || 'admin').toLowerCase();
    return {
      lastIdKey: `minigt_admin_last_notif_id_${uid}`,
      shownKeysKey: `minigt_admin_shown_alert_keys_v2_${uid}`
    };
  }

  function hydrateAdminNotifSessionCache() {
    try {
      const { lastIdKey, shownKeysKey } = getAdminNotifSessionKeys();
      const storedId = Number(sessionStorage.getItem(lastIdKey) || 0);
      if (storedId > lastKnownAdminNotifId) lastKnownAdminNotifId = storedId;
      const rawKeys = sessionStorage.getItem(shownKeysKey);
      if (rawKeys) {
        const parsed = JSON.parse(rawKeys);
        if (Array.isArray(parsed)) parsed.forEach(k => shownOrderAlertKeys.add(String(k)));
      }
    } catch (_) {}
  }

  function persistAdminNotifSessionCache(latestId = null) {
    try {
      const { lastIdKey, shownKeysKey } = getAdminNotifSessionKeys();
      if (latestId != null && Number(latestId) > 0) {
        sessionStorage.setItem(lastIdKey, String(Number(latestId)));
      }
      const listKeys = Array.from(shownOrderAlertKeys).slice(-120);
      sessionStorage.setItem(shownKeysKey, JSON.stringify(listKeys));
    } catch (_) {}
  }

  function playOrderChimeSound() {
    if (!adminOrderSoundEnabled) return;
    try {
      const AudioCtxClass = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtxClass) return;
      if (!audioCtx) audioCtx = new AudioCtxClass();
      if (audioCtx.state === 'suspended') {
        audioCtx.resume();
      }
      const now = audioCtx.currentTime;

      const osc1 = audioCtx.createOscillator();
      const gain1 = audioCtx.createGain();
      osc1.type = 'sine';
      osc1.frequency.setValueAtTime(587.33, now);
      gain1.gain.setValueAtTime(0, now);
      gain1.gain.linearRampToValueAtTime(0.22, now + 0.03);
      gain1.gain.exponentialRampToValueAtTime(0.001, now + 0.32);
      osc1.connect(gain1);
      gain1.connect(audioCtx.destination);
      osc1.start(now);
      osc1.stop(now + 0.35);

      const osc2 = audioCtx.createOscillator();
      const gain2 = audioCtx.createGain();
      osc2.type = 'sine';
      osc2.frequency.setValueAtTime(880.0, now + 0.1);
      gain2.gain.setValueAtTime(0, now + 0.1);
      gain2.gain.linearRampToValueAtTime(0.28, now + 0.14);
      gain2.gain.exponentialRampToValueAtTime(0.0001, now + 0.65);
      osc2.connect(gain2);
      gain2.connect(audioCtx.destination);
      osc2.start(now + 0.1);
      osc2.stop(now + 0.68);
    } catch (err) {
      console.warn('Audio chime warning:', err);
    }
  }
  const playNewOrderChime = playOrderChimeSound;

  function toggleAdminOrderSound(event) {
    if (event) {
      event.preventDefault();
      event.stopPropagation();
    }
    adminOrderSoundEnabled = !adminOrderSoundEnabled;
    localStorage.setItem('minigt_admin_order_sound', String(adminOrderSoundEnabled));
    updateAdminSoundButtonState();
    const isEn = (localStorage.getItem('minigt_lang') || 'vi') === 'en';
    if (adminOrderSoundEnabled) {
      playOrderChimeSound();
      adminToast(isEn ? 'Order alert chime ENABLED' : 'Đã BẬT âm thanh chuông báo có đơn hàng mới', 'success', isEn ? 'Alert Sound' : 'Chuông Báo Đơn');
    } else {
      adminToast(isEn ? 'Order alert chime MUTED' : 'Đã TẮT âm thanh chuông báo có đơn hàng mới', 'info', isEn ? 'Alert Sound' : 'Chuông Báo Đơn');
    }
  }

  function updateAdminSoundButtonState() {
    const icon = document.getElementById('soundToggleIcon');
    const btn = document.getElementById('btnAdminSoundToggle');
    if (!icon || !btn) return;
    const isEn = (localStorage.getItem('minigt_lang') || 'vi') === 'en';
    if (adminOrderSoundEnabled) {
      icon.className = 'fa-solid fa-volume-high';
      icon.style.color = '#059669';
      btn.title = isEn ? 'Alert sound ON (Click to mute)' : 'Đang BẬT âm thanh chuông báo (Nhấn để tắt)';
    } else {
      icon.className = 'fa-solid fa-volume-xmark';
      icon.style.color = '#dc2626';
      btn.title = isEn ? 'Alert sound OFF (Click to enable)' : 'Đang TẮT âm thanh chuông báo (Nhấn để bật)';
    }
  }

  function normalizeAdminDbNotif(raw) {
    if (!raw) return null;
    const meta = (raw.metadata && typeof raw.metadata === 'object') ? raw.metadata : {};
    return {
      id: raw.id,
      orderId: raw.orderId || meta.orderId || null,
      conversationId: Number(meta.conversationId || raw.conversationId || 0) || null,
      code: raw.orderCode || raw.code || meta.orderCode || '',
      eventType: String(raw.eventType || raw.type || 'ORDER_CREATED').toUpperCase(),
      title: raw.title || '',
      titleEn: raw.titleEn || raw.title_en || raw.title || '',
      message: raw.message || '',
      messageEn: raw.messageEn || raw.message_en || raw.message || '',
      customerName: meta.customerName || raw.customerName || t('cust_fallback_name', 'Khách hàng'),
      phone: meta.phone || raw.phone || '',
      preview: meta.preview || '',
      total: Number(meta.total ?? raw.total ?? 0),
      paymentMethod: meta.paymentMethod || raw.paymentMethod || 'COD',
      read: Boolean(raw.isRead ?? raw.read),
      time: raw.createdAt || raw.time || new Date().toISOString()
    };
  }

  function showAdminOrderAlertPopup(notif) {
    if (!notif) return;
    hydrateAdminNotifSessionCache();
    const idKey = notif.id ? `id:${notif.id}` : null;
    const semanticKey = notif.eventType === 'CHAT_NEEDS_ADMIN'
      ? `ev:CHAT:${notif.conversationId || 0}:${String(notif.time || '').slice(0, 16)}`
      : `ev:${String(notif.code || '').toUpperCase()}:${String(notif.eventType || '').toUpperCase()}:${Math.round(Number(notif.total || 0))}`;
    if ((idKey && shownOrderAlertKeys.has(idKey)) || shownOrderAlertKeys.has(semanticKey)) return;
    if (idKey) shownOrderAlertKeys.add(idKey);
    shownOrderAlertKeys.add(semanticKey);
    persistAdminNotifSessionCache();

    // Browser Desktop Notification khi tab Admin đang chạy nền / thu nhỏ
    if (typeof Notification !== 'undefined' && Notification.permission === 'granted' && document.hidden) {
      try {
        const desktopNotif = new Notification(notif.title || 'MINI GT Admin', {
          body: notif.message || `${notif.customerName}`,
          tag: semanticKey
        });
        desktopNotif.onclick = () => {
          window.focus();
          handleNotifItemClick(notif.code || '', notif.orderId || null, notif.id || '');
          desktopNotif.close();
        };
      } catch (_) {}
    }

    let container = document.getElementById('adminOrderAlertContainer');
    if (!container) {
      container = document.createElement('div');
      container.id = 'adminOrderAlertContainer';
      container.className = 'admin-order-alert-container';
      document.body.appendChild(container);
    }

    while (container.children.length >= 3) {
      container.firstElementChild?.remove();
    }

    const isEn = (localStorage.getItem('minigt_lang') || 'vi') === 'en';
    const ev = String(notif.eventType || 'ORDER_CREATED').toUpperCase();
    const isChat = ev === 'CHAT_NEEDS_ADMIN';
    const isTransfer = ev === 'CUSTOMER_TRANSFER_REPORTED' || ev === 'CUSTOMER_REPORTED_TRANSFER' || ev === 'PAYMENT_UPDATED';
    const badgeTitle = isChat
      ? (isEn ? 'CUSTOMER NEEDS ADMIN!' : 'TIN NHẮN KHÁCH CẦN ADMIN!')
      : (ev === 'CUSTOMER_TRANSFER_REPORTED' || ev === 'CUSTOMER_REPORTED_TRANSFER'
        ? t('order_alert_transfer_title', 'KHÁCH BÁO ĐÃ CHUYỂN KHOẢN!')
        : (ev === 'PAYMENT_UPDATED' || ev === 'PAYOS_PAID'
            ? t('order_alert_payment_title', 'CẬP NHẬT THANH TOÁN!')
            : t('order_alert_new_title', 'ĐƠN HÀNG MỚI!')));

    const popup = document.createElement('div');
    popup.className = `admin-order-alert-popup ${isChat ? 'is-chat' : (isTransfer ? 'is-transfer' : '')}`;
    const orderCode = escapeHtml(notif.code || '');
    const custName = escapeHtml(notif.customerName || t('cust_fallback_name', 'Khách hàng'));
    const totalStr = formatVND(notif.total || 0);
    const methodStr = escapeHtml(notif.paymentMethod || 'COD');
    const titleLine = isEn ? (notif.titleEn || notif.title) : (notif.title || notif.titleEn);
    const msgLine = isEn ? (notif.messageEn || notif.message) : (notif.message || notif.messageEn);

    popup.innerHTML = `
      <div class="order-alert-top">
        <span class="order-alert-badge">
          <span class="order-alert-pulse-dot"></span>
          <span>${escapeHtml(badgeTitle)}</span>
        </span>
        <button type="button" class="order-alert-close" aria-label="Close">✕</button>
      </div>
      <div class="order-alert-body">
        ${isChat
          ? `<div><strong>${custName}</strong>${notif.phone ? ` <span style="color:var(--admin-text-muted);font-size:11.5px;">• ${escapeHtml(notif.phone)}</span>` : ''}</div>
             <div style="font-size:12.5px; color:var(--admin-text); margin-top:4px; line-height:1.45;">${escapeHtml(notif.preview || msgLine)}</div>`
          : `${orderCode ? `<div><span class="order-alert-code">#${orderCode}</span> • <strong>${custName}</strong></div>` : `<div><strong>${escapeHtml(titleLine)}</strong></div>`}
             <div class="order-alert-meta">
               <span><strong style="color:#e10600;">${totalStr}</strong></span>
               <span>${methodStr}</span>
             </div>
             ${msgLine ? `<div style="font-size:11.5px; color:var(--admin-text-muted); margin-top:4px;">${escapeHtml(msgLine)}</div>` : ''}`}
      </div>
      <div class="order-alert-actions">
        <button type="button" class="btn-alert-view">
          <i class="fa-solid ${isChat ? 'fa-comments' : 'fa-eye'}"></i> ${isChat ? (isEn ? 'Open chat' : 'Mở hội thoại ngay') : t('order_alert_btn_view', 'Xem đơn ngay')}
        </button>
        <button type="button" class="btn-alert-dismiss">
          ${t('order_alert_btn_dismiss', 'Đã hiểu')}
        </button>
      </div>
    `;

    let autoHideTimer = null;
    const removePopup = () => {
      if (autoHideTimer) clearTimeout(autoHideTimer);
      popup.remove();
    };

    popup.querySelector('.order-alert-close')?.addEventListener('click', removePopup);
    popup.querySelector('.btn-alert-dismiss')?.addEventListener('click', async () => {
      removePopup();
      if (notif.id && Number.isInteger(Number(notif.id))) {
        try {
          await api.post('/api/admin/notifications/read', { notificationIds: [Number(notif.id)] });
          loadAdminNotificationsFromDb({ showAlerts: false });
        } catch (_) {}
      }
    });
    popup.querySelector('.btn-alert-view')?.addEventListener('click', () => {
      removePopup();
      handleNotifItemClick(notif.code || '', notif.orderId || null, notif.id || '');
    });

    popup.addEventListener('mouseenter', () => {
      if (autoHideTimer) clearTimeout(autoHideTimer);
    });
    popup.addEventListener('mouseleave', () => {
      autoHideTimer = setTimeout(removePopup, 8000);
    });

    container.appendChild(popup);
    autoHideTimer = setTimeout(removePopup, 12000);
  }

  async function loadAdminNotificationsFromDb({ isInitial = false, showAlerts = true } = {}) {
    if (!currentAdminUser || !isAdminPinVerified(currentAdminUser) || !api.getToken('/api/admin/notifications')) {
      return;
    }
    if (isPollingAdminNotifs) {
      if (showAlerts) pendingAdminNotifResync = true;
      return;
    }
    isPollingAdminNotifs = true;
    try {
      const res = await api.get('/api/admin/notifications', { limit: 40 });
      if (!res || !res.success || !res.data) return;
      const payload = res.data;
      const list = Array.isArray(payload.notifications) ? payload.notifications.map(normalizeAdminDbNotif).filter(Boolean) : [];
      const dbUnreadCount = Number(payload.unreadCount ?? list.filter(n => !n.read).length);
      const dbLatestId = Number(payload.latestId ?? (list[0]?.id || 0));

      hydrateAdminNotifSessionCache();
      const prevLatestId = lastKnownAdminNotifId;
      adminNotifications = list;
      adminNotifUnreadCount = dbUnreadCount;

      if (!hasBootedAdminNotifs || isInitial) {
        lastKnownAdminNotifId = Math.max(prevLatestId, dbLatestId);
        hasBootedAdminNotifs = true;
        list.forEach(n => {
          if (n.code) adminKnownOrderCodes.add(n.code);
          if (n.id) shownOrderAlertKeys.add(`id:${n.id}`);
          shownOrderAlertKeys.add(`ev:${String(n.code || '').toUpperCase()}:${String(n.eventType || '').toUpperCase()}:${Math.round(Number(n.total || 0))}`);
        });
        persistAdminNotifSessionCache(lastKnownAdminNotifId);
      } else if (dbLatestId > prevLatestId) {
        lastKnownAdminNotifId = dbLatestId;
        persistAdminNotifSessionCache(dbLatestId);
        const freshItems = list.filter(n => Number(n.id) > prevLatestId && !n.read);
        if (freshItems.length > 0 && showAlerts) {
          freshItems.slice(0, 3).reverse().forEach(n => {
            showAdminOrderAlertPopup(n);
            if (n.code) adminKnownOrderCodes.add(n.code);
          });
          playOrderChimeSound();
          if (freshItems.some(n => n.eventType === 'CHAT_NEEDS_ADMIN')) {
            refreshAdminChatBadgeQuietly();
            if (activeTab === 'chat') loadAdminChats(false);
          }
          scheduleQuietAdminRefresh({ includeDashboard: true });
        }
      }

      renderAdminNotifications();
    } catch (_) {
      // Silent fail on transient network blip
    } finally {
      isPollingAdminNotifs = false;
      if (pendingAdminNotifResync) {
        pendingAdminNotifResync = false;
        loadAdminNotificationsFromDb({ isInitial: false, showAlerts: true });
      }
    }
  }

  function loadAdminNotifications() {
    if (currentAdminUser && isAdminPinVerified(currentAdminUser) && api.getToken('/api/admin/notifications')) {
      return loadAdminNotificationsFromDb({ isInitial: !hasBootedAdminNotifs, showAlerts: false });
    }
    renderAdminNotifications();
  }

  function startAdminNotificationPolling() {
    if (adminNotifPollTimer) {
      clearInterval(adminNotifPollTimer);
      adminNotifPollTimer = null;
    }
    if (!currentAdminUser || !isAdminPinVerified(currentAdminUser) || !api.getToken('/api/admin/notifications')) return;

    const intervalMs = (typeof document !== 'undefined' && document.hidden) ? 15000 : 5000;
    adminNotifPollTimer = setInterval(() => {
      if (!currentAdminUser || !isAdminPinVerified(currentAdminUser) || !api.getToken('/api/admin/notifications')) return;
      loadAdminNotificationsFromDb({ showAlerts: true });
    }, intervalMs);
  }

  async function clearAllAdminNotifs(event) {
    if (event) {
      event.preventDefault();
      event.stopPropagation();
    }
    try {
      if (currentAdminUser && api.getToken('/api/admin/notifications')) {
        await api.delete('/api/admin/notifications');
      }
      adminNotifications = [];
      adminNotifUnreadCount = 0;
      renderAdminNotifications();
      adminToast(t('notif_cleared_all', 'Đã xóa toàn bộ lịch sử thông báo đơn hàng'), 'info');
    } catch (err) {
      adminToast(err.message || 'Error clearing notifications', 'error');
    }
  }
  window.clearAllAdminNotifs = clearAllAdminNotifs;

  function addAdminNotification(ord, type = 'ORDER_CREATED') {
    if (!ord || !ord.code) return;
    const normalized = normalizeAdminDbNotif({
      id: ord.notifId || ('local_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6)),
      orderId: ord.id || ord.OrderId || ord.orderId || null,
      orderCode: ord.code,
      eventType: type,
      title: type === 'CUSTOMER_REPORTED_TRANSFER' || type === 'CUSTOMER_TRANSFER_REPORTED'
        ? `Khách báo đã CK đơn #${ord.code}`
        : `Đơn hàng mới #${ord.code}`,
      titleEn: type === 'CUSTOMER_REPORTED_TRANSFER' || type === 'CUSTOMER_TRANSFER_REPORTED'
        ? `Transfer reported #${ord.code}`
        : `New order #${ord.code}`,
      customerName: ord.fullName || (ord.customer && ord.customer.fullName) || 'Khách hàng',
      phone: ord.phone || (ord.customer && ord.customer.phone) || '',
      total: ord.totalAmount ?? ord.total ?? ord.Total ?? 0,
      paymentMethod: ord.paymentMethod || ord.PaymentMethod || 'COD',
      isRead: false,
      createdAt: ord.createdAt || ord.CreatedAt || ord.time || new Date().toISOString()
    });
    if (!normalized) return;
    if (!adminNotifications.some(n => n.code === normalized.code && n.eventType === normalized.eventType && !n.read)) {
      adminNotifications.unshift(normalized);
      adminNotifUnreadCount = adminNotifications.filter(n => !n.read).length;
      renderAdminNotifications();
    }
    showAdminOrderAlertPopup(normalized);
    playOrderChimeSound();
  }

  function buildSlaAlertItems(sla = cachedOrderSla) {
    if (!sla || typeof sla !== 'object') return [];
    const items = [];
    if (Number(sla.todayPending || 0) > 0) {
      items.push({
        key: 'today',
        tone: 'is-blue',
        icon: 'fa-solid fa-calendar-day',
        text: `Có ${sla.todayPending} đơn hôm nay chưa duyệt`,
        count: Number(sla.todayPending)
      });
    }
    if (Number(sla.pendingOver24h || 0) > 0) {
      const over48 = Number(sla.pendingOver48h || 0);
      items.push({
        key: 'pending_24h',
        tone: over48 > 0 ? 'is-red' : 'is-amber',
        icon: 'fa-solid fa-hourglass-end',
        text: `Có ${sla.pendingOver24h} đơn chờ duyệt quá 24h${over48 > 0 ? ` (${over48} đơn >48h)` : ''}`,
        count: Number(sla.pendingOver24h)
      });
    }
    if (Number(sla.spxOver48h || 0) > 0) {
      items.push({
        key: 'spx_48h',
        tone: 'is-orange',
        icon: 'fa-solid fa-truck-fast',
        text: `Có ${sla.spxOver48h} đơn đã duyệt quá 2 ngày chưa có mã vận đơn SPX`,
        count: Number(sla.spxOver48h)
      });
    }
    if (Number(sla.paymentReview || 0) > 0) {
      items.push({
        key: 'payment_review',
        tone: 'is-violet',
        icon: 'fa-solid fa-money-check-dollar',
        text: `Có ${sla.paymentReview} đơn cần đối soát thanh toán / hoàn tiền`,
        count: Number(sla.paymentReview)
      });
    }
    return items;
  }

  function renderAdminNotifications() {
    const badge = document.getElementById('adminNotifBadge');
    const list = document.getElementById('adminNotifList');
    if (!list) return;

    const slaItems = buildSlaAlertItems(cachedOrderSla);
    const unreadCount = Math.max(
      Number(adminNotifUnreadCount || 0),
      adminNotifications.filter(n => !n.read).length
    );
    const slaAttentionCount = Number(cachedOrderSla?.pendingOver24h || 0) + Number(cachedOrderSla?.spxOver48h || 0);
    const slaSig = `${Number(cachedOrderSla?.pendingOver24h || 0)}:${Number(cachedOrderSla?.spxOver48h || 0)}`;
    const ackSlaSig = (() => { try { return localStorage.getItem('minigt_admin_ack_sla_sig') || ''; } catch (_) { return ''; } })();
    const visibleSlaBadge = (slaAttentionCount > 0 && ackSlaSig !== slaSig) ? slaAttentionCount : 0;
    const badgeTotal = unreadCount > 0 ? unreadCount : visibleSlaBadge;

    if (badge) {
      if (badgeTotal > 0) {
        badge.textContent = badgeTotal > 99 ? '99+' : String(badgeTotal);
        badge.style.display = 'inline-flex';
      } else {
        badge.style.display = 'none';
      }
    }

    const slaHtml = slaItems.length ? `
      <div class="notif-sla-section">
        <div class="notif-sla-heading"><i class="fa-solid fa-triangle-exclamation" style="color:#d97706;"></i> Cảnh báo tồn đọng cần xử lý (SLA)</div>
        ${slaItems.map(item => `
          <button type="button" class="notif-sla-row ${item.tone === 'is-amber' ? 'is-orange' : item.tone}" onclick="jumpToOrdersWithSla('${item.key}')">
            <span><i class="${item.icon}" style="margin-right:6px;"></i>${escapeHtml(item.text)}</span>
            <i class="fa-solid fa-arrow-right" style="font-size:10px; opacity:0.8;"></i>
          </button>
        `).join('')}
      </div>
    ` : '';

    if (!adminNotifications.length) {
      list.innerHTML = slaHtml + `
        <div class="notif-empty-state">
          <i class="fa-regular fa-bell-slash"></i>
          <div>${escapeHtml(t('topbar_notif_empty', 'Chưa có thông báo đơn hàng mới'))}</div>
        </div>
      `;
      return;
    }

    const isEn = (localStorage.getItem('minigt_lang') || 'vi') === 'en';
    list.innerHTML = slaHtml + adminNotifications.map(n => {
      const isUnread = !n.read;
      const ev = String(n.eventType || '').toUpperCase();
      const isChat = ev === 'CHAT_NEEDS_ADMIN';
      const isTransfer = ev === 'CUSTOMER_TRANSFER_REPORTED' || ev === 'CUSTOMER_REPORTED_TRANSFER' || ev === 'PAYMENT_UPDATED';
      const isCancel = ev === 'CUSTOMER_CANCELLED';
      const icon = isChat ? 'fa-solid fa-comments' : (isCancel ? 'fa-solid fa-ban' : (isTransfer ? 'fa-solid fa-receipt' : 'fa-solid fa-bag-shopping'));
      const iconBg = isChat ? '#eef2ff' : (isCancel ? '#fef2f2' : (isTransfer ? '#ecfdf5' : '#eff6ff'));
      const iconColor = isChat ? '#4f46e5' : (isCancel ? '#dc2626' : (isTransfer ? '#059669' : '#2563eb'));
      const titleText = isEn ? (n.titleEn || n.title || (isChat ? 'Customer Chat' : 'Order Update')) : (n.title || n.titleEn || (isChat ? 'Tin nhắn hỗ trợ' : 'Cập nhật đơn hàng'));
      const descText = isEn ? (n.messageEn || n.message) : (n.message || n.messageEn);

      return `
        <div class="notif-item ${isUnread ? 'unread' : ''}" onclick="handleNotifItemClick('${escapeHtml(n.code || '')}', ${n.orderId ? Number(n.orderId) : 'null'}, '${escapeHtml(String(n.id))}')">
          <div class="notif-item-icon" style="background:${iconBg}; color:${iconColor};">
            <i class="${icon}"></i>
          </div>
          <div class="notif-item-content">
            <div class="notif-item-title">
              <span>${escapeHtml(titleText)} ${n.code ? `<strong style="color:#e10600; font-family:monospace;">#${escapeHtml(n.code)}</strong>` : ''}</span>
              ${isUnread ? '<span class="notif-unread-dot" title="Unread"></span>' : ''}
            </div>
            <div class="notif-item-desc">
              ${descText ? escapeHtml(descText) : `${escapeHtml(n.customerName)} • <strong>${formatVND(n.total)}</strong>`}
            </div>
            <div class="notif-item-time">
              <i class="fa-regular fa-clock"></i> ${formatOrderDateTime(n.time)}
            </div>
          </div>
        </div>
      `;
    }).join('');
  }

  function toggleAdminNotifDropdown(event) {
    if (event) {
      event.preventDefault();
      event.stopPropagation();
    }
    const dd = document.getElementById('adminNotifDropdown');
    if (!dd) return;
    const isShowing = dd.classList.contains('show');
    if (isShowing) {
      closeAdminNotifDropdown();
    } else {
      dd.classList.add('show');
      // Bấm mở chuông là xóa ngay số đỏ badge chưa đọc & ghi nhận đã xem SLA (không cần bấm nhiều bước)
      const hadUnread = adminNotifUnreadCount > 0 || adminNotifications.some(n => !n.read);
      const slaSig = `${Number(cachedOrderSla?.pendingOver24h || 0)}:${Number(cachedOrderSla?.spxOver48h || 0)}`;
      try { localStorage.setItem('minigt_admin_ack_sla_sig', slaSig); } catch (_) {}
      if (hadUnread) {
        adminNotifications.forEach(n => { n.read = true; });
        adminNotifUnreadCount = 0;
        if (currentAdminUser && api.getToken('/api/admin/notifications')) {
          api.post('/api/admin/notifications/read', { all: true }).catch(() => {});
        }
      }
      renderAdminNotifications();
      loadAdminNotificationsFromDb({ showAlerts: false });
    }
  }

  function closeAdminNotifDropdown() {
    const dd = document.getElementById('adminNotifDropdown');
    if (dd) dd.classList.remove('show');
  }

  async function markAllAdminNotifsRead(event) {
    if (event) {
      event.preventDefault();
      event.stopPropagation();
    }
    try {
      if (currentAdminUser && api.getToken('/api/admin/notifications')) {
        await api.post('/api/admin/notifications/read', { all: true });
      }
      adminNotifications.forEach(n => { n.read = true; });
      adminNotifUnreadCount = 0;
      renderAdminNotifications();
      adminToast(t('notif_marked_all_read', 'Đã đánh dấu đã xem tất cả thông báo đơn hàng'), 'info');
    } catch (err) {
      adminToast(err.message || 'Error updating notifications', 'error');
    }
  }

  async function handleNotifItemClick(orderCode, orderId, notifId) {
    const notif = adminNotifications.find(n => String(n.id) === String(notifId));
    if (notif && !notif.read) {
      notif.read = true;
      adminNotifUnreadCount = Math.max(0, adminNotifUnreadCount - 1);
      renderAdminNotifications();
      if (Number.isInteger(Number(notifId)) && Number(notifId) > 0 && currentAdminUser && api.getToken('/api/admin/notifications')) {
        api.post('/api/admin/notifications/read', { notificationIds: [Number(notifId)] }).catch(() => {});
      }
    }
    closeAdminNotifDropdown();

    if (notif && notif.eventType === 'CHAT_NEEDS_ADMIN') {
      if (activeTab !== 'chat') {
        switchTab('chat');
      }
      if (notif.conversationId) {
        setTimeout(() => {
          selectAdminConversation(notif.conversationId);
        }, 180);
      }
      return;
    }

    if (activeTab !== 'orders') {
      switchTab('orders');
    }
    if (orderCode) {
      const searchInput = document.getElementById('orderSearchInput');
      if (searchInput) {
        searchInput.value = orderCode;
        handleOrderSearchDebounced(orderCode);
      }
    }
    if (orderId) {
      setTimeout(() => {
        viewOrderDetail(orderId);
      }, 250);
    }
  }

  document.addEventListener('click', (e) => {
    const wrap = document.getElementById('adminNotifWrap');
    if (wrap && !wrap.contains(e.target)) {
      closeAdminNotifDropdown();
    }
  });

  function fallbackCopyText(text, successMsg) {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.style.position = 'fixed';
    ta.style.left = '-9999px';
    document.body.appendChild(ta);
    ta.focus();
    ta.select();
    try {
      document.execCommand('copy');
      adminToast(successMsg, 'success');
    } catch (e) {
      adminToast(t('copy_fail_manual', 'Không thể sao chép tự động, vui lòng copy thủ công'), 'info');
    }
    document.body.removeChild(ta);
  }

  function copyTextToClipboard(text, successMsg = t('copy_success_default', 'Đã sao chép vào bộ nhớ tạm!')) {
    if (!text) return;
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(() => {
        adminToast(successMsg, 'success');
      }).catch(() => {
        fallbackCopyText(text, successMsg);
      });
    } else {
      fallbackCopyText(text, successMsg);
    }
  }

  // =====================================================================
  // SLIM TOP PROGRESS BAR & SKELETON HELPERS
  // =====================================================================
  let adminProgressTimer = null;
  function startProgressBar() {
    const bar = document.getElementById('adminTopProgressBar');
    if (!bar) return;
    if (adminProgressTimer) clearTimeout(adminProgressTimer);
    bar.classList.remove('done');
    bar.classList.add('loading');
    bar.style.width = '30%';
    adminProgressTimer = setTimeout(() => {
      if (bar.classList.contains('loading')) {
        bar.style.width = '78%';
      }
    }, 180);
  }

  function finishProgressBar() {
    const bar = document.getElementById('adminTopProgressBar');
    if (!bar) return;
    if (adminProgressTimer) clearTimeout(adminProgressTimer);
    bar.style.width = '100%';
    setTimeout(() => {
      bar.classList.remove('loading');
      bar.classList.add('done');
      setTimeout(() => {
        bar.classList.remove('done');
        bar.style.width = '0%';
      }, 350);
    }, 140);
  }

  function renderTableSkeletons(tbodyId, columns = 8, rows = 6) {
    const tbody = document.getElementById(tbodyId);
    if (!tbody) return;
    tbody.innerHTML = Array(rows).fill(0).map(() => `
      <tr class="skeleton-row">
        ${Array(columns).fill(0).map((_, i) => `
          <td style="padding: 12px 14px;">
            <div class="admin-skeleton-line" style="width: ${i === 0 ? '48px; height: 48px; border-radius: 8px;' : (i === 1 ? '70px; height: 16px;' : (i === 2 ? '85%; height: 18px;' : '65%; height: 14px;'))}"></div>
          </td>
        `).join('')}
      </tr>
    `).join('');
  }

  // =====================================================================
  // UNIFIED ADMIN CONFIRMATION MODAL & OPTIMISTIC CACHE HELPERS
  // =====================================================================
  let _adminConfirmBusy = false;

  function getAdminAiMascotSvg(mood = 'warning') {
    const m = String(mood || 'warning').toLowerCase();
    const moodKey = (m === 'logout' || m === 'sad')
      ? 'sad'
      : (['danger', 'warning', 'success', 'primary'].includes(m) ? m : 'warning');

    const variants = {
      sad: {
        forehead: '#fee2e2',
        core: '#e10600',
        antenna: `
          <g transform="rotate(-10 36 14)">
            <line x1="36" y1="15" x2="36" y2="8" stroke="#e10600" stroke-width="2.6" stroke-linecap="round"/>
            <path d="M36 10.5C36 10.5 32 7.5 32 5.2C32 3.8 33.2 3 34.4 3C35.3 3 35.8 3.6 36 4.2C36.2 3.6 36.7 3 37.6 3C38.8 3 40 3.8 40 5.2C40 7.5 36 10.5 36 10.5Z" fill="#f43f5e"/>
          </g>`,
        arms: `
          <path d="M11 45C7 42.5 5.5 38 8 35.5" stroke="#e10600" stroke-width="3" stroke-linecap="round"/>
          <path d="M61 44C64 46.5 66 49 63 51" stroke="#cbd5e1" stroke-width="2.8" stroke-linecap="round"/>`,
        face: `
          <path d="M22.5 28.5L30.5 26.5" stroke="#94a3b8" stroke-width="2" stroke-linecap="round"/>
          <path d="M49.5 28.5L41.5 26.5" stroke="#94a3b8" stroke-width="2" stroke-linecap="round"/>
          <ellipse cx="27" cy="33.5" rx="4.6" ry="5.2" fill="#38bdf8"/>
          <circle cx="28.6" cy="31.8" r="1.8" fill="#ffffff"/>
          <ellipse cx="45" cy="33.5" rx="4.6" ry="5.2" fill="#38bdf8"/>
          <circle cx="46.6" cy="31.8" r="1.8" fill="#ffffff"/>
          <path d="M49.5 36.5C50.7 38.4 51.2 39.8 49.5 41.2C47.8 41.2 47.4 39.5 49.5 36.5Z" fill="#7dd3fc"/>
          <ellipse cx="20.5" cy="39" rx="3.2" ry="1.8" fill="#fb7185" opacity="0.72"/>
          <ellipse cx="51.5" cy="39" rx="3.2" ry="1.8" fill="#fb7185" opacity="0.72"/>
          <path d="M32.2 40.4C34 38 38 38 39.8 40.4" stroke="#38bdf8" stroke-width="2.2" stroke-linecap="round"/>`
      },
      danger: {
        forehead: '#fee2e2',
        core: '#dc2626',
        antenna: `
          <line x1="36" y1="15" x2="36" y2="9" stroke="#dc2626" stroke-width="2.6" stroke-linecap="round"/>
          <circle cx="36" cy="6.2" r="3.2" fill="#ef4444"/>
          <circle cx="35" cy="5.2" r="1" fill="#ffffff"/>
          <line x1="27.5" y1="7.8" x2="25" y2="5.8" stroke="#fca5a5" stroke-width="1.8" stroke-linecap="round"/>
          <line x1="44.5" y1="7.8" x2="47" y2="5.8" stroke="#fca5a5" stroke-width="1.8" stroke-linecap="round"/>`,
        arms: `
          <path d="M11 43C6.5 40 5.5 34.5 8.5 31.5" stroke="#dc2626" stroke-width="3" stroke-linecap="round"/>
          <path d="M61 43C65.5 40 66.5 34.5 63.5 31.5" stroke="#dc2626" stroke-width="3" stroke-linecap="round"/>`,
        face: `
          <path d="M22.5 26L30.5 28.2" stroke="#fca5a5" stroke-width="2.1" stroke-linecap="round"/>
          <path d="M49.5 26L41.5 28.2" stroke="#fca5a5" stroke-width="2.1" stroke-linecap="round"/>
          <ellipse cx="27" cy="33.8" rx="4.7" ry="5.3" fill="#fb7185"/>
          <circle cx="28.6" cy="32" r="1.8" fill="#ffffff"/>
          <ellipse cx="45" cy="33.8" rx="4.7" ry="5.3" fill="#fb7185"/>
          <circle cx="46.6" cy="32" r="1.8" fill="#ffffff"/>
          <path d="M50.6 27.6C51.8 29.4 52.1 30.8 50.6 32C49.1 32 48.8 30.4 50.6 27.6Z" fill="#7dd3fc"/>
          <ellipse cx="36" cy="40.6" rx="2.6" ry="2.1" stroke="#fb7185" stroke-width="2.1"/>`
      },
      warning: {
        forehead: '#fef3c7',
        core: '#d97706',
        antenna: `
          <line x1="36" y1="15" x2="36" y2="9" stroke="#d97706" stroke-width="2.6" stroke-linecap="round"/>
          <circle cx="36" cy="6.2" r="3.2" fill="#f59e0b"/>
          <circle cx="35" cy="5.2" r="1" fill="#fef3c7"/>`,
        arms: `
          <path d="M11 44C7.5 46 6.5 49 9 51" stroke="#cbd5e1" stroke-width="2.8" stroke-linecap="round"/>
          <path d="M61 45C65.5 43.5 65.5 39 62 37.5" stroke="#d97706" stroke-width="3" stroke-linecap="round"/>`,
        face: `
          <path d="M22.5 27.5L30 27.5" stroke="#fde68a" stroke-width="2" stroke-linecap="round"/>
          <path d="M42 26.2C44.5 24.8 47.5 25 49.5 26.8" stroke="#fde68a" stroke-width="2" stroke-linecap="round"/>
          <ellipse cx="27" cy="33.5" rx="4.5" ry="5" fill="#fbbf24"/>
          <circle cx="28.5" cy="31.8" r="1.7" fill="#ffffff"/>
          <ellipse cx="45" cy="33.5" rx="4.5" ry="5" fill="#fbbf24"/>
          <circle cx="46.5" cy="31.8" r="1.7" fill="#ffffff"/>
          <ellipse cx="20.5" cy="38.8" rx="3" ry="1.6" fill="#fb7185" opacity="0.45"/>
          <ellipse cx="51.5" cy="38.8" rx="3" ry="1.6" fill="#fb7185" opacity="0.45"/>
          <path d="M32.5 40.2C34.2 39.2 37.8 39.2 39.5 40.2" stroke="#fbbf24" stroke-width="2.2" stroke-linecap="round"/>`
      },
      success: {
        forehead: '#d1fae5',
        core: '#059669',
        antenna: `
          <line x1="36" y1="15" x2="36" y2="9.5" stroke="#059669" stroke-width="2.6" stroke-linecap="round"/>
          <path d="M36 2.5L37.4 5.4L40.5 5.8L38.2 8L38.8 11L36 9.5L33.2 11L33.8 8L31.5 5.8L34.6 5.4Z" fill="#fbbf24"/>
          <circle cx="24" cy="7" r="1.5" fill="#34d399"/>
          <circle cx="48" cy="7" r="1.5" fill="#fbbf24"/>`,
        arms: `
          <path d="M11 43C6 39.5 5.5 34 8.5 31" stroke="#059669" stroke-width="3" stroke-linecap="round"/>
          <path d="M61 43C66 39.5 66.5 34 63.5 31" stroke="#059669" stroke-width="3" stroke-linecap="round"/>`,
        face: `
          <path d="M23 27.5C25.2 26 28.5 26 30.5 27.5" stroke="#a7f3d0" stroke-width="2" stroke-linecap="round"/>
          <path d="M41.5 27.5C43.5 26 46.8 26 49 27.5" stroke="#a7f3d0" stroke-width="2" stroke-linecap="round"/>
          <path d="M22.8 34.4C24.4 30.8 29.4 30.8 31 34.4" stroke="#34d399" stroke-width="2.8" stroke-linecap="round"/>
          <path d="M41 34.4C42.6 30.8 47.6 30.8 49.2 34.4" stroke="#34d399" stroke-width="2.8" stroke-linecap="round"/>
          <ellipse cx="20.5" cy="38.5" rx="3.3" ry="1.9" fill="#fb7185" opacity="0.82"/>
          <ellipse cx="51.5" cy="38.5" rx="3.3" ry="1.9" fill="#fb7185" opacity="0.82"/>
          <path d="M31.5 38.4C33.5 42.2 38.5 42.2 40.5 38.4" stroke="#34d399" stroke-width="2.4" stroke-linecap="round"/>`
      },
      primary: {
        forehead: '#dbeafe',
        core: '#e10600',
        antenna: `
          <line x1="36" y1="15" x2="36" y2="9" stroke="#2563eb" stroke-width="2.6" stroke-linecap="round"/>
          <circle cx="36" cy="6.5" r="3" fill="#38bdf8"/>
          <circle cx="36" cy="6.5" r="1.1" fill="#ffffff"/>
          <path d="M31.5 4.2C34 2.3 38 2.3 40.5 4.2" stroke="#93c5fd" stroke-width="1.6" stroke-linecap="round"/>`,
        arms: `
          <path d="M11 45C7.5 46.5 6.5 49 9 51" stroke="#cbd5e1" stroke-width="2.8" stroke-linecap="round"/>
          <path d="M61 45C65 42.5 66.5 38 64 35.5" stroke="#2563eb" stroke-width="3" stroke-linecap="round"/>`,
        face: `
          <path d="M22.5 27.2C25 25.8 28 25.8 30 27.2" stroke="#93c5fd" stroke-width="2" stroke-linecap="round"/>
          <path d="M42 27.2C44 25.8 47 25.8 49.5 27.2" stroke="#93c5fd" stroke-width="2" stroke-linecap="round"/>
          <ellipse cx="27" cy="33.5" rx="4.6" ry="5.1" fill="#38bdf8"/>
          <circle cx="28.6" cy="31.8" r="1.8" fill="#ffffff"/>
          <ellipse cx="45" cy="33.5" rx="4.6" ry="5.1" fill="#38bdf8"/>
          <circle cx="46.6" cy="31.8" r="1.8" fill="#ffffff"/>
          <ellipse cx="20.5" cy="38.8" rx="3.1" ry="1.7" fill="#fb7185" opacity="0.72"/>
          <ellipse cx="51.5" cy="38.8" rx="3.1" ry="1.7" fill="#fb7185" opacity="0.72"/>
          <path d="M32 39C34 41.6 38 41.6 40 39" stroke="#38bdf8" stroke-width="2.3" stroke-linecap="round"/>`
      }
    };

    const v = variants[moodKey];
    return `
      <svg class="ai-mascot-svg ${moodKey}-mascot-svg" viewBox="0 0 72 72" width="60" height="60" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
        ${v.antenna}
        <rect x="6" y="25" width="7" height="16" rx="3.5" fill="#e10600"/>
        <rect x="59" y="25" width="7" height="16" rx="3.5" fill="#e10600"/>
        ${v.arms}
        <rect x="11" y="14" width="50" height="38" rx="18" fill="#ffffff" stroke="#e2e8f0" stroke-width="2.2"/>
        <rect x="29" y="17" width="14" height="3.2" rx="1.6" fill="${v.forehead}"/>
        <rect x="16" y="22" width="40" height="25" rx="12" fill="#0f172a"/>
        ${v.face}
        <path d="M24 53C24 50.5 29 49 36 49C43 49 48 50.5 48 53V58C48 60 46 61 43 61H29C26 61 24 60 24 58V53Z" fill="#ffffff" stroke="#e2e8f0" stroke-width="2"/>
        <circle cx="36" cy="55" r="2.8" fill="${v.core}"/>
      </svg>
    `;
  }

  function adminConfirm({
    title = t('confirm_default_title', 'Xác nhận thao tác'),
    message = t('confirm_default_msg', 'Bạn có chắc chắn muốn thực hiện thao tác này?'),
    type = 'warning', // 'danger' | 'warning' | 'primary' | 'success' | 'logout'
    mood = null,
    focusCancel = null,
    confirmText = t('confirm_btn_ok', 'Xác nhận'),
    cancelText = t('confirm_btn_cancel', 'Hủy bỏ'),
    showInput = false,
    inputLabel = t('confirm_input_default_lbl', 'Ghi chú'),
    inputPlaceholder = t('confirm_input_default_ph', 'Nhập thông tin...'),
    inputDefaultValue = '',
    inputRequired = false,
    onConfirm = null
  } = {}) {
    const modal = document.getElementById('adminConfirmModal');
    if (!modal) {
      if (showInput) {
        const val = window.prompt(`${title}\n${message}`, inputDefaultValue);
        if (val === null) return Promise.resolve({ confirmed: false, value: null });
        if (onConfirm) return Promise.resolve(onConfirm(val)).then(() => ({ confirmed: true, value: val }));
        return Promise.resolve({ confirmed: true, value: val });
      }
      const ok = window.confirm(`${title}\n\n${String(message).replace(/<[^>]+>/g, '')}`);
      if (!ok) return Promise.resolve({ confirmed: false, value: null });
      if (onConfirm) return Promise.resolve(onConfirm(null)).then(() => ({ confirmed: true, value: null }));
      return Promise.resolve({ confirmed: true, value: null });
    }

    return new Promise((resolve) => {
      const iconWrap = document.getElementById('adminConfirmIconWrap');
      const titleEl = document.getElementById('adminConfirmTitle');
      const msgEl = document.getElementById('adminConfirmMessage');
      const inputWrap = document.getElementById('adminConfirmInputWrap');
      const inputLbl = document.getElementById('adminConfirmInputLabel');
      const inputField = document.getElementById('adminConfirmInputField');
      const okBtn = document.getElementById('adminConfirmOkBtn');
      const cancelBtn = document.getElementById('adminConfirmCancelBtn');
      const closeBtn = document.getElementById('adminConfirmCloseBtn');

      const btnStyleMap = {
        danger: 'background:#dc2626; border-color:#dc2626; color:#fff;',
        warning: 'background:#d97706; border-color:#d97706; color:#fff;',
        primary: 'background:#2563eb; border-color:#2563eb; color:#fff;',
        success: 'background:#059669; border-color:#059669; color:#fff;',
        logout: 'background:#dc2626; border-color:#dc2626; color:#fff;'
      };

      if (iconWrap) {
        iconWrap.className = `confirm-icon-wrap is-${type || 'warning'}`;
        if (type === 'logout' || mood === 'logout') {
          iconWrap.innerHTML = '<i class="fa-solid fa-right-from-bracket" style="font-size:20px;" aria-hidden="true"></i>';
        } else {
          iconWrap.innerHTML = getAdminAiMascotSvg(mood || type || 'warning');
        }
      }
      if (titleEl) titleEl.textContent = title;
      if (msgEl) msgEl.innerHTML = message;

      if (inputWrap && inputField) {
        if (showInput) {
          inputWrap.style.display = 'block';
          if (inputLbl) inputLbl.textContent = inputLabel || t('confirm_input_default_lbl', 'Ghi chú');
          inputField.placeholder = inputPlaceholder || '';
          inputField.value = inputDefaultValue || '';
          setTimeout(() => inputField.focus(), 60);
        } else {
          inputWrap.style.display = 'none';
          inputField.value = '';
        }
      }

      if (cancelBtn) {
        cancelBtn.textContent = cancelText;
        cancelBtn.disabled = false;
      }
      if (okBtn) {
        okBtn.textContent = confirmText;
        okBtn.setAttribute('style', `padding:0.55rem 1.2rem; font-size:13px; ${btnStyleMap[type] || btnStyleMap.primary}`);
        okBtn.disabled = false;
      }

      _adminConfirmBusy = false;

      const cleanup = () => {
        if (okBtn) okBtn.onclick = null;
        if (cancelBtn) cancelBtn.onclick = null;
        if (closeBtn) closeBtn.onclick = null;
        modal.onclick = null;
        document.removeEventListener('keydown', keyHandler);
      };

      const finish = (confirmed, value = null) => {
        if (_adminConfirmBusy) return;
        cleanup();
        modal.classList.remove('active');
        resolve({ confirmed, value });
      };

      const keyHandler = (e) => {
        if (e.key === 'Escape' && !_adminConfirmBusy) {
          finish(false, null);
        } else if (e.key === 'Enter' && showInput && document.activeElement === inputField && !_adminConfirmBusy) {
          e.preventDefault();
          okBtn?.click();
        }
      };
      document.addEventListener('keydown', keyHandler);

      if (cancelBtn) cancelBtn.onclick = () => finish(false, null);
      if (closeBtn) closeBtn.onclick = () => finish(false, null);
      modal.onclick = (e) => {
        if (e.target === modal && !_adminConfirmBusy) finish(false, null);
      };

      if (okBtn) {
        okBtn.onclick = async () => {
          if (_adminConfirmBusy) return;
          const val = showInput && inputField ? inputField.value.trim() : null;
          if (showInput && inputRequired && !val) {
            adminToast(t('confirm_input_required', 'Vui lòng nhập đầy đủ thông tin yêu cầu!'), 'error');
            inputField?.focus();
            return;
          }

          if (typeof onConfirm === 'function') {
            _adminConfirmBusy = true;
            const prevHtml = okBtn.innerHTML;
            okBtn.disabled = true;
            if (cancelBtn) cancelBtn.disabled = true;
            okBtn.innerHTML = `<i class="fa-solid fa-spinner fa-spin"></i> ${escapeHtml(t('confirm_processing', 'Đang xử lý...'))}`;
            try {
              await onConfirm(val);
              _adminConfirmBusy = false;
              cleanup();
              modal.classList.remove('active');
              resolve({ confirmed: true, value: val });
            } catch (err) {
              _adminConfirmBusy = false;
              okBtn.disabled = false;
              if (cancelBtn) cancelBtn.disabled = false;
              okBtn.innerHTML = prevHtml;
            }
          } else {
            finish(true, val);
          }
        };
      }

      modal.classList.add('active');
      if (!showInput) {
        const shouldFocusCancel = focusCancel === true || (focusCancel === null && (type === 'danger' || type === 'logout'));
        const targetFocus = shouldFocusCancel ? cancelBtn : okBtn;
        if (targetFocus) setTimeout(() => targetFocus.focus(), 60);
      }
    });
  }

  function findCachedOrderById(orderId) {
    const oid = Number(orderId);
    if (!oid) return null;
    return (cachedOrders || []).find(o => Number(o.id || o.OrderId) === oid)
      || (cachedRecentOrders || []).find(o => Number(o.id || o.OrderId) === oid)
      || (currentActionOrderData && Number(currentActionOrderData.id || currentActionOrderData.OrderId) === oid ? currentActionOrderData : null);
  }

  async function getOrderFromCacheOrApi(orderId) {
    const cached = findCachedOrderById(orderId);
    if (cached && cached.customer) return cached;
    const res = await api.get(`/api/admin/orders/${orderId}`);
    return (res && res.success && res.data) ? res.data : null;
  }

  let _quietSyncTimer = null;
  function scheduleQuietAdminRefresh({ includeDashboard = false } = {}) {
    if (_quietSyncTimer) clearTimeout(_quietSyncTimer);
    _quietSyncTimer = setTimeout(() => {
      if (activeTab === 'orders') loadOrders(true);
      if (includeDashboard || activeTab === 'dashboard') loadDashboard();
    }, 450);
  }

  function getOrderCancelReason(o) {
    if (!o) return '';
    return String(o.cancelReason || o.CancelReason || o.cancelreason || '').trim();
  }

  function parseAdminCancelMeta(order) {
    const cancelHist = (order?.history || []).find(h =>
      String(h.to || h.newStatus || h.status || '').toUpperCase() === 'CANCELLED'
    );
    const rawReason = getOrderCancelReason(order) || String(cancelHist?.note || '').trim();
    const low = rawReason.toLowerCase();
    const histActor = String(cancelHist?.by || cancelHist?.changedByName || '').trim();

    const isAutoTimeout = low.includes('5 phút') || low.includes('tự động') || low.includes('quá hạn');
    const isCustCancel = !isAutoTimeout && (
      low.includes('khách') ||
      low.includes('chủ động') ||
      low.includes('yêu cầu hủy') ||
      histActor.toLowerCase().includes('khách')
    );

    const actorClass = isAutoTimeout ? 'is-system' : (isCustCancel ? 'is-customer' : 'is-admin');
    const actorTag = isAutoTimeout
      ? t('cancel_tag_timeout', 'Quá hạn 5p')
      : (isCustCancel ? t('cancel_tag_customer', 'Khách hủy') : t('cancel_tag_admin', 'Shop hủy'));
    const actorIcon = isAutoTimeout ? 'fa-clock-rotate-left' : (isCustCancel ? 'fa-user-xmark' : 'fa-ban');
    const actorTitle = isAutoTimeout
      ? t('cancel_title_timeout', 'Hệ thống tự động hủy (quá hạn 5 phút chưa thanh toán)')
      : (isCustCancel
          ? `${t('cancel_title_customer', 'Khách hàng chủ động hủy đơn')}${histActor && !histActor.toLowerCase().includes('khách') ? ` (${histActor})` : ''}`
          : `${t('cancel_title_admin', 'Quản trị viên đã hủy đơn')}${histActor ? ` (${histActor})` : ''}`);

    const cleanReason = rawReason
      .replace(/^khách(\s+hàng)?(\s+hủy|\s+yêu\s+cầu)?\s*[:\-–]\s*/i, '')
      .trim() || rawReason || t('cancel_no_reason', 'Không ghi rõ lý do');

    const cancelAtRaw = cancelHist?.createdAt || cancelHist?.at || order?.updatedAt || order?.UpdatedAt || null;
    const cancelTimeStr = cancelAtRaw ? new Date(cancelAtRaw).toLocaleString(getAdminLang() === 'en' ? 'en-US' : 'vi-VN') : '';

    return { rawReason, cleanReason, actorClass, actorTag, actorIcon, actorTitle, cancelTimeStr, isCustCancel, isAutoTimeout };
  }

  function buildAdminOrderSnapshot(orders) {
    return (orders || []).map(o => `${o.id || o.OrderId}_${o.status || o.Status}_${o.paymentStatus || o.PaymentStatus}_${o.trackingCode || ''}_${getOrderCancelReason(o)}`).join('|');
  }

  function applyLocalOrderUpdate(updatedOrder) {
    if (!updatedOrder || typeof updatedOrder !== 'object') return;
    const targetId = Number(updatedOrder.id || updatedOrder.OrderId || 0);
    const targetCode = String(updatedOrder.code || updatedOrder.OrderCode || '');
    const matchOrder = (o) => (targetId && Number(o.id || o.OrderId) === targetId) || (targetCode && String(o.code || o.OrderCode) === targetCode);

    let touchedOrders = false;
    if (Array.isArray(cachedOrders)) {
      cachedOrders = cachedOrders.map(o => {
        if (!matchOrder(o)) return o;
        touchedOrders = true;
        return Object.assign({}, o, updatedOrder);
      });
    }
    if (Array.isArray(cachedRecentOrders)) {
      cachedRecentOrders = cachedRecentOrders.map(o => matchOrder(o) ? Object.assign({}, o, updatedOrder) : o);
    }
    if (currentActionOrderData && matchOrder(currentActionOrderData)) {
      currentActionOrderData = Object.assign({}, currentActionOrderData, updatedOrder);
    }

    if (touchedOrders) {
      window._lastAdminOrderSnapshot = buildAdminOrderSnapshot(cachedOrders);
    }

    if (activeTab === 'orders') {
      renderOrdersTable(cachedOrders);
    } else if (activeTab === 'dashboard') {
      renderRecentOrdersTable(cachedRecentOrders);
    }

    if (document.getElementById('orderDetailModal')?.classList.contains('active') && Number(currentDetailOrderId) === targetId) {
      viewOrderDetail(targetId);
    }

    scheduleQuietAdminRefresh({ includeDashboard: activeTab === 'dashboard' });
  }

  async function openCustomEditionNotePrompt() {
    const prodEdition = document.getElementById('prodEdition');
    const res = await adminConfirm({
      title: 'Thêm nhãn phiên bản mới',
      message: 'Nhập tên nhãn hoặc ghi chú phiên bản hiển thị nổi bật trên thẻ mô hình xe.',
      type: 'primary',
      confirmText: 'Áp dụng nhãn',
      showInput: true,
      inputLabel: 'Nhãn phiên bản',
      inputPlaceholder: 'VD: Chase Limited, Resin Edition...',
      inputDefaultValue: prodEdition ? prodEdition.value : '',
      inputRequired: true
    });
    if (res.confirmed && res.value && prodEdition) {
      prodEdition.value = res.value;
    }
  }
  window.openCustomEditionNotePrompt = openCustomEditionNotePrompt;
  window.adminConfirm = adminConfirm;

  // =====================================================================
  // 2. AUTHENTICATION, 6-DIGIT PIN GATE & 2-TIER ROLE PERMISSIONS
  // =====================================================================
  const SUPER_ADMIN_EMAILS = ['quocthinh.admin@minigt.vn', 'dinhnam.admin@minigt.vn'];
  let pinLockCountdownTimer = null;
  let adminDashboardRealtimeBound = false;

  function isFixedSuperAdminEmail(email) {
    return SUPER_ADMIN_EMAILS.includes(String(email || '').trim().toLowerCase());
  }

  function isCurrentSuperAdmin() {
    if (!currentAdminUser) return false;
    const role = String(currentAdminUser.role || currentAdminUser.Role || '').toLowerCase();
    if (role !== 'admin') return false;
    const email = String(currentAdminUser.email || currentAdminUser.Email || '').trim().toLowerCase();
    if (!isFixedSuperAdminEmail(email)) return false;
    const flag = currentAdminUser.is_super_admin !== undefined
      ? currentAdminUser.is_super_admin
      : currentAdminUser.isSuperAdmin;
    return flag === undefined ? true : Boolean(flag);
  }

  function isAdminPinVerified(user = currentAdminUser) {
    if (!user) return false;
    const flag = user.pin_verified !== undefined ? user.pin_verified : user.pinVerified;
    return flag === true;
  }

  function applyAdminTierPermissions() {
    const isSuper = isCurrentSuperAdmin();
    const superShow = (el, visible = true) => {
      if (!el) return;
      el.style.display = visible ? '' : 'none';
    };

    superShow(document.getElementById('nav-users'), isSuper);
    superShow(document.getElementById('nav-audit-logs'), isSuper);
    superShow(document.getElementById('nav-user-insights'), isSuper);
    superShow(document.getElementById('nav-settings'), isSuper);

    if (!isSuper) {
      const paneUsers = document.getElementById('pane-users');
      const paneAudit = document.getElementById('pane-audit-logs');
      const paneInsights = document.getElementById('pane-user-insights');
      const paneSettings = document.getElementById('pane-settings');
      if (paneUsers) paneUsers.style.display = 'none';
      if (paneAudit) paneAudit.style.display = 'none';
      if (paneInsights) paneInsights.style.display = 'none';
      if (paneSettings) paneSettings.style.display = 'none';
    }

    superShow(document.getElementById('kpiCardRevenue'), isSuper);
    superShow(document.getElementById('kpiMiniDeposit'), isSuper);
    superShow(document.getElementById('dashboardRevenueChartCard'), isSuper);
    superShow(document.getElementById('btnDashExportAnalyticsCsv'), isSuper);
    superShow(document.getElementById('btnDashOpenSwagger'), isSuper);
    superShow(document.getElementById('btnExportOrdersCsv'), isSuper);
    superShow(document.getElementById('recentOrdersTotalCol'), isSuper);
    superShow(document.getElementById('ordersColFinance'), isSuper);
    superShow(document.getElementById('btnToggleAiQuotaConfig'), isSuper);

    const ordersTable = document.getElementById('adminOrdersTable');
    if (ordersTable) ordersTable.classList.toggle('is-subordinate-table', !isSuper);

    // Ẩn nhãn nhóm sidebar nếu toàn bộ item trong nhóm đều bị ẩn theo phân quyền
    document.querySelectorAll('.sidebar-nav-group').forEach(group => {
      const items = Array.from(group.querySelectorAll('.nav-item'));
      const hasVisible = items.some(el => el.style.display !== 'none');
      group.style.display = hasVisible ? '' : 'none';
    });

    const kpiGrid = document.getElementById('dashboardKpiGrid');
    if (kpiGrid) kpiGrid.classList.toggle('is-subordinate-grid', !isSuper);

    const secStrip = document.getElementById('dashboardSecondaryStrip');
    if (secStrip) secStrip.classList.toggle('is-subordinate-strip', !isSuper);

    const custCard = document.getElementById('kpiCardCustomers');
    if (custCard) {
      custCard.classList.toggle('kpi-clickable', isSuper);
      custCard.style.cursor = isSuper ? 'pointer' : 'default';
      if (!isSuper) {
        custCard.removeAttribute('title');
      } else {
        custCard.setAttribute('title', t('dash_kpi_customers_tip', 'Nhấn để mở Quản lý Tài khoản'));
      }
    }

    if (!isSuper && ['users', 'audit-logs', 'user-insights', 'settings'].includes(activeTab)) {
      switchTab('dashboard');
    }
  }

  function handleCustomerKpiClick() {
    if (!isCurrentSuperAdmin()) return;
    const roleFilter = document.getElementById('userRoleFilter');
    if (roleFilter) roleFilter.value = 'customer';
    switchTab('users');
  }

  function stopPinLockCountdown() {
    if (pinLockCountdownTimer) {
      clearInterval(pinLockCountdownTimer);
      pinLockCountdownTimer = null;
    }
  }

  function setPinGateNotice(message, type = 'error') {
    const notice = document.getElementById('pinGateNotice');
    if (!notice) return;
    if (!message) {
      notice.style.display = 'none';
      notice.textContent = '';
      notice.className = 'pin-gate-notice';
      return;
    }
    notice.style.display = 'block';
    notice.className = `pin-gate-notice is-${type}`;
    notice.innerHTML = message;
  }

  function startPinLockCountdown(lockedUntilInput, initialRemainingSeconds = null) {
    stopPinLockCountdown();
    const submitBtn = document.getElementById('btnAdminPinSubmit');
    const pinInput = document.getElementById('adminPinInput');

    let targetMs = lockedUntilInput ? new Date(lockedUntilInput).getTime() : 0;
    if ((!targetMs || isNaN(targetMs)) && initialRemainingSeconds != null) {
      targetMs = Date.now() + Math.max(1, Number(initialRemainingSeconds)) * 1000;
    }
    if (!targetMs || isNaN(targetMs) || targetMs <= Date.now()) {
      if (submitBtn) submitBtn.disabled = false;
      if (pinInput) pinInput.disabled = false;
      return;
    }

    const renderTick = () => {
      const remSec = Math.max(0, Math.ceil((targetMs - Date.now()) / 1000));
      if (remSec <= 0) {
        stopPinLockCountdown();
        if (submitBtn) submitBtn.disabled = false;
        if (pinInput) {
          pinInput.disabled = false;
          pinInput.focus();
        }
        setPinGateNotice(
          escapeHtml(t('pin_gate_unlock_ready', 'Hết thời gian tạm khóa. Vui lòng nhập lại mã PIN 6 số.')),
          'warning'
        );
        return;
      }
      if (submitBtn) submitBtn.disabled = true;
      if (pinInput) pinInput.disabled = true;
      const mins = Math.floor(remSec / 60);
      const secs = String(remSec % 60).padStart(2, '0');
      setPinGateNotice(
        `<i class="fa-solid fa-hourglass-half"></i> ${escapeHtml(t('pin_gate_locked_msg', 'Tài khoản tạm khóa xác thực PIN do nhập sai nhiều lần. Vui lòng thử lại sau'))} <strong>${mins}:${secs}</strong>.`,
        'error'
      );
    };

    renderTick();
    pinLockCountdownTimer = setInterval(renderTick, 1000);
  }

  function openPinGateModal(user = currentAdminUser, customNotice = '') {
    const modal = document.getElementById('adminPinGateModal');
    if (!modal) return;
    stopPinLockCountdown();

    const u = user || currentAdminUser || {};
    const nameEl = document.getElementById('pinGateName');
    const emailEl = document.getElementById('pinGateEmail');
    const avatarEl = document.getElementById('pinGateAvatar');
    const roleBadgeEl = document.getElementById('pinGateRoleBadge');
    const pinInput = document.getElementById('adminPinInput');
    const toggleBtn = document.getElementById('btnTogglePinGateVisibility');
    const submitBtn = document.getElementById('btnAdminPinSubmit');

    const fullName = u.fullName || u.FullName || 'Admin';
    const email = u.email || u.Email || '';
    const isSuper = isFixedSuperAdminEmail(email) && (u.is_super_admin !== false && u.isSuperAdmin !== false);

    if (nameEl) nameEl.textContent = fullName;
    if (emailEl) emailEl.textContent = email;
    if (avatarEl) {
      const av = u.avatarUrl || u.AvatarUrl;
      avatarEl.src = av ? resolveAdminImageUrl(av) : '../image/DoQuocThinh_anhthe.jpg';
    }
    if (roleBadgeEl) {
      roleBadgeEl.textContent = isSuper
        ? t('badge_super_admin_fixed', 'Super Admin (Cố định)')
        : t('badge_subordinate_admin', 'Admin vận hành');
      roleBadgeEl.className = `pin-gate-role-badge ${isSuper ? 'is-super' : 'is-sub'}`;
    }

    if (pinInput) {
      pinInput.value = '';
      pinInput.type = 'password';
      pinInput.disabled = false;
    }
    if (toggleBtn) {
      toggleBtn.innerHTML = '<i class="fa-regular fa-eye"></i>';
    }
    if (submitBtn) submitBtn.disabled = false;

    const hasPin = !(u.hasPin === false || u.has_pin === false);
    if (!hasPin) {
      setPinGateNotice(
        `<i class="fa-solid fa-triangle-exclamation"></i> ${escapeHtml(t('pin_gate_not_set', 'Tài khoản chưa được thiết lập mã PIN 6 số. Vui lòng liên hệ Super Admin để được cấp mã PIN.'))}`,
        'warning'
      );
    } else if (u.pinLockedUntil && new Date(u.pinLockedUntil).getTime() > Date.now()) {
      startPinLockCountdown(u.pinLockedUntil);
    } else if (customNotice) {
      setPinGateNotice(escapeHtml(customNotice), 'warning');
    } else {
      setPinGateNotice('');
    }

    modal.classList.add('active');
    setTimeout(() => {
      if (pinInput && !pinInput.disabled) pinInput.focus();
    }, 80);
  }

  function hidePinGateModal() {
    stopPinLockCountdown();
    const modal = document.getElementById('adminPinGateModal');
    if (modal) modal.classList.remove('active');
    const pinInput = document.getElementById('adminPinInput');
    if (pinInput) {
      pinInput.value = '';
      pinInput.type = 'password';
      pinInput.disabled = false;
    }
    setPinGateNotice('');
  }

  async function handleAdminPinVerify(e) {
    if (e && e.preventDefault) e.preventDefault();
    const pinInput = document.getElementById('adminPinInput');
    const submitBtn = document.getElementById('btnAdminPinSubmit');
    const pin = (pinInput?.value || '').trim();

    if (!/^\d{6}$/.test(pin)) {
      setPinGateNotice(escapeHtml(t('pin_gate_invalid_format', 'Vui lòng nhập chính xác 6 chữ số (0–9).')), 'error');
      adminToast(t('pin_gate_invalid_format', 'Vui lòng nhập chính xác 6 chữ số (0–9).'), 'error');
      if (pinInput) pinInput.focus();
      return;
    }

    if (submitBtn) {
      submitBtn.disabled = true;
      submitBtn.innerHTML = `<i class="fa-solid fa-circle-notch fa-spin"></i> <span>${escapeHtml(t('pin_gate_verifying', 'Đang xác thực mã PIN...'))}</span>`;
    }

    try {
      const res = await api.verifyAdminPin(pin);
      if (!res || res.success === false) {
        throw new Error(res?.message || res?.error || t('pin_gate_verify_failed', 'Mã PIN không chính xác'));
      }

      const nextToken = res.token || res.data?.token || localStorage.getItem('minigt_admin_token');
      const nextUser = Object.assign({}, currentAdminUser || {}, res.user || res.data?.user || {}, {
        pin_verified: true,
        pinVerified: true,
        hasPin: true
      });

      if (nextToken) {
        api.setAuthSession(nextToken, nextUser);
      } else {
        localStorage.setItem('minigt_admin_user', JSON.stringify(nextUser));
      }
      currentAdminUser = nextUser;

      hidePinGateModal();
      updateAdminProfileUI();
      applyAdminTierPermissions();
      adminToast(t('pin_gate_unlock_success', 'Xác thực mã PIN thành công!'), 'success');
      initDashboard();
    } catch (err) {
      const data = err?.data || {};
      const code = String(data.code || '');
      if (code === 'PIN_LOCKED' || err?.status === 423) {
        startPinLockCountdown(data.lockedUntil, data.remainingSeconds);
        adminToast(err.message || t('pin_gate_locked_toast', 'Tài khoản tạm khóa xác thực PIN.'), 'error');
      } else if (code === 'PIN_NOT_SET') {
        setPinGateNotice(
          `<i class="fa-solid fa-triangle-exclamation"></i> ${escapeHtml(data.message || data.error || t('pin_gate_not_set', 'Tài khoản chưa được thiết lập mã PIN 6 số. Vui lòng liên hệ Super Admin.'))}`,
          'warning'
        );
        adminToast(err.message || t('pin_gate_not_set', 'Chưa thiết lập mã PIN'), 'warning');
      } else if (code === 'INVALID_PIN') {
        const rem = data.remainingAttempts != null ? Number(data.remainingAttempts) : null;
        const msg = rem != null
          ? `${escapeHtml(data.message || data.error || t('pin_gate_wrong_pin', 'Mã PIN không chính xác'))} (${escapeHtml(t('pin_gate_remaining_attempts', 'Còn lại'))}: <strong>${rem}/5</strong>)`
          : escapeHtml(err.message || t('pin_gate_wrong_pin', 'Mã PIN không chính xác'));
        setPinGateNotice(`<i class="fa-solid fa-circle-xmark"></i> ${msg}`, 'error');
        adminToast(err.message || t('pin_gate_wrong_pin', 'Mã PIN không chính xác'), 'error');
        if (pinInput) {
          pinInput.value = '';
          pinInput.focus();
        }
      } else {
        setPinGateNotice(escapeHtml(err?.message || t('pin_gate_verify_failed', 'Không thể xác thực mã PIN')), 'error');
        adminToast(err?.message || t('pin_gate_verify_failed', 'Không thể xác thực mã PIN'), 'error');
      }
    } finally {
      if (submitBtn && !pinLockCountdownTimer) {
        submitBtn.disabled = false;
      }
      if (submitBtn) {
        submitBtn.innerHTML = `<span>${escapeHtml(t('pin_gate_btn_unlock', 'Mở khóa'))}</span>`;
      }
    }
  }

  window.addEventListener('minigt:pin_required', (ev) => {
    if (!currentAdminUser) return;
    currentAdminUser.pin_verified = false;
    currentAdminUser.pinVerified = false;
    if (adminNotifPollTimer) {
      clearInterval(adminNotifPollTimer);
      adminNotifPollTimer = null;
    }
    if (adminSyncInterval) {
      clearInterval(adminSyncInterval);
      adminSyncInterval = null;
    }
    const detailMsg = ev?.detail?.message || ev?.detail?.error || t('pin_gate_session_required', 'Phiên làm việc yêu cầu xác thực lại mã PIN 6 số.');
    openPinGateModal(currentAdminUser, detailMsg);
  });

  function setAdminLoginError(msg = '') {
    const box = document.getElementById('adminLoginError');
    const txt = document.getElementById('adminLoginErrorText');
    if (!box || !txt) return;
    if (!msg) {
      box.style.display = 'none';
      txt.textContent = '';
      return;
    }
    txt.textContent = msg;
    box.style.display = 'flex';
  }

  function toggleAdminForgotNotice() {
    const box = document.getElementById('adminForgotNotice');
    if (!box) return;
    box.style.display = box.style.display === 'none' ? 'flex' : 'none';
  }

  async function checkAdminAuth() {
    // Honor unchecked "Duy trì phiên đăng nhập" across browser restarts
    try {
      if (localStorage.getItem('minigt_admin_ephemeral') === '1' && !sessionStorage.getItem('minigt_admin_session_active')) {
        api.clearAuthSession();
      }
    } catch (_) {}

    const token = localStorage.getItem('minigt_admin_token');

    // Không có token → hiển thị modal đăng nhập
    if (!token) {
      currentAdminUser = null;
      applyAdminTierPermissions();
      showLoginModal(false);
      return;
    }

    try {
      const res = await api.get('/api/auth/me');

      if (
        res &&
        res.success &&
        res.data &&
        String(res.data.role || res.data.Role || '').toLowerCase() === 'admin'
      ) {
        currentAdminUser = res.data;
        updateAdminProfileUI();
        hideLoginModal();
        if (!isAdminPinVerified(currentAdminUser)) {
          applyAdminTierPermissions();
          openPinGateModal(currentAdminUser);
          return;
        }
        hidePinGateModal();
        applyAdminTierPermissions();
        initDashboard();
        return;
      }

      throw new Error('Tài khoản không có quyền quản trị');
    } catch (err) {
      // Nếu máy chủ hoạt động và từ chối phiên (401 Unauthorized), xóa phiên cũ và yêu cầu đăng nhập lại
      if (err.status === 401 || err.statusCode === 401) {
        api.clearAuthSession();
        currentAdminUser = null;
        applyAdminTierPermissions();
        showLoginModal(false);
        return;
      }

      api.clearAuthSession();
      currentAdminUser = null;
      applyAdminTierPermissions();
      showLoginModal(false);
      console.log('[ADMIN AUTH]', err?.message || err);
    }
  }

  function showLoginModal(isCustomer = false, email = '') {
    const modal = document.getElementById('adminLoginModal');
    if (!modal) return;
    modal.classList.add('active');

    setAdminLoginError('');
    const forgotBox = document.getElementById('adminForgotNotice');
    if (forgotBox) forgotBox.style.display = 'none';

    const pwInput = document.getElementById('adminLoginPassword');
    const eyeBtn = document.getElementById('btnToggleAdminLoginPw');
    if (pwInput) {
      pwInput.value = '';
      pwInput.type = 'password';
    }
    if (eyeBtn) eyeBtn.innerHTML = '<i class="fa-regular fa-eye"></i>';

    const warning = document.getElementById('authRoleWarning');
    const warningText = document.getElementById('authRoleWarningText');
    if (isCustomer && warning && warningText) {
      warning.style.display = 'flex';
      warningText.innerHTML = `Tài khoản <strong>${escapeHtml(email)}</strong> là tài khoản Khách hàng, không có quyền truy cập trang Quản trị.`;
    } else if (warning) {
      warning.style.display = 'none';
    }

    setTimeout(() => {
      const emailEl = document.getElementById('adminLoginEmail');
      if (emailEl && !emailEl.value.trim()) emailEl.focus();
      else if (pwInput) pwInput.focus();
    }, 90);
  }

  function hideLoginModal() {
    const modal = document.getElementById('adminLoginModal');
    if (modal) modal.classList.remove('active');
    setAdminLoginError('');
  }

  async function handleAdminLogin(e) {
    if (e && e.preventDefault) e.preventDefault();

    const emailEl = document.getElementById('adminLoginEmail');
    const pwEl = document.getElementById('adminLoginPassword');
    const rememberEl = document.getElementById('adminRememberMe');
    const email = emailEl?.value.trim() || '';
    const password = pwEl?.value || '';
    const rememberMe = rememberEl ? Boolean(rememberEl.checked) : true;
    const btn = document.getElementById('btnAdminLoginSubmit');

    setAdminLoginError('');
    const warning = document.getElementById('authRoleWarning');
    if (warning) warning.style.display = 'none';

    if (!email || !password) {
      const msg = t('auth_fill_required', 'Vui lòng nhập đầy đủ Email và Mật khẩu.');
      setAdminLoginError(msg);
      if (!email) emailEl?.focus();
      else pwEl?.focus();
      return;
    }

    if (btn) {
      btn.disabled = true;
      btn.innerHTML = `<i class="fa-solid fa-circle-notch fa-spin"></i> <span>${escapeHtml(t('auth_verifying', 'Đang xác thực...'))}</span>`;
    }

    try {
      const res = await api.post('/api/auth/login', { email, password });
      if (res && res.success && res.data) {
        const user = res.data.user || res.data;
        const role = String(user.role || user.Role || '').toLowerCase();
        if (role !== 'admin') {
          showLoginModal(true, user.email || email);
          return;
        }

        const token = res.data.token || res.token;
        if (!token) {
          throw new Error('Máy chủ không trả về mã phiên xác thực (JWT) hợp lệ');
        }
        api.setAuthSession(token, user);
        try {
          if (!rememberMe) {
            localStorage.setItem('minigt_admin_ephemeral', '1');
            sessionStorage.setItem('minigt_admin_session_active', '1');
          } else {
            localStorage.removeItem('minigt_admin_ephemeral');
          }
        } catch (_) {}

        if (pwEl) {
          pwEl.value = '';
          pwEl.type = 'password';
        }
        currentAdminUser = user;
        updateAdminProfileUI();
        hideLoginModal();
        if (!isAdminPinVerified(user)) {
          applyAdminTierPermissions();
          openPinGateModal(user);
          return;
        }
        hidePinGateModal();
        applyAdminTierPermissions();
        adminToast(`${t('auth_welcome_admin', 'Chào mừng Quản trị viên')} ${user.fullName || ''}!`, 'success');
        initDashboard();
        return;
      } else if (res && res.success === false) {
        throw new Error(res.message || t('auth_login_failed', 'Email hoặc mật khẩu không chính xác'));
      }
    } catch (err) {
      const msg = err.message || t('auth_login_failed', 'Không thể xác thực tài khoản quản trị. Vui lòng kiểm tra lại thông tin.');
      setAdminLoginError(msg);
      pwEl?.focus();
    } finally {
      if (btn) {
        btn.disabled = false;
        btn.innerHTML = `<span data-i18n="auth_btn_submit">${escapeHtml(t('auth_btn_submit', 'Đăng nhập'))}</span>`;
      }
    }
  }

  async function adminLogout() {
    const { confirmed } = await adminConfirm({
      title: t('auth_logout_title', 'Đăng xuất Cổng Quản Trị?'),
      message: t('auth_logout_msg', 'Bạn có chắc chắn muốn kết thúc phiên làm việc và đăng xuất khỏi hệ thống quản trị không?'),
      type: 'logout',
      mood: 'logout',
      focusCancel: true,
      confirmText: t('btn_logout', 'Đăng xuất'),
      cancelText: t('auth_logout_stay', 'Ở lại')
    });
    if (!confirmed) return;

    stopPinLockCountdown();
    if (adminNotifPollTimer) {
      clearInterval(adminNotifPollTimer);
      adminNotifPollTimer = null;
    }
    if (adminSyncInterval) {
      clearInterval(adminSyncInterval);
      adminSyncInterval = null;
    }
    hasBootedAdminNotifs = false;
    lastKnownAdminNotifId = 0;
    adminNotifications = [];
    adminNotifUnreadCount = 0;
    adminKnownOrderCodes.clear();
    cachedOrders = [];
    cachedProducts = [];
    cachedUsers = [];
    cachedOrderSla = null;
    cachedDashboardWaitingChats = 0;
    activeInlineSpxOrderId = null;

    document.querySelectorAll('.modal-overlay.active').forEach(m => {
      if (m.id !== 'adminLoginModal') m.classList.remove('active');
    });
    const alertContainer = document.getElementById('adminOrderAlertContainer');
    if (alertContainer) alertContainer.innerHTML = '';
    ['adminNotifBadge', 'sidebarPendingCount', 'sidebarChatCount'].forEach(id => {
      const el = document.getElementById(id);
      if (el) el.style.display = 'none';
    });

    api.clearAuthSession();
    currentAdminUser = null;
    hidePinGateModal();
    applyAdminTierPermissions();
    adminToast(t('auth_logged_out', 'Đã đăng xuất'), 'info');
    showLoginModal(false);
  }

  function updateAdminProfileUI() {
    if (!currentAdminUser) return;
    const nameEl = document.getElementById('sidebarAdminName');
    const emailEl = document.getElementById('sidebarAdminEmail');
    const topNameEl = document.getElementById('topbarAdminName');
    const avatarEl = document.getElementById('sidebarAdminAvatar');

    const displayName = currentAdminUser.fullName || currentAdminUser.FullName || 'Đỗ Quốc Thịnh (Admin)';
    const displayEmail = currentAdminUser.email || currentAdminUser.Email || 'quocthinh.admin@minigt.vn';

    if (nameEl) { nameEl.textContent = displayName; nameEl.title = displayName; }
    if (emailEl) { emailEl.textContent = displayEmail; emailEl.title = displayEmail; }
    if (topNameEl) topNameEl.textContent = displayName;
    const av = currentAdminUser.avatarUrl || currentAdminUser.AvatarUrl;
    if (avatarEl && av) {
      avatarEl.src = resolveAdminImageUrl(av);
    }
  }

  function togglePasswordVisibility(inputId, toggleEl) {
    const input = document.getElementById(inputId);
    if (!input) return;
    const isIconOnly = Boolean(toggleEl && toggleEl.classList.contains('auth-pw-eye-btn'));
    const showNext = input.type === 'password';
    input.type = showNext ? 'text' : 'password';
    if (!toggleEl) return;
    if (isIconOnly) {
      toggleEl.innerHTML = showNext ? '<i class="fa-regular fa-eye-slash"></i>' : '<i class="fa-regular fa-eye"></i>';
    } else {
      toggleEl.innerHTML = showNext
        ? `<i class="fa-solid fa-eye-slash"></i> <span>${t('auth_pw_hide', 'Ẩn')}</span>`
        : `<i class="fa-solid fa-eye"></i> <span>${t('auth_pw_show', 'Hiện')}</span>`;
    }
  }

  // =====================================================================
  // 3. ĐIỀU HƯỚNG TAB
  // =====================================================================
  function switchTab(tabId) {
    if (['users', 'audit-logs', 'user-insights', 'settings'].includes(tabId) && !isCurrentSuperAdmin()) {
      adminToast(t('err_super_admin_only', 'Chức năng này chỉ dành cho Super Admin cố định.'), 'warning');
      tabId = 'dashboard';
    }
    activeTab = tabId;

    // Cập nhật nút nav sidebar
    document.querySelectorAll('.sidebar-nav .nav-item').forEach(btn => {
      btn.classList.remove('active');
    });
    const activeNavBtn = document.getElementById(`nav-${tabId}`);
    if (activeNavBtn) activeNavBtn.classList.add('active');

    // Cập nhật tab pane
    document.querySelectorAll('.tab-pane').forEach(pane => {
      pane.style.display = 'none';
      pane.classList.remove('active');
    });
    const activePane = document.getElementById(`pane-${tabId}`);
    if (activePane) {
      activePane.style.display = 'block';
      activePane.classList.add('active');
    }

    // Cập nhật tiêu đề trang
    const titleEl = document.getElementById('pageTitle');
    const titles = {
      dashboard: t('dash_title', 'Tổng Quan Quản Trị Store'),
      products: t('prod_title', 'Quản Lý Danh Mục & Mô Hình Xe'),
      orders: t('ord_title', 'Quản Lý Đơn Hàng & Vận Đơn SPX'),
      users: t('users_title', 'Quản Lý Tài Khoản & Phân Quyền'),
      coupons: t('coupons_title', 'Quản Lý Mã Giảm Giá & Voucher VIP'),
      chat: t('chat_title', 'Hỗ Trợ Khách Hàng & AI Chatbot'),
      subscribers: t('subscribers_title', 'Danh Sách Khách Hàng Nhận Bản Tin'),
      ads: t('ads_title', 'Quản Lý Quảng Cáo Popup Storefront'),
      settings: t('settings_title', 'Cấu Hình Cửa Hàng & Thanh Toán VietQR'),
      'audit-logs': t('audit_title', 'Nhật ký hoạt động'),
      'user-insights': t('nav_user_insights', 'Phân tích quan tâm'),
      about: t('about_title', 'Giới Thiệu Đề Tài & Nhóm Tác Giả Thực Hiện Dự Án')
    };
    if (titleEl) titleEl.textContent = titles[tabId] || t('default_title', 'Hệ Thống Quản Trị MINI GT');

    // Đóng sidebar nếu đang xem trên mobile
    if (window.innerWidth <= 992 && isSidebarOpen) {
      toggleSidebar();
    }

    // Tải dữ liệu tương ứng của tab
    if (tabId === 'dashboard') loadDashboard();
    else if (tabId === 'products') loadProducts();
    else if (tabId === 'orders') loadOrders();
    else if (tabId === 'users') loadUsers();
    else if (tabId === 'coupons') loadCoupons();
    else if (tabId === 'chat') {
      loadAdminChats(true);
      loadAdminAiUsage();
    }
    else if (tabId === 'subscribers') loadSubscribers();
    else if (tabId === 'ads') loadAdminAds();
    else if (tabId === 'settings') {
      loadStoreSettings();
      loadStoreAppearance();
    }
    else if (tabId === 'audit-logs') loadAuditLogs();
    else if (tabId === 'user-insights') loadUserInsights(1);
    else if (tabId === 'about') animateAboutProjectPane();
  }

  function animateAboutProjectPane() {
    const pane = document.getElementById('pane-about');
    if (!pane) return;
    pane.classList.remove('is-animated');
    void pane.offsetWidth;
    pane.classList.add('is-animated');

    pane.querySelectorAll('.about-countup[data-target]').forEach((el) => {
      const target = Math.max(0, parseInt(el.dataset.target || '0', 10));
      const startTime = performance.now();
      const duration = 650;
      const step = (now) => {
        const p = Math.min(1, (now - startTime) / duration);
        const eased = 1 - Math.pow(1 - p, 3);
        el.textContent = String(Math.round(target * eased));
        if (p < 1) requestAnimationFrame(step);
      };
      requestAnimationFrame(step);
    });

    pane.querySelectorAll('.about-prog-fill[data-width]').forEach((bar) => {
      bar.style.width = '0%';
      requestAnimationFrame(() => {
        bar.style.width = `${Math.min(100, Number(bar.dataset.width || 100))}%`;
      });
    });
  }

  function toggleSidebar() {
    const sidebar = document.getElementById('adminSidebar');
    const backdrop = document.getElementById('sidebarBackdrop');
    if (!sidebar) return;
    isSidebarOpen = !isSidebarOpen;
    if (isSidebarOpen) {
      sidebar.classList.add('mobile-open');
      if (backdrop) backdrop.classList.add('active');
      document.body.style.overflow = 'hidden';
    } else {
      sidebar.classList.remove('mobile-open');
      if (backdrop) backdrop.classList.remove('active');
      document.body.style.overflow = '';
    }
  }

  function initSidebarCollapseState() {
    try {
      const collapsed = localStorage.getItem('minigt_admin_sidebar_collapsed') === '1' && window.innerWidth > 992;
      document.body.classList.toggle('sidebar-collapsed', collapsed);
      document.documentElement.classList.remove('sidebar-collapsed-init');
      const btn = document.getElementById('sidebarCollapseBtn');
      if (btn) btn.title = collapsed ? 'Mở rộng thanh điều hướng' : 'Thu gọn thanh điều hướng';
    } catch (_) {}
  }

  function toggleSidebarCollapse() {
    if (window.innerWidth <= 992) {
      toggleSidebar();
      return;
    }
    const nextCollapsed = !document.body.classList.contains('sidebar-collapsed');
    document.body.classList.toggle('sidebar-collapsed', nextCollapsed);
    document.documentElement.classList.remove('sidebar-collapsed-init');
    try {
      localStorage.setItem('minigt_admin_sidebar_collapsed', nextCollapsed ? '1' : '0');
    } catch (_) {}
    const btn = document.getElementById('sidebarCollapseBtn');
    if (btn) btn.title = nextCollapsed ? 'Mở rộng thanh điều hướng' : 'Thu gọn thanh điều hướng';
  }

  // =====================================================================
  // 4. TAB 1: DASHBOARD (ANALYTICS 010, DONUT CHARTS, TOP 5 & LOW STOCK)
  // =====================================================================
  let currentDashboardPeriod = '7d';
  let currentDashboardFrom = '';
  let currentDashboardTo = '';
  let currentDashboardOrderFilter = 'ALL';
  let cachedDashboardChartSeries = null;
  let cachedDashboardTimeseries = [];
  let cachedLowStockItems = [];
  let cachedStatusBreakdown = [];
  let cachedPaymentBreakdown = [];
  let _chartHitZones = [];
  let _chartResizeBound = false;

  function setDashboardRange(range) {
    const r = ['today', '7d', '30d', '12m', 'custom'].includes(String(range)) ? String(range) : '7d';
    currentDashboardPeriod = r;
    document.querySelectorAll('#dashRangePills .dash-range-btn').forEach(btn => {
      btn.classList.toggle('active', btn.dataset.dashRange === r);
    });
    const customWrap = document.getElementById('dashCustomDateWrap');
    if (customWrap) customWrap.style.display = r === 'custom' ? 'inline-flex' : 'none';
    if (r === 'custom') {
      const fromEl = document.getElementById('dashRangeFrom');
      const toEl = document.getElementById('dashRangeTo');
      const todayIso = new Date(Date.now() + 7 * 3600 * 1000).toISOString().slice(0, 10);
      if (toEl && !toEl.value) toEl.value = todayIso;
      if (fromEl && !fromEl.value) {
        const d = new Date(Date.now() + 7 * 3600 * 1000 - 6 * 86400000);
        fromEl.value = d.toISOString().slice(0, 10);
      }
      return;
    }
    loadDashboard(r);
  }
  window.setDashboardRange = setDashboardRange;

  function setDashboardChartPeriod(period) {
    setDashboardRange(period);
  }
  window.setDashboardChartPeriod = setDashboardChartPeriod;

  function applyCustomDashboardRange() {
    const fromVal = document.getElementById('dashRangeFrom')?.value || '';
    const toVal = document.getElementById('dashRangeTo')?.value || '';
    if (!fromVal || !toVal) {
      adminToast('Vui lòng chọn đầy đủ Từ ngày và Đến ngày!', 'warning');
      return;
    }
    if (fromVal > toVal) {
      adminToast('Ngày bắt đầu phải nhỏ hơn hoặc bằng ngày kết thúc!', 'warning');
      return;
    }
    currentDashboardFrom = fromVal;
    currentDashboardTo = toVal;
    currentDashboardPeriod = 'custom';
    loadDashboard('custom');
  }
  window.applyCustomDashboardRange = applyCustomDashboardRange;

  function jumpToLowStockProducts() {
    const stockFilter = document.getElementById('prodStockFilter');
    if (stockFilter) stockFilter.value = 'low_stock';
    productFilter.stock = 'low_stock';
    productFilter.page = 1;
    switchTab('products');
  }
  window.jumpToLowStockProducts = jumpToLowStockProducts;

  async function exportAnalyticsReportCsv() {
    if (!isCurrentSuperAdmin()) {
      adminToast(t('err_super_admin_only', 'Chỉ Super Admin mới được xuất báo cáo!'), 'error');
      return;
    }
    const params = { range: currentDashboardPeriod || '7d' };
    if (params.range === 'custom' && currentDashboardFrom && currentDashboardTo) {
      params.from = currentDashboardFrom;
      params.to = currentDashboardTo;
    }
    const qs = Object.entries(params).map(([k, v]) => `${encodeURIComponent(k)}=${encodeURIComponent(v)}`).join('&');
    const url = api.resolveUrl(`/api/admin/analytics/export?${qs}`);
    const token = api.getToken('/api/admin/analytics/export');
    try {
      const resp = await fetch(url, { headers: token ? { Authorization: `Bearer ${token}` } : {} });
      if (!resp.ok) {
        const errData = await resp.json().catch(() => ({}));
        throw new Error(errData.message || `HTTP ${resp.status}`);
      }
      const blob = await resp.blob();
      const dlUrl = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = dlUrl;
      a.download = `minigt-analytics-${params.range}.csv`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(dlUrl), 1000);
      adminToast('Đã xuất báo cáo thống kê Excel (CSV UTF-8)!', 'success');
    } catch (err) {
      adminToast('Không thể xuất CSV: ' + err.message, 'error');
    }
  }
  window.exportAnalyticsReportCsv = exportAnalyticsReportCsv;

  function setDashboardOrderStatusFilter(status) {
    currentDashboardOrderFilter = String(status || 'ALL').toUpperCase();
    document.querySelectorAll('#dashboardQuickOrderFilters .dash-filter-chip').forEach(btn => {
      btn.classList.toggle('active', String(btn.dataset.dashStatus || '').toUpperCase() === currentDashboardOrderFilter);
    });
    renderRecentOrdersTable(cachedRecentOrders);
  }
  window.setDashboardOrderStatusFilter = setDashboardOrderStatusFilter;

  function formatCompactVND(val) {
    const n = Number(val) || 0;
    if (n >= 1000000000) return (n / 1000000000).toFixed(1).replace(/\.0$/, '') + 'B';
    if (n >= 1000000) return (n / 1000000).toFixed(1).replace(/\.0$/, '') + 'M';
    if (n >= 1000) return Math.round(n / 1000) + 'K';
    return String(Math.round(n));
  }

  function renderDashboardChart(series, timeseries = []) {
    cachedDashboardChartSeries = series || cachedDashboardChartSeries;
    if (Array.isArray(timeseries) && timeseries.length) cachedDashboardTimeseries = timeseries;
    const canvas = document.getElementById('dashboardRevenueChart');
    const tooltip = document.getElementById('dashboardChartTooltip');
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const tsList = Array.isArray(cachedDashboardTimeseries) && cachedDashboardTimeseries.length ? cachedDashboardTimeseries : null;
    const data = cachedDashboardChartSeries || { period: currentDashboardPeriod, labels: [], revenue: [], orders: [], deliveredOrders: [] };
    const labels = tsList ? tsList.map(r => r.label) : (Array.isArray(data.labels) ? data.labels : []);
    const revenues = tsList ? tsList.map(r => Number(r.revenue || 0)) : (Array.isArray(data.revenue) ? data.revenue.map(Number) : []);
    const productRevs = tsList ? tsList.map(r => Number(r.product_revenue || 0)) : (Array.isArray(data.product_revenue) ? data.product_revenue.map(Number) : []);
    const orders = tsList ? tsList.map(r => Number(r.order_count || 0)) : (Array.isArray(data.orders) ? data.orders.map(Number) : []);
    const delivered = tsList ? tsList.map(r => Number(r.completed_count || 0)) : (Array.isArray(data.deliveredOrders) ? data.deliveredOrders.map(Number) : []);
    const cancelled = tsList ? tsList.map(r => Number(r.cancelled_count || 0)) : labels.map(() => 0);

    const wrap = canvas.parentElement;
    const cssWidth = Math.max(300, (wrap && wrap.clientWidth) ? wrap.clientWidth : 640);
    const cssHeight = 270;
    const dpr = window.devicePixelRatio || 1;
    canvas.width = Math.round(cssWidth * dpr);
    canvas.height = Math.round(cssHeight * dpr);
    canvas.style.width = cssWidth + 'px';
    canvas.style.height = cssHeight + 'px';

    ctx.save();
    ctx.scale(dpr, dpr);
    ctx.clearRect(0, 0, cssWidth, cssHeight);

    const isDark = document.documentElement.getAttribute('data-theme') === 'dark';
    const gridColor = isDark ? 'rgba(148, 163, 184, 0.14)' : 'rgba(15, 23, 42, 0.08)';
    const textColor = isDark ? '#94a3b8' : '#64748b';
    const lineColor = isDark ? '#38bdf8' : '#0284c7';
    const pointFill = isDark ? '#0f172a' : '#ffffff';

    if (!labels.length) {
      ctx.fillStyle = textColor;
      ctx.font = '600 13px Inter, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(t('no_sales_data', 'Chưa có dữ liệu bán hàng'), cssWidth / 2, cssHeight / 2);
      ctx.restore();
      _chartHitZones = [];
      return;
    }

    const pad = { top: 22, right: 44, bottom: 34, left: 56 };
    const plotW = Math.max(100, cssWidth - pad.left - pad.right);
    const plotH = Math.max(80, cssHeight - pad.top - pad.bottom);
    const n = labels.length;
    const maxRev = Math.max(100000, ...revenues);
    const maxOrd = Math.max(2, ...orders);

    const steps = 4;
    ctx.font = '600 10.5px Inter, sans-serif';
    for (let i = 0; i <= steps; i++) {
      const ratio = i / steps;
      const y = pad.top + plotH - ratio * plotH;
      ctx.strokeStyle = gridColor;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(pad.left, y);
      ctx.lineTo(pad.left + plotW, y);
      ctx.stroke();

      ctx.fillStyle = textColor;
      ctx.textAlign = 'right';
      ctx.fillText(formatCompactVND(maxRev * ratio), pad.left - 8, y + 3.5);

      ctx.textAlign = 'left';
      ctx.fillText(String(Math.round(maxOrd * ratio)), pad.left + plotW + 8, y + 3.5);
    }

    const slotW = plotW / n;
    const barW = Math.max(4, Math.min(34, slotW * 0.56));
    _chartHitZones = [];

    const grad = ctx.createLinearGradient(0, pad.top, 0, pad.top + plotH);
    grad.addColorStop(0, '#e10600');
    grad.addColorStop(1, isDark ? 'rgba(225, 6, 0, 0.32)' : 'rgba(251, 113, 133, 0.65)');

    const labelStep = n > 16 ? 3 : (n > 10 ? 2 : 1);

    for (let i = 0; i < n; i++) {
      const rev = revenues[i] || 0;
      const prodRev = productRevs[i] || 0;
      const ord = orders[i] || 0;
      const deliv = delivered[i] || 0;
      const canc = cancelled[i] || 0;
      const cx = pad.left + slotW * (i + 0.5);
      const barH = (rev / maxRev) * plotH;
      const bx = cx - barW / 2;
      const by = pad.top + plotH - barH;

      ctx.fillStyle = grad;
      if (barH > 0) {
        const r = Math.min(4, barW / 2, barH);
        ctx.beginPath();
        ctx.moveTo(bx, pad.top + plotH);
        ctx.lineTo(bx, by + r);
        ctx.quadraticCurveTo(bx, by, bx + r, by);
        ctx.lineTo(bx + barW - r, by);
        ctx.quadraticCurveTo(bx + barW, by, bx + barW, by + r);
        ctx.lineTo(bx + barW, pad.top + plotH);
        ctx.closePath();
        ctx.fill();
      }

      if (i % labelStep === 0 || i === n - 1) {
        ctx.fillStyle = textColor;
        ctx.font = '600 10.5px Inter, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(String(labels[i]), cx, cssHeight - 11);
      }

      _chartHitZones.push({
        cx,
        left: pad.left + slotW * i,
        right: pad.left + slotW * (i + 1),
        label: labels[i],
        revenue: rev,
        productRevenue: prodRev,
        orders: ord,
        deliveredOrders: deliv,
        cancelledOrders: canc,
        orderY: pad.top + plotH - (ord / maxOrd) * plotH
      });
    }

    ctx.strokeStyle = lineColor;
    ctx.lineWidth = 2.25;
    ctx.beginPath();
    _chartHitZones.forEach((pt, idx) => {
      if (idx === 0) ctx.moveTo(pt.cx, pt.orderY);
      else ctx.lineTo(pt.cx, pt.orderY);
    });
    ctx.stroke();

    _chartHitZones.forEach((pt) => {
      ctx.beginPath();
      ctx.arc(pt.cx, pt.orderY, n > 20 ? 2.8 : 3.8, 0, Math.PI * 2);
      ctx.fillStyle = pointFill;
      ctx.fill();
      ctx.lineWidth = 2;
      ctx.strokeStyle = lineColor;
      ctx.stroke();
    });

    ctx.restore();

    if (!canvas._hoverBound) {
      canvas._hoverBound = true;
      canvas.addEventListener('mousemove', (ev) => {
        if (!_chartHitZones.length || !tooltip) return;
        const rect = canvas.getBoundingClientRect();
        const mx = ev.clientX - rect.left;
        const hit = _chartHitZones.find(z => mx >= z.left && mx <= z.right);
        if (!hit) {
          tooltip.style.display = 'none';
          return;
        }
        tooltip.innerHTML = `
          <div style="font-weight:800; color:#fbbf24; margin-bottom:3px;">${escapeHtml(String(hit.label))}</div>
          <div>${escapeHtml(t('dash_chart_legend_rev', 'Doanh thu'))}: <strong>${formatVND(hit.revenue)}</strong></div>
          <div>${escapeHtml(getAdminLang() === 'en' ? 'Goods' : 'Tiền hàng')}: <strong>${formatVND(hit.productRevenue)}</strong></div>
          <div>${escapeHtml(t('dash_chart_legend_ord', 'Số đơn hàng'))}: <strong>${hit.orders}</strong></div>
          <div>${escapeHtml(t('dash_chart_legend_deliv', 'Hoàn tất'))}: <strong>${hit.deliveredOrders}</strong> • ${escapeHtml(getAdminLang() === 'en' ? 'Cancel' : 'Hủy')}: <strong>${hit.cancelledOrders}</strong></div>
        `;
        tooltip.style.display = 'block';
        const tipW = tooltip.offsetWidth || 180;
        const leftPos = Math.min(Math.max(8, hit.cx - tipW / 2), Math.max(8, rect.width - tipW - 8));
        tooltip.style.left = leftPos + 'px';
        tooltip.style.top = Math.max(6, Math.min(hit.orderY - 12, rect.height - 110)) + 'px';
      });
      canvas.addEventListener('mouseleave', () => {
        if (tooltip) tooltip.style.display = 'none';
      });
    }

    if (!_chartResizeBound) {
      _chartResizeBound = true;
      window.addEventListener('resize', debounce(() => {
        if (activeTab === 'dashboard' && cachedDashboardChartSeries) {
          renderDashboardChart(cachedDashboardChartSeries, cachedDashboardTimeseries);
        }
      }, 180));
    }
  }

  function renderDonutChartCanvas(canvasId, segments, centerText = '') {
    const canvas = document.getElementById(canvasId);
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const size = 170;
    const dpr = window.devicePixelRatio || 1;
    canvas.width = size * dpr;
    canvas.height = size * dpr;
    canvas.style.width = size + 'px';
    canvas.style.height = size + 'px';
    ctx.save();
    ctx.scale(dpr, dpr);
    ctx.clearRect(0, 0, size, size);

    const total = segments.reduce((s, x) => s + (Number(x.value) || 0), 0);
    const cx = size / 2;
    const cy = size / 2;
    const radius = 64;
    const isDark = document.documentElement.getAttribute('data-theme') === 'dark';

    if (total <= 0) {
      ctx.beginPath();
      ctx.arc(cx, cy, radius, 0, Math.PI * 2);
      ctx.strokeStyle = isDark ? '#334155' : '#e2e8f0';
      ctx.lineWidth = 22;
      ctx.stroke();
    } else {
      let startAngle = -Math.PI / 2;
      segments.forEach(seg => {
        const val = Number(seg.value) || 0;
        if (val <= 0) return;
        const slice = (val / total) * Math.PI * 2;
        ctx.beginPath();
        ctx.arc(cx, cy, radius, startAngle, startAngle + slice);
        ctx.strokeStyle = seg.color;
        ctx.lineWidth = 22;
        ctx.stroke();
        startAngle += slice;
      });
    }

    ctx.fillStyle = isDark ? '#f8fafc' : '#0f172a';
    ctx.font = '800 18px Inter, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(centerText || total), cx, cy - 4);
    ctx.fillStyle = isDark ? '#94a3b8' : '#64748b';
    ctx.font = '600 10.5px Inter, sans-serif';
    ctx.fillText(getAdminLang() === 'en' ? 'Orders' : 'Đơn hàng', cx, cy + 14);
    ctx.restore();
  }

  function renderDashboardBreakdownDonuts(statusList = [], paymentList = [], rangeTotalOrders = 0) {
    const statusPalette = {
      PENDING: { color: '#d97706', label: t('order_status_pending', 'Chờ duyệt') },
      CONFIRMED: { color: '#2563eb', label: t('order_status_confirmed', 'Đã duyệt') },
      PREPARING: { color: '#7c3aed', label: t('order_status_preparing', 'Đang đóng gói') },
      SHIPPING: { color: '#ea580c', label: t('order_status_shipping', 'Đang giao SPX') },
      DELIVERED: { color: '#059669', label: t('order_status_delivered', 'Hoàn tất') },
      CANCELLED: { color: '#dc2626', label: t('order_status_cancelled', 'Đã hủy') }
    };
    const stSegs = (statusList || []).map(s => ({
      key: s.status,
      label: statusPalette[s.status]?.label || s.status,
      color: statusPalette[s.status]?.color || '#64748b',
      value: Number(s.count || 0),
      pct: Number(s.pct || 0)
    }));
    renderDonutChartCanvas('dashboardStatusDonutCanvas', stSegs, rangeTotalOrders);
    const stLegend = document.getElementById('dashboardStatusLegend');
    if (stLegend) {
      stLegend.innerHTML = stSegs.map(seg => `
        <div class="donut-legend-item is-clickable" onclick="setOrderTab('${seg.key}'); switchTab('orders');">
          <div style="display:flex; align-items:center; gap:8px;">
            <span class="donut-swatch" style="background:${seg.color};"></span>
            <span style="font-weight:700;">${escapeHtml(seg.label)}</span>
          </div>
          <div><strong>${seg.value}</strong> <small style="color:#64748b;">(${seg.pct}%)</small></div>
        </div>
      `).join('');
    }

    const isEn = getAdminLang() === 'en';
    const payPalette = {
      PAYOS_QR: { color: '#0284c7', label: 'PayOS VietQR' },
      COD: { color: '#059669', label: 'Ship COD' },
      DEPOSIT: { color: '#7c3aed', label: isEn ? '30% Deposit' : 'Đặt cọc 30%' },
      BANK_TRANSFER: { color: '#f59e0b', label: isEn ? 'Bank Transfer' : 'Chuyển khoản' }
    };
    const isSuper = isCurrentSuperAdmin();
    const paySegs = (paymentList || []).map(p => ({
      key: p.method,
      label: payPalette[p.method]?.label || p.method,
      color: payPalette[p.method]?.color || '#64748b',
      value: Number(p.count || 0),
      pct: Number(p.pct || 0),
      revenue: isSuper && p.revenue != null ? Number(p.revenue) : null
    }));
    const payTotalOrders = paySegs.reduce((acc, s) => acc + s.value, 0);
    renderDonutChartCanvas('dashboardPaymentDonutCanvas', paySegs, payTotalOrders);
    const payLegend = document.getElementById('dashboardPaymentLegend');
    if (payLegend) {
      payLegend.innerHTML = paySegs.length
        ? paySegs.map(seg => `
          <div class="donut-legend-item">
            <div style="display:flex; align-items:center; gap:8px;">
              <span class="donut-swatch" style="background:${seg.color};"></span>
              <span style="font-weight:700;">${escapeHtml(seg.label)}</span>
            </div>
            <div style="text-align:right;">
              <strong>${seg.value}</strong> <small style="color:#64748b;">(${seg.pct}%)</small>
              ${seg.revenue != null ? `<div style="font-size:10.5px; color:#059669; font-weight:700;">${formatVND(seg.revenue)}</div>` : ''}
            </div>
          </div>
        `).join('')
        : `<div style="font-size:12px; color:#64748b;">${escapeHtml(t('no_sales_data', 'Chưa có dữ liệu trong kỳ lọc'))}</div>`;
    }
  }

  function setGrowthBadge(el, pct) {
    if (!el) return;
    const val = Number(pct || 0);
    el.className = `kpi-growth-badge ${val > 0 ? 'is-up' : (val < 0 ? 'is-down' : 'is-flat')}`;
    el.textContent = `${val > 0 ? '+' : ''}${val}%`;
  }

  async function loadDashboard(period = currentDashboardPeriod) {
    startProgressBar();
    const targetPeriod = ['today', '7d', '30d', '12m', 'custom'].includes(String(period)) ? String(period) : '7d';
    currentDashboardPeriod = targetPeriod;
    try {
      const reqParams = { range: targetPeriod };
      if (targetPeriod === 'custom' && currentDashboardFrom && currentDashboardTo) {
        reqParams.from = currentDashboardFrom;
        reqParams.to = currentDashboardTo;
      }
      const res = await api.get('/api/admin/analytics', reqParams);
      if (!res.success || !res.data) return;

      const {
        stats, recentOrders, bestSellers, chartSeries,
        range_meta: rangeMeta, financial, growth_pct: growthPct,
        order_kpis: orderKpis, timeseries, status_breakdown: statusBreakdown,
        payment_breakdown: paymentBreakdown, top_products: topProducts,
        low_stock_items: lowStockItems, sla,
        waiting_chats_count: waitingChatsCount
      } = res.data;

      if (waitingChatsCount != null) {
        cachedDashboardWaitingChats = Number(waitingChatsCount || 0);
      }
      if (sla && typeof sla === 'object') {
        renderOrderSlaViews(sla);
      } else {
        renderDashboardActionStrip(cachedOrderSla);
      }

      cachedDashboardStats = stats;
      cachedRecentOrders = recentOrders || [];
      cachedBestSellers = (Array.isArray(topProducts) && topProducts.length) ? topProducts : (bestSellers || []);
      cachedLowStockItems = Array.isArray(lowStockItems) ? lowStockItems : [];
      cachedStatusBreakdown = Array.isArray(statusBreakdown) ? statusBreakdown : [];
      cachedPaymentBreakdown = Array.isArray(paymentBreakdown) ? paymentBreakdown : [];
      if (chartSeries) cachedDashboardChartSeries = chartSeries;
      if (Array.isArray(timeseries)) cachedDashboardTimeseries = timeseries;

      const rangeLbl = document.getElementById('dashActiveRangeLabel');
      if (rangeLbl && rangeMeta) {
        rangeLbl.textContent = `${rangeMeta.startDate} → ${rangeMeta.endDate} (UTC+7)`;
      }

      const revEl = document.getElementById('statRevenue');
      const revSubEl = document.getElementById('statRevenueSub');
      const pendingEl = document.getElementById('statPendingOrders');
      const custEl = document.getElementById('statCustomers');
      const compRateEl = document.getElementById('statCompletionRate');
      const compSubEl = document.getElementById('statCompletionSub');
      const cancelBadgeEl = document.getElementById('statCancelRateBadge');

      const depEl = document.getElementById('statDeposits');
      const ordEl = document.getElementById('statOrders');
      const prodEl = document.getElementById('statProducts');
      const subEl = document.getElementById('statSubscribers');
      const lowStockNotice = document.getElementById('statLowStockNotice');

      const totalOrdersCount = Number(stats.totalOrders || 0);
      const okpi = orderKpis || {};
      const resolvedRate = okpi.completion_rate_resolved != null
        ? Number(okpi.completion_rate_resolved)
        : Number(stats.nonCancelledCompletionRate ?? stats.completionRate ?? 0);
      const cancelRate = okpi.cancel_rate != null ? Number(okpi.cancel_rate) : 0;

      const isEn = getAdminLang() === 'en';
      const isSuper = isCurrentSuperAdmin();
      if (isSuper && financial) {
        if (revEl) revEl.textContent = formatVND(financial.total_collected_revenue || 0);
        if (revSubEl) {
          revSubEl.textContent = isEn
            ? `Goods ${formatCompactVND(financial.net_product_revenue)} • Ship ${formatCompactVND(financial.shipping_revenue)} • Dep ${formatCompactVND(financial.preorder_deposit_collected)}`
            : `Tiền hàng ${formatCompactVND(financial.net_product_revenue)}đ • Ship ${formatCompactVND(financial.shipping_revenue)}đ • Cọc ${formatCompactVND(financial.preorder_deposit_collected)}đ`;
        }
        const ttG = document.getElementById('ttNetGoodsRev');
        const ttS = document.getElementById('ttShipRev');
        const ttD = document.getElementById('ttDepositRev');
        const ttA = document.getElementById('ttAovRev');
        if (ttG) ttG.textContent = formatVND(financial.net_product_revenue || 0);
        if (ttS) ttS.textContent = formatVND(financial.shipping_revenue || 0);
        if (ttD) ttD.textContent = formatVND(financial.preorder_deposit_collected || 0);
        if (ttA) ttA.textContent = formatVND(financial.aov || 0);
        if (depEl) depEl.textContent = formatVND(financial.preorder_deposit_collected ?? stats.totalDeposits ?? 0);
        setGrowthBadge(document.getElementById('statRevenueGrowth'), growthPct?.revenue);
      }

      setGrowthBadge(document.getElementById('statOrdersGrowth'), growthPct?.orders);
      if (pendingEl) pendingEl.textContent = String(stats.pendingOrders || 0);
      if (custEl) custEl.textContent = String(stats.totalCustomers || 0);
      if (compRateEl) compRateEl.textContent = `${resolvedRate}%`;
      if (compSubEl) {
        const compCnt = okpi.completed_count ?? stats.deliveredOrders ?? 0;
        const cancCnt = okpi.cancelled_count ?? stats.cancelledOrders ?? 0;
        compSubEl.textContent = isEn
          ? `${compCnt} completed / ${compCnt + cancCnt} resolved`
          : `${compCnt} hoàn tất / ${compCnt + cancCnt} đơn đã chốt`;
      }
      if (cancelBadgeEl) cancelBadgeEl.textContent = `${getAdminLang() === 'en' ? 'Cancel' : 'Hủy'} ${cancelRate}%`;

      if (ordEl) ordEl.textContent = String(okpi.total_orders ?? totalOrdersCount);
      if (prodEl) prodEl.textContent = String(stats.totalProducts || 0);
      if (subEl) subEl.textContent = String(stats.totalSubscribers || 0);

      if (lowStockNotice) {
        const lang = localStorage.getItem('minigt_lang') || 'vi';
        const lowCnt = Number(stats.lowStockProducts ?? (Array.isArray(lowStockItems) ? lowStockItems.length : 0));
        lowStockNotice.textContent = lang === 'en'
          ? `(${lowCnt} low ≤5)`
          : `(${lowCnt} sắp hết)`;
        lowStockNotice.style.color = lowCnt > 0 ? '#dc2626' : '#059669';
      }

      const sidebarPending = document.getElementById('sidebarPendingCount');
      if (sidebarPending) {
        if (stats.pendingOrders > 0) {
          sidebarPending.textContent = stats.pendingOrders;
          sidebarPending.style.display = 'inline-block';
        } else {
          sidebarPending.style.display = 'none';
        }
      }

      if (isSuper) {
        renderDashboardChart(cachedDashboardChartSeries, cachedDashboardTimeseries);
      }
      renderDashboardBreakdownDonuts(statusBreakdown || [], paymentBreakdown || [], okpi.total_orders ?? totalOrdersCount);
      renderDashboardStatusPills(stats);
      renderRecentOrdersTable(cachedRecentOrders);
      renderBestSellersList(cachedBestSellers);
      renderLowStockAlerts(lowStockItems || []);
    } catch (err) {
      console.warn('Backend chưa khởi động hoặc chưa có dữ liệu thống kê:', err.message);
    } finally {
      finishProgressBar();
    }
  }

  function renderDashboardStatusPills(stats) {
    const container = document.getElementById('dashboardStatusPills');
    if (!container || !stats) return;

    const items = [
      { label: t('order_status_pending', 'Chờ duyệt'), count: stats.pendingOrders || 0, status: 'PENDING', bg: '#fef3c7', color: '#b45309' },
      { label: t('order_status_confirmed', 'Đã duyệt'), count: stats.confirmedOrders || 0, status: 'CONFIRMED', bg: '#eff6ff', color: '#1d4ed8' },
      { label: t('order_status_preparing', 'Đang đóng gói'), count: stats.preparingOrders || 0, status: 'PREPARING', bg: '#f3e8ff', color: '#7e22ce' },
      { label: t('order_status_shipping', 'Đang giao SPX'), count: stats.shippingOrders || 0, status: 'SHIPPING', bg: '#ffedd5', color: '#c2410c' },
      { label: t('order_status_delivered', 'Đã giao thành công'), count: stats.deliveredOrders || 0, status: 'DELIVERED', bg: '#ecfdf5', color: '#047857' },
      { label: t('order_status_cancelled', 'Đã hủy'), count: stats.cancelledOrders || 0, status: 'CANCELLED', bg: '#fee2e2', color: '#b91c1c' }
    ];

    container.innerHTML = items.map(it => `
      <div class="dash-status-pill" style="background:${it.bg}; color:${it.color}; padding:8px 14px; border-radius:8px; display:inline-flex; align-items:center; gap:8px; font-size:12.5px; font-weight:700; cursor:pointer;" onclick="setOrderTab('${it.status}'); switchTab('orders');">
        <span>${it.label}:</span>
        <strong class="dash-pill-number" style="font-size:14px; background:#fff; padding:1px 7px; border-radius:6px; box-shadow:0 1px 3px rgba(0,0,0,0.05);">${it.count}</strong>
      </div>
    `).join('');
  }

  function renderRecentOrdersTable(orders) {
    const tbody = document.getElementById('recentOrdersTbody');
    if (!tbody) return;

    const showTotalCol = isCurrentSuperAdmin();
    const totalColTh = document.getElementById('recentOrdersTotalCol');
    if (totalColTh) totalColTh.style.display = showTotalCol ? '' : 'none';

    const list = Array.isArray(orders) ? orders : [];
    const filtered = currentDashboardOrderFilter === 'ALL'
      ? list
      : list.filter(o => String(o.status || o.Status || '').toUpperCase() === currentDashboardOrderFilter);

    if (!filtered.length) {
      tbody.innerHTML = `<tr><td colspan="${showTotalCol ? 7 : 6}" style="text-align:center; padding:1.5rem; color:#64748b;">${list.length ? t('dash_recent_empty_filter', 'Không có đơn hàng nào ở trạng thái này') : t('no_orders_yet', 'Chưa có đơn hàng nào')}</td></tr>`;
      return;
    }

    const locale = (localStorage.getItem('minigt_lang') === 'en') ? 'en-US' : 'vi-VN';
    tbody.innerHTML = filtered.slice(0, 15).map(o => {
      const custName = (o.customer && o.customer.fullName) || o.fullName || t('cust_fallback_name', 'Khách hàng');
      const custPhone = (o.customer && o.customer.phone) || o.phone || '';
      const totalCellHtml = showTotalCol
        ? `<td><strong style="color:var(--admin-text-main);">${o.total != null ? formatVND(o.total) : '—'}</strong></td>`
        : '';
      return `
      <tr>
        <td><strong style="color:#e10600; font-family:monospace;">#${escapeHtml(o.code)}</strong></td>
        <td>
          <div style="font-weight:700; color:var(--admin-text-main);">${escapeHtml(custName)}</div>
          <div style="font-size:11px; color:var(--admin-text-muted);">${escapeHtml(custPhone)}</div>
        </td>
        ${totalCellHtml}
        <td>${renderPaymentBadge(o.paymentStatus, o.paymentMethod, o)}</td>
        <td>
          ${renderOrderBadge(o.status)}
          ${o.status === 'CANCELLED' ? (() => {
            const cm = parseAdminCancelMeta(o);
            return `<div class="admin-cancel-reason-pill ${cm.actorClass}" title="${escapeHtml(cm.actorTitle + ': ' + cm.cleanReason)}"><i class="fa-solid ${cm.actorIcon}"></i> <strong>${cm.actorTag}:</strong> ${escapeHtml(cm.cleanReason)}</div>`;
          })() : ''}
        </td>
        <td style="font-size:11.5px; color:var(--admin-text-muted);">${new Date(o.createdAt).toLocaleString(locale)}</td>
        <td>
          <button class="btn-admin btn-admin-outline" style="padding:3px 8px; font-size:11.5px;" onclick="viewOrderDetail(${o.id})">
            ${t('btn_detail', 'Chi tiết')} ➔
          </button>
        </td>
      </tr>
    `;
    }).join('');
  }

  function renderBestSellersList(items) {
    const container = document.getElementById('bestSellersContainer');
    if (!container) return;

    if (!items || !items.length) {
      container.innerHTML = `<div style="text-align:center; padding:1rem; color:#64748b; font-size:12.5px;">${t('no_sales_data', 'Chưa có dữ liệu bán hàng')}</div>`;
      return;
    }

    const isEn = (localStorage.getItem('minigt_lang') || 'vi') === 'en';
    const isSuper = isCurrentSuperAdmin();
    container.innerHTML = items.slice(0, 5).map((it, idx) => {
      const pid = Number(it.productId || it.id || 0);
      const soldCnt = Number(it.quantity_sold ?? it.unitsSold ?? it.soldCount ?? 0);
      const revHtml = isSuper && it.revenue != null
        ? ` | ${isEn ? 'Rev' : 'DT'}: <strong style="color:#059669;">${formatVND(it.revenue)}</strong>`
        : '';
      return `
      <div style="display:flex; align-items:center; gap:12px; padding:10px 0; border-bottom:1px solid var(--admin-border); cursor:pointer;" onclick="openEditProductModal(${pid})">
        <span style="font-weight:800; font-size:14px; width:22px; color:${idx === 0 ? '#e10600' : '#64748b'};">#${idx + 1}</span>
        <img src="${resolveAdminImageUrl(it.image || it.imageUrl)}" onerror="this.onerror=null; this.src='../image/hero-banner.jpg';" alt="${escapeHtml(it.name)}" style="width:48px; height:48px; object-fit:contain; border-radius:6px; background:#f8fafc; border:1px solid #e2e8f0;">
        <div style="flex:1; min-width:0;">
          <div style="font-size:12.5px; font-weight:700; color:var(--admin-text-main); white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">
            ${escapeHtml(it.name)}
          </div>
          <div style="font-size:11px; color:var(--admin-text-muted);">
            SKU: <span style="font-family:monospace; font-weight:600;">${escapeHtml(it.sku)}</span>${revHtml}
          </div>
        </div>
        <div style="text-align:right;">
          <span style="background:#fef2f2; color:#dc2626; font-size:11px; font-weight:800; padding:2px 8px; border-radius:4px;">
            ${isEn ? 'Sold' : 'Đã bán'} ${soldCnt}
          </span>
          <div style="font-size:10.5px; color:var(--admin-text-muted); margin-top:2px;">${isEn ? 'Stock' : 'Kho'}: ${it.stock}</div>
        </div>
      </div>
    `;
    }).join('');
  }

  function renderLowStockAlerts(items = []) {
    const container = document.getElementById('lowStockAlertsContainer');
    if (!container) return;
    if (!items || !items.length) {
      container.innerHTML = `<div style="text-align:center; padding:1rem; color:#059669; font-size:12.5px;">${escapeHtml(t('dash_low_stock_ok', '✓ Tồn kho ổn định, chưa có mẫu nào dưới ngưỡng cảnh báo.'))}</div>`;
      return;
    }
    const editStockLbl = escapeHtml(t('dash_low_stock_edit', 'Sửa kho'));
    container.innerHTML = items.slice(0, 8).map(it => `
      <div class="low-stock-row">
        <img src="${resolveAdminImageUrl(it.imageUrl)}" onerror="this.onerror=null; this.src='../image/hero-banner.jpg';" alt="" style="width:42px; height:42px; object-fit:contain; border-radius:6px; border:1px solid #e2e8f0; background:#fff;">
        <div style="flex:1; min-width:0;">
          <div style="font-size:12px; font-weight:700; white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">${escapeHtml(it.name)}</div>
          <div style="font-size:11px; color:#64748b;">
            <span style="font-family:monospace; font-weight:700;">#${escapeHtml(it.sku)}</span> &bull; Box: <strong>${it.stockBox}</strong> | Card: <strong>${it.stockCard}</strong>
          </div>
        </div>
        <button type="button" class="btn-admin btn-admin-outline" style="padding:4px 9px; font-size:11px; color:#d97706; border-color:#fcd34d;" onclick="openEditProductModal(${Number(it.productId)})" data-i18n="dash_low_stock_edit">
          ${editStockLbl}
        </button>
      </div>
    `).join('');
  }

  // =====================================================================
  // 5. TAB 2: QUẢN LÝ SẢN PHẨM (PRODUCTS CRUD - BOX & CARD + DIRECT % DISCOUNT)
  // =====================================================================
  let productDiscountMode = 'none';

  function handleBrandChange() {
    const brandSelect = document.getElementById('prodBrand');
    const customWrapper = document.getElementById('brandCustomWrapper');
    const customInput = document.getElementById('prodBrandCustom');
    if (brandSelect && customWrapper) {
      if (brandSelect.value === 'custom') {
        customWrapper.style.display = 'block';
        if (customInput) customInput.focus();
      } else {
        customWrapper.style.display = 'none';
      }
    }
  }

  function setProductDiscountMode(mode) {
    productDiscountMode = mode === 'sale' ? 'sale' : 'none';
    const btnNone = document.getElementById('btnDiscountModeNone');
    const btnSale = document.getElementById('btnDiscountModeSale');
    const pctInput = document.getElementById('prodDiscountPercent');
    const discGroup = document.getElementById('prodDiscountGroup');
    const quickPresets = document.getElementById('discountQuickPresets');

    if (btnNone) btnNone.classList.toggle('active', productDiscountMode === 'none');
    if (btnSale) btnSale.classList.toggle('active', productDiscountMode === 'sale');

    if (productDiscountMode === 'none') {
      if (pctInput) {
        pctInput.value = '0';
        pctInput.disabled = true;
      }
      if (discGroup) discGroup.style.opacity = '0.55';
      if (quickPresets) quickPresets.style.display = 'none';
    } else {
      if (pctInput) {
        pctInput.disabled = false;
        if (!parseInt(pctInput.value) || parseInt(pctInput.value) <= 0) {
          pctInput.value = '10';
        }
      }
      if (discGroup) discGroup.style.opacity = '1';
      if (quickPresets) quickPresets.style.display = 'flex';
    }
    handleProductPriceInput();
  }

  function applyQuickDiscountPercent(pct) {
    const pctInput = document.getElementById('prodDiscountPercent');
    if (pct <= 0) {
      if (pctInput) pctInput.value = '0';
      setProductDiscountMode('none');
      return;
    }
    if (pctInput) {
      pctInput.disabled = false;
      pctInput.value = String(pct);
    }
    setProductDiscountMode('sale');
  }

  function setBoxPricePreset(price) {
    const boxInput = document.getElementById('prodPriceBox');
    const cardInput = document.getElementById('prodPriceCard');
    const packType = document.getElementById('prodPackagingType')?.value || 'both';

    const prevBox = parseFloat(boxInput?.value) || 0;
    const currentCard = parseFloat(cardInput?.value) || 0;

    if (boxInput) boxInput.value = String(price);

    if (packType === 'both') {
      // Nếu trước đó Card bằng giá Box hoặc Card chưa có thì giữ bằng giá Box
      if (currentCard === prevBox || currentCard <= 0) {
        if (cardInput) cardInput.value = String(price);
      }
    } else if (packType === 'box_only') {
      if (cardInput) cardInput.value = String(price);
    }

    handleProductPriceInput();
  }

  function setCardPriceEqualBox() {
    const boxInput = document.getElementById('prodPriceBox');
    const cardInput = document.getElementById('prodPriceCard');
    if (boxInput && cardInput) {
      const val = parseFloat(boxInput.value) || 320000;
      cardInput.value = String(val);
      handleProductPriceInput();
    }
  }

  function setCardPricePreset(price) {
    const cardInput = document.getElementById('prodPriceCard');
    const boxInput = document.getElementById('prodPriceBox');
    const packType = document.getElementById('prodPackagingType')?.value || 'both';

    if (cardInput) cardInput.value = String(price);
    if (packType === 'card_only' && boxInput) {
      boxInput.value = String(price);
    }
    handleProductPriceInput();
  }

  function addCardDiffFromBox(diff) {
    const boxInput = document.getElementById('prodPriceBox');
    const cardInput = document.getElementById('prodPriceCard');
    const baseBox = parseFloat(boxInput?.value) || 320000;
    if (boxInput && (!boxInput.value || parseFloat(boxInput.value) <= 0)) {
      boxInput.value = String(baseBox);
    }
    if (cardInput) {
      cardInput.value = String(baseBox + Number(diff));
    }
    handleProductPriceInput();
  }

  function handleStockInputs() {
    const packType = document.getElementById('prodPackagingType')?.value || 'both';
    const boxInput = document.getElementById('prodStockBox');
    const cardInput = document.getElementById('prodStockCard');
    const boxNotice = document.getElementById('stockBoxDisabledNotice');
    const cardNotice = document.getElementById('stockCardDisabledNotice');
    const badge = document.getElementById('prodTotalStockBadge');
    const hiddenStock = document.getElementById('prodStock');

    if (!boxInput || !cardInput) return;

    if (packType === 'box_only') {
      if (cardInput.value && cardInput.value !== '0') cardInput.dataset.prevVal = cardInput.value;
      cardInput.disabled = true;
      cardInput.value = '0';
      if (cardNotice) cardNotice.style.display = 'block';
      boxInput.disabled = false;
      if (boxNotice) boxNotice.style.display = 'none';
      if (boxInput.dataset.prevVal && (!boxInput.value || boxInput.value === '0')) boxInput.value = boxInput.dataset.prevVal;
    } else if (packType === 'card_only') {
      if (boxInput.value && boxInput.value !== '0') boxInput.dataset.prevVal = boxInput.value;
      boxInput.disabled = true;
      boxInput.value = '0';
      if (boxNotice) boxNotice.style.display = 'block';
      cardInput.disabled = false;
      if (cardNotice) cardNotice.style.display = 'none';
      if (cardInput.dataset.prevVal && (!cardInput.value || cardInput.value === '0')) cardInput.value = cardInput.dataset.prevVal;
    } else {
      boxInput.disabled = false;
      cardInput.disabled = false;
      if (boxNotice) boxNotice.style.display = 'none';
      if (cardNotice) cardNotice.style.display = 'none';
      if (boxInput.dataset.prevVal && (!boxInput.value || boxInput.value === '0')) {
        boxInput.value = boxInput.dataset.prevVal;
      }
      if (cardInput.dataset.prevVal && (!cardInput.value || cardInput.value === '0')) {
        cardInput.value = cardInput.dataset.prevVal;
      }
    }

    let stockBox = parseInt(boxInput.value, 10);
    if (isNaN(stockBox) || stockBox < 0) stockBox = 0;
    let stockCard = parseInt(cardInput.value, 10);
    if (isNaN(stockCard) || stockCard < 0) stockCard = 0;

    let total = 0;
    if (packType === 'box_only') {
      total = stockBox;
    } else if (packType === 'card_only') {
      total = stockCard;
    } else {
      total = stockBox + stockCard;
    }

    if (hiddenStock) hiddenStock.value = String(total);

    const isEn = getAdminLang() === 'en';
    if (badge) {
      if (total <= 0) {
        badge.innerHTML = `<i class="fa-solid fa-triangle-exclamation"></i> ${isEn ? 'Total stock: 0 (Out of stock)' : 'Tổng tồn: 0 (Hết hàng)'}`;
        badge.style.color = '#dc2626';
        badge.style.background = '#fef2f2';
        badge.style.borderColor = '#fecaca';
      } else {
        badge.innerHTML = `${isEn ? 'Total stock:' : 'Tổng tồn:'} <strong>${total}</strong> ${isEn ? 'pcs' : 'chiếc'} (<i class="fa-solid fa-box"></i> ${stockBox} Box + <i class="fa-solid fa-shield-halved"></i> ${stockCard} Card)`;
        badge.style.color = '#059669';
        badge.style.background = '#ecfdf5';
        badge.style.borderColor = '#a7f3d0';
      }
    }
  }

  function handleProductPriceInput() {
    handleStockInputs();
    const packType = document.getElementById('prodPackagingType')?.value || 'both';
    const boxInput = document.getElementById('prodPriceBox');
    const cardInput = document.getElementById('prodPriceCard');
    const pctInput = document.getElementById('prodDiscountPercent');

    const boxGroup = document.getElementById('prodBoxPriceGroup');
    const cardGroup = document.getElementById('prodCardPriceGroup');
    const boxPresetsWrap = document.getElementById('boxPresetsWrap');
    const cardDiffPresetsWrap = document.getElementById('cardDiffPresetsWrap');
    const cardDirectPresetsWrap = document.getElementById('cardDirectPresetsWrap');
    const boxDisabledNotice = document.getElementById('boxDisabledNotice');
    const cardDisabledNotice = document.getElementById('cardDisabledNotice');

    // 1. Điều phối giao diện theo Quy cách đóng gói (both, box_only, card_only)
    if (packType === 'box_only') {
      if (boxGroup) {
        boxGroup.style.opacity = '1';
        boxGroup.style.pointerEvents = 'auto';
      }
      if (boxInput) {
        boxInput.disabled = false;
        boxInput.required = true;
      }
      if (boxPresetsWrap) boxPresetsWrap.style.display = 'flex';
      if (boxDisabledNotice) boxDisabledNotice.style.display = 'none';

      if (cardGroup) {
        cardGroup.style.opacity = '0.5';
        cardGroup.style.pointerEvents = 'none';
      }
      if (cardInput) {
        cardInput.disabled = true;
        cardInput.required = false;
        cardInput.value = boxInput?.value || '';
      }
      if (cardDiffPresetsWrap) cardDiffPresetsWrap.style.display = 'none';
      if (cardDirectPresetsWrap) cardDirectPresetsWrap.style.display = 'none';
      if (cardDisabledNotice) cardDisabledNotice.style.display = 'block';

    } else if (packType === 'card_only') {
      if (cardGroup) {
        cardGroup.style.opacity = '1';
        cardGroup.style.pointerEvents = 'auto';
      }
      if (cardInput) {
        cardInput.disabled = false;
        cardInput.required = true;
      }
      if (cardDiffPresetsWrap) cardDiffPresetsWrap.style.display = 'none';
      if (cardDirectPresetsWrap) cardDirectPresetsWrap.style.display = 'flex';
      if (cardDisabledNotice) cardDisabledNotice.style.display = 'none';

      if (boxGroup) {
        boxGroup.style.opacity = '0.5';
        boxGroup.style.pointerEvents = 'none';
      }
      if (boxInput) {
        boxInput.disabled = true;
        boxInput.required = false;
        boxInput.value = cardInput?.value || '';
      }
      if (boxPresetsWrap) boxPresetsWrap.style.display = 'none';
      if (boxDisabledNotice) boxDisabledNotice.style.display = 'block';

    } else {
      // 'both'
      if (boxGroup) {
        boxGroup.style.opacity = '1';
        boxGroup.style.pointerEvents = 'auto';
      }
      if (boxInput) {
        boxInput.disabled = false;
        boxInput.required = true;
      }
      if (boxPresetsWrap) boxPresetsWrap.style.display = 'flex';
      if (boxDisabledNotice) boxDisabledNotice.style.display = 'none';

      if (cardGroup) {
        cardGroup.style.opacity = '1';
        cardGroup.style.pointerEvents = 'auto';
      }
      if (cardInput) {
        cardInput.disabled = false;
        cardInput.required = true;
      }
      if (cardDiffPresetsWrap) cardDiffPresetsWrap.style.display = 'flex';
      if (cardDirectPresetsWrap) cardDirectPresetsWrap.style.display = 'none';
      if (cardDisabledNotice) cardDisabledNotice.style.display = 'none';
    }

    // 2. Đọc giá trị
    let priceBox = parseFloat(boxInput?.value) || 0;
    let priceCard = parseFloat(cardInput?.value) || 0;

    if (packType === 'card_only') {
      if (priceCard > 0) {
        priceBox = priceCard;
        if (boxInput) boxInput.value = String(priceBox);
      }
    } else if (packType === 'box_only') {
      if (priceBox > 0) {
        priceCard = priceBox;
        if (cardInput) cardInput.value = String(priceCard);
      }
    } else {
      // Khi chọn both, nếu admin chỉ gõ giá Box thì Card có thể tự gợi ý bằng Box nếu Card đang trống
      if (priceBox > 0 && priceCard <= 0 && cardInput && cardInput.value === '') {
        // Giữ trống để admin tự nhập hoặc gợi ý
      }
    }

    // 3. Xử lý % giảm giá
    let rawPct = parseInt(pctInput?.value) || 0;
    if (rawPct < 0) rawPct = 0;
    if (rawPct > 80) rawPct = 80;

    if (rawPct > 0 && productDiscountMode !== 'sale') {
      productDiscountMode = 'sale';
      document.getElementById('btnDiscountModeNone')?.classList.remove('active');
      document.getElementById('btnDiscountModeSale')?.classList.add('active');
      if (pctInput) pctInput.disabled = false;
      const discGroup = document.getElementById('prodDiscountGroup');
      if (discGroup) discGroup.style.opacity = '1';
    }

    const activePct = productDiscountMode === 'sale' ? rawPct : 0;

    // 4. Tính toán giá thực thu sau khi trừ trực tiếp %
    const finalBox = activePct > 0
      ? Math.round((priceBox * (100 - activePct) / 100) / 1000) * 1000
      : priceBox;
    const finalCard = activePct > 0
      ? Math.round((priceCard * (100 - activePct) / 100) / 1000) * 1000
      : priceCard;

    // Đồng bộ vào input ẩn #prodPrice & #prodOldPrice để tương thích ngược API & database
    const hiddenPrice = document.getElementById('prodPrice');
    const hiddenOld = document.getElementById('prodOldPrice');
    const baseMain = packType === 'card_only' ? priceCard : priceBox;
    const finalMain = packType === 'card_only' ? finalCard : finalBox;
    if (hiddenPrice) hiddenPrice.value = finalMain || 0;
    if (hiddenOld) hiddenOld.value = activePct > 0 ? baseMain : '';

    // Cập nhật badge %
    const isEnPrice = getAdminLang() === 'en';
    const badge = document.getElementById('prodDiscountPreviewBadge');
    if (badge) {
      if (activePct <= 0) {
        badge.style.color = '#059669';
        badge.textContent = isEnPrice ? '✓ No discount (0%)' : '✓ Không giảm giá (0%)';
      } else {
        badge.style.color = '#dc2626';
        badge.textContent = isEnPrice ? `Direct discount -${activePct}%` : `Giảm trực tiếp -${activePct}%`;
      }
    }

    // 5. Render bảng tính trực tiếp #prodLivePriceSummary phân định rõ ràng 100% từng bản
    const summaryEl = document.getElementById('prodLivePriceSummary');
    if (summaryEl) {
      const statusBanner = activePct > 0
        ? `<div style="display:flex; align-items:center; justify-content:space-between; background:#fef2f2; border:1px solid #fecaca; padding:7px 12px; border-radius:7px; color:#b91c1c; font-weight:700; font-size:12px; margin-bottom:8px;">
             <span><i class="fa-solid fa-fire" style="margin-right:6px;"></i> ${isEnPrice ? `Direct discount <strong>-${activePct}%</strong> applied to checkout price` : `Giảm giá trực tiếp <strong>-${activePct}%</strong> trừ thẳng vào tiền thanh toán`}</span>
             <span style="font-size:11px; background:#fee2e2; padding:2px 8px; border-radius:4px; color:#991b1b;">${isEnPrice ? 'Auto Sale' : 'Auto trừ giá'}</span>
           </div>`
        : `<div style="display:flex; align-items:center; justify-content:space-between; background:#f0fdf4; border:1px solid #bbf7d0; padding:7px 12px; border-radius:7px; color:#15803d; font-weight:700; font-size:12px; margin-bottom:8px;">
             <span><i class="fa-solid fa-tag" style="margin-right:6px;"></i> ${isEnPrice ? 'Standard MSRP Pricing (No % discount)' : 'Áp dụng Giá niêm yết chuẩn (Không áp dụng giảm %)'}</span>
             <span style="font-size:11px; background:#dcfce7; padding:2px 8px; border-radius:4px; color:#166534;">${isEnPrice ? 'MSRP' : 'Giá gốc'}</span>
           </div>`;

      const boxBlock = (packType !== 'card_only') ? `
        <div style="background:#ffffff; border:1.5px solid ${activePct > 0 ? '#10b981' : '#e2e8f0'}; border-radius:8px; padding:10px 14px; flex:1; min-width:210px; box-shadow:0 1px 3px rgba(0,0,0,0.03);">
          <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:5px;">
            <span style="font-weight:800; color:#0f172a; font-size:12.5px;"><i class="fa-solid fa-cube" style="color:#0284c7; margin-right:4px;"></i> ${isEnPrice ? 'BOX EDITION (Paper Box)' : 'BẢN BOX (Hộp giấy)'}</span>
            ${activePct > 0 ? `<span style="background:#dcfce7; color:#15803d; font-weight:800; font-size:10.5px; padding:2px 7px; border-radius:99px;">-${activePct}%</span>` : ''}
          </div>
          <div style="display:flex; align-items:baseline; gap:8px;">
            <span style="font-size:16px; font-weight:900; color:#059669;">${formatVND(finalBox)}</span>
            ${activePct > 0 ? `<span style="font-size:12px; color:#94a3b8; text-decoration:line-through;">${formatVND(priceBox)}</span>` : ''}
          </div>
          <div style="font-size:11px; color:#64748b; margin-top:3px;">
            ${activePct > 0 ? `${isEnPrice ? 'Saved:' : 'Tiết kiệm được:'} <strong style="color:#059669;">${formatVND(priceBox - finalBox)}</strong>` : (isEnPrice ? 'Net price charged at checkout' : 'Giá thực thu khi khách đặt mua')}
          </div>
        </div>
      ` : '';

      const cardBlock = (packType !== 'box_only') ? `
        <div style="background:#ffffff; border:1.5px solid ${activePct > 0 ? '#3b82f6' : '#e2e8f0'}; border-radius:8px; padding:10px 14px; flex:1; min-width:210px; box-shadow:0 1px 3px rgba(0,0,0,0.03);">
          <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:5px;">
            <span style="font-weight:800; color:#0f172a; font-size:12.5px;"><i class="fa-solid fa-shield-halved" style="color:#2563eb; margin-right:4px;"></i> ${isEnPrice ? 'CARD EDITION (Blister)' : 'BẢN CARD (Vỉ Blister)'}</span>
            ${activePct > 0 ? `<span style="background:#dbeafe; color:#1d4ed8; font-weight:800; font-size:10.5px; padding:2px 7px; border-radius:99px;">-${activePct}%</span>` : ''}
          </div>
          <div style="display:flex; align-items:baseline; gap:8px;">
            <span style="font-size:16px; font-weight:900; color:#2563eb;">${formatVND(finalCard)}</span>
            ${activePct > 0 ? `<span style="font-size:12px; color:#94a3b8; text-decoration:line-through;">${formatVND(priceCard)}</span>` : ''}
          </div>
          <div style="font-size:11px; color:#64748b; margin-top:3px;">
            ${packType === 'both' ? `${isEnPrice ? 'Diff vs Box:' : 'Chênh lệch so với Box:'} <strong style="color:#2563eb;">+${formatVND(finalCard - finalBox)}</strong>` : (activePct > 0 ? `${isEnPrice ? 'Saved:' : 'Tiết kiệm:'} <strong style="color:#2563eb;">${formatVND(priceCard - finalCard)}</strong>` : (isEnPrice ? 'Net price charged at checkout' : 'Giá thực thu khi khách đặt mua'))}
          </div>
        </div>
      ` : '';

      summaryEl.innerHTML = `
        <div style="display:flex; flex-direction:column; width:100%;">
          ${statusBanner}
          <div style="display:grid; grid-template-columns:repeat(auto-fit, minmax(210px, 1fr)); gap:10px;">
            ${boxBlock}
            ${cardBlock}
          </div>
        </div>
      `;
    }
    if (typeof updateAdminProductLivePreview === 'function') updateAdminProductLivePreview();
  }

  function autoCalcProductDeposit(rate = 0.3) {
    const packType = document.getElementById('prodPackagingType')?.value || 'both';
    const boxInput = document.getElementById('prodPriceBox');
    const cardInput = document.getElementById('prodPriceCard');
    const targetBase = packType === 'card_only' ? (parseFloat(cardInput?.value) || 0) : (parseFloat(boxInput?.value) || 0);
    const depInput = document.getElementById('prodDeposit');

    if (!targetBase || targetBase <= 0) {
      adminToast('Vui lòng nhập giá mô hình trước khi tự tính tiền cọc!', 'error');
      return;
    }
    const calc = Math.round((targetBase * rate) / 5000) * 5000;
    if (depInput) depInput.value = calc;
    adminToast(`Đã tự động tính tiền cọc ${Math.round(rate * 100)}%: ${formatVND(calc)}`, 'info');
  }

  let cachedProductSummary = null;
  let cachedHotClicksMap = {};
  const selectedProductIds = new Set();

  function renderProductsKpiBar(summary) {
    const mount = document.getElementById('productsKpiRow');
    if (!mount) return;
    const s = summary || cachedProductSummary || {};
    const curStatus = productFilter.status || 'all';
    const curStock = productFilter.stock || 'all';
    mount.innerHTML = `
      <button type="button" class="users-kpi-card ${curStatus === 'all' && curStock === 'all' ? 'active' : ''}" onclick="quickFilterProducts('all', 'all')">
        <div class="users-kpi-label"><i class="fa-solid fa-car-side" style="color:#2563eb;"></i> Tổng mẫu xe</div>
        <div class="users-kpi-val">${Number(s.totalActive || 0)}</div>
        <div class="ins-kpi-sub">${Number(s.hidden || 0)} mẫu đang ẩn</div>
      </button>
      <button type="button" class="users-kpi-card ${curStatus === 'in_stock' && curStock === 'all' ? 'active' : ''}" onclick="quickFilterProducts('in_stock', 'all')">
        <div class="users-kpi-label"><i class="fa-solid fa-circle-check" style="color:#059669;"></i> Sẵn kho</div>
        <div class="users-kpi-val" style="color:#059669;">${Number(s.inStock || 0)}</div>
        <div class="ins-kpi-sub">Sẵn sàng giao ngay</div>
      </button>
      <button type="button" class="users-kpi-card ${curStatus === 'pre_order' ? 'active' : ''}" onclick="quickFilterProducts('pre_order', 'all')">
        <div class="users-kpi-label"><i class="fa-solid fa-clock" style="color:#1d4ed8;"></i> Pre-Order</div>
        <div class="users-kpi-val" style="color:#1d4ed8;">${Number(s.preOrder || 0)}</div>
        <div class="ins-kpi-sub">Đang nhận đặt cọc</div>
      </button>
      <button type="button" class="users-kpi-card ${curStock === 'low_stock' ? 'active' : ''}" onclick="quickFilterProducts('all', 'low_stock')">
        <div class="users-kpi-label"><i class="fa-solid fa-triangle-exclamation" style="color:#d97706;"></i> Sắp hết (≤5)</div>
        <div class="users-kpi-val" style="color:#d97706;">${Number(s.lowStock || 0)}</div>
        <div class="ins-kpi-sub">Nên nhập bổ sung</div>
      </button>
      <button type="button" class="users-kpi-card ${curStock === 'out_of_stock' ? 'active' : ''}" onclick="quickFilterProducts('all', 'out_of_stock')">
        <div class="users-kpi-label"><i class="fa-solid fa-ban" style="color:#dc2626;"></i> Hết hàng</div>
        <div class="users-kpi-val" style="color:${Number(s.outOfStock || 0) > 0 ? '#dc2626' : 'inherit'};">${Number(s.outOfStock || 0)}</div>
        <div class="ins-kpi-sub">Tồn kho = 0</div>
      </button>
    `;
  }

  function quickFilterProducts(statusVal, stockVal) {
    const stEl = document.getElementById('prodStatusFilter');
    const skEl = document.getElementById('prodStockFilter');
    if (stEl) stEl.value = statusVal || 'all';
    if (skEl) skEl.value = stockVal || 'all';
    productFilter.status = statusVal || 'all';
    productFilter.stock = stockVal || 'all';
    productFilter.page = 1;
    loadProducts();
  }
  window.quickFilterProducts = quickFilterProducts;

  function syncProductsBulkBar() {
    const bar = document.getElementById('productsBulkBar');
    const cntEl = document.getElementById('productsBulkCount');
    const allCb = document.getElementById('prodSelectAllCb');
    const catSel = document.getElementById('bulkProdCategorySelect');
    const count = selectedProductIds.size;
    if (bar) bar.style.display = count > 0 ? 'flex' : 'none';
    if (cntEl) cntEl.textContent = `Đã chọn ${count} mẫu`;
    if (allCb && Array.isArray(cachedProducts) && cachedProducts.length > 0) {
      allCb.checked = cachedProducts.every(p => selectedProductIds.has(Number(p.id || p.ProductId)));
    }
    if (catSel && Array.isArray(cachedCategories) && cachedCategories.length > 0 && !catSel.options.length) {
      catSel.innerHTML = cachedCategories.map(c => `<option value="${c.id || c.CategoryId}">${escapeHtml(c.name || c.Name)}</option>`).join('');
    }
  }

  function toggleProductRowCheckbox(productId, checked) {
    const id = Number(productId);
    if (!id) return;
    if (checked) selectedProductIds.add(id);
    else selectedProductIds.delete(id);
    syncProductsBulkBar();
  }
  window.toggleProductRowCheckbox = toggleProductRowCheckbox;

  function toggleSelectAllProducts(checked) {
    (cachedProducts || []).forEach(rawP => {
      const id = Number(rawP.id || rawP.ProductId);
      if (!id) return;
      if (checked) selectedProductIds.add(id);
      else selectedProductIds.delete(id);
    });
    document.querySelectorAll('#productsTbody .prod-row-cb').forEach(cb => { cb.checked = Boolean(checked); });
    syncProductsBulkBar();
  }
  window.toggleSelectAllProducts = toggleSelectAllProducts;

  function clearSelectedProducts() {
    selectedProductIds.clear();
    document.querySelectorAll('#productsTbody .prod-row-cb').forEach(cb => { cb.checked = false; });
    const allCb = document.getElementById('prodSelectAllCb');
    if (allCb) allCb.checked = false;
    syncProductsBulkBar();
  }
  window.clearSelectedProducts = clearSelectedProducts;

  async function applyBulkProductCategories() {
    const ids = [...selectedProductIds];
    const catId = parseInt(document.getElementById('bulkProdCategorySelect')?.value || '0', 10);
    if (!ids.length || !catId) return;
    try {
      const res = await api.put('/api/admin/products/bulk-categories', { productIds: ids, categoryId: catId, mode: 'replace' });
      if (!res || res.success === false) throw new Error(res?.message || 'Cập nhật thất bại');
      adminToast(res.message || `Đã đổi danh mục cho ${ids.length} mẫu xe!`, 'success');
      clearSelectedProducts();
      loadProducts();
    } catch (err) {
      adminToast('Lỗi đổi danh mục hàng loạt: ' + err.message, 'error');
    }
  }
  window.applyBulkProductCategories = applyBulkProductCategories;

  async function applyBulkProductDiscount() {
    const ids = [...selectedProductIds];
    const disc = parseInt(document.getElementById('bulkProdDiscountInput')?.value || '', 10);
    if (!ids.length) return;
    if (!Number.isFinite(disc) || disc < 0 || disc > 80) {
      adminToast('Nhập mức giảm giá hợp lệ từ 0 đến 80%.', 'warning');
      return;
    }
    try {
      const res = await api.put('/api/admin/products/bulk-action', { productIds: ids, action: 'set_discount', discountPercent: disc });
      if (!res || res.success === false) throw new Error(res?.message || 'Cập nhật thất bại');
      if (api?.emitRealtimeSync) api.emitRealtimeSync('PRODUCTS_UPDATED', {});
      adminToast(res.message || `Đã áp giảm ${disc}% cho ${ids.length} mẫu xe!`, 'success');
      clearSelectedProducts();
      loadProducts();
    } catch (err) {
      adminToast('Lỗi giảm giá hàng loạt: ' + err.message, 'error');
    }
  }
  window.applyBulkProductDiscount = applyBulkProductDiscount;

  async function applyBulkProductActive(nextActive) {
    const ids = [...selectedProductIds];
    if (!ids.length) return;
    try {
      const res = await api.put('/api/admin/products/bulk-action', { productIds: ids, action: 'set_active', isActive: Boolean(nextActive) });
      if (!res || res.success === false) throw new Error(res?.message || 'Cập nhật thất bại');
      if (api?.emitRealtimeSync) api.emitRealtimeSync('PRODUCTS_UPDATED', {});
      adminToast(res.message || 'Đã cập nhật hiển thị hàng loạt!', 'success');
      clearSelectedProducts();
      loadProducts();
    } catch (err) {
      adminToast('Lỗi ẩn/hiện hàng loạt: ' + err.message, 'error');
    }
  }
  window.applyBulkProductActive = applyBulkProductActive;

  async function quickAdjustProductStock(productId, variant, delta) {
    const body = variant === 'card' ? { deltaCard: Number(delta) } : { deltaBox: Number(delta) };
    try {
      const res = await api.patch(`/api/admin/products/${productId}/quick-stock`, body);
      if (!res || res.success === false) throw new Error(res?.message || 'Lỗi cập nhật tồn kho');
      if (api?.emitRealtimeSync) api.emitRealtimeSync('PRODUCTS_UPDATED', {});
      adminToast(`Đã cập nhật tồn kho nhanh (Tổng: ${res.data.stock} chiếc)`, 'success');
      loadProducts();
    } catch (err) {
      adminToast('Lỗi chỉnh tồn kho: ' + err.message, 'error');
    }
  }
  window.quickAdjustProductStock = quickAdjustProductStock;

  async function toggleProductQuickActive(productId, nextActive) {
    try {
      const res = await api.patch(`/api/admin/products/${productId}/quick-stock`, { isActive: Boolean(nextActive) });
      if (!res || res.success === false) throw new Error(res?.message || 'Lỗi đổi trạng thái hiển thị');
      if (api?.emitRealtimeSync) api.emitRealtimeSync('PRODUCTS_UPDATED', {});
      adminToast(nextActive ? 'Đã hiển thị lại mẫu xe trên Storefront!' : 'Đã ẩn mẫu xe khỏi Storefront!', 'success');
      loadProducts();
    } catch (err) {
      adminToast('Lỗi đổi hiển thị: ' + err.message, 'error');
    }
  }
  window.toggleProductQuickActive = toggleProductQuickActive;

  function exportProductsCsv() {
    const rows = Array.isArray(cachedProducts) ? cachedProducts : [];
    if (!rows.length) {
      adminToast('Không có dữ liệu sản phẩm để xuất CSV.', 'warning');
      return;
    }
    const esc = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
    const header = ['ID', 'SKU', 'Tên mô hình', 'Danh mục', 'Hãng', 'Giá Box', 'Giá Card', 'Giảm %', 'Tồn Box', 'Tồn Card', 'Tổng tồn', 'Trạng thái', 'Hiển thị'];
    const lines = [header.map(esc).join(',')];
    rows.forEach(rawP => {
      const p = api.normalizeProductObject ? api.normalizeProductObject(rawP) : rawP;
      lines.push([
        p.id, p.sku, p.name, p.category?.name || '', p.brand || '',
        p.priceBox || p.price || 0, p.priceCard || 0, p.discountPercent || 0,
        p.stockBox ?? 0, p.stockCard ?? 0, p.stock ?? 0,
        p.status || '', p.isActive === false ? 'Đang ẩn' : 'Hiển thị'
      ].map(esc).join(','));
    });
    const blob = new Blob(['\uFEFF' + lines.join('\r\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `minigt_products_${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    adminToast(`Đã xuất ${rows.length} mô hình ra file CSV!`, 'success');
  }
  window.exportProductsCsv = exportProductsCsv;

  async function loadProducts() {
    startProgressBar();
    renderTableSkeletons('productsTbody', 10, 6);
    try {
      const queryParams = { ...productFilter };
      // Nếu admin không bật "Hiện SP đã ẩn" thì mặc định ẩn đi
      if (!queryParams.showHidden || queryParams.showHidden === '0') {
        delete queryParams.showHidden;
      }
      const res = await api.get('/api/admin/products', queryParams);
      if (res.success && res.data) {
        cachedProducts = res.data;
        if (res.summary) cachedProductSummary = res.summary;
        if (res.hotClicksMap) cachedHotClicksMap = res.hotClicksMap;
        renderProductsKpiBar(cachedProductSummary);
        renderProductsTable(cachedProducts);
        renderProductsPagination(res.pagination);
        syncProductsBulkBar();
      }
    } catch (err) {
      adminToast('Không thể tải danh sách sản phẩm: ' + err.message, 'error');
    } finally {
      finishProgressBar();
    }
  }

  const handleProductSearchDebounced = debounce((val) => {
    productFilter.search = val.trim();
    productFilter.page = 1;
    loadProducts();
  }, 350);

  function handleProductFilterChange() {
    productFilter.category = document.getElementById('prodCategoryFilter')?.value || 'all';
    productFilter.status = document.getElementById('prodStatusFilter')?.value || 'all';
    productFilter.stock = document.getElementById('prodStockFilter')?.value || 'all';
    productFilter.sort = document.getElementById('prodSortFilter')?.value || 'newest';
    const showHiddenCb = document.getElementById('prodShowHiddenFilter');
    productFilter.showHidden = showHiddenCb?.checked ? '1' : '0';
    productFilter.page = 1;
    loadProducts();
  }

  function renderProductsTable(products) {
    const tbody = document.getElementById('productsTbody');
    if (!tbody) return;
    const isEn = (localStorage.getItem('minigt_lang') || 'vi') === 'en';

    if (!products.length) {
      tbody.innerHTML = `<tr><td colspan="10" style="text-align:center; padding:2rem; color:#64748b;">${isEn ? 'No models found matching your filters' : 'Không tìm thấy mô hình nào phù hợp với bộ lọc'}</td></tr>`;
      return;
    }

    tbody.innerHTML = products.map(rawP => {
      const p = api.normalizeProductObject ? api.normalizeProductObject(rawP) : rawP;
      const isChecked = selectedProductIds.has(Number(p.id));
      const isProdActive = p.isActive !== false && rawP.IsActive !== false && rawP.isactive !== false;
      const hotClicks = Number(cachedHotClicksMap[Number(p.id)] || 0);
      const hotLowAlert = (hotClicks >= 5 && Number(p.stock || 0) <= 2)
        ? `<span class="prod-hot-alert" title="Đang được khách xem nhiều nhưng tồn kho thấp"><i class="fa-solid fa-fire"></i> Hot (${hotClicks} lượt xem)</span>`
        : '';
      const imgPath = resolveAdminImageUrl(p.image || p.imageUrl || p.ImageUrl);
      const statusBadge = p.status === 'pre_order'
        ? '<span class="status-badge" style="background:#eff6ff; color:#1d4ed8; border:1px solid #bfdbfe; white-space:nowrap;">Pre-Order</span>'
        : (p.status === 'sold_out' || p.stock <= 0
          ? `<span class="status-badge" style="background:#fee2e2; color:#b91c1c; border:1px solid #fecaca; white-space:nowrap;">${t('status_sold_out', 'Hết hàng')}</span>`
          : `<span class="status-badge" style="background:#ecfdf5; color:#047857; border:1px solid #a7f3d0; white-space:nowrap;">${t('status_in_stock', 'Có sẵn')}</span>`);

      const stockBadge = p.stock <= 0
        ? `<span style="color:#dc2626; font-weight:800; white-space:nowrap;">0 (${t('stock_out', 'Hết')})</span>`
        : (p.stock <= 5
          ? `<span style="color:#d97706; font-weight:800; white-space:nowrap;"><i class="fa-solid fa-triangle-exclamation"></i> ${p.stock} (${t('stock_low', 'Sắp hết')})</span>`
          : `<span style="color:#059669; font-weight:800; white-space:nowrap;">${p.stock} chiếc</span>`);

      const discountPct = Number(p.discountPercent) || 0;
      const finalBox = p.finalPriceBox || p.priceBox || p.price;
      const finalCard = p.finalPriceCard || p.priceCard || (finalBox + 60000);
      const packBadge = p.packagingType === 'box_only'
        ? `<span style="background:#ecfdf5; color:#047857; padding:2px 6px; border-radius:4px; font-size:10px; font-weight:700; white-space:nowrap;">${t('pack_box_only', 'Chỉ Box')}</span>`
        : (p.packagingType === 'card_only'
          ? `<span style="background:#eff6ff; color:#1d4ed8; padding:2px 6px; border-radius:4px; font-size:10px; font-weight:700; white-space:nowrap;">${t('pack_card_only', 'Chỉ Card')}</span>`
          : `<span style="background:#f1f5f9; color:#334155; padding:2px 6px; border-radius:4px; font-size:10px; font-weight:700; white-space:nowrap;">${t('pack_both', 'Box & Card')}</span>`);

      const rawB = p.stockBox ?? p.StockBox ?? p.stockbox;
      const rawC = p.stockCard ?? p.StockCard ?? p.stockcard;
      const stockBoxVal = rawB != null ? Number(rawB) : (p.packagingType === 'card_only' ? 0 : Math.ceil(p.stock / 2));
      const stockCardVal = rawC != null ? Number(rawC) : (p.packagingType === 'box_only' ? 0 : Math.floor(p.stock / 2));

      // Phân định dòng giá Box (không gãy dòng cụt chữ)
      let boxPriceRow = '';
      if (p.packagingType === 'card_only') {
        boxPriceRow = `<div class="prod-price-line"><span style="color:#94a3b8; text-decoration:line-through;"><i class="fa-solid fa-box"></i> Box: <em>Không bán</em></span></div>`;
      } else if (stockBoxVal <= 0) {
        boxPriceRow = `<div class="prod-price-line"><span style="text-decoration:line-through; color:#dc2626;"><i class="fa-solid fa-box"></i> ${formatVND(finalBox)}</span> <span class="prod-out-pill">${t('out_of_box', 'Hết Box')}</span></div>`;
      } else {
        boxPriceRow = `<div class="prod-price-line"><span style="color:#64748b;"><i class="fa-solid fa-box"></i> Box:</span> <strong style="color:var(--admin-text-main);">${formatVND(finalBox)}</strong> ${discountPct > 0 ? `<span style="color:#94a3b8; text-decoration:line-through; font-size:10.5px;">${formatVND(p.priceBox)}</span>` : ''}</div>`;
      }

      // Phân định dòng giá Card
      let cardPriceRow = '';
      if (p.packagingType === 'box_only') {
        cardPriceRow = `<div class="prod-price-line"><span style="color:#94a3b8; text-decoration:line-through;"><i class="fa-solid fa-shield-halved"></i> Card: <em>Không bán</em></span></div>`;
      } else if (stockCardVal <= 0) {
        cardPriceRow = `<div class="prod-price-line"><span style="text-decoration:line-through; color:#dc2626;"><i class="fa-solid fa-shield-halved"></i> ${formatVND(finalCard)}</span> <span class="prod-out-pill">${t('out_of_card', 'Hết Card')}</span></div>`;
      } else {
        cardPriceRow = `<div class="prod-price-line"><span style="color:#64748b;"><i class="fa-solid fa-shield-halved"></i> Card:</span> <strong style="color:#1d4ed8;">${formatVND(finalCard)}</strong> ${discountPct > 0 ? `<span style="color:#94a3b8; text-decoration:line-through; font-size:10.5px;">${formatVND(p.priceCard)}</span>` : ''}</div>`;
      }

      // Nút chỉnh nhanh tồn kho Box / Card ngay tại bảng
      const boxCtrl = p.packagingType !== 'card_only'
        ? `<div class="prod-quick-stock-row">
             <span class="pqs-lbl" style="color:${stockBoxVal <= 0 ? '#dc2626' : '#059669'};"><i class="fa-solid fa-box"></i> Box</span>
             <button type="button" class="pqs-btn" onclick="quickAdjustProductStock(${p.id}, 'box', -1)" ${stockBoxVal <= 0 ? 'disabled' : ''}>−</button>
             <strong class="pqs-num">${stockBoxVal}</strong>
             <button type="button" class="pqs-btn" onclick="quickAdjustProductStock(${p.id}, 'box', 1)">+</button>
           </div>`
        : '';
      const cardCtrl = p.packagingType !== 'box_only'
        ? `<div class="prod-quick-stock-row">
             <span class="pqs-lbl" style="color:${stockCardVal <= 0 ? '#dc2626' : '#1d4ed8'};"><i class="fa-solid fa-shield-halved"></i> Card</span>
             <button type="button" class="pqs-btn" onclick="quickAdjustProductStock(${p.id}, 'card', -1)" ${stockCardVal <= 0 ? 'disabled' : ''}>−</button>
             <strong class="pqs-num">${stockCardVal}</strong>
             <button type="button" class="pqs-btn" onclick="quickAdjustProductStock(${p.id}, 'card', 1)">+</button>
           </div>`
        : '';

      const tags = [packBadge];
      if (!isProdActive) tags.push('<span style="background:#f1f5f9; color:#64748b; padding:2px 6px; border-radius:4px; font-size:10px; font-weight:700; white-space:nowrap;">Đang ẩn</span>');
      if (p.isFeatured) tags.push('<span style="background:#fef3c7; color:#b45309; padding:2px 6px; border-radius:4px; font-size:10px; font-weight:700; white-space:nowrap;">Featured</span>');
      if (p.isNew) tags.push('<span style="background:#dbeafe; color:#1d4ed8; padding:2px 6px; border-radius:4px; font-size:10px; font-weight:700; white-space:nowrap;">New</span>');

      return `
        <tr class="${!isProdActive ? 'prod-row-hidden' : ''}">
          <td style="text-align:center;">
            <input type="checkbox" class="prod-row-cb" ${isChecked ? 'checked' : ''} onchange="toggleProductRowCheckbox(${p.id}, this.checked)" style="width:15px; height:15px; accent-color:#e10600; cursor:pointer;">
          </td>
          <td>
            <img src="${imgPath}" alt="${escapeHtml(p.name)}" style="width:48px; height:48px; object-fit:contain; border-radius:6px; background:#fff; border:1px solid var(--admin-border, #e2e8f0);">
          </td>
          <td><strong style="font-family:monospace; color:var(--admin-text-main); white-space:nowrap;">${p.sku}</strong></td>
          <td>
            <div style="font-weight:700; color:var(--admin-text-main); max-width:265px; line-height:1.35;">${escapeHtml(p.name)}</div>
            <div style="font-size:11px; color:var(--admin-text-muted); margin-top:2px; display:flex; align-items:center; flex-wrap:wrap; gap:5px;">
              <span>${p.editionNote ? escapeHtml(p.editionNote) : t('standard_edition', 'Bản tiêu chuẩn')}</span>
              ${hotLowAlert}
            </div>
          </td>
          <td>
            <div style="font-weight:600; color:var(--admin-text-main); font-size:12.5px;">${escapeHtml(p.category.name)}</div>
            <div style="font-size:11px; color:var(--admin-text-muted);">${escapeHtml(p.brand)} (${p.scale})</div>
          </td>
          <td>
            <div style="font-size:11.5px; line-height:1.45;">
              ${boxPriceRow}
              ${cardPriceRow}
            </div>
            ${discountPct > 0
              ? `<div style="margin-top:3px;"><span class="prod-discount-pill"><i class="fa-solid fa-tag"></i> ${isEn ? 'Sale' : 'Đang giảm'} -${discountPct}%</span></div>`
              : `<div style="font-size:10.5px; color:#059669; font-weight:700; margin-top:2px; white-space:nowrap;">${isEn ? 'MSRP (0%)' : 'Giá niêm yết (0%)'}</div>`}
          </td>
          <td>
            <div style="margin-bottom:4px;">${stockBadge}</div>
            <div class="prod-quick-stock-wrap">${boxCtrl}${cardCtrl}</div>
          </td>
          <td>${statusBadge}</td>
          <td><div style="display:flex; flex-wrap:wrap; gap:4px;">${tags.join(' ')}</div></td>
          <td style="text-align:right; white-space:nowrap;">
            ${(p.status === 'pre_order' || p.Status === 'pre_order') ? `
              <button class="btn-admin btn-admin-outline" style="padding:4px 7px; font-size:11px; color:#d97706; border-color:#f59e0b; background:#fffbeb;" onclick="convertPreOrderProductToInStock(${p.id})" title="${isEn ? 'Mark stock arrived: convert to In Stock' : 'Báo hàng về kho: Đổi sang hàng thường có sẵn'}">
                <i class="fa-solid fa-boxes-packing"></i> ${t('btn_preorder_arrived', 'Về kho')}
              </button>
            ` : ''}
            <button class="btn-admin btn-admin-outline" style="padding:4px 7px; font-size:11.5px; color:${isProdActive ? '#64748b' : '#059669'};" onclick="toggleProductQuickActive(${p.id}, ${!isProdActive})" title="${isProdActive ? 'Ẩn khỏi Storefront' : 'Hiện lại trên Storefront'}">
              <i class="fa-solid ${isProdActive ? 'fa-eye-slash' : 'fa-eye'}"></i>
            </button>
            <button class="btn-admin btn-admin-outline" style="padding:4px 7px; font-size:11.5px;" onclick="openEditProductModal(${p.id})" title="${t('btn_edit', 'Chỉnh sửa')}">
              <i class="fa-solid fa-pen-to-square"></i>
            </button>
            <button class="btn-admin btn-admin-outline" style="padding:4px 7px; font-size:11.5px; color:#2563eb;" onclick="cloneProduct(${p.id})" title="${isEn ? 'Clone model' : 'Nhân bản'}">
              <i class="fa-solid fa-copy"></i>
            </button>
            <button class="btn-admin btn-admin-outline" style="padding:4px 7px; font-size:11.5px; color:#dc2626;" onclick="deleteProduct(${p.id})" title="${t('btn_delete', 'Xóa hoặc ẩn')}">
              <i class="fa-solid fa-trash-can"></i>
            </button>
          </td>
        </tr>
      `;
    }).join('');
  }

  function renderProductsPagination(pagination) {
    const container = document.getElementById('productsPagination');
    if (!container || !pagination) return;
    const isEn = (localStorage.getItem('minigt_lang') || 'vi') === 'en';

    const { page, totalPages, total } = pagination;
    if (totalPages <= 1) {
      container.innerHTML = `<span style="font-size:12px; color:#64748b;">${isEn ? `Showing all <strong>${total}</strong> models` : `Hiển thị tất cả <strong>${total}</strong> mô hình`}</span>`;
      return;
    }

    container.innerHTML = `
      <div style="display:flex; justify-content:space-between; align-items:center; width:100%; padding-top:12px;">
        <span style="font-size:12.5px; color:#64748b;">${isEn ? `Page <strong>${page}</strong> / <strong>${totalPages}</strong> (Total: <strong>${total}</strong> models)` : `Trang <strong>${page}</strong> / <strong>${totalPages}</strong> (Tổng số: <strong>${total}</strong> mô hình)`}</span>
        <div style="display:flex; gap:6px;">
          <button class="btn-admin btn-admin-outline" style="padding:4px 10px;" ${page <= 1 ? 'disabled' : ''} onclick="goToProductPage(${page - 1})">
            ${isEn ? '◀ Prev' : '◀ Trước'}
          </button>
          <button class="btn-admin btn-admin-outline" style="padding:4px 10px;" ${page >= totalPages ? 'disabled' : ''} onclick="goToProductPage(${page + 1})">
            ${isEn ? 'Next ▶' : 'Sau ▶'}
          </button>
        </div>
      </div>
    `;
  }

  function goToProductPage(p) {
    productFilter.page = p;
    loadProducts();
  }

  // =====================================================================
  // QUẢN LÝ DANH MỤC ĐỘNG & TẠO DANH MỤC MỚI INLINE
  // =====================================================================
  let cachedCategories = [];

  async function loadCategories() {
    try {
      const res = await api.get('/api/categories');
      if (res && res.success && Array.isArray(res.data)) {
        cachedCategories = res.data;
        renderCategoryOptions(cachedCategories);
      }
    } catch (e) {
      console.warn('Không thể tải danh mục từ API:', e);
    }
  }

  function renderCategoryOptions(categories) {
    if (!Array.isArray(categories) || !categories.length) return;

    // 1. Dropdown trong Modal Thêm/Sửa sản phẩm
    const prodCatSelect = document.getElementById('prodCategory');
    if (prodCatSelect) {
      const currentVal = prodCatSelect.value;
      prodCatSelect.innerHTML = categories.map(c => `
        <option value="${c.id || c.CategoryId}">${escapeHtml(c.name || c.Name)}</option>
      `).join('');
      if (currentVal && categories.some(c => String(c.id || c.CategoryId) === String(currentVal))) {
        prodCatSelect.value = currentVal;
      }
    }

    // 2. Dropdown bộ lọc Danh mục trên thanh Toolbar bảng sản phẩm
    const filterSelect = document.getElementById('prodCategoryFilter');
    if (filterSelect) {
      const currentFilterVal = filterSelect.value;
      filterSelect.innerHTML = `
        <option value="all" data-i18n="filter_all_categories">${escapeHtml(t('filter_all_categories', 'Tất cả danh mục'))}</option>
        ${categories.map(c => `<option value="${escapeHtml(c.slug || c.Slug)}">${escapeHtml(c.name || c.Name)}</option>`).join('')}
      `;
      if (currentFilterVal) filterSelect.value = currentFilterVal;
    }
  }

  function toggleAddCategoryInline(forceOpen) {
    const wrap = document.getElementById('newCategoryInlineWrap');
    if (!wrap) return;
    const shouldOpen = (forceOpen !== undefined) ? forceOpen : (wrap.style.display === 'none' || !wrap.style.display);
    wrap.style.display = shouldOpen ? 'block' : 'none';
    if (shouldOpen) {
      const nameInput = document.getElementById('newCategoryNameInput');
      if (nameInput) {
        nameInput.value = '';
        setTimeout(() => nameInput.focus(), 50);
      }
      const slugInput = document.getElementById('newCategorySlugInput');
      if (slugInput) slugInput.value = '';
    }
  }

  async function submitNewCategoryInline() {
    const nameInput = document.getElementById('newCategoryNameInput');
    const slugInput = document.getElementById('newCategorySlugInput');
    const name = nameInput?.value.trim();
    if (!name) {
      adminToast('Vui lòng nhập tên danh mục mới!', 'error');
      nameInput?.focus();
      return;
    }
    const cleanSlug = (slugInput?.value.trim()) || name.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[đĐ]/g, 'd').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');

    try {
      const res = await api.post('/api/admin/categories', {
        name,
        slug: cleanSlug
      });

      if (res && res.success) {
        adminToast(`Đã thêm danh mục "${name}" thành công!`, 'success');
        const newCat = res.data || { id: Date.now(), name, slug: cleanSlug };
        if (!cachedCategories.some(c => (c.slug || c.Slug) === cleanSlug || (c.id && c.id == newCat.id))) {
          cachedCategories.push(newCat);
        }
        renderCategoryOptions(cachedCategories);

        const prodCatSelect = document.getElementById('prodCategory');
        if (prodCatSelect) {
          prodCatSelect.value = String(newCat.id || newCat.CategoryId);
        }
        toggleAddCategoryInline(false);
      } else {
        adminToast(res.message || 'Lỗi thêm danh mục', 'error');
      }
    } catch (err) {
      adminToast('Không thể thêm danh mục: ' + err.message, 'error');
    }
  }

  // =====================================================================
  // LIÊN KẾT TỰ ĐỘNG 2 CHIỀU % CỌC & SỐ TIỀN VNĐ PRE-ORDER
  // =====================================================================
  function getEffectiveDiscountedPrice() {
    const packType = document.getElementById('prodPackagingType')?.value || 'both';
    const priceBox = parseFloat(document.getElementById('prodPriceBox')?.value) || 0;
    const priceCard = parseFloat(document.getElementById('prodPriceCard')?.value) || 0;
    const isDiscount = (typeof productDiscountMode !== 'undefined' && productDiscountMode === 'sale');
    const discountPercent = isDiscount ? Math.max(0, Math.min(80, parseInt(document.getElementById('prodDiscountPercent')?.value, 10) || 0)) : 0;

    const finalPriceBox = discountPercent > 0 ? Math.round((priceBox * (100 - discountPercent) / 100) / 1000) * 1000 : priceBox;
    const finalPriceCard = discountPercent > 0 ? Math.round((priceCard * (100 - discountPercent) / 100) / 1000) * 1000 : priceCard;

    return packType === 'card_only' ? (finalPriceCard > 0 ? finalPriceCard : finalPriceBox) : (finalPriceBox > 0 ? finalPriceBox : finalPriceCard);
  }

  function handleProductStatusChange() {
    const status = document.getElementById('prodStatus')?.value;
    const preOrderCard = document.getElementById('preOrderConfigCard');
    if (!preOrderCard) return;

    const pctInput = document.getElementById('prodDepositPercent');
    const amtInput = document.getElementById('prodDepositAmount');
    const monthInput = document.getElementById('prodExpectedMonth');
    const yearInput = document.getElementById('prodExpectedYear');
    const legacyInput = document.getElementById('prodDeposit');

    if (status === 'pre_order') {
      preOrderCard.style.display = 'block';
      if (pctInput) {
        pctInput.disabled = false;
        let val = parseInt(pctInput.value, 10);
        if (isNaN(val) || val < 10 || val > 100) {
          pctInput.value = 30;
        }
      }
      if (amtInput) amtInput.disabled = false;
      if (monthInput) monthInput.disabled = false;
      if (yearInput) yearInput.disabled = false;
      updateExpectedDeliveryString();
      syncDepositPercentToAmount();
    } else {
      preOrderCard.style.display = 'none';
      if (pctInput) {
        pctInput.value = 0;
        pctInput.disabled = true;
      }
      if (amtInput) {
        amtInput.value = 0;
        amtInput.disabled = true;
      }
      if (monthInput) monthInput.disabled = true;
      if (yearInput) yearInput.disabled = true;
      if (legacyInput) legacyInput.value = 0;
    }
  }

  function updateExpectedDeliveryString() {
    const month = document.getElementById('prodExpectedMonth')?.value || '11';
    const year = document.getElementById('prodExpectedYear')?.value || '2026';
    const str = `Tháng ${String(month).padStart(2, '0')}/${year} (Có thể trễ hơn dự kiến)`;
    const hidden = document.getElementById('prodExpectedDelivery');
    const preview = document.getElementById('lblExpectedDeliveryPreview');
    if (hidden) hidden.value = str;
    if (preview) preview.textContent = str;
  }

  function setDepositPercentPreset(pct) {
    const pctInput = document.getElementById('prodDepositPercent');
    if (pctInput) {
      pctInput.value = Math.min(100, Math.max(10, pct));
      syncDepositPercentToAmount();
    }
  }

  function syncDepositPercentToAmount() {
    const pctInput = document.getElementById('prodDepositPercent');
    if (!pctInput) return;
    let pct = parseInt(pctInput.value, 10);
    if (isNaN(pct) || pct < 10) pct = 10;
    if (pct > 100) pct = 100;
    pctInput.value = pct;

    const basePrice = getEffectiveDiscountedPrice();
    const depAmt = basePrice > 0 ? Math.round((basePrice * (pct / 100)) / 1000) * 1000 : 0;

    const amtInput = document.getElementById('prodDepositAmount');
    if (amtInput) amtInput.value = depAmt;

    const legacyInput = document.getElementById('prodDeposit');
    if (legacyInput) legacyInput.value = depAmt;
  }

  function syncDepositAmountToPercent() {
    const amtInput = document.getElementById('prodDepositAmount');
    if (!amtInput) return;
    const basePrice = getEffectiveDiscountedPrice();
    let amt = parseFloat(amtInput.value) || 0;

    if (basePrice > 0) {
      if (amt > basePrice) {
        amt = basePrice;
        amtInput.value = amt;
      }
      if (amt < 0) {
        amt = 0;
        amtInput.value = 0;
      }
      const pct = Math.min(100, Math.max(10, Math.round((amt / basePrice) * 100)));
      const pctInput = document.getElementById('prodDepositPercent');
      if (pctInput) pctInput.value = pct;
    }

    const legacyInput = document.getElementById('prodDeposit');
    if (legacyInput) legacyInput.value = amt;
  }

  const ADMIN_BRAND_LOGO_SVGS = {
    f1: { label: 'F1 Formula 1', svg: '<svg width="26" height="12" viewBox="0 0 60 24" fill="none"><path d="M4 20L16 6h28l-6 6H20l-6 8H4z" fill="#e10600"/><path d="M44 6h12L46 20h-9l7-14z" fill="#e10600"/></svg>' },
    lbwk: { label: 'LBWK', svg: '<svg width="30" height="12" viewBox="0 0 68 20"><rect width="68" height="20" rx="4" fill="#0f172a"/><text x="34" y="14" text-anchor="middle" fill="#fde047" font-size="11" font-weight="900" font-family="Inter,sans-serif">LB★WK</text></svg>' },
    imsa: { label: 'IMSA GT3', svg: '<svg width="30" height="12" viewBox="0 0 68 20"><rect width="68" height="20" rx="4" fill="#059669"/><text x="34" y="14" text-anchor="middle" fill="#ffffff" font-size="10.5" font-weight="900" font-family="Inter,sans-serif">IMSA</text></svg>' },
    porsche: { label: 'Porsche', svg: '<svg width="16" height="18" viewBox="0 0 24 28"><path d="M3 2h18v14c0 6-9 10-9 10S3 22 3 16V2z" fill="#f59e0b" stroke="#0f172a" stroke-width="2"/><path d="M12 2v24M3 13h18" stroke="#dc2626" stroke-width="2.2"/></svg>' },
    poprace: { label: 'Pop Race', svg: '<svg width="32" height="12" viewBox="0 0 74 20"><rect width="74" height="20" rx="4" fill="#dc2626"/><text x="37" y="14" text-anchor="middle" fill="#ffffff" font-size="10" font-weight="900" font-family="Inter,sans-serif">POPRACE</text></svg>' },
    fast_furious: { label: 'Fast & Furious', svg: '<svg width="28" height="12" viewBox="0 0 64 20"><rect width="64" height="20" rx="4" fill="#1e293b"/><text x="32" y="14" text-anchor="middle" fill="#38bdf8" font-size="10.5" font-weight="900" font-family="Inter,sans-serif">F&amp;F</text></svg>' }
  };

  let prodSpecRowsState = [];
  let adminLivePreviewPack = 'box';

  const CUSTOM_RIBBON_PRESETS_KEY = 'minigt_custom_ribbon_presets_v1';
  let serverRibbonPresets = null;
  let serverRibbonLogos = null;
  let ribbonAssetsFetchPromise = null;

  function clampAngle(val, fallback = 0) {
    const n = Number(val);
    return Number.isFinite(n) ? Math.max(-90, Math.min(90, Math.round(n))) : fallback;
  }

  function clampImgScale(val, fallback = 100) {
    const n = Number(val);
    return Number.isFinite(n) && n > 0 ? Math.max(60, Math.min(180, Math.round(n))) : fallback;
  }

  function parseRibbonLogoConfig(raw) {
    const s = String(raw || '').trim();
    if (!s) return null;
    if (s.startsWith('{')) {
      try {
        const obj = JSON.parse(s);
        const src = String(obj.src || obj.key || '').trim();
        if (!src) return null;
        const orient = obj.orient === 'diagonal' ? 'diagonal' : 'horizontal';
        const rot = obj.rot !== undefined ? clampAngle(obj.rot, orient === 'diagonal' ? 45 : 0) : (orient === 'diagonal' ? 45 : 0);
        return {
          src,
          w: Math.min(160, Math.max(16, parseInt(obj.w, 10) || 64)),
          h: Math.min(90, Math.max(12, parseInt(obj.h, 10) || 24)),
          orient,
          rot
        };
      } catch (_) {}
    }
    return { src: s, w: 64, h: 24, orient: 'horizontal', rot: 0 };
  }

  function serializeRibbonLogoConfig() {
    const src = document.getElementById('prodBrandLogoKey')?.value.trim() || '';
    if (!src) return '';
    const w = Math.min(160, Math.max(16, parseInt(document.getElementById('prodLogoWidth')?.value, 10) || 64));
    const h = Math.min(90, Math.max(12, parseInt(document.getElementById('prodLogoHeight')?.value, 10) || 24));
    const orient = document.getElementById('prodLogoOrient')?.value === 'diagonal' ? 'diagonal' : 'horizontal';
    const rot = clampAngle(document.getElementById('prodLogoRot')?.value, orient === 'diagonal' ? 45 : 0);
    return JSON.stringify({ src, w, h, orient, rot });
  }

  function detectClassicRibbon(name, catSlug = '', editionNote = '') {
    const slug = String(catSlug || '').toLowerCase();
    const rawName = (String(name || '') + ' ' + String(editionNote || '')).toLowerCase();
    if (slug === 'liberty-walk' || rawName.includes('lb') || rawName.includes('liberty') || rawName.includes('lbwk')) {
      return { text: 'LB★WORKS', type: 'lbwk' };
    }
    if (slug === 'gt-racing' || slug === 'gt3' || rawName.includes('gt3') || rawName.includes('rexy') || rawName.includes('roxy') || rawName.includes('skeleton') || rawName.includes('imsa')) {
      return { text: 'GT3 IMSA', type: 'gt3' };
    }
    if (slug === 'f1-racing' || slug === 'f1' || rawName.includes('f1') || rawName.includes('red bull') || rawName.includes('amr24')) {
      return { text: 'F1 RACING', type: 'f1' };
    }
    if (slug === 'box-sets' || rawName.includes('box set') || rawName.includes('set 4') || rawName.includes('combo')) {
      return { text: 'BOX SET', type: 'set' };
    }
    if (rawName.includes('chase') || rawName.includes('secret')) {
      return { text: 'CHASE 1/24', type: 'chase' };
    }
    return null;
  }

  function getSelectedCategorySlugForAdminForm() {
    const catId = document.getElementById('prodCategory')?.value;
    if (!catId || !Array.isArray(cachedCategories)) return '';
    const match = cachedCategories.find(c => String(c.CategoryId ?? c.categoryId ?? c.id ?? '') === String(catId));
    return match ? String(match.Slug || match.slug || '') : '';
  }

  function loadCustomRibbonPresets() {
    if (Array.isArray(serverRibbonPresets)) return serverRibbonPresets;
    try {
      const arr = JSON.parse(localStorage.getItem(CUSTOM_RIBBON_PRESETS_KEY) || '[]');
      return Array.isArray(arr) ? arr.filter(x => x && x.label) : [];
    } catch (_) {
      return [];
    }
  }

  function loadCustomRibbonLogos() {
    return Array.isArray(serverRibbonLogos) ? serverRibbonLogos : [];
  }

  async function fetchRibbonAssetsFromServer(force = false) {
    if (!force && ribbonAssetsFetchPromise) return ribbonAssetsFetchPromise;
    ribbonAssetsFetchPromise = (async () => {
      try {
        const res = await api.get('/api/admin/ribbon-presets');
        if (res && res.success && res.data) {
          serverRibbonPresets = Array.isArray(res.data.custom_ribbon_presets) ? res.data.custom_ribbon_presets : [];
          serverRibbonLogos = Array.isArray(res.data.custom_ribbon_logos) ? res.data.custom_ribbon_logos : [];
          try { localStorage.setItem(CUSTOM_RIBBON_PRESETS_KEY, JSON.stringify(serverRibbonPresets)); } catch (_) {}
          renderSavedRibbonPresets();
          renderSavedRibbonLogos();
        }
      } catch (_) {}
      finally { ribbonAssetsFetchPromise = null; }
    })();
    return ribbonAssetsFetchPromise;
  }

  async function persistRibbonAssetsToServer(patch) {
    try {
      const res = await api.put('/api/admin/ribbon-presets', patch);
      if (res && res.success && res.data) {
        if (Array.isArray(res.data.custom_ribbon_presets)) {
          serverRibbonPresets = res.data.custom_ribbon_presets;
          try { localStorage.setItem(CUSTOM_RIBBON_PRESETS_KEY, JSON.stringify(serverRibbonPresets)); } catch (_) {}
        }
        if (Array.isArray(res.data.custom_ribbon_logos)) {
          serverRibbonLogos = res.data.custom_ribbon_logos;
        }
        return true;
      }
    } catch (err) {
      adminToast('Lỗi đồng bộ mẫu lên máy chủ: ' + (err.message || ''), 'error');
    }
    return false;
  }

  function renderSavedRibbonPresets() {
    const mount = document.getElementById('adminSavedRibbonPresets');
    if (!mount) return;
    const list = loadCustomRibbonPresets();
    if (!list.length) {
      mount.innerHTML = '<span style="font-size:11.5px; color:#64748b;">Chưa có mẫu Ribbon tự tạo nào trên máy chủ. Nhập chữ + chọn màu + góc xoay rồi nhấn "Lưu mẫu".</span>';
      return;
    }
    mount.innerHTML = list.map((it, idx) => `
      <span class="saved-ribbon-chip" style="background:${escapeHtml(it.color || '#e10600')};" onclick="applySavedRibbonPreset(${idx})" title="Dùng mẫu này (${clampAngle(it.rot, 45)}°)">
        <span>${escapeHtml(it.label)} <small style="opacity:.85;">(${clampAngle(it.rot, 45)}°)</small></span>
        <button type="button" class="saved-ribbon-del" onclick="event.stopPropagation(); deleteCustomRibbonPreset(${idx})" title="Xóa mẫu">×</button>
      </span>
    `).join('');
  }

  function renderSavedRibbonLogos() {
    const mount = document.getElementById('adminSavedRibbonLogos');
    if (!mount) return;
    const list = loadCustomRibbonLogos();
    if (!list.length) {
      mount.innerHTML = '<span style="font-size:11px; color:#64748b;">Logo tải lên sẽ tự lưu vào Settings để đồng bộ giữa mọi máy Admin.</span>';
      return;
    }
    mount.innerHTML = list.map((it, idx) => `
      <span class="saved-logo-chip" onclick="applySavedRibbonLogo(${idx})" title="Dùng logo này (${it.w}x${it.h}px, ${clampAngle(it.rot, 0)}°)">
        <img src="${escapeHtml(resolveAdminImageUrl(it.url))}" alt="logo" onerror="this.style.display='none'">
        <span>${escapeHtml(it.label || 'Logo')}</span>
        <button type="button" class="saved-ribbon-del" style="color:#64748b;" onclick="event.stopPropagation(); deleteSavedRibbonLogo(${idx})" title="Xóa logo đã lưu">×</button>
      </span>
    `).join('');
  }

  async function saveCustomRibbonPreset() {
    const label = document.getElementById('prodRibbonLabel')?.value.trim() || '';
    const color = document.getElementById('prodRibbonColor')?.value || '#e10600';
    const rot = clampAngle(document.getElementById('prodRibbonRot')?.value, 45);
    if (!label) {
      adminToast('Vui lòng nhập từ/chữ trên Ribbon trước khi lưu mẫu.', 'warning');
      return;
    }
    const list = [...loadCustomRibbonPresets()];
    const existIdx = list.findIndex(x => String(x.label).toLowerCase() === label.toLowerCase());
    if (existIdx >= 0) {
      list[existIdx] = { label, color, rot };
    } else {
      list.push({ label, color, rot });
    }
    serverRibbonPresets = list;
    renderSavedRibbonPresets();
    const okSync = await persistRibbonAssetsToServer({ custom_ribbon_presets: list });
    renderSavedRibbonPresets();
    adminToast(okSync ? `Đã lưu & đồng bộ mẫu Ribbon "${label}" (${rot}°) lên máy chủ!` : `Đã lưu tạm mẫu "${label}" trên máy này.`, okSync ? 'success' : 'warning');
  }
  window.saveCustomRibbonPreset = saveCustomRibbonPreset;

  function applySavedRibbonPreset(idx) {
    const list = loadCustomRibbonPresets();
    const it = list[idx];
    if (!it) return;
    const lEl = document.getElementById('prodRibbonLabel');
    const cEl = document.getElementById('prodRibbonColor');
    if (lEl) lEl.value = it.label || '';
    if (cEl && it.color) cEl.value = it.color;
    syncProdRibbonRot(clampAngle(it.rot, 45));
  }
  window.applySavedRibbonPreset = applySavedRibbonPreset;

  async function deleteCustomRibbonPreset(idx) {
    const list = [...loadCustomRibbonPresets()];
    list.splice(idx, 1);
    serverRibbonPresets = list;
    renderSavedRibbonPresets();
    await persistRibbonAssetsToServer({ custom_ribbon_presets: list });
    renderSavedRibbonPresets();
  }
  window.deleteCustomRibbonPreset = deleteCustomRibbonPreset;

  async function saveCurrentCustomLogoToServer(explicitUrl = '', explicitLabel = '') {
    const url = String(explicitUrl || document.getElementById('prodBrandLogoKey')?.value || '').trim();
    if (!url || ADMIN_BRAND_LOGO_SVGS[url]) {
      if (!explicitUrl) adminToast('Vui lòng tải logo mới hoặc dán URL logo tùy chỉnh để lưu.', 'warning');
      return;
    }
    const w = Math.min(160, Math.max(16, parseInt(document.getElementById('prodLogoWidth')?.value, 10) || 64));
    const h = Math.min(90, Math.max(12, parseInt(document.getElementById('prodLogoHeight')?.value, 10) || 24));
    const orient = document.getElementById('prodLogoOrient')?.value === 'diagonal' ? 'diagonal' : 'horizontal';
    const rot = clampAngle(document.getElementById('prodLogoRot')?.value, orient === 'diagonal' ? 45 : 0);
    const label = String(explicitLabel || url.split('/').pop()?.replace(/\?.*$/, '') || 'Logo tùy chỉnh').slice(0, 32);
    const list = [...loadCustomRibbonLogos()];
    const existIdx = list.findIndex(x => String(x.url) === url);
    if (existIdx >= 0) {
      list[existIdx] = { url, label, w, h, orient, rot };
    } else {
      list.unshift({ url, label, w, h, orient, rot });
    }
    serverRibbonLogos = list.slice(0, 50);
    renderSavedRibbonLogos();
    const okSync = await persistRibbonAssetsToServer({ custom_ribbon_logos: serverRibbonLogos });
    renderSavedRibbonLogos();
    if (okSync) adminToast(`Đã lưu & đồng bộ logo "${label}" lên máy chủ!`, 'success');
  }
  window.saveCurrentCustomLogoToServer = saveCurrentCustomLogoToServer;

  function applySavedRibbonLogo(idx) {
    const it = loadCustomRibbonLogos()[idx];
    if (!it) return;
    renderBrandLogoPicker(it.url);
    if (document.getElementById('prodLogoWidth')) document.getElementById('prodLogoWidth').value = String(it.w || 64);
    if (document.getElementById('prodLogoHeight')) document.getElementById('prodLogoHeight').value = String(it.h || 24);
    setProdLogoOrient(it.orient || 'horizontal', false);
    syncProdLogoRot(clampAngle(it.rot, it.orient === 'diagonal' ? 45 : 0));
  }
  window.applySavedRibbonLogo = applySavedRibbonLogo;

  async function deleteSavedRibbonLogo(idx) {
    const list = [...loadCustomRibbonLogos()];
    list.splice(idx, 1);
    serverRibbonLogos = list;
    renderSavedRibbonLogos();
    await persistRibbonAssetsToServer({ custom_ribbon_logos: list });
    renderSavedRibbonLogos();
  }
  window.deleteSavedRibbonLogo = deleteSavedRibbonLogo;

  function syncProdRibbonRot(val) {
    const deg = clampAngle(val, 45);
    const rEl = document.getElementById('prodRibbonRotRange');
    const nEl = document.getElementById('prodRibbonRot');
    if (rEl) rEl.value = String(deg);
    if (nEl) nEl.value = String(deg);
    document.getElementById('ribbonOrientHorizontalBtn')?.classList.toggle('active', deg === 0);
    document.getElementById('ribbonOrientDiagonalBtn')?.classList.toggle('active', deg === 45);
    updateAdminProductLivePreview();
  }
  window.syncProdRibbonRot = syncProdRibbonRot;

  function setProdRibbonOrient(orient) {
    syncProdRibbonRot(orient === 'horizontal' ? 0 : 45);
  }
  window.setProdRibbonOrient = setProdRibbonOrient;

  function syncProdLogoRot(val) {
    const deg = clampAngle(val, 0);
    const rEl = document.getElementById('prodLogoRotRange');
    const nEl = document.getElementById('prodLogoRot');
    if (rEl) rEl.value = String(deg);
    if (nEl) nEl.value = String(deg);
    const oEl = document.getElementById('prodLogoOrient');
    if (oEl) oEl.value = deg === 0 ? 'horizontal' : 'diagonal';
    document.getElementById('logoOrientHorizontalBtn')?.classList.toggle('active', deg === 0);
    document.getElementById('logoOrientDiagonalBtn')?.classList.toggle('active', deg !== 0);
    updateAdminProductLivePreview();
  }
  window.syncProdLogoRot = syncProdLogoRot;

  function syncProdImgScale(kind, val) {
    const pct = clampImgScale(val, 100);
    const rangeId = kind === 'card' ? 'prodCardImgScaleRange' : 'prodBoxImgScaleRange';
    const numId = kind === 'card' ? 'prodCardImgScale' : 'prodBoxImgScale';
    const rEl = document.getElementById(rangeId);
    const nEl = document.getElementById(numId);
    if (rEl) rEl.value = String(pct);
    if (nEl) nEl.value = String(pct);
    updateAdminProductLivePreview();
  }
  window.syncProdImgScale = syncProdImgScale;

  function resetProdImgScales() {
    syncProdImgScale('box', 100);
    syncProdImgScale('card', 100);
  }
  window.resetProdImgScales = resetProdImgScales;

  function setProdRibbonMode(mode) {
    const m = ['auto', 'custom', 'logo'].includes(mode) ? mode : 'auto';
    const hidden = document.getElementById('prodRibbonMode');
    if (hidden) hidden.value = m;
    document.getElementById('ribbonModeBtnAuto')?.classList.toggle('active', m === 'auto');
    document.getElementById('ribbonModeBtnCustom')?.classList.toggle('active', m === 'custom');
    document.getElementById('ribbonModeBtnLogo')?.classList.toggle('active', m === 'logo');
    const pAuto = document.getElementById('ribbonPaneAuto');
    const pCustom = document.getElementById('ribbonPaneCustom');
    const pLogo = document.getElementById('ribbonPaneLogo');
    if (pAuto) pAuto.style.display = m === 'auto' ? '' : 'none';
    if (pCustom) pCustom.style.display = m === 'custom' ? '' : 'none';
    if (pLogo) pLogo.style.display = m === 'logo' ? '' : 'none';
    if (m === 'custom') { renderSavedRibbonPresets(); fetchRibbonAssetsFromServer(); }
    if (m === 'logo') { renderSavedRibbonLogos(); fetchRibbonAssetsFromServer(); }
    updateAdminProductLivePreview();
  }
  window.setProdRibbonMode = setProdRibbonMode;

  function setProdLogoOrient(orient, updateRot = true) {
    const o = orient === 'diagonal' ? 'diagonal' : 'horizontal';
    const hidden = document.getElementById('prodLogoOrient');
    if (hidden) hidden.value = o;
    document.getElementById('logoOrientHorizontalBtn')?.classList.toggle('active', o === 'horizontal');
    document.getElementById('logoOrientDiagonalBtn')?.classList.toggle('active', o === 'diagonal');
    if (updateRot) {
      syncProdLogoRot(o === 'diagonal' ? 45 : 0);
      return;
    }
    updateAdminProductLivePreview();
  }
  window.setProdLogoOrient = setProdLogoOrient;

  function renderAdminBrandLogoBadge(logoKey) {
    const k = String(logoKey || '').trim();
    if (!k) return '';
    if (ADMIN_BRAND_LOGO_SVGS[k]) return ADMIN_BRAND_LOGO_SVGS[k].svg;
    return `<img src="${escapeHtml(resolveAdminImageUrl(k))}" alt="Logo" onerror="this.style.display='none'">`;
  }

  function renderBrandLogoPicker(selectedKey = '') {
    const mount = document.getElementById('prodBrandLogoPickerGrid');
    const hidden = document.getElementById('prodBrandLogoKey');
    const urlInput = document.getElementById('prodBrandLogoUrl');
    const val = String(selectedKey || '').trim();
    if (hidden) hidden.value = val;
    if (urlInput) urlInput.value = (val && !ADMIN_BRAND_LOGO_SVGS[val]) ? val : '';
    if (!mount) return;
    const opts = [
      { key: '', label: 'Không gắn', svg: '' },
      ...Object.entries(ADMIN_BRAND_LOGO_SVGS).map(([k, v]) => ({ key: k, label: v.label, svg: v.svg }))
    ];
    mount.innerHTML = opts.map(o => `
      <button type="button" class="admin-logo-opt-btn ${val === o.key ? 'active' : ''}" onclick="selectProdBrandLogo('${escapeHtml(o.key)}')">
        ${o.svg}<span>${escapeHtml(o.label)}</span>
      </button>
    `).join('');
  }

  function selectProdBrandLogo(key) {
    renderBrandLogoPicker(key);
    updateAdminProductLivePreview();
  }
  window.selectProdBrandLogo = selectProdBrandLogo;

  function syncCustomBrandLogoUrl(url) {
    const clean = String(url || '').trim();
    const hidden = document.getElementById('prodBrandLogoKey');
    if (hidden) hidden.value = clean;
    document.querySelectorAll('#prodBrandLogoPickerGrid .admin-logo-opt-btn').forEach(b => b.classList.remove('active'));
    updateAdminProductLivePreview();
  }
  window.syncCustomBrandLogoUrl = syncCustomBrandLogoUrl;

  async function handleProdBrandLogoUpload(inputEl) {
    const file = inputEl?.files?.[0];
    if (!file) return;
    try {
      const base64 = await prepareImagePayloadForUpload(file, 600, 0.88);
      const res = await api.post('/api/admin/upload-product-image', { filename: `logo_${file.name}`, data: base64 });
      const url = res?.success && res.data?.url ? String(res.data.url).trim() : '';
      if (!url || url.startsWith('data:')) throw new Error(res?.message || 'Upload failed');
      renderBrandLogoPicker(url);
      updateAdminProductLivePreview();
      await saveCurrentCustomLogoToServer(url, file.name.replace(/\.[^.]+$/, ''));
      adminToast('Đã tải & lưu logo lên máy chủ thành công!', 'success');
    } catch (err) {
      adminToast('Lỗi tải logo: ' + err.message, 'error');
    } finally {
      inputEl.value = '';
    }
  }
  window.handleProdBrandLogoUpload = handleProdBrandLogoUpload;

  function setProdRibbonPreset(label, color) {
    const lEl = document.getElementById('prodRibbonLabel');
    const cEl = document.getElementById('prodRibbonColor');
    if (lEl) lEl.value = label || '';
    if (cEl && color) cEl.value = color;
    updateAdminProductLivePreview();
  }
  window.setProdRibbonPreset = setProdRibbonPreset;

  function buildStandardProductDescTemplate(useCurrentInputs = true) {
    const rawCar = useCurrentInputs ? (document.getElementById('prodCarNumber')?.value.trim() || '') : '';
    const rawName = useCurrentInputs ? (document.getElementById('prodName')?.value.trim() || '') : '';
    const rawSku = useCurrentInputs ? (document.getElementById('prodSku')?.value.trim() || '') : '';
    const rawBrand = useCurrentInputs ? (document.getElementById('prodBrand')?.value.trim() || '') : '';
    const brandName = (rawBrand && rawBrand !== 'custom')
      ? rawBrand
      : (useCurrentInputs ? (document.getElementById('prodBrandCustom')?.value.trim() || 'MINI GT') : 'MINI GT');
    const rawScale = useCurrentInputs ? (document.getElementById('prodScale')?.value.trim() || '1:64') : '1:64';

    const carNumText = rawCar || '...';
    const nameText = rawName || '...';
    const skuText = rawSku || 'MGT...';
    const brandLine = brandName === 'MINI GT' ? 'MINI GT (TSM Model)' : brandName;

    return [
      `MINI GT #${carNumText} là mẫu xe mô hình tỷ lệ ${rawScale} mang tên ${nameText} (mã sản phẩm ${skuText}).`,
      `- Hãng sản xuất: ${brandLine}`,
      `- Tỷ lệ: ${rawScale}`,
      `- Màu sắc: ...`,
      `- Dạng đóng gói: Hộp giấy (Box) hoặc vỉ treo (Blister / Card) tùy đợt phát hành`
    ].join('\n');
  }

  function applyStandardProductDescTemplate(useCurrentInputs = true) {
    const descEl = document.getElementById('prodDesc');
    if (!descEl) return;
    descEl.value = buildStandardProductDescTemplate(useCurrentInputs);
    updateAdminProductLivePreview();
    descEl.focus();
  }
  window.applyStandardProductDescTemplate = applyStandardProductDescTemplate;

  function buildDefaultSpecRows(brandVal = 'MINI GT', scaleVal = '1:64', colorVal = 'Nguyên bản hãng', packType = 'both') {
    return [];
  }

  function renderProdSpecRows() {
    // Đã gộp gọn thông số vào Mô tả chi tiết sản phẩm
  }

  function collectProdSpecAttributes() {
    return [];
  }

  function setAdminLivePreviewPack(pack) {
    adminLivePreviewPack = pack === 'card' ? 'card' : 'box';
    document.getElementById('lpPackBoxBtn')?.classList.toggle('active', adminLivePreviewPack === 'box');
    document.getElementById('lpPackCardBtn')?.classList.toggle('active', adminLivePreviewPack === 'card');
    updateAdminProductLivePreview();
  }
  window.setAdminLivePreviewPack = setAdminLivePreviewPack;

  function updateAdminProductLivePreview() {
    const mount = document.getElementById('adminProductLivePreviewMount');
    if (!mount) return;
    const sku = document.getElementById('prodSku')?.value.trim() || 'MGT01413';
    const carNum = document.getElementById('prodCarNumber')?.value.trim() || sku.replace(/\D/g, '') || '64';
    const name = document.getElementById('prodName')?.value.trim() || 'Tên mô hình xe 1:64';
    const packType = document.getElementById('prodPackagingType')?.value || 'both';
    const status = document.getElementById('prodStatus')?.value || 'in_stock';
    const priceBox = parseFloat(document.getElementById('prodPriceBox')?.value) || 0;
    const priceCard = parseFloat(document.getElementById('prodPriceCard')?.value) || 0;
    const rawPct = parseInt(document.getElementById('prodDiscountPercent')?.value, 10) || 0;
    const pct = (typeof productDiscountMode !== 'undefined' && productDiscountMode === 'sale' && rawPct > 0) ? Math.min(80, rawPct) : 0;

    const useCard = packType === 'card_only' || (packType === 'both' && adminLivePreviewPack === 'card');
    const baseP = useCard ? (priceCard || priceBox) : (priceBox || priceCard);
    const finalP = pct > 0 ? Math.round((baseP * (100 - pct) / 100) / 1000) * 1000 : baseP;
    const activeImg = (currentProductGallery && currentProductGallery[adminGalleryActiveIdx]) || (currentProductGallery && currentProductGallery[0]) || 'image/hero-banner.jpg';
    const ribbonMode = document.getElementById('prodRibbonMode')?.value || 'auto';
    const ribbonText = document.getElementById('prodRibbonLabel')?.value.trim() || '';
    const ribbonColor = document.getElementById('prodRibbonColor')?.value || '#e10600';
    const logoKey = document.getElementById('prodBrandLogoKey')?.value.trim() || '';
    const logoW = Math.min(160, Math.max(16, parseInt(document.getElementById('prodLogoWidth')?.value, 10) || 64));
    const logoH = Math.min(90, Math.max(12, parseInt(document.getElementById('prodLogoHeight')?.value, 10) || 24));
    const logoOrient = document.getElementById('prodLogoOrient')?.value === 'diagonal' ? 'diagonal' : 'horizontal';
    const logoRot = clampAngle(document.getElementById('prodLogoRot')?.value, logoOrient === 'diagonal' ? 45 : 0);
    const ribbonRot = clampAngle(document.getElementById('prodRibbonRot')?.value, 45);
    const boxScale = clampImgScale(document.getElementById('prodBoxImgScale')?.value, 100);
    const cardScale = clampImgScale(document.getElementById('prodCardImgScale')?.value, 100);
    const activeImgScale = useCard ? cardScale : boxScale;
    const editionNote = document.getElementById('prodEdition')?.value.trim() || '';
    const classicTag = detectClassicRibbon(name, getSelectedCategorySlugForAdminForm(), editionNote);

    const autoNoteEl = document.getElementById('prodRibbonAutoDetectedText');
    if (autoNoteEl) {
      autoNoteEl.textContent = classicTag
        ? `Chế độ mặc định (không đổi màu): sản phẩm này đang tự hiển thị "${classicTag.text}".`
        : 'Chế độ mặc định (không đổi màu): sản phẩm này không thuộc nhóm Ribbon tự động.';
    }

    let cornerOverlayHtml = '';
    if (ribbonMode === 'logo' && logoKey) {
      const logoInner = renderAdminBrandLogoBadge(logoKey);
      cornerOverlayHtml = `<span class="lp-ribbon-logo is-${logoRot === 0 ? 'horizontal' : 'diagonal'}" style="width:${logoW}px; height:${logoH}px; transform:rotate(${logoRot}deg);">${logoInner}</span>`;
    } else if (ribbonMode === 'custom' && ribbonText) {
      const isHoriz = ribbonRot === 0;
      const rStyle = isHoriz
        ? `background:${escapeHtml(ribbonColor)}; top:10px; right:10px; width:auto; border-radius:5px; transform:rotate(0deg);`
        : `background:${escapeHtml(ribbonColor)}; transform:rotate(${ribbonRot}deg);`;
      cornerOverlayHtml = `<span class="lp-ribbon" style="${rStyle}">${escapeHtml(ribbonText)}</span>`;
    } else if (classicTag) {
      cornerOverlayHtml = `<span class="lp-ribbon ribbon-${classicTag.type}">${escapeHtml(classicTag.text)}</span>`;
    }

    const tlBadge = status === 'sold_out' ? 'HẾT HÀNG' : (pct > 0 ? `-${pct}%` : (status === 'pre_order' ? 'PRE-ORDER' : 'SẴN HÀNG'));
    mount.innerHTML = `
      <div class="lp-card">
        <div class="lp-img-box">
          <span class="lp-status-tl" style="background:${status === 'pre_order' ? '#7c3aed' : (status === 'sold_out' ? '#64748b' : '#e10600')}">${escapeHtml(tlBadge)}</span>
          ${cornerOverlayHtml}
          <img src="${escapeHtml(resolveAdminImageUrl(activeImg))}" style="transform:scale(${(activeImgScale / 100).toFixed(2)});" onerror="this.onerror=null; this.src='../image/hero-banner.jpg';" alt="Preview">
          <span class="lp-car-pill"><span style="color:#dc2626;">▶</span> ${escapeHtml(carNum)}</span>
          <span class="lp-pack-pill">${useCard ? 'CARD BLISTER' : 'BOX SEAL'}</span>
        </div>
        <div class="lp-body">
          <div class="lp-sku-row">
            <span>#${escapeHtml(sku)}</span>
            <span style="color:${status === 'sold_out' ? '#dc2626' : '#059669'};">${status === 'pre_order' ? 'Pre-Order' : (status === 'sold_out' ? 'Hết hàng' : 'Sẵn hàng')}</span>
          </div>
          <h4 class="lp-title">${escapeHtml(name)}</h4>
          <div class="lp-price-row">
            <span class="lp-price-main">${finalP > 0 ? formatVND(finalP) : '0đ'}</span>
            ${pct > 0 && baseP > finalP ? `<span class="lp-price-old">${formatVND(baseP)}</span>` : ''}
          </div>
        </div>
      </div>
    `;
  }
  window.updateAdminProductLivePreview = updateAdminProductLivePreview;

  function openAddProductModal() {
    const form = document.getElementById('productForm');
    if (form) form.reset();
    document.getElementById('editProductId').value = '';
    document.getElementById('productModalTitle').textContent = t('prod_modal_add_title', 'Thêm Mô Hình Xe Mới');
    const carEl = document.getElementById('prodCarNumber');
    if (carEl) carEl.value = '';

    const catSelect = document.getElementById('prodCategory');
    if (catSelect) catSelect.value = '1';

    const brandEl = document.getElementById('prodBrand');
    if (brandEl) brandEl.value = 'MINI GT';
    handleBrandChange();

    const packEl = document.getElementById('prodPackagingType');
    if (packEl) packEl.value = 'both';
    const boxEl = document.getElementById('prodPriceBox');
    if (boxEl) boxEl.value = '';
    const cardEl = document.getElementById('prodPriceCard');
    if (cardEl) cardEl.value = '';

    const stockBoxEl = document.getElementById('prodStockBox');
    if (stockBoxEl) stockBoxEl.value = '10';
    const stockCardEl = document.getElementById('prodStockCard');
    if (stockCardEl) stockCardEl.value = '10';

    const editionEl = document.getElementById('prodEdition');
    if (editionEl) editionEl.value = '';
    setProdRibbonPreset('', '#e10600');
    syncProdRibbonRot(45);
    renderBrandLogoPicker('');
    if (document.getElementById('prodLogoWidth')) document.getElementById('prodLogoWidth').value = '64';
    if (document.getElementById('prodLogoHeight')) document.getElementById('prodLogoHeight').value = '24';
    setProdLogoOrient('horizontal');
    resetProdImgScales();
    setProdRibbonMode('auto');
    fetchRibbonAssetsFromServer(true);
    prodSpecRowsState = [];
    const descEl = document.getElementById('prodDesc');
    if (descEl) descEl.value = buildStandardProductDescTemplate(false);

    setProductDiscountMode('none');
    handleProductPriceInput();
    handleStockInputs();

    const stEl = document.getElementById('prodStatus');
    if (stEl) stEl.value = 'in_stock';
    const mEl = document.getElementById('prodExpectedMonth');
    const yEl = document.getElementById('prodExpectedYear');
    const dpEl = document.getElementById('prodDepositPercent');
    if (mEl) mEl.value = '11';
    if (yEl) yEl.value = '2026';
    if (dpEl) dpEl.value = '30';
    handleProductStatusChange();

    const fi = document.getElementById('prodImageFileInput');
    if (fi) fi.value = '';
    const imgUrlInput = document.getElementById('prodImageUrlAddInput');
    if (imgUrlInput) imgUrlInput.value = '';
    const presetSelect = document.getElementById('prodImagePresetSelect');
    if (presetSelect) presetSelect.value = '';

    currentProductGallery = [];
    currentProductCardImage = '';
    adminGalleryActiveIdx = 0;
    renderAdminProductGallery();
    setAdminLivePreviewPack('box');
    document.getElementById('productModal').classList.add('active');
  }

  async function openEditProductModal(productId) {
    try {
      const res = await api.get(`/api/admin/products/${productId}`);
      if (!res || !res.success || !res.data) {
        throw new Error(res?.message || 'Không tìm thấy dữ liệu mô hình xe');
      }
      const raw = res.data;
      const p = api.normalizeProductObject ? api.normalizeProductObject(raw) : raw;

      const pid = p.id || p.ProductId || productId;
      document.getElementById('editProductId').value = pid;
      document.getElementById('productModalTitle').textContent = `${t('prod_modal_edit_title', 'Chỉnh Sửa Mô Hình')}: #${p.sku || p.Sku || pid}`;

      document.getElementById('prodSku').value = p.sku || p.Sku || '';
      const carEditEl = document.getElementById('prodCarNumber');
      if (carEditEl) {
        carEditEl.value = p.carNumber || p.CarNumber || ((p.sku || p.Sku) ? String(p.sku || p.Sku).replace(/\D/g, '') : '');
      }
      document.getElementById('prodName').value = p.name || p.Name || '';

      // Xử lý danh mục an toàn 100%
      const catVal = p.category?.id || p.categoryId || p.CategoryId || 1;
      const catSelect = document.getElementById('prodCategory');
      if (catSelect) {
        catSelect.value = String(catVal);
      }

      // Xử lý Thương hiệu
      const brandVal = p.brand || p.Brand || 'MINI GT';
      const brandEl = document.getElementById('prodBrand');
      const customWrapper = document.getElementById('brandCustomWrapper');
      const customInput = document.getElementById('prodBrandCustom');
      const knownBrands = ['MINI GT', 'Pop Race', 'Kaido House', 'TSM-Model', 'Inno64', 'Tarmac Works', 'Hobby Japan', 'Sparky', 'Trends Hobby', 'Hot Wheels Premium'];
      if (knownBrands.includes(brandVal)) {
        if (brandEl) brandEl.value = brandVal;
        if (customWrapper) customWrapper.style.display = 'none';
      } else {
        if (brandEl) brandEl.value = 'custom';
        if (customWrapper) customWrapper.style.display = 'block';
        if (customInput) customInput.value = brandVal;
      }

      document.getElementById('prodScale').value = p.scale || p.Scale || '1:64';

      const packEl = document.getElementById('prodPackagingType');
      if (packEl) packEl.value = p.packagingType || p.PackagingType || 'both';

      const boxPriceVal = p.priceBox ?? p.PriceBox ?? p.price ?? p.Price ?? 380000;
      const boxEl = document.getElementById('prodPriceBox');
      if (boxEl) boxEl.value = boxPriceVal;

      const cardPriceVal = p.priceCard ?? p.PriceCard ?? ((Number(boxPriceVal) || 380000) + 60000);
      const cardEl = document.getElementById('prodPriceCard');
      if (cardEl) cardEl.value = cardPriceVal;

      const discountPct = Number(p.discountPercent ?? p.DiscountPercent ?? 0);
      const pctInput = document.getElementById('prodDiscountPercent');
      if (discountPct > 0) {
        if (pctInput) {
          pctInput.disabled = false;
          pctInput.value = String(discountPct);
        }
        setProductDiscountMode('sale');
      } else {
        if (pctInput) pctInput.value = '0';
        setProductDiscountMode('none');
      }
      handleProductPriceInput();

      const edEl = document.getElementById('prodEdition');
      if (edEl) edEl.value = p.editionNote || p.EditionNote || '';
      document.getElementById('prodStatus').value = p.status || p.Status || 'in_stock';

      // Cấu hình Pre-Order dự kiến hàng về & % cọc
      const expStr = p.expectedDelivery || p.ExpectedDelivery || '';
      if (expStr) {
        const mMatch = expStr.match(/(\d{1,2})\/(\d{4})/);
        if (mMatch) {
          const mVal = parseInt(mMatch[1], 10);
          const yVal = mMatch[2];
          const mEl = document.getElementById('prodExpectedMonth');
          const yEl = document.getElementById('prodExpectedYear');
          if (mEl) mEl.value = String(mVal);
          if (yEl) yEl.value = yVal;
        }
      }
      const isPre = (p.status || p.Status) === 'pre_order';
      const dpInput = document.getElementById('prodDepositPercent');
      if (dpInput) dpInput.value = isPre ? (p.depositPercent ?? p.DepositPercent ?? 30) : 0;
      const amtInput = document.getElementById('prodDepositAmount');
      if (amtInput) amtInput.value = isPre ? (p.depositAmount ?? p.DepositAmount ?? '') : 0;
      const legacyDep = document.getElementById('prodDeposit');
      if (legacyDep) legacyDep.value = isPre ? (p.depositAmount ?? p.DepositAmount ?? 0) : 0;
      handleProductStatusChange();

      // Điền số lượng tồn kho Box & Card thực tế kiểm hàng
      const stockBoxInput = document.getElementById('prodStockBox');
      const stockCardInput = document.getElementById('prodStockCard');
      const rawStock = Number(p.stock ?? p.Stock ?? 0);
      const rawB = p.stockBox ?? p.StockBox ?? p.stockbox;
      const rawC = p.stockCard ?? p.StockCard ?? p.stockcard;
      const sBox = rawB != null ? Number(rawB) : (p.packagingType === 'card_only' ? 0 : Math.ceil(rawStock / 2));
      const sCard = rawC != null ? Number(rawC) : (p.packagingType === 'box_only' ? 0 : Math.floor(rawStock / 2));
      if (stockBoxInput) stockBoxInput.value = sBox;
      if (stockCardInput) stockCardInput.value = sCard;
      handleStockInputs();

      const fi = document.getElementById('prodImageFileInput');
      if (fi) fi.value = '';
      const imgUrlInput = document.getElementById('prodImageUrlAddInput');
      if (imgUrlInput) imgUrlInput.value = '';
      const presetSelect = document.getElementById('prodImagePresetSelect');
      if (presetSelect) presetSelect.value = '';

      // Nạp toàn bộ danh sách ảnh (Đa ảnh Gallery + Ảnh chính + Ảnh Card riêng nếu có)
      const gallery = [];
      const addImg = (u) => {
        if (!u || u === 'null' || u === 'undefined') return;
        const s = String(typeof u === 'object' ? (u.url || u.ImageUrl || u.imageUrl || '') : u).trim();
        if (s && !gallery.includes(s)) gallery.push(s);
      };
      const primary = p.image || p.imageUrl || p.ImageUrl;
      if (primary) addImg(primary);
      const extra = Array.isArray(p.images) ? p.images : (Array.isArray(p.Images) ? p.Images : []);
      extra.forEach(addImg);

      // Ảnh riêng bản Card (Vỉ Blister)
      currentProductCardImage = p.cardImageUrl || p.CardImageUrl || '';
      if (currentProductCardImage) {
        addImg(currentProductCardImage);
      }

      if (!gallery.length) {
        gallery.push('image/hero-banner.jpg');
      }
      currentProductGallery = gallery;
      adminGalleryActiveIdx = 0;
      renderAdminProductGallery();

      document.getElementById('prodDesc').value = p.description || p.Description || '';
      document.getElementById('prodIsFeatured').checked = !!(p.isFeatured ?? p.IsFeatured);
      document.getElementById('prodIsNew').checked = !!(p.isNew ?? p.IsNew);

      const parsedLogoCfg = parseRibbonLogoConfig(p.brandLogoKey || p.brand_logo_key || '');
      const existRibbonLabel = String(p.ribbonLabel || p.ribbon_label || '').trim();
      const existRibbonColor = String(p.ribbonColor || p.ribbon_color || '').trim() || '#e10600';
      const existRibbonRot = clampAngle(p.ribbonRot ?? p.ribbon_rot, 45);
      syncProdImgScale('box', clampImgScale(p.boxImgScale ?? p.box_img_scale, 100));
      syncProdImgScale('card', clampImgScale(p.cardImgScale ?? p.card_img_scale, 100));
      setProdRibbonPreset(existRibbonLabel, existRibbonColor);
      syncProdRibbonRot(existRibbonRot);
      fetchRibbonAssetsFromServer(true);
      if (parsedLogoCfg) {
        renderBrandLogoPicker(parsedLogoCfg.src);
        if (document.getElementById('prodLogoWidth')) document.getElementById('prodLogoWidth').value = String(parsedLogoCfg.w);
        if (document.getElementById('prodLogoHeight')) document.getElementById('prodLogoHeight').value = String(parsedLogoCfg.h);
        setProdLogoOrient(parsedLogoCfg.orient, false);
        syncProdLogoRot(parsedLogoCfg.rot);
        setProdRibbonMode('logo');
      } else {
        renderBrandLogoPicker('');
        if (document.getElementById('prodLogoWidth')) document.getElementById('prodLogoWidth').value = '64';
        if (document.getElementById('prodLogoHeight')) document.getElementById('prodLogoHeight').value = '24';
        setProdLogoOrient('horizontal');
        setProdRibbonMode(existRibbonLabel ? 'custom' : 'auto');
      }
      const existingSpecs = Array.isArray(p.specAttributes) ? p.specAttributes : [];
      prodSpecRowsState = existingSpecs;
      const existingDesc = String(p.description || p.Description || '').trim();
      const existingEd = String(p.editionNote || p.EditionNote || '').trim();
      if (!existingDesc && (existingSpecs.length || existingEd)) {
        const lines = [];
        if (existingEd) lines.push(`Phiên bản: ${existingEd}`);
        existingSpecs.forEach(s => { if (s.label || s.value) lines.push(`- ${s.label}: ${s.value}`); });
        document.getElementById('prodDesc').value = lines.join('\n');
      }
      setAdminLivePreviewPack((p.packagingType || 'both') === 'card_only' ? 'card' : 'box');

      document.getElementById('productModal').classList.add('active');
    } catch (err) {
      adminToast('Không thể tải chi tiết sản phẩm: ' + err.message, 'error');
    }
  }

  function resolveAdminImageUrl(url) {
    if (!url) return '../image/hero-banner.jpg';
    let clean = String(url).trim();
    // Loại bỏ các tiền tố ../ hoặc ./ nếu đã bị nối thừa
    clean = clean.replace(/^(?:\.\.\/|\.\/)+/, '');

    const isLocal = typeof api !== 'undefined' && typeof api.isLocalEnvironment === 'function'
      ? api.isLocalEnvironment()
      : (window.location && (['localhost', '127.0.0.1', '0.0.0.0'].includes(window.location.hostname) || window.location.protocol === 'file:'));

    // Bắt mọi biến thể đường dẫn /api/images/:id, api/images/:id, images/:id
    const apiMatch = clean.match(/^(?:https?:\/\/[^\/]+(?::\d+)?)?\/?(?:api\/)?images\/(\d+)(?:\?.*)?$/i);
    if (apiMatch) {
      const imgId = apiMatch[1];
      // Khi chạy trên Vercel:
      if (!isLocal) {
        return `/api/images/${imgId}`;
      }
      // Khi đang mở trực tiếp trên chính cổng backend 5000:
      if (window.location && String(window.location.port) === '5000') {
        return `/api/images/${imgId}`;
      }
      // Khi mở qua Live Server (5500, 5501...), file:// hoặc LAN:
      const isLiveServer = window.location && ['5500', '5501', '5502', '5503', '5504', '5505'].includes(String(window.location.port));
      if (isLiveServer) {
        return `https://projectnhom2.vercel.app/api/images/${imgId}`;
      }
      const host = (window.location && window.location.hostname && window.location.hostname !== '0.0.0.0' && window.location.protocol !== 'file:')
        ? window.location.hostname
        : '127.0.0.1';
      return `http://${host}:5000/api/images/${imgId}`;
    }

    if (clean.startsWith('http://127.0.0.1:5000/') || clean.startsWith('http://localhost:5000/')) {
      if (!isLocal) {
        return clean.replace(/^https?:\/\/[^\/]+/, '');
      }
    }

    if (clean.startsWith('data:') || clean.startsWith('blob:') || clean.startsWith('http://') || clean.startsWith('https://')) {
      return clean;
    }
    return '../' + clean.replace(/^\/+/, '');
  }
  window.resolveAdminImageUrl = resolveAdminImageUrl;

  // =====================================================================
  // MULTI-IMAGE GALLERY SYSTEM FOR PRODUCT MODAL
  // =====================================================================
  let currentProductGallery = [];
  let currentProductCardImage = '';
  let adminGalleryActiveIdx = 0;
  let adminLightboxIndex = 0;

  function renderAdminProductGallery() {
    const countBadge = document.getElementById('prodImagesCountBadge');
    const removeBtn = document.getElementById('btnRemoveProdImage');
    const hiddenInput = document.getElementById('prodImage');
    const previewMount = document.getElementById('adminStorefrontGalleryPreview');
    const listMount = document.getElementById('adminGalleryAllList');

    const total = currentProductGallery.length;
    if (adminGalleryActiveIdx >= total) {
      adminGalleryActiveIdx = Math.max(0, total - 1);
    }

    const packType = document.getElementById('prodPackagingType')?.value || 'both';
    const canHaveCard = (packType !== 'box_only');

    const isEnImg = getAdminLang() === 'en';
    if (countBadge) {
      countBadge.textContent = isEnImg ? `${total} images` : `${total} ảnh`;
      countBadge.style.background = total > 0 ? '#eff6ff' : '#f1f5f9';
      countBadge.style.color = total > 0 ? '#2563eb' : '#64748b';
    }
    if (removeBtn) {
      removeBtn.style.display = total > 0 ? 'inline-flex' : 'none';
    }
    if (hiddenInput) {
      hiddenInput.value = currentProductGallery[0] || '';
    }

    // 1. Preview Layout (storefront-style)
    if (previewMount) {
      if (total === 0) {
        previewMount.innerHTML = `
          <div class="admin-preview-main-stage" onclick="openProductImagePicker(event)" title="Bấm để chọn ảnh từ máy tính">
            <span class="admin-preview-stage-badge"><i class="fa-solid fa-camera"></i> Chưa có ảnh</span>
            <div style="text-align:center; color:#94a3b8; font-size:12px;">
              <i class="fa-solid fa-cloud-arrow-up" style="font-size:30px; margin-bottom:6px; display:block; color:#cbd5e1;"></i>
              Chưa chọn ảnh cho mô hình<br>
              <span style="font-size:11px; color:#2563eb; font-weight:700;">Bấm để tải ảnh lên</span>
            </div>
          </div>
        `;
      } else {
        const activeUrl = currentProductGallery[adminGalleryActiveIdx] || currentProductGallery[0];
        const isPrimary = adminGalleryActiveIdx === 0;
        const isActiveCard = (canHaveCard && currentProductCardImage && activeUrl === currentProductCardImage);

        const maxVisibleSlots = 4;
        const visibleImgs = currentProductGallery.slice(0, maxVisibleSlots);
        const remainingCount = total - (maxVisibleSlots - 1);

        const subSlotsHtml = visibleImgs.map((imgUrl, idx) => {
          const isActive = idx === adminGalleryActiveIdx;
          const isSlotCard = (canHaveCard && currentProductCardImage && imgUrl === currentProductCardImage);
          const isFourthWithMore = (idx === maxVisibleSlots - 1 && total > maxVisibleSlots);

          return `
            <div class="admin-preview-subslot ${isActive ? 'active' : ''}" onclick="${isFourthWithMore ? 'openAdminGalleryLightbox(3)' : `selectAdminPreviewImage(${idx})`}" title="${isFourthWithMore ? `Xem toàn bộ ${total} ảnh` : `Ảnh #${idx + 1}${isSlotCard ? ' (Ảnh Bản Card)' : ''}`}">
              <span class="admin-preview-subslot-idx">#${idx + 1}</span>
              ${isSlotCard ? '<span style="position:absolute; top:3px; right:3px; background:#ec4899; color:#fff; font-size:8px; padding:1px 4px; border-radius:3px; z-index:2; font-weight:800;" title="Ảnh Bản Card"><i class="fa-solid fa-shield-halved"></i></span>' : ''}
              <img src="${resolveAdminImageUrl(imgUrl)}" onerror="this.onerror=null; this.src='../image/hero-banner.jpg';" alt="Ảnh ${idx + 1}">
              ${isFourthWithMore ? `
                <div class="admin-preview-more-overlay">
                  +${remainingCount}
                  <span>Xem hết</span>
                </div>
              ` : ''}
            </div>
          `;
        }).join('');

        previewMount.innerHTML = `
          <div class="admin-preview-main-stage" onclick="openAdminGalleryLightbox(${adminGalleryActiveIdx})" title="Bấm để xem phóng to chi tiết">
            <span class="admin-preview-stage-badge">
              <i class="fa-solid fa-camera"></i> ${isPrimary ? 'Ảnh chính (Bìa)' : `Ảnh #${adminGalleryActiveIdx + 1} / ${total}`}
            </span>
            ${isActiveCard ? '<span class="admin-preview-stage-badge" style="background:#ec4899; right:10px; left:auto;"><i class="fa-solid fa-shield-halved"></i> Ảnh Bản Card</span>' : ''}
            <img src="${resolveAdminImageUrl(activeUrl)}" onerror="this.onerror=null; this.src='../image/hero-banner.jpg';" alt="Xem trước mô hình">
          </div>
          <div class="admin-preview-subrow">
            ${subSlotsHtml}
            <div class="admin-preview-subslot empty" onclick="openProductImagePicker(event)" title="Thêm ảnh từ máy tính">
              <i class="fa-solid fa-plus"></i>
              <span>Thêm</span>
            </div>
          </div>
        `;
      }
    }

    // 2. Manager List (Danh sách chi tiết 1..N)
    if (listMount) {
      if (total === 0) {
        listMount.innerHTML = `
          <div style="text-align:center; padding:2rem 1rem; color:#94a3b8; font-size:12px;">
            <i class="fa-regular fa-images" style="font-size:26px; margin-bottom:6px; display:block; color:#cbd5e1;"></i>
            Chưa có hình ảnh nào trong bộ sưu tập.<br>
            Hãy chọn ảnh từ máy tính hoặc dán URL ở trên.
          </div>
        `;
      } else {
        listMount.innerHTML = currentProductGallery.map((imgUrl, idx) => {
          const isPrimary = idx === 0;
          const isCard = (canHaveCard && currentProductCardImage && imgUrl === currentProductCardImage);
          let labelText = isPrimary ? 'Ảnh đại diện chính (Ảnh 1)' : `Ảnh chi tiết #${idx + 1}`;
          let displayUrl = imgUrl;
          if (imgUrl.startsWith('data:')) {
            displayUrl = 'Ảnh máy tính (Dữ liệu cục bộ)';
          } else if (imgUrl.startsWith('/api/images/')) {
            displayUrl = `Ảnh máy chủ: ${imgUrl}`;
          }

          return `
            <div class="admin-gallery-item-row ${isPrimary ? 'is-primary' : ''} ${isCard ? 'is-card-img' : ''}">
              <img src="${resolveAdminImageUrl(imgUrl)}" onerror="this.onerror=null; this.src='../image/hero-banner.jpg';" alt="" onclick="openAdminGalleryLightbox(${idx})" title="Bấm để phóng to">
              <div class="admin-gallery-item-meta">
                <div style="display:flex; align-items:center; gap:6px; font-weight:700; font-size:12px; color:#0f172a; flex-wrap:wrap;">
                  ${isPrimary ? '<span style="background:#e10600; color:#fff; font-size:9.5px; padding:1px 5px; border-radius:4px; font-weight:800;">Ảnh 1</span>' : `<span style="background:#e2e8f0; color:#475569; font-size:9.5px; padding:1px 5px; border-radius:4px; font-weight:700;">Ảnh #${idx + 1}</span>`}
                  <span style="font-size:11.5px; color:#334155;">${labelText}</span>
                  ${isCard ? '<span style="background:#ec4899; color:#fff; font-size:9.5px; padding:1px 6px; border-radius:4px; font-weight:800; display:inline-flex; align-items:center; gap:3px;"><i class="fa-solid fa-shield-halved"></i> Ảnh Card</span>' : ''}
                </div>
                <div style="font-size:10.5px; color:#64748b; font-family:monospace; margin-top:2px; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; max-width:260px;" title="${escapeHtml(imgUrl)}">
                  ${escapeHtml(displayUrl)}
                </div>
              </div>
              <div class="admin-gallery-item-actions">
                ${canHaveCard ? (isCard ? `
                  <button type="button" class="admin-img-act-btn active" style="background:#fdf2f8; color:#db2777; border-color:#fbcfe8;" onclick="unsetGalleryImageAsCard()" title="Hủy gán làm Ảnh Bản Card (Không bắt buộc)">
                    <i class="fa-solid fa-shield-halved"></i>
                  </button>
                ` : `
                  <button type="button" class="admin-img-act-btn" onclick="setGalleryImageAsCard(${idx})" title="Gán làm Ảnh đại diện Bản Card (Vỉ Blister)">
                    <i class="fa-solid fa-shield-halved" style="color:#ec4899;"></i>
                  </button>
                `) : ''}
                ${!isPrimary ? `
                  <button type="button" class="admin-img-act-btn" onclick="makeGalleryImagePrimary(${idx})" title="Đặt làm Ảnh 1 (Ảnh chính ngoài shop)">
                    <i class="fa-solid fa-star" style="color:#f59e0b;"></i>
                  </button>
                ` : ''}
                <button type="button" class="admin-img-act-btn" ${idx === 0 ? 'disabled' : ''} onclick="moveGalleryImage(${idx}, -1)" title="Chuyển lên trước">
                  <i class="fa-solid fa-arrow-up"></i>
                </button>
                <button type="button" class="admin-img-act-btn" ${idx === total - 1 ? 'disabled' : ''} onclick="moveGalleryImage(${idx}, 1)" title="Chuyển xuống sau">
                  <i class="fa-solid fa-arrow-down"></i>
                </button>
                <button type="button" class="admin-img-act-btn danger" onclick="removeGalleryImage(${idx})" title="Xóa ảnh này khỏi bộ sưu tập">
                  <i class="fa-solid fa-trash-can"></i>
                </button>
              </div>
            </div>
          `;
        }).join('');
      }
    }
    if (typeof updateAdminProductLivePreview === 'function') updateAdminProductLivePreview();
  }

  function setGalleryImageAsCard(idx) {
    if (idx < 0 || idx >= currentProductGallery.length) return;
    currentProductCardImage = currentProductGallery[idx];
    renderAdminProductGallery();
    adminToast('Đã chọn ảnh này làm Ảnh đại diện Bản Card (Vỉ Blister)!', 'success');
  }
  window.setGalleryImageAsCard = setGalleryImageAsCard;

  function unsetGalleryImageAsCard() {
    currentProductCardImage = '';
    renderAdminProductGallery();
    adminToast('Đã hủy gán ảnh Bản Card (Sản phẩm sẽ dùng ảnh chính).', 'info');
  }
  window.unsetGalleryImageAsCard = unsetGalleryImageAsCard;

  function selectAdminPreviewImage(idx) {
    adminGalleryActiveIdx = Math.max(0, Math.min(currentProductGallery.length - 1, idx));
    renderAdminProductGallery();
  }

  function makeGalleryImagePrimary(idx) {
    if (idx <= 0 || idx >= currentProductGallery.length) return;
    const [target] = currentProductGallery.splice(idx, 1);
    currentProductGallery.unshift(target);
    adminGalleryActiveIdx = 0;
    renderAdminProductGallery();
    adminToast('Đã chuyển thành Ảnh 1 (Ảnh chính đại diện ngoài trang chủ)!', 'success');
  }

  function moveGalleryImage(idx, delta) {
    const targetIdx = idx + delta;
    if (targetIdx < 0 || targetIdx >= currentProductGallery.length) return;
    const temp = currentProductGallery[idx];
    currentProductGallery[idx] = currentProductGallery[targetIdx];
    currentProductGallery[targetIdx] = temp;
    if (adminGalleryActiveIdx === idx) {
      adminGalleryActiveIdx = targetIdx;
    } else if (adminGalleryActiveIdx === targetIdx) {
      adminGalleryActiveIdx = idx;
    }
    renderAdminProductGallery();
  }

  function removeGalleryImage(idx) {
    if (idx < 0 || idx >= currentProductGallery.length) return;
    const removed = currentProductGallery[idx];
    currentProductGallery.splice(idx, 1);
    if (removed && removed === currentProductCardImage) {
      currentProductCardImage = '';
    }
    if (adminGalleryActiveIdx >= currentProductGallery.length) {
      adminGalleryActiveIdx = Math.max(0, currentProductGallery.length - 1);
    }
    renderAdminProductGallery();
    adminToast('Đã gỡ ảnh khỏi bộ sưu tập', 'info');
  }

  function addProductImageFromPreset(selectEl) {
    if (!selectEl) return;
    const val = selectEl.value;
    if (!val) return;
    if (currentProductGallery.includes(val)) {
      adminToast('Ảnh này đã có trong bộ sưu tập!', 'info');
      selectEl.value = '';
      return;
    }
    currentProductGallery.push(val);
    adminGalleryActiveIdx = currentProductGallery.length - 1;
    selectEl.value = '';
    renderAdminProductGallery();
    adminToast('Đã thêm ảnh có sẵn vào bộ sưu tập!', 'success');
  }

  function addProductImageFromUrlInput() {
    const input = document.getElementById('prodImageUrlAddInput');
    if (!input) return;
    let url = input.value.trim();
    if (!url) {
      adminToast('Vui lòng nhập hoặc dán đường dẫn ảnh!', 'warning');
      input.focus();
      return;
    }
    url = url.replace(/^["']|["']$/g, '').trim();
    if (url.startsWith('data:')) {
      adminToast('Không cho phép dán trực tiếp chuỗi Base64! Vui lòng dùng nút "Tải ảnh từ máy" để máy chủ lưu trữ ảnh.', 'error');
      input.value = '';
      return;
    }
    if (currentProductGallery.includes(url)) {
      adminToast('Đường dẫn ảnh này đã có trong bộ sưu tập!', 'info');
      input.value = '';
      return;
    }
    currentProductGallery.push(url);
    adminGalleryActiveIdx = currentProductGallery.length - 1;
    input.value = '';
    renderAdminProductGallery();
    adminToast('Đã thêm URL ảnh vào bộ sưu tập!', 'success');
  }
  window.addProductImageFromPreset = addProductImageFromPreset;
  window.addProductImageFromUrlInput = addProductImageFromUrlInput;

  function openProductImagePicker(event) {
    if (event) {
      if (typeof event.stopPropagation === 'function') event.stopPropagation();
      if (typeof event.preventDefault === 'function') event.preventDefault();
    }
    const fi = document.getElementById('prodImageFileInput');
    if (fi) {
      fi.value = '';
      fi.click();
    }
  }

  function updateProductImagePreview(url) {
    if (url) {
      if (!currentProductGallery.includes(url)) {
        currentProductGallery.unshift(url);
      }
    } else {
      currentProductGallery = [];
    }
    adminGalleryActiveIdx = 0;
    renderAdminProductGallery();
  }

  function readFileAsDataUrl(file) {
    return new Promise((resolve, reject) => {
      if (!file) return reject(new Error('Chưa chọn tệp hình ảnh'));
      const reader = new FileReader();
      reader.onload = (ev) => resolve(ev?.target?.result || '');
      reader.onerror = () => reject(new Error('Không thể đọc tệp hình ảnh từ thiết bị'));
      reader.readAsDataURL(file);
    });
  }

  async function prepareImagePayloadForUpload(file, maxDim = 1400, quality = 0.86) {
    if (!file) throw new Error('Chưa chọn tệp hình ảnh');
    const mime = String(file.type || '').toLowerCase();
    if (!mime.startsWith('image/')) {
      throw new Error(`Tệp "${file.name}" không phải là định dạng ảnh hợp lệ`);
    }
    if (file.size > 12 * 1024 * 1024) {
      throw new Error(`Dung lượng ảnh "${file.name}" vượt quá 12MB`);
    }
    // Keep SVG/GIF vector or animation intact; compress raster photos to stay under serverless body limits.
    if (mime.includes('svg') || mime.includes('gif')) {
      return readFileAsDataUrl(file);
    }
    return compressImageClientSide(file, maxDim, maxDim, quality);
  }

  function compressImageClientSide(file, maxWidth = 1200, maxHeight = 1200, quality = 0.85) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = (e) => {
        const img = new Image();
        img.onload = () => {
          let width = img.width;
          let height = img.height;

          if (width > maxWidth || height > maxHeight) {
            if (width / height > maxWidth / maxHeight) {
              height = Math.round((height * maxWidth) / width);
              width = maxWidth;
            } else {
              width = Math.round((width * maxHeight) / height);
              height = maxHeight;
            }
          }

          const canvas = document.createElement('canvas');
          canvas.width = width;
          canvas.height = height;
          const ctx = canvas.getContext('2d');
          ctx.drawImage(img, 0, 0, width, height);

          let compressed = canvas.toDataURL('image/webp', quality);
          if (!compressed || !compressed.startsWith('data:image/webp')) {
            compressed = canvas.toDataURL('image/jpeg', quality);
          }
          resolve(compressed);
        };
        img.onerror = () => resolve(e.target.result);
        img.src = e.target.result;
      };
      reader.onerror = reject;
      reader.readAsDataURL(file);
    });
  }

  async function handleProductImageFileUpload(input) {
    if (!input || !input.files || input.files.length === 0) return;
    const files = Array.from(input.files);

    const productModal = document.getElementById('productModal');
    if (productModal && !productModal.classList.contains('active')) {
      productModal.classList.add('active');
    }

    const banner = document.getElementById('prodUploadStatusBanner');
    const uploadBtn = document.getElementById('btnPickProductImage');
    const originalBtnHtml = uploadBtn ? uploadBtn.innerHTML : '';
    if (uploadBtn) {
      uploadBtn.disabled = true;
      uploadBtn.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> Đang tải ảnh...';
    }

    let successCount = 0;
    for (let i = 0; i < files.length; i++) {
      const file = files[i];
      if (!file.type.startsWith('image/')) {
        adminToast(`Tệp "${file.name}" không phải là ảnh hợp lệ!`, 'warning');
        continue;
      }
      if (file.size > 12 * 1024 * 1024) {
        adminToast(`Dung lượng ảnh "${file.name}" vượt quá 12MB!`, 'warning');
        continue;
      }

      if (banner) {
        banner.style.display = 'flex';
        banner.innerHTML = `<i class="fa-solid fa-spinner fa-spin"></i> Đang xử lý & nén ảnh (${i + 1}/${files.length}): <strong>${escapeHtml(file.name)}</strong>...`;
      }

      try {
        const dataUrl = await compressImageClientSide(file);
        const res = await api.post('/api/admin/upload-product-image', {
          filename: file.name,
          data: dataUrl
        });
        const serverUrl = res && res.success && res.data && res.data.url ? String(res.data.url).trim() : '';
        if (!serverUrl || serverUrl.startsWith('data:')) {
          throw new Error(res?.message || 'Máy chủ không trả về đường dẫn ảnh hợp lệ. Ảnh chưa được lưu!');
        }

        if (!currentProductGallery.includes(serverUrl)) {
          currentProductGallery.push(serverUrl);
        }
        successCount++;
        adminGalleryActiveIdx = currentProductGallery.length - 1;
        renderAdminProductGallery();
      } catch (err) {
        console.error('[IMAGE UPLOAD ERROR]', err);
        adminToast(`Tải ảnh "${file.name}" lên máy chủ thất bại: ${err.message}`, 'error');
      }
    }

    if (banner) {
      if (successCount > 0) {
        banner.innerHTML = `<i class="fa-solid fa-circle-check" style="color:#16a34a;"></i> Đã tải thành công <strong>${successCount}</strong> ảnh vào bộ sưu tập!`;
        setTimeout(() => { banner.style.display = 'none'; }, 2500);
      } else {
        banner.style.display = 'none';
      }
    }

    if (uploadBtn) {
      uploadBtn.disabled = false;
      uploadBtn.innerHTML = originalBtnHtml;
    }
    input.value = '';

    if (productModal && !productModal.classList.contains('active')) {
      productModal.classList.add('active');
    }

    if (successCount > 0) {
      adminToast(`Đã thêm ${successCount} ảnh vào bộ sưu tập mô hình thành công!`, 'success');
    }
  }

  function clearProductImage() {
    const input = document.getElementById('prodImage');
    const fileInput = document.getElementById('prodImageFileInput');
    if (input) input.value = '';
    if (fileInput) fileInput.value = '';
    currentProductGallery = [];
    adminGalleryActiveIdx = 0;
    renderAdminProductGallery();
    adminToast('Đã xóa toàn bộ ảnh trong bộ sưu tập mô hình.', 'info');
  }

  // Admin Lightbox Viewer logic
  function openAdminGalleryLightbox(startIndex = 0) {
    const imgs = currentProductGallery.length ? currentProductGallery : ['image/hero-banner.jpg'];
    adminLightboxIndex = Math.max(0, Math.min(imgs.length - 1, Number(startIndex) || 0));
    const overlay = document.getElementById('adminGalleryLightbox');
    if (overlay) overlay.classList.add('active');
    renderAdminGalleryLightbox();
  }

  function closeAdminGalleryLightbox() {
    const overlay = document.getElementById('adminGalleryLightbox');
    if (overlay) overlay.classList.remove('active');
  }

  function stepAdminGalleryLightbox(delta) {
    const imgs = currentProductGallery.length ? currentProductGallery : ['image/hero-banner.jpg'];
    if (!imgs.length) return;
    adminLightboxIndex = ((adminLightboxIndex + delta) % imgs.length + imgs.length) % imgs.length;
    renderAdminGalleryLightbox();
  }

  function selectAdminLightboxThumb(idx) {
    const imgs = currentProductGallery.length ? currentProductGallery : ['image/hero-banner.jpg'];
    adminLightboxIndex = Math.max(0, Math.min(imgs.length - 1, Number(idx) || 0));
    renderAdminGalleryLightbox();
  }

  function renderAdminGalleryLightbox() {
    const imgs = currentProductGallery.length ? currentProductGallery : ['image/hero-banner.jpg'];
    const idx = Math.max(0, Math.min(imgs.length - 1, adminLightboxIndex || 0));
    const currentUrl = imgs[idx];

    const mainImg = document.getElementById('adminLightboxMainImg');
    const counter = document.getElementById('adminLightboxCounter');
    const thumbsMount = document.getElementById('adminLightboxThumbs');

    if (mainImg) {
      mainImg.src = resolveAdminImageUrl(currentUrl);
      mainImg.onerror = () => { mainImg.src = '../image/hero-banner.jpg'; };
    }
    if (counter) {
      counter.textContent = getAdminLang() === 'en' ? `Image ${idx + 1} / ${imgs.length}` : `Ảnh ${idx + 1} / ${imgs.length}`;
    }
    if (thumbsMount) {
      thumbsMount.innerHTML = imgs.map((u, i) => `
        <div class="admin-lightbox-thumb ${i === idx ? 'active' : ''}" onclick="selectAdminLightboxThumb(${i})" title="Ảnh ${i + 1}">
          <img src="${resolveAdminImageUrl(u)}" onerror="this.onerror=null; this.src='../image/hero-banner.jpg';" alt="">
        </div>
      `).join('');
    }
  }

  // Keyboard navigation for Admin Lightbox
  document.addEventListener('keydown', (e) => {
    const lb = document.getElementById('adminGalleryLightbox');
    if (lb && lb.classList.contains('active')) {
      if (e.key === 'Escape') {
        e.preventDefault();
        closeAdminGalleryLightbox();
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        stepAdminGalleryLightbox(-1);
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        stepAdminGalleryLightbox(1);
      }
    }
  });

  async function saveProduct(e) {
    if (e && e.preventDefault) e.preventDefault();

    const saveBtn = document.getElementById('btnSaveProduct') || document.querySelector('#productForm button[type="submit"]');
    const originalBtnHtml = saveBtn ? saveBtn.innerHTML : '';
    if (saveBtn) {
      saveBtn.disabled = true;
      saveBtn.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> Đang lưu...';
    }

    try {
      const id = document.getElementById('editProductId').value;
      const packagingType = document.getElementById('prodPackagingType')?.value || 'both';
      let priceBox = parseFloat(document.getElementById('prodPriceBox')?.value) || 0;
      let priceCard = parseFloat(document.getElementById('prodPriceCard')?.value) || 0;

      if (packagingType === 'box_only') {
        if (priceBox <= 0) {
          adminToast('Vui lòng nhập giá gốc cho Bản Box!', 'error');
          return;
        }
        priceCard = priceBox;
      } else if (packagingType === 'card_only') {
        if (priceCard <= 0) {
          adminToast('Vui lòng nhập giá gốc cho Bản Card!', 'error');
          return;
        }
        priceBox = priceCard;
      } else {
        // both
        if (priceBox <= 0) {
          adminToast('Vui lòng nhập giá cho Bản Box!', 'error');
          return;
        }
        if (priceCard <= 0) {
          priceCard = priceBox;
          const cEl = document.getElementById('prodPriceCard');
          if (cEl) cEl.value = String(priceCard);
        }
      }

      const rawPct = parseInt(document.getElementById('prodDiscountPercent')?.value) || 0;
      const discountPercent = (productDiscountMode === 'sale' && rawPct > 0) ? Math.min(80, rawPct) : 0;

      const finalPriceBox = discountPercent > 0
        ? Math.round((priceBox * (100 - discountPercent) / 100) / 1000) * 1000
        : priceBox;
      const finalPriceCard = discountPercent > 0
        ? Math.round((priceCard * (100 - discountPercent) / 100) / 1000) * 1000
        : priceCard;

      const mainPrice = packagingType === 'card_only' ? finalPriceCard : finalPriceBox;
      const mainOldPrice = discountPercent > 0
        ? (packagingType === 'card_only' ? priceCard : priceBox)
        : null;

      const skuVal = document.getElementById('prodSku').value.trim();
      if (!skuVal) {
        adminToast('Vui lòng nhập mã SKU!', 'error');
        document.getElementById('prodSku')?.focus();
        return;
      }

      const nameVal = document.getElementById('prodName').value.trim();
      if (!nameVal || nameVal.length < 3) {
        adminToast('Vui lòng nhập tên mô hình xe (tối thiểu 3 ký tự)!', 'error');
        document.getElementById('prodName')?.focus();
        return;
      }

      const carVal = document.getElementById('prodCarNumber')?.value.trim() || skuVal.replace(/\D/g, '') || null;

      let brandVal = document.getElementById('prodBrand')?.value || 'MINI GT';
      if (brandVal === 'custom') {
        brandVal = document.getElementById('prodBrandCustom')?.value.trim() || 'MINI GT';
      }

      let stockBox = parseInt(document.getElementById('prodStockBox')?.value, 10);
      let stockCard = parseInt(document.getElementById('prodStockCard')?.value, 10);
      if (isNaN(stockBox)) stockBox = 0;
      if (isNaN(stockCard)) stockCard = 0;

      if (packagingType === 'both') {
        if (stockBox > 0 && stockCard <= 0) {
          stockCard = stockBox;
          const scEl = document.getElementById('prodStockCard');
          if (scEl) scEl.value = String(stockCard);
        } else if (stockCard > 0 && stockBox <= 0) {
          stockBox = stockCard;
          const sbEl = document.getElementById('prodStockBox');
          if (sbEl) sbEl.value = String(stockBox);
        } else if (stockBox <= 0 && stockCard <= 0) {
          stockBox = 10;
          stockCard = 10;
        }
      } else if (packagingType === 'box_only') {
        if (stockBox <= 0) stockBox = 10;
        stockCard = 0;
      } else if (packagingType === 'card_only') {
        if (stockCard <= 0) stockCard = 10;
        stockBox = 0;
      }
      const computedStock = packagingType === 'box_only' ? stockBox : (packagingType === 'card_only' ? stockCard : (stockBox + stockCard));

      const statusVal = document.getElementById('prodStatus').value;
      const isPreOrder = statusVal === 'pre_order';
      const depositPercent = isPreOrder ? Math.min(100, Math.max(10, parseInt(document.getElementById('prodDepositPercent')?.value, 10) || 30)) : 0;
      const depositAmount = isPreOrder ? (parseFloat(document.getElementById('prodDepositAmount')?.value) || Math.round((mainPrice * (depositPercent / 100)) / 1000) * 1000) : 0;
      const expectedDelivery = isPreOrder ? (document.getElementById('prodExpectedDelivery')?.value || 'Tháng 11/2026 (Có thể trễ hơn dự kiến)') : null;

      const primaryImage = (currentProductGallery && currentProductGallery[0]) ||
                           document.getElementById('prodImage').value.trim() ||
                           'image/hero-banner.jpg';
      const allImages = currentProductGallery && currentProductGallery.length
        ? currentProductGallery
        : [primaryImage];

      if (primaryImage.startsWith('data:') || allImages.some(u => String(u || '').startsWith('data:')) || String(currentProductCardImage || '').startsWith('data:')) {
        adminToast('Phát hiện ảnh Base64 chưa được lưu lên máy chủ! Vui lòng xóa ảnh lỗi và tải lại ảnh khi có kết nối mạng.', 'error');
        return;
      }

      const payload = {
        sku: skuVal,
        carNumber: carVal,
        name: nameVal,
        categoryId: parseInt(document.getElementById('prodCategory').value, 10) || 1,
        brand: brandVal,
        scale: document.getElementById('prodScale').value.trim() || '1:64',
        packagingType,
        priceBox,
        priceCard,
        discountPercent,
        finalPriceBox,
        finalPriceCard,
        price: mainPrice,
        oldPrice: mainOldPrice,
        depositAmount,
        depositPercent,
        expectedDelivery,
        editionNote: document.getElementById('prodEdition')?.value.trim() || '',
        preOrderDeadline: null,
        status: statusVal,
        stock: computedStock,
        stockBox,
        stockCard,
        imageUrl: primaryImage,
        image: primaryImage,
        images: allImages,
        cardImageUrl: (packagingType !== 'box_only' && currentProductCardImage) ? currentProductCardImage : null,
        description: document.getElementById('prodDesc')?.value.trim() || '',
        isFeatured: document.getElementById('prodIsFeatured').checked,
        isNew: document.getElementById('prodIsNew').checked,
        ribbon_label: (document.getElementById('prodRibbonMode')?.value === 'custom')
          ? (document.getElementById('prodRibbonLabel')?.value.trim() || '')
          : '',
        ribbon_color: (document.getElementById('prodRibbonMode')?.value === 'custom')
          ? (document.getElementById('prodRibbonColor')?.value || '')
          : '',
        ribbon_rot: (document.getElementById('prodRibbonMode')?.value === 'custom')
          ? clampAngle(document.getElementById('prodRibbonRot')?.value, 45)
          : 45,
        box_img_scale: clampImgScale(document.getElementById('prodBoxImgScale')?.value, 100),
        card_img_scale: clampImgScale(document.getElementById('prodCardImgScale')?.value, 100),
        brand_logo_key: (document.getElementById('prodRibbonMode')?.value === 'logo')
          ? serializeRibbonLogoConfig()
          : '',
        spec_attributes: Array.isArray(prodSpecRowsState) ? prodSpecRowsState : []
      };

      let res;
      if (id) {
        res = await api.put(`/api/admin/products/${id}`, payload);
        if (res && res.success === false) {
          throw new Error(res.message || 'Lỗi cập nhật mô hình');
        }
        adminToast('Cập nhật thông tin mô hình xe & ảnh Card thành công!', 'success');
      } else {
        res = await api.post('/api/admin/products', payload);
        if (res && res.success === false) {
          throw new Error(res.message || 'Lỗi thêm mô hình mới');
        }
        adminToast('Thêm mô hình xe mới thành công!', 'success');
      }

      if (api && typeof api.emitRealtimeSync === 'function') {
        api.emitRealtimeSync('PRODUCTS_UPDATED', res?.data || payload);
      }

      closeAdminModal('productModal');
      await loadProducts();
      await loadDashboard();
    } catch (err) {
      adminToast('Lỗi lưu sản phẩm: ' + err.message, 'error');
    } finally {
      if (saveBtn) {
        saveBtn.disabled = false;
        saveBtn.innerHTML = originalBtnHtml;
      }
    }
  }

  async function cloneProduct(productId) {
    const p = (cachedProducts || []).find(item => Number(item.id || item.ProductId) === Number(productId));
    const name = p?.name || p?.Name || `#${productId}`;
    await adminConfirm({
      title: 'Nhân bản mô hình xe?',
      message: `Bạn có muốn tạo một bản sao mới từ mô hình <strong>"${escapeHtml(name)}"</strong> không?`,
      type: 'primary',
      confirmText: 'Tạo bản sao',
      onConfirm: async () => {
        try {
          const res = await api.post(`/api/admin/products/${productId}/clone`);
          adminToast(res.message || 'Nhân bản sản phẩm thành công!', 'success');
          loadProducts();
        } catch (err) {
          adminToast('Lỗi nhân bản: ' + err.message, 'error');
          throw err;
        }
      }
    });
  }

  async function deleteProduct(productId) {
    const pid = parseInt(productId, 10);
    const p = (cachedProducts || []).find(item => Number(item.id || item.ProductId) === pid);
    const name = p?.name || p?.Name || `#${pid}`;
    await adminConfirm({
      title: 'Xác nhận xóa mô hình?',
      message: `Bạn có chắc chắn muốn xóa mô hình <strong>"${escapeHtml(name)}"</strong> khỏi cửa hàng? Nếu xe đã có trong đơn hàng, hệ thống sẽ ẩn sản phẩm để bảo toàn lịch sử đơn.`,
      type: 'danger',
      confirmText: 'Xóa mô hình',
      onConfirm: async () => {
        try {
          const res = await api.delete(`/api/admin/products/${pid}`);
          cachedProducts = (cachedProducts || []).filter(item => {
            const id = item.id ?? item.ProductId ?? item.productid;
            return Number(id) !== pid;
          });
          renderProductsTable(cachedProducts);

          if (res.data && res.data.softDeleted) {
            adminToast('Sản phẩm đã có trong đơn hàng — đã ẩn khỏi cửa hàng thành công!', 'info');
          } else {
            adminToast('Đã xóa hoàn toàn sản phẩm khỏi hệ thống!', 'success');
          }
          if (api && typeof api.emitRealtimeSync === 'function') {
            api.emitRealtimeSync('PRODUCTS_UPDATED', { deletedId: pid });
          }
          scheduleQuietAdminRefresh({ includeDashboard: activeTab === 'dashboard' });
        } catch (err) {
          adminToast('Lỗi xóa sản phẩm: ' + err.message, 'error');
          throw err;
        }
      }
    });
  }

  // =====================================================================
  // 6. TAB 3: QUẢN LÝ ĐƠN HÀNG & VẬN ĐƠN SPX (TRUNG TÂM XỬ LÝ ĐƠN)
  // =====================================================================
  let _isLoadingOrders = false;

  const SLA_LABELS = {
    today: 'Đơn hàng tạo trong hôm nay (UTC+7)',
    pending_24h: 'Đơn Chờ duyệt quá hạn > 24 giờ',
    spx_48h: 'Đơn đã duyệt/đóng gói quá 48 giờ chưa có mã SPX',
    payment_review: 'Đơn cần đối soát thanh toán / chờ hoàn tiền'
  };

  function renderOrderSlaViews(sla) {
    if (!sla || typeof sla !== 'object') return;
    cachedOrderSla = sla;

    // 1. Cập nhật 4 thẻ SLA đầu trang Quản lý Đơn hàng
    const setTxt = (id, val) => {
      const el = document.getElementById(id);
      if (el) el.textContent = String(val);
    };
    const todayTotal = Number(sla.todayTotal || 0);
    const todayPending = Number(sla.todayPending || 0);
    const pending24 = Number(sla.pendingOver24h || 0);
    const pending48 = Number(sla.pendingOver48h || 0);
    const spx48 = Number(sla.spxOver48h || 0);
    const payRev = Number(sla.paymentReview || 0);

    setTxt('slaTodayTotal', todayTotal);
    setTxt('slaTodaySub', todayPending > 0 ? `${todayPending} đơn hôm nay đang chờ duyệt` : 'Tất cả đơn hôm nay đã được duyệt');
    setTxt('slaPending24h', pending24);
    setTxt('slaPendingSub', pending48 > 0 ? `Nguy cấp: ${pending48} đơn tồn quá 48h!` : (pending24 > 0 ? 'Cần duyệt ngay để tránh trôi đơn' : 'Không có đơn chờ duyệt quá hạn'));
    setTxt('slaSpx48h', spx48);
    setTxt('slaPaymentReview', payRev);

    const todayDot = document.getElementById('slaTodayDot');
    if (todayDot) todayDot.style.display = todayPending > 0 ? 'inline-block' : 'none';

    const chip48 = document.getElementById('slaPending48hChip');
    if (chip48) {
      chip48.style.display = pending48 > 0 ? 'inline-flex' : 'none';
      chip48.textContent = `${pending48} đơn >48h`;
    }

    const bar = document.getElementById('ordersSlaBar');
    if (bar) {
      bar.querySelectorAll('.sla-card').forEach(card => {
        const key = card.dataset.sla;
        card.classList.toggle('is-active', orderFilter.slaFilter === key);
        card.classList.remove('is-urgent', 'is-critical');
        if (key === 'pending_24h') {
          if (pending48 > 0) card.classList.add('is-critical');
          else if (pending24 > 0) card.classList.add('is-urgent');
        } else if (key === 'spx_48h' && spx48 > 0) {
          card.classList.add('is-urgent');
        } else if (key === 'payment_review' && payRev > 0) {
          card.classList.add('is-urgent');
        }
      });
    }

    // 2. Đồng bộ sang Trang Tổng Quan (Dashboard Alerts Strip: SLA Đơn hàng + Tin nhắn chờ Admin)
    renderDashboardActionStrip(sla);

    // 3. Đồng bộ sang Chuông Thông Báo Header
    renderAdminNotifications();
  }

  function renderDashboardActionStrip(sla) {
    const dashStrip = document.getElementById('dashboardSlaAlertsStrip');
    if (!dashStrip) return;
    const slaItems = buildSlaAlertItems(sla);
    const pills = slaItems.map(item => `
      <button type="button" class="dash-sla-pill ${item.tone}" onclick="jumpToOrdersWithSla('${item.key}')">
        <i class="${item.icon}"></i>
        <span>${escapeHtml(item.text)}</span>
        <i class="fa-solid fa-arrow-right" style="font-size:10px; opacity:0.75;"></i>
      </button>
    `);
    if (cachedDashboardWaitingChats > 0) {
      pills.push(`
        <button type="button" class="dash-sla-pill is-chat" onclick="setAdminChatFilter('waiting_admin'); switchTab('chat');">
          <i class="fa-solid fa-comments"></i>
          <span>Có ${cachedDashboardWaitingChats} khách đang chờ Admin trả lời chat</span>
          <i class="fa-solid fa-arrow-right" style="font-size:10px; opacity:0.75;"></i>
        </button>
      `);
    }
    if (pills.length) {
      dashStrip.style.display = 'flex';
      dashStrip.innerHTML = pills.join('');
    } else {
      dashStrip.style.display = 'none';
      dashStrip.innerHTML = '';
    }
  }

  function syncOrderFilterControlsUI() {
    const spxBtn = document.getElementById('btnQuickFilterUnassignedSpx');
    const payosBtn = document.getElementById('btnQuickFilterPayos');
    const advBtn = document.getElementById('btnOrderAdvFilter');
    const advBadge = document.getElementById('orderAdvFilterCount');
    const clearBtn = document.getElementById('btnClearOrderFilters');
    const slaBanner = document.getElementById('ordersActiveSlaBanner');

    if (spxBtn) spxBtn.classList.toggle('is-active', orderFilter.spxStatus === 'UNASSIGNED');
    if (payosBtn) payosBtn.classList.toggle('is-active', orderFilter.paymentMethod === 'VIETQR_PAYOS');

    let advCount = 0;
    if (orderFilter.dateRange && orderFilter.dateRange !== 'ALL') advCount++;
    if (orderFilter.paymentStatus && orderFilter.paymentStatus !== 'ALL') advCount++;
    if (orderFilter.paymentMethod && orderFilter.paymentMethod !== 'ALL') advCount++;
    if (orderFilter.addressType && orderFilter.addressType !== 'ALL') advCount++;
    if (orderFilter.spxStatus && orderFilter.spxStatus !== 'ALL') advCount++;

    if (advBadge) {
      advBadge.style.display = advCount > 0 ? 'inline-flex' : 'none';
      advBadge.textContent = String(advCount);
    }
    if (advBtn) advBtn.classList.toggle('has-filters', advCount > 0);

    const hasAnyFilter = advCount > 0
      || (orderFilter.slaFilter && orderFilter.slaFilter !== 'ALL')
      || Boolean(orderFilter.search)
      || (orderFilter.status && orderFilter.status !== 'ALL')
      || (orderFilter.sortBy && orderFilter.sortBy !== 'newest');

    if (clearBtn) clearBtn.style.display = hasAnyFilter ? 'inline-flex' : 'none';

    if (slaBanner) {
      if (orderFilter.slaFilter && orderFilter.slaFilter !== 'ALL') {
        slaBanner.style.display = 'flex';
        slaBanner.innerHTML = `
          <span><i class="fa-solid fa-filter" style="margin-right:6px;"></i>Đang lọc cảnh báo SLA: <strong>${escapeHtml(SLA_LABELS[orderFilter.slaFilter] || orderFilter.slaFilter)}</strong></span>
          <button type="button" class="ord-act-btn" onclick="applyOrderSlaFilter('ALL')"><i class="fa-solid fa-xmark"></i> Bỏ lọc SLA</button>
        `;
      } else {
        slaBanner.style.display = 'none';
        slaBanner.innerHTML = '';
      }
    }

    const bar = document.getElementById('ordersSlaBar');
    if (bar) {
      bar.querySelectorAll('.sla-card').forEach(card => {
        card.classList.toggle('is-active', orderFilter.slaFilter === card.dataset.sla);
      });
    }
  }

  function applyOrderSlaFilter(slaKey) {
    const nextKey = (slaKey === 'ALL' || orderFilter.slaFilter === slaKey) ? 'ALL' : slaKey;
    orderFilter.slaFilter = nextKey;
    orderFilter.page = 1;

    if (nextKey !== 'ALL') {
      orderFilter.status = nextKey === 'today' ? 'TODAY' : 'ALL';
      delete orderFilter.preStage;
      const subBar = document.getElementById('preorderSubFilterBar');
      if (subBar) subBar.style.display = 'none';
      document.querySelectorAll('.order-tab-btn').forEach(btn => {
        btn.classList.toggle('active', btn.dataset.status === orderFilter.status);
      });
      if (nextKey === 'pending_24h') {
        orderFilter.sortBy = 'oldest';
        const sortEl = document.getElementById('orderSortFilter');
        if (sortEl) sortEl.value = 'oldest';
      }
    } else if (orderFilter.status === 'TODAY') {
      orderFilter.status = 'ALL';
      document.querySelectorAll('.order-tab-btn').forEach(btn => {
        btn.classList.toggle('active', btn.dataset.status === 'ALL');
      });
    }

    syncOrderFilterControlsUI();
    loadOrders();
  }

  function jumpToOrdersWithSla(slaKey) {
    closeAdminNotifDropdown();
    orderFilter.slaFilter = 'ALL';
    if (activeTab !== 'orders') {
      switchTab('orders');
    }
    applyOrderSlaFilter(slaKey);
  }

  function toggleOrderQuickFilter(kind) {
    if (kind === 'unassigned_spx') {
      const next = orderFilter.spxStatus === 'UNASSIGNED' ? 'ALL' : 'UNASSIGNED';
      orderFilter.spxStatus = next;
      const el = document.getElementById('orderSpxFilter');
      if (el) el.value = next;
    } else if (kind === 'payos') {
      const next = orderFilter.paymentMethod === 'VIETQR_PAYOS' ? 'ALL' : 'VIETQR_PAYOS';
      orderFilter.paymentMethod = next;
      const el = document.getElementById('orderPayMethodFilter');
      if (el) el.value = next;
    }
    orderFilter.page = 1;
    syncOrderFilterControlsUI();
    loadOrders();
  }

  function toggleOrderAdvFilterPopover(event) {
    if (event) {
      event.preventDefault();
      event.stopPropagation();
    }
    const pop = document.getElementById('orderAdvFilterPopover');
    if (pop) pop.classList.toggle('is-open');
  }

  function closeOrderAdvFilterPopover() {
    const pop = document.getElementById('orderAdvFilterPopover');
    if (pop) pop.classList.remove('is-open');
  }

  function clearAllOrderFilters() {
    orderFilter.status = 'ALL';
    orderFilter.paymentStatus = 'ALL';
    orderFilter.paymentMethod = 'ALL';
    orderFilter.addressType = 'ALL';
    orderFilter.spxStatus = 'ALL';
    orderFilter.slaFilter = 'ALL';
    orderFilter.dateRange = 'ALL';
    orderFilter.sortBy = 'newest';
    orderFilter.search = '';
    orderFilter.page = 1;
    delete orderFilter.preStage;

    const setVal = (id, v) => { const el = document.getElementById(id); if (el) el.value = v; };
    setVal('orderSearchInput', '');
    setVal('orderDateRangeFilter', 'ALL');
    setVal('orderSortFilter', 'newest');
    setVal('orderPayStatusFilter', 'ALL');
    setVal('orderPayMethodFilter', 'ALL');
    setVal('orderAddressTypeFilter', 'ALL');
    setVal('orderSpxFilter', 'ALL');

    document.querySelectorAll('.order-tab-btn').forEach(btn => {
      btn.classList.toggle('active', btn.dataset.status === 'ALL');
    });
    const subBar = document.getElementById('preorderSubFilterBar');
    if (subBar) subBar.style.display = 'none';

    closeOrderAdvFilterPopover();
    syncOrderFilterControlsUI();
    loadOrders();
  }

  function toggleInlineSpxPopover(orderId, event) {
    if (event) {
      event.preventDefault();
      event.stopPropagation();
    }
    const oid = Number(orderId);
    activeInlineSpxOrderId = (activeInlineSpxOrderId === oid) ? null : oid;
    renderOrdersTable(cachedOrders);
    if (activeInlineSpxOrderId === oid) {
      setTimeout(() => {
        const input = document.getElementById(`inlineSpxInput_${oid}`);
        if (input) input.focus();
      }, 20);
    }
  }

  function closeInlineSpxPopover() {
    if (activeInlineSpxOrderId == null) return;
    activeInlineSpxOrderId = null;
    renderOrdersTable(cachedOrders);
  }

  async function pasteInlineSpxCode(orderId, event) {
    if (event) event.stopPropagation();
    const input = document.getElementById(`inlineSpxInput_${orderId}`);
    if (!input) return;
    try {
      const txt = await navigator.clipboard.readText();
      if (txt && txt.trim()) {
        input.value = txt.trim().toUpperCase();
        input.focus();
      }
    } catch (_) {
      adminToast('Không thể đọc clipboard, vui lòng dán trực tiếp (Ctrl+V)', 'info');
    }
  }

  async function saveInlineSpxTracking(orderId, event) {
    if (event) {
      event.preventDefault();
      event.stopPropagation();
    }
    const input = document.getElementById(`inlineSpxInput_${orderId}`);
    const code = String(input?.value || '').trim().toUpperCase();
    if (!code || code.length < 4) {
      adminToast('Vui lòng nhập mã vận đơn SPX hợp lệ (tối thiểu 4 ký tự).', 'warning');
      if (input) input.focus();
      return;
    }
    const saveBtn = document.getElementById(`inlineSpxSaveBtn_${orderId}`);
    if (saveBtn) {
      saveBtn.disabled = true;
      saveBtn.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> Đang lưu...';
    }
    try {
      const res = await api.put(`/api/admin/orders/${orderId}/tracking`, {
        trackingCode: code,
        carrier: 'SPX Express',
        autoShip: true
      });
      if (res && res.success) {
        activeInlineSpxOrderId = null;
        adminToast(res.message || `Đã gán mã SPX ${code} và chuyển Đang giao!`, 'success');
        if (res.data) applyLocalOrderUpdate(res.data);
        if (api && typeof api.emitRealtimeSync === 'function') {
          api.emitRealtimeSync('ORDER_UPDATED', { order: res.data, orderCode: res.data?.code });
        }
        loadOrders(true);
        scheduleQuietAdminRefresh({ includeDashboard: true });
      } else {
        throw new Error(res?.message || 'Không thể lưu mã SPX');
      }
    } catch (err) {
      adminToast(err.message || 'Lỗi gán mã vận đơn SPX', 'error');
      if (saveBtn) {
        saveBtn.disabled = false;
        saveBtn.innerHTML = '<i class="fa-solid fa-check"></i> Lưu &amp; Giao';
      }
    }
  }

  async function loadOrders(silent = false) {
    if (_isLoadingOrders) return;
    _isLoadingOrders = true;

    if (!silent) {
      startProgressBar();
      const tbody = document.getElementById('ordersTbody');
      if (tbody && (!cachedOrders || cachedOrders.length === 0)) {
        renderTableSkeletons('ordersTbody', 8, isCurrentSuperAdmin() ? 5 : 4);
      }
    }
    try {
      const res = await api.get('/api/admin/orders', orderFilter);
      if (res.success && res.data) {
        cachedOrders = res.data;
        (res.data || []).forEach(o => { if (o && o.code) adminKnownOrderCodes.add(o.code); });

        // Đồng bộ snapshot ngay để poller ngầm không re-render lại gây chớp nháy
        const orderSnapshot = buildAdminOrderSnapshot(res.data);
        const countsSnapshot = JSON.stringify(res.counts || {});
        window._lastAdminOrderSnapshot = orderSnapshot;
        window._lastAdminCountsSnapshot = countsSnapshot;

        renderOrdersTable(cachedOrders);
        updateOrderTabBadges(res.counts);
        if (res.sla) renderOrderSlaViews(res.sla);
        syncOrderFilterControlsUI();
        renderOrdersPagination(res.pagination);
      }
    } catch (err) {
      if (!silent) adminToast('Không thể tải danh sách đơn hàng: ' + err.message, 'error');
    } finally {
      _isLoadingOrders = false;
      if (!silent) finishProgressBar();
    }
  }

  function setOrderTab(status) {
    orderFilter.status = status;
    orderFilter.slaFilter = status === 'TODAY' ? 'today' : 'ALL';
    orderFilter.page = 1;

    document.querySelectorAll('.order-tab-btn').forEach(btn => {
      btn.classList.toggle('active', btn.dataset.status === status);
    });

    const subBar = document.getElementById('preorderSubFilterBar');
    if (subBar) {
      if (status === 'PRE_ORDER') {
        subBar.style.display = 'block';
        if (!orderFilter.preStage) orderFilter.preStage = 'ALL';
        document.querySelectorAll('.preorder-sub-btn').forEach(btn => {
          btn.classList.toggle('active', btn.dataset.prestage === orderFilter.preStage);
        });
      } else {
        subBar.style.display = 'none';
        delete orderFilter.preStage;
      }
    }

    syncOrderFilterControlsUI();
    loadOrders(true);
  }

  function setPreOrderSubStage(stage) {
    orderFilter.preStage = stage;
    orderFilter.page = 1;

    document.querySelectorAll('.preorder-sub-btn').forEach(btn => {
      btn.classList.toggle('active', btn.dataset.prestage === stage);
    });

    loadOrders(true);
  }

  const handleOrderSearchDebounced = debounce((val) => {
    orderFilter.search = val.trim();
    orderFilter.page = 1;
    syncOrderFilterControlsUI();
    loadOrders();
  }, 350);

  function handleOrderFilterChange() {
    orderFilter.paymentStatus = document.getElementById('orderPayStatusFilter')?.value || 'ALL';
    orderFilter.paymentMethod = document.getElementById('orderPayMethodFilter')?.value || 'ALL';
    orderFilter.addressType = document.getElementById('orderAddressTypeFilter')?.value || 'ALL';
    orderFilter.spxStatus = document.getElementById('orderSpxFilter')?.value || 'ALL';
    orderFilter.dateRange = document.getElementById('orderDateRangeFilter')?.value || 'ALL';
    orderFilter.sortBy = document.getElementById('orderSortFilter')?.value || 'newest';
    orderFilter.page = 1;
    syncOrderFilterControlsUI();
    loadOrders();
  }

  function filterPayosOrders() {
    toggleOrderQuickFilter('payos');
  }

  function updateOrderTabBadges(counts) {
    if (!counts) return;
    const map = {
      tabCountAll: counts.all,
      tabCountToday: counts.today ?? cachedOrderSla?.todayTotal ?? 0,
      tabCountPending: counts.pending,
      tabCountConfirmed: counts.confirmed,
      tabCountPreparing: counts.preparing,
      tabCountShipping: counts.shipping,
      tabCountDelivered: counts.delivered,
      tabCountCancelled: counts.cancelled,
      tabCountPreOrder: counts.preOrder || counts.countPreOrder || 0
    };
    for (const [id, count] of Object.entries(map)) {
      const el = document.getElementById(id);
      if (el) el.textContent = count || 0;
    }

    if (counts.preStages) {
      const preMap = {
        preCountAll: counts.preStages.all || 0,
        preCountNeedDeposit: counts.preStages.needDeposit || 0,
        preCountWaitingGoods: counts.preStages.waitingGoods || 0,
        preCountGoodsArrived: counts.preStages.goodsArrived || 0,
        preCountShipped: counts.preStages.shipped || 0
      };
      for (const [id, count] of Object.entries(preMap)) {
        const el = document.getElementById(id);
        if (el) el.textContent = count;
      }
    }
  }

  function renderPaymentBadge(paymentStatus, paymentMethod, order = {}) {
    const isPayOS = paymentMethod === 'VIETQR_PAYOS' || paymentMethod === 'PAYOS';

    if (paymentStatus === 'PAID') {
      return `
        <span class="status-badge" style="background:#ecfdf5; color:#047857; border:1.5px solid #10b981; font-weight:800; font-size:11px; padding:3px 8px; border-radius:5px; display:inline-flex; align-items:center; gap:4px; box-shadow:0 1px 2px rgba(16,185,129,0.15);">
          <i class="fa-solid fa-circle-check" style="color:#059669;"></i> ${isPayOS ? t('pay_vietqr_auto_paid', 'VietQR Auto • Đã thanh toán') : t('pay_full_paid_badge', 'ĐÃ THANH TOÁN 100%')}
        </span>
        <div style="font-size:10px; color:#059669; margin-top:2px; font-weight:700;">
          <i class="fa-solid fa-shield-check"></i> ${t('pay_received_shop', 'Đã nhận đủ tiền vào TK Shop')}
        </div>
      `;
    }

    if (paymentStatus === 'PARTIALLY_PAID') {
      return `
        <span class="status-badge" style="background:#eff6ff; color:#1d4ed8; border:1.5px solid #3b82f6; font-weight:800; font-size:11px; padding:3px 8px; border-radius:5px; display:inline-flex; align-items:center; gap:4px; box-shadow:0 1px 2px rgba(59,130,246,0.15);">
          <i class="fa-solid fa-circle-check" style="color:#2563eb;"></i> ${isPayOS ? t('pay_vietqr_auto_deposit', 'VietQR Auto • Đã nhận cọc') : t('pay_partial_badge', 'ĐÃ NHẬN TIỀN CỌC')}
        </span>
        <div style="font-size:10px; color:#1e40af; margin-top:2px; font-weight:700;">
          <i class="fa-solid fa-shield-check"></i> ${t('pay_received_mb', 'Đã nhận cọc vào TK MB Bank')}
        </div>
      `;
    }

    if (paymentStatus === 'REFUND_PENDING') {
      return `<span class="status-badge" style="background:#fef3c7; color:#b45309; border:1px solid #fde68a; font-weight:700;"><i class="fa-solid fa-rotate-left"></i> ${t('pay_refund_pending', 'Chờ hoàn tiền')}</span>`;
    }
    if (paymentStatus === 'REFUNDED') {
      return `<span class="status-badge" style="background:#f1f5f9; color:#475569; border:1px solid #cbd5e1; font-weight:700;"><i class="fa-solid fa-clock-rotate-left"></i> ${t('pay_refunded', 'Đã hoàn tiền')}</span>`;
    }

    // Đơn COD
    if (paymentMethod === 'COD') {
      return `
        <span class="status-badge" style="background:#f1f5f9; color:#475569; border:1px solid #cbd5e1; font-weight:700; font-size:11px; padding:3px 7px; display:inline-flex; align-items:center; gap:4px;">
          <i class="fa-solid fa-hand-holding-dollar"></i> ${t('pay_cod_on_delivery', 'Thu COD khi giao')}
        </span>
        <div style="font-size:10px; color:#64748b; margin-top:2px; font-weight:600;">
          <i class="fa-solid fa-truck-fast"></i> ${t('pay_spx_cod_collect', 'Bưu tá SPX thu tiền khi phát')}
        </div>
      `;
    }

    // Trường hợp UNPAID (VietQR PayOS, MB Bank, Đặt Cọc):
    const hasTransferSignal = Boolean(order?.hasReportedTransfer);
    if (hasTransferSignal) {
      return `
        <span class="status-badge" style="background:#eff6ff; color:#1d4ed8; border:1.5px solid #60a5fa; font-weight:800; font-size:11px; padding:3px 8px; border-radius:5px; display:inline-flex; align-items:center; gap:4px; box-shadow:0 1px 3px rgba(37,99,235,0.2);">
          <i class="fa-solid fa-bell fa-shake" style="color:#2563eb;"></i> ${t('pay_cust_reported_mb', 'KHÁCH BÁO ĐÃ CK MB!')}
        </span>
        <div style="font-size:10px; color:#1d4ed8; margin-top:2px; font-weight:800; line-height:1.2;">
          <i class="fa-solid fa-building-columns"></i> ${t('pay_check_mb_now', 'Check TK MB Bank • Duyệt ngay')}
        </div>
      `;
    }

    const isLegacyManualBank = paymentMethod === 'BANK_TRANSFER';
    return `
      <span class="status-badge" style="background:#fee2e2; color:#b91c1c; border:1.5px solid #f87171; font-weight:800; font-size:11px; padding:3px 8px; border-radius:5px; display:inline-flex; align-items:center; gap:4px; box-shadow:0 1px 2px rgba(239,68,68,0.12);">
        <i class="fa-solid fa-clock-rotate-left" style="color:#dc2626;"></i> ${t('pay_unpaid_badge', 'CHƯA CHUYỂN KHOẢN')}
      </span>
      <div style="font-size:10px; color:#c2410c; margin-top:2px; font-weight:700; line-height:1.2;">
        <i class="fa-solid ${isLegacyManualBank ? 'fa-building-columns' : 'fa-bolt'}"></i> ${isLegacyManualBank ? t('pay_unpaid_auto_cancel', 'Check TK MB Bank • (Tự hủy sau 5p)') : 'PayOS VietQR • (Tự hủy sau 5p)'}
      </div>
    `;
  }

  function renderOrderBadge(status, isPreOrder = false, isGoodsArrived = false) {
    if (isPreOrder) {
      if (status === 'PENDING') {
        return `<span class="status-badge" style="background:#fef3c7; color:#b45309; border:1px solid #fde68a; font-weight:700;"><i class="fa-solid fa-hourglass-half"></i> ${t('pre_waiting_deposit', 'Chờ duyệt cọc')}</span>`;
      }
      if (status === 'CONFIRMED' && !isGoodsArrived) {
        return `<span class="status-badge" style="background:#ede9fe; color:#6d28d9; border:1px solid #ddd6fe; font-weight:700;"><i class="fa-solid fa-hourglass-half"></i> ${t('pre_waiting_goods', 'Chờ hãng gửi về')}</span>`;
      }
      if (status === 'PREPARING' || (status === 'CONFIRMED' && isGoodsArrived)) {
        return `<span class="status-badge" style="background:#dcfce7; color:#15803d; border:1px solid #bbf7d0; font-weight:700;"><i class="fa-solid fa-boxes-packing"></i> ${t('pre_goods_arrived', 'Hàng đã về kho')}</span>`;
      }
    }
    const statusMap = {
      PENDING: { text: t('order_status_pending', 'Chờ duyệt'), bg: '#fef3c7', color: '#b45309', icon: 'fa-hourglass-half' },
      CONFIRMED: { text: t('order_status_confirmed', 'Đã duyệt'), bg: '#eff6ff', color: '#1d4ed8', icon: 'fa-check' },
      PREPARING: { text: t('order_status_preparing', 'Đang đóng gói'), bg: '#f3e8ff', color: '#7e22ce', icon: 'fa-box' },
      SHIPPING: { text: t('order_status_shipping', 'Đang giao SPX'), bg: '#ffedd5', color: '#c2410c', icon: 'fa-truck-fast' },
      DELIVERED: { text: t('order_status_delivered', 'Đã giao thành công'), bg: '#ecfdf5', color: '#047857', icon: 'fa-circle-check' },
      CANCELLED: { text: t('order_status_cancelled', 'Đã hủy'), bg: '#fee2e2', color: '#b91c1c', icon: 'fa-ban' }
    };
    const s = statusMap[status] || { text: status, bg: '#f1f5f9', color: '#334155', icon: 'fa-circle' };
    return `<span class="status-badge" style="background:${s.bg}; color:${s.color}; border:1px solid rgba(0,0,0,0.06); font-weight:700;"><i class="fa-solid ${s.icon}"></i> ${s.text}</span>`;
  }

  const revealedPhoneOrders = new Set();

  function maskPhoneNumber(phone) {
    if (!phone) return '09•• ••• •••';
    const cleaned = String(phone).replace(/\s+/g, '');
    if (cleaned.length < 8) return '••••••••';
    return cleaned.slice(0, 4) + ' ••• ' + cleaned.slice(-3);
  }

  function togglePhoneMask(orderId) {
    const oId = Number(orderId);
    if (revealedPhoneOrders.has(oId)) {
      revealedPhoneOrders.delete(oId);
    } else {
      revealedPhoneOrders.add(oId);
    }
    const span = document.getElementById(`phoneMask_${oId}`);
    const btn = document.getElementById(`btnPhoneMask_${oId}`);
    const order = (cachedOrders || []).find(o => o.id == oId);
    const realPhone = (order && ((order.customer && order.customer.phone) || order.phone)) || '';

    if (span && btn) {
      if (revealedPhoneOrders.has(oId)) {
        span.textContent = realPhone;
        span.style.color = '#059669';
        btn.innerHTML = '<i class="fa-solid fa-eye-slash"></i>';
        btn.title = 'Ẩn số điện thoại bảo mật';
      } else {
        span.textContent = maskPhoneNumber(realPhone);
        span.style.color = '#334155';
        btn.innerHTML = '<i class="fa-solid fa-eye"></i>';
        btn.title = 'Hiện đầy đủ số điện thoại';
      }
    }
  }

  async function copyOrderCustomer3Lines(orderId, evt) {
    if (evt && evt.stopPropagation) evt.stopPropagation();
    try {
      const order = await getOrderFromCacheOrApi(orderId);
      if (!order) return;
      const custName = (order.customer && order.customer.fullName) || order.fullName || order.FullName || '';
      const custPhone = (order.customer && order.customer.phone) || order.phone || order.Phone || '';
      const custAddr = (order.customer && order.customer.address) || order.address || order.Address || '';
      const lines = [
        String(custPhone || '').trim(),
        String(custName || '').trim(),
        String(custAddr || '').trim()
      ].join('\n');
      copyTextToClipboard(lines, t('copy_info_success', 'Đã copy 3 dòng thông tin khách hàng!'));
    } catch (err) {
      adminToast(err.message || 'Copy error', 'error');
    }
  }
  window.copyOrderCustomer3Lines = copyOrderCustomer3Lines;

  let _isUpdatingOrderQty = false;
  async function updateAdminOrderItemQty(orderId, orderItemId, nextQty) {
    if (_isUpdatingOrderQty || !orderId || !orderItemId) return;
    const qty = Math.max(1, parseInt(nextQty, 10) || 1);
    _isUpdatingOrderQty = true;
    try {
      const res = await api.patch(`/api/admin/orders/${orderId}/items`, {
        orderItemId: Number(orderItemId),
        quantity: qty
      });
      if (res && res.success && res.data) {
        adminToast(t('order_qty_updated', res.message || 'Đã cập nhật số lượng và tính lại giá đơn hàng!'), 'success');
        applyLocalOrderUpdate(res.data);
        if (api && typeof api.emitRealtimeSync === 'function') {
          api.emitRealtimeSync('ORDER_UPDATED', { order: res.data, orderCode: res.data.code });
        }
        await viewOrderDetail(orderId);
      } else {
        adminToast(res?.message || 'Không thể cập nhật số lượng', 'error');
      }
    } catch (err) {
      adminToast(err.message || 'Lỗi cập nhật số lượng', 'error');
    } finally {
      _isUpdatingOrderQty = false;
    }
  }
  window.updateAdminOrderItemQty = updateAdminOrderItemQty;

  function copyOrderCode(code, evt) {
    if (evt && evt.stopPropagation) evt.stopPropagation();
    if (!code) return;
    const cleanCode = code.startsWith('#') ? code : `#${code}`;
    navigator.clipboard.writeText(cleanCode).then(() => {
      adminToast(`Đã sao chép mã đơn: ${cleanCode}`, 'success');
    }).catch(() => {
      adminToast(`Mã đơn: ${cleanCode}`, 'info');
    });
  }

  function formatOrderDateTime(d) {
    if (!d) return '--:--';
    try {
      const dt = new Date(d);
      if (isNaN(dt.getTime())) return String(d);
      const pad = n => String(n).padStart(2, '0');
      return `${pad(dt.getDate())}/${pad(dt.getMonth() + 1)}/${dt.getFullYear()} ${pad(dt.getHours())}:${pad(dt.getMinutes())}`;
    } catch (e) {
      return String(d);
    }
  }

  function renderOrderItemsPreview(items) {
    if (!items || !items.length) {
      return `<span style="font-size:11px; color:#94a3b8; font-style:italic;">${escapeHtml(t('order_no_items', '(Chưa có sản phẩm)'))}</span>`;
    }
    const rendered = items.slice(0, 2).map(it => {
      const isCard = (it.packagingOption || it.PackagingOption || it.packType) === 'card';
      const packBadge = isCard
        ? '<span class="badge-order-pack card"><i class="fa-solid fa-shield-halved"></i> Card</span>'
        : '<span class="badge-order-pack box"><i class="fa-solid fa-cube"></i> Box</span>';
      
      const pid = it.productId || it.ProductId || it.id;
      let itName = it.name || it.productName || it.ProductName || '';
      let img = it.imageUrl || it.ImageUrl || it.productImage || it.image || '';
      if ((!itName || !img || img.includes('hero-banner')) && pid) {
        const pMatch = (cachedProducts && cachedProducts.length) ? cachedProducts.find(p => (p.id || p.ProductId) == pid) : null;
        if (pMatch) {
          if (!itName || itName === 'Mô hình 1:64') itName = pMatch.name || pMatch.Name;
          if (!img || img.includes('hero-banner')) img = pMatch.imageUrl || pMatch.ImageUrl || pMatch.image;
        }
      }
      if (!itName) itName = 'Mô hình Diecast 1:64';
      if (!img) img = 'image/hero-banner.jpg';
      let finalImg = resolveAdminImageUrl(img);

      return `
        <div class="order-item-chip" title="${escapeHtml(itName)}">
          <img src="${finalImg}" onerror="this.onerror=null; this.src='../image/hero-banner.jpg';" alt="" style="width:24px; height:24px; object-fit:contain; border-radius:4px; border:1px solid #e2e8f0; background:#fff; flex-shrink:0;">
          <div style="flex:1; min-width:0; overflow:hidden;">
            <div style="white-space:nowrap; overflow:hidden; text-overflow:ellipsis; max-width:160px; font-weight:700; font-size:11.5px; color:var(--admin-text-main);">
              ${escapeHtml(itName)}
            </div>
            <div style="display:flex; align-items:center; gap:5px; margin-top:1px;">
              ${packBadge}
              <span style="font-size:10.5px; font-weight:800; color:#475569;">×${it.quantity || 1}</span>
            </div>
          </div>
        </div>
      `;
    }).join('');

    const moreCount = items.length - 2;
    return rendered + (moreCount > 0 ? `<div style="font-size:10.5px; color:#2563eb; font-weight:700; margin-left:4px;">+ ${moreCount} ${escapeHtml(t('items_more', 'mẫu xe khác...'))}</div>` : '');
  }

  function printOrderInvoice(orderId) {
    const o = (cachedOrders || []).find(item => item.id == orderId);
    if (!o) {
      adminToast('Không tìm thấy dữ liệu đơn hàng để in', 'error');
      return;
    }
    const custName = (o.customer && o.customer.fullName) || o.fullName || 'Khách hàng';
    const custAddr = (o.customer && o.customer.address) || o.address || 'Tại shop';
    const custPhone = (o.customer && o.customer.phone) || o.phone || '';
    const shippingFee = Number(o.shippingFee ?? o.ShippingFee ?? 11000);
    const orderTotal = Number(o.total ?? o.totalAmount ?? 0);
    const productPayable = Number(o.productPayable ?? Math.max(0, orderTotal - shippingFee));
    const depositPaid = Number(o.depositAmount ?? o.DepositAmount ?? 0);
    const isPaid = o.paymentStatus === 'PAID';
    const isPartialDeposit = o.paymentMethod === 'DEPOSIT' || (depositPaid > 0 && depositPaid < productPayable);
    const paidToShop = Number(o.paidToShopAmount ?? (isPaid ? productPayable : (isPartialDeposit ? depositPaid : 0)));
    const remainingProduct = (isPaid || o.status === 'DELIVERED') ? 0 : (isPartialDeposit ? Math.max(0, productPayable - depositPaid) : (o.paymentMethod === 'COD' ? productPayable : 0));
    const payableOnDelivery = Number(o.payableOnDelivery ?? ((o.status === 'DELIVERED' || o.status === 'CANCELLED') ? 0 : (remainingProduct + shippingFee)));
    const items = o.items || [];

    const printWin = window.open('', '_blank', 'width=800,height=700');
    if (!printWin) {
      adminToast('Trình duyệt đã chặn popup in. Vui lòng cho phép popup!', 'warning');
      return;
    }

    const rowsHtml = items.map((it, idx) => `
      <tr style="border-bottom:1px solid #e2e8f0;">
        <td style="padding:8px; text-align:center;">${idx + 1}</td>
        <td style="padding:8px;">
          <strong>${escapeHtml(it.name || it.productName || 'Mô hình')}</strong>
          <div style="font-size:11px; color:#64748b;">SKU: ${escapeHtml(it.sku || '-')} &bull; Quy cách: <strong>${(it.packagingOption || it.PackagingOption) === 'card' ? 'Bản Card (Vỉ Blister)' : 'Bản Box (Hộp giấy)'}</strong></div>
        </td>
        <td style="padding:8px; text-align:center;">${it.quantity || 1}</td>
        <td style="padding:8px; text-align:right;">${formatVND(it.unitPrice || 0)}</td>
        <td style="padding:8px; text-align:right;"><strong>${formatVND(it.lineTotal || ((it.unitPrice || 0) * (it.quantity || 1)))}</strong></td>
      </tr>
    `).join('');

    printWin.document.write(`
      <!DOCTYPE html>
      <html>
      <head>
        <title>Phiếu Giao Hàng #${escapeHtml(o.code)} - Mini GT Store</title>
        <style>
          body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; padding: 25px; color: #0f172a; margin: 0; }
          .header { display: flex; justify-content: space-between; align-items: center; border-bottom: 2px solid #e10600; padding-bottom: 15px; margin-bottom: 20px; }
          .logo { font-size: 22px; font-weight: 900; color: #e10600; letter-spacing: -0.5px; }
          .order-meta { text-align: right; font-size: 13px; color: #475569; }
          .customer-box { background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 8px; padding: 14px; margin-bottom: 20px; font-size: 13px; line-height: 1.5; }
          table { width: 100%; border-collapse: collapse; margin-bottom: 20px; font-size: 13px; }
          th { background: #f1f5f9; padding: 10px 8px; text-align: left; font-weight: 700; border-bottom: 1px solid #cbd5e1; }
          .total-box { margin-left: auto; width: 300px; font-size: 13px; line-height: 1.8; }
          .total-row { display: flex; justify-content: space-between; }
          .total-final { font-size: 16px; font-weight: 800; color: #e10600; border-top: 1px solid #cbd5e1; padding-top: 6px; margin-top: 6px; }
          .footer-note { margin-top: 35px; text-align: center; font-size: 12px; color: #64748b; border-top: 1px dashed #cbd5e1; padding-top: 15px; }
          @media print { .no-print { display: none; } body { padding: 0; } }
        </style>
      </head>
      <body>
        <div class="no-print" style="margin-bottom:15px; display:flex; justify-content:space-between; align-items:center;">
          <button onclick="window.print()" style="background:#e10600; color:#fff; border:none; padding:8px 18px; border-radius:6px; font-weight:700; cursor:pointer;">In Phiếu Giao Hàng</button>
          <span style="font-size:12px; color:#64748b;">(Có thể bấm Ctrl+P để in hoặc lưu PDF)</span>
        </div>
        <div class="header">
          <div>
            <div class="logo">MINI GT BIÊN HÒA STORE</div>
            <div style="font-size:12px; color:#475569; margin-top:2px;">Mô hình tĩnh Diecast 1:64 chính hãng cao cấp</div>
            <div style="font-size:11px; color:#64748b;">Hotline / Zalo: 0981.903.400 &bull; Biên Hòa, Đồng Nai</div>
          </div>
          <div class="order-meta">
            <div style="font-size:16px; font-weight:800; color:#e10600;">#${escapeHtml(o.code)}</div>
            <div>Ngày đặt: ${new Date(o.createdAt || Date.now()).toLocaleDateString('vi-VN')}</div>
            ${o.trackingCode ? `<div style="font-weight:700; color:#ea580c; margin-top:3px;">SPX: ${escapeHtml(o.trackingCode)}</div>` : ''}
          </div>
        </div>

        <div class="customer-box">
          <div style="font-weight:700; font-size:14px; margin-bottom:4px; color:#0f172a;">Người nhận: ${escapeHtml(custName)}</div>
          <div>Số điện thoại: <strong>${escapeHtml(custPhone)}</strong></div>
          <div>Địa chỉ giao: ${escapeHtml(custAddr)}</div>
          <div>Đơn vị vận chuyển: <strong>SPX Express</strong> ${o.trackingCode ? `(Mã VĐ: ${escapeHtml(o.trackingCode)})` : ''}</div>
        </div>

        <table>
          <thead>
            <tr>
              <th style="width:40px; text-align:center;">STT</th>
              <th>Mô Hình & Quy Cách</th>
              <th style="width:60px; text-align:center;">SL</th>
              <th style="width:110px; text-align:right;">Đơn Giá</th>
              <th style="width:120px; text-align:right;">Thành Tiền</th>
            </tr>
          </thead>
          <tbody>
            ${rowsHtml}
          </tbody>
        </table>

        <div class="total-box">
          <div class="total-row"><span>Tiền hàng (Shop nhận):</span> <strong>${formatVND(productPayable)}</strong></div>
          <div class="total-row" style="color:#0284c7;"><span>Phí ship (SPX Express):</span> <strong>${shippingFee === 0 ? '0 đ (Freeship)' : formatVND(shippingFee)}</strong></div>
          <div class="total-row" style="border-top:1px dashed #cbd5e1; padding-top:4px; font-weight:700;"><span>Tổng giá trị đơn:</span> <strong>${formatVND(orderTotal)}</strong></div>
          ${paidToShop > 0 ? `<div class="total-row" style="color:#2563eb;"><span>${isPartialDeposit ? 'Đã cọc cho Shop:' : 'Đã chuyển khoản cho Shop:'}</span> <strong>-${formatVND(paidToShop)}</strong></div>` : ''}
          <div class="total-row total-final">
            <span>${payableOnDelivery === 0 ? 'ĐÃ TẤT TOÁN:' : 'BƯU TÁ SPX THU KHI GIAO:'}</span>
            <span>${payableOnDelivery === 0 ? '0 đ (Không thu thêm)' : formatVND(payableOnDelivery)}</span>
          </div>
        </div>

        <div class="footer-note">
          <p style="margin:0 0 4px 0; font-weight:600;">Cảm ơn quý khách đã tin tưởng và đồng hành cùng Mini GT Biên Hòa Store!</p>
          <p style="margin:0;">Vui lòng quay video mở kiện hàng seal để được hỗ trợ bảo hành chính hãng tốt nhất.</p>
        </div>
      </body>
      </html>
    `);
    printWin.document.close();
  }

  function getDateGroupKey(dateStr) {
    if (!dateStr) return t('date_unknown', 'Đơn không rõ ngày');
    try {
      const dt = new Date(dateStr);
      if (isNaN(dt.getTime())) return t('date_unknown', 'Đơn không rõ ngày');
      const pad = n => String(n).padStart(2, '0');
      const day = dt.getDate();
      const month = dt.getMonth() + 1;
      const year = dt.getFullYear();

      const now = new Date();
      const todayStr = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;

      const yesterday = new Date(now);
      yesterday.setDate(now.getDate() - 1);
      const yesterdayStr = `${yesterday.getFullYear()}-${pad(yesterday.getMonth() + 1)}-${pad(yesterday.getDate())}`;

      const currStr = `${year}-${pad(month)}-${pad(day)}`;

      if (currStr === todayStr) {
        return `${t('date_today', 'Hôm nay')} — ${pad(day)}/${pad(month)}/${year}`;
      } else if (currStr === yesterdayStr) {
        return `${t('date_yesterday', 'Hôm qua')} — ${pad(day)}/${pad(month)}/${year}`;
      } else {
        return `${t('date_prefix', 'Ngày')} ${pad(day)}/${pad(month)}/${year}`;
      }
    } catch (e) {
      return t('date_unknown', 'Đơn không rõ ngày');
    }
  }

  function renderOrdersTable(orders) {
    const tbody = document.getElementById('ordersTbody');
    if (!tbody) return;

    const isSuper = isCurrentSuperAdmin();
    const colSpan = isSuper ? 5 : 4;

    if (!orders || !orders.length) {
      tbody.innerHTML = `<tr><td colspan="${colSpan}" style="text-align:center; padding:2.5rem; color:#64748b;">${t('orders_empty', 'Không tìm thấy đơn hàng nào phù hợp với bộ lọc')}</td></tr>`;
      return;
    }

    // Đếm số lượng đơn của từng nhóm ngày trên trang hiện tại & lập Map tra cứu VIP O(1)
    const groupCounts = {};
    orders.forEach(o => {
      const k = getDateGroupKey(o.createdAt || o.created_at);
      groupCounts[k] = (groupCounts[k] || 0) + 1;
    });

    const userByIdMap = new Map();
    const userByPhoneMap = new Map();
    if (Array.isArray(cachedUsers)) {
      cachedUsers.forEach(u => {
        if (u.userId) userByIdMap.set(Number(u.userId), u);
        if (u.phone) {
          const clean = String(u.phone).replace(/\D/g, '');
          if (clean) userByPhoneMap.set(clean, u);
        }
      });
    }

    let lastGroup = null;
    const rowsHtml = [];

    orders.forEach(o => {
      const currentGroup = getDateGroupKey(o.createdAt || o.created_at);
      if (currentGroup !== lastGroup) {
        lastGroup = currentGroup;
        const countInGroup = groupCounts[currentGroup] || 1;
        rowsHtml.push(`
          <tr class="order-date-divider-row">
            <td colspan="${colSpan}">
              <div class="order-date-divider-content">
                <span class="date-badge">
                  <i class="fa-regular fa-calendar-check"></i> <strong>${currentGroup}</strong>
                </span>
                <span class="date-count">${countInGroup} ${t('orders_unit', 'đơn hàng')}</span>
              </div>
            </td>
          </tr>
        `);
      }

      const isPreOrder = Boolean(o.hasPreOrder || o.HasPreOrder);
      const isGoodsArrived = Boolean(o.preOrderNotified || o.PreOrderNotified);
      const isWaitingPreOrder = isPreOrder && !isGoodsArrived;
      const isPickupOrder = String(o.shippingMethod || '').toUpperCase() === 'PICKUP';
      const isTransferOrDeposit = ['VIETQR_PAYOS', 'PAYOS', 'BANK_TRANSFER', 'DEPOSIT'].includes(String(o.paymentMethod || '').toUpperCase());
      const isUnpaid = o.paymentStatus === 'UNPAID' || !o.paymentStatus;

      const custName = (o.customer && o.customer.fullName) || o.fullName || t('cust_fallback_name', 'Khách hàng');
      const custAddr = (o.customer && o.customer.address) || o.address || '';
      const custPhone = (o.customer && o.customer.phone) || o.phone || '';
      const orderTotal = o.total ?? o.totalAmount ?? 0;
      const isPhoneRevealed = revealedPhoneOrders.has(Number(o.id));
      const preOrderExpected = o.preOrderExpected || o.PreOrderExpected || '';

      const createdTime = new Date(o.createdAt || o.created_at || Date.now()).getTime();
      const hoursAge = (Date.now() - createdTime) / (1000 * 60 * 60);
      const isUrgentPending = o.status === 'PENDING' && hoursAge >= 24;
      const isSpxOverdue = ['CONFIRMED', 'PREPARING'].includes(o.status)
        && !isPickupOrder
        && !isWaitingPreOrder
        && !o.trackingCode
        && hoursAge >= 48;
      const daysNoSpx = Math.max(2, Math.floor(hoursAge / 24));

      // Nút thao tác nhanh gọn, phân cấp rõ ràng
      const quickActions = [];
      if (o.status === 'PENDING') {
        if (isTransferOrDeposit && isUnpaid) {
          if (o.paymentMethod === 'DEPOSIT' || (o.depositAmount && Number(o.depositAmount) > 0)) {
            quickActions.push(`<button type="button" class="ord-act-btn is-blue" onclick="confirmPaymentAction(${o.id}, 'deposit')" title="${t('btn_receive_deposit_approve', 'Nhận Cọc & Duyệt')}"><i class="fa-solid fa-money-bill-transfer"></i> Nhận cọc &amp; Duyệt</button>`);
          } else {
            quickActions.push(`<button type="button" class="ord-act-btn is-emerald" onclick="confirmPaymentAction(${o.id}, 'full')" title="${t('btn_receive_full_approve', 'Nhận Tiền & Duyệt')}"><i class="fa-solid fa-circle-dollar-to-slot"></i> Nhận tiền &amp; Duyệt</button>`);
          }
          quickActions.push(`<button type="button" class="ord-act-btn" onclick="changeOrderStatus(${o.id}, 'CONFIRMED')" title="${t('btn_manual_approve', 'Duyệt thủ công')}"><i class="fa-solid fa-check-double"></i> Duyệt</button>`);
        } else {
          quickActions.push(`<button type="button" class="ord-act-btn ${o.paymentMethod === 'COD' ? 'is-amber' : 'is-primary'}" onclick="changeOrderStatus(${o.id}, 'CONFIRMED')" title="${t('btn_approve', 'Duyệt')}"><i class="fa-solid fa-check"></i> ${o.paymentMethod === 'COD' ? 'Duyệt COD' : 'Duyệt'}</button>`);
        }
      } else if (o.status === 'CONFIRMED') {
        if (isWaitingPreOrder) {
          quickActions.push(`<button type="button" class="ord-act-btn is-amber" onclick="markPreOrderArrivedAction(${o.id})" title="${t('btn_preorder_arrived', 'Báo Hàng Về')}"><i class="fa-solid fa-boxes-packing"></i> Báo hàng về</button>`);
        } else if (isPickupOrder) {
          quickActions.push(`<button type="button" class="ord-act-btn is-emerald" onclick="confirmShowroomPickupAction(${o.id})" title="Xác nhận khách đã đến Showroom nhận xe & thanh toán đủ"><i class="fa-solid fa-store"></i> Đã nhận &amp; TT</button>`);
        } else {
          quickActions.push(`<button type="button" class="ord-act-btn is-violet" onclick="changeOrderStatus(${o.id}, 'PREPARING')" title="${t('btn_pack', 'Đóng gói')}"><i class="fa-solid fa-box"></i> Đóng gói</button>`);
        }
      } else if (o.status === 'PREPARING') {
        if (isPickupOrder) {
          quickActions.push(`<button type="button" class="ord-act-btn is-emerald" onclick="confirmShowroomPickupAction(${o.id})" title="Xác nhận khách đã đến Showroom nhận xe & thanh toán đủ"><i class="fa-solid fa-store"></i> Đã nhận &amp; TT</button>`);
        }
      } else if (o.status === 'SHIPPING') {
        quickActions.push(`<button type="button" class="ord-act-btn is-emerald" onclick="changeOrderStatus(${o.id}, 'DELIVERED')" title="${t('btn_delivered', 'Đã giao')}"><i class="fa-solid fa-circle-check"></i> Đã giao</button>`);
      } else if (o.status === 'CANCELLED') {
        const isTransferType = ['VIETQR_PAYOS', 'PAYOS', 'BANK_TRANSFER', 'DEPOSIT'].includes(String(o.paymentMethod || '').toUpperCase()) || Number(o.depositAmount || 0) > 0;
        if (isTransferType) {
          const kind = (o.paymentMethod === 'DEPOSIT' || Number(o.depositAmount || 0) > 0) ? 'deposit' : 'full';
          quickActions.push(`<button type="button" class="ord-act-btn is-emerald" onclick="confirmPaymentAction(${o.id}, '${kind}')" title="${t('btn_restore_approve', 'Khôi phục & Duyệt')}"><i class="fa-solid fa-rotate-left"></i> Khôi phục</button>`);
        }
      }

      if (o.status !== 'CANCELLED' && o.status !== 'PENDING' && o.paymentStatus === 'PARTIALLY_PAID' && o.paymentMethod === 'DEPOSIT') {
        quickActions.push(`<button type="button" class="ord-act-btn" onclick="confirmPaymentAction(${o.id}, 'full')" title="${t('btn_receive_full', 'Xác nhận đã nhận đủ 100%')}"><i class="fa-solid fa-circle-dollar-to-slot"></i> Nhận đủ</button>`);
      }

      if (o.paymentStatus === 'REFUND_PENDING') {
        quickActions.push(`<button type="button" class="ord-act-btn is-amber" onclick="markRefundedAction(${o.id})" title="${t('pay_refunded', 'Đánh dấu đã hoàn tiền')}"><i class="fa-solid fa-hand-holding-dollar"></i> Đã hoàn tiền</button>`);
      }

      quickActions.push(`<button type="button" class="ord-act-btn" onclick="viewOrderDetail(${o.id})" title="${t('btn_detail', 'Xem chi tiết đơn')}"><i class="fa-solid fa-eye"></i> Chi tiết</button>`);
      quickActions.push(`<button type="button" class="ord-act-btn ord-act-icon-only" onclick="printOrderInvoice(${o.id})" title="${t('btn_print', 'In phiếu đơn hàng')}"><i class="fa-solid fa-print"></i></button>`);

      if (['PENDING', 'CONFIRMED', 'PREPARING'].includes(o.status)) {
        quickActions.push(`<button type="button" class="ord-act-btn ord-act-icon-only is-danger-outline" onclick="openCancelOrderModal(${o.id})" title="${t('btn_cancel_order', 'Hủy đơn hàng')}"><i class="fa-solid fa-ban"></i></button>`);
      }

      const canInlineSpx = ['CONFIRMED', 'PREPARING'].includes(o.status) && !isPickupOrder && !isWaitingPreOrder && !o.trackingCode;
      const isInlinePopoverOpen = Number(activeInlineSpxOrderId) === Number(o.id);

      let spxBlockHtml = '';
      if (o.status === 'CANCELLED') {
        const cm = parseAdminCancelMeta(o);
        spxBlockHtml = `
          <div class="admin-cancel-reason-pill ${cm.actorClass}" title="${escapeHtml(cm.actorTitle + ': ' + cm.cleanReason)}">
            <i class="fa-solid ${cm.actorIcon}"></i>
            <strong>${cm.actorTag}:</strong> ${escapeHtml(cm.cleanReason)}
          </div>
        `;
      } else if (isPickupOrder) {
        const rawPd = o.pickupDate || o.pickup_date || '';
        const pdMatch = String(rawPd).match(/^(\d{4})-(\d{2})-(\d{2})/);
        const pdLabel = pdMatch ? ` • Hẹn ${pdMatch[3]}/${pdMatch[2]}` : '';
        spxBlockHtml = ['DELIVERED', 'COMPLETED'].includes(String(o.status || '').toUpperCase())
          ? `<span class="badge-spx-assigned" style="background:#ecfdf5; color:#047857; border-color:#a7f3d0;"><i class="fa-solid fa-store"></i> Showroom • Đã nhận</span>`
          : `<span class="badge-spx-unassigned" style="background:#eff6ff; color:#1d4ed8; border-color:#bfdbfe; cursor:default;"><i class="fa-solid fa-store"></i> Showroom${pdLabel}</span>`;
      } else if (o.trackingCode) {
        spxBlockHtml = `
          <a href="https://spx.vn/vi" target="_blank" rel="noopener noreferrer" class="badge-spx-assigned" style="text-decoration:none;" title="Tra cứu vận đơn SPX Express">
            <i class="fa-solid fa-truck-fast"></i>
            <span class="spx-code-text">${escapeHtml(o.trackingCode)}</span>
            <i class="fa-solid fa-arrow-up-right-from-square" style="font-size:9px; opacity:0.75;"></i>
          </a>
          ${['CONFIRMED', 'PREPARING', 'SHIPPING'].includes(o.status) ? `
            <button type="button" class="ord-act-btn ord-act-icon-only" onclick="openShipSpxModal(${o.id})" title="${t('btn_edit_spx', 'Sửa mã SPX')}"><i class="fa-solid fa-pen"></i></button>
          ` : ''}
        `;
      } else if (isWaitingPreOrder) {
        spxBlockHtml = `<span class="badge-spx-unassigned badge-spx-locked" style="cursor:not-allowed; opacity:0.8;"><i class="fa-solid fa-lock" style="color:#d97706;"></i> Chờ hàng về kho</span>`;
      } else if (canInlineSpx) {
        spxBlockHtml = `
          <button type="button" class="btn-inline-spx-trigger" onclick="toggleInlineSpxPopover(${o.id}, event)" title="Nhập nhanh mã vận đơn SPX ngay tại dòng này">
            <i class="fa-solid fa-plus"></i> Nhập mã SPX
          </button>
          ${isInlinePopoverOpen ? `
            <div class="inline-spx-popover" onclick="event.stopPropagation()">
              <div class="inline-spx-popover-title">
                <span><i class="fa-solid fa-truck-fast" style="color:#ea580c; margin-right:5px;"></i>Gán mã SPX #${escapeHtml(o.code)}</span>
                <button type="button" class="adv-popover-close" onclick="closeInlineSpxPopover()" aria-label="Đóng"><i class="fa-solid fa-xmark"></i></button>
              </div>
              <div class="inline-spx-input-row">
                <input type="text" id="inlineSpxInput_${o.id}" placeholder="VD: SPXVN05612345..." onkeydown="if(event.key==='Enter'){saveInlineSpxTracking(${o.id}, event);}">
                <button type="button" class="ord-act-btn ord-act-icon-only" onclick="pasteInlineSpxCode(${o.id}, event)" title="Dán mã từ clipboard"><i class="fa-regular fa-paste"></i></button>
              </div>
              <div class="inline-spx-actions">
                <button type="button" class="ord-act-btn" onclick="openShipSpxModal(${o.id})">Form đầy đủ</button>
                <button type="button" id="inlineSpxSaveBtn_${o.id}" class="ord-act-btn is-orange" onclick="saveInlineSpxTracking(${o.id}, event)"><i class="fa-solid fa-check"></i> Lưu &amp; Giao</button>
              </div>
            </div>
          ` : ''}
        `;
      } else if (o.status === 'PENDING') {
        spxBlockHtml = `<span style="font-size:11px; color:var(--saas-text-muted);"><i class="fa-regular fa-clock"></i> Chờ duyệt đơn</span>`;
      }

      const financeCellHtml = isSuper ? `
        <td>
          <div class="ord-finance-total">${formatVND(orderTotal)}</div>
          ${(() => {
            const deposit = Number(o.depositAmount || 0);
            const payableOnDeliv = Number(o.payableOnDelivery !== undefined ? o.payableOnDelivery : (o.codAmount !== undefined ? o.codAmount : (deposit > 0 ? Math.max(0, orderTotal - deposit) : (o.paymentMethod === 'COD' ? orderTotal : (o.shippingFee || 11000)))));
            const isPaid = o.paymentStatus === 'PAID';
            const isDeposit = Boolean(o.isPartialDeposit || o.paymentMethod === 'DEPOSIT' || (deposit > 0 && !isPaid));

            if (isDeposit && deposit > 0) {
              return `<div class="ord-finance-sub">Cọc <strong style="color:#2563eb;">${formatVND(deposit)}</strong> • Thu <strong style="color:#c2410c;">${formatVND(payableOnDeliv)}</strong></div>`;
            }
            if (o.paymentMethod === 'COD') {
              return `<div class="ord-finance-sub">${isPickupOrder ? 'Thu Showroom:' : 'COD:'} <strong style="color:#c2410c;">${formatVND(payableOnDeliv)}</strong></div>`;
            }
            return `<div class="ord-finance-sub">${isPaid ? '<span style="color:#059669; font-weight:700;">Đã CK xe</span>' : 'CK 100%'} • Thu <strong>${formatVND(payableOnDeliv)}</strong></div>`;
          })()}
          <div style="margin-top:5px;">
            ${renderPaymentBadge(o.paymentStatus, o.paymentMethod, o)}
          </div>
        </td>
      ` : '';

      rowsHtml.push(`
        <tr>
          <!-- 1. Đơn hàng -->
          <td>
            <div class="col-order-code">
              <span>#${escapeHtml(o.code)}</span>
              <button type="button" class="btn-copy-code" onclick="copyOrderCode('${escapeHtml(o.code)}', event)" title="${escapeHtml(t('order_copy_code_tip', 'Sao chép mã đơn'))}">
                <i class="fa-regular fa-copy"></i>
              </button>
            </div>
            <div style="font-size:11px; color:var(--admin-text-muted); margin-top:3px;">
              <i class="fa-regular fa-clock" style="font-size:10px;"></i> ${formatOrderDateTime(o.createdAt || o.created_at)}
            </div>
            ${isUrgentPending ? `
              <div class="ord-sla-chip is-danger" title="Đơn chờ duyệt quá 24 giờ — ưu tiên xử lý ngay">
                <i class="fa-solid fa-triangle-exclamation"></i> Chờ duyệt &gt;${Math.floor(hoursAge)}h
              </div>
            ` : ''}
            ${isSpxOverdue ? `
              <div class="ord-sla-chip is-warn" title="Đơn đã duyệt/đóng gói quá 48 giờ nhưng chưa có mã SPX">
                <i class="fa-solid fa-truck-fast"></i> Quá ${daysNoSpx} ngày chưa có SPX
              </div>
            ` : ''}
            ${isPreOrder ? `
              <div style="margin-top:4px;">
                <span style="font-size:10px; font-weight:700; color:#7c3aed; background:#f5f3ff; border:1px solid #ddd6fe; padding:1px 6px; border-radius:4px; display:inline-flex; align-items:center; gap:3px;">
                  <i class="fa-solid fa-bolt"></i> PRE-ORDER${preOrderExpected ? ` • ${escapeHtml(preOrderExpected)}` : ''}
                </span>
              </div>
            ` : ''}
          </td>

          <!-- 2. Khách hàng & Giao nhận -->
          <td>
            <div style="font-weight:700; color:var(--admin-text-main); font-size:12.5px; display:flex; align-items:center; gap:5px; flex-wrap:wrap;">
              <span>${escapeHtml(custName)}</span>
              ${(() => {
                const orderUid = Number(o.userId || 0);
                if (!orderUid) {
                  return `<span class="vip-badge is-guest" style="background:#f1f5f9; color:#475569; border:1px solid #cbd5e1; padding:1px 6px; border-radius:99px; font-weight:700; font-size:10px; display:inline-flex; align-items:center; gap:3px;" title="Đơn đặt không cần đăng nhập (không liên kết tài khoản hội viên)"><i class="fa-solid fa-user"></i> Khách vãng lai</span>`;
                }
                const custMatch = userByIdMap.get(orderUid) || null;
                const custTotalSpent = Number((custMatch ? custMatch.totalSpent : 0) || o.userTotalSpent || (o.customer && o.customer.userTotalSpent) || 0);
                const custVip = (o.vip && o.vip.level) ? o.vip : getCustomerVipInfo(custTotalSpent);
                return `<span class="vip-badge vip-${custVip.level}" style="background:${custVip.bg}; color:${custVip.color}; border:1px solid ${custVip.border}; padding:1px 6px; border-radius:99px; font-weight:700; font-size:10px; display:inline-flex; align-items:center; gap:3px;" title="${custVip.label} (${custVip.tierName})"><i class="fa-solid ${custVip.icon}"></i> ${custVip.label}</span>`;
              })()}
            </div>
            <div class="phone-privacy-wrapper" style="margin-top:2px;">
              <span class="phone-masked-text" id="phoneMask_${o.id}">
                ${isPhoneRevealed ? escapeHtml(custPhone) : maskPhoneNumber(custPhone)}
              </span>
              <button type="button" class="btn-toggle-mask" id="btnPhoneMask_${o.id}" onclick="togglePhoneMask(${o.id})" title="${escapeHtml(isPhoneRevealed ? t('order_phone_hide_tip', 'Ẩn số điện thoại') : t('order_phone_show_tip', 'Hiện số điện thoại'))}">
                <i class="fa-solid ${isPhoneRevealed ? 'fa-eye-slash' : 'fa-eye'}"></i>
              </button>
            </div>
            <div class="ord-addr-line" title="${escapeHtml(custAddr)}">
              ${escapeHtml(custAddr || t('order_at_shop', 'Tại Showroom Biên Hòa'))}
            </div>
            <div class="ord-cust-meta-row">
              ${isOrderOldAddress(o)
                ? `<span class="ord-addr-tag is-old" title="Địa chỉ CŨ trước sáp nhập">ĐC Cũ</span>`
                : `<span class="ord-addr-tag is-new" title="Địa chỉ MỚI sau sáp nhập">ĐC Mới</span>`
              }
              <button type="button" class="ord-icon-copy-btn" onclick="copyOrderCustomer3Lines(${o.id}, event)" title="Copy 3 dòng (SĐT, Họ tên, Địa chỉ) dán vào SPX">
                <i class="fa-regular fa-copy"></i>
              </button>
              ${o.oldAddressNote ? `<span style="font-size:10px; color:#c2410c; background:#ffedd5; padding:1px 5px; border-radius:4px; max-width:110px; overflow:hidden; text-overflow:ellipsis; white-space:nowrap;" title="${escapeHtml(o.oldAddressNote)}">${escapeHtml(o.oldAddressNote)}</span>` : ''}
            </div>
          </td>

          <!-- 3. Sản phẩm -->
          <td>
            <div class="order-product-list-preview">
              ${renderOrderItemsPreview(o.items)}
            </div>
          </td>

          <!-- 4. Thanh toán & Cọc (Ẩn sạch với Admin cấp dưới) -->
          ${financeCellHtml}

          <!-- 5. Trạng thái, SPX & Thao tác nhanh -->
          <td>
            <div class="ord-ops-cell">
              <div class="ord-ops-status-row">
                ${renderOrderBadge(o.status, isPreOrder, isGoodsArrived)}
                ${isPreOrder && isGoodsArrived && !['SHIPPING', 'DELIVERED', 'CANCELLED'].includes(o.status) ? `<span class="ord-addr-tag is-new">Đã về kho</span>` : ''}
              </div>
              <div class="ord-ops-spx-row">
                ${spxBlockHtml}
              </div>
              <div class="ord-ops-actions">
                ${quickActions.join('')}
              </div>
            </div>
          </td>
        </tr>
      `);
    });

    tbody.innerHTML = rowsHtml.join('');
  }

  function renderOrdersPagination(pagination) {
    const container = document.getElementById('ordersPagination');
    if (!container || !pagination) return;

    const { page, totalPages, total, limit } = pagination;
    const currentLimit = orderFilter.limit || limit || 10;

    const isEn = (localStorage.getItem('minigt_lang') || 'vi') === 'en';
    container.innerHTML = `
      <div style="display:flex; justify-content:space-between; align-items:center; width:100%; padding-top:12px; flex-wrap:wrap; gap:10px;">
        <div style="display:flex; align-items:center; gap:12px; font-size:12.5px; color:#64748b; flex-wrap:wrap;">
          <span>${isEn ? `Page <strong>${page}</strong> / <strong>${totalPages || 1}</strong> (Total: <strong>${total}</strong> orders)` : `Trang <strong>${page}</strong> / <strong>${totalPages || 1}</strong> (Tổng cộng: <strong>${total}</strong> đơn)`}</span>
          <div style="display:flex; align-items:center; gap:5px;">
            <span style="font-size:11.5px;">${isEn ? 'Show:' : 'Hiển thị:'}</span>
            <select class="form-control" style="width:auto; padding:2px 8px; font-size:11.5px; height:28px;" onchange="changeOrderPageSize(this.value)">
              <option value="10" ${currentLimit == 10 ? 'selected' : ''}>10 ${isEn ? 'orders / page' : 'đơn / trang'}</option>
              <option value="20" ${currentLimit == 20 ? 'selected' : ''}>20 ${isEn ? 'orders / page' : 'đơn / trang'}</option>
              <option value="50" ${currentLimit == 50 ? 'selected' : ''}>50 ${isEn ? 'orders / page' : 'đơn / trang'}</option>
            </select>
          </div>
        </div>
        <div style="display:flex; gap:6px;">
          <button class="btn-admin btn-admin-outline" style="padding:4px 10px;" ${page <= 1 ? 'disabled' : ''} onclick="goToOrderPage(${page - 1})">${isEn ? '◀ Prev' : '◀ Trước'}</button>
          <button class="btn-admin btn-admin-outline" style="padding:4px 10px;" ${page >= totalPages ? 'disabled' : ''} onclick="goToOrderPage(${page + 1})">${isEn ? 'Next ▶' : 'Sau ▶'}</button>
        </div>
      </div>
    `;
  }

  function changeOrderPageSize(newSize) {
    orderFilter.limit = parseInt(newSize, 10) || 10;
    orderFilter.page = 1;
    loadOrders();
  }

  function goToOrderPage(p) {
    orderFilter.page = p;
    loadOrders();
  }

  // Xem chi tiết đơn hàng
  async function viewOrderDetail(orderId) {
    try {
      currentDetailOrderId = orderId;
      const res = await api.get(`/api/admin/orders/${orderId}`);
      if (!res.success || !res.data) return;
      const order = res.data;

      const body = document.getElementById('orderDetailBody');
      if (!body) return;

      // Chặn Admin tự ý tăng/giảm số lượng sản phẩm của khách hàng để đảm bảo đồng bộ đơn & tồn kho
      const itemsHtml = order.items.map(it => {
        const qtyVal = Number(it.quantity || 1);
        const qtyCell = `<strong>${qtyVal}</strong>`;
        return `
        <tr style="border-bottom:1px solid #f1f5f9;">
          <td style="padding:8px 6px;">
            <div style="font-weight:700; color:#0f172a;">${escapeHtml(it.name)}</div>
            <div style="font-size:11px; color:#64748b;">SKU: <span style="font-family:monospace;">${it.sku || '-'}</span></div>
          </td>
          <td style="text-align:center; padding:8px 6px;">${qtyCell}</td>
          <td style="text-align:right; padding:8px 6px;">${formatVND(it.unitPrice)}</td>
          <td style="text-align:right; padding:8px 6px;"><strong style="color:#0f172a;">${formatVND(it.lineTotal)}</strong></td>
        </tr>
      `;
      }).join('');

      const historyHtml = (order.history || []).map(h => {
        const isPayosLog = (h.by === 'SYSTEM_PAYOS' || (h.note && (h.note.includes('PayOS') || h.note.includes('VietQR'))));
        return `
        <div style="display:flex; gap:10px; margin-bottom:8px; font-size:12px; line-height:1.4; ${isPayosLog ? 'background:#ecfdf5; padding:6px 10px; border-radius:6px; border-left:3.5px solid #10b981;' : ''}">
          <span style="color:#64748b; font-size:11px; width:130px; flex-shrink:0;">${new Date(h.createdAt).toLocaleString(localStorage.getItem('minigt_lang') === 'en' ? 'en-US' : 'vi-VN')}</span>
          <div>
            ${isPayosLog ? '<span style="background:#10b981; color:#fff; font-size:10px; font-weight:800; padding:1px 6px; border-radius:4px; margin-right:4px;"><i class="fa-solid fa-bolt"></i> PAYOS VIETQR</span>' : ''}
            <strong style="color:#0f172a;">${h.to}</strong>
            ${h.note ? `<span style="color:${isPayosLog ? '#065f46; font-weight:600' : '#475569'};"> — ${escapeHtml(h.note)}</span>` : ''}
            ${h.by ? `<span style="color:#64748b; font-size:11px;"> (Bởi: ${escapeHtml(h.by)})</span>` : ''}
          </div>
        </div>
      `;
      }).join('') || `<div style="font-size:12px; color:#64748b;">${t('order_history_empty', 'Chưa có lịch sử trạng thái')}</div>`;

      const isOldAddr = isOrderOldAddress(order);
      const isDeliveredOrCompleted = ['DELIVERED', 'COMPLETED'].includes(String(order.status || '').toUpperCase());
      const isPreOrder = Boolean(order.hasPreOrder || order.HasPreOrder);
      const isGoodsArrived = Boolean(order.preOrderNotified || order.PreOrderNotified);
      const isWaitingPreOrder = isPreOrder && !isGoodsArrived;

      // Tính toán các thông số tài chính đối soát minh bạch chuẩn SPX Express
      const rawSubtotal = Number(order.subtotal || 0);
      const rawDiscount = Number(order.discount || order.discountAmount || 0);
      const spxShipFee = Number(order.shippingFee !== undefined ? order.shippingFee : 11000);
      const productPayable = Number(order.productPayable !== undefined ? order.productPayable : Math.max(0, rawSubtotal - rawDiscount));
      const orderTotal = Number(order.total || (productPayable + spxShipFee));
      const depositPaid = Number(order.depositAmount || 0);
      const isPaidFull = order.paymentStatus === 'PAID';
      const isDepositOrder = Boolean(order.isPartialDeposit || order.paymentMethod === 'DEPOSIT' || (depositPaid > 0 && depositPaid < productPayable));
      const isFullTransfer = Boolean(order.isFullTransfer || (['VIETQR_PAYOS', 'BANK_TRANSFER', 'PAYOS'].includes(order.paymentMethod) && !isDepositOrder));

      const remainingModel = order.remainingProductAmount !== undefined
        ? Number(order.remainingProductAmount)
        : (isDepositOrder ? Math.max(0, productPayable - depositPaid) : (isPaidFull || isFullTransfer ? 0 : productPayable));

      const codToCollect = order.payableOnDelivery !== undefined
        ? Number(order.payableOnDelivery)
        : (order.codAmount !== undefined
            ? Number(order.codAmount)
            : (isPaidFull || isFullTransfer
                ? spxShipFee
                : (isDepositOrder ? remainingModel + spxShipFee : orderTotal)));

      const spxReconcilePayout = order.spxCodForShop !== undefined
        ? Number(order.spxCodForShop)
        : (isPaidFull || isFullTransfer ? 0 : remainingModel);

      const shopTotalRevenue = productPayable;

      body.innerHTML = `
        ${isDeliveredOrCompleted ? `
          <div style="background:#ecfdf5; border:1.5px solid #6ee7b7; border-radius:10px; padding:12px 14px; margin-bottom:14px; display:flex; align-items:center; gap:10px; color:#065f46; font-size:13px;">
            <i class="fa-solid fa-lock" style="font-size:22px; color:#059669; flex-shrink:0;"></i>
            <div>
              <strong style="font-size:13.5px;">${t('order_detail_locked_notice', 'ĐƠN HÀNG ĐÃ GIAO THÀNH CÔNG VÀ KHÁCH ĐÃ NHẬN ĐƯỢC HÀNG')}</strong>
              <div style="font-size:11.5px; color:#047857; margin-top:2px;">
                ${t('order_detail_locked_desc', 'Đơn hàng đã hoàn tất toàn bộ quy trình giao phát và đối soát. Hệ thống đã KHÓA TOÀN BỘ CHỈNH SỬA để bảo toàn dữ liệu hóa đơn và đối soát SPX.')}
              </div>
            </div>
          </div>
        ` : ''}

        <div style="display:flex; justify-content:space-between; align-items:center; border-bottom:1px solid #e2e8f0; padding-bottom:12px; margin-bottom:14px;">
          <div>
            <span style="font-size:11px; font-weight:800; background:#fef2f2; color:#dc2626; padding:2px 8px; border-radius:4px;">${t('order_detail_title', 'CHI TIẾT ĐƠN HÀNG')}</span>
            <h3 style="font-size:18px; font-weight:800; color:#0f172a; margin:4px 0 0 0;">
              ${t('th_order_code', 'Mã đơn')}: <span style="color:#e10600; font-family:monospace;">#${order.code}</span>
            </h3>
          </div>
          <div style="display:flex; align-items:center; gap:6px;">
            ${isDeliveredOrCompleted ? `<span style="font-size:11px; font-weight:800; background:#ecfdf5; color:#059669; border:1px solid #a7f3d0; padding:3px 8px; border-radius:4px;"><i class="fa-solid fa-lock"></i> ${t('order_detail_locked', 'ĐÃ KHÓA')}</span>` : ''}
            ${renderOrderBadge(order.status)}
            ${renderPaymentBadge(order.paymentStatus, order.paymentMethod, order)}
          </div>
        </div>

        <div style="display:grid; grid-template-columns:1fr 1fr; gap:14px; background:#f8fafc; padding:12px 14px; border-radius:8px; border:1px solid #e2e8f0; margin-bottom:14px; font-size:12.5px;">
          <div>
            ${(() => {
              const orderUid = Number(order.userId || 0);
              if (!orderUid) {
                return `
                  <div style="color:#64748b; margin-bottom:2px;">${t('th_customer', 'Người nhận hàng')}:</div>
                  <div style="display:flex; align-items:center; gap:6px; flex-wrap:wrap;">
                    <strong style="color:#0f172a; font-size:13.5px;">${escapeHtml(order.customer.fullName)}</strong>
                    <span class="vip-badge is-guest" style="background:#f1f5f9; color:#475569; border:1px solid #cbd5e1; padding:2px 8px; border-radius:12px; font-weight:800; font-size:11px; display:inline-flex; align-items:center; gap:4px;" title="Đơn đặt không cần đăng nhập (không gắn vào tài khoản hội viên)">
                      <i class="fa-solid fa-user"></i> Khách vãng lai
                    </span>
                  </div>
                  <div style="font-size:11px; color:#64748b; font-weight:600; margin-top:3px;">
                    <i class="fa-solid fa-shield-halved"></i> Đặt không đăng nhập — không tự gắn vào tài khoản trùng SĐT
                  </div>
                `;
              }
              const custMatch = (cachedUsers && cachedUsers.length)
                ? cachedUsers.find(u => Number(u.userId) === orderUid)
                : null;
              const custTotalSpent = Number((custMatch ? custMatch.totalSpent : 0) || order.userTotalSpent || (order.customer && order.customer.userTotalSpent) || 0);
              const custVip = (order.vip && order.vip.level) ? order.vip : getCustomerVipInfo(custTotalSpent);
              return `
                <div style="color:#64748b; margin-bottom:2px;">${t('th_customer', 'Người nhận hàng')}:</div>
                <div style="display:flex; align-items:center; gap:6px; flex-wrap:wrap;">
                  <strong style="color:#0f172a; font-size:13.5px;">${escapeHtml(order.customer.fullName)}</strong>
                  <span class="vip-badge vip-${custVip.level}" style="background:${custVip.bg}; color:${custVip.color}; border:1px solid ${custVip.border}; padding:2px 8px; border-radius:12px; font-weight:800; font-size:11px; display:inline-flex; align-items:center; gap:4px;" title="Cấp độ ${custVip.label} — Tích lũy mua hàng: ${formatVND(custTotalSpent)}">
                    <i class="fa-solid ${custVip.icon}"></i> ${custVip.label} (${custVip.tierName})
                  </span>
                </div>
                <div style="font-size:11px; color:#059669; font-weight:700; margin-top:3px;">
                  <i class="fa-solid fa-chart-line"></i> ${t('kpi_revenue', 'Tích lũy mua hàng')}: <strong>${formatVND(custTotalSpent)}</strong>
                </div>
              `;
            })()}
            <div style="margin-top:4px;">${t('phone_lbl', 'Điện thoại')}: <strong>${escapeHtml(order.customer.phone)}</strong></div>
            ${order.customer.email ? `<div>Email: <span>${escapeHtml(order.customer.email)}</span></div>` : ''}
          </div>
          <div>
            <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:2px;">
              <span style="color:#64748b;">${t('address_lbl', 'Địa chỉ giao phát kiện')}:</span>
              <span class="${isOldAddr ? 'badge-addr-old' : 'badge-addr-new'}">
                <i class="fa-solid ${isOldAddr ? 'fa-triangle-exclamation' : 'fa-circle-check'}"></i>
                ${isOldAddr ? t('cust_addr_old', 'Địa chỉ CŨ (Trước sáp nhập)') : t('cust_addr_new', 'Địa chỉ MỚI (Sau sáp nhập)')}
              </span>
            </div>
            <div style="line-height:1.4; font-weight:600; color:#1e293b;">${escapeHtml(order.customer.address)}</div>
            ${order.oldAddressNote ? `<div style="margin-top:4px; color:#c2410c; font-size:11.5px;"><strong>${t('od_note_lbl', 'Ghi chú:')}</strong> ${escapeHtml(order.oldAddressNote)}</div>` : ''}
            ${order.note ? `<div style="margin-top:6px; color:#b45309; font-style:italic;">${t('od_cust_note_lbl', 'Ghi chú khách:')} ${escapeHtml(order.note)}</div>` : ''}
          </div>
        </div>

        <!-- Khung đối soát địa chỉ Mới / Cũ sáp nhập & hỗ trợ tạo đơn SPX Express -->
        <div class="addr-dispatch-box ${isOldAddr ? 'is-old-addr' : ''}">
          <div class="addr-dispatch-header">
            <div style="display:flex; align-items:center; gap:8px;">
              <i class="fa-solid fa-location-dot" style="color:${isOldAddr ? '#ea580c' : '#059669'}; font-size:15px;"></i>
              <strong style="color:${isOldAddr ? '#c2410c' : '#065f46'}; font-size:13px;">
                ${t('od_addr_reconcile_hdr', 'ĐỐI SOÁT ĐỊA CHỈ NHẬN HÀNG')} (${isOldAddr ? t('cust_addr_old', 'Địa chỉ CŨ (Trước sáp nhập)') : t('cust_addr_new', 'Địa chỉ MỚI (Sau sáp nhập)')})
              </strong>
            </div>
          </div>

          <div style="font-size:12px; line-height:1.5; color:#334155; margin-bottom:8px;">
            <div><strong>${t('od_addr_lbl', 'Địa chỉ:')}</strong> ${escapeHtml(order.customer.address)}</div>
            ${order.oldAddressNote ? `<div style="margin-top:2px; color:#c2410c;"><strong>${t('od_old_note_lbl', 'Ghi chú cũ:')}</strong> ${escapeHtml(order.oldAddressNote)}</div>` : ''}
            ${order.newAddressEquivalent ? `<div style="margin-top:2px; color:#047857; font-weight:700;"><i class="fa-solid fa-arrow-right"></i> ${t('od_new_equiv_lbl', 'Quy đổi chuẩn mới:')} ${escapeHtml(order.newAddressEquivalent)}</div>` : ''}
          </div>

          <div class="addr-dispatch-actions">
            <button type="button" class="btn-copy-cust-3lines" style="padding:6px 11px; font-size:12px;" onclick="copyOrderCustomer3Lines(${order.id}, event)" title="${escapeHtml(t('copy_info_title', 'Copy SĐT, Họ tên, Địa chỉ (3 dòng)'))}">
              <i class="fa-regular fa-copy"></i> ${t('copy_info_btn', 'Copy thông tin')}
            </button>
            <button type="button" class="addr-btn-copy btn-copy-spx" onclick="copySpxFormattedAddress(${order.id})" title="${escapeHtml(t('od_copy_spx_title', 'Copy địa chỉ theo định dạng chuẩn để dán vào App SPX Express hoặc GHTK'))}">
              <i class="fa-regular fa-copy"></i> ${t('od_copy_spx_btn', 'Copy SPX Address')}
            </button>
            <button type="button" class="addr-btn-copy btn-copy-msg" onclick="copyCustomerAddressConfirmMsg(${order.id})" title="${escapeHtml(t('od_copy_zalo_title', 'Copy tin nhắn soạn sẵn gửi Zalo/SMS cho khách để xác nhận địa chỉ'))}">
              <i class="fa-solid fa-comment-dots"></i> ${t('od_copy_zalo_btn', 'Copy Zalo Msg')}
            </button>
            ${!isDeliveredOrCompleted ? `
              <button type="button" class="addr-btn-copy" onclick="toggleOrderAddressType(${order.id})" title="${escapeHtml(t('od_toggle_addr_title', 'Chuyển đổi trạng thái đơn giữa Địa chỉ Mới và Cũ'))}">
                <i class="fa-solid fa-arrows-rotate"></i> ${t('od_switch_to', 'Đổi sang')} ${isOldAddr ? t('cust_addr_new', 'Địa chỉ MỚI (Sau sáp nhập)') : t('cust_addr_old', 'Địa chỉ CŨ (Trước sáp nhập)')}
              </button>
            ` : ''}
          </div>
        </div>

        <!-- Tiến độ Đơn Pre-Order (Nếu đơn chứa mô hình đặt trước) -->
        ${(order.hasPreOrder || order.HasPreOrder) ? `
          <div style="background:linear-gradient(135deg, #fffbeb 0%, #fef3c7 100%); border:1.5px solid #fde68a; border-radius:8px; padding:12px 14px; margin-bottom:14px; font-size:12.5px;">
            <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:6px; flex-wrap:wrap; gap:6px;">
              <div style="display:flex; align-items:center; gap:6px; font-weight:800; color:#92400e; font-size:13px;">
                <i class="fa-solid fa-bolt"></i> PRE-ORDER STATUS
              </div>
              <div>
                ${(order.preOrderNotified || order.PreOrderNotified)
                  ? `<span class="badge-arrived" style="font-size:11px; font-weight:700; padding:3px 8px; border-radius:4px;"><i class="fa-solid fa-circle-check"></i> ${escapeHtml(t('od_pre_arrived_badge', 'Hàng đã về kho Biên Hòa'))}</span>`
                  : `<span style="background:#fee2e2; color:#b91c1c; font-size:11px; font-weight:700; padding:3px 8px; border-radius:4px;"><i class="fa-solid fa-clock"></i> ${escapeHtml(t('od_pre_waiting_badge', 'Đang chờ hãng xuất xưởng'))}</span>`
                }
              </div>
            </div>
            <div style="font-size:12px; color:#78350f; line-height:1.5;">
              <div>• ${t('od_pre_expected_lbl', 'Dự kiến phát hàng:')} <strong>${escapeHtml(order.preOrderExpected || order.PreOrderExpected || t('od_pre_expected_fallback', 'Theo thông báo hãng'))}</strong></div>
              <div>• ${t('od_pre_deposit_lbl', 'Tiền cọc:')} <strong>${formatVND(order.depositAmount || 0)}</strong> &bull; ${t('od_pre_status_lbl', 'Trạng thái:')} <strong>${order.paymentStatus === 'PARTIALLY_PAID' ? t('od_pre_paid_deposit', '✓ Đã nhận cọc') : (order.paymentStatus === 'PAID' ? t('od_pre_paid_full', '✓ Đã thanh toán full 100%') : t('od_pre_unpaid_deposit', 'Chưa nhận cọc'))}</strong></div>
            </div>
            ${['PENDING', 'CONFIRMED', 'PREPARING'].includes(order.status) && !order.preOrderNotified && !order.PreOrderNotified ? `
              <div style="margin-top:10px; padding-top:8px; border-top:1px dashed #fcd34d; display:flex; gap:8px; align-items:center; flex-wrap:wrap;">
                <button type="button" class="btn-admin btn-admin-primary" style="background:#d97706; border-color:#b45309; font-size:11.5px; padding:6px 14px;" onclick="markPreOrderArrivedAction(${order.id})">
                  <i class="fa-solid fa-boxes-packing"></i> ${t('od_pre_mark_arrived_btn', 'Báo Hàng Pre-Order Đã Về Kho Biên Hòa')}
                </button>
              </div>
            ` : ''}
          </div>
        ` : ''}

        <!-- Bảng sản phẩm -->
        <div style="margin-bottom:14px;">
          <h4 style="font-size:13px; font-weight:800; color:#1e293b; margin-bottom:8px;">${t('order_items_title', 'Danh Sách Mô Hình Trong Đơn:')}</h4>
          <table style="width:100%; border-collapse:collapse; font-size:12.5px;">
            <thead>
              <tr style="background:#f1f5f9; text-align:left;">
                <th style="padding:8px 6px;">${t('th_product', 'Sản phẩm')}</th>
                <th style="text-align:center; padding:8px 6px;">${t('th_items_count', 'SL')}</th>
                <th style="text-align:right; padding:8px 6px;">${t('th_unit_price', 'Đơn giá')}</th>
                <th style="text-align:right; padding:8px 6px;">${t('th_line_total', 'Thành tiền')}</th>
              </tr>
            </thead>
            <tbody>${itemsHtml}</tbody>
          </table>
        </div>

        <!-- BẢNG ĐỐI SOÁT TÀI CHÍNH & COD SPX EXPRESS (CHÍNH XÁC & MINH BẠCH 100%) -->
        <div style="background:#ffffff; border:1.5px solid #fed7aa; border-radius:10px; padding:14px 16px; margin-bottom:14px; box-shadow:0 4px 12px rgba(234,88,12,0.06);">
          <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:10px; border-bottom:1px solid #ffedd5; padding-bottom:8px; flex-wrap:wrap; gap:6px;">
            <strong style="color:#c2410c; font-size:13.5px; display:flex; align-items:center; gap:6px;">
              <i class="fa-solid fa-calculator"></i> ${t('od_fin_title', 'BẢNG ĐỐI SOÁT DOANH THU & THU HỘ COD (SPX EXPRESS)')}
            </strong>
            <span style="font-size:11px; padding:2px 8px; border-radius:4px; font-weight:700; background:#fff7ed; color:#ea580c; border:1px solid #fed7aa;">
              ${t('od_fin_ship_tag', 'Phí ship 11k của SPX Express')}
            </span>
          </div>

          <div style="display:grid; grid-template-columns:1fr 1fr; gap:14px; font-size:12.5px; margin-bottom:12px;">
            <div>
              <div style="display:flex; justify-content:space-between; margin-bottom:4px;">
                <span style="color:#64748b;">${t('od_fin_subtotal', 'Tổng tiền mô hình xe:')}</span>
                <strong>${formatVND(rawSubtotal)}</strong>
              </div>
              ${rawDiscount > 0 ? `
                <div style="display:flex; justify-content:space-between; margin-bottom:4px; color:#16a34a;">
                  <span>${t('od_fin_discount', 'Giảm giá Voucher:')}</span>
                  <strong>-${formatVND(rawDiscount)}</strong>
                </div>
              ` : ''}
              <div style="display:flex; justify-content:space-between; margin-bottom:4px; padding-top:4px; border-top:1px dashed #e2e8f0;">
                <span style="font-weight:700; color:#0f172a;">${t('od_fin_shop_payable', 'Tiền xe thực nhận của Shop:')}</span>
                <strong style="color:#2563eb; font-size:13.5px;">${formatVND(productPayable)}</strong>
              </div>
              <div style="display:flex; justify-content:space-between; margin-bottom:4px; color:#64748b;">
                <span>${t('od_fin_spx_ship', 'Phí ship SPX Express (11k):')}</span>
                <span style="font-weight:600;">${formatVND(spxShipFee)} <em style="font-size:11px; color:#94a3b8;">${t('od_fin_spx_keeps', '(SPX nhận & giữ cước)')}</em></span>
              </div>
              <div style="display:flex; justify-content:space-between; padding-top:4px; border-top:1px dashed #e2e8f0; font-weight:800;">
                <span style="color:#0f172a;">${t('od_fin_customer_total', 'Tổng đơn khách trả:')}</span>
                <span style="color:#dc2626; font-size:14.5px;">${formatVND(orderTotal)}</span>
              </div>
            </div>

            <!-- Cột bên phải: Đối soát chuyển khoản & COD SPX -->
            <div style="background:#f8fafc; padding:10px 12px; border-radius:8px; border:1px solid #e2e8f0; font-size:12px;">
              <div style="display:flex; justify-content:space-between; margin-bottom:4px;">
                <span style="color:#64748b;">${t('od_fin_deposit_paid', 'Khách đã cọc trước:')}</span>
                <strong style="color:#059669;">${formatVND(depositPaid)} ${depositPaid > 0 ? t('od_fin_in_bank', '(Đã vào STK Shop)') : ''}</strong>
              </div>
              <div style="display:flex; justify-content:space-between; margin-bottom:4px;">
                <span style="color:#64748b;">${t('od_fin_remaining', 'Tiền xe còn lại chưa thu:')}</span>
                <strong style="color:#d97706;">${formatVND(remainingModel)}</strong>
              </div>
              <div style="display:flex; justify-content:space-between; margin-bottom:6px; padding-top:4px; border-top:1px dashed #cbd5e1;">
                <span style="font-weight:700; color:#c2410c;">${String(order.shippingMethod || '').toUpperCase() === 'PICKUP' ? 'Thanh toán trực tiếp tại Showroom Biên Hòa:' : t('od_fin_cod_collect', 'Shipper SPX thu hộ khi phát hàng (COD):')}</span>
                <strong style="color:#dc2626; font-size:14px;">${formatVND(codToCollect)}</strong>
              </div>
              <div style="font-size:11px; color:#64748b; line-height:1.4; margin-bottom:8px; background:#fff; padding:6px 8px; border-radius:6px; border:1px solid #e2e8f0;">
                ${String(order.shippingMethod || '').toUpperCase() === 'PICKUP'
                  ? (codToCollect === 0
                    ? '<i class="fa-solid fa-circle-check" style="color:#059669;"></i> Khách đã thanh toán đủ 100%. Khi khách tới Showroom Biên Hòa, Admin chỉ cần xác nhận bàn giao xe.'
                    : `<i class="fa-solid fa-store" style="color:#2563eb;"></i> Khách sẽ thanh toán <strong>${formatVND(codToCollect)}</strong> trực tiếp khi đến nhận xe tại Showroom Biên Hòa (0đ phí ship).`)
                  : (codToCollect === 0 
                    ? '<i class="fa-solid fa-circle-check" style="color:#059669;"></i> Đơn hàng Freeship và đã thanh toán đủ 100%. Khi giao bưu tá SPX chỉ phát kiện, không thu thêm tiền COD.'
                    : (isPaidFull || isFullTransfer)
                      ? `<i class="fa-solid fa-truck-fast" style="color:#0284c7;"></i> Khách đã thanh toán 100% tiền xe (${formatVND(productPayable)}) cho Shop. Shipper SPX khi phát hàng chỉ thu tiền cước vận chuyển <strong>${formatVND(codToCollect)}</strong> của bưu cục SPX (Shop không cần đối soát cước này).`
                      : `<i class="fa-solid fa-circle-info" style="color:#0284c7;"></i> Shipper SPX thu từ khách <strong>${formatVND(codToCollect)}</strong> (gồm ${formatVND(remainingModel)} tiền xe + ${formatVND(spxShipFee)} ship SPX). SPX giữ ${formatVND(spxShipFee)} tiền ship của SPX, và <strong>SPX tự động đối soát chuyển ${formatVND(spxReconcilePayout)}</strong> về STK ngân hàng Shop!`)
                }
              </div>
              <div style="display:flex; justify-content:space-between; align-items:center; padding-top:4px; border-top:1.5px solid #cbd5e1; font-weight:800;">
                <span style="color:#0f172a;">${t('od_fin_shop_revenue', 'Doanh thu Shop nhận trọn vẹn:')}</span>
                <strong style="color:#16a34a; font-size:14.5px;">${formatVND(shopTotalRevenue)}</strong>
              </div>
            </div>
          </div>
        </div>

        <!-- Khung đối soát VietQR PayOS Tự Động hoặc App MB Bank -->
        ${(() => {
          const isPayOS = order.paymentMethod === 'VIETQR_PAYOS' || order.paymentMethod === 'PAYOS';
          const isDeposit = isDepositOrder;
          const isTransfer = isFullTransfer;
          const memoText = `MINI GT #${order.code}`;
          const codVal = codToCollect;

          if (isPayOS) {
            const isPaid = order.paymentStatus === 'PAID';
            const isPartiallyPaid = order.paymentStatus === 'PARTIALLY_PAID';
            const payosHist = (order.history || []).find(h => h.by === 'SYSTEM_PAYOS' || (h.note && (h.note.includes('PayOS') || h.note.includes('VietQR'))));

            return `
              <div style="background:linear-gradient(135deg, #f0fdf4 0%, #ecfdf5 100%); border:1.5px solid #86efac; border-radius:8px; padding:12px 14px; margin-bottom:14px; font-size:12.5px;">
                <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:8px; flex-wrap:wrap; gap:6px;">
                  <div style="font-weight:800; color:#065f46; display:flex; align-items:center; gap:6px; font-size:13px;">
                    <i class="fa-solid fa-bolt" style="color:#059669;"></i> ${t('od_payos_title', 'Cổng Thanh Toán Tự Động VietQR PayOS')}
                  </div>
                  <span style="font-size:11px; padding:3px 10px; border-radius:999px; font-weight:800; ${isPaid ? 'background:#059669; color:#fff;' : (isPartiallyPaid ? 'background:#2563eb; color:#fff;' : 'background:#fef3c7; color:#b45309;')}">
                    ${isPaid ? t('od_payos_paid', '✓ Đã nhận đủ tiền (Tự động)') : (isPartiallyPaid ? t('od_payos_partial', '✓ Đã nhận cọc VietQR') : t('od_payos_waiting', 'Đang chờ khách quét mã VietQR'))}
                  </span>
                </div>

                <div style="background:#ffffff; border:1px solid #bbf7d0; border-radius:6px; padding:10px 12px; margin-bottom:8px;">
                  <div style="display:grid; grid-template-columns:1fr 1fr; gap:10px; font-size:12px;">
                    <div>
                      <span style="color:#64748b;">${t('od_payos_method_lbl', 'Phương thức thanh toán:')}</span>
                      <div style="font-weight:700; color:#065f46;">${t('od_payos_method_val', 'Quét mã VietQR Ngân hàng (PayOS 24/7)')}</div>
                    </div>
                    <div>
                      <span style="color:#64748b;">${t('od_payos_received_lbl', 'Số tiền thực nhận qua cổng:')}</span>
                      <div style="font-weight:800; color:#059669; font-size:14px;">
                        ${isPaid ? formatVND(productPayable) : (isPartiallyPaid ? formatVND(order.depositAmount || 0) : t('od_payos_not_received', 'Chưa nhận tiền'))}
                      </div>
                    </div>
                  </div>
                  ${payosHist ? `
                    <div style="margin-top:8px; padding-top:6px; border-top:1px dashed #d1fae5; font-size:11.5px; color:#047857;">
                      <i class="fa-solid fa-clock-rotate-left"></i> <strong>${t('od_payos_matched_at', 'Thời gian khớp lệnh PayOS:')}</strong> ${new Date(payosHist.createdAt).toLocaleString(getAdminLang() === 'en' ? 'en-US' : 'vi-VN')}
                      <div style="color:#065f46; margin-top:2px; font-style:italic;">${escapeHtml(payosHist.note || '')}</div>
                    </div>
                  ` : ''}
                </div>

                <div style="font-size:12px; color:#065f46; line-height:1.5;">
                  ${isDeposit && !isPaid
                    ? `• Đơn Pre-Order đã nhận cọc qua VietQR: Khi shipper SPX giao phát hàng, tiền thu hộ COD còn lại là <strong>${formatVND(codVal)}</strong>.`
                    : (isPaid
                        ? `• Đơn hàng đã được thanh toán 100% tiền xe qua PayOS. Khi giao hàng, shipper SPX chỉ thu tiền ship SPX <strong>${formatVND(codVal)}</strong> (0đ nếu Freeship).`
                        : `• Hệ thống tự động đối soát Webhook PayOS. Ngay khi khách quét mã VietQR thành công, đơn sẽ tự động chuyển sang ĐÃ DUYỆT (CONFIRMED) & ĐÃ THANH TOÁN mà Admin không cần thao tác bấm xác nhận thủ công.`
                      )
                  }
                </div>

                <!-- Admin vẫn giữ toàn quyền can thiệp nếu cần duyệt tay hoặc xác nhận (Ẩn khi đơn đã hoàn tất) -->
                ${!isDeliveredOrCompleted && (order.paymentStatus !== 'PAID' || order.status === 'PENDING') ? `
                <div style="display:flex; gap:8px; margin-top:10px; padding-top:8px; border-top:1px solid #bbf7d0; flex-wrap:wrap; align-items:center;">
                  <span style="font-size:11px; color:#64748b;">Can thiệp Admin:</span>
                  ${order.paymentStatus !== 'PAID' ? `
                    <button type="button" class="btn-admin btn-admin-primary" style="font-size:11.5px; padding:4px 10px; background:#059669; border-color:#059669;" onclick="confirmPaymentAction(${order.id}, 'full')">
                      <i class="fa-solid fa-circle-check"></i> Xác nhận đã nhận đủ (${formatVND(order.qrTransferAmount || productPayable)})
                    </button>
                  ` : ''}
                  ${order.status === 'PENDING' ? `
                    <button type="button" class="btn-admin btn-admin-primary" style="font-size:11.5px; padding:4px 10px; background:#1d4ed8; border-color:#1d4ed8;" onclick="changeOrderStatus(${order.id}, 'CONFIRMED')">
                      <i class="fa-solid fa-check-double"></i> Duyệt đơn hàng
                    </button>
                  ` : ''}
                </div>
                ` : ''}
              </div>
            `;
          }

          return `
            <div style="background:#f0f9ff; border:1px solid #bae6fd; border-radius:8px; padding:12px 14px; margin-bottom:14px; font-size:12.5px;">
              <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:8px;">
                <div style="font-weight:800; color:#0369a1; display:flex; align-items:center; gap:6px;">
                  <i class="fa-solid fa-building-columns"></i> Đối Soát Biến Động Số Dư App MB Bank
                </div>
                <span style="font-size:11px; padding:2px 8px; border-radius:4px; font-weight:700; ${order.paymentStatus === 'PAID' ? 'background:#ecfdf5; color:#047857;' : 'background:#fef3c7; color:#b45309;'}">
                  ${order.paymentStatus === 'PAID' ? '✓ Đã nhận đủ thanh toán' : (order.paymentStatus === 'PARTIALLY_PAID' ? '✓ Đã nhận tiền cọc' : 'Cần check App MB Bank')}
                </span>
              </div>

              <div style="background:#ffffff; border:1px dashed #7dd3fc; border-radius:6px; padding:8px 12px; margin-bottom:8px; display:flex; justify-content:space-between; align-items:center;">
                <div>
                  <span style="color:#64748b; font-size:11.5px;">Cú pháp nội dung chuyển khoản trong sao kê:</span>
                  <div style="font-family:monospace; font-size:14px; font-weight:800; color:#0284c7; letter-spacing:0.5px;">
                    ${memoText}
                  </div>
                </div>
                <button type="button" class="btn-admin btn-admin-outline" style="padding:4px 10px; font-size:11px; border-color:#7dd3fc; color:#0284c7;" onclick="copyTextToClipboard('${memoText}', 'Đã sao chép nội dung chuyển khoản!')">
                  <i class="fa-regular fa-copy"></i> Sao chép nội dung
                </button>
              </div>

              <div style="font-size:12px; color:#334155; line-height:1.5;">
                ${isDeposit 
                  ? `• Khách chọn <strong>Đặt cọc 30% giữ xe</strong>: Cần nhận <strong>${formatVND(order.depositAmount || 0)}</strong> trong App MB Bank. Khi bưu tá SPX giao xe, tiền thu hộ COD còn lại là <strong>${formatVND(codVal)}</strong>.`
                  : (isTransfer 
                    ? `• Khách chọn <strong>Thanh toán Full xe</strong>: Cần nhận đủ tiền xe <strong>${formatVND(order.qrTransferAmount || productPayable)}</strong> trong App MB Bank. Khi bưu tá SPX giao xe, khách trả cước ship SPX <strong>${formatVND(codVal)}</strong> cho shipper.`
                    : `• Khách chọn <strong>COD</strong>: Thanh toán toàn bộ <strong>${formatVND(orderTotal)}</strong> trực tiếp cho bưu tá SPX khi nhận kiện.`
                  )
                }
              </div>

              ${!isDeliveredOrCompleted && order.paymentStatus !== 'PAID' && order.paymentMethod !== 'COD' ? `
                <div style="display:flex; gap:8px; margin-top:10px; padding-top:8px; border-top:1px solid #e0f2fe; flex-wrap:wrap; align-items:center;">
                  <span style="font-size:11.5px; color:#64748b;">Sau khi check App thấy số dư:</span>
                  ${(isDeposit || (order.depositAmount > 0)) && order.paymentStatus === 'UNPAID' ? `
                    <button type="button" class="btn-admin btn-admin-primary" style="font-size:11.5px; padding:4px 10px; background:#0284c7; border-color:#0284c7;" onclick="confirmPaymentAction(${order.id}, 'deposit')">
                      <i class="fa-solid fa-check"></i> Xác nhận nhận cọc (${formatVND(order.depositAmount || 0)})
                    </button>
                  ` : ''}
                  <button type="button" class="btn-admin btn-admin-primary" style="font-size:11.5px; padding:4px 10px; background:#059669; border-color:#059669;" onclick="confirmPaymentAction(${order.id}, 'full')">
                    <i class="fa-solid fa-circle-dollar-to-slot"></i> Xác nhận nhận đủ (${formatVND(order.qrTransferAmount || productPayable)})
                  </button>
                </div>
              ` : ''}
            </div>
          `;
        })()}

        <!-- Thông tin nhận trực tiếp tại Showroom Biên Hòa HOẶC vận đơn SPX Express -->
        ${String(order.shippingMethod || '').toUpperCase() === 'PICKUP' ? (() => {
          const rawPd = order.pickupDate || order.pickup_date || '';
          const pdMatch = String(rawPd).match(/^(\d{4})-(\d{2})-(\d{2})/);
          const pdDisplay = pdMatch ? `${pdMatch[3]}/${pdMatch[2]}/${pdMatch[1]}` : 'Chưa chọn';
          const expRaw = order.pickupExpiresAt || order.pickup_expires_at;
          const expDate = expRaw ? new Date(expRaw) : (order.createdAt ? new Date(new Date(order.createdAt).getTime() + 7 * 86400000) : null);
          const daysLeft = expDate ? Math.ceil((expDate.getTime() - Date.now()) / 86400000) : null;
          const expLabel = expDate ? expDate.toLocaleDateString('vi-VN') : '—';
          return `
            <div style="background:#eff6ff; border:1px solid #bfdbfe; border-radius:8px; padding:12px 14px; margin-bottom:14px; font-size:12.5px;">
              <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:8px; flex-wrap:wrap; gap:8px;">
                <div style="display:flex; align-items:center; gap:6px; color:#1e3a8a; font-weight:800;">
                  <i class="fa-solid fa-store" style="color:#2563eb;"></i> Nhận Trực Tiếp Tại Showroom Biên Hòa (Giữ Tối Đa 7 Ngày)
                </div>
                ${!isDeliveredOrCompleted && order.status !== 'CANCELLED' ? `
                  <button type="button" class="btn-admin btn-admin-primary" style="background:#059669; border-color:#059669; font-size:11.5px; padding:5px 12px; font-weight:800;" onclick="confirmShowroomPickupAction(${order.id})">
                    <i class="fa-solid fa-circle-check"></i> Xác Nhận Khách Đã Đến Nhận &amp; Thanh Toán
                  </button>
                ` : ''}
              </div>
              <div style="display:flex; gap:14px; flex-wrap:wrap; color:#1e40af; font-size:12px;">
                <span>Ngày khách hẹn đến: <strong>${escapeHtml(pdDisplay)}</strong></span>
                <span>Hạn giữ xe (7 ngày): <strong>${escapeHtml(expLabel)}</strong> ${daysLeft !== null && !isDeliveredOrCompleted && order.status !== 'CANCELLED' ? (daysLeft <= 0 ? '<span style="color:#dc2626; font-weight:800;">(Quá hạn — sẽ tự hủy)</span>' : `<span style="color:#059669;">(Còn ${daysLeft} ngày)</span>`) : ''}</span>
              </div>
              <div style="font-size:11px; color:#475569; margin-top:6px;">
                Nếu quá 7 ngày khách không đến nhận, hệ thống sẽ tự động hủy đơn &amp; hoàn trả tồn kho. Khi Admin hủy đơn do bận/hết xe, vui lòng chọn lý do mẫu nhắc khách liên hệ Zalo <strong>0981903400</strong> để hoàn trả tiền cọc / tiền full (nếu đã thanh toán).
              </div>
            </div>
          `;
        })() : `
        <div style="background:#fff7ed; border:1px solid #fed7aa; border-radius:8px; padding:12px 14px; margin-bottom:14px; font-size:12.5px;">
          <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:8px; flex-wrap:wrap; gap:6px;">
            <div style="display:flex; align-items:center; gap:6px;">
              <span class="spx-badge">SPX</span>
              <strong style="color:#c2410c; font-size:13px;">Quy Trình Tạo & Bàn Giao Vận Đơn SPX Express</strong>
            </div>
            <div style="display:flex; gap:6px;">
              <a href="https://spx.vn/vi" target="_blank" class="btn-admin btn-admin-outline" style="background:#fff; color:#ea580c; border-color:#fdba74; font-size:11px; padding:3px 8px; text-decoration:none;">
                <i class="fa-solid fa-arrow-up-right-from-square"></i> Mở Web SPX (spx.vn/vi)
              </a>
              ${!isDeliveredOrCompleted ? (
                isWaitingPreOrder ? `
                  <button type="button" class="btn-admin btn-admin-outline" style="font-size:11px; padding:3px 10px; cursor:not-allowed; opacity:0.65; color:#64748b; border:1px dashed #cbd5e1;" disabled title="Đơn Pre-Order đang chờ hãng sản xuất gửi về. Cần bấm 'Báo Hàng Về' trước khi tạo vận đơn SPX!">
                    <i class="fa-solid fa-lock"></i> Khóa SPX (Chờ hãng gửi về)
                  </button>
                ` : `
                  <button type="button" class="btn-admin btn-admin-primary" style="background:#ea580c; border-color:#ea580c; font-size:11px; padding:3px 10px;" onclick="openShipSpxModal(${order.id})">
                    <i class="fa-solid fa-truck-fast"></i> ${order.trackingCode ? 'Sửa mã SPX' : 'Tạo / Dán mã SPX'}
                  </button>
                `
              ) : '<span style="font-size:11px; color:#059669; font-weight:700;"><i class="fa-solid fa-lock"></i> Đã giao thành công</span>'}
            </div>
          </div>

          <div style="background:#ffffff; border:1px solid #fed7aa; border-radius:6px; padding:8px 12px; margin-bottom:10px; display:flex; justify-content:space-between; align-items:center;">
            <div>
              <span style="font-size:11px; color:#64748b;">Mã vận đơn SPX Express:</span>
              <div style="font-family:monospace; font-size:14px; font-weight:800; color:#ea580c;">
                ${order.trackingCode ? order.trackingCode : '<span style="color:#94a3b8; font-weight:normal; font-style:italic;">Chưa gắn mã vận đơn</span>'}
              </div>
            </div>
            ${order.trackingCode ? `
              <div style="display:flex; gap:6px;">
                <button type="button" class="btn-admin btn-admin-outline" style="padding:3px 8px; font-size:11px; border-color:#fdba74; color:#ea580c;" onclick="copyTextToClipboard('${order.trackingCode}', 'Đã sao chép mã vận đơn SPX!')">
                  <i class="fa-regular fa-copy"></i> Sao chép mã
                </button>
                <a href="https://spx.vn/vi" target="_blank" class="btn-admin btn-admin-outline" style="padding:3px 8px; font-size:11px; text-decoration:none; background:#ea580c; color:#fff; border-color:#ea580c;">
                  Lộ trình SPX.vn ↗
                </a>
              </div>
            ` : ''}
          </div>

          <!-- Lưu ý chuyển giao trách nhiệm -->
          <div style="background:#fffbeb; border:1px solid #fde68a; border-radius:6px; padding:8px 10px; font-size:11.5px; color:#92400e; display:flex; gap:8px; align-items:flex-start;">
            <i class="fa-solid fa-shield-halved" style="color:#d97706; margin-top:2px;"></i>
            <div style="line-height:1.45;">
              <strong>Lưu ý chuyển giao trách nhiệm:</strong> Khi bưu tá (shipper) SPX Express tới shop lấy kiện hàng và mã vận đơn đã gửi tới khách, trách nhiệm bảo quản đơn hàng và tiến độ giao phát thuộc về đơn vị SPX Express. Khách hàng và Shop theo dõi trực tiếp qua spx.vn/vi.
            </div>
          </div>
        </div>
        `}

        <!-- Thao tác khôi phục khi đơn bị hủy nhưng khách đã chuyển khoản thực tế -->
        ${order.status === 'CANCELLED' ? (() => {
          const cm = parseAdminCancelMeta(order);
          const paySt = String(order.paymentStatus || '').toUpperCase();
          const refundNote = paySt === 'REFUND_PENDING'
            ? '<i class="fa-solid fa-rotate-left"></i> Đang chờ hoàn tiền'
            : (paySt === 'REFUNDED' ? '<i class="fa-solid fa-circle-check"></i> Đã hoàn tiền' : '<i class="fa-solid fa-box"></i> Đã hoàn trả tồn kho');
          const isTransferType = ['VIETQR_PAYOS', 'PAYOS', 'BANK_TRANSFER', 'DEPOSIT'].includes(String(order.paymentMethod || '').toUpperCase()) || Number(order.depositAmount || 0) > 0;
          return `
            <div class="admin-cancel-detail-card ${cm.actorClass}">
              <div class="admin-cancel-detail-top">
                <div style="flex:1; min-width:240px;">
                  <div class="admin-cancel-actor-badge">
                    <i class="fa-solid ${cm.actorIcon}"></i>
                    <span>${escapeHtml(cm.actorTitle)}</span>
                  </div>
                  <div class="admin-cancel-meta-chips">
                    <span class="admin-cancel-meta-chip">${refundNote}</span>
                    ${cm.cancelTimeStr ? `<span class="admin-cancel-meta-chip"><i class="fa-regular fa-clock"></i> ${escapeHtml(cm.cancelTimeStr)}</span>` : ''}
                  </div>
                </div>
                ${isTransferType ? `
                  <button type="button" class="btn-admin btn-admin-primary" style="background:#059669; border-color:#059669; font-size:12px; padding:6px 14px; font-weight:800;" onclick="confirmPaymentAction(${order.id}, '${(order.paymentMethod === 'DEPOSIT' || Number(order.depositAmount || 0) > 0) ? 'deposit' : 'full'}')" title="Đơn đã nhận tiền thực tế trong MB Bank - Bấm để khôi phục và xác nhận thanh toán">
                    <i class="fa-solid fa-rotate-left"></i> Khôi Phục & Xác Nhận Đã Nhận Tiền
                  </button>
                ` : ''}
              </div>
              <div class="admin-cancel-reason-detail">
                <strong><i class="fa-solid fa-comment-dots"></i> Lý do hủy đơn:</strong>
                <span style="font-weight:700; margin-left:4px;">${escapeHtml(cm.cleanReason)}</span>
              </div>
            </div>
          `;
        })() : ''}

        <!-- Thanh thao tác tiến trình & Xác nhận giao nhận hàng 1-Click -->
        ${!isDeliveredOrCompleted && order.status !== 'CANCELLED' ? `
          <div style="background:#f8fafc; border:1.5px solid #cbd5e1; border-radius:8px; padding:12px 14px; margin-bottom:14px; display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:10px;">
            <div style="font-size:12px; color:#475569;">
              <strong style="color:#0f172a;"><i class="fa-solid fa-arrows-spin"></i> Thao tác trạng thái đơn hàng:</strong>
              <div style="font-size:11px; color:#64748b; margin-top:2px;">Khi bấm "Xác nhận đã nhận hàng", đơn sẽ chuyển sang DELIVERED và tích lũy tiền vào cấp VIP cho khách.</div>
            </div>
            <div style="display:flex; gap:6px; flex-wrap:wrap;">
              ${order.status === 'PENDING' ? (
                (['VIETQR_PAYOS', 'PAYOS', 'BANK_TRANSFER', 'DEPOSIT'].includes(String(order.paymentMethod || '').toUpperCase()) && (order.paymentStatus === 'UNPAID' || !order.paymentStatus))
                  ? (`
                      ${(order.paymentMethod === 'DEPOSIT' || (order.depositAmount > 0))
                        ? `<button type="button" class="btn-admin btn-admin-primary" style="background:#2563eb; border-color:#2563eb; font-size:11.5px; padding:5px 12px;" onclick="confirmPaymentAction(${order.id}, 'deposit')" title="Xác nhận nhận cọc và duyệt đơn"><i class="fa-solid fa-money-bill-transfer"></i> Nhận Cọc & Duyệt</button>`
                        : `<button type="button" class="btn-admin btn-admin-primary" style="background:#059669; border-color:#059669; font-size:11.5px; padding:5px 12px;" onclick="confirmPaymentAction(${order.id}, 'full')" title="Xác nhận nhận đủ tiền 100% và duyệt đơn"><i class="fa-solid fa-circle-dollar-to-slot"></i> Nhận Tiền & Duyệt</button>`
                      }
                      <button type="button" class="btn-admin btn-admin-outline" style="color:#1d4ed8; border-color:#93c5fd; background:#eff6ff; font-size:11.5px; padding:5px 12px; font-weight:700;" onclick="changeOrderStatus(${order.id}, 'CONFIRMED')" title="Duyệt đơn thủ công (Đã thấy tiền trong MB Bank)"><i class="fa-solid fa-check-double"></i> Duyệt Đơn Thủ Công</button>
                    `)
                  : `<button type="button" class="btn-admin btn-admin-primary" style="background:#1d4ed8; border-color:#1d4ed8; font-size:11.5px; padding:5px 12px;" onclick="changeOrderStatus(${order.id}, 'CONFIRMED')" title="Duyệt đơn hàng"><i class="fa-solid fa-check"></i> ${order.paymentMethod === 'COD' ? 'Duyệt Đơn COD' : 'Duyệt Đơn'}</button>`
              ) : ''}
              ${order.status === 'CONFIRMED' ? (
                isWaitingPreOrder ? `
                  <button type="button" class="btn-admin btn-admin-primary" style="background:#d97706; border-color:#b45309; font-size:11.5px; padding:5px 14px; font-weight:800; box-shadow:0 2px 4px rgba(217,119,6,0.25);" onclick="markPreOrderArrivedAction(${order.id})" title="Xác nhận lô hàng Pre-Order đã về kho Biên Hòa">
                    <i class="fa-solid fa-boxes-packing"></i> Báo Hàng Về Kho
                  </button>
                ` : `
                  <button type="button" class="btn-admin btn-admin-primary" style="background:#7e22ce; border-color:#7e22ce; font-size:11.5px; padding:5px 12px;" onclick="changeOrderStatus(${order.id}, 'PREPARING')">
                    <i class="fa-solid fa-box"></i> Đóng Gói
                  </button>
                `
              ) : ''}
              ${order.status === 'PREPARING' ? `
                <button type="button" class="btn-admin btn-admin-primary" style="background:#ea580c; border-color:#ea580c; font-size:11.5px; padding:5px 12px;" onclick="openShipSpxModal(${order.id})">
                  <i class="fa-solid fa-truck-fast"></i> Gán Mã SPX
                </button>
              ` : ''}
              ${order.status === 'SHIPPING' ? `
                <button type="button" class="btn-admin btn-admin-primary" style="background:#059669; border-color:#059669; font-size:11.5px; padding:5px 14px; font-weight:800;" onclick="changeOrderStatus(${order.id}, 'DELIVERED')">
                  <i class="fa-solid fa-circle-check"></i> Xác Nhận Đã Nhận Hàng (Hoàn Tất)
                </button>
              ` : ''}
              <button type="button" class="btn-admin btn-admin-outline" style="color:#dc2626; border-color:#fca5a5; font-size:11.5px; padding:5px 10px;" onclick="openCancelOrderModal(${order.id})">
                <i class="fa-solid fa-ban"></i> Hủy Đơn
              </button>
            </div>
          </div>
        ` : ''}

        <!-- Lịch sử trạng thái -->
        <div style="border-top:1px solid #e2e8f0; padding-top:12px; margin-top:12px;">
          <h4 style="font-size:13px; font-weight:800; color:#1e293b; margin-bottom:8px;">Nhật Ký Xử Lý Đơn Hàng:</h4>
          <div style="max-height:150px; overflow-y:auto;">${historyHtml}</div>
        </div>
      `;

      document.getElementById('orderDetailModal').classList.add('active');
    } catch (err) {
      adminToast('Không thể tải chi tiết đơn hàng: ' + err.message, 'error');
    }
  }

  // Chuyển trạng thái đơn hàng (Có xác nhận an toàn + cập nhật tức thì không lag)
  async function changeOrderStatus(orderId, nextStatus) {
    const order = findCachedOrderById(orderId);
    const codeLabel = order?.code ? `#${order.code}` : `#${orderId}`;
    const custName = order?.customer?.fullName || order?.fullName || 'khách hàng';
    const targetUpper = String(nextStatus || '').toUpperCase();

    const confirmMap = {
      CONFIRMED: {
        title: `Duyệt đơn hàng ${codeLabel}?`,
        message: `Xác nhận duyệt đơn hàng <strong>${escapeHtml(codeLabel)}</strong> của khách <strong>${escapeHtml(custName)}</strong> để chuẩn bị đóng gói?`,
        type: 'primary',
        confirmText: 'Duyệt đơn ngay'
      },
      PREPARING: {
        title: `Chuyển sang Đóng Gói ${codeLabel}?`,
        message: `Xác nhận chuyển đơn hàng <strong>${escapeHtml(codeLabel)}</strong> sang trạng thái <strong>Đang đóng gói</strong>?`,
        type: 'primary',
        confirmText: 'Xác nhận đóng gói'
      },
      DELIVERED: {
        title: `Hoàn tất giao hàng ${codeLabel}?`,
        message: `Xác nhận đơn hàng <strong>${escapeHtml(codeLabel)}</strong> của <strong>${escapeHtml(custName)}</strong> đã giao thành công?<br><span style="font-size:12px; color:#059669; display:inline-block; margin-top:6px;"><i class="fa-solid fa-circle-info"></i> Hệ thống sẽ khóa chỉnh sửa hóa đơn, cộng điểm VIP và tự động gửi email cảm ơn cho khách.</span>`,
        type: 'success',
        confirmText: 'Xác nhận đã giao'
      }
    };
    const cfg = confirmMap[targetUpper] || {
      title: `Cập nhật trạng thái ${codeLabel}?`,
      message: `Xác nhận chuyển trạng thái đơn hàng <strong>${escapeHtml(codeLabel)}</strong> sang <strong>${escapeHtml(targetUpper)}</strong>?`,
      type: 'primary',
      confirmText: 'Xác nhận'
    };

    await adminConfirm({
      ...cfg,
      onConfirm: async () => {
        try {
          const res = await api.put(`/api/admin/orders/${orderId}/status`, { status: nextStatus });
          const toastMsg = targetUpper === 'DELIVERED'
            ? 'Đã xác nhận giao hàng thành công! Thư cảm ơn & cẩm nang bảo quản xe 1:64 đã được gửi cho khách hàng.'
            : (res.message || 'Đã cập nhật trạng thái đơn hàng thành công!');
          adminToast(toastMsg, 'success');
          if (res && res.data) {
            applyLocalOrderUpdate(res.data);
          } else {
            scheduleQuietAdminRefresh({ includeDashboard: true });
          }
          if (targetUpper === 'DELIVERED' && api && typeof api.emitRealtimeSync === 'function') {
            api.emitRealtimeSync('PRODUCTS_UPDATED', { orderId, status: 'DELIVERED' });
          }
        } catch (err) {
          adminToast('Không thể chuyển trạng thái: ' + err.message, 'error');
          throw err;
        }
      }
    });
  }

  // Xác nhận thanh toán / Khôi phục đơn (Có hộp thoại xác nhận rõ ràng)
  async function confirmPaymentAction(orderId, kind) {
    const order = findCachedOrderById(orderId);
    const codeLabel = order?.code ? `#${order.code}` : `#${orderId}`;
    const custName = order?.customer?.fullName || order?.fullName || 'khách hàng';
    const isCancelled = String(order?.status || '').toUpperCase() === 'CANCELLED';
    const amount = kind === 'deposit'
      ? Number(order?.depositAmount || 0)
      : Number(order?.productPayable ?? order?.qrTransferAmount ?? order?.total ?? 0);

    const title = isCancelled
      ? `Khôi phục & Xác nhận tiền đơn ${codeLabel}?`
      : (kind === 'deposit' ? `Xác nhận nhận cọc đơn ${codeLabel}?` : `Xác nhận thanh toán đủ ${codeLabel}?`);

    const message = isCancelled
      ? `Bạn có chắc chắn muốn <strong>khôi phục đơn đã hủy ${escapeHtml(codeLabel)}</strong> của <strong>${escapeHtml(custName)}</strong> vì đã nhận tiền qua MB Bank?<br><span style="font-size:12px; color:#b45309; display:inline-block; margin-top:6px;"><i class="fa-solid fa-boxes-stacked"></i> Hệ thống sẽ tự động trừ lại tồn kho mô hình và chuyển đơn sang ĐÃ DUYỆT.</span>`
      : `Xác nhận bạn đã kiểm tra tài khoản ngân hàng và nhận đủ <strong>${amount > 0 ? formatVND(amount) : (kind === 'deposit' ? 'tiền cọc' : '100% tiền xe')}</strong> từ <strong>${escapeHtml(custName)}</strong> cho đơn <strong>${escapeHtml(codeLabel)}</strong>?`;

    await adminConfirm({
      title,
      message,
      type: 'success',
      confirmText: isCancelled ? 'Khôi phục & Duyệt' : 'Xác nhận đã nhận tiền',
      onConfirm: async () => {
        try {
          const res = await api.put(`/api/admin/orders/${orderId}/confirm-payment`, { kind });
          adminToast(res.message || 'Xác nhận thanh toán thành công!', 'success');
          if (res && res.data) {
            applyLocalOrderUpdate(res.data);
          } else {
            scheduleQuietAdminRefresh({ includeDashboard: true });
          }
          if (isCancelled && api && typeof api.emitRealtimeSync === 'function') {
            api.emitRealtimeSync('PRODUCTS_UPDATED', { orderId, restored: true });
          }
        } catch (err) {
          adminToast('Lỗi xác nhận thanh toán: ' + err.message, 'error');
          throw err;
        }
      }
    });
  }

  // Mở modal SPX Express (Tức thì từ Cache, không lag chờ API)
  async function openShipSpxModal(orderId) {
    currentActionOrderId = orderId;
    try {
      const order = await getOrderFromCacheOrApi(orderId);
      if (!order) return;
      currentActionOrderData = order;

      // KHÓA CHẶN ĐƠN PRE-ORDER KHI CHƯA VỀ KHO BIÊN HÒA:
      const isPreOrder = Boolean(currentActionOrderData.hasPreOrder || currentActionOrderData.HasPreOrder);
      const isGoodsArrived = Boolean(currentActionOrderData.preOrderNotified || currentActionOrderData.PreOrderNotified);
      if (isPreOrder && !isGoodsArrived) {
        adminToast('Sản phẩm Pre-Order chưa về kho (đang chờ hãng sản xuất gửi về)! Vui lòng bấm "Báo Hàng Về" sau khi lô xe cập bến Biên Hòa trước khi gán SPX.', 'warning');
        return;
      }

      const codeText = document.getElementById('shipSpxOrderCodeText');
      const dispatchInfo = document.getElementById('shipSpxCustomerDispatchInfo');
      const trackingInput = document.getElementById('shipSpxTrackingCodeInput');

      if (codeText) codeText.textContent = `Đơn hàng #${currentActionOrderData.code} - ${currentActionOrderData.customer?.fullName || currentActionOrderData.fullName || ''}`;
      if (trackingInput) {
        trackingInput.value = currentActionOrderData.trackingCode || '';
        setTimeout(() => trackingInput.focus(), 100);
      }

      if (dispatchInfo) {
        const codAmount = currentActionOrderData.payableOnDelivery !== undefined
          ? currentActionOrderData.payableOnDelivery
          : (currentActionOrderData.codAmount !== undefined 
              ? currentActionOrderData.codAmount 
              : (currentActionOrderData.paymentStatus === 'PAID' ? 0 : (currentActionOrderData.depositAmount > 0 ? Math.max(0, currentActionOrderData.total - currentActionOrderData.depositAmount) : currentActionOrderData.total)));
        const isOld = isOrderOldAddress(currentActionOrderData);
        const cName = currentActionOrderData.customer?.fullName || currentActionOrderData.fullName || '';
        const cPhone = currentActionOrderData.customer?.phone || currentActionOrderData.phone || '';
        const cAddr = currentActionOrderData.customer?.address || currentActionOrderData.address || '';

        dispatchInfo.innerHTML = `
          <div><strong>Người nhận:</strong> ${escapeHtml(cName)}</div>
          <div><strong>Số điện thoại:</strong> ${escapeHtml(cPhone)}</div>
          <div>
            <strong>Địa chỉ:</strong> ${escapeHtml(cAddr)}
            <span class="${isOld ? 'badge-addr-old' : 'badge-addr-new'}" style="margin-left:6px;">
              <i class="fa-solid ${isOld ? 'fa-triangle-exclamation' : 'fa-circle-check'}"></i>
              ${isOld ? t('cust_addr_old', 'Địa chỉ CŨ (Trước sáp nhập)') : t('cust_addr_new', 'Địa chỉ MỚI (Sau sáp nhập)')}
            </span>
          </div>
          ${currentActionOrderData.oldAddressNote ? `<div style="color:#c2410c; font-size:11.5px; margin-top:2px;"><i class="fa-solid fa-triangle-exclamation"></i> Ghi chú cũ: <em>${escapeHtml(currentActionOrderData.oldAddressNote)}</em></div>` : ''}
          ${isOld ? `<div style="color:#c2410c; font-size:11.5px; margin-top:2px;"><i class="fa-solid fa-triangle-exclamation"></i> <em>Lưu ý đối chiếu: Khách dùng địa chỉ cũ. Khi chọn danh mục trên App SPX Express, hãy chọn phường mới tương đương hoặc hỏi lại khách!</em></div>` : ''}
          <div><strong>Hình thức:</strong> ${currentActionOrderData.paymentMethod === 'DEPOSIT' ? 'Cọc trước 30% giữ xe' : (currentActionOrderData.paymentMethod === 'BANK_TRANSFER' ? 'Chuyển khoản Full tiền xe' : 'COD')}</div>
          <div><strong>Tiền thu hộ Shipper SPX (COD):</strong> <span style="color:#dc2626; font-weight:800; font-size:13.5px;">${formatVND(codAmount)}</span> ${codAmount === 0 ? '<span style="color:#059669; font-size:11px;">(Đã thanh toán đủ - Thu 0đ)</span>' : '<span style="color:#64748b; font-size:11px;">(Khách trả bưu tá SPX khi nhận kiện)</span>'}</div>
        `;
      }

      document.getElementById('shipSpxModal').classList.add('active');
    } catch (err) {
      adminToast('Lỗi tải thông tin đơn: ' + err.message, 'error');
    }
  }

  function copyShipSpxDispatchInfo() {
    if (!currentActionOrderData) return;
    const codAmount = currentActionOrderData.payableOnDelivery !== undefined 
      ? currentActionOrderData.payableOnDelivery 
      : (currentActionOrderData.codAmount !== undefined 
          ? currentActionOrderData.codAmount 
          : (currentActionOrderData.paymentStatus === 'PAID' ? 0 : (currentActionOrderData.depositAmount > 0 ? Math.max(0, currentActionOrderData.total - currentActionOrderData.depositAmount) : currentActionOrderData.total)));

    const isOld = isOrderOldAddress(currentActionOrderData);
    const itemsSummary = (currentActionOrderData.items || []).map(i => `${i.name} (x${i.quantity})`).join(', ');
    const cName = currentActionOrderData.customer?.fullName || currentActionOrderData.fullName || '';
    const cPhone = currentActionOrderData.customer?.phone || currentActionOrderData.phone || '';
    const cAddr = currentActionOrderData.customer?.address || currentActionOrderData.address || '';

    const text = `NGƯỜI NHẬN: ${cName}
SĐT: ${cPhone}
ĐỊA CHỈ: ${cAddr} [${isOld ? 'ĐỊA CHỈ CŨ TRƯỚC SÁP NHẬP' : 'ĐỊA CHỈ MỚI'}]
THU HỘ COD: ${formatVND(codAmount)}
HÀNG HÓA: Mô hình 1:64 Mini GT [${itemsSummary || 'Mô hình xe'}]
MÃ ĐƠN SHOP: #${currentActionOrderData.code}`;

    copyTextToClipboard(text, 'Đã sao chép toàn bộ thông tin gửi hàng cho SPX!');
  }

  // Tiện ích 1: Sao chép địa chỉ chuẩn đối soát để paste trực tiếp vào SPX Express / GHTK
  async function copySpxFormattedAddress(orderId) {
    try {
      const order = await getOrderFromCacheOrApi(orderId);
      if (!order) return;
      const isOld = isOrderOldAddress(order);
      const codVal = order.payableOnDelivery !== undefined 
        ? order.payableOnDelivery 
        : (order.codAmount !== undefined 
            ? order.codAmount 
            : (order.paymentStatus === 'PAID' ? 0 : (order.depositAmount > 0 ? Math.max(0, order.total - order.depositAmount) : order.total)));

      let addrText = order.customer?.address || order.address || '';
      if (isOld) {
        if (order.newAddressEquivalent) {
          addrText += ` (Chuẩn mới tương đương: ${order.newAddressEquivalent})`;
        } else if (order.oldAddressNote) {
          addrText += ` (Ghi chú cũ: ${order.oldAddressNote})`;
        }
      }

      const text = `Người nhận: ${order.customer?.fullName || order.fullName || ''}
Số điện thoại: ${order.customer?.phone || order.phone || ''}
Địa chỉ giao hàng: ${addrText}
Tiền thu COD: ${formatVND(codVal)}
Ghi chú gửi: Mô hình xe 1:64 Mini GT Store Biên Hòa #${order.code} - Cho kiểm tra hàng`;

      copyTextToClipboard(text, 'Đã sao chép địa chỉ chuẩn tạo đơn SPX Express!');
    } catch (e) {
      adminToast('Lỗi sao chép địa chỉ: ' + e.message, 'error');
    }
  }

  // Tiện ích 2: Sao chép mẫu tin nhắn soạn sẵn gửi khách qua Zalo/SMS để hỏi lại địa chỉ
  async function copyCustomerAddressConfirmMsg(orderId) {
    try {
      const order = await getOrderFromCacheOrApi(orderId);
      if (!order) return;
      const isOld = isOrderOldAddress(order);
      const cName = order.customer?.fullName || order.fullName || 'anh/chị';
      const cAddr = order.customer?.address || order.address || '';

      const msg = `Dạ chào anh/chị ${cName}, Shop Mô Hình Mini GT Biên Hòa đã tiếp nhận đơn #${order.code} của mình ạ!

Dạ em thấy địa chỉ nhận hàng của mình: "${cAddr}"${isOld ? ' (đang dùng tên phường/quận cũ trước đợt sáp nhập ĐVHC)' : ''}.
Để bên em tạo mã vận đơn qua SPX Express phát nhanh nhất và tránh shipper giao nhầm bưu cục khác, anh/chị cho shop xác nhận lại địa chỉ hành chính mới của mình${order.newAddressEquivalent ? ` có phải là: "${order.newAddressEquivalent}" không ạ?` : ' nhé ạ!'}

Anh/chị phản hồi giúp shop để kiện xe được đóng gói gửi đi sớm nhất nhé ạ. Em cảm ơn anh/chị nhiều!`;

      copyTextToClipboard(msg, 'Đã sao chép tin nhắn Zalo/SMS báo khách xác nhận địa chỉ!');
    } catch (e) {
      adminToast('Lỗi sao chép tin nhắn: ' + e.message, 'error');
    }
  }

  // Tiện ích 3: Chuyển đổi qua lại giữa Địa chỉ Mới và Địa chỉ Cũ
  async function toggleOrderAddressType(orderId) {
    try {
      const ord = await getOrderFromCacheOrApi(orderId);
      if (!ord) return;
      const currentlyOld = isOrderOldAddress(ord);
      const targetType = currentlyOld ? 'new' : 'old';
      const labelTarget = targetType === 'old' ? t('cust_addr_old', 'Địa chỉ CŨ (Trước sáp nhập)') : t('cust_addr_new', 'Địa chỉ MỚI (Sau sáp nhập)');

      await adminConfirm({
        title: `Đổi phân loại địa chỉ #${ord.code}?`,
        message: `Xác nhận chuyển phân loại địa chỉ của đơn <strong>#${escapeHtml(ord.code)}</strong> sang <strong>${labelTarget}</strong>?`,
        type: 'primary',
        confirmText: 'Đổi phân loại',
        onConfirm: async () => {
          try {
            const res = await api.put(`/api/admin/orders/${orderId}/address-type`, { addressType: targetType });
            adminToast(res.message || `Đã chuyển sang ${labelTarget} thành công!`, 'success');
            if (res && res.data) {
              applyLocalOrderUpdate(res.data);
            } else {
              scheduleQuietAdminRefresh();
            }
          } catch (e) {
            adminToast('Lỗi cập nhật loại địa chỉ: ' + e.message, 'error');
            throw e;
          }
        }
      });
    } catch (e) {
      adminToast('Lỗi tải thông tin đơn: ' + e.message, 'error');
    }
  }

  async function pasteTrackingToInput(inputId) {
    try {
      if (navigator.clipboard && navigator.clipboard.readText) {
        const text = await navigator.clipboard.readText();
        const input = document.getElementById(inputId);
        if (input && text) {
          input.value = text.trim().toUpperCase();
          adminToast('Đã dán mã vận đơn!', 'success');
        }
      } else {
        adminToast('Trình duyệt không cho phép đọc clipboard tự động, vui lòng dán bằng Ctrl+V', 'info');
      }
    } catch (e) {
      adminToast('Vui lòng dán bằng Ctrl+V', 'info');
    }
  }

  async function saveSpxTrackingOnly() {
    if (!currentActionOrderId) return;
    const code = document.getElementById('shipSpxTrackingCodeInput')?.value.trim().toUpperCase();
    if (!code || code.length < 4) {
      adminToast('Vui lòng nhập hoặc dán mã vận đơn SPX hợp lệ (tối thiểu 4 ký tự)', 'error');
      return;
    }

    const btn = document.getElementById('btnSaveSpxTrackingOnly');
    const prevHtml = btn ? btn.innerHTML : '';
    if (btn) { btn.disabled = true; btn.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> Đang lưu...'; }

    try {
      const res = await api.put(`/api/admin/orders/${currentActionOrderId}/tracking`, {
        trackingCode: code,
        carrier: 'SPX Express',
        autoShip: false
      });
      adminToast(`Đã duyệt đơn & lưu mã SPX (${code})! Khách hàng đã nhận được thông báo kèm mã vận đơn.`, 'success');
      closeAdminModal('shipSpxModal');
      if (res && res.data) {
        applyLocalOrderUpdate(res.data);
      } else {
        scheduleQuietAdminRefresh({ includeDashboard: true });
      }
    } catch (err) {
      adminToast('Lỗi lưu mã vận đơn: ' + err.message, 'error');
    } finally {
      if (btn) { btn.disabled = false; btn.innerHTML = prevHtml; }
    }
  }

  async function confirmShipSpxSubmit() {
    if (!currentActionOrderId) return;
    const code = document.getElementById('shipSpxTrackingCodeInput')?.value.trim().toUpperCase();
    if (!code || code.length < 4) {
      adminToast('Vui lòng nhập mã vận đơn SPX hợp lệ (tối thiểu 4 ký tự) trước khi giao hàng', 'error');
      return;
    }

    const ord = currentActionOrderData || findCachedOrderById(currentActionOrderId);
    const codeLabel = ord?.code ? `#${ord.code}` : `#${currentActionOrderId}`;

    await adminConfirm({
      title: `Bắt đầu giao hàng đơn ${codeLabel}?`,
      message: `Xác nhận gắn mã vận đơn SPX <strong>${escapeHtml(code)}</strong> và chuyển đơn <strong>${escapeHtml(codeLabel)}</strong> sang trạng thái <strong>Đang giao hàng</strong>?`,
      type: 'warning',
      confirmText: 'Xác nhận giao SPX',
      onConfirm: async () => {
        const btn = document.getElementById('btnConfirmShipSpxSubmit');
        const prevHtml = btn ? btn.innerHTML : '';
        if (btn) { btn.disabled = true; btn.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> Đang cập nhật...'; }
        try {
          const res = await api.put(`/api/admin/orders/${currentActionOrderId}/tracking`, {
            trackingCode: code,
            carrier: 'SPX Express',
            autoShip: true
          });
          adminToast(`Đã duyệt & chuyển giao SPX Express (Mã: ${code})! Đã gửi thông báo đến khách hàng.`, 'success');
          closeAdminModal('shipSpxModal');
          if (res && res.data) {
            applyLocalOrderUpdate(res.data);
          } else {
            scheduleQuietAdminRefresh({ includeDashboard: true });
          }
        } catch (err) {
          adminToast('Không thể chuyển trạng thái giao hàng: ' + err.message, 'error');
          throw err;
        } finally {
          if (btn) { btn.disabled = false; btn.innerHTML = prevHtml; }
        }
      }
    });
  }

  // Mở modal hủy đơn (Tức thì từ Cache, không lag chờ API)
  async function openCancelOrderModal(orderId) {
    currentActionOrderId = orderId;
    try {
      const order = await getOrderFromCacheOrApi(orderId);
      if (!order) return;
      currentActionOrderData = order;

      const codeEl = document.getElementById('cancelOrderCodeText');
      const notice = document.getElementById('cancelOrderNotice');
      const reasonInput = document.getElementById('cancelOrderReasonInput');

      if (codeEl) codeEl.textContent = `Mã đơn: #${order.code} - Khách hàng: ${order.customer?.fullName || order.fullName || 'Khách hàng'}`;
      if (reasonInput) {
        reasonInput.value = '';
        setTimeout(() => reasonInput.focus(), 80);
      }

      // Cảnh báo nếu đã thu tiền
      if (notice) {
        notice.style.display = (order.paymentStatus === 'PAID' || order.paymentStatus === 'PARTIALLY_PAID') ? 'block' : 'none';
      }

      document.getElementById('cancelOrderModal').classList.add('active');
    } catch (err) {
      adminToast('Lỗi tải thông tin đơn: ' + err.message, 'error');
    }
  }

  function setCancelReasonPreset(reason) {
    const input = document.getElementById('cancelOrderReasonInput');
    if (input) {
      input.value = reason;
      input.focus();
    }
  }

  async function confirmShowroomPickupAction(orderId) {
    const order = findCachedOrderById(orderId) || await getOrderFromCacheOrApi(orderId);
    const codeLabel = order?.code ? `#${order.code}` : `#${orderId}`;
    const isAlreadyPaid = order && String(order.paymentStatus || '').toUpperCase() === 'PAID';
    await adminConfirm({
      title: `Xác nhận bàn giao tại Showroom ${codeLabel}?`,
      message: `Xác nhận khách hàng đã đến Showroom Biên Hòa nhận xe${isAlreadyPaid ? '' : ' và <strong>đã thanh toán đủ phần còn lại</strong>'}?<br><div style="margin-top:6px; font-size:12px; color:#64748b;">• Đơn hàng sẽ chuyển sang <strong>ĐÃ GIAO (DELIVERED)</strong> và đánh dấu <strong>ĐÃ THANH TOÁN (PAID)</strong>.<br>• Tích lũy VIP sẽ được cộng tự động cho khách.</div>`,
      type: 'info',
      confirmText: 'Xác nhận hoàn tất',
      cancelText: 'Quay lại',
      onConfirm: async () => {
        try {
          if (!isAlreadyPaid) {
            await api.put(`/api/admin/orders/${orderId}/payment`, { paymentStatus: 'PAID', note: 'Khách đã thanh toán đủ trực tiếp tại Showroom Biên Hòa' });
          }
          const res = await api.put(`/api/admin/orders/${orderId}/status`, { status: 'DELIVERED', note: 'Khách đã đến nhận xe trực tiếp tại Showroom Biên Hòa' });
          adminToast('Đã xác nhận khách đến nhận & thanh toán thành công!', 'success');
          if (res && res.data) applyLocalOrderUpdate(res.data);
          else scheduleQuietAdminRefresh({ includeDashboard: true });
          const detailModal = document.getElementById('orderDetailModal');
          if (detailModal && detailModal.classList.contains('active')) {
            viewOrderDetail(orderId);
          }
        } catch (err) {
          adminToast('Lỗi xác nhận nhận tại Showroom: ' + err.message, 'error');
          throw err;
        }
      }
    });
  }
  window.confirmShowroomPickupAction = confirmShowroomPickupAction;

  async function confirmCancelOrderSubmit() {
    if (!currentActionOrderId) return;
    const reason = document.getElementById('cancelOrderReasonInput')?.value.trim();
    if (!reason || reason.length < 3) {
      adminToast('Vui lòng nhập hoặc chọn lý do hủy đơn (tối thiểu 3 ký tự)', 'error');
      document.getElementById('cancelOrderReasonInput')?.focus();
      return;
    }

    const order = currentActionOrderData || findCachedOrderById(currentActionOrderId);
    const codeLabel = order?.code ? `#${order.code}` : `#${currentActionOrderId}`;
    const custName = order?.customer?.fullName || order?.fullName || 'khách hàng';
    const isPaid = order && (order.paymentStatus === 'PAID' || order.paymentStatus === 'PARTIALLY_PAID');

    await adminConfirm({
      title: `Bạn có chắc chắn muốn hủy đơn ${codeLabel}?`,
      message: `Xác nhận hủy đơn hàng <strong>${escapeHtml(codeLabel)}</strong> của khách <strong>${escapeHtml(custName)}</strong>?<br><div style="margin-top:6px; font-size:12px; color:#64748b;">• Lý do: <strong>${escapeHtml(reason)}</strong><br>• Tồn kho mô hình sẽ được tự động hoàn lại.${isPaid ? '<br>• <span style="color:#dc2626; font-weight:700;">Đơn đã thu tiền sẽ chuyển sang CHỜ HOÀN TIỀN (REFUND_PENDING).</span>' : ''}</div>`,
      type: 'danger',
      confirmText: 'Đồng ý hủy đơn',
      cancelText: 'Quay lại',
      onConfirm: async () => {
        const submitBtn = document.getElementById('btnConfirmCancelOrderSubmit');
        const prevBtnHtml = submitBtn ? submitBtn.innerHTML : '';
        if (submitBtn) {
          submitBtn.disabled = true;
          submitBtn.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> Đang hủy đơn...';
        }
        try {
          const res = await api.put(`/api/admin/orders/${currentActionOrderId}/cancel`, { cancelReason: reason });
          adminToast(res.message || 'Đã hủy đơn hàng thành công!', 'info');
          closeAdminModal('cancelOrderModal');
          if (res && res.data) {
            applyLocalOrderUpdate(res.data);
          } else {
            scheduleQuietAdminRefresh({ includeDashboard: true });
          }
          if (api && typeof api.emitRealtimeSync === 'function') {
            api.emitRealtimeSync('PRODUCTS_UPDATED', { orderId: currentActionOrderId, cancelled: true });
          }
        } catch (err) {
          adminToast('Lỗi hủy đơn: ' + err.message, 'error');
          throw err;
        } finally {
          if (submitBtn) {
            submitBtn.disabled = false;
            submitBtn.innerHTML = prevBtnHtml;
          }
        }
      }
    });
  }

  async function markRefundedAction(orderId) {
    const order = findCachedOrderById(orderId);
    const codeLabel = order?.code ? `#${order.code}` : `#${orderId}`;
    await adminConfirm({
      title: `Xác nhận đã hoàn tiền đơn ${codeLabel}?`,
      message: `Xác nhận shop đã chuyển khoản hoàn lại tiền cọc/tiền hàng cho đơn <strong>${escapeHtml(codeLabel)}</strong>?`,
      type: 'success',
      confirmText: 'Xác nhận đã hoàn tiền',
      showInput: true,
      inputLabel: 'Ghi chú hoàn tiền cho kế toán & khách hàng',
      inputPlaceholder: 'Ví dụ: Đã chuyển khoản hoàn tiền cọc qua MB Bank...',
      inputDefaultValue: 'Đã chuyển khoản hoàn tiền qua MB Bank',
      inputRequired: true,
      onConfirm: async (note) => {
        try {
          const res = await api.put(`/api/admin/orders/${orderId}/mark-refunded`, { note });
          adminToast(res.message || 'Đã xác nhận hoàn tiền thành công', 'success');
          if (res && res.data) {
            applyLocalOrderUpdate(res.data);
          } else {
            scheduleQuietAdminRefresh({ includeDashboard: true });
          }
        } catch (err) {
          adminToast('Lỗi xác nhận hoàn tiền: ' + err.message, 'error');
          throw err;
        }
      }
    });
  }

  function exportOrdersToCSV() {
    if (!isCurrentSuperAdmin()) {
      adminToast(t('err_super_admin_only', 'Chức năng này chỉ dành cho Super Admin cố định.'), 'warning');
      return;
    }
    if (!cachedOrders.length) {
      adminToast('Không có đơn hàng nào để xuất CSV', 'error');
      return;
    }

    const headers = ['Mã đơn', 'Khách hàng', 'SĐT', 'Địa chỉ', 'Tổng tiền', 'Phương thức', 'Thanh toán', 'Trạng thái', 'Mã vận đơn SPX', 'Ngày đặt'];
    const rows = cachedOrders.map(o => [
      o.code || o.OrderCode || o.id,
      `"${((o.customer && o.customer.fullName) || o.fullName || o.FullName || '').replace(/"/g, '""')}"`,
      `"${(o.customer && o.customer.phone) || o.phone || o.Phone || ''}"`,
      `"${((o.customer && o.customer.address) || o.address || o.Address || '').replace(/"/g, '""')}"`,
      o.total ?? o.Total ?? 0,
      o.paymentMethod || o.PaymentMethod || 'COD',
      o.paymentStatus || o.PaymentStatus || 'UNPAID',
      o.status || o.Status || 'PENDING',
      o.trackingCode || o.TrackingCode || '',
      new Date(o.createdAt || o.CreatedAt || Date.now()).toLocaleString('vi-VN')
    ]);

    const csvContent = '\uFEFF' + [headers.join(','), ...rows.map(r => r.join(','))].join('\r\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.download = `MINIGT_Orders_${new Date().toISOString().slice(0, 10)}.csv`;
    link.click();
    adminToast('Đã xuất file CSV thành công!', 'success');
  }

  // =====================================================================
  // 7. TAB 4: QUẢN LÝ TÀI KHOẢN & PHÂN QUYỀN (SUPER ADMIN ONLY)
  // =====================================================================
  let cachedUsers = [];

  async function loadUsers() {
    if (!isCurrentSuperAdmin()) return;
    startProgressBar();
    renderTableSkeletons('usersTbody', 6, 5);
    const search = document.getElementById('userSearchInput')?.value.trim() || '';
    try {
      const res = await api.get('/api/admin/users', { search, role: 'all' });
      if (res && res.success && res.data) {
        cachedUsers = res.data;
        renderUsersKpiSummary(cachedUsers);
        applyUsersFiltersAndRender();
      }
    } catch (err) {
      adminToast(t('users_load_error', 'Không thể tải danh sách tài khoản: ') + err.message, 'error');
    } finally {
      finishProgressBar();
    }
  }

  function renderUsersKpiSummary(allList) {
    const mount = document.getElementById('usersKpiRow');
    if (!mount) return;
    const arr = Array.isArray(allList) ? allList : [];
    const totalCnt = arr.length;
    const superCnt = arr.filter(u => isFixedSuperAdminEmail(u.email) || Boolean(u.isFixedSuperAdmin || u.isSuperAdmin || u.is_super_admin)).length;
    const opsAdminCnt = arr.filter(u => String(u.role || '').toLowerCase() === 'admin' && !(isFixedSuperAdminEmail(u.email) || Boolean(u.isFixedSuperAdmin || u.isSuperAdmin || u.is_super_admin))).length;
    const vipCnt = arr.filter(u => String(u.role || '').toLowerCase() !== 'admin' && getCustomerVipInfo(Number(u.totalSpent || 0)).level >= 2).length;
    const lockedCnt = arr.filter(u => u.isActive === false).length;
    const curRole = document.getElementById('userRoleFilter')?.value || 'all';
    const curStatus = document.getElementById('userStatusFilter')?.value || 'all';
    mount.innerHTML = `
      <button type="button" class="users-kpi-card ${curRole === 'all' && curStatus === 'all' ? 'active' : ''}" onclick="quickFilterUsers('all', 'all')">
        <div class="users-kpi-label"><i class="fa-solid fa-users" style="color:#2563eb;"></i> Tổng tài khoản</div>
        <div class="users-kpi-val">${totalCnt}</div>
      </button>
      <button type="button" class="users-kpi-card ${curRole === 'super_admin' ? 'active' : ''}" onclick="quickFilterUsers('super_admin', 'all')">
        <div class="users-kpi-label"><i class="fa-solid fa-crown" style="color:#d97706;"></i> Super Admin</div>
        <div class="users-kpi-val">${superCnt}</div>
      </button>
      <button type="button" class="users-kpi-card ${curRole === 'admin_ops' ? 'active' : ''}" onclick="quickFilterUsers('admin_ops', 'all')">
        <div class="users-kpi-label"><i class="fa-solid fa-user-shield" style="color:#7c3aed;"></i> Admin vận hành</div>
        <div class="users-kpi-val">${opsAdminCnt}</div>
      </button>
      <button type="button" class="users-kpi-card ${curStatus === 'vip' ? 'active' : ''}" onclick="quickFilterUsers('customer', 'vip')">
        <div class="users-kpi-label"><i class="fa-solid fa-gem" style="color:#059669;"></i> Khách VIP (Bạc+)</div>
        <div class="users-kpi-val">${vipCnt}</div>
      </button>
      <button type="button" class="users-kpi-card ${curStatus === 'locked' ? 'active' : ''}" onclick="quickFilterUsers('all', 'locked')">
        <div class="users-kpi-label"><i class="fa-solid fa-lock" style="color:#dc2626;"></i> Đang bị khóa</div>
        <div class="users-kpi-val">${lockedCnt}</div>
      </button>
    `;
  }

  function quickFilterUsers(roleVal, statusVal) {
    const rEl = document.getElementById('userRoleFilter');
    const vEl = document.getElementById('userVipFilter');
    const sEl = document.getElementById('userStatusFilter');
    if (rEl) rEl.value = roleVal || 'all';
    if (vEl) vEl.value = 'all';
    if (sEl) sEl.value = statusVal || 'all';
    renderUsersKpiSummary(cachedUsers);
    applyUsersFiltersAndRender();
  }
  window.quickFilterUsers = quickFilterUsers;

  function getFilteredSortedUsers() {
    const q = (document.getElementById('userSearchInput')?.value || '').trim().toLowerCase();
    const roleFilter = document.getElementById('userRoleFilter')?.value || 'all';
    const vipFilter = document.getElementById('userVipFilter')?.value || 'all';
    const statusFilter = document.getElementById('userStatusFilter')?.value || 'all';
    const sortBy = document.getElementById('userSortSelect')?.value || 'newest';
    let list = Array.isArray(cachedUsers) ? [...cachedUsers] : [];

    if (q) {
      const cleanId = q.replace(/^#/, '');
      list = list.filter(u =>
        String(u.fullName || u.name || '').toLowerCase().includes(q) ||
        String(u.email || '').toLowerCase().includes(q) ||
        String(u.phone || '').toLowerCase().includes(q) ||
        String(u.userId || u.id || '') === cleanId
      );
    }
    if (roleFilter !== 'all') {
      list = list.filter(u => {
        const isSuper = isFixedSuperAdminEmail(u.email) || Boolean(u.isFixedSuperAdmin || u.isSuperAdmin || u.is_super_admin);
        const r = String(u.role || 'customer').toLowerCase();
        if (roleFilter === 'super_admin') return isSuper;
        if (roleFilter === 'admin_ops') return r === 'admin' && !isSuper;
        if (roleFilter === 'admin') return r === 'admin' || isSuper;
        return r === 'customer' && !isSuper;
      });
    }
    if (vipFilter !== 'all') {
      const targetLvl = Number(vipFilter);
      list = list.filter(u => {
        const isSuper = isFixedSuperAdminEmail(u.email) || Boolean(u.isFixedSuperAdmin || u.isSuperAdmin || u.is_super_admin);
        if (isSuper || String(u.role || '').toLowerCase() === 'admin') return false;
        return getCustomerVipInfo(Number(u.totalSpent || 0)).level === targetLvl;
      });
    }
    if (statusFilter === 'active') list = list.filter(u => u.isActive !== false);
    else if (statusFilter === 'locked') list = list.filter(u => u.isActive === false);
    else if (statusFilter === 'vip') list = list.filter(u => String(u.role || '').toLowerCase() !== 'admin' && getCustomerVipInfo(Number(u.totalSpent || 0)).level >= 2);
    else if (statusFilter === 'has_orders') list = list.filter(u => Number(u.totalOrders || 0) > 0);
    else if (statusFilter === 'no_orders') list = list.filter(u => Number(u.totalOrders || 0) === 0);

    list.sort((a, b) => {
      if (sortBy === 'spent_desc') return Number(b.totalSpent || 0) - Number(a.totalSpent || 0);
      if (sortBy === 'orders_desc') return Number(b.totalOrders || 0) - Number(a.totalOrders || 0);
      if (sortBy === 'points_desc') return Number(b.loyalty_points ?? b.points ?? 0) - Number(a.loyalty_points ?? a.points ?? 0);
      return new Date(b.createdAt || 0).getTime() - new Date(a.createdAt || 0).getTime();
    });
    return list;
  }

  function applyUsersFiltersAndRender() {
    renderUsersKpiSummary(cachedUsers);
    renderUsersTable(getFilteredSortedUsers());
  }
  window.applyUsersFiltersAndRender = applyUsersFiltersAndRender;

  function exportUsersCsv() {
    const rows = getFilteredSortedUsers();
    if (!rows.length) {
      adminToast('Không có dữ liệu tài khoản để xuất CSV.', 'warning');
      return;
    }
    const esc = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
    const header = ['ID', 'Họ tên', 'Email', 'SĐT', 'Địa chỉ', 'Vai trò', 'Trạng thái', 'Tổng đơn', 'Tổng chi tiêu (VNĐ)', 'Điểm tích lũy', 'Ghi chú'];
    const lines = [header.map(esc).join(',')];
    rows.forEach(u => {
      const isSuper = isFixedSuperAdminEmail(u.email) || Boolean(u.isFixedSuperAdmin || u.isSuperAdmin);
      const roleLbl = isSuper ? 'Super Admin' : (String(u.role || '').toLowerCase() === 'admin' ? 'Admin vận hành' : 'Khách hàng');
      lines.push([
        u.userId || u.id || '',
        u.fullName || u.name || '',
        u.email || '',
        u.phone || '',
        u.address || '',
        roleLbl,
        u.isActive === false ? 'Đã khóa' : 'Hoạt động',
        u.totalOrders || 0,
        Number(u.totalSpent || 0),
        Number(u.loyalty_points ?? u.points ?? 0),
        u.notes || u.adminNotes || u.admin_notes || ''
      ].map(esc).join(','));
    });
    const blob = new Blob(['\uFEFF' + lines.join('\r\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `minigt_users_${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    adminToast(`Đã xuất ${rows.length} tài khoản ra file CSV!`, 'success');
  }
  window.exportUsersCsv = exportUsersCsv;

  async function openResetUserPasswordModal(userId) {
    if (!isCurrentSuperAdmin()) return;
    const u = (cachedUsers || []).find(x => Number(x.userId || x.id) === Number(userId));
    if (!u) return;
    const newPw = window.prompt(`Nhập mật khẩu mới (tối thiểu 6 ký tự) cho "${u.fullName || u.email}":`);
    if (newPw === null) return;
    if (String(newPw).length < 6) {
      adminToast('Mật khẩu mới phải có ít nhất 6 ký tự!', 'error');
      return;
    }
    try {
      const res = await api.put(`/api/admin/users/${encodeURIComponent(userId)}/password`, { password: newPw });
      if (!res || res.success === false) throw new Error(res?.message || res?.error || 'Đặt lại mật khẩu thất bại');
      adminToast(res.message || 'Đã đặt lại mật khẩu thành công!', 'success');
    } catch (err) {
      adminToast('Lỗi đặt lại mật khẩu: ' + err.message, 'error');
    }
  }
  window.openResetUserPasswordModal = openResetUserPasswordModal;

  const handleUserSearchDebounced = debounce(() => {
    applyUsersFiltersAndRender();
  }, 200);

  function renderUsersTable(users) {
    const tbody = document.getElementById('usersTbody');
    if (!tbody) return;

    if (!users || !users.length) {
      tbody.innerHTML = `<tr><td colspan="6" style="text-align:center; padding:2rem; color:#64748b;">${t('no_customers_found', 'Không tìm thấy tài khoản nào')}</td></tr>`;
      return;
    }

    const locale = (localStorage.getItem('minigt_lang') === 'en') ? 'en-US' : 'vi-VN';
    const currentUid = Number(currentAdminUser?.userId || currentAdminUser?.id || 0);

    tbody.innerHTML = users.map(u => {
      const uId = u.userId || u.id || '-';
      const uFullName = u.fullName || u.name || t('cust_fallback_name', 'Hội viên MINI GT');
      const uEmail = u.email || '-';
      const uPhone = u.phone || '-';
      const uAddress = u.address || '-';
      const uAvatar = resolveAdminImageUrl(u.avatarUrl || 'image/anh-clone.jpg');
      const uNotes = u.notes || u.adminNotes || u.admin_notes || '';
      const uIsOldAddr = isOrderOldAddress(u);
      const uOldNote = u.oldAddressNote || u.oldWardNote || '';
      const uOrders = u.totalOrders != null ? u.totalOrders : 0;
      const uSpent = Number(u.totalSpent || 0);
      const uPoints = Math.max(0, Number(u.loyalty_points ?? u.points ?? 0));
      const uRole = String(u.role || 'customer').toLowerCase();
      const uIsActive = u.isActive !== false;
      const isFixedSuper = isFixedSuperAdminEmail(uEmail) || Boolean(u.isFixedSuperAdmin || u.isSuperAdmin || u.is_super_admin);
      const isSelf = currentUid > 0 && Number(uId) === currentUid;
      const hasPin = u.hasPin !== undefined ? Boolean(u.hasPin) : (u.has_pin !== undefined ? Boolean(u.has_pin) : true);
      const isPinLocked = Boolean(u.pinLockedUntil && new Date(u.pinLockedUntil).getTime() > Date.now());
      const vip = getCustomerVipInfo(uSpent);

      let createdDate = '-';
      if (u.createdAt) {
        try {
          const d = new Date(u.createdAt);
          if (!isNaN(d.getTime())) createdDate = d.toLocaleDateString(locale);
        } catch (_) {}
      }

      const addrTypeBadge = uIsOldAddr
        ? `<span class="badge" style="font-size:10px; background:#fffbeb; color:#b45309; border:1px solid #fde68a; border-radius:4px; padding:1px 5px; font-weight:700;"><i class="fa-solid fa-clock-rotate-left"></i> Địa chỉ CŨ</span>`
        : `<span class="badge" style="font-size:10px; background:#ecfdf5; color:#047857; border:1px solid #a7f3d0; border-radius:4px; padding:1px 5px; font-weight:700;"><i class="fa-solid fa-circle-check"></i> Địa chỉ MỚI</span>`;

      const oldNoteHtml = uOldNote
        ? `<div style="font-size:10.5px; color:#b45309; font-style:italic; margin-top:2px;"><i class="fa-solid fa-info-circle"></i> ${escapeHtml(uOldNote)}</div>`
        : '';

      const adminNotesHtml = uNotes
        ? `<div class="user-admin-note" title="${escapeHtml(uNotes)}"><i class="fa-solid fa-note-sticky"></i> ${escapeHtml(uNotes)}</div>`
        : '';

      let roleAndTierHtml = '';
      if (isFixedSuper) {
        roleAndTierHtml = `<span class="badge-super-admin-fixed"><i class="fa-solid fa-crown"></i> Super Admin</span>`;
      } else if (uRole === 'admin') {
        roleAndTierHtml = `<span class="badge-role-admin"><i class="fa-solid fa-user-shield"></i> Admin vận hành</span>`;
      } else {
        roleAndTierHtml = `
          <span class="vip-badge vip-${vip.level}" style="background:${vip.bg}; color:${vip.color}; border:1px solid ${vip.border}; padding:3px 8px; border-radius:12px; font-weight:800; font-size:11px; display:inline-flex; align-items:center; gap:4px;">
            <i class="fa-solid ${vip.icon}"></i> ${vip.label}
          </span>
          <div style="font-size:10.5px; color:var(--admin-text-muted); margin-top:2px;">Khách hàng • ${vip.tierName}</div>
        `;
      }

      let pinBadgeHtml = '';
      if (uRole === 'admin' || isFixedSuper) {
        if (isPinLocked) {
          pinBadgeHtml = `<div style="margin-top:4px;"><span class="badge-pin-status is-locked"><i class="fa-solid fa-lock"></i> PIN tạm khóa</span></div>`;
        } else if (!hasPin) {
          pinBadgeHtml = `<div style="margin-top:4px;"><span class="badge-pin-status is-missing"><i class="fa-solid fa-triangle-exclamation"></i> Chưa có PIN</span></div>`;
        } else {
          pinBadgeHtml = `<div style="margin-top:4px;"><span class="badge-pin-status is-ok"><i class="fa-solid fa-key"></i> Đã có PIN 6 số</span></div>`;
        }
      }

      const pinActionHtml = (uRole === 'admin' || isFixedSuper)
        ? `<button type="button" class="btn-admin btn-admin-outline" style="color:#b45309; border-color:#fcd34d;" onclick="openUserPinModal('${escapeHtml(String(uId))}', 'change_pin')" title="Đổi / Đặt lại mã PIN 6 số">
             <i class="fa-solid fa-key"></i> PIN
           </button>`
        : '';

      const canResetPw = !isFixedSuper || isSelf;
      const resetPwBtnHtml = canResetPw
        ? `<button type="button" class="btn-admin btn-admin-outline" style="color:#7c3aed; border-color:#ddd6fe;" onclick="openResetUserPasswordModal('${escapeHtml(String(uId))}')" title="Đặt lại mật khẩu mới cho tài khoản này">
             <i class="fa-solid fa-unlock-keyhole"></i> MK
           </button>`
        : '';

      const canMutateLifecycle = !isFixedSuper && !isSelf;
      const lockUnlockBtnHtml = canMutateLifecycle
        ? `<button type="button" class="btn-admin btn-admin-outline" onclick="toggleUserStatus('${escapeHtml(String(uId))}', ${!uIsActive})" title="${uIsActive ? 'Khóa tài khoản' : 'Mở khóa tài khoản'}">
             ${uIsActive ? `<i class="fa-solid fa-lock" style="color:#dc2626;"></i> Khóa` : `<i class="fa-solid fa-lock-open" style="color:#059669;"></i> Mở`}
           </button>`
        : '';

      const roleSwitchBtnHtml = canMutateLifecycle
        ? (uRole === 'admin'
            ? `<button type="button" class="btn-admin btn-admin-outline" onclick="changeUserRole('${escapeHtml(String(uId))}', 'customer')" title="Hạ xuống Khách hàng">
                 <i class="fa-solid fa-arrow-down" style="color:#475569;"></i> Hạ quyền
               </button>`
            : `<button type="button" class="btn-admin btn-admin-outline" onclick="openUserPinModal('${escapeHtml(String(uId))}', 'promote_admin')" title="Nâng lên Admin vận hành">
                 <i class="fa-solid fa-shield" style="color:#2563eb;"></i> Lên Admin
               </button>`)
        : '';

      const deleteBtnHtml = canMutateLifecycle
        ? `<button type="button" class="btn-admin btn-admin-outline" style="color:#dc2626; border-color:#fecaca;" onclick="deleteUserAction('${escapeHtml(String(uId))}')" title="Xóa tài khoản">
             <i class="fa-solid fa-trash-can"></i>
           </button>`
        : '';

      return `
        <tr>
          <td>
            <div class="user-cell-identity is-clickable" onclick="viewUserOrders('${escapeHtml(String(uId))}', 'overview')" title="Bấm để mở Hồ sơ khách hàng 360°">
              <img class="user-cell-avatar" src="${escapeHtml(uAvatar)}" alt="${escapeHtml(uFullName)}" onerror="this.src='../image/anh-clone.jpg'">
              <div style="min-width:0;">
                <div class="user-cell-name-link" style="font-weight:800; color:var(--admin-text-main); font-size:13px;">${escapeHtml(uFullName)} <span style="font-weight:600; color:#64748b; font-size:11px;">#${escapeHtml(String(uId))}</span></div>
                <div style="font-size:11.5px; color:#334155; word-break:break-all;">${escapeHtml(uEmail)}</div>
                <div style="font-size:11px; color:#64748b; margin-top:1px;">
                  <i class="fa-solid fa-phone" style="font-size:10px;"></i> ${escapeHtml(uPhone)} • ${createdDate}
                </div>
              </div>
            </div>
          </td>
          <td style="max-width:230px;">
            <div style="margin-bottom:3px;">${addrTypeBadge}</div>
            <div style="font-size:11.5px; color:var(--admin-text-main); line-height:1.35; display:-webkit-box; -webkit-line-clamp:2; -webkit-box-orient:vertical; overflow:hidden;" title="${escapeHtml(uAddress)}">
              ${escapeHtml(uAddress)}
            </div>
            ${oldNoteHtml}
            ${adminNotesHtml}
          </td>
          <td>
            <button type="button" class="btn-admin btn-admin-outline" style="padding:2px 8px; font-size:11.5px; font-weight:700; border-color:#cbd5e1; margin-bottom:4px;" onclick="viewUserOrders('${escapeHtml(String(uId))}', 'orders')">
              ${uOrders} đơn ➔
            </button>
            <div style="font-weight:800; color:#e10600; font-size:12.5px;">${formatVND(uSpent)}</div>
            <div style="font-size:11px; color:#d97706; font-weight:700; margin-top:1px;"><i class="fa-solid fa-star"></i> ${uPoints.toLocaleString('vi-VN')} điểm</div>
          </td>
          <td>
            ${roleAndTierHtml}
            ${pinBadgeHtml}
          </td>
          <td>
            <span style="font-size:11.5px; font-weight:700; color:${uIsActive ? '#059669' : '#dc2626'}; white-space:nowrap;">
              ${uIsActive ? '● Hoạt động' : '● Bị khóa'}
            </span>
          </td>
          <td style="text-align:right;">
            <div class="user-cell-actions">
              <button type="button" class="btn-admin btn-admin-outline" style="color:#2563eb; border-color:#93c5fd;" onclick="viewUserOrders('${escapeHtml(String(uId))}', 'orders')" title="Mở Hồ sơ 360° & lịch sử đơn hàng">
                <i class="fa-solid fa-id-card-clip"></i> Hồ sơ
              </button>
              <button type="button" class="btn-admin btn-admin-outline" onclick="openEditUserModal('${escapeHtml(String(uId))}')" title="Sửa hồ sơ, điểm & ghi chú">
                <i class="fa-solid fa-pen-to-square"></i> Sửa
              </button>
              ${resetPwBtnHtml}
              ${pinActionHtml}
              ${lockUnlockBtnHtml}
              ${roleSwitchBtnHtml}
              ${deleteBtnHtml}
            </div>
          </td>
        </tr>
      `;
    }).join('');
  }

  // Tra cứu chi tiết Hồ sơ khách hàng 360° (Tổng quan & Ghi chú • Đơn hàng • Điểm VIP • Chat AI & Quan tâm)
  let currentUser360State = null;

  function getVipNextTierProgress(spent) {
    const val = Math.max(0, Number(spent) || 0);
    const tiers = [
      { min: 0, next: 200001, nextLabel: 'Hạng Bạc' },
      { min: 200001, next: 500001, nextLabel: 'Hạng Vàng' },
      { min: 500001, next: 1000001, nextLabel: 'VIP Bạch Kim' },
      { min: 1000001, next: 5000001, nextLabel: 'VIP Kim Cương' },
      { min: 5000001, next: null, nextLabel: 'VIP Kim Cương' }
    ];
    let cur = tiers[0];
    for (const item of tiers) {
      if (val >= item.min) cur = item;
    }
    if (!cur.next) {
      return { pct: 100, remaining: 0, nextLabel: cur.nextLabel, isMax: true };
    }
    const span = Math.max(1, cur.next - cur.min);
    const pct = Math.min(100, Math.max(0, Math.round(((val - cur.min) / span) * 100)));
    return { pct, remaining: Math.max(0, cur.next - val), nextLabel: cur.nextLabel, isMax: false };
  }

  function formatUser360DateTime(iso, locale) {
    if (!iso) return '—';
    try {
      const d = new Date(iso);
      if (isNaN(d.getTime())) return '—';
      return d.toLocaleString(locale);
    } catch (_) {
      return '—';
    }
  }

  function buildUser360OrderRowsHtml(orders, filterKey, locale) {
    const list = (orders || []).filter(o => {
      const st = String(o.status || '').toUpperCase();
      if (filterKey === 'pending') return st === 'PENDING';
      if (filterKey === 'shipping') return st === 'CONFIRMED' || st === 'SHIPPING' || st === 'SHIPPED';
      if (filterKey === 'delivered') return st === 'DELIVERED' || st === 'COMPLETED';
      if (filterKey === 'cancelled') return st === 'CANCELLED';
      return true;
    });
    if (!list.length) {
      return `<tr><td colspan="7" style="text-align:center; padding:1.75rem; color:var(--admin-text-muted);">${t('no_orders_yet', 'Không có đơn hàng nào khớp bộ lọc này')}</td></tr>`;
    }
    return list.map(o => {
      const spxCode = String(o.trackingCode || '').trim();
      const spxPill = spxCode
        ? `<button type="button" class="u360-copy-pill" onclick="copyUser360Text('${escapeHtml(spxCode)}', 'mã SPX')" title="Sao chép mã vận đơn SPX"><i class="fa-solid fa-truck-fast"></i> ${escapeHtml(spxCode)}</button>`
        : `<span style="font-size:11px; color:var(--admin-text-muted);">—</span>`;
      return `
        <tr>
          <td>
            <strong style="color:#e10600; font-family:monospace;">#${escapeHtml(o.code)}</strong>
            <div style="font-size:11px; color:var(--admin-text-muted);">${o.itemsCount || (o.items ? o.items.length : 1)} ${t('items_unit', 'mẫu')}</div>
          </td>
          <td style="font-size:12px; color:var(--admin-text-muted); white-space:nowrap;">${formatUser360DateTime(o.createdAt, locale)}</td>
          <td><strong style="color:var(--admin-text-main);">${formatVND(o.total)}</strong></td>
          <td>${renderPaymentBadge(o.paymentStatus, o.paymentMethod, o)}</td>
          <td>${spxPill}</td>
          <td>${renderOrderBadge(o.status)}</td>
          <td style="text-align:right;">
            <button type="button" class="btn-admin btn-admin-outline" style="padding:3px 9px; font-size:11px;" onclick="closeAdminModal('userOrdersModal'); viewOrderDetail(${o.id});">
              ${t('btn_detail', 'Chi tiết')} ➔
            </button>
          </td>
        </tr>
      `;
    }).join('');
  }

  function renderUser360Modal() {
    const container = document.getElementById('userOrdersModalBody');
    if (!container || !currentUser360State) return;

    const { data, activeTab: curTab, orderFilter } = currentUser360State;
    const { user, orders = [], stats = {}, loyalty = {}, chat = null, interests = {} } = data;
    const locale = (localStorage.getItem('minigt_lang') === 'en') ? 'en-US' : 'vi-VN';

    const vipGoodsSpent = Number(stats.goodsTotal ?? stats.deliveredSpent ?? stats.totalSpent ?? 0);
    const vip = getCustomerVipInfo(vipGoodsSpent);
    const vipProg = getVipNextTierProgress(vipGoodsSpent);
    const avatarUrl = resolveAdminImageUrl(user.avatarUrl || 'image/anh-clone.jpg');
    const uRole = String(user.role || 'customer').toLowerCase();
    const isSuper = isFixedSuperAdminEmail(user.email) || Boolean(user.isSuperAdmin);
    const rolePillHtml = isSuper
      ? `<span class="badge-super-admin-fixed"><i class="fa-solid fa-crown"></i> Super Admin</span>`
      : (uRole === 'admin'
          ? `<span class="badge-role-admin"><i class="fa-solid fa-user-shield"></i> Admin vận hành</span>`
          : `<span class="vip-badge vip-${vip.level}" style="background:${vip.bg}; color:${vip.color}; border:1px solid ${vip.border}; padding:3px 9px; border-radius:12px; font-weight:800; font-size:11px; display:inline-flex; align-items:center; gap:4px;"><i class="fa-solid ${vip.icon}"></i> ${vip.label}</span>`);

    const phoneDigits = String(user.phone || '').replace(/\D/g, '');
    const zaloBtnHtml = phoneDigits.length >= 9
      ? `<a class="btn-admin btn-admin-outline u360-btn-zalo" href="https://zalo.me/${escapeHtml(phoneDigits)}" target="_blank" rel="noopener"><i class="fa-solid fa-comment-dots"></i> Zalo</a>`
      : '';
    const openChatBtnHtml = chat && chat.conversationId
      ? `<button type="button" class="btn-admin btn-admin-outline u360-btn-chat" onclick="openCustomerChatFrom360(${Number(chat.conversationId)})"><i class="fa-solid fa-robot"></i> Mở Chat AI</button>`
      : '';

    const addrIsOld = String(user.addressType || '').toLowerCase() === 'old';
    const addrBadgeHtml = addrIsOld
      ? `<span class="badge" style="font-size:10.5px; background:#fffbeb; color:#b45309; border:1px solid #fde68a; border-radius:4px; padding:1px 6px; font-weight:700;"><i class="fa-solid fa-clock-rotate-left"></i> Địa chỉ CŨ (63 tỉnh)</span>`
      : `<span class="badge" style="font-size:10.5px; background:#ecfdf5; color:#047857; border:1px solid #a7f3d0; border-radius:4px; padding:1px 6px; font-weight:700;"><i class="fa-solid fa-circle-check"></i> Địa chỉ MỚI (34 tỉnh)</span>`;

    const loyaltyBalance = Math.max(0, Number(loyalty.balance ?? user.loyaltyPoints ?? 0));
    const loyaltyTxs = Array.isArray(loyalty.transactions) ? loyalty.transactions : [];
    const topViewed = Array.isArray(interests.topViewed) ? interests.topViewed : [];
    const chatMessages = Array.isArray(chat?.recentMessages) ? chat.recentMessages : [];

    let tabBodyHtml = '';

    if (curTab === 'overview') {
      tabBodyHtml = `
        <div class="u360-overview-grid">
          <div class="u360-panel">
            <div class="u360-panel-title"><i class="fa-solid fa-address-card"></i> Thông tin liên hệ &amp; Địa chỉ</div>
            <div class="u360-info-rows">
              <div class="u360-info-row">
                <span>Email</span>
                <div class="u360-info-val">
                  <strong>${escapeHtml(user.email || '—')}</strong>
                  ${user.email ? `<button type="button" class="u360-icon-copy" onclick="copyUser360Text('${escapeHtml(user.email)}', 'Email')" title="Sao chép Email"><i class="fa-regular fa-copy"></i></button>` : ''}
                </div>
              </div>
              <div class="u360-info-row">
                <span>Số điện thoại</span>
                <div class="u360-info-val">
                  <strong>${escapeHtml(user.phone || 'Chưa cập nhật')}</strong>
                  ${user.phone ? `<button type="button" class="u360-icon-copy" onclick="copyUser360Text('${escapeHtml(user.phone)}', 'SĐT')" title="Sao chép SĐT"><i class="fa-regular fa-copy"></i></button>` : ''}
                </div>
              </div>
              <div class="u360-info-row">
                <span>Địa chỉ giao hàng</span>
                <div class="u360-info-val" style="flex-direction:column; align-items:flex-end; gap:4px;">
                  <div>${addrBadgeHtml}</div>
                  <strong style="text-align:right; line-height:1.4;">${escapeHtml(user.address || 'Chưa cập nhật')}</strong>
                </div>
              </div>
              <div class="u360-info-row">
                <span>Ngày tham gia</span>
                <strong>${formatUser360DateTime(user.createdAt, locale)}</strong>
              </div>
              <div class="u360-info-row">
                <span>Đăng nhập gần nhất</span>
                <strong>${formatUser360DateTime(user.lastLoginAt, locale)}</strong>
              </div>
              <div class="u360-info-row">
                <span>Hoạt động gần nhất</span>
                <strong>${formatUser360DateTime(user.lastActiveAt, locale)}</strong>
              </div>
            </div>
          </div>

          <div class="u360-overview-right">
            <div class="u360-panel">
              <div class="u360-panel-title"><i class="fa-solid fa-gem"></i> Tiến độ hạng VIP Collector</div>
              <div class="u360-vip-bar-head">
                <span>Hiện tại: <strong style="color:${vip.color};">${vip.label}</strong> (${vip.tierName})</span>
                <span><strong>${vipProg.pct}%</strong></span>
              </div>
              <div class="u360-vip-track">
                <div class="u360-vip-fill" style="width:${vipProg.pct}%;"></div>
              </div>
              <div class="u360-vip-sub">
                ${vipProg.isMax
                  ? '<i class="fa-solid fa-crown" style="color:#d97706;"></i> Khách hàng đã đạt hạng <strong>VIP Kim Cương</strong> cao nhất hệ thống!'
                  : `Cần thêm <strong>${formatVND(vipProg.remaining)}</strong> (đơn giao thành công, không tính phí ship) để lên <strong>${vipProg.nextLabel}</strong>.`}
              </div>
            </div>

            <div class="u360-panel">
              <div class="u360-panel-title"><i class="fa-solid fa-note-sticky"></i> Ghi chú nội bộ Admin</div>
              <textarea id="u360AdminNotesInput" class="form-control u360-notes-textarea" rows="3" maxlength="1000" placeholder="Ví dụ: Khách VIP thích săn LBWK bản Card, hay nhận hàng giờ hành chính...">${escapeHtml(user.adminNotes || '')}</textarea>
              <div style="display:flex; justify-content:space-between; align-items:center; margin-top:8px; gap:8px;">
                <span style="font-size:11px; color:var(--admin-text-muted);">Chỉ Admin nội bộ nhìn thấy ghi chú này.</span>
                <button type="button" class="btn-admin btn-admin-primary" id="btnSaveUser360Notes" onclick="saveUser360AdminNotes(${Number(user.id)})">
                  <i class="fa-solid fa-floppy-disk"></i> Lưu ghi chú
                </button>
              </div>
            </div>
          </div>
        </div>
      `;
    } else if (curTab === 'orders') {
      const filterChips = [
        { key: 'all', label: `Tất cả (${orders.length})` },
        { key: 'pending', label: `Chờ duyệt (${orders.filter(o => String(o.status || '').toUpperCase() === 'PENDING').length})` },
        { key: 'shipping', label: `Đang giao (${orders.filter(o => ['CONFIRMED', 'SHIPPING', 'SHIPPED'].includes(String(o.status || '').toUpperCase())).length})` },
        { key: 'delivered', label: `Hoàn tất (${orders.filter(o => ['DELIVERED', 'COMPLETED'].includes(String(o.status || '').toUpperCase())).length})` },
        { key: 'cancelled', label: `Đã hủy (${orders.filter(o => String(o.status || '').toUpperCase() === 'CANCELLED').length})` }
      ];
      tabBodyHtml = `
        <div class="u360-filter-pills">
          ${filterChips.map(c => `
            <button type="button" class="u360-filter-pill ${orderFilter === c.key ? 'active' : ''}" onclick="filterUser360Orders('${c.key}')">${c.label}</button>
          `).join('')}
        </div>
        <div class="admin-table-wrapper u360-table-scroll">
          <table class="admin-table">
            <thead>
              <tr>
                <th>${t('th_order_code', 'Mã Đơn')}</th>
                <th>${t('th_created_at', 'Ngày Đặt')}</th>
                <th>${t('th_total', 'Tổng Tiền')}</th>
                <th>${t('th_payment', 'Thanh Toán')}</th>
                <th>Mã SPX</th>
                <th>${t('th_order_status', 'Trạng Thái')}</th>
                <th style="text-align:right;">${t('th_actions', 'Thao Tác')}</th>
              </tr>
            </thead>
            <tbody>
              ${buildUser360OrderRowsHtml(orders, orderFilter, locale)}
            </tbody>
          </table>
        </div>
      `;
    } else if (curTab === 'loyalty') {
      const txRowsHtml = loyaltyTxs.length ? loyaltyTxs.map(tx => {
        const pts = Number(tx.points ?? tx.deltaPoints ?? tx.delta_points ?? 0);
        const isPlus = pts >= 0;
        const reason = tx.description || tx.reason || tx.type || 'Giao dịch điểm thưởng';
        const created = tx.createdAt || tx.created_at;
        const balAfter = tx.balanceAfter ?? tx.balance_after;
        return `
          <tr>
            <td style="font-size:12px; color:var(--admin-text-muted); white-space:nowrap;">${formatUser360DateTime(created, locale)}</td>
            <td style="font-size:12.5px; color:var(--admin-text-main);">${escapeHtml(reason)}</td>
            <td>
              <span class="u360-pts-delta ${isPlus ? 'is-plus' : 'is-minus'}">${isPlus ? '+' : ''}${pts.toLocaleString('vi-VN')} điểm</span>
            </td>
            <td style="text-align:right; font-weight:700; font-size:12px; color:var(--admin-text-muted);">
              ${balAfter != null ? `${Number(balAfter).toLocaleString('vi-VN')} điểm` : '—'}
            </td>
          </tr>
        `;
      }).join('') : `<tr><td colspan="4" style="text-align:center; padding:1.5rem; color:var(--admin-text-muted);">Chưa có lịch sử giao dịch điểm thưởng nào.</td></tr>`;

      tabBodyHtml = `
        <div class="u360-panel" style="margin-bottom:12px;">
          <div class="u360-panel-title"><i class="fa-solid fa-wand-magic-sparkles"></i> Điều chỉnh điểm thưởng nhanh (Super Admin)</div>
          <form class="u360-points-form" onsubmit="submitUser360PointsAdjust(event, ${Number(user.id)})">
            <select id="u360PtsMode" class="form-control">
              <option value="add">+ Cộng điểm thưởng</option>
              <option value="sub">- Trừ điểm thưởng</option>
            </select>
            <input type="number" id="u360PtsAmount" class="form-control" min="1" max="1000000" step="1" placeholder="Số điểm (VD: 50)" required>
            <input type="text" id="u360PtsReason" class="form-control" maxlength="200" placeholder="Lý do điều chỉnh (VD: Tặng tri ân khách VIP)" required>
            <button type="submit" class="btn-admin btn-admin-primary" id="btnSubmitUser360Pts">
              <i class="fa-solid fa-check"></i> Áp dụng
            </button>
          </form>
        </div>

        <div class="admin-table-wrapper u360-table-scroll">
          <table class="admin-table">
            <thead>
              <tr>
                <th>Thời gian</th>
                <th>Lý do / Ghi chú giao dịch</th>
                <th>Biến động</th>
                <th style="text-align:right;">Số dư sau GD</th>
              </tr>
            </thead>
            <tbody>${txRowsHtml}</tbody>
          </table>
        </div>
      `;
    } else if (curTab === 'chat') {
      const chatStatusText = !chat
        ? 'Chưa có cuộc trò chuyện nào'
        : (chat.status === 'human_active' ? 'Admin đang trực tiếp hỗ trợ' : (chat.status === 'waiting_admin' ? 'Đang chờ Admin phản hồi' : 'Bé Bot AI đang hỗ trợ'));
      const chatThreadHtml = chatMessages.length ? chatMessages.map(m => {
        const sender = String(m.senderType || 'customer').toLowerCase();
        const roleCls = sender === 'customer' ? 'is-cust' : (sender === 'admin' ? 'is-admin' : 'is-ai');
        const senderLbl = sender === 'customer' ? (user.fullName || 'Khách hàng') : (sender === 'admin' ? 'Admin Showroom' : 'Bé Bot AI');
        return `
          <div class="u360-chat-bubble ${roleCls}">
            <div class="u360-chat-meta"><strong>${escapeHtml(senderLbl)}</strong> • ${formatUser360DateTime(m.createdAt, locale)}</div>
            <div class="u360-chat-text">${escapeHtml(String(m.content || '').slice(0, 420))}</div>
          </div>
        `;
      }).join('') : `<div style="text-align:center; padding:1.5rem; color:var(--admin-text-muted); font-size:12.5px;">Khách hàng chưa nhắn tin với Bé Bot AI hoặc Admin.</div>`;

      const topViewedHtml = topViewed.length ? topViewed.map(p => `
        <div class="u360-interest-item">
          <img src="${escapeHtml(resolveAdminImageUrl(p.imageUrl || 'image/logo-minigt.webp'))}" alt="${escapeHtml(p.name || '')}" onerror="this.src='../image/logo-minigt.webp'">
          <div style="min-width:0; flex:1;">
            <div class="u360-interest-name" title="${escapeHtml(p.name || '')}">${escapeHtml(p.name || 'Mẫu xe')}</div>
            <div class="u360-interest-meta">
              <span>${escapeHtml(p.sku || '')}</span> • <strong style="color:#e10600;">${formatVND(p.price || 0)}</strong>
            </div>
          </div>
          <span class="u360-interest-count"><i class="fa-solid fa-eye"></i> ${Number(p.clicks || 0)}</span>
        </div>
      `).join('') : `<div style="text-align:center; padding:1.5rem; color:var(--admin-text-muted); font-size:12.5px;">Chưa ghi nhận lượt xem sản phẩm nào từ tài khoản này.</div>`;

      tabBodyHtml = `
        <div class="u360-chat-interest-grid">
          <div class="u360-panel">
            <div class="u360-panel-head-row">
              <div>
                <div class="u360-panel-title" style="margin-bottom:2px;"><i class="fa-solid fa-comments"></i> Hội thoại AI Chat gần nhất</div>
                <div style="font-size:11.5px; color:var(--admin-text-muted);">${escapeHtml(chatStatusText)}${chat && chat.pendingAdminCount > 0 ? ` • <strong style="color:#dc2626;">${chat.pendingAdminCount} câu chờ</strong>` : ''}</div>
              </div>
              ${openChatBtnHtml}
            </div>
            <div class="u360-chat-preview-list">${chatThreadHtml}</div>
          </div>

          <div class="u360-panel">
            <div class="u360-panel-title"><i class="fa-solid fa-fire" style="color:#e10600;"></i> Top mẫu xe khách xem nhiều nhất</div>
            <div class="u360-interest-list">${topViewedHtml}</div>
          </div>
        </div>
      `;
    }

    container.innerHTML = `
      <div class="u360-header">
        <div class="u360-header-left">
          <img class="u360-avatar" src="${escapeHtml(avatarUrl)}" alt="${escapeHtml(user.fullName || '')}" onerror="this.src='../image/anh-clone.jpg'">
          <div style="min-width:0;">
            <div class="u360-title-row">
              <h3 class="u360-name">${escapeHtml(user.fullName || user.name || t('cust_fallback_name', 'Khách hàng'))}</h3>
              <span class="u360-id-pill">#${escapeHtml(String(user.id))}</span>
              ${rolePillHtml}
              <span class="u360-status-pill ${user.isActive !== false ? 'is-active' : 'is-locked'}">
                ${user.isActive !== false ? '● Hoạt động' : '● Bị khóa'}
              </span>
            </div>
            <div class="u360-subline">
              <span><i class="fa-regular fa-envelope"></i> ${escapeHtml(user.email || '—')}</span>
              <span>•</span>
              <span><i class="fa-solid fa-phone"></i> ${escapeHtml(user.phone || 'Chưa có SĐT')}</span>
            </div>
          </div>
        </div>
        <div class="u360-header-actions">
          ${openChatBtnHtml}
          ${zaloBtnHtml}
          <button type="button" class="btn-admin btn-admin-outline" onclick="closeAdminModal('userOrdersModal'); openEditUserModal('${escapeHtml(String(user.id))}')">
            <i class="fa-solid fa-pen-to-square"></i> Sửa hồ sơ
          </button>
        </div>
      </div>

      <div class="u360-kpi-grid">
        <div class="u360-kpi-card">
          <div class="u360-kpi-icon" style="background:#eff6ff; color:#2563eb;"><i class="fa-solid fa-bag-shopping"></i></div>
          <div>
            <div class="u360-kpi-lbl">Tổng đơn hàng</div>
            <div class="u360-kpi-val">${Number(stats.totalOrders || 0)} đơn</div>
            <div class="u360-kpi-sub">Giao: ${Number(stats.deliveredOrders || 0)} • Xử lý: ${Number(stats.processingOrders || 0)} • Hủy: ${Number(stats.cancelledOrders || 0)}</div>
          </div>
        </div>
        <div class="u360-kpi-card">
          <div class="u360-kpi-icon" style="background:#f0fdf4; color:#16a34a;"><i class="fa-solid fa-coins"></i></div>
          <div>
            <div class="u360-kpi-lbl">Chi tiêu tính VIP</div>
            <div class="u360-kpi-val" style="color:#059669;">${formatVND(vipGoodsSpent)}</div>
            <div class="u360-kpi-sub">Đơn hoàn tất (không tính ship)</div>
          </div>
        </div>
        <div class="u360-kpi-card">
          <div class="u360-kpi-icon" style="background:#fef3c7; color:#d97706;"><i class="fa-solid fa-star"></i></div>
          <div>
            <div class="u360-kpi-lbl">Điểm thưởng</div>
            <div class="u360-kpi-val" style="color:#d97706;">${loyaltyBalance.toLocaleString('vi-VN')} điểm</div>
            <div class="u360-kpi-sub">${loyaltyTxs.length} giao dịch điểm gần đây</div>
          </div>
        </div>
        <div class="u360-kpi-card">
          <div class="u360-kpi-icon" style="background:#fdf2f8; color:#db2777;"><i class="fa-solid fa-receipt"></i></div>
          <div>
            <div class="u360-kpi-lbl">Giá trị TB / đơn</div>
            <div class="u360-kpi-val">${formatVND(stats.avgOrderValue || 0)}</div>
            <div class="u360-kpi-sub">Trên ${Number(stats.deliveredOrders || 0)} đơn đã giao</div>
          </div>
        </div>
      </div>

      <div class="u360-tabs" role="tablist">
        <button type="button" class="u360-tab ${curTab === 'overview' ? 'active' : ''}" onclick="switchUser360Tab('overview')">
          <i class="fa-solid fa-id-badge"></i> Tổng quan &amp; Ghi chú
        </button>
        <button type="button" class="u360-tab ${curTab === 'orders' ? 'active' : ''}" onclick="switchUser360Tab('orders')">
          <i class="fa-solid fa-box-open"></i> Đơn hàng <span class="u360-tab-count">${orders.length}</span>
        </button>
        <button type="button" class="u360-tab ${curTab === 'loyalty' ? 'active' : ''}" onclick="switchUser360Tab('loyalty')">
          <i class="fa-solid fa-star"></i> Điểm thưởng &amp; VIP
        </button>
        <button type="button" class="u360-tab ${curTab === 'chat' ? 'active' : ''}" onclick="switchUser360Tab('chat')">
          <i class="fa-solid fa-robot"></i> Chat AI &amp; Quan tâm ${topViewed.length ? `<span class="u360-tab-count">${topViewed.length}</span>` : ''}
        </button>
      </div>

      <div class="u360-tab-body">
        ${tabBodyHtml}
      </div>
    `;
  }

  async function viewUserOrders(userId, initialTab = 'orders') {
    if (!userId || !isCurrentSuperAdmin()) return;
    openAdminModal('userOrdersModal');
    const container = document.getElementById('userOrdersModalBody');
    if (!container) return;

    container.innerHTML = `
      <div style="text-align:center; padding:3rem 0; color:#64748b;">
        <i class="fa-solid fa-spinner fa-spin" style="font-size:28px; color:#e10600;"></i>
        <p style="margin-top:10px; font-weight:600;">${t('user_orders_loading', 'Đang tải hồ sơ 360° & lịch sử mua hàng của khách...')}</p>
      </div>
    `;

    try {
      const res = await api.get(`/api/admin/users/${encodeURIComponent(userId)}/orders`);
      if (!res || !res.success || !res.data) {
        container.innerHTML = `<div style="text-align:center; padding:2rem; color:#dc2626;">${escapeHtml(res?.message || 'Không thể tải hồ sơ khách hàng')}</div>`;
        return;
      }

      currentUser360State = {
        userId: Number(userId),
        data: res.data,
        activeTab: ['overview', 'orders', 'loyalty', 'chat'].includes(initialTab) ? initialTab : 'orders',
        orderFilter: 'all'
      };
      renderUser360Modal();
    } catch (err) {
      container.innerHTML = `<div style="text-align:center; padding:2rem; color:#dc2626;">Lỗi khi tải hồ sơ khách hàng: ${escapeHtml(err.message)}</div>`;
    }
  }

  function switchUser360Tab(tabKey) {
    if (!currentUser360State) return;
    currentUser360State.activeTab = tabKey;
    renderUser360Modal();
  }

  function filterUser360Orders(filterKey) {
    if (!currentUser360State) return;
    currentUser360State.orderFilter = filterKey || 'all';
    renderUser360Modal();
  }

  async function saveUser360AdminNotes(userId) {
    const inputEl = document.getElementById('u360AdminNotesInput');
    const btn = document.getElementById('btnSaveUser360Notes');
    if (!inputEl || !isCurrentSuperAdmin()) return;
    const notes = inputEl.value.trim();
    if (btn) { btn.disabled = true; btn.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> Đang lưu...'; }
    try {
      const res = await api.put(`/api/admin/users/${encodeURIComponent(userId)}`, { notes });
      if (!res || res.success === false) throw new Error(res?.message || 'Không thể lưu ghi chú');
      if (currentUser360State?.data?.user) {
        currentUser360State.data.user.adminNotes = notes;
      }
      const cached = (cachedUsers || []).find(u => Number(u.userId || u.id) === Number(userId));
      if (cached) {
        cached.notes = notes;
        cached.adminNotes = notes;
        cached.admin_notes = notes;
        applyUsersFiltersAndRender();
      }
      adminToast('Đã lưu ghi chú nội bộ cho khách hàng!', 'success');
    } catch (err) {
      adminToast('Lỗi lưu ghi chú: ' + err.message, 'error');
    } finally {
      if (btn) { btn.disabled = false; btn.innerHTML = '<i class="fa-solid fa-floppy-disk"></i> Lưu ghi chú'; }
    }
  }

  async function submitUser360PointsAdjust(e, userId) {
    if (e && e.preventDefault) e.preventDefault();
    if (!isCurrentSuperAdmin()) return;
    const mode = document.getElementById('u360PtsMode')?.value || 'add';
    const rawAmt = parseInt(document.getElementById('u360PtsAmount')?.value || '0', 10);
    const reason = (document.getElementById('u360PtsReason')?.value || '').trim();
    const btn = document.getElementById('btnSubmitUser360Pts');
    if (!Number.isFinite(rawAmt) || rawAmt <= 0) {
      adminToast('Vui lòng nhập số điểm hợp lệ lớn hơn 0.', 'warning');
      return;
    }
    if (!reason) {
      adminToast('Vui lòng nhập lý do điều chỉnh điểm thưởng.', 'warning');
      return;
    }
    const deltaPoints = mode === 'sub' ? -Math.abs(rawAmt) : Math.abs(rawAmt);
    if (btn) { btn.disabled = true; btn.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> Đang xử lý...'; }
    try {
      const res = await api.post('/api/admin/loyalty/adjust-points', {
        user_id: Number(userId),
        delta_points: deltaPoints,
        reason
      });
      if (!res || res.success === false) throw new Error(res?.message || 'Không thể điều chỉnh điểm thưởng');
      adminToast(res.message || `Đã ${deltaPoints > 0 ? 'cộng' : 'trừ'} ${Math.abs(deltaPoints).toLocaleString('vi-VN')} điểm thưởng!`, 'success');
      await viewUserOrders(userId, 'loyalty');
      const newBal = currentUser360State?.data?.loyalty?.balance;
      const cached = (cachedUsers || []).find(u => Number(u.userId || u.id) === Number(userId));
      if (cached && newBal != null) {
        cached.loyalty_points = Number(newBal);
        cached.points = Number(newBal);
        applyUsersFiltersAndRender();
      }
    } catch (err) {
      adminToast('Lỗi điều chỉnh điểm: ' + err.message, 'error');
    } finally {
      if (btn) { btn.disabled = false; btn.innerHTML = '<i class="fa-solid fa-check"></i> Áp dụng'; }
    }
  }

  function openCustomerChatFrom360(conversationId) {
    if (!conversationId) return;
    closeAdminModal('userOrdersModal');
    if (typeof switchTab === 'function') {
      switchTab('chat');
    }
    setTimeout(() => {
      if (typeof selectAdminConversation === 'function') {
        selectAdminConversation(Number(conversationId));
      }
    }, 150);
  }

  function copyUser360Text(text, label = 'thông tin') {
    const val = String(text || '').trim();
    if (!val) return;
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(val).then(() => {
        adminToast(`Đã sao chép ${label}: ${val}`, 'success');
      }).catch(() => {
        adminToast(`Sao chép ${label}: ${val}`, 'info');
      });
    } else {
      adminToast(`${label}: ${val}`, 'info');
    }
  }

  async function toggleUserStatus(userId, willBeActive) {
    if (!isCurrentSuperAdmin()) return;
    const action = willBeActive ? t('btn_unlock', 'mở khóa').toLowerCase() : t('btn_lock', 'khóa').toLowerCase();
    await adminConfirm({
      title: `Xác nhận ${action} tài khoản #${userId}?`,
      message: `Bạn có chắc chắn muốn <strong>${action}</strong> tài khoản <strong>#${escapeHtml(String(userId))}</strong> không?`,
      type: willBeActive ? 'success' : 'warning',
      confirmText: willBeActive ? t('btn_unlock', 'Mở khóa tài khoản') : t('btn_lock', 'Khóa tài khoản'),
      onConfirm: async () => {
        try {
          const res = await api.put(`/api/admin/users/${userId}/status`, { isActive: willBeActive });
          adminToast(res.message || 'Cập nhật thành công', 'success');
          loadUsers();
          loadDashboard();
        } catch (err) {
          adminToast('Lỗi: ' + err.message, 'error');
          throw err;
        }
      }
    });
  }

  async function changeUserRole(userId, newRole) {
    if (!isCurrentSuperAdmin()) return;
    if (String(newRole || '').toLowerCase() === 'admin') {
      openUserPinModal(userId, 'promote_admin');
      return;
    }
    await adminConfirm({
      title: `${t('confirm_demote_title', 'Hạ quyền tài khoản xuống Khách hàng?')} (#${userId})`,
      message: `${t('confirm_demote_msg', 'Bạn có chắc chắn muốn hạ quyền tài khoản này xuống CUSTOMER và thu hồi quyền Admin / mã PIN không?')} (<strong>#${escapeHtml(String(userId))}</strong>)`,
      type: 'warning',
      confirmText: t('btn_demote_cust', 'Hạ xuống Customer'),
      onConfirm: async () => {
        try {
          const res = await api.updateAdminUserRole(userId, 'customer');
          adminToast(res.message || 'Đã hạ quyền tài khoản thành công', 'success');
          loadUsers();
          loadDashboard();
        } catch (err) {
          adminToast('Lỗi: ' + err.message, 'error');
          throw err;
        }
      }
    });
  }

  async function deleteUserAction(userId) {
    if (!isCurrentSuperAdmin()) return;
    await adminConfirm({
      title: `Xóa vĩnh viễn tài khoản #${userId}?`,
      message: `Bạn có chắc chắn muốn xóa vĩnh viễn tài khoản <strong>#${escapeHtml(String(userId))}</strong>? Thao tác này không thể hoàn tác (các đơn hàng cũ vẫn được lưu giữ để đối soát).`,
      type: 'danger',
      confirmText: t('btn_delete_permanent', 'Xóa vĩnh viễn'),
      onConfirm: async () => {
        try {
          const res = await api.delete(`/api/admin/users/${userId}`);
          adminToast(res.message || 'Đã xóa tài khoản thành công', 'success');
          loadUsers();
          loadDashboard();
        } catch (err) {
          adminToast('Lỗi khi xóa tài khoản: ' + err.message, 'error');
          throw err;
        }
      }
    });
  }

  function openCreateUserModal() {
    if (!isCurrentSuperAdmin()) return;
    const modal = document.getElementById('adminUserModal');
    const form = document.getElementById('adminUserForm');
    if (!modal || !form) return;
    form.reset();
    document.getElementById('adminUserEditId').value = '';

    const titleEl = document.getElementById('adminUserModalTitle');
    if (titleEl) {
      titleEl.innerHTML = `<i class="fa-solid fa-user-plus" style="color:var(--admin-primary);"></i> <span>${escapeHtml(t('user_modal_create_title', 'Tạo Tài Khoản Mới'))}</span>`;
    }

    const emailEl = document.getElementById('adminUserEmail');
    if (emailEl) emailEl.disabled = false;
    const pwGroup = document.getElementById('adminUserPasswordGroup');
    if (pwGroup) pwGroup.style.display = '';
    const roleGroup = document.getElementById('adminUserRoleGroup');
    if (roleGroup) roleGroup.style.display = '';
    const roleEl = document.getElementById('adminUserRole');
    if (roleEl) roleEl.value = 'customer';
    const ptsGrp = document.getElementById('adminUserEditPointsGroup');
    if (ptsGrp) ptsGrp.style.display = 'none';
    const rstPwGrp = document.getElementById('adminUserEditResetPwGroup');
    if (rstPwGrp) rstPwGrp.style.display = 'none';
    const unlGrp = document.getElementById('adminUserUnlockPinGroup');
    if (unlGrp) unlGrp.style.display = 'none';

    handleAdminUserRoleSelectChange();
    modal.classList.add('active');
    setTimeout(() => document.getElementById('adminUserFullName')?.focus(), 80);
  }

  function openEditUserModal(userId) {
    if (!isCurrentSuperAdmin()) return;
    const user = (cachedUsers || []).find(u => Number(u.userId || u.id) === Number(userId));
    if (!user) {
      adminToast(t('user_not_found', 'Không tìm thấy thông tin tài khoản'), 'error');
      return;
    }

    const modal = document.getElementById('adminUserModal');
    if (!modal) return;

    document.getElementById('adminUserEditId').value = String(user.userId || user.id);
    document.getElementById('adminUserFullName').value = user.fullName || user.name || '';
    const emailEl = document.getElementById('adminUserEmail');
    if (emailEl) {
      emailEl.value = user.email || '';
      emailEl.disabled = true;
    }
    document.getElementById('adminUserPhone').value = user.phone || '';
    document.getElementById('adminUserAddress').value = user.address || '';
    document.getElementById('adminUserNotes').value = user.notes || user.adminNotes || user.admin_notes || '';

    const pwGroup = document.getElementById('adminUserPasswordGroup');
    if (pwGroup) pwGroup.style.display = 'none';
    const roleGroup = document.getElementById('adminUserRoleGroup');
    if (roleGroup) roleGroup.style.display = 'none';
    const pinGroup = document.getElementById('adminUserCreatePinGroup');
    if (pinGroup) pinGroup.style.display = 'none';

    const currentUid = Number(currentAdminUser?.userId || currentAdminUser?.id || 0);
    const isOtherFixedSuper = isFixedSuperAdminEmail(user.email) && Number(user.userId || user.id) !== currentUid;
    const isPinLocked = Boolean(user.pinLockedUntil && new Date(user.pinLockedUntil).getTime() > Date.now());
    const ptsGrp = document.getElementById('adminUserEditPointsGroup');
    const ptsInp = document.getElementById('adminUserPoints');
    if (ptsGrp) ptsGrp.style.display = '';
    if (ptsInp) ptsInp.value = String(Math.max(0, Number(user.loyalty_points ?? user.points ?? 0)));
    const rstPwGrp = document.getElementById('adminUserEditResetPwGroup');
    const rstPwInp = document.getElementById('adminUserResetPw');
    if (rstPwGrp) rstPwGrp.style.display = isOtherFixedSuper ? 'none' : '';
    if (rstPwInp) rstPwInp.value = '';
    const unlGrp = document.getElementById('adminUserUnlockPinGroup');
    const unlCb = document.getElementById('adminUserUnlockPin');
    if (unlGrp) unlGrp.style.display = isPinLocked ? '' : 'none';
    if (unlCb) unlCb.checked = false;

    const titleEl = document.getElementById('adminUserModalTitle');
    if (titleEl) {
      titleEl.innerHTML = `<i class="fa-solid fa-user-pen" style="color:var(--admin-primary);"></i> <span>${escapeHtml(t('user_modal_edit_title', 'Chỉnh Sửa Thông Tin Tài Khoản'))}</span>`;
    }

    modal.classList.add('active');
    setTimeout(() => document.getElementById('adminUserFullName')?.focus(), 80);
  }

  function handleAdminUserRoleSelectChange() {
    const editId = document.getElementById('adminUserEditId')?.value;
    const role = document.getElementById('adminUserRole')?.value || 'customer';
    const pinGroup = document.getElementById('adminUserCreatePinGroup');
    const pinInput = document.getElementById('adminUserCreatePin');
    if (!pinGroup) return;
    if (!editId && role === 'admin') {
      pinGroup.style.display = 'block';
      if (pinInput) {
        pinInput.value = '';
        pinInput.type = 'password';
      }
    } else {
      pinGroup.style.display = 'none';
      if (pinInput) pinInput.value = '';
    }
  }

  async function saveAdminUser(e) {
    if (e && e.preventDefault) e.preventDefault();
    if (!isCurrentSuperAdmin()) return;

    const editId = (document.getElementById('adminUserEditId')?.value || '').trim();
    const fullName = (document.getElementById('adminUserFullName')?.value || '').trim();
    const email = (document.getElementById('adminUserEmail')?.value || '').trim();
    const phone = (document.getElementById('adminUserPhone')?.value || '').trim();
    const password = document.getElementById('adminUserPassword')?.value || '';
    const role = document.getElementById('adminUserRole')?.value || 'customer';
    const pin = (document.getElementById('adminUserCreatePin')?.value || '').trim();
    const address = (document.getElementById('adminUserAddress')?.value || '').trim();
    const notes = (document.getElementById('adminUserNotes')?.value || '').trim();

    if (fullName.length < 2) {
      adminToast(t('user_err_fullname', 'Họ và tên phải có ít nhất 2 ký tự.'), 'error');
      return;
    }

    const submitBtn = document.getElementById('btnSaveAdminUser');
    if (submitBtn) submitBtn.disabled = true;

    try {
      if (!editId) {
        if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
          adminToast(t('user_err_email', 'Vui lòng nhập địa chỉ Email hợp lệ.'), 'error');
          document.getElementById('adminUserEmail')?.focus();
          return;
        }
        if (password.length < 6) {
          adminToast(t('user_err_password', 'Mật khẩu phải có tối thiểu 6 ký tự.'), 'error');
          document.getElementById('adminUserPassword')?.focus();
          return;
        }
        if (role === 'admin' && !/^\d{6}$/.test(pin)) {
          adminToast(t('user_err_pin_6', 'Tài khoản Admin bắt buộc có mã PIN gồm đúng 6 chữ số.'), 'error');
          document.getElementById('adminUserCreatePin')?.focus();
          return;
        }
        const payload = { fullName, email, password, phone, address, notes, role };
        if (role === 'admin') payload.pin = pin;
        const res = await api.createAdminUser(payload);
        if (!res || res.success === false) {
          throw new Error(res?.message || res?.error || 'Không thể tạo tài khoản');
        }
        adminToast(res.message || t('user_create_success', 'Đã tạo tài khoản thành công!'), 'success');
      } else {
        const editPayload = { fullName, phone, address, notes };
        const ptsRaw = document.getElementById('adminUserPoints')?.value;
        if (ptsRaw !== undefined && String(ptsRaw).trim() !== '') {
          editPayload.loyaltyPoints = Math.max(0, parseInt(ptsRaw, 10) || 0);
        }
        const resetPwVal = document.getElementById('adminUserResetPw')?.value || '';
        if (resetPwVal.length > 0) {
          if (resetPwVal.length < 6) {
            adminToast('Mật khẩu mới phải có ít nhất 6 ký tự.', 'error');
            return;
          }
          editPayload.newPassword = resetPwVal;
        }
        if (document.getElementById('adminUserUnlockPin')?.checked) {
          editPayload.unlockPin = true;
        }
        const res = await api.updateAdminUser(editId, editPayload);
        if (!res || res.success === false) {
          throw new Error(res?.message || res?.error || 'Không thể cập nhật tài khoản');
        }
        adminToast(res.message || t('user_update_success', 'Đã cập nhật thông tin tài khoản!'), 'success');
      }

      closeAdminModal('adminUserModal');
      loadUsers();
      loadDashboard();
    } catch (err) {
      adminToast(err?.message || 'Lỗi lưu tài khoản', 'error');
    } finally {
      if (submitBtn) submitBtn.disabled = false;
    }
  }

  function openUserPinModal(userId, mode = 'change_pin') {
    if (!isCurrentSuperAdmin()) return;
    const user = (cachedUsers || []).find(u => Number(u.userId || u.id) === Number(userId));
    const modal = document.getElementById('adminUserPinModal');
    if (!modal) return;

    document.getElementById('adminUserPinUserId').value = String(userId);
    document.getElementById('adminUserPinMode').value = mode;

    const titleEl = document.getElementById('adminUserPinTitle');
    const subEl = document.getElementById('adminUserPinSubtitle');
    const infoEl = document.getElementById('adminUserPinTargetInfo');
    const pinInput = document.getElementById('adminUserPinInput');

    const isPromote = mode === 'promote_admin';
    if (titleEl) {
      titleEl.innerHTML = isPromote
        ? `<i class="fa-solid fa-user-shield" style="color:var(--admin-primary);"></i> <span>${escapeHtml(t('pin_modal_promote_title', 'Thăng Cấp Lên Admin & Cấp Mã PIN 6 Số'))}</span>`
        : `<i class="fa-solid fa-key" style="color:var(--admin-primary);"></i> <span>${escapeHtml(t('pin_modal_change_title', 'Đổi / Đặt Lại Mã PIN 6 Số'))}</span>`;
    }
    if (subEl) {
      subEl.textContent = isPromote
        ? t('pin_modal_promote_sub', 'Để cấp quyền Admin vận hành, bắt buộc thiết lập mã PIN gồm đúng 6 chữ số.')
        : t('pin_modal_change_sub', 'Nhập mã PIN mới gồm đúng 6 chữ số cho tài khoản Admin.');
    }
    if (infoEl) {
      const nameTxt = user ? (user.fullName || user.name || `#${userId}`) : `#${userId}`;
      const emailTxt = user ? (user.email || '') : '';
      infoEl.innerHTML = `<div><strong>${escapeHtml(nameTxt)}</strong></div><div style="color:var(--admin-text-muted); font-size:11.5px;">${escapeHtml(emailTxt)}</div>`;
    }
    if (pinInput) {
      pinInput.value = '';
      pinInput.type = 'password';
    }

    modal.classList.add('active');
    setTimeout(() => pinInput?.focus(), 80);
  }

  async function submitAdminUserPin(e) {
    if (e && e.preventDefault) e.preventDefault();
    if (!isCurrentSuperAdmin()) return;

    const userId = (document.getElementById('adminUserPinUserId')?.value || '').trim();
    const mode = (document.getElementById('adminUserPinMode')?.value || 'change_pin').trim();
    const pin = (document.getElementById('adminUserPinInput')?.value || '').trim();

    if (!/^\d{6}$/.test(pin)) {
      adminToast(t('user_err_pin_6', 'Mã PIN phải gồm đúng 6 chữ số (0–9).'), 'error');
      document.getElementById('adminUserPinInput')?.focus();
      return;
    }

    const btn = document.getElementById('btnSaveAdminUserPin');
    if (btn) btn.disabled = true;

    try {
      const res = mode === 'promote_admin'
        ? await api.updateAdminUserRole(userId, 'admin', pin)
        : await api.updateAdminUserPin(userId, pin);

      if (!res || res.success === false) {
        throw new Error(res?.message || res?.error || 'Không thể lưu mã PIN');
      }

      adminToast(
        res.message || (mode === 'promote_admin'
          ? t('user_promote_success', 'Đã thăng cấp lên Admin và thiết lập mã PIN 6 số!')
          : t('user_pin_change_success', 'Đã cập nhật mã PIN 6 số thành công!')),
        'success'
      );
      closeAdminModal('adminUserPinModal');
      loadUsers();
      loadDashboard();
    } catch (err) {
      adminToast(err?.message || 'Lỗi cập nhật mã PIN', 'error');
    } finally {
      if (btn) btn.disabled = false;
    }
  }

  // =====================================================================
  // 7A. TAB: NHẬT KÝ HOẠT ĐỘNG HỆ THỐNG ("HỘP ĐEN" - SUPER ADMIN ONLY)
  // =====================================================================
  let cachedAuditLogs = [];
  let auditLogPagination = { page: 1, limit: 20, total: 0, totalPages: 1 };
  let auditLogFilterMeta = { actors: [], actions: [] };

  function formatVietnamAuditTime(isoValue) {
    if (!isoValue) return '-';
    const d = new Date(isoValue);
    if (isNaN(d.getTime())) return '-';
    try {
      const parts = new Intl.DateTimeFormat('en-GB', {
        timeZone: 'Asia/Ho_Chi_Minh',
        day: '2-digit',
        month: '2-digit',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
        hour12: false
      }).formatToParts(d);
      const map = {};
      parts.forEach(p => { map[p.type] = p.value; });
      const hh = map.hour === '24' ? '00' : (map.hour || '00');
      return `${map.day || '01'}/${map.month || '01'}/${map.year || '1970'} ${hh}:${map.minute || '00'}:${map.second || '00'}`;
    } catch (_) {
      return d.toISOString().replace('T', ' ').slice(0, 19);
    }
  }

  function getAuditActionBadgeClass(action) {
    const a = String(action || '').toUpperCase();
    if (a.includes('FAIL') || a.includes('DELETE') || a.includes('CANCEL') || a.includes('LOCK') && !a.includes('UNLOCK')) {
      return 'is-danger';
    }
    if (a.includes('PIN') || a.includes('LOGIN') || a.includes('ROLE') || a.includes('PROMOTE') || a.includes('DEMOTE')) {
      return 'is-security';
    }
    if (a.includes('ORDER') || a.includes('PAYMENT') || a.includes('TRACKING') || a.includes('REFUND')) {
      return 'is-order';
    }
    if (a.includes('PRODUCT') || a.includes('CATEGORY') || a.includes('VOUCHER')) {
      return 'is-catalog';
    }
    return 'is-default';
  }

  function populateAuditFilterOptions(filters) {
    const actorSel = document.getElementById('auditActorFilter');
    const actionSel = document.getElementById('auditActionFilter');

    if (filters && Array.isArray(filters.actors)) {
      auditLogFilterMeta.actors = filters.actors;
    }
    if (filters && Array.isArray(filters.actions)) {
      auditLogFilterMeta.actions = filters.actions;
    }

    if (actorSel && auditLogFilterMeta.actors.length) {
      const prev = actorSel.value;
      const defaultOpt = `<option value="">${escapeHtml(t('audit_filter_all_actors', '-- Tất cả tài khoản Admin --'))}</option>`;
      const opts = auditLogFilterMeta.actors.map(a => {
        const email = typeof a === 'string' ? a : (a.admin_email || a.email || '');
        const name = typeof a === 'string' ? a : (a.admin_name || a.name || email);
        if (!email) return '';
        return `<option value="${escapeHtml(email)}">${escapeHtml(name)} (${escapeHtml(email)})</option>`;
      }).join('');
      actorSel.innerHTML = defaultOpt + opts;
      if (prev) actorSel.value = prev;
    }

    if (actionSel && auditLogFilterMeta.actions.length) {
      const prev = actionSel.value;
      const defaultOpt = `<option value="">${escapeHtml(t('audit_filter_all_actions', '-- Tất cả hành động --'))}</option>`;
      const opts = auditLogFilterMeta.actions.map(act => {
        const val = String(act || '');
        if (!val) return '';
        return `<option value="${escapeHtml(val)}">${escapeHtml(val)}</option>`;
      }).join('');
      actionSel.innerHTML = defaultOpt + opts;
      if (prev) actionSel.value = prev;
    }
  }

  async function loadAuditLogs(page = auditLogPagination.page || 1) {
    if (!isCurrentSuperAdmin()) return;
    startProgressBar();
    renderTableSkeletons('auditLogsTbody', 5, 6);

    const adminEmail = document.getElementById('auditActorFilter')?.value || '';
    const action = document.getElementById('auditActionFilter')?.value || '';
    const fromDate = document.getElementById('auditFromDate')?.value || '';
    const toDate = document.getElementById('auditToDate')?.value || '';
    const search = document.getElementById('auditSearchInput')?.value.trim() || '';

    try {
      const res = await api.getAuditLogs({
        adminEmail,
        action,
        fromDate,
        toDate,
        search,
        page,
        limit: 20
      });
      if (res && res.success) {
        cachedAuditLogs = Array.isArray(res.data) ? res.data : [];
        auditLogPagination = res.pagination || { page, limit: 20, total: cachedAuditLogs.length, totalPages: 1 };
        if (res.filters) populateAuditFilterOptions(res.filters);
        renderAuditLogsTable(cachedAuditLogs);
        renderAuditLogsPagination();
      }
    } catch (err) {
      const tbody = document.getElementById('auditLogsTbody');
      if (tbody) {
        tbody.innerHTML = `<tr><td colspan="5" style="text-align:center; padding:2rem; color:#dc2626;">${escapeHtml(t('audit_load_error', 'Không thể tải nhật ký hoạt động'))}: ${escapeHtml(err.message)}</td></tr>`;
      }
    } finally {
      finishProgressBar();
    }
  }

  function renderAuditLogsTable(logs = cachedAuditLogs) {
    const tbody = document.getElementById('auditLogsTbody');
    if (!tbody) return;

    if (!logs || !logs.length) {
      tbody.innerHTML = `<tr><td colspan="5" style="text-align:center; padding:2rem; color:#64748b;">${escapeHtml(t('audit_empty', 'Chưa có bản ghi nhật ký phù hợp'))}</td></tr>`;
      return;
    }

    tbody.innerHTML = logs.map(item => {
      const timeStr = formatVietnamAuditTime(item.created_at || item.createdAt);
      const actorName = item.admin_name || item.adminName || 'Admin';
      const actorEmail = item.admin_email || item.adminEmail || '-';
      const actorRole = String(item.admin_role || item.adminRole || 'admin').toLowerCase();
      const isSuper = actorRole === 'super_admin' || isFixedSuperAdminEmail(actorEmail);
      const action = item.action || '-';
      const targetType = item.target_type || item.targetType || '';
      const targetId = item.target_id || item.targetId || '';
      const targetLabel = targetType ? (targetId ? `${targetType} #${targetId}` : targetType) : (targetId || '-');
      const summary = item.summary || '-';
      const badgeCls = getAuditActionBadgeClass(action);

      return `
        <tr>
          <td class="audit-time-cell">${escapeHtml(timeStr)}</td>
          <td>
            <div style="font-weight:700; color:var(--admin-text-main); font-size:12.5px;">${escapeHtml(actorName)}</div>
            <div style="font-size:11px; color:var(--admin-text-muted);">${escapeHtml(actorEmail)}</div>
            <span class="audit-role-pill ${isSuper ? 'is-super' : 'is-sub'}">${isSuper ? 'Super Admin' : 'Admin'}</span>
          </td>
          <td>
            <span class="audit-action-badge ${badgeCls}">${escapeHtml(action)}</span>
          </td>
          <td>
            <code class="audit-target-code">${escapeHtml(targetLabel)}</code>
          </td>
          <td class="audit-summary-cell">${escapeHtml(summary)}</td>
        </tr>
      `;
    }).join('');
  }

  function renderAuditLogsPagination() {
    const container = document.getElementById('auditLogsPagination');
    if (!container) return;
    const { page = 1, total = 0, totalPages = 1 } = auditLogPagination || {};
    if (totalPages <= 1 && total === 0) {
      container.innerHTML = '';
      return;
    }

    let pagesHtml = '';
    const startPage = Math.max(1, page - 2);
    const endPage = Math.min(totalPages, page + 2);
    for (let p = startPage; p <= endPage; p++) {
      pagesHtml += `<button type="button" class="btn-admin ${p === page ? 'btn-admin-primary' : 'btn-admin-outline'}" style="padding:4px 10px; font-size:12px;" onclick="goToAuditLogPage(${p})">${p}</button>`;
    }

    container.innerHTML = `
      <div style="font-size:12px; color:var(--admin-text-muted);">
        ${escapeHtml(t('audit_pagination_total', 'Tổng cộng'))}: <strong>${total}</strong> ${escapeHtml(t('audit_pagination_records', 'bản ghi'))} (${escapeHtml(t('pagination_page', 'Trang'))} ${page}/${Math.max(1, totalPages)})
      </div>
      <div style="display:flex; gap:4px; align-items:center; flex-wrap:wrap;">
        <button type="button" class="btn-admin btn-admin-outline" style="padding:4px 10px; font-size:12px;" ${page <= 1 ? 'disabled' : ''} onclick="goToAuditLogPage(${page - 1})">&laquo;</button>
        ${pagesHtml}
        <button type="button" class="btn-admin btn-admin-outline" style="padding:4px 10px; font-size:12px;" ${page >= totalPages ? 'disabled' : ''} onclick="goToAuditLogPage(${page + 1})">&raquo;</button>
      </div>
    `;
  }

  function goToAuditLogPage(page) {
    const target = Math.max(1, Math.min(Number(auditLogPagination.totalPages || 1), Number(page || 1)));
    loadAuditLogs(target);
  }

  function handleAuditFilterChange() {
    auditLogPagination.page = 1;
    loadAuditLogs(1);
  }

  const handleAuditSearchDebounced = debounce(() => {
    auditLogPagination.page = 1;
    loadAuditLogs(1);
  }, 350);

  function resetAuditLogFilters() {
    const actorSel = document.getElementById('auditActorFilter');
    const actionSel = document.getElementById('auditActionFilter');
    const fromEl = document.getElementById('auditFromDate');
    const toEl = document.getElementById('auditToDate');
    const searchEl = document.getElementById('auditSearchInput');
    if (actorSel) actorSel.value = '';
    if (actionSel) actionSel.value = '';
    if (fromEl) fromEl.value = '';
    if (toEl) toEl.value = '';
    if (searchEl) searchEl.value = '';
    auditLogPagination.page = 1;
    loadAuditLogs(1);
  }

  // =====================================================================
  // 7B. TAB: QUẢN LÝ MÃ GIẢM GIÁ & VOUCHER VIP
  // =====================================================================
  let cachedCoupons = [];

  function getCouponRuntimeMeta(c) {
    const used = Number(c.usedCount || 0);
    const limit = Number(c.usageLimit || 0);
    const pct = limit > 0 ? Math.min(100, Math.round((used / limit) * 100)) : 0;
    const isExhausted = limit > 0 && used >= limit;
    const isNearLimit = limit > 0 && !isExhausted && pct >= 80;
    let isExpired = false;
    let isExpiringSoon = false;
    let daysLeft = null;
    if (c.endDate) {
      const expMs = new Date(c.endDate + 'T23:59:59').getTime();
      const diffMs = expMs - Date.now();
      isExpired = diffMs < 0;
      daysLeft = Math.ceil(diffMs / 86400000);
      isExpiringSoon = !isExpired && daysLeft <= 7;
    }
    const isRunning = Boolean(c.isActive) && !isExpired && !isExhausted;
    return { used, limit, pct, isExhausted, isNearLimit, isExpired, isExpiringSoon, daysLeft, isRunning };
  }

  function renderVipTierLiveCounts(vipCounts) {
    if (!vipCounts) return;
    [1, 2, 3, 4, 5].forEach(lvl => {
      const el = document.getElementById(`vipTierCount_${lvl}`);
      if (!el) return;
      const n = Number(vipCounts[lvl] || 0);
      el.innerHTML = `<i class="fa-solid fa-users"></i> <strong>${n.toLocaleString('vi-VN')}</strong> khách hàng →`;
    });
  }

  function jumpToUsersByVipTier(tierLevel) {
    if (!isCurrentSuperAdmin()) {
      adminToast('Danh sách tài khoản theo hạng VIP chỉ dành cho Super Admin.', 'warning');
      return;
    }
    if (typeof switchTab === 'function') switchTab('users');
    setTimeout(() => {
      const rEl = document.getElementById('userRoleFilter');
      const vEl = document.getElementById('userVipFilter');
      const sEl = document.getElementById('userStatusFilter');
      if (rEl) rEl.value = 'customer';
      if (vEl) vEl.value = String(tierLevel);
      if (sEl) sEl.value = 'all';
      if (typeof applyUsersFiltersAndRender === 'function') applyUsersFiltersAndRender();
    }, 180);
  }
  window.jumpToUsersByVipTier = jumpToUsersByVipTier;

  function quickFilterCoupons(statusVal) {
    const el = document.getElementById('couponStatusFilter');
    if (el) el.value = statusVal || 'all';
    applyCouponsFiltersAndRender();
  }
  window.quickFilterCoupons = quickFilterCoupons;

  function renderCouponsKpiBar(allList) {
    const mount = document.getElementById('couponsKpiRow');
    if (!mount) return;
    const arr = Array.isArray(allList) ? allList : [];
    const curStatus = document.getElementById('couponStatusFilter')?.value || 'all';
    let activeCnt = 0, totalUsed = 0, nearLimitCnt = 0, expiringCnt = 0;
    arr.forEach(c => {
      const m = getCouponRuntimeMeta(c);
      totalUsed += m.used;
      if (m.isRunning) activeCnt++;
      if (m.isRunning && m.isNearLimit) nearLimitCnt++;
      if (m.isRunning && m.isExpiringSoon) expiringCnt++;
    });
    mount.innerHTML = `
      <button type="button" class="users-kpi-card ${curStatus === 'active' ? 'active' : ''}" onclick="quickFilterCoupons('${curStatus === 'active' ? 'all' : 'active'}')">
        <div class="users-kpi-label"><i class="fa-solid fa-circle-check" style="color:#059669;"></i> Mã đang chạy</div>
        <div class="users-kpi-val" style="color:#059669;">${activeCnt} <span style="font-size:12px; font-weight:600; color:var(--admin-text-muted);">/ ${arr.length}</span></div>
      </button>
      <button type="button" class="users-kpi-card ${curStatus === 'all' ? 'active' : ''}" onclick="quickFilterCoupons('all')">
        <div class="users-kpi-label"><i class="fa-solid fa-ticket" style="color:#2563eb;"></i> Tổng lượt đã dùng</div>
        <div class="users-kpi-val">${totalUsed.toLocaleString('vi-VN')}</div>
      </button>
      <button type="button" class="users-kpi-card ${curStatus === 'near_limit' ? 'active' : ''}" onclick="quickFilterCoupons('near_limit')">
        <div class="users-kpi-label"><i class="fa-solid fa-gauge-high" style="color:#d97706;"></i> Sắp hết lượt (≥80%)</div>
        <div class="users-kpi-val" style="color:${nearLimitCnt > 0 ? '#d97706' : 'inherit'};">${nearLimitCnt}</div>
      </button>
      <button type="button" class="users-kpi-card ${curStatus === 'expiring_soon' ? 'active' : ''}" onclick="quickFilterCoupons('expiring_soon')">
        <div class="users-kpi-label"><i class="fa-solid fa-hourglass-half" style="color:#dc2626;"></i> Sắp hết hạn (≤7 ngày)</div>
        <div class="users-kpi-val" style="color:${expiringCnt > 0 ? '#dc2626' : 'inherit'};">${expiringCnt}</div>
      </button>
    `;
  }

  function applyCouponsFiltersAndRender() {
    const q = (document.getElementById('couponSearchInput')?.value || '').trim().toLowerCase();
    const statusF = document.getElementById('couponStatusFilter')?.value || 'all';
    const typeF = document.getElementById('couponTypeFilter')?.value || 'all';
    renderCouponsKpiBar(cachedCoupons);
    let list = Array.isArray(cachedCoupons) ? [...cachedCoupons] : [];
    if (q) {
      list = list.filter(c =>
        String(c.code || '').toLowerCase().includes(q) ||
        String(c.description || '').toLowerCase().includes(q)
      );
    }
    if (typeF !== 'all') {
      list = list.filter(c => c.discountType === typeF);
    }
    if (statusF !== 'all') {
      list = list.filter(c => {
        const m = getCouponRuntimeMeta(c);
        if (statusF === 'active') return m.isRunning;
        if (statusF === 'near_limit') return m.isRunning && m.isNearLimit;
        if (statusF === 'expiring_soon') return m.isRunning && m.isExpiringSoon;
        if (statusF === 'exhausted') return m.isExhausted;
        if (statusF === 'expired') return m.isExpired;
        if (statusF === 'inactive') return !c.isActive;
        return true;
      });
    }
    renderCouponsTable(list);
  }
  window.applyCouponsFiltersAndRender = applyCouponsFiltersAndRender;

  function cloneAdminCoupon(couponId) {
    const c = cachedCoupons.find(item => (item.couponId || item.id) === Number(couponId));
    if (!c) return;
    openCouponModal(null);
    const codeInput = document.getElementById('couponCodeInput');
    const descInput = document.getElementById('couponDescInput');
    const typeSelect = document.getElementById('couponDiscountType');
    const valInput = document.getElementById('couponDiscountValue');
    const minOrdInput = document.getElementById('couponMinOrder');
    const maxDiscInput = document.getElementById('couponMaxDiscount');
    const limitInput = document.getElementById('couponUsageLimit');
    const dateInput = document.getElementById('couponEndDate');
    const activeCheck = document.getElementById('couponIsActive');
    const titleEl = document.getElementById('couponModalTitle');
    if (titleEl) titleEl.textContent = `Nhân Bản Mã Giảm Giá Từ ${c.code}`;
    if (codeInput) codeInput.value = `${String(c.code || '').slice(0, 14)}_NEW`;
    if (descInput) descInput.value = c.description || '';
    if (typeSelect) {
      typeSelect.value = c.discountType || 'amount';
      handleDiscountTypeChange(typeSelect.value);
    }
    if (valInput) valInput.value = c.discountValue || '';
    if (minOrdInput) minOrdInput.value = c.minOrderAmount || 0;
    if (maxDiscInput) maxDiscInput.value = c.maxDiscount || 0;
    if (limitInput) limitInput.value = c.usageLimit || 100;
    if (dateInput) dateInput.value = c.endDate || '';
    if (activeCheck) activeCheck.checked = true;
  }
  window.cloneAdminCoupon = cloneAdminCoupon;

  async function loadCoupons() {
    startProgressBar();
    renderTableSkeletons('couponsTbody', 9, 4);
    try {
      const res = await api.get('/api/admin/coupons');
      if (res && res.success && res.data) {
        cachedCoupons = res.data;
        if (res.vipTierCounts) renderVipTierLiveCounts(res.vipTierCounts);
        applyCouponsFiltersAndRender();
      } else {
        cachedCoupons = [];
        applyCouponsFiltersAndRender();
      }
    } catch (err) {
      console.warn('[COUPONS LOAD ERROR]:', err);
      adminToast('Không thể tải danh sách mã giảm giá: ' + (err.message || 'Lỗi mạng'), 'error');
    } finally {
      finishProgressBar();
    }
  }

  function renderCouponsTable(coupons) {
    const tbody = document.getElementById('couponsTbody');
    if (!tbody) return;

    const badgeCount = document.getElementById('sidebarCouponsCount');
    if (badgeCount) {
      const activeValidCount = (cachedCoupons || []).filter(c => getCouponRuntimeMeta(c).isRunning).length;
      badgeCount.textContent = String(activeValidCount);
    }

    if (!coupons || !coupons.length) {
      tbody.innerHTML = `
        <tr>
          <td colspan="9" style="text-align:center; padding:2rem; color:var(--admin-text-muted);">
            <i class="fa-solid fa-ticket" style="font-size:24px; color:#cbd5e1; display:block; margin-bottom:8px;"></i>
            ${cachedCoupons.length ? 'Không tìm thấy mã giảm giá nào khớp bộ lọc.' : t('coupons_empty', 'Chưa có mã giảm giá nào do Admin tạo. Bấm nút "+ Tạo Mã Giảm Giá Mới" để thêm mã ưu đãi!')}
          </td>
        </tr>
      `;
      return;
    }

    tbody.innerHTML = coupons.map(c => {
      const m = getCouponRuntimeMeta(c);
      const isPercent = c.discountType === 'percent';
      const discountDisplay = isPercent
        ? `<strong style="color:#e10600; font-size:13px;">-${c.discountValue}%</strong>${c.maxDiscount > 0 ? `<div style="font-size:10.5px; color:var(--admin-text-muted);">Tối đa ${formatVND(c.maxDiscount)}</div>` : ''}`
        : `<strong style="color:#059669; font-size:13px;">-${formatVND(c.discountValue)}</strong>`;

      const typeLabel = isPercent
        ? `<span class="status-badge" style="background:#fef2f2; color:#dc2626; font-weight:700; white-space:nowrap;">${t('coupon_type_pct', 'Giảm theo %')}</span>`
        : `<span class="status-badge" style="background:#ecfdf5; color:#059669; font-weight:700; white-space:nowrap;">${t('coupon_type_amt', 'Giảm tiền mặt')}</span>`;

      const minOrderText = c.minOrderAmount > 0 ? formatVND(c.minOrderAmount) : `<span style="color:#94a3b8;">${t('coupon_no_min', 'Không yêu cầu')}</span>`;
      const barClr = m.isExhausted ? '#dc2626' : (m.isNearLimit ? '#d97706' : '#059669');
      const usageBarHtml = m.limit > 0
        ? `<div class="cpn-usage-track"><div class="cpn-usage-fill" style="width:${m.pct}%; background:${barClr};"></div></div>`
        : '';
      const usageText = `
        <div style="font-size:12px; white-space:nowrap;">
          <strong style="color:${m.isExhausted ? '#dc2626' : 'var(--admin-text-main)'};">${m.used}</strong> / ${m.limit || '∞'}
          ${m.limit > 0 ? `<span style="font-size:10.5px; color:var(--admin-text-muted);">(${m.pct}%)</span>` : ''}
        </div>
        ${usageBarHtml}
      `;
      const sourceTag = c.ownerUserId != null
        ? '<span class="status-badge" style="background:#fef3c7; color:#b45309; font-size:10px; white-space:nowrap;">Đổi điểm cá nhân</span>'
        : '<span class="status-badge" style="background:#e0f2fe; color:#0369a1; font-size:10px; white-space:nowrap;">Săn công khai</span>';

      let expText = `<span style="color:#94a3b8;">${t('coupon_no_exp', 'Vô thời hạn')}</span>`;
      if (c.endDate) {
        if (m.isExpired) {
          expText = `<span style="color:#dc2626; font-weight:700; white-space:nowrap;"><i class="fa-solid fa-clock"></i> Hết hạn (${c.endDate})</span>`;
        } else if (m.isExpiringSoon) {
          expText = `<span style="color:#d97706; font-weight:700; white-space:nowrap;"><i class="fa-solid fa-hourglass-half"></i> Còn ${m.daysLeft} ngày</span><div style="font-size:10.5px; color:var(--admin-text-muted);">${c.endDate}</div>`;
        } else {
          expText = `<span style="color:var(--admin-text-muted); white-space:nowrap;">${c.endDate}</span>`;
        }
      }

      const activeBadge = !c.isActive
        ? `<span class="status-badge" style="background:#f1f5f9; color:#64748b; font-weight:700; white-space:nowrap;"><i class="fa-solid fa-circle-pause"></i> Đã Tắt</span>`
        : (m.isExpired
          ? `<span class="status-badge" style="background:#fee2e2; color:#b91c1c; font-weight:700; white-space:nowrap;"><i class="fa-solid fa-clock"></i> Hết hạn</span>`
          : (m.isExhausted
            ? `<span class="status-badge" style="background:#fef3c7; color:#b45309; font-weight:700; white-space:nowrap;"><i class="fa-solid fa-ban"></i> Hết lượt</span>`
            : (m.isExpiringSoon
              ? `<span class="status-badge" style="background:#fffbeb; color:#d97706; font-weight:700; white-space:nowrap;"><i class="fa-solid fa-triangle-exclamation"></i> Sắp hết hạn</span>`
              : `<span class="status-badge" style="background:#ecfdf5; color:#059669; font-weight:700; white-space:nowrap;"><i class="fa-solid fa-circle-check"></i> Đang chạy</span>`)));

      const cId = c.couponId || c.id;
      return `
        <tr>
          <td>
            <div style="display:flex; align-items:center; gap:5px; flex-wrap:wrap;">
              <span style="font-family:monospace; font-size:12.5px; font-weight:800; background:#fff7ed; color:#ea580c; border:1px solid #fdba74; padding:2px 7px; border-radius:6px; letter-spacing:0.5px;">
                ${escapeHtml(c.code)}
              </span>
              <button type="button" onclick="copyTextToClipboard('${escapeHtml(c.code)}', 'Đã sao chép mã ${escapeHtml(c.code)}')" style="border:none; background:none; color:#64748b; cursor:pointer; font-size:11px;" title="Sao chép mã">
                <i class="fa-regular fa-copy"></i>
              </button>
              ${sourceTag}
            </div>
          </td>
          <td style="max-width:230px;">
            <div style="font-weight:600; color:var(--admin-text-main); line-height:1.4;">${escapeHtml(c.description || '-')}</div>
          </td>
          <td>${typeLabel}</td>
          <td>${discountDisplay}</td>
          <td style="white-space:nowrap;">${minOrderText}</td>
          <td style="min-width:115px;">${usageText}</td>
          <td>${expText}</td>
          <td>
            <div style="display:flex; align-items:center; gap:6px;">
              ${activeBadge}
              <button type="button" class="cpn-toggle-pill ${c.isActive ? 'is-on' : ''}" onclick="handleToggleCouponStatus(${cId}, ${!c.isActive})" title="${c.isActive ? 'Bấm để Tắt mã' : 'Bấm để Bật mã'}">
                <span></span>
              </button>
            </div>
          </td>
          <td style="text-align:right; white-space:nowrap;">
            <div style="display:inline-flex; gap:5px;">
              <button class="btn-admin btn-admin-outline" style="padding:3px 7px; font-size:11.5px; color:#2563eb;" onclick="cloneAdminCoupon(${cId})" title="Nhân bản mã giảm giá">
                <i class="fa-solid fa-copy"></i>
              </button>
              <button class="btn-admin btn-admin-outline" style="padding:3px 7px; font-size:11.5px;" onclick="openCouponModal(${cId})" title="${t('btn_edit', 'Chỉnh sửa')}">
                <i class="fa-solid fa-pen-to-square"></i>
              </button>
              <button class="btn-admin btn-admin-outline" style="padding:3px 7px; font-size:11.5px; color:#dc2626;" onclick="handleDeleteCoupon(${cId}, '${escapeHtml(c.code)}')" title="${t('btn_delete', 'Xóa mã')}">
                <i class="fa-solid fa-trash-can"></i>
              </button>
            </div>
          </td>
        </tr>
      `;
    }).join('');
  }

  function handleDiscountTypeChange(val) {
    const isPct = val === 'percent';
    const isEn = getAdminLang() === 'en';
    const label = document.getElementById('couponValueLabel');
    const valInput = document.getElementById('couponDiscountValue');
    const maxGroup = document.getElementById('couponMaxDiscountGroup');
    if (label) {
      label.innerHTML = isPct
        ? (isEn
            ? 'Discount Percentage (%) — <strong style="color:#e10600;">Max 10%</strong> <span style="color:#ef4444;">*</span>'
            : 'Phần trăm giảm (%) — <strong style="color:#e10600;">Tối đa 10%</strong> <span style="color:#ef4444;">*</span>')
        : (isEn
            ? 'Discount Amount (VND) <span style="color:#ef4444;">*</span>'
            : 'Số tiền giảm (VNĐ) <span style="color:#ef4444;">*</span>');
    }
    if (valInput) {
      valInput.placeholder = isPct
        ? (isEn ? 'E.g.: 5 or 10 (max 10%)' : 'Ví dụ: 5 hoặc 10 (tối đa 10%)')
        : (isEn ? 'E.g.: 50000' : 'Ví dụ: 50000');
      valInput.max = isPct ? 10 : '';
    }
    if (maxGroup) {
      maxGroup.style.display = isPct ? 'block' : 'none';
    }
  }

  function openCouponModal(couponId = null) {
    const modal = document.getElementById('couponModal');
    const titleEl = document.getElementById('couponModalTitle');
    const editIdInput = document.getElementById('couponEditId');
    const codeInput = document.getElementById('couponCodeInput');
    const descInput = document.getElementById('couponDescInput');
    const typeSelect = document.getElementById('couponDiscountType');
    const valInput = document.getElementById('couponDiscountValue');
    const minOrdInput = document.getElementById('couponMinOrder');
    const maxDiscInput = document.getElementById('couponMaxDiscount');
    const limitInput = document.getElementById('couponUsageLimit');
    const dateInput = document.getElementById('couponEndDate');
    const activeCheck = document.getElementById('couponIsActive');

    if (!modal) return;

    if (couponId) {
      const c = cachedCoupons.find(item => (item.couponId || item.id) === Number(couponId));
      if (!c) {
        adminToast('Không tìm thấy thông tin mã giảm giá!', 'error');
        return;
      }
      if (titleEl) titleEl.innerHTML = `<i class="fa-solid fa-ticket" style="color:var(--color-primary);"></i> ${t('coupon_modal_edit_title', 'Sửa Mã Giảm Giá')}: <strong>${escapeHtml(c.code)}</strong>`;
      if (editIdInput) editIdInput.value = c.couponId || c.id;
      if (codeInput) { codeInput.value = c.code; codeInput.readOnly = false; }
      if (descInput) descInput.value = c.description || '';
      if (typeSelect) typeSelect.value = c.discountType || 'amount';
      if (valInput) valInput.value = c.discountValue || '';
      if (minOrdInput) minOrdInput.value = c.minOrderAmount || 0;
      if (maxDiscInput) maxDiscInput.value = c.maxDiscount || '';
      if (limitInput) limitInput.value = c.usageLimit || 100;
      if (dateInput) dateInput.value = c.endDate ? c.endDate.slice(0, 10) : '';
      if (activeCheck) activeCheck.checked = Boolean(c.isActive);
      handleDiscountTypeChange(c.discountType || 'amount');
    } else {
      if (titleEl) titleEl.innerHTML = `<i class="fa-solid fa-ticket" style="color:var(--color-primary);"></i> ${t('coupon_modal_title', 'Tạo Mã Giảm Giá Mới')}`;
      if (editIdInput) editIdInput.value = '';
      if (codeInput) { codeInput.value = ''; codeInput.readOnly = false; }
      if (descInput) descInput.value = '';
      if (typeSelect) typeSelect.value = 'amount';
      if (valInput) valInput.value = '';
      if (minOrdInput) minOrdInput.value = '0';
      if (maxDiscInput) maxDiscInput.value = '';
      if (limitInput) limitInput.value = '100';
      if (dateInput) dateInput.value = '';
      if (activeCheck) activeCheck.checked = true;
      handleDiscountTypeChange('amount');
    }

    modal.classList.add('active');
  }

  async function handleSaveCoupon(e) {
    if (e && e.preventDefault) e.preventDefault();
    const editId = document.getElementById('couponEditId')?.value;
    const code = document.getElementById('couponCodeInput')?.value.trim().toUpperCase();
    const description = document.getElementById('couponDescInput')?.value.trim();
    const discountType = document.getElementById('couponDiscountType')?.value;
    const discountValue = Number(document.getElementById('couponDiscountValue')?.value || 0);
    const minOrderAmount = Number(document.getElementById('couponMinOrder')?.value || 0);
    const maxDiscount = document.getElementById('couponMaxDiscount')?.value ? Number(document.getElementById('couponMaxDiscount')?.value) : null;
    const usageLimit = Number(document.getElementById('couponUsageLimit')?.value || 100);
    const endDate = document.getElementById('couponEndDate')?.value || null;
    const isActive = document.getElementById('couponIsActive')?.checked;

    if (!code || code.length < 3) {
      adminToast('Mã giảm giá phải có tối thiểu 3 ký tự!', 'error');
      return;
    }
    if (!description) {
      adminToast('Vui lòng nhập mô tả chương trình ưu đãi!', 'error');
      return;
    }
    if (discountType === 'percent' && (discountValue <= 0 || discountValue > 10)) {
      adminToast('Giảm theo phần trăm (%) tối đa không được vượt quá 10% theo quy định hệ thống!', 'error');
      return;
    }
    if (discountType === 'amount' && discountValue < 1000) {
      adminToast('Số tiền giảm phải từ 1.000đ trở lên!', 'error');
      return;
    }

    const payload = {
      code,
      description,
      discountType,
      discountValue,
      minOrderAmount,
      maxDiscount,
      usageLimit,
      endDate,
      isActive
    };

    const btn = document.getElementById('btnSaveCoupon');
    const originalText = btn ? btn.innerHTML : '';
    if (btn) { btn.disabled = true; btn.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> Đang lưu...'; }

    try {
      let res;
      if (editId) {
        res = await api.put(`/api/admin/coupons/${editId}`, payload);
      } else {
        res = await api.post('/api/admin/coupons', payload);
      }

      if (res && res.success) {
        adminToast(res.message || 'Lưu mã giảm giá thành công!', 'success');
        closeAdminModal('couponModal');
        loadCoupons();
      } else {
        adminToast(res?.message || 'Không thể lưu mã giảm giá', 'error');
      }
    } catch (err) {
      adminToast(err.message || 'Lỗi khi lưu mã giảm giá', 'error');
    } finally {
      if (btn) { btn.disabled = false; btn.innerHTML = originalText; }
    }
  }

  async function handleToggleCouponStatus(id, newStatus) {
    const c = (cachedCoupons || []).find(item => (item.couponId || item.id) === Number(id));
    const codeLabel = c?.code ? `"${escapeHtml(c.code)}"` : `#${id}`;
    await adminConfirm({
      title: `${newStatus ? 'Kích hoạt' : 'Tạm ngừng'} mã giảm giá ${codeLabel}?`,
      message: `Xác nhận ${newStatus ? 'bật lại' : 'tạm ngừng áp dụng'} mã giảm giá <strong>${codeLabel}</strong>?`,
      type: newStatus ? 'success' : 'warning',
      confirmText: newStatus ? 'Kích hoạt' : 'Tạm ngừng',
      onConfirm: async () => {
        try {
          const res = await api.put(`/api/admin/coupons/${id}`, { isActive: newStatus });
          if (res && res.success) {
            adminToast(`Đã ${newStatus ? 'kích hoạt' : 'tạm ngừng'} mã giảm giá`, 'info');
            loadCoupons();
          }
        } catch (err) {
          adminToast('Lỗi cập nhật trạng thái mã: ' + err.message, 'error');
          throw err;
        }
      }
    });
  }

  async function handleDeleteCoupon(id, code) {
    await adminConfirm({
      title: `Xóa mã giảm giá "${code}"?`,
      message: `Bạn có chắc chắn muốn xóa vĩnh viễn mã giảm giá <strong>"${escapeHtml(code)}"</strong> khỏi hệ thống không?`,
      type: 'danger',
      confirmText: 'Xóa mã này',
      onConfirm: async () => {
        try {
          const res = await api.delete(`/api/admin/coupons/${id}`);
          if (res && res.success) {
            adminToast(`Đã xóa mã "${code}" thành công!`, 'success');
            loadCoupons();
          }
        } catch (err) {
          adminToast('Lỗi khi xóa mã: ' + err.message, 'error');
          throw err;
        }
      }
    });
  }

  // =====================================================================
  // 8. TAB 5: BẢN TIN (NEWSLETTER CRM — ĐA CHỦ ĐỀ, CHỈNH SỬA & GỬI HÀNG LOẠT)
  // =====================================================================
  const NL_TOPIC_META = {
    preorder: { label: 'Pre-Order Đợt Mới', short: 'Pre-Order' },
    lbwk: { label: 'Liberty Walk LBWK', short: 'LBWK' },
    f1: { label: 'Formula 1 & Motorsport', short: 'Formula 1' },
    ao_racing: { label: 'AO Racing / GT3', short: 'AO Racing' },
    promo: { label: 'Ưu Đãi & Voucher VIP', short: 'Ưu đãi' }
  };
  let nlTemplatesByTopic = {};
  let nlActiveTopicKey = 'preorder';
  let nlSubscriberTopicFilter = 'all';
  const nlSelectedSubIds = new Set();

  function interpolateNlPreview(text, batchName, topicLabel) {
    return String(text || '')
      .replace(/\{email\}/gi, 'khachhang@gmail.com')
      .replace(/\{batch_name\}|\{dot_mo_coc\}/gi, batchName || 'Đợt mở cọc sắp tới')
      .replace(/\{topic_name\}|\{chu_de\}/gi, topicLabel || 'Pre-Order Đợt Mới')
      .replace(/\{store_name\}/gi, 'MINI GT STORE BIÊN HÒA')
      .replace(/\{hotline\}/gi, '0981.903.400');
  }

  function updateNewsletterLivePreview() {
    const meta = NL_TOPIC_META[nlActiveTopicKey] || NL_TOPIC_META.preorder;
    const batch = document.getElementById('nlBatchNameInput')?.value.trim() || 'Đợt mở cọc MINI GT & LBWK sắp tới';
    const subj = document.getElementById('nlMailSubjectInput')?.value || '';
    const body = document.getElementById('nlMailBodyInput')?.value || '';
    const subjEl = document.getElementById('nlLivePreviewSubject');
    const bodyEl = document.getElementById('nlLivePreviewBody');
    const tagEl = document.getElementById('nlPreviewTopicTag');
    if (tagEl) tagEl.textContent = meta.label;
    if (subjEl) subjEl.textContent = interpolateNlPreview(subj, batch, meta.label) || '--';
    if (bodyEl) bodyEl.textContent = interpolateNlPreview(body, batch, meta.label) || '--';
    // Keep unsaved local edits in memory when switching tabs
    if (nlActiveTopicKey) {
      nlTemplatesByTopic[nlActiveTopicKey] = { batchName: batch, subject: subj, body };
    }
  }

  function selectNewsletterTemplateTopic(topicKey) {
    const key = NL_TOPIC_META[topicKey] ? topicKey : 'preorder';
    nlActiveTopicKey = key;
    document.querySelectorAll('#nlTemplateTopicTabs .nl-topic-tab').forEach(btn => {
      btn.classList.toggle('active', btn.getAttribute('data-topic') === key);
    });
    const tpl = nlTemplatesByTopic[key] || {};
    const b = document.getElementById('nlBatchNameInput');
    const s = document.getElementById('nlMailSubjectInput');
    const body = document.getElementById('nlMailBodyInput');
    const saveLbl = document.getElementById('btnSaveNewsletterTplLabel');
    if (b) b.value = tpl.batchName || '';
    if (s) s.value = tpl.subject || '';
    if (body) body.value = tpl.body || '';
    if (saveLbl) saveLbl.textContent = `Lưu mẫu: ${NL_TOPIC_META[key].short}`;
    updateNewsletterLivePreview();
  }

  function insertNewsletterVar(token) {
    const ta = document.getElementById('nlMailBodyInput');
    if (!ta) return;
    const start = ta.selectionStart ?? ta.value.length;
    const end = ta.selectionEnd ?? ta.value.length;
    ta.value = ta.value.slice(0, start) + token + ta.value.slice(end);
    ta.focus();
    ta.setSelectionRange(start + token.length, start + token.length);
    updateNewsletterLivePreview();
  }

  async function loadNewsletterTemplate() {
    try {
      const res = await api.get('/api/admin/newsletter-template');
      if (res && res.success && res.data) {
        if (res.data.templates && typeof res.data.templates === 'object') {
          nlTemplatesByTopic = { ...res.data.templates };
        } else {
          nlTemplatesByTopic.preorder = {
            batchName: res.data.batchName || '',
            subject: res.data.subject || '',
            body: res.data.body || ''
          };
        }
        selectNewsletterTemplateTopic(nlActiveTopicKey || 'preorder');
      }
    } catch (_) {}
  }

  async function saveNewsletterTemplate(e) {
    if (e) e.preventDefault();
    const batchName = document.getElementById('nlBatchNameInput')?.value.trim() || '';
    const subject = document.getElementById('nlMailSubjectInput')?.value.trim() || '';
    const body = document.getElementById('nlMailBodyInput')?.value.trim() || '';
    if (!subject || !body) {
      adminToast(t('nl_tpl_required', 'Vui lòng nhập đầy đủ Tiêu đề và Nội dung email!'), 'error');
      return;
    }
    const btn = document.getElementById('btnSaveNewsletterTpl');
    const prevHtml = btn ? btn.innerHTML : '';
    if (btn) {
      btn.disabled = true;
      btn.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> Đang lưu...';
    }
    try {
      const res = await api.put('/api/admin/newsletter-template', {
        topicKey: nlActiveTopicKey,
        batchName,
        subject,
        body
      });
      if (res && res.success) {
        if (res.data?.templates) nlTemplatesByTopic = { ...res.data.templates };
        adminToast(`Đã lưu mẫu email cho chủ đề "${NL_TOPIC_META[nlActiveTopicKey]?.label || nlActiveTopicKey}"!`, 'success');
        updateNewsletterLivePreview();
        if (api && typeof api.emitRealtimeSync === 'function') {
          api.emitRealtimeSync('SETTINGS_UPDATED', {});
        }
      } else {
        adminToast(res?.message || 'Không thể lưu mẫu email', 'error');
      }
    } catch (err) {
      adminToast('Lỗi lưu mẫu email: ' + err.message, 'error');
    } finally {
      if (btn) {
        btn.disabled = false;
        btn.innerHTML = prevHtml;
      }
    }
  }

  async function sendTestNewsletterEmail() {
    const testEmail = document.getElementById('nlTestEmailInput')?.value.trim() || '';
    if (!testEmail || !testEmail.includes('@')) {
      adminToast('Vui lòng nhập địa chỉ email nhận thử hợp lệ!', 'error');
      document.getElementById('nlTestEmailInput')?.focus();
      return;
    }
    const batchName = document.getElementById('nlBatchNameInput')?.value.trim() || '';
    const subject = document.getElementById('nlMailSubjectInput')?.value.trim() || '';
    const body = document.getElementById('nlMailBodyInput')?.value.trim() || '';
    const btn = document.getElementById('btnSendTestNewsletter');
    const prevHtml = btn ? btn.innerHTML : '';
    if (btn) {
      btn.disabled = true;
      btn.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> Đang gửi...';
    }
    try {
      const res = await api.post('/api/admin/newsletter-template/test', {
        testEmail,
        topicKey: nlActiveTopicKey,
        batchName,
        subject,
        body
      });
      if (res && res.success) {
        adminToast(res.message || `Đã gửi thử email tới ${testEmail}`, 'success');
      } else {
        adminToast(res?.message || 'Chưa thể gửi email thử', 'warning');
      }
    } catch (err) {
      adminToast('Lỗi gửi thử email: ' + err.message, 'warning');
    } finally {
      if (btn) {
        btn.disabled = false;
        btn.innerHTML = prevHtml;
      }
    }
  }

  function setSubscriberTopicFilter(topicKey) {
    nlSubscriberTopicFilter = topicKey || 'all';
    document.querySelectorAll('#nlSubscriberTopicFilters .nl-filter-pill').forEach(btn => {
      btn.classList.toggle('active', btn.getAttribute('data-topic') === nlSubscriberTopicFilter);
    });
    loadSubscribers(false);
  }

  function syncBulkNewsletterToolbar() {
    const visibleIds = (cachedSubscribers || []).map(s => Number(s.SubscriberId));
    const selectedVisibleCount = visibleIds.filter(id => nlSelectedSubIds.has(id)).length;
    const totalSelected = nlSelectedSubIds.size;

    const lbl = document.getElementById('nlSelectedCountLabel');
    const bar = document.getElementById('nlBulkActionBar');
    const btn = document.getElementById('btnBulkSendNewsletter');
    const btnTxt = document.getElementById('btnBulkSendNewsletterText');
    const masterCb = document.getElementById('nlSelectAllCheckbox');

    if (lbl) lbl.textContent = `Đã chọn ${totalSelected} email`;
    if (bar) bar.classList.toggle('has-selection', totalSelected > 0);
    if (btn) btn.disabled = totalSelected === 0;
    if (btnTxt) btnTxt.textContent = totalSelected > 0 ? `Gửi Email Hàng Loạt (${totalSelected})` : 'Gửi Email Hàng Loạt';
    if (masterCb) {
      masterCb.checked = visibleIds.length > 0 && selectedVisibleCount === visibleIds.length;
      masterCb.indeterminate = selectedVisibleCount > 0 && selectedVisibleCount < visibleIds.length;
    }
  }

  function toggleSubscriberCheckbox(id, checked) {
    const numId = Number(id);
    if (!Number.isInteger(numId) || numId <= 0) return;
    if (checked) nlSelectedSubIds.add(numId);
    else nlSelectedSubIds.delete(numId);
    syncBulkNewsletterToolbar();
  }

  function selectAllVisibleSubscribers(checked) {
    const visibleIds = (cachedSubscribers || []).map(s => Number(s.SubscriberId));
    if (checked) {
      visibleIds.forEach(id => nlSelectedSubIds.add(id));
    } else {
      nlSelectedSubIds.clear();
    }
    document.querySelectorAll('#subscribersTbody input.nl-row-cb').forEach(cb => {
      cb.checked = nlSelectedSubIds.has(Number(cb.value));
    });
    syncBulkNewsletterToolbar();
  }

  async function loadSubscribers(alsoLoadTpl = true) {
    startProgressBar();
    renderTableSkeletons('subscribersTbody', 4, 6);
    const search = document.getElementById('subscriberSearchInput')?.value.trim();
    try {
      const tasks = [api.get('/api/admin/subscribers', { search, topic: nlSubscriberTopicFilter })];
      if (alsoLoadTpl) tasks.push(loadNewsletterTemplate());
      const [res] = await Promise.all(tasks);
      if (res && res.success && Array.isArray(res.data)) {
        cachedSubscribers = res.data;
        const counts = res.meta?.topicCounts || res.topicCounts || {};
        const setCnt = (elId, val) => { const el = document.getElementById(elId); if (el) el.textContent = String(val ?? 0); };
        setCnt('nlCntAll', counts.all ?? res.data.length);
        setCnt('nlCntPreorder', counts.preorder ?? 0);
        setCnt('nlCntLbwk', counts.lbwk ?? 0);
        setCnt('nlCntF1', counts.f1 ?? 0);
        setCnt('nlCntAo', counts.ao_racing ?? 0);
        setCnt('nlCntPromo', counts.promo ?? 0);
        renderSubscribersTable(cachedSubscribers);
      } else {
        cachedSubscribers = [];
        renderSubscribersTable([]);
      }
    } catch (err) {
      adminToast('Không thể tải danh sách bản tin: ' + err.message, 'error');
    } finally {
      finishProgressBar();
    }
  }

  const handleSubscriberSearchDebounced = debounce(() => {
    loadSubscribers(false);
  }, 350);

  function renderSubscribersTable(subscribers) {
    const tbody = document.getElementById('subscribersTbody');
    if (!tbody) return;

    if (!subscribers || !subscribers.length) {
      tbody.innerHTML = `<tr><td colspan="6" style="text-align:center; padding:2rem; color:#64748b;">${t('subscribers_empty', 'Không có người đăng ký nào')}</td></tr>`;
      syncBulkNewsletterToolbar();
      return;
    }

    const locale = localStorage.getItem('minigt_lang') === 'en' ? 'en-US' : 'vi-VN';
    tbody.innerHTML = subscribers.map(s => {
      const id = Number(s.SubscriberId);
      const mailStatus = String(s.MailStatus || s.mailstatus || '').toLowerCase();
      const isSent = mailStatus === 'sent' || Boolean(s.LastMailSentAt || s.lastmailsentat);
      const isFailed = mailStatus === 'failed';
      const topics = Array.isArray(s.Topics) && s.Topics.length ? s.Topics : ['preorder'];
      const history = Array.isArray(s.WaveHistory) ? s.WaveHistory : [];
      const lastWave = s.LastWave || history[0]?.wave || 'Chưa gắn đợt';
      const note = s.Note || '';
      const lastSentTime = s.LastMailSentAt ? new Date(s.LastMailSentAt).toLocaleString(locale) : '';
      const badgeCls = isFailed ? 'is-failed' : (isSent ? 'is-sent' : 'is-pending');
      const badgeTxt = isFailed ? 'Lỗi gửi mail' : (isSent ? 'Đã gửi email' : 'Chờ gửi');

      const topicPills = topics.map(k => {
        const meta = NL_TOPIC_META[k] || { short: k };
        return `<span class="nl-topic-pill-sm t-${escapeHtml(k)}">${escapeHtml(meta.short)}</span>`;
      }).join('');

      return `
        <tr>
          <td style="text-align:center;">
            <input type="checkbox" class="nl-row-cb" value="${id}" ${nlSelectedSubIds.has(id) ? 'checked' : ''} onchange="toggleSubscriberCheckbox(${id}, this.checked)" aria-label="Chọn ${escapeHtml(s.Email)}">
          </td>
          <td>
            <div style="font-weight:700; color:var(--admin-text-main);">${escapeHtml(s.Email)}</div>
            <div style="font-size:11px; color:var(--admin-text-muted); margin-top:2px;">
              #${id} • ĐK: ${new Date(s.CreatedAt).toLocaleDateString(locale)}
              ${note ? ` • <span style="color:#0284c7; font-weight:600;">${escapeHtml(note)}</span>` : ''}
            </div>
          </td>
          <td>${topicPills}</td>
          <td>
            <div class="nl-wave-badge" title="${escapeHtml(lastWave)}">${escapeHtml(lastWave)}</div>
            <div>
              <button type="button" class="nl-wave-count-btn" onclick="openEditSubscriberModal(${id})">
                <i class="fa-solid fa-clock-rotate-left"></i> ${history.length > 0 ? `${history.length} lượt đợt` : 'Xem / Sửa'}
              </button>
            </div>
          </td>
          <td>
            <span class="nl-mail-badge ${badgeCls}">${badgeTxt}</span>
            ${lastSentTime ? `<div style="font-size:10.5px; color:var(--admin-text-muted); margin-top:3px;">${escapeHtml(lastSentTime)}</div>` : ''}
          </td>
          <td style="text-align:right; white-space:nowrap;">
            <button type="button" class="btn-admin btn-admin-outline" style="padding:3px 8px; font-size:11.5px;" onclick="sendSingleSubscriberEmail(${id})" title="Gửi ngay mẫu đúng chủ đề khách đã đăng ký">
              <i class="fa-solid fa-paper-plane"></i> Gửi
            </button>
            <button type="button" class="btn-admin btn-admin-outline" style="padding:3px 8px; font-size:11.5px;" onclick="openEditSubscriberModal(${id})" title="Chỉnh sửa đăng ký & xem lịch sử đợt">
              <i class="fa-solid fa-pen"></i> Sửa
            </button>
            <button type="button" class="btn-admin btn-admin-outline" style="padding:3px 8px; font-size:11.5px; color:#dc2626;" onclick="deleteSubscriber(${id})" title="${t('btn_delete', 'Xóa')}">
              <i class="fa-solid fa-trash-can"></i>
            </button>
          </td>
        </tr>
      `;
    }).join('');
    syncBulkNewsletterToolbar();
  }

  function openEditSubscriberModal(id) {
    const sub = (cachedSubscribers || []).find(s => Number(s.SubscriberId) === Number(id));
    if (!sub) return;
    document.getElementById('editSubId').value = String(sub.SubscriberId);
    document.getElementById('editSubEmail').value = sub.Email || '';
    document.getElementById('editSubWave').value = sub.LastWave || '';
    document.getElementById('editSubNote').value = sub.Note || '';

    const topics = Array.isArray(sub.Topics) ? sub.Topics : ['preorder'];
    document.querySelectorAll('#editSubTopicsWrap input[type="checkbox"]').forEach(cb => {
      cb.checked = topics.includes(cb.value);
    });

    const histEl = document.getElementById('editSubWaveHistoryList');
    const history = Array.isArray(sub.WaveHistory) ? sub.WaveHistory : [];
    const locale = localStorage.getItem('minigt_lang') === 'en' ? 'en-US' : 'vi-VN';
    if (histEl) {
      if (!history.length) {
        histEl.innerHTML = '<div style="font-size:12px; color:#64748b; padding:6px;">Chưa ghi nhận lượt đăng ký theo đợt nào (khách cũ trước bản cập nhật).</div>';
      } else {
        histEl.innerHTML = history.map(h => {
          const ts = h.subscribedAt ? new Date(h.subscribedAt).toLocaleString(locale) : '';
          const tLabels = Array.isArray(h.topicLabels) && h.topicLabels.length
            ? h.topicLabels.join(', ')
            : (Array.isArray(h.topics) ? h.topics.map(k => NL_TOPIC_META[k]?.short || k).join(', ') : '');
          const srcTag = h.sentByAdminCampaign
            ? '<span style="color:#2563eb; font-weight:700;">[Admin gửi chiến dịch]</span>'
            : (h.editedByAdmin ? '<span style="color:#d97706; font-weight:700;">[Admin cập nhật]</span>' : '<span style="color:#059669; font-weight:700;">[Khách đăng ký]</span>');
          return `
            <div class="nl-history-row">
              <div style="display:flex; justify-content:space-between; gap:8px; flex-wrap:wrap;">
                <strong>${escapeHtml(h.wave || 'Đợt mở cọc')}</strong>
                <span style="font-size:11px; color:#64748b;">${escapeHtml(ts)}</span>
              </div>
              <div style="font-size:11.5px; color:#475569; margin-top:3px;">${srcTag} ${tLabels ? `• Chủ đề: ${escapeHtml(tLabels)}` : ''}</div>
            </div>
          `;
        }).join('');
      }
    }

    document.getElementById('editSubscriberModal')?.classList.add('active');
  }

  async function saveSubscriberEdit(e) {
    if (e) e.preventDefault();
    const id = parseInt(document.getElementById('editSubId')?.value, 10);
    const email = document.getElementById('editSubEmail')?.value.trim() || '';
    const lastWave = document.getElementById('editSubWave')?.value.trim() || '';
    const note = document.getElementById('editSubNote')?.value.trim() || '';
    const topics = Array.from(document.querySelectorAll('#editSubTopicsWrap input[type="checkbox"]:checked')).map(cb => cb.value);
    if (!topics.length) {
      adminToast('Vui lòng chọn ít nhất 1 chủ đề cho khách hàng!', 'error');
      return;
    }

    const btn = document.getElementById('btnSaveSubscriberEdit');
    const prevHtml = btn ? btn.innerHTML : '';
    if (btn) { btn.disabled = true; btn.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> Đang lưu...'; }
    try {
      const res = await api.put(`/api/admin/subscribers/${id}`, { email, topics, lastWave, note });
      if (res && res.success) {
        adminToast(res.message || 'Đã cập nhật thông tin đăng ký!', 'success');
        closeAdminModal('editSubscriberModal');
        loadSubscribers(false);
      } else {
        adminToast(res?.message || 'Không thể cập nhật đăng ký', 'error');
      }
    } catch (err) {
      adminToast('Lỗi cập nhật: ' + err.message, 'error');
    } finally {
      if (btn) { btn.disabled = false; btn.innerHTML = prevHtml; }
    }
  }

  async function sendBulkNewsletterEmails(overrideIds = null, overrideMode = null) {
    const ids = Array.isArray(overrideIds) ? overrideIds : Array.from(nlSelectedSubIds);
    if (!ids.length) {
      adminToast('Vui lòng tích chọn ít nhất 1 email để gửi!', 'error');
      return;
    }
    const modeVal = overrideMode || document.getElementById('nlBulkSendMode')?.value || 'match_topic';
    const isMatchTopic = modeVal === 'match_topic';
    const modeDesc = isMatchTopic
      ? 'tự động gửi đúng mẫu theo chủ đề từng khách đã đăng ký'
      : `gửi mẫu chủ đề <strong>${escapeHtml(NL_TOPIC_META[modeVal]?.label || modeVal)}</strong>`;

    await adminConfirm({
      title: `Gửi email tới ${ids.length} khách hàng?`,
      message: `Hệ thống sẽ ${modeDesc} tới <strong>${ids.length} email</strong> đã chọn và lưu lại lịch sử đợt gửi.`,
      type: 'info',
      confirmText: `Gửi ngay (${ids.length})`,
      onConfirm: async () => {
        const btn = document.getElementById('btnBulkSendNewsletter');
        const prevHtml = btn ? btn.innerHTML : '';
        if (btn) { btn.disabled = true; btn.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> Đang gửi...'; }
        try {
          const payload = isMatchTopic
            ? { subscriberIds: ids, mode: 'match_topic' }
            : { subscriberIds: ids, mode: 'specific_topic', topicKey: modeVal };
          const res = await api.post('/api/admin/subscribers/bulk-send', payload);
          if (res && res.success) {
            const d = res.data || {};
            adminToast(res.message || `Đã gửi ${d.sentCount || 0}/${d.total || ids.length} email`, d.failedCount > 0 ? 'warning' : 'success');
            if (!overrideIds) nlSelectedSubIds.clear();
            loadSubscribers(false);
          } else {
            adminToast(res?.message || 'Không thể gửi email hàng loạt', 'error');
          }
        } catch (err) {
          adminToast('Lỗi gửi hàng loạt: ' + err.message, 'error');
          throw err;
        } finally {
          if (btn) { btn.disabled = false; btn.innerHTML = prevHtml; }
          syncBulkNewsletterToolbar();
        }
      }
    });
  }

  async function sendSingleSubscriberEmail(id) {
    return sendBulkNewsletterEmails([Number(id)], 'match_topic');
  }

  async function deleteSubscriber(id) {
    await adminConfirm({
      title: 'Xóa email đăng ký bản tin?',
      message: `Bạn có chắc chắn muốn xóa người đăng ký <strong>#${escapeHtml(String(id))}</strong> khỏi danh sách nhận bản tin không?`,
      type: 'danger',
      confirmText: 'Xóa email',
      onConfirm: async () => {
        try {
          await api.delete(`/api/admin/subscribers/${id}`);
          nlSelectedSubIds.delete(Number(id));
          adminToast('Đã xóa người đăng ký', 'info');
          loadSubscribers(false);
          loadDashboard();
        } catch (err) {
          adminToast('Lỗi: ' + err.message, 'error');
          throw err;
        }
      }
    });
  }

  // =====================================================================
  // 9. TAB 6: CẤU HÌNH CỬA HÀNG (STORE SETTINGS)
  // =====================================================================
  async function loadStoreSettings() {
    if (!isCurrentSuperAdmin()) return;
    startProgressBar();
    try {
      const res = await api.get('/api/admin/settings');
      if (!res.success || !res.data) return;
      const s = res.data;

      const setVal = (id, val) => {
        const el = document.getElementById(id);
        if (!el) return;
        if (el.type === 'date') {
          if (typeof val === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(val)) {
            el.value = val;
          } else {
            try { el.type = 'text'; } catch (_) {}
            el.value = val != null ? val : '';
          }
        } else {
          el.value = val != null ? val : '';
        }
      };

      setVal('set_store_name', s.store_name);
      setVal('set_store_hotline', s.store_hotline);
      setVal('set_store_email', s.store_email);
      setVal('set_store_address', s.store_address);
      setVal('set_shipping_fee', s.shipping_fee);
      setVal('set_low_stock_threshold', s.low_stock_threshold);
      setVal('set_bank_id', s.bank_id);
      setVal('set_bank_name', s.bank_name);
      setVal('set_bank_account_no', s.bank_account_no);
      setVal('set_bank_account_name', s.bank_account_name);
      setVal('set_preorder_deadline', s.preorder_deadline);
      setVal('set_announcement', s.announcement);
    } catch (err) {
      adminToast('Không thể tải cấu hình cửa hàng: ' + err.message, 'error');
    } finally {
      finishProgressBar();
    }
  }

  async function saveStoreSettings(e) {
    if (e && e.preventDefault) e.preventDefault();

    const getVal = (id) => document.getElementById(id)?.value.trim() || '';

    const payload = {
      store_name: getVal('set_store_name') || 'MINI GT STORE BIÊN HÒA',
      store_hotline: getVal('set_store_hotline') || '0988.164.164',
      store_email: getVal('set_store_email') || 'quocthinh.admin@minigt.vn',
      store_address: getVal('set_store_address') || '38/2 Võ Thị Sáu, P. Quyết Thắng, TP. Biên Hòa, Đồng Nai',
      shipping_fee: Number(getVal('set_shipping_fee')) || 11000,
      low_stock_threshold: Number(getVal('set_low_stock_threshold')) || 5,
      bank_id: getVal('set_bank_id') || 'MB',
      bank_name: getVal('set_bank_name') || 'Ngân hàng Quân Đội (MB Bank)',
      bank_account_no: getVal('set_bank_account_no') || '87654321082007',
      bank_account_name: getVal('set_bank_account_name') || 'DO QUOC THINH',
      preorder_deadline: getVal('set_preorder_deadline') || 'Tháng 11/2026',
      announcement: getVal('set_announcement') || 'Chào mừng bạn đến với MINI GT STORE BIÊN HÒA - Hệ thống phân phối mô hình tĩnh 1:64 chính hãng!'
    };

    try {
      const res = await api.put('/api/admin/settings', payload);
      if (res && res.success === false) throw new Error(res.message || 'Lỗi lưu thiết lập');

      // Đồng bộ ngay vào localStorage cache để tab khách hàng và modal nhận tức thì
      try {
        localStorage.setItem('minigt_store_settings_v2', JSON.stringify(payload));
      } catch (_) {}

      // Phát tín hiệu Real-time sync tới toàn bộ cửa hàng
      if (api && typeof api.emitRealtimeSync === 'function') {
        api.emitRealtimeSync('SETTINGS_UPDATED', payload);
      }

      adminToast('Đã lưu tất cả thiết lập vào cơ sở dữ liệu và đồng bộ tới toàn bộ cửa hàng thành công!', 'success');
      loadStoreSettings();
    } catch (err) {
      adminToast('Lỗi lưu cấu hình: ' + err.message, 'error');
    }
  }

  // =====================================================================
  // 9B. QUẢN LÝ QUẢNG CÁO POPUP (STORE_ADS)
  // =====================================================================
  let cachedAdminAds = [];

  async function loadAdminAds() {
    const container = document.getElementById('adminAdsListContainer');
    if (container) container.innerHTML = '<div style="text-align:center; padding:2rem; color:#64748b;"><i class="fa-solid fa-spinner fa-spin"></i> Đang tải quảng cáo...</div>';
    try {
      const res = await api.get('/api/admin/ads');
      cachedAdminAds = (res && res.success && Array.isArray(res.data)) ? res.data : [];
      renderAdminAdsList();
    } catch (err) {
      if (container) container.innerHTML = `<div style="text-align:center; padding:2rem; color:#dc2626;">${escapeHtml(err.message)}</div>`;
    }
  }
  window.loadAdminAds = loadAdminAds;

  function renderAdminAdsKpiBar() {
    const mount = document.getElementById('adsKpiRow');
    if (!mount) return;
    const nowMs = Date.now();
    const total = cachedAdminAds.length;
    const liveCnt = cachedAdminAds.filter(a => a.is_currently_live).length;
    const schedCnt = cachedAdminAds.filter(a => a.is_active && !a.is_currently_live && a.start_at && new Date(a.start_at).getTime() > nowMs).length;
    const offOrExpCnt = Math.max(0, total - liveCnt - schedCnt);
    mount.innerHTML = `
      <div class="users-kpi-card" style="cursor:default;">
        <div class="users-kpi-label"><i class="fa-solid fa-rectangle-ad" style="color:#2563eb;"></i> Tổng quảng cáo</div>
        <div class="users-kpi-val">${total}</div>
      </div>
      <div class="users-kpi-card" style="cursor:default;">
        <div class="users-kpi-label"><i class="fa-solid fa-circle-play" style="color:#059669;"></i> Đang hiển thị</div>
        <div class="users-kpi-val" style="color:#059669;">${liveCnt}</div>
      </div>
      <div class="users-kpi-card" style="cursor:default;">
        <div class="users-kpi-label"><i class="fa-solid fa-calendar-clock" style="color:#d97706;"></i> Chờ lên lịch</div>
        <div class="users-kpi-val" style="color:#d97706;">${schedCnt}</div>
      </div>
      <div class="users-kpi-card" style="cursor:default;">
        <div class="users-kpi-label"><i class="fa-solid fa-circle-pause" style="color:#64748b;"></i> Đang tắt / Hết hạn</div>
        <div class="users-kpi-val" style="color:#64748b;">${offOrExpCnt}</div>
      </div>
    `;
  }

  function renderAdminAdsList() {
    renderAdminAdsKpiBar();
    const container = document.getElementById('adminAdsListContainer');
    if (!container) return;
    if (!cachedAdminAds.length) {
      container.innerHTML = '<div style="text-align:center; padding:2.5rem; color:var(--admin-text-muted);">Chưa có quảng cáo popup nào. Bấm <strong>Thêm Quảng Cáo</strong> để tạo.</div>';
      return;
    }
    container.innerHTML = cachedAdminAds.map((ad, idx) => {
      const nowMs = Date.now();
      const startMs = ad.start_at ? new Date(ad.start_at).getTime() : 0;
      const endMs = ad.end_at ? new Date(ad.end_at).getTime() : 0;
      const isScheduled = ad.is_active && startMs > nowMs;
      const statusBadge = ad.is_currently_live
        ? '<span class="status-badge" style="background:#ecfdf5; color:#047857;"><i class="fa-solid fa-circle-dot"></i> Đang hiển thị</span>'
        : (!ad.is_active
          ? '<span class="status-badge" style="background:#f1f5f9; color:#64748b;">Đang tắt</span>'
          : (isScheduled
            ? `<span class="status-badge" style="background:#fef3c7; color:#b45309;">Sắp chạy (sau ${Math.max(1, Math.ceil((startMs - nowMs) / 86400000))} ngày)</span>`
            : '<span class="status-badge" style="background:#fee2e2; color:#b91c1c;">Đã hết hạn</span>'));
      const remainPill = (ad.is_currently_live && endMs > nowMs)
        ? `<span class="status-badge" style="background:#eff6ff; color:#1d4ed8; font-size:10.5px;">Còn ${Math.max(1, Math.ceil((endMs - nowMs) / 86400000))} ngày</span>`
        : '';
      const widthInfo = `${Number(ad.display_width || 640)}px • ${escapeHtml(ad.aspect_ratio || 'auto')}`;
      return `
        <div class="admin-ad-card-row">
          <strong style="font-size:13px; min-width:88px; color:#e10600;">Quảng cáo ${idx + 1}</strong>
          <img class="admin-ad-thumb" src="${escapeHtml(resolveAdminImageUrl(ad.image_url))}" onerror="this.onerror=null; this.src='../image/hero-banner.jpg';" alt="">
          <div class="admin-ad-info">
            <div style="font-weight:800; font-size:13.5px; margin-bottom:4px; display:flex; align-items:center; flex-wrap:wrap; gap:6px;">
              <span>${ad.title ? escapeHtml(ad.title) : '<span style="color:var(--admin-text-muted); font-weight:600;">(Chỉ hiển thị ảnh)</span>'}</span>
              ${statusBadge}
              ${remainPill}
            </div>
            <div style="font-size:11.5px; color:var(--admin-text-muted); line-height:1.5;">
              Link: <code>${escapeHtml(ad.link_url || '(Không gắn link)')}</code> &bull;
              Khung: <strong>${widthInfo}</strong> &bull;
              Thời hạn: <strong>${escapeHtml(ad.start_at_vn || 'Ngay')}</strong> → <strong>${escapeHtml(ad.end_at_vn || 'Không giới hạn')}</strong>
            </div>
          </div>
          <div style="display:flex; gap:5px; align-items:center; flex-wrap:wrap;">
            <button type="button" class="btn-admin btn-admin-outline" style="padding:4px 8px; font-size:11.5px;" ${idx === 0 ? 'disabled' : ''} onclick="moveAdminAd(${idx}, -1)" title="Đưa lên trước"><i class="fa-solid fa-arrow-up"></i></button>
            <button type="button" class="btn-admin btn-admin-outline" style="padding:4px 8px; font-size:11.5px;" ${idx === cachedAdminAds.length - 1 ? 'disabled' : ''} onclick="moveAdminAd(${idx}, 1)" title="Đưa xuống sau"><i class="fa-solid fa-arrow-down"></i></button>
            <button type="button" class="btn-admin btn-admin-outline" style="padding:4px 8px; font-size:11.5px; color:#2563eb;" onclick="cloneAdminAd(${ad.id})" title="Nhân bản quảng cáo"><i class="fa-solid fa-copy"></i></button>
            <button type="button" class="btn-admin btn-admin-outline" style="padding:4px 9px; font-size:11.5px;" onclick="toggleAdminAdActive(${ad.id}, ${!ad.is_active})">${ad.is_active ? 'Tắt' : 'Bật'}</button>
            <button type="button" class="btn-admin btn-admin-outline" style="padding:4px 9px; font-size:11.5px;" onclick="openAdModal(${ad.id})"><i class="fa-solid fa-pen"></i> Sửa</button>
            <button type="button" class="btn-admin btn-admin-outline" style="padding:4px 9px; font-size:11.5px; color:#dc2626; border-color:#fecaca;" onclick="deleteAdminAd(${ad.id})"><i class="fa-solid fa-trash-can"></i></button>
          </div>
        </div>
      `;
    }).join('');
  }

  function setAdPreviewDevice(dev) {
    const frame = document.getElementById('adLivePreviewFrame');
    const isMobile = dev === 'mobile';
    if (frame) {
      frame.classList.toggle('is-mobile', isMobile);
      frame.classList.toggle('is-desktop', !isMobile);
    }
    document.querySelectorAll('#adLivePreviewStage [data-ad-dev]').forEach(btn => {
      btn.classList.toggle('active', btn.dataset.adDev === (isMobile ? 'mobile' : 'desktop'));
    });
  }
  window.setAdPreviewDevice = setAdPreviewDevice;

  function applyAdSmartLink(val) {
    if (!val) return;
    const inp = document.getElementById('adLinkUrlInput');
    if (inp) inp.value = val;
  }
  window.applyAdSmartLink = applyAdSmartLink;

  function populateAdSmartLinkOptions() {
    const sel = document.getElementById('adSmartLinkSelect');
    if (!sel) return;
    const existingOptgroup = sel.querySelector('optgroup[data-dyn-prods="1"]');
    if (existingOptgroup) existingOptgroup.remove();
    const prods = Array.isArray(cachedProducts) ? cachedProducts.slice(0, 20) : [];
    if (prods.length > 0) {
      const og = document.createElement('optgroup');
      og.label = '🚗 Trỏ thẳng tới mẫu xe trong kho';
      og.dataset.dynProds = '1';
      prods.forEach(rawP => {
        const p = api.normalizeProductObject ? api.normalizeProductObject(rawP) : rawP;
        const opt = document.createElement('option');
        opt.value = `#product-${p.id}`;
        opt.textContent = `#${p.sku || p.id} — ${String(p.name || '').slice(0, 44)}`;
        og.appendChild(opt);
      });
      sel.appendChild(og);
    }
    sel.value = '';
  }

  function cloneAdminAd(adId) {
    const ad = cachedAdminAds.find(a => Number(a.id) === Number(adId));
    if (!ad) return;
    openAdModal(null);
    document.getElementById('adModalTitle').textContent = `Nhân Bản Quảng Cáo #${ad.id}`;
    document.getElementById('adTitleInput').value = ad.title ? `${ad.title} (Bản sao)` : '';
    document.getElementById('adImageUrlInput').value = ad.image_url || '';
    document.getElementById('adLinkUrlInput').value = ad.link_url || '#catalog';
    document.getElementById('adSortOrderInput').value = String(cachedAdminAds.length + 1);
    syncAdDisplayWidth(ad.display_width ?? ad.displayWidth ?? 640);
    const ratioSel = document.getElementById('adAspectRatioSelect');
    if (ratioSel) ratioSel.value = ad.aspect_ratio || ad.aspectRatio || 'auto';
    const fitSel = document.getElementById('adImageFitSelect');
    if (fitSel) fitSel.value = ad.image_fit || ad.imageFit || 'contain';
    document.getElementById('adIsActiveCheckbox').checked = false;
    updateAdPreviewImg();
  }
  window.cloneAdminAd = cloneAdminAd;

  function setAdPreviewStatus(kind = '', msg = '') {
    const statusEl = document.getElementById('adModalImgStatus');
    if (!statusEl) return;
    if (!msg) {
      statusEl.style.display = 'none';
      statusEl.textContent = '';
      statusEl.className = 'ad-modal-img-status';
      return;
    }
    statusEl.style.display = 'block';
    statusEl.className = `ad-modal-img-status ${kind ? 'is-' + kind : ''}`;
    statusEl.textContent = msg;
  }

  function updateAdPreviewImg() {
    const url = document.getElementById('adImageUrlInput')?.value.trim() || '';
    const titleVal = document.getElementById('adTitleInput')?.value.trim() || '';
    const stage = document.getElementById('adLivePreviewStage');
    const mockTitle = document.getElementById('adLiveMockTitle');
    const wrap = document.getElementById('adModalImgPreviewWrap');
    const img = document.getElementById('adModalImgPreview');
    if (!img) return;
    if (mockTitle) {
      mockTitle.textContent = titleVal;
      mockTitle.style.display = titleVal ? 'block' : 'none';
    }
    if (!url) {
      img.removeAttribute('src');
      img.dataset.loadFailed = '0';
      if (stage) stage.style.display = 'none';
      if (wrap) wrap.style.display = 'none';
      setAdPreviewStatus('', '');
      return;
    }
    img.dataset.loadFailed = '0';
    const ratioVal = document.getElementById('adAspectRatioSelect')?.value || 'auto';
    const fitVal = document.getElementById('adImageFitSelect')?.value === 'cover' ? 'cover' : 'contain';
    if (stage) stage.style.display = 'block';
    if (wrap) {
      wrap.style.display = 'flex';
      if (ratioVal !== 'auto') {
        wrap.style.aspectRatio = ratioVal;
        wrap.style.maxHeight = '230px';
      } else {
        wrap.style.removeProperty('aspect-ratio');
        wrap.style.maxHeight = '';
      }
    }
    img.style.objectFit = fitVal;
    img.style.height = ratioVal !== 'auto' ? '100%' : 'auto';
    setAdPreviewStatus('loading', 'Đang tải xem trước ảnh...');
    img.onload = () => {
      img.dataset.loadFailed = '0';
      setAdPreviewStatus('ok', `Ảnh hợp lệ (${img.naturalWidth || 0}×${img.naturalHeight || 0}px)`);
    };
    img.onerror = () => {
      img.dataset.loadFailed = '1';
      setAdPreviewStatus('error', 'Không tải được ảnh từ đường dẫn này — vui lòng kiểm tra lại URL hoặc tải ảnh từ máy.');
    };
    img.src = resolveAdminImageUrl(url);
  }
  window.updateAdPreviewImg = updateAdPreviewImg;

  function applyAdDurationDays(days, btnEl = null) {
    const startEl = document.getElementById('adStartDateInput');
    const endEl = document.getElementById('adEndDateInput');
    const todayVn = new Date(Date.now() + 7 * 3600 * 1000).toISOString().slice(0, 10);
    if (startEl && !startEl.value) startEl.value = todayVn;
    document.querySelectorAll('#adForm [data-ad-duration]').forEach(b => b.classList.remove('active'));
    if (btnEl) btnEl.classList.add('active');
    if (!endEl) return;
    if (!days || days <= 0) {
      endEl.value = '';
      return;
    }
    const baseMs = new Date(`${startEl?.value || todayVn}T00:00:00Z`).getTime();
    endEl.value = new Date(baseMs + days * 86400000).toISOString().slice(0, 10);
  }
  window.applyAdDurationDays = applyAdDurationDays;

  async function handleAdImageUpload(inputEl) {
    const file = inputEl?.files?.[0];
    if (!file) return;
    const btn = document.getElementById('btnUploadAdImage');
    const prevHtml = btn ? btn.innerHTML : '';
    if (btn) {
      btn.disabled = true;
      btn.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> Đang tải...';
    }
    try {
      const dataUrl = await prepareImagePayloadForUpload(file, 1400, 0.86);
      const res = await api.post('/api/admin/upload-product-image', { filename: `ad_${file.name}`, data: dataUrl });
      const serverUrl = res?.success && res.data?.url ? String(res.data.url).trim() : '';
      if (!serverUrl || serverUrl.startsWith('data:')) {
        throw new Error(res?.message || 'Máy chủ không trả về đường dẫn ảnh hợp lệ');
      }
      const urlEl = document.getElementById('adImageUrlInput');
      if (urlEl) urlEl.value = serverUrl;
      updateAdPreviewImg();
      adminToast('Đã tải ảnh quảng cáo lên máy chủ thành công!', 'success');
    } catch (err) {
      adminToast('Lỗi tải ảnh quảng cáo: ' + (err?.message || 'Không xác định'), 'error');
    } finally {
      if (btn) {
        btn.disabled = false;
        btn.innerHTML = prevHtml || '<i class="fa-solid fa-upload"></i> Tải ảnh';
      }
      inputEl.value = '';
    }
  }
  window.handleAdImageUpload = handleAdImageUpload;

  function syncAdDisplayWidth(val) {
    const n = Math.max(320, Math.min(1080, parseInt(val, 10) || 640));
    const r = document.getElementById('adDisplayWidthRange');
    const num = document.getElementById('adDisplayWidthInput');
    if (r) r.value = String(n);
    if (num) num.value = String(n);
  }
  window.syncAdDisplayWidth = syncAdDisplayWidth;

  function applyAdWidthPreset(w) {
    syncAdDisplayWidth(w);
  }
  window.applyAdWidthPreset = applyAdWidthPreset;

  function openAdModal(adId = null) {
    const ad = adId ? cachedAdminAds.find(a => Number(a.id) === Number(adId)) : null;
    document.getElementById('editAdId').value = ad ? String(ad.id) : '';
    document.getElementById('adModalTitle').textContent = ad ? `Chỉnh Sửa Quảng Cáo #${ad.id}` : 'Thêm Quảng Cáo Popup';
    document.getElementById('adTitleInput').value = ad?.title || '';
    document.getElementById('adImageUrlInput').value = ad?.image_url || '';
    document.getElementById('adLinkUrlInput').value = ad?.link_url || '#catalog';
    document.getElementById('adSortOrderInput').value = String(ad?.sort_order || (cachedAdminAds.length + 1));
    syncAdDisplayWidth(ad?.display_width ?? ad?.displayWidth ?? 640);
    const ratioSel = document.getElementById('adAspectRatioSelect');
    if (ratioSel) ratioSel.value = ad?.aspect_ratio || ad?.aspectRatio || 'auto';
    const fitSel = document.getElementById('adImageFitSelect');
    if (fitSel) fitSel.value = ad?.image_fit || ad?.imageFit || 'contain';
    document.getElementById('adStartDateInput').value = ad?.start_at_vn ? ad.start_at_vn.slice(0, 10) : '';
    document.getElementById('adEndDateInput').value = ad?.end_at_vn ? ad.end_at_vn.slice(0, 10) : '';
    document.getElementById('adIsActiveCheckbox').checked = ad ? Boolean(ad.is_active) : true;
    document.querySelectorAll('#adForm [data-ad-duration]').forEach(b => b.classList.remove('active'));
    populateAdSmartLinkOptions();
    setAdPreviewDevice('desktop');
    updateAdPreviewImg();
    document.getElementById('adModal').classList.add('active');
  }
  window.openAdModal = openAdModal;

  async function saveAdminAd(e) {
    if (e && e.preventDefault) e.preventDefault();
    const id = document.getElementById('editAdId')?.value.trim();
    const title = document.getElementById('adTitleInput')?.value.trim();
    const imageUrl = document.getElementById('adImageUrlInput')?.value.trim();
    const linkUrl = document.getElementById('adLinkUrlInput')?.value.trim() || '';
    const sortOrder = Math.max(1, parseInt(document.getElementById('adSortOrderInput')?.value, 10) || 1);
    const displayWidth = Math.max(320, Math.min(1080, parseInt(document.getElementById('adDisplayWidthInput')?.value, 10) || 640));
    const aspectRatio = document.getElementById('adAspectRatioSelect')?.value || 'auto';
    const imageFit = document.getElementById('adImageFitSelect')?.value === 'cover' ? 'cover' : 'contain';
    const startAt = document.getElementById('adStartDateInput')?.value || null;
    const endAt = document.getElementById('adEndDateInput')?.value || null;
    const isActive = Boolean(document.getElementById('adIsActiveCheckbox')?.checked);
    const previewImg = document.getElementById('adModalImgPreview');

    if (!imageUrl) {
      adminToast('Vui lòng nhập hoặc tải ảnh quảng cáo!', 'error');
      return;
    }
    if (startAt && endAt && startAt > endAt) {
      adminToast('Ngày kết thúc phải cùng ngày hoặc sau ngày bắt đầu!', 'error');
      return;
    }
    if (previewImg && previewImg.dataset.loadFailed === '1') {
      adminToast('Ảnh quảng cáo hiện không tải được — vui lòng kiểm tra URL hoặc tải lại ảnh từ máy!', 'error');
      return;
    }

    const payload = {
      title,
      image_url: imageUrl,
      link_url: linkUrl,
      sort_order: sortOrder,
      display_width: displayWidth,
      aspect_ratio: aspectRatio,
      image_fit: imageFit,
      start_at: startAt,
      end_at: endAt,
      is_active: isActive
    };
    const saveBtn = document.getElementById('btnSaveAd');
    const prevBtnHtml = saveBtn ? saveBtn.innerHTML : '';
    if (saveBtn) {
      saveBtn.disabled = true;
      saveBtn.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> Đang lưu...';
    }
    try {
      const res = id
        ? await api.put(`/api/admin/ads/${id}`, payload)
        : await api.post('/api/admin/ads', payload);
      if (res && res.success === false) throw new Error(res.message || 'Lỗi lưu quảng cáo');
      closeAdminModal('adModal');
      if (api?.emitRealtimeSync) api.emitRealtimeSync('ADS_UPDATED', {});
      adminToast('Đã lưu quảng cáo thành công!', 'success');
      loadAdminAds();
    } catch (err) {
      adminToast('Lỗi lưu quảng cáo: ' + err.message, 'error');
    } finally {
      if (saveBtn) {
        saveBtn.disabled = false;
        saveBtn.innerHTML = prevBtnHtml || '<i class="fa-solid fa-floppy-disk"></i> Lưu Quảng Cáo';
      }
    }
  }
  window.saveAdminAd = saveAdminAd;

  async function toggleAdminAdActive(id, nextActive) {
    try {
      await api.put(`/api/admin/ads/${id}`, { is_active: Boolean(nextActive) });
      if (api?.emitRealtimeSync) api.emitRealtimeSync('ADS_UPDATED', {});
      loadAdminAds();
    } catch (err) {
      adminToast('Lỗi cập nhật quảng cáo: ' + err.message, 'error');
    }
  }
  window.toggleAdminAdActive = toggleAdminAdActive;

  async function moveAdminAd(idx, delta) {
    const to = idx + delta;
    if (to < 0 || to >= cachedAdminAds.length) return;
    const list = [...cachedAdminAds];
    const [moved] = list.splice(idx, 1);
    list.splice(to, 0, moved);
    try {
      await api.put('/api/admin/ads/reorder', { orderedIds: list.map(a => a.id) });
      if (api?.emitRealtimeSync) api.emitRealtimeSync('ADS_UPDATED', {});
      loadAdminAds();
    } catch (err) {
      adminToast('Lỗi sắp xếp quảng cáo: ' + err.message, 'error');
    }
  }
  window.moveAdminAd = moveAdminAd;

  async function deleteAdminAd(id) {
    await adminConfirm({
      title: 'Xóa quảng cáo popup?',
      message: 'Bạn có chắc muốn xóa quảng cáo này?',
      type: 'danger',
      confirmText: 'Xóa',
      onConfirm: async () => {
        await api.delete(`/api/admin/ads/${id}`);
        if (api?.emitRealtimeSync) api.emitRealtimeSync('ADS_UPDATED', {});
        adminToast('Đã xóa quảng cáo!', 'info');
        loadAdminAds();
      }
    });
  }
  window.deleteAdminAd = deleteAdminAd;

  // =====================================================================
  // 9C. CHỦ ĐỀ GIAO DIỆN (6 THEMES + RESET DEFAULT) & MENU/BANNER CMS
  // =====================================================================
  const ADMIN_THEME_CATALOG = [
    { key: 'default', name: 'Mặc định (Chuẩn Showroom)', desc: 'Tông trắng – đỏ MINI GT chuẩn, Bé Bot nguyên bản, không hiệu ứng rơi.', colors: ['#ffffff', '#e10600', '#0b132b'], botHint: 'Bé Bot gốc' },
    { key: 'christmas', name: 'Merry Christmas (Giáng Sinh)', desc: 'Xanh thông – đỏ ấm – tuyết rơi nhẹ, Bé Bot đội mũ Noel & râu trắng.', colors: ['#14532d', '#dc2626', '#f8fafc'], botHint: 'Mũ Noel + Râu' },
    { key: 'tet', name: 'Tết Nguyên Đán (Việt Nam)', desc: 'Đỏ – vàng kim, hoa mai & bánh chưng, Bé Bot mặc áo Tết khăn đóng.', colors: ['#b91c1c', '#facc15', '#fef2f2'], botHint: 'Áo Tết + Hoa mai' },
    { key: 'f1_racing', name: 'F1 Grand Prix (Đường đua)', desc: 'Carbon đen – đỏ tốc độ – cờ caro, Bé Bot đội mũ bảo hiểm F1.', colors: ['#0f172a', '#e10600', '#f1f5f9'], botHint: 'Mũ đua F1' },
    { key: 'halloween', name: 'Halloween (Skeleton Edition)', desc: 'Đen – cam bí ngô – tím, Bé Bot đội mũ phù thủy.', colors: ['#18181b', '#f97316', '#7e22ce'], botHint: 'Mũ phù thủy' },
    { key: 'black_friday', name: 'Black Friday (Siêu Sale)', desc: 'Đen tuyền – vàng nổi bật, Bé Bot đeo kính râm & thẻ Sale.', colors: ['#09090b', '#eab308', '#fef08a'], botHint: 'Kính râm + Sale' }
  ];

  let adminAppearanceState = {
    store_theme_config: { theme_key: 'default', enable_effects: false, theme_chatbot: true },
    store_menu_config: { layout_preset: 'classic_showroom', items: [], hero_banner: {} },
    hero_banners_config: { autoplay_seconds: 6, slides: [] }
  };
  let hbEditingSlideIdx = -1;
  let hbEditorSubTab = 'content'; // 'content' | 'visual' | 'items'
  let hbPreviewDevice = 'desktop'; // 'desktop' | 'mobile'
  let hbPreviewExpanded = true;

  const HB_LOGO_PRESETS = [
    { label: 'LBWK Crest', url: 'image/logoherobanner/logolbwk2.png', height: 62, rot: 5, effect: 'glow', style: 'clean' },
    { label: 'LBWK S15', url: 'image/logoherobanner/logolbwks15.webp', height: 36, rot: -3, effect: 'float', style: 'pill' },
    { label: 'F1 Formula 1', url: 'image/logoherobanner/logoformula1.jpg', height: 36, rot: 0, effect: 'pulse', style: 'pill' },
    { label: 'Rexy #80', url: 'image/logoherobanner/logorexy.png', height: 54, rot: -7, effect: 'float', style: 'clean' },
    { label: 'Roxy #77', url: 'image/logoherobanner/logoroxy.png', height: 54, rot: 7, effect: 'float', style: 'clean' },
    { label: 'Skeleton #77', url: 'image/logoherobanner/logoskeleton.png', height: 50, rot: -5, effect: 'glow', style: 'clean' }
  ];

  function hbDefaultLogoStyleForUrl(u) {
    const low = String(u || '').toLowerCase();
    return (/\.(jpe?g)(\?|$)/.test(low) || low.includes('logolbwks15')) ? 'pill' : 'clean';
  }

  async function loadStoreAppearance() {
    if (!isCurrentSuperAdmin()) return;
    try {
      const res = await api.get('/api/admin/settings/appearance');
      if (!res?.success || !res.data) return;
      adminAppearanceState = {
        store_theme_config: res.data.store_theme_config || { theme_key: 'default', enable_effects: false, theme_chatbot: true },
        store_menu_config: res.data.store_menu_config || { layout_preset: 'classic_showroom', items: [], hero_banner: {} },
        hero_banners_config: res.data.hero_banners_config || { autoplay_seconds: 6, slides: [] }
      };
      if (!Array.isArray(cachedProducts) || cachedProducts.length === 0) {
        try {
          const pRes = await api.get('/api/admin/products?limit=200');
          if (pRes?.success && Array.isArray(pRes.data)) {
            cachedProducts = pRes.data;
          } else if (pRes?.success && Array.isArray(pRes.data?.items)) {
            cachedProducts = pRes.data.items;
          }
        } catch (_) {}
      }
      renderAdminAppearanceUI();
    } catch (err) {
      console.warn('Không thể tải Appearance CMS:', err.message);
    }
  }
  window.loadStoreAppearance = loadStoreAppearance;

  function renderAdminAppearanceUI() {
    const themeCfg = adminAppearanceState.store_theme_config || {};
    const activeKey = themeCfg.theme_key || 'default';
    const effToggle = document.getElementById('themeEnableEffectsToggle');
    const botToggle = document.getElementById('themeChatbotSyncToggle');
    if (effToggle) effToggle.checked = Boolean(themeCfg.enable_effects);
    if (botToggle) botToggle.checked = themeCfg.theme_chatbot !== false;

    const cardsMount = document.getElementById('adminThemeCardsGrid');
    if (cardsMount) {
      cardsMount.innerHTML = ADMIN_THEME_CATALOG.map(th => `
        <button type="button" class="admin-theme-card ${activeKey === th.key ? 'active' : ''}" data-theme-key="${th.key}" onclick="selectAdminThemeCard('${th.key}')">
          <div style="display:flex; justify-content:space-between; align-items:center; gap:6px; margin-bottom:6px;">
            <div class="theme-swatch-row">${th.colors.map(c => `<span class="theme-swatch-dot" style="background:${c};"></span>`).join('')}</div>
            <span style="font-size:10.5px; font-weight:700; color:#0284c7; background:#eff6ff; padding:2px 7px; border-radius:99px;">${escapeHtml(th.botHint)}</span>
          </div>
          <div style="font-weight:800; font-size:13px; margin-bottom:3px;">${escapeHtml(th.name)}</div>
          <div style="font-size:11.5px; color:#64748b; line-height:1.4;">${escapeHtml(th.desc)}</div>
        </button>
      `).join('');
    }

    const menuCfg = adminAppearanceState.store_menu_config || {};
    const preset = menuCfg.layout_preset || 'classic_showroom';
    document.querySelectorAll('#adminLayoutPresetsGrid .layout-preset-card').forEach(btn => {
      btn.classList.toggle('active', btn.dataset.preset === preset);
    });
    const hb = menuCfg.hero_banner || {};
    const setV = (id, v) => { const el = document.getElementById(id); if (el) el.value = v || ''; };
    setV('cmsHeroTitle', hb.title);
    setV('cmsHeroSubtitle', hb.subtitle);
    setV('cmsHeroImageUrl', hb.image_url);
    setV('cmsHeroCtaLabel', hb.cta_label);
    setV('cmsHeroCtaLink', hb.cta_link);
    renderCmsMenuItems();
    renderAdminHeroBannerList();
  }

  /* ================= HERO BANNER MANAGER (ADMIN) ================= */
  function ensureHeroBannersState() {
    if (!adminAppearanceState.hero_banners_config || typeof adminAppearanceState.hero_banners_config !== 'object') {
      adminAppearanceState.hero_banners_config = { autoplay_seconds: 6, slides: [] };
    }
    if (!Array.isArray(adminAppearanceState.hero_banners_config.slides)) {
      adminAppearanceState.hero_banners_config.slides = [];
    }
    return adminAppearanceState.hero_banners_config;
  }

  function getHbProductList() {
    return Array.isArray(cachedProducts) ? cachedProducts : [];
  }

  function formatHbProductLabel(p) {
    if (!p) return '';
    const pid = p.ProductId ?? p.id;
    const sku = p.Sku ?? p.sku ?? '';
    const name = p.Name ?? p.name ?? '';
    return `#${pid} | ${sku ? sku + ' — ' : ''}${name}`;
  }

  function findHbProductById(id) {
    const num = parseInt(id, 10);
    if (!num) return null;
    return getHbProductList().find(p => Number(p.ProductId ?? p.id) === num) || null;
  }

  function buildHbProductDatalistHtml(listId = 'hbProductSearchList') {
    const opts = getHbProductList().map(p => {
      const lbl = formatHbProductLabel(p);
      return `<option value="${escapeHtml(lbl)}"></option>`;
    }).join('');
    return `<datalist id="${listId}">${opts}</datalist>`;
  }

  function parseHbProductIdFromInput(raw) {
    const s = String(raw || '').trim();
    if (!s) return { id: 0, sku: '' };
    const idMatch = s.match(/^#(\d+)\s*\|/);
    if (idMatch) {
      const p = findHbProductById(idMatch[1]);
      return { id: parseInt(idMatch[1], 10), sku: p ? String(p.Sku ?? p.sku ?? '') : '' };
    }
    if (/^\d+$/.test(s)) {
      const p = findHbProductById(s);
      return { id: parseInt(s, 10), sku: p ? String(p.Sku ?? p.sku ?? '') : '' };
    }
    const low = s.toLowerCase();
    const found = getHbProductList().find(p =>
      String(p.Sku ?? p.sku ?? '').toLowerCase() === low ||
      String(p.Name ?? p.name ?? '').toLowerCase().includes(low)
    );
    return found ? { id: Number(found.ProductId ?? found.id), sku: String(found.Sku ?? found.sku ?? '') } : { id: 0, sku: '' };
  }

  function hbTypeLabel(t) {
    if (t === 'spotlight') return 'Spotlight';
    if (t === 'collection') return 'Collection';
    return 'Hotspot';
  }

  function updateHeroAutoplaySeconds(val) {
    const cfg = ensureHeroBannersState();
    const n = Number(val);
    cfg.autoplay_seconds = Number.isFinite(n) ? Math.max(0, Math.min(60, Math.round(n))) : 6;
    const el = document.getElementById('hbAutoplaySeconds');
    if (el) el.value = String(cfg.autoplay_seconds);
  }
  window.updateHeroAutoplaySeconds = updateHeroAutoplaySeconds;

  function renderAdminHeroBannerList() {
    const cfg = ensureHeroBannersState();
    const autoEl = document.getElementById('hbAutoplaySeconds');
    if (autoEl) autoEl.value = String(cfg.autoplay_seconds ?? 6);
    const listEl = document.getElementById('hbSlidesList');
    if (!listEl) return;
    const slides = cfg.slides;
    if (!slides.length) {
      listEl.innerHTML = '<div style="font-size:12px; color:#64748b; padding:8px;">Chưa có slide nào. Nhấn "+ Thêm Slide" hoặc "Khôi phục mặc định".</div>';
      const panel = document.getElementById('hbEditorPanel');
      if (panel) panel.style.display = 'none';
      return;
    }
    listEl.innerHTML = slides.map((s, idx) => {
      const thumbRaw = s.type === 'hotspot' ? (s.image_url || 'image/hero-banner.jpg') : (s.bg_image || 'image/hero-banner.jpg');
      const logoCnt = Array.isArray(s.logos) ? s.logos.length : 0;
      const itemCnt = s.type === 'hotspot'
        ? `${(Array.isArray(s.hotspots) ? s.hotspots.length : 0)} điểm +`
        : (s.type === 'collection' ? `${(Array.isArray(s.product_ids) ? s.product_ids.length : 0)} xe` : (s.product_id ? `SP #${s.product_id}` : 'Chưa gắn SP'));
      return `
      <div class="hb-slide-row ${idx === hbEditingSlideIdx ? 'is-editing' : ''} ${s.enabled === false ? 'is-disabled' : ''}">
        <img class="hb-slide-thumb" src="${escapeHtml(resolveAdminImageUrl(thumbRaw))}" alt="thumb" onerror="this.onerror=null; this.src='../image/hero-banner.jpg';">
        <div class="hb-slide-meta">
          <div class="hb-slide-name" title="${escapeHtml(s.name || '')}">${idx + 1}. ${escapeHtml(s.name || s.title || `Slide ${idx + 1}`)}</div>
          <div class="hb-slide-sub">${itemCnt}${logoCnt ? ` • ${logoCnt} logo` : ''}</div>
        </div>
        <span class="hb-type-tag">${hbTypeLabel(s.type)}</span>
        <label style="display:inline-flex; align-items:center; gap:4px; font-size:11.5px; cursor:pointer; white-space:nowrap;">
          <input type="checkbox" ${s.enabled !== false ? 'checked' : ''} onchange="toggleHeroBannerSlide(${idx}, this.checked)"> Bật
        </label>
        <div class="hb-row-actions">
          <button type="button" class="btn-admin btn-admin-outline hb-btn-xs" ${idx === 0 ? 'disabled' : ''} onclick="moveHeroBannerSlide(${idx}, -1)" title="Lên">↑</button>
          <button type="button" class="btn-admin btn-admin-outline hb-btn-xs" ${idx === slides.length - 1 ? 'disabled' : ''} onclick="moveHeroBannerSlide(${idx}, 1)" title="Xuống">↓</button>
          <button type="button" class="btn-admin btn-admin-outline hb-btn-xs" onclick="duplicateHeroBannerSlide(${idx})" title="Nhân bản slide">Nhân bản</button>
          <button type="button" class="btn-admin btn-admin-outline hb-btn-xs" onclick="openHeroSlideEditor(${idx})">Sửa</button>
          <button type="button" class="btn-admin btn-admin-outline hb-btn-xs" style="color:#dc2626;" onclick="deleteHeroBannerSlide(${idx})">Xóa</button>
        </div>
      </div>
    `;
    }).join('');

    if (hbEditingSlideIdx >= 0 && hbEditingSlideIdx < slides.length) {
      renderHeroSlideEditorPanel(hbEditingSlideIdx);
    } else {
      const panel = document.getElementById('hbEditorPanel');
      if (panel) panel.style.display = 'none';
    }
  }

  function addHeroBannerSlide() {
    const cfg = ensureHeroBannersState();
    if (cfg.slides.length >= 12) {
      adminToast('Tối đa 12 slide Hero Banner.', 'warning');
      return;
    }
    cfg.slides.push({
      id: `slide_${Date.now()}`,
      name: `Slide ${cfg.slides.length + 1} mới`,
      type: 'hotspot',
      enabled: true,
      image_url: 'image/hero-banner.jpg',
      image_fit: 'contain',
      image_scale: 100,
      link_url: '',
      hotspots: []
    });
    hbEditingSlideIdx = cfg.slides.length - 1;
    renderAdminHeroBannerList();
  }
  window.addHeroBannerSlide = addHeroBannerSlide;

  function toggleHeroBannerSlide(idx, enabled) {
    const s = ensureHeroBannersState().slides[idx];
    if (!s) return;
    s.enabled = Boolean(enabled);
    renderAdminHeroBannerList();
  }
  window.toggleHeroBannerSlide = toggleHeroBannerSlide;

  function moveHeroBannerSlide(idx, delta) {
    const slides = ensureHeroBannersState().slides;
    const to = idx + delta;
    if (to < 0 || to >= slides.length) return;
    const [m] = slides.splice(idx, 1);
    slides.splice(to, 0, m);
    if (hbEditingSlideIdx === idx) hbEditingSlideIdx = to;
    else if (hbEditingSlideIdx === to) hbEditingSlideIdx = idx;
    renderAdminHeroBannerList();
  }
  window.moveHeroBannerSlide = moveHeroBannerSlide;

  function deleteHeroBannerSlide(idx) {
    const slides = ensureHeroBannersState().slides;
    if (!slides[idx]) return;
    slides.splice(idx, 1);
    if (hbEditingSlideIdx === idx) hbEditingSlideIdx = -1;
    else if (hbEditingSlideIdx > idx) hbEditingSlideIdx -= 1;
    renderAdminHeroBannerList();
  }
  window.deleteHeroBannerSlide = deleteHeroBannerSlide;

  function duplicateHeroBannerSlide(idx) {
    const cfg = ensureHeroBannersState();
    const src = cfg.slides[idx];
    if (!src) return;
    if (cfg.slides.length >= 12) {
      adminToast('Tối đa 12 slide Hero Banner.', 'warning');
      return;
    }
    const clone = JSON.parse(JSON.stringify(src));
    clone.id = `slide_${Date.now()}`;
    clone.name = `${src.name || 'Slide'} (Bản sao)`;
    cfg.slides.splice(idx + 1, 0, clone);
    hbEditingSlideIdx = idx + 1;
    renderAdminHeroBannerList();
  }
  window.duplicateHeroBannerSlide = duplicateHeroBannerSlide;

  function setHbEditorSubTab(tab) {
    hbEditorSubTab = ['content', 'visual', 'items'].includes(tab) ? tab : 'content';
    if (hbEditingSlideIdx >= 0) renderHeroSlideEditorPanel(hbEditingSlideIdx);
  }
  window.setHbEditorSubTab = setHbEditorSubTab;

  function setHbPreviewDevice(dev) {
    hbPreviewDevice = dev === 'mobile' ? 'mobile' : 'desktop';
    if (hbEditingSlideIdx >= 0) renderHeroLivePreview(hbEditingSlideIdx);
  }
  window.setHbPreviewDevice = setHbPreviewDevice;

  function toggleHbPreviewExpand() {
    hbPreviewExpanded = !hbPreviewExpanded;
    const lay = document.querySelector('#hbEditorPanel .hb-editor-layout');
    if (lay) lay.classList.toggle('is-preview-expanded', hbPreviewExpanded);
    if (hbEditingSlideIdx >= 0) renderHeroLivePreview(hbEditingSlideIdx);
  }
  window.toggleHbPreviewExpand = toggleHbPreviewExpand;

  function addHbLogoToSlide(idx, url, height = 48, extra = {}) {
    const s = ensureHeroBannersState().slides[idx];
    if (!s || !url) return;
    if (!Array.isArray(s.logos)) s.logos = [];
    if (s.logos.length >= 6) {
      adminToast('Tối đa 6 logo trên 1 slide.', 'warning');
      return;
    }
    if (!s.logos.some(l => l.url === url)) {
      const nextX = Number.isFinite(Number(extra.x)) ? Number(extra.x) : Math.min(88, 16 + s.logos.length * 16);
      const nextY = Number.isFinite(Number(extra.y)) ? Number(extra.y) : 16;
      const styleKey = ['clean', 'pill', 'glass', 'multiply'].includes(String(extra.style || '')) ? String(extra.style) : hbDefaultLogoStyleForUrl(url);
      s.logos.push({
        url,
        mode: extra.mode === 'flow' ? 'flow' : 'free',
        x: Math.max(0, Math.min(100, Math.round(nextX * 10) / 10)),
        y: Math.max(0, Math.min(100, Math.round(nextY * 10) / 10)),
        height: Math.max(16, Math.min(320, parseInt(height, 10) || 48)),
        rot: Math.max(-45, Math.min(45, Math.round(Number(extra.rot) || 0))),
        effect: ['none', 'float', 'pulse', 'glow', 'tilt'].includes(String(extra.effect || '')) ? String(extra.effect) : 'float',
        style: styleKey
      });
    }
    renderHeroSlideEditorPanel(idx);
  }
  window.addHbLogoToSlide = addHbLogoToSlide;

  function addHbLogoFromUrlInput(idx) {
    const el = document.getElementById(`hbLogoUrlAdd_${idx}`);
    const url = String(el?.value || '').trim();
    if (!url) return;
    addHbLogoToSlide(idx, url, 48);
  }
  window.addHbLogoFromUrlInput = addHbLogoFromUrlInput;

  async function uploadHbNewLogo(idx, inputEl) {
    const file = inputEl?.files?.[0];
    if (!file) return;
    try {
      const base64 = await prepareImagePayloadForUpload(file, 800, 0.9);
      const res = await api.post('/api/admin/upload-product-image', { filename: `hblogo_${file.name}`, data: base64 });
      const url = res?.success && res.data?.url ? String(res.data.url).trim() : '';
      if (!url || url.startsWith('data:')) throw new Error(res?.message || 'Upload thất bại');
      addHbLogoToSlide(idx, url, 48);
      adminToast('Đã tải & gắn logo vào banner!', 'success');
    } catch (err) {
      adminToast('Lỗi tải logo: ' + err.message, 'error');
    } finally {
      inputEl.value = '';
    }
  }
  window.uploadHbNewLogo = uploadHbNewLogo;

  function updateHbLogoProp(idx, lIdx, prop, val, rerenderPanel = false) {
    const s = ensureHeroBannersState().slides[idx];
    const logo = s?.logos?.[lIdx];
    if (!logo) return;
    if (prop === 'mode') {
      logo.mode = val === 'flow' ? 'flow' : 'free';
      if (logo.mode === 'free') {
        if (!Number.isFinite(Number(logo.x))) logo.x = Math.min(88, 16 + lIdx * 16);
        if (!Number.isFinite(Number(logo.y))) logo.y = 16;
      }
    } else if (prop === 'x' || prop === 'y') {
      const n = Number(val);
      if (Number.isFinite(n)) logo[prop] = Math.max(0, Math.min(100, Math.round(n * 10) / 10));
    } else if (prop === 'height') {
      logo.height = Math.max(16, Math.min(320, parseInt(val, 10) || 44));
    } else if (prop === 'rot') {
      logo.rot = Math.max(-45, Math.min(45, Math.round(Number(val) || 0)));
    } else if (prop === 'effect') {
      logo.effect = ['none', 'float', 'pulse', 'glow', 'tilt'].includes(String(val)) ? String(val) : 'none';
    } else if (prop === 'style') {
      logo.style = ['clean', 'pill', 'glass', 'multiply'].includes(String(val)) ? String(val) : 'clean';
    }
    if (rerenderPanel) renderHeroSlideEditorPanel(idx);
    else renderHeroLivePreview(idx);
  }
  window.updateHbLogoProp = updateHbLogoProp;

  function snapHbLogoPos(idx, lIdx, x, y) {
    const s = ensureHeroBannersState().slides[idx];
    const logo = s?.logos?.[lIdx];
    if (!logo) return;
    logo.mode = 'free';
    logo.x = Math.max(0, Math.min(100, Math.round(Number(x) * 10) / 10));
    logo.y = Math.max(0, Math.min(100, Math.round(Number(y) * 10) / 10));
    const xInp = document.getElementById(`hbLogoX_${idx}_${lIdx}`);
    const yInp = document.getElementById(`hbLogoY_${idx}_${lIdx}`);
    if (xInp) xInp.value = String(logo.x);
    if (yInp) yInp.value = String(logo.y);
    renderHeroLivePreview(idx);
  }
  window.snapHbLogoPos = snapHbLogoPos;

  function updateHbLogoHeight(idx, lIdx, val) {
    updateHbLogoProp(idx, lIdx, 'height', val, false);
  }
  window.updateHbLogoHeight = updateHbLogoHeight;

  let _hbPreviewResizeObs = null;

  function syncHbPreviewScale() {
    const viewport = document.querySelector('#hbLivePreviewMount .hb-preview-viewport');
    const stage = viewport?.querySelector('.hb-pv-real-stage');
    if (!viewport || !stage) return;
    const isMob = stage.classList.contains('is-mob');
    const baseW = isMob ? 390 : 1360;
    const vw = viewport.clientWidth || baseW;
    stage.style.transform = `scale(${(vw / baseW).toFixed(4)})`;
  }

  function bindHbLogoDragging(idx) {
    const mount = document.getElementById('hbLivePreviewMount');
    const dragBox = mount?.querySelector('.hb-pv-stage-inner') || mount?.querySelector('.hb-preview-viewport');
    const s = ensureHeroBannersState().slides[idx];
    if (!dragBox || !s || !Array.isArray(s.logos)) return;
    dragBox.querySelectorAll('.hb-pv-free-logo').forEach(el => {
      el.addEventListener('pointerdown', (ev) => {
        if (ev.target.closest('.hb-pv-logo-del')) return;
        ev.preventDefault();
        ev.stopPropagation();
        const li = parseInt(el.dataset.hbLogoIdx, 10);
        const logo = s.logos[li];
        if (!logo) return;
        el.classList.add('is-dragging');
        el.setPointerCapture?.(ev.pointerId);
        const coordEl = el.querySelector('.hb-pv-logo-coords');
        const onMove = (mEv) => {
          const rect = dragBox.getBoundingClientRect();
          if (!rect.width || !rect.height) return;
          const x = Math.max(0, Math.min(100, Math.round(((mEv.clientX - rect.left) / rect.width) * 1000) / 10));
          const y = Math.max(0, Math.min(100, Math.round(((mEv.clientY - rect.top) / rect.height) * 1000) / 10));
          logo.x = x;
          logo.y = y;
          logo.mode = 'free';
          el.style.left = `${x}%`;
          el.style.top = `${y}%`;
          if (coordEl) coordEl.textContent = `${x}% • ${y}%`;
          const xInp = document.getElementById(`hbLogoX_${idx}_${li}`);
          const yInp = document.getElementById(`hbLogoY_${idx}_${li}`);
          if (xInp) xInp.value = String(x);
          if (yInp) yInp.value = String(y);
        };
        const onUp = () => {
          el.classList.remove('is-dragging');
          window.removeEventListener('pointermove', onMove);
          window.removeEventListener('pointerup', onUp);
        };
        window.addEventListener('pointermove', onMove);
        window.addEventListener('pointerup', onUp);
      });
    });
  }

  function applyDefaultHeroLogosAndEffects() {
    const cfg = ensureHeroBannersState();
    let updatedCount = 0;
    cfg.slides.forEach(sl => {
      if (!sl || sl.type === 'hotspot') return;
      const idLow = String(sl.id || '').toLowerCase();
      const nameLow = String(sl.name || sl.title || '').toLowerCase();
      if (sl.type === 'spotlight' && (idLow.includes('s15') || sl.theme_style === 'lbwk' || nameLow.includes('silvia') || nameLow.includes('lbwk'))) {
        sl.logos = [
          { url: 'image/logoherobanner/logolbwk2.png', mode: 'free', x: 93, y: 16, height: 62, rot: 5, effect: 'glow', style: 'clean' },
          { url: 'image/logoherobanner/logolbwks15.webp', mode: 'free', x: 52, y: 13, height: 36, rot: -3, effect: 'float', style: 'pill' }
        ];
        updatedCount += 1;
      } else if (sl.type === 'spotlight' && (idLow.includes('f1') || sl.theme_style === 'f1' || nameLow.includes('red bull') || nameLow.includes('formula'))) {
        sl.logos = [
          { url: 'image/logoherobanner/logoformula1.jpg', mode: 'free', x: 90, y: 14, height: 36, rot: 0, effect: 'pulse', style: 'pill' }
        ];
        updatedCount += 1;
      } else if (sl.type === 'collection' && (idLow.includes('ao') || nameLow.includes('rexy') || nameLow.includes('roxy') || nameLow.includes('ao racing'))) {
        sl.logos = [
          { url: 'image/logoherobanner/logorexy.png', mode: 'free', x: 34, y: 14, height: 54, rot: -7, effect: 'float', style: 'clean' },
          { url: 'image/logoherobanner/logoroxy.png', mode: 'free', x: 94, y: 13, height: 54, rot: 7, effect: 'float', style: 'clean' },
          { url: 'image/logoherobanner/logoskeleton.png', mode: 'free', x: 34, y: 87, height: 50, rot: -5, effect: 'glow', style: 'clean' }
        ];
        updatedCount += 1;
      }
    });
    renderAdminHeroBannerList();
    adminToast(
      updatedCount > 0
        ? `Đã gắn bộ 6 logo & hiệu ứng mẫu cho ${updatedCount} slide (giữ nguyên dấu + Slide 1). Nhớ bấm "Lưu Banner"!`
        : 'Không tìm thấy Slide 2/3/4 phù hợp. Bạn có thể bấm từng chip logo trong trình sửa slide.',
      updatedCount > 0 ? 'success' : 'info'
    );
  }
  window.applyDefaultHeroLogosAndEffects = applyDefaultHeroLogosAndEffects;

  function removeHbLogo(idx, lIdx) {
    const s = ensureHeroBannersState().slides[idx];
    if (!s?.logos) return;
    s.logos.splice(lIdx, 1);
    renderHeroSlideEditorPanel(idx);
  }
  window.removeHbLogo = removeHbLogo;

  function openHeroSlideEditor(idx) {
    hbEditingSlideIdx = (hbEditingSlideIdx === idx) ? -1 : idx;
    renderAdminHeroBannerList();
  }
  window.openHeroSlideEditor = openHeroSlideEditor;

  function closeHeroSlideEditor() {
    hbEditingSlideIdx = -1;
    renderAdminHeroBannerList();
  }
  window.closeHeroSlideEditor = closeHeroSlideEditor;

  function changeHeroSlideType(idx, nextType) {
    const slides = ensureHeroBannersState().slides;
    const old = slides[idx];
    if (!old) return;
    const t = ['hotspot', 'spotlight', 'collection'].includes(nextType) ? nextType : 'hotspot';
    const base = { id: old.id || `slide_${Date.now()}`, name: old.name || `Slide ${idx + 1}`, type: t, enabled: old.enabled !== false };
    if (t === 'hotspot') {
      slides[idx] = { ...base, image_url: old.image_url || old.bg_image || 'image/hero-banner.jpg', image_fit: 'contain', image_scale: 100, link_url: '', hotspots: Array.isArray(old.hotspots) ? old.hotspots : [] };
    } else if (t === 'spotlight') {
      slides[idx] = {
        ...base, theme_style: old.theme_style === 'f1' ? 'f1' : 'lbwk',
        bg_image: old.bg_image || old.image_url || 'image/s15_lbwk_live.jpg', bg_fit: 'cover', overlay_opacity: 72,
        product_id: old.product_id || 0, product_image: old.product_image || '', product_scale: 100, product_fit: 'contain',
        badge: old.badge || '', title: old.title || '', desc: old.desc || '',
        btn1_label: old.btn1_label || 'Mua ngay ➔', btn1_action: old.btn1_action || 'buy_product', btn1_value: String(old.btn1_value || ''),
        btn2_label: old.btn2_label || 'Xem chi tiết', btn2_action: old.btn2_action || 'open_product', btn2_value: String(old.btn2_value || '')
      };
    } else {
      slides[idx] = {
        ...base, bg_image: old.bg_image || old.image_url || 'image/roxy_rexy_minigt.webp', bg_fit: 'cover', overlay_opacity: 72,
        poster_image: old.poster_image || '', art_image: old.art_image || '',
        product_ids: Array.isArray(old.product_ids) ? old.product_ids.slice(0, 3) : [],
        product_scale: 100, badge: old.badge || '', title: old.title || '', desc: old.desc || '',
        btn1_label: old.btn1_label || 'Xem bộ sưu tập ➔', btn1_action: old.btn1_action || 'scroll_section', btn1_value: String(old.btn1_value || 'catalog'),
        btn2_label: old.btn2_label || 'Lọc danh mục', btn2_action: old.btn2_action || 'filter_tag', btn2_value: String(old.btn2_value || '')
      };
    }
    renderAdminHeroBannerList();
  }
  window.changeHeroSlideType = changeHeroSlideType;

  function updateHbField(idx, field, val, rerender = false) {
    const s = ensureHeroBannersState().slides[idx];
    if (!s) return;
    s[field] = val;
    if (rerender) {
      renderHeroSlideEditorPanel(idx);
      return;
    }
    if (field === 'name') {
      const nameEl = document.querySelectorAll('#hbSlidesList .hb-slide-name')[idx];
      if (nameEl) nameEl.textContent = `${idx + 1}. ${val}`;
    }
    renderHeroLivePreview(idx);
  }
  window.updateHbField = updateHbField;

  function updateHbRangePair(idx, field, val, min, max, rangeId, numId) {
    const n = Number(val);
    const clamped = Number.isFinite(n) ? Math.max(min, Math.min(max, Math.round(n))) : min;
    updateHbField(idx, field, clamped, false);
    const r = document.getElementById(rangeId);
    const num = document.getElementById(numId);
    if (r) r.value = String(clamped);
    if (num) num.value = String(clamped);
    if (field === 'image_scale') {
      const img = document.querySelector('#hbHotspotStage img');
      if (img) img.style.transform = `scale(${(clamped / 100).toFixed(2)})`;
    }
    renderHeroLivePreview(idx);
  }
  window.updateHbRangePair = updateHbRangePair;

  async function uploadHbImageField(idx, field, inputEl) {
    const file = inputEl?.files?.[0];
    if (!file) return;
    try {
      const base64 = await prepareImagePayloadForUpload(file, 1600, 0.88);
      const res = await api.post('/api/admin/upload-product-image', { filename: `hb_${file.name}`, data: base64 });
      const url = res?.success && res.data?.url ? String(res.data.url).trim() : '';
      if (!url || url.startsWith('data:')) throw new Error(res?.message || 'Upload thất bại');
      updateHbField(idx, field, url, true);
      adminToast('Đã tải ảnh banner thành công!', 'success');
    } catch (err) {
      adminToast('Lỗi tải ảnh: ' + err.message, 'error');
    } finally {
      inputEl.value = '';
    }
  }
  window.uploadHbImageField = uploadHbImageField;

  function hbActionOptionsHtml(selected) {
    const opts = [
      ['open_product', 'Mở chi tiết xe'],
      ['buy_product', 'Mua ngay / Đặt cọc'],
      ['filter_tag', 'Lọc danh mục (slug/tag)'],
      ['scroll_section', 'Cuộn tới khu vực (id)'],
      ['url', 'Mở đường dẫn URL']
    ];
    return opts.map(([k, lbl]) => `<option value="${k}" ${selected === k ? 'selected' : ''}>${lbl}</option>`).join('');
  }

  function renderHbTwoButtonsHtml(s, idx) {
    return `
      <div class="hb-grid-2">
        <div class="hb-field">
          <label>Nút 1 (Chữ / Hành động / Giá trị)</label>
          <input type="text" class="form-control" style="margin-bottom:4px;" value="${escapeHtml(s.btn1_label || '')}" placeholder="Nhãn nút 1" oninput="updateHbField(${idx}, 'btn1_label', this.value)">
          <div class="hb-inline-row">
            <select class="form-control" onchange="updateHbField(${idx}, 'btn1_action', this.value)">${hbActionOptionsHtml(s.btn1_action)}</select>
            <input type="text" class="form-control" value="${escapeHtml(s.btn1_value || '')}" placeholder="ID xe / tag / #id / URL" oninput="updateHbField(${idx}, 'btn1_value', this.value)">
          </div>
        </div>
        <div class="hb-field">
          <label>Nút 2 (Chữ / Hành động / Giá trị)</label>
          <input type="text" class="form-control" style="margin-bottom:4px;" value="${escapeHtml(s.btn2_label || '')}" placeholder="Nhãn nút 2" oninput="updateHbField(${idx}, 'btn2_label', this.value)">
          <div class="hb-inline-row">
            <select class="form-control" onchange="updateHbField(${idx}, 'btn2_action', this.value)">${hbActionOptionsHtml(s.btn2_action)}</select>
            <input type="text" class="form-control" value="${escapeHtml(s.btn2_value || '')}" placeholder="ID xe / tag / #id / URL" oninput="updateHbField(${idx}, 'btn2_value', this.value)">
          </div>
        </div>
      </div>
    `;
  }

  function getHbProductPrices(p) {
    if (!p) return null;
    const baseBox = Number(p.priceBox ?? p.PriceBox ?? p.price ?? p.Price ?? 0) || 0;
    const baseCard = Number(p.priceCard ?? p.PriceCard ?? 0) || baseBox;
    const disc = Math.max(0, Math.min(90, Number(p.discountPercent ?? p.DiscountPercent ?? 0) || 0));
    const applyDisc = (v) => (disc > 0 && v > 0) ? Math.round((v * (100 - disc) / 100) / 1000) * 1000 : v;
    const finalBox = Number(p.finalPriceBox ?? p.FinalPriceBox) || applyDisc(baseBox);
    const finalCard = Number(p.finalPriceCard ?? p.FinalPriceCard) || applyDisc(baseCard);
    return { finalBox, finalCard, disc };
  }

  function renderHeroLivePreview(idx) {
    const mount = document.getElementById('hbLivePreviewMount');
    const s = ensureHeroBannersState().slides[idx];
    if (!mount || !s) return;
    const isMob = hbPreviewDevice === 'mobile';
    const logosArr = Array.isArray(s.logos) ? s.logos : [];
    const logoPos = s.logo_position || (s.type === 'hotspot' ? 'top_left' : 'above_title');
    const allowedFx = ['float', 'pulse', 'glow', 'tilt'];
    const allowedStyles = ['clean', 'pill', 'glass', 'multiply'];
    const flowLogos = [];
    const freeLogos = [];
    logosArr.forEach((l, li) => {
      if (!l || !l.url) return;
      const hPx = Math.max(16, Math.min(320, parseInt(l.height, 10) || 44));
      const rot = Math.max(-45, Math.min(45, Math.round(Number(l.rot) || 0)));
      const fx = allowedFx.includes(String(l.effect || '')) ? ` hb-fx-${l.effect}` : '';
      const styleKey = allowedStyles.includes(String(l.style || '')) ? String(l.style) : hbDefaultLogoStyleForUrl(l.url);
      const hasCoords = l.x !== undefined || l.y !== undefined;
      const isFree = l.mode === 'free' || (l.mode !== 'flow' && hasCoords);
      const src = resolveAdminImageUrl(l.url);
      if (isFree) {
        const x = Math.max(0, Math.min(100, Number.isFinite(Number(l.x)) ? Number(l.x) : Math.min(92, 14 + li * 14)));
        const y = Math.max(0, Math.min(100, Number.isFinite(Number(l.y)) ? Number(l.y) : 16));
        freeLogos.push(`<div class="hb-pv-free-logo hb-style-${styleKey}" data-hb-logo-idx="${li}" style="left:${x}%; top:${y}%; --hb-logo-rot:${rot}deg;" title="Kéo thả để di chuyển logo"><img src="${escapeHtml(src)}" class="${fx.trim()}" style="height:${hPx}px;" onerror="this.parentElement.style.display='none'"><button type="button" class="hb-pv-logo-del" onclick="event.stopPropagation(); removeHbLogo(${idx}, ${li})" title="Xóa logo">×</button><span class="hb-pv-logo-coords">${x}% • ${y}%</span></div>`);
      } else {
        flowLogos.push(`<span class="hb-pv-flow-logo hb-style-${styleKey}"><img src="${escapeHtml(src)}" class="${fx.trim()}" style="height:${hPx}px;${rot ? ` transform:rotate(${rot}deg);` : ''}" onerror="this.parentElement.style.display='none'"></span>`);
      }
    });
    const logosHtml = flowLogos.length ? `<div class="hb-pv-logos ${logoPos === 'top_left' ? 'is-abs-tl' : (logoPos === 'top_right' ? 'is-abs-tr' : '')}">${flowLogos.join('')}</div>` : '';
    const freeLogosHtml = freeLogos.join('');
    const isLightText = s.text_theme === 'light';
    const ovAlpha = Math.max(0, Math.min(95, Number(s.overlay_opacity ?? 72))) / 100;
    const ovColor = isLightText ? `15,23,42` : `255,255,255`;
    const titleCol = isLightText ? '#ffffff' : '#0f172a';
    const descCol = isLightText ? '#e2e8f0' : '#475569';
    const accent = /^#[0-9a-fA-F]{3,8}$/.test(String(s.accent_color || '')) ? s.accent_color : '#e10600';

    let inner = '';
    if (s.type === 'hotspot') {
      const imgSrc = resolveAdminImageUrl(s.image_url || 'image/hero-banner.jpg');
      const sc = Math.max(50, Math.min(130, Number(s.image_scale) || 100)) / 100;
      const pins = (Array.isArray(s.hotspots) ? s.hotspots : []).map(() => `<span style="position:absolute; transform:translate(-50%,-50%); width:28px; height:28px; border-radius:50%; background:#e10600; color:#fff; font-size:16px; font-weight:800; display:flex; align-items:center; justify-content:center; border:2px solid #fff;">+</span>`);
      const pinsPositioned = (Array.isArray(s.hotspots) ? s.hotspots : []).map((h) => `<span style="position:absolute; left:${h.x}%; top:${h.y}%; transform:translate(-50%,-50%); width:${isMob ? 20 : 30}px; height:${isMob ? 20 : 30}px; border-radius:50%; background:#e10600; color:#fff; font-size:${isMob ? 11 : 17}px; font-weight:800; display:flex; align-items:center; justify-content:center; border:2px solid #fff;">+</span>`).join('');
      void pins;
      inner = `<div class="hb-pv-stage-inner" style="justify-content:center; padding:0; background:#fff;">${logosHtml}${freeLogosHtml}<div style="position:relative; display:inline-block; transform:scale(${sc.toFixed(2)}); max-width:100%; max-height:100%;"><img src="${escapeHtml(imgSrc)}" style="max-width:100%; max-height:${isMob ? 190 : 540}px; object-fit:${s.image_fit === 'cover' ? 'cover' : 'contain'}; display:block;" onerror="this.src='../image/hero-banner.jpg'">${pinsPositioned}</div></div>`;
    } else if (s.type === 'spotlight') {
      const bg = resolveAdminImageUrl(s.bg_image || 'image/s15_lbwk_live.jpg');
      const p = findHbProductById(s.product_id);
      const pr = getHbProductPrices(p);
      const pImgRaw = s.product_image || (p ? (p.image || p.imageUrl || p.ImageUrl) : 'image/hero-banner.jpg');
      const pSc = Math.max(60, Math.min(140, Number(s.product_scale) || 100)) / 100;
      const pillsHtml = pr ? `
        <div class="hb-pv-pack-pills">
          <span class="hb-pv-pack-pill is-box"><i class="fa-solid fa-cube"></i> <span>Bản Box: <strong>${formatVND(pr.finalBox)}</strong>${pr.disc > 0 ? ` <span style="color:#dc2626; font-weight:800;">(-${pr.disc}%)</span>` : ''}</span></span>
          <span class="hb-pv-pack-pill is-card"><i class="fa-solid fa-shield-halved"></i> <span>Bản Card: <strong>${formatVND(pr.finalCard)}</strong></span></span>
        </div>
      ` : '';
      const badgeCls = s.theme_style === 'f1' ? 'hb-pv-badge is-f1' : 'hb-pv-badge';
      inner = `
        <div class="hb-pv-bg" style="background-image:url('${escapeHtml(bg)}'); background-size:${s.bg_fit === 'contain' ? 'contain' : 'cover'}; background-position:${escapeHtml(s.bg_position || 'center right')};">
          <div class="hb-pv-overlay" style="background:linear-gradient(90deg, rgba(${ovColor},${ovAlpha.toFixed(2)}) 0%, rgba(${ovColor},${(ovAlpha * 0.72).toFixed(2)}) 58%, rgba(${ovColor},${(ovAlpha * 0.3).toFixed(2)}) 100%);"></div>
          <div class="hb-pv-stage-inner">
            ${logoPos === 'top_left' || logoPos === 'top_right' ? logosHtml : ''}
            ${freeLogosHtml}
            <div class="hb-pv-grid">
              <div>
                ${logoPos === 'above_title' ? logosHtml : ''}
                ${s.badge ? `<span class="${badgeCls}"><i class="fa-solid fa-shield-halved"></i> ${escapeHtml(s.badge)}</span>` : ''}
                <h5 class="hb-pv-title" style="color:${titleCol};">${escapeHtml(s.title || s.name || 'Tiêu đề banner')}</h5>
                <p class="hb-pv-desc" style="color:${descCol};">${escapeHtml(s.desc || '')}</p>
                ${pillsHtml}
                <div class="hb-pv-btns">
                  ${s.btn1_label ? `<span class="hb-pv-btn1" style="background:${escapeHtml(accent)};">${escapeHtml(s.btn1_label)}</span>` : ''}
                  ${s.btn2_label ? `<span class="hb-pv-btn2">${escapeHtml(s.btn2_label)}</span>` : ''}
                </div>
              </div>
              <div class="hb-pv-showcase"><div class="hb-pv-prod-frame"><img src="${escapeHtml(resolveAdminImageUrl(pImgRaw))}" style="transform:scale(${pSc.toFixed(2)}); object-fit:${s.product_fit === 'cover' ? 'cover' : 'contain'};" onerror="this.src='../image/hero-banner.jpg'"></div></div>
            </div>
          </div>
        </div>
      `;
    } else {
      const bg = resolveAdminImageUrl(s.bg_image || 'image/roxy_rexy_minigt.webp');
      const pSc = Math.max(60, Math.min(140, Number(s.product_scale) || 100)) / 100;
      const trio = (Array.isArray(s.product_ids) ? s.product_ids : []).slice(0, 3).map(pid => {
        const p = findHbProductById(pid);
        const im = p ? (p.image || p.imageUrl || p.ImageUrl || 'image/hero-banner.jpg') : 'image/hero-banner.jpg';
        const pName = p ? String(p.name || p.Name || '') : '';
        const sku = p ? String(p.sku || p.Sku || '') : `#${pid}`;
        const low = `${pName} ${sku}`.toLowerCase();
        const tint = low.includes('rexy') ? ' is-rexy' : (low.includes('roxy') ? ' is-roxy' : (low.includes('skeleton') || low.includes('ske') ? ' is-ske' : ''));
        const pr = getHbProductPrices(p);
        return `<div class="hb-pv-trio-item${tint}"><div class="hb-pv-trio-img-wrap"><img src="${escapeHtml(resolveAdminImageUrl(im))}" style="transform:scale(${pSc.toFixed(2)});" onerror="this.src='../image/hero-banner.jpg'"></div><span class="hb-pv-trio-badge">#${escapeHtml(sku)}</span><div class="hb-pv-trio-name">${escapeHtml(pName || sku)}</div>${pr ? `<div class="hb-pv-trio-prices"><span class="p-box">Box ${formatVND(pr.finalBox)}</span><span class="p-card">Card ${formatVND(pr.finalCard)}</span></div>` : ''}</div>`;
      }).join('');
      const posterHtml = s.poster_image ? `<div class="hb-pv-ao-poster"><img src="${escapeHtml(resolveAdminImageUrl(s.poster_image))}" onerror="this.parentElement.style.display='none'"></div>` : '';
      const artHtml = s.art_image ? `<div class="hb-pv-ao-art"><img src="${escapeHtml(resolveAdminImageUrl(s.art_image))}" onerror="this.parentElement.style.display='none'"></div>` : '';
      inner = `
        <div class="hb-pv-bg" style="background-image:url('${escapeHtml(bg)}'); background-size:${s.bg_fit === 'contain' ? 'contain' : 'cover'}; background-position:${escapeHtml(s.bg_position || 'center')};">
          <div class="hb-pv-overlay" style="background:linear-gradient(90deg, rgba(${ovColor},${ovAlpha.toFixed(2)}) 0%, rgba(${ovColor},${(ovAlpha * 0.72).toFixed(2)}) 58%, rgba(${ovColor},${(ovAlpha * 0.3).toFixed(2)}) 100%);"></div>
          <div class="hb-pv-stage-inner">
            ${logoPos === 'top_left' || logoPos === 'top_right' ? logosHtml : ''}
            ${freeLogosHtml}
            <div class="hb-pv-grid is-ao">
              <div>
                ${logoPos === 'above_title' ? logosHtml : ''}
                ${s.badge ? `<span class="hb-pv-badge is-ao"><i class="fa-solid fa-trophy"></i> ${escapeHtml(s.badge)}</span>` : ''}
                <h5 class="hb-pv-title" style="color:${titleCol};">${escapeHtml(s.title || s.name || 'Tiêu đề bộ sưu tập')}</h5>
                <p class="hb-pv-desc" style="color:${descCol};">${escapeHtml(s.desc || '')}</p>
                <div class="hb-pv-btns">
                  ${s.btn1_label ? `<span class="hb-pv-btn1" style="background:${escapeHtml(accent)};">${escapeHtml(s.btn1_label)}</span>` : ''}
                  ${s.btn2_label ? `<span class="hb-pv-btn2">${escapeHtml(s.btn2_label)}</span>` : ''}
                </div>
              </div>
              <div class="hb-pv-ao-split" style="${!posterHtml ? 'grid-template-columns:1fr;' : ''}">
                ${posterHtml}
                <div class="hb-pv-ao-stack">
                  ${artHtml}
                  <div class="hb-pv-trio">${trio || '<div style="font-size:14px; color:#64748b; grid-column:1/-1; text-align:center;">Chọn 2–3 xe</div>'}</div>
                </div>
              </div>
            </div>
          </div>
        </div>
      `;
    }

    const hintTxt = freeLogos.length
      ? 'Khung chuẩn <strong>1360×560</strong> đồng khớp 1:1 với Storefront. Kéo thả logo trực tiếp rồi bấm <strong>"Lưu Banner"</strong>.'
      : 'Thay đổi cập nhật tức thì theo đúng tỷ lệ <strong>1360×560</strong> của Storefront.';
    if (_hbPreviewResizeObs) {
      _hbPreviewResizeObs.disconnect();
      _hbPreviewResizeObs = null;
    }
    mount.innerHTML = `
      <div class="hb-preview-card">
        <div class="hb-preview-head">
          <span>Xem trước trực tiếp (1:1 • ${isMob ? '390×470' : '1360×560'})</span>
          <div style="display:flex; gap:6px; align-items:center;">
            <button type="button" class="admin-logo-orient-btn ${hbPreviewExpanded ? 'active' : ''}" onclick="toggleHbPreviewExpand()" title="Mở rộng khung để kéo thả logo toàn banner dễ hơn">${hbPreviewExpanded ? 'Thu gọn' : 'Phóng to kéo thả'}</button>
            <div class="admin-logo-orient-btns">
              <button type="button" class="admin-logo-orient-btn ${!isMob ? 'active' : ''}" onclick="setHbPreviewDevice('desktop')">Desktop</button>
              <button type="button" class="admin-logo-orient-btn ${isMob ? 'active' : ''}" onclick="setHbPreviewDevice('mobile')">Mobile</button>
            </div>
          </div>
        </div>
        <div class="hb-preview-viewport ${isMob ? 'is-mobile' : ''}">
          <div class="hb-pv-real-stage ${isMob ? 'is-mob' : ''}">${inner}</div>
        </div>
        <div class="hb-hint" style="margin-top:6px;">${hintTxt}</div>
      </div>
    `;
    syncHbPreviewScale();
    if (typeof ResizeObserver === 'function') {
      const vp = mount.querySelector('.hb-preview-viewport');
      if (vp) {
        _hbPreviewResizeObs = new ResizeObserver(syncHbPreviewScale);
        _hbPreviewResizeObs.observe(vp);
      }
    }
    bindHbLogoDragging(idx);
  }

  function renderHeroSlideEditorPanel(idx) {
    const panel = document.getElementById('hbEditorPanel');
    const s = ensureHeroBannersState().slides[idx];
    if (!panel || !s) return;
    panel.style.display = 'block';

    const logoArr = Array.isArray(s.logos) ? s.logos : [];
    const logoPickerHtml = `
      <div class="hb-field" style="margin-bottom:10px; padding:10px; background:#f8fafc; border:1px solid #e2e8f0; border-radius:8px;">
        <label>Logo hiển thị trên Hero Banner (tối đa 6 logo — kéo thả trực tiếp trên Preview)</label>
        <div class="hb-logo-presets">
          ${HB_LOGO_PRESETS.map(lp => `<button type="button" class="hb-logo-chip" onclick="addHbLogoToSlide(${idx}, '${lp.url}', ${lp.height}, { rot: ${lp.rot || 0}, effect: '${lp.effect || 'float'}', style: '${lp.style || 'clean'}' })"><img src="${escapeHtml(resolveAdminImageUrl(lp.url))}" alt="${escapeHtml(lp.label)}" onerror="this.style.display='none'"><span>+ ${escapeHtml(lp.label)}</span></button>`).join('')}
        </div>
        <div class="hb-inline-row">
          <input type="text" id="hbLogoUrlAdd_${idx}" class="form-control" placeholder="Hoặc dán URL logo khác...">
          <button type="button" class="btn-admin btn-admin-outline hb-btn-xs" style="white-space:nowrap;" onclick="addHbLogoFromUrlInput(${idx})">Thêm URL</button>
          <input type="file" accept="image/*" style="display:none;" id="hbLogoFileAdd_${idx}" onchange="uploadHbNewLogo(${idx}, this)">
          <button type="button" class="btn-admin btn-admin-outline hb-btn-xs" style="white-space:nowrap;" onclick="document.getElementById('hbLogoFileAdd_${idx}').click()">Tải logo</button>
        </div>
        ${logoArr.length ? `
          <div class="hb-attached-logos">
            ${logoArr.map((l, li) => {
              const hasCoords = l.x !== undefined || l.y !== undefined;
              const lMode = l.mode === 'free' ? 'free' : (l.mode === 'flow' ? 'flow' : (hasCoords ? 'free' : 'flow'));
              const lEff = ['none', 'float', 'pulse', 'glow', 'tilt'].includes(String(l.effect || '')) ? l.effect : 'none';
              const lStyle = ['clean', 'pill', 'glass', 'multiply'].includes(String(l.style || '')) ? l.style : hbDefaultLogoStyleForUrl(l.url);
              const lH = parseInt(l.height, 10) || 44;
              const lRot = Math.round(Number(l.rot) || 0);
              const lX = Number.isFinite(Number(l.x)) ? Number(l.x) : Math.min(92, 14 + li * 14);
              const lY = Number.isFinite(Number(l.y)) ? Number(l.y) : 16;
              return `
              <div class="hb-attached-logo-card">
                <div class="hb-attached-logo-top">
                  <img src="${escapeHtml(resolveAdminImageUrl(l.url))}" alt="logo" onerror="this.style.display='none'">
                  <select class="form-control" style="height:26px; font-size:11px; padding:2px 6px;" onchange="updateHbLogoProp(${idx}, ${li}, 'style', this.value)" title="Kiểu khung logo">
                    <option value="clean" ${lStyle === 'clean' ? 'selected' : ''}>Nguyên bản (PNG)</option>
                    <option value="pill" ${lStyle === 'pill' ? 'selected' : ''}>Thẻ trắng (JPG)</option>
                    <option value="glass" ${lStyle === 'glass' ? 'selected' : ''}>Kính mờ</option>
                    <option value="multiply" ${lStyle === 'multiply' ? 'selected' : ''}>Hòa trộn nền sáng</option>
                  </select>
                  <select class="form-control" style="height:26px; font-size:11px; padding:2px 6px;" onchange="updateHbLogoProp(${idx}, ${li}, 'effect', this.value)" title="Hiệu ứng động">
                    <option value="none" ${lEff === 'none' ? 'selected' : ''}>Không hiệu ứng</option>
                    <option value="float" ${lEff === 'float' ? 'selected' : ''}>Nổi nhẹ (Float)</option>
                    <option value="pulse" ${lEff === 'pulse' ? 'selected' : ''}>Nhịp sáng (Pulse)</option>
                    <option value="glow" ${lEff === 'glow' ? 'selected' : ''}>Phát sáng (Glow)</option>
                    <option value="tilt" ${lEff === 'tilt' ? 'selected' : ''}>Lắc nhẹ (Tilt)</option>
                  </select>
                  <button type="button" class="btn-admin btn-admin-outline hb-btn-xs" style="color:#dc2626; padding:2px 6px;" onclick="removeHbLogo(${idx}, ${li})">×</button>
                </div>
                <div class="hb-snap-row">
                  <select class="form-control" style="height:24px; font-size:10.5px; padding:1px 6px; width:auto;" onchange="updateHbLogoProp(${idx}, ${li}, 'mode', this.value, true)">
                    <option value="free" ${lMode === 'free' ? 'selected' : ''}>Kéo thả tự do</option>
                    <option value="flow" ${lMode === 'flow' ? 'selected' : ''}>Theo vị trí chung</option>
                  </select>
                  ${lMode === 'free' ? `
                    <button type="button" class="hb-snap-btn" onclick="snapHbLogoPos(${idx}, ${li}, 9, 14)" title="Góc trái trên">↖</button>
                    <button type="button" class="hb-snap-btn" onclick="snapHbLogoPos(${idx}, ${li}, 50, 12)" title="Giữa trên">⬆</button>
                    <button type="button" class="hb-snap-btn" onclick="snapHbLogoPos(${idx}, ${li}, 91, 14)" title="Góc phải trên">↗</button>
                    <button type="button" class="hb-snap-btn" onclick="snapHbLogoPos(${idx}, ${li}, 9, 86)" title="Góc trái dưới">↙</button>
                    <button type="button" class="hb-snap-btn" onclick="snapHbLogoPos(${idx}, ${li}, 91, 86)" title="Góc phải dưới">↘</button>
                  ` : ''}
                </div>
                <div class="hb-attached-logo-controls">
                  <label>Cỡ <input type="range" min="16" max="320" value="${lH}" oninput="updateHbLogoProp(${idx}, ${li}, 'height', this.value); this.nextElementSibling.value=this.value;"><input type="number" min="16" max="320" class="form-control" value="${lH}" onchange="updateHbLogoProp(${idx}, ${li}, 'height', this.value)"></label>
                  <label>Xoay <input type="range" min="-45" max="45" value="${lRot}" oninput="updateHbLogoProp(${idx}, ${li}, 'rot', this.value); this.nextElementSibling.value=this.value;"><input type="number" min="-45" max="45" class="form-control" value="${lRot}" onchange="updateHbLogoProp(${idx}, ${li}, 'rot', this.value)"></label>
                  ${lMode === 'free' ? `
                    <label>X% <input type="number" step="0.5" min="0" max="100" id="hbLogoX_${idx}_${li}" class="form-control" value="${lX}" onchange="updateHbLogoProp(${idx}, ${li}, 'x', this.value)"></label>
                    <label>Y% <input type="number" step="0.5" min="0" max="100" id="hbLogoY_${idx}_${li}" class="form-control" value="${lY}" onchange="updateHbLogoProp(${idx}, ${li}, 'y', this.value)"></label>
                  ` : ''}
                </div>
              </div>`;
            }).join('')}
          </div>
          ${logoArr.some(l => l && (l.mode === 'flow' || (l.mode !== 'free' && l.x === undefined && l.y === undefined))) ? `
          <div class="hb-field" style="margin-top:8px;">
            <label>Vị trí chung (cho logo không kéo thả tự do)</label>
            <select class="form-control" onchange="updateHbField(${idx}, 'logo_position', this.value, true)">
              <option value="above_title" ${(s.logo_position || 'above_title') === 'above_title' ? 'selected' : ''}>Trên tiêu đề (Khuyên dùng)</option>
              <option value="top_left" ${s.logo_position === 'top_left' ? 'selected' : ''}>Góc trái trên banner</option>
              <option value="top_right" ${s.logo_position === 'top_right' ? 'selected' : ''}>Góc phải trên banner</option>
              <option value="showcase_corner" ${s.logo_position === 'showcase_corner' ? 'selected' : ''}>Góc khung trưng bày xe</option>
            </select>
          </div>` : ''}
        ` : ''}
      </div>
    `;

    // Tab 1: Nội dung & Logo
    const contentTabHtml = `
      <div class="hb-grid-2">
        <div class="hb-field">
          <label>Tên slide (nội bộ)</label>
          <input type="text" class="form-control" value="${escapeHtml(s.name || '')}" oninput="updateHbField(${idx}, 'name', this.value)">
        </div>
        <div class="hb-field">
          <label>Loại bố cục</label>
          <select class="form-control" onchange="changeHeroSlideType(${idx}, this.value)">
            <option value="hotspot" ${s.type === 'hotspot' ? 'selected' : ''}>hotspot — Ảnh Banner + Dấu +</option>
            <option value="spotlight" ${s.type === 'spotlight' ? 'selected' : ''}>spotlight — 1 xe nổi bật</option>
            <option value="collection" ${s.type === 'collection' ? 'selected' : ''}>collection — 2–3 xe</option>
          </select>
        </div>
      </div>
      ${logoPickerHtml}
      ${s.type !== 'hotspot' ? `
        <div class="hb-grid-2">
          <div class="hb-field"><label>Nhãn badge</label><input type="text" class="form-control" value="${escapeHtml(s.badge || '')}" oninput="updateHbField(${idx}, 'badge', this.value)"></div>
          <div class="hb-field"><label>Tiêu đề banner</label><input type="text" class="form-control" value="${escapeHtml(s.title || '')}" oninput="updateHbField(${idx}, 'title', this.value)"></div>
        </div>
        <div class="hb-field" style="margin-bottom:10px;">
          <label>Mô tả ngắn</label>
          <textarea class="form-control" rows="2" oninput="updateHbField(${idx}, 'desc', this.value)">${escapeHtml(s.desc || '')}</textarea>
        </div>
        <div class="hb-grid-2">
          <div class="hb-field">
            <label>Tông màu chữ banner</label>
            <select class="form-control" onchange="updateHbField(${idx}, 'text_theme', this.value)">
              <option value="auto" ${(s.text_theme || 'auto') === 'auto' ? 'selected' : ''}>Tự động theo Light/Dark</option>
              <option value="dark" ${s.text_theme === 'dark' ? 'selected' : ''}>Chữ tối (nền sáng)</option>
              <option value="light" ${s.text_theme === 'light' ? 'selected' : ''}>Chữ sáng trắng (nền tối)</option>
            </select>
          </div>
          <div class="hb-field">
            <label>Màu nhấn nút chính (CTA)</label>
            <div class="hb-inline-row">
              <input type="color" value="${escapeHtml(/^#[0-9a-fA-F]{3,8}$/.test(s.accent_color || '') ? s.accent_color : '#e10600')}" style="width:40px; height:32px; border:1px solid #cbd5e1; border-radius:6px; cursor:pointer;" oninput="updateHbField(${idx}, 'accent_color', this.value)">
              <button type="button" class="btn-admin btn-admin-outline hb-btn-xs" onclick="updateHbField(${idx}, 'accent_color', '#e10600', true)">Đỏ mặc định</button>
            </div>
          </div>
        </div>
      ` : '<div class="hb-hint">Chuyển sang tab <strong>"Ảnh &amp; Hiệu ứng"</strong> để chỉnh ảnh/kích thước, hoặc <strong>"Điểm Hotspot +"</strong> để thêm &amp; kéo thả dấu +.</div>'}
    `;

    // Tab 2: Ảnh & Hiệu ứng
    let visualTabHtml = '';
    if (s.type === 'hotspot') {
      const scaleVal = Math.max(50, Math.min(130, parseInt(s.image_scale, 10) || 100));
      visualTabHtml = `
        <div class="hb-field" style="margin-bottom:10px;">
          <label>Ảnh Banner (URL hoặc tải lên)</label>
          <div class="hb-inline-row">
            <input type="text" class="form-control" value="${escapeHtml(s.image_url || '')}" onchange="updateHbField(${idx}, 'image_url', this.value, true)">
            <input type="file" accept="image/*" style="display:none;" id="hbUploadMain_${idx}" onchange="uploadHbImageField(${idx}, 'image_url', this)">
            <button type="button" class="btn-admin btn-admin-outline hb-btn-xs" style="white-space:nowrap;" onclick="document.getElementById('hbUploadMain_${idx}').click()">Tải ảnh</button>
          </div>
        </div>
        <div class="hb-grid-2">
          <div class="hb-field">
            <label>Chế độ khung ảnh</label>
            <select class="form-control" onchange="updateHbField(${idx}, 'image_fit', this.value)">
              <option value="contain" ${s.image_fit !== 'cover' ? 'selected' : ''}>contain (Hiển thị trọn ảnh)</option>
              <option value="cover" ${s.image_fit === 'cover' ? 'selected' : ''}>cover (Phủ kín khung)</option>
            </select>
          </div>
          <div class="hb-field">
            <label>Kích thước ảnh banner (50% – 130%)</label>
            <div class="hb-inline-row">
              <input type="range" id="hbImgScaleR_${idx}" min="50" max="130" value="${scaleVal}" oninput="updateHbRangePair(${idx}, 'image_scale', this.value, 50, 130, 'hbImgScaleR_${idx}', 'hbImgScaleN_${idx}')">
              <input type="number" id="hbImgScaleN_${idx}" class="form-control hb-num-sm" min="50" max="130" value="${scaleVal}" onchange="updateHbRangePair(${idx}, 'image_scale', this.value, 50, 130, 'hbImgScaleR_${idx}', 'hbImgScaleN_${idx}')">
              <span style="font-size:12px;">%</span>
            </div>
          </div>
        </div>
      `;
    } else if (s.type === 'spotlight') {
      const ovVal = Math.max(0, Math.min(95, Number(s.overlay_opacity ?? 72)));
      const pScale = Math.max(60, Math.min(140, parseInt(s.product_scale, 10) || 100));
      visualTabHtml = `
        <div class="hb-grid-2">
          <div class="hb-field">
            <label>Ảnh nền banner</label>
            <div class="hb-inline-row">
              <input type="text" class="form-control" value="${escapeHtml(s.bg_image || '')}" onchange="updateHbField(${idx}, 'bg_image', this.value)">
              <input type="file" accept="image/*" style="display:none;" id="hbUploadBg_${idx}" onchange="uploadHbImageField(${idx}, 'bg_image', this)">
              <button type="button" class="btn-admin btn-admin-outline hb-btn-xs" style="white-space:nowrap;" onclick="document.getElementById('hbUploadBg_${idx}').click()">Tải ảnh</button>
            </div>
          </div>
          <div class="hb-field">
            <label>Vị trí ảnh nền</label>
            <select class="form-control" onchange="updateHbField(${idx}, 'bg_position', this.value)">
              <option value="center right" ${(s.bg_position || 'center right') === 'center right' ? 'selected' : ''}>Giữa phải</option>
              <option value="center" ${s.bg_position === 'center' ? 'selected' : ''}>Chính giữa</option>
              <option value="center left" ${s.bg_position === 'center left' ? 'selected' : ''}>Giữa trái</option>
              <option value="top center" ${s.bg_position === 'top center' ? 'selected' : ''}>Phía trên</option>
              <option value="bottom center" ${s.bg_position === 'bottom center' ? 'selected' : ''}>Phía dưới</option>
            </select>
          </div>
        </div>
        <div class="hb-grid-2">
          <div class="hb-field">
            <label>Khung nền &amp; Độ đậm lớp phủ (${ovVal}%)</label>
            <div class="hb-inline-row">
              <select class="form-control" style="max-width:100px;" onchange="updateHbField(${idx}, 'bg_fit', this.value)">
                <option value="cover" ${s.bg_fit !== 'contain' ? 'selected' : ''}>cover</option>
                <option value="contain" ${s.bg_fit === 'contain' ? 'selected' : ''}>contain</option>
              </select>
              <input type="range" id="hbOvR_${idx}" min="0" max="95" value="${ovVal}" oninput="updateHbRangePair(${idx}, 'overlay_opacity', this.value, 0, 95, 'hbOvR_${idx}', 'hbOvN_${idx}')">
              <input type="number" id="hbOvN_${idx}" class="form-control hb-num-sm" min="0" max="95" value="${ovVal}" onchange="updateHbRangePair(${idx}, 'overlay_opacity', this.value, 0, 95, 'hbOvR_${idx}', 'hbOvN_${idx}')">
            </div>
          </div>
          <div class="hb-field">
            <label>Kích thước ảnh sản phẩm (60% – 140%)</label>
            <div class="hb-inline-row">
              <input type="range" id="hbPsR_${idx}" min="60" max="140" value="${pScale}" oninput="updateHbRangePair(${idx}, 'product_scale', this.value, 60, 140, 'hbPsR_${idx}', 'hbPsN_${idx}')">
              <input type="number" id="hbPsN_${idx}" class="form-control hb-num-sm" min="60" max="140" value="${pScale}" onchange="updateHbRangePair(${idx}, 'product_scale', this.value, 60, 140, 'hbPsR_${idx}', 'hbPsN_${idx}')">
              <span style="font-size:12px;">%</span>
            </div>
          </div>
        </div>
        <div class="hb-grid-2">
          <div class="hb-field">
            <label>Ảnh sản phẩm riêng (tùy chọn)</label>
            <div class="hb-inline-row">
              <input type="text" class="form-control" value="${escapeHtml(s.product_image || '')}" placeholder="Để trống dùng ảnh gốc từ kho" onchange="updateHbField(${idx}, 'product_image', this.value)">
              <input type="file" accept="image/*" style="display:none;" id="hbUploadProd_${idx}" onchange="uploadHbImageField(${idx}, 'product_image', this)">
              <button type="button" class="btn-admin btn-admin-outline hb-btn-xs" style="white-space:nowrap;" onclick="document.getElementById('hbUploadProd_${idx}').click()">Tải ảnh</button>
            </div>
          </div>
          <div class="hb-field">
            <label>Khung ảnh SP &amp; Phong cách</label>
            <div class="hb-inline-row">
              <select class="form-control" onchange="updateHbField(${idx}, 'product_fit', this.value)">
                <option value="contain" ${s.product_fit !== 'cover' ? 'selected' : ''}>contain</option>
                <option value="cover" ${s.product_fit === 'cover' ? 'selected' : ''}>cover</option>
              </select>
              <select class="form-control" onchange="updateHbField(${idx}, 'theme_style', this.value)">
                <option value="lbwk" ${s.theme_style !== 'f1' ? 'selected' : ''}>LBWK / S15</option>
                <option value="f1" ${s.theme_style === 'f1' ? 'selected' : ''}>F1 Racing</option>
              </select>
            </div>
          </div>
        </div>
      `;
    } else {
      const ovVal = Math.max(0, Math.min(95, Number(s.overlay_opacity ?? 72)));
      const pScale = Math.max(60, Math.min(140, parseInt(s.product_scale, 10) || 100));
      visualTabHtml = `
        <div class="hb-grid-2">
          <div class="hb-field">
            <label>Ảnh nền banner</label>
            <div class="hb-inline-row">
              <input type="text" class="form-control" value="${escapeHtml(s.bg_image || '')}" onchange="updateHbField(${idx}, 'bg_image', this.value)">
              <input type="file" accept="image/*" style="display:none;" id="hbUploadColBg_${idx}" onchange="uploadHbImageField(${idx}, 'bg_image', this)">
              <button type="button" class="btn-admin btn-admin-outline hb-btn-xs" style="white-space:nowrap;" onclick="document.getElementById('hbUploadColBg_${idx}').click()">Tải ảnh</button>
            </div>
          </div>
          <div class="hb-field">
            <label>Vị trí ảnh nền</label>
            <select class="form-control" onchange="updateHbField(${idx}, 'bg_position', this.value)">
              <option value="center" ${(s.bg_position || 'center') === 'center' ? 'selected' : ''}>Chính giữa</option>
              <option value="center right" ${s.bg_position === 'center right' ? 'selected' : ''}>Giữa phải</option>
              <option value="center left" ${s.bg_position === 'center left' ? 'selected' : ''}>Giữa trái</option>
              <option value="top center" ${s.bg_position === 'top center' ? 'selected' : ''}>Phía trên</option>
              <option value="bottom center" ${s.bg_position === 'bottom center' ? 'selected' : ''}>Phía dưới</option>
            </select>
          </div>
        </div>
        <div class="hb-grid-2">
          <div class="hb-field">
            <label>Khung nền &amp; Độ đậm lớp phủ (${ovVal}%)</label>
            <div class="hb-inline-row">
              <select class="form-control" style="max-width:100px;" onchange="updateHbField(${idx}, 'bg_fit', this.value)">
                <option value="cover" ${s.bg_fit !== 'contain' ? 'selected' : ''}>cover</option>
                <option value="contain" ${s.bg_fit === 'contain' ? 'selected' : ''}>contain</option>
              </select>
              <input type="range" id="hbColOvR_${idx}" min="0" max="95" value="${ovVal}" oninput="updateHbRangePair(${idx}, 'overlay_opacity', this.value, 0, 95, 'hbColOvR_${idx}', 'hbColOvN_${idx}')">
              <input type="number" id="hbColOvN_${idx}" class="form-control hb-num-sm" min="0" max="95" value="${ovVal}" onchange="updateHbRangePair(${idx}, 'overlay_opacity', this.value, 0, 95, 'hbColOvR_${idx}', 'hbColOvN_${idx}')">
            </div>
          </div>
          <div class="hb-field">
            <label>Kích thước ảnh thẻ xe (60% – 140%)</label>
            <div class="hb-inline-row">
              <input type="range" id="hbColPsR_${idx}" min="60" max="140" value="${pScale}" oninput="updateHbRangePair(${idx}, 'product_scale', this.value, 60, 140, 'hbColPsR_${idx}', 'hbColPsN_${idx}')">
              <input type="number" id="hbColPsN_${idx}" class="form-control hb-num-sm" min="60" max="140" value="${pScale}" onchange="updateHbRangePair(${idx}, 'product_scale', this.value, 60, 140, 'hbColPsR_${idx}', 'hbColPsN_${idx}')">
              <span style="font-size:12px;">%</span>
            </div>
          </div>
        </div>
        <div class="hb-grid-2">
          <div class="hb-field">
            <label>Ảnh poster dọc (tùy chọn)</label>
            <div class="hb-inline-row">
              <input type="text" class="form-control" value="${escapeHtml(s.poster_image || '')}" onchange="updateHbField(${idx}, 'poster_image', this.value)">
              <input type="file" accept="image/*" style="display:none;" id="hbUploadPoster_${idx}" onchange="uploadHbImageField(${idx}, 'poster_image', this)">
              <button type="button" class="btn-admin btn-admin-outline hb-btn-xs" style="white-space:nowrap;" onclick="document.getElementById('hbUploadPoster_${idx}').click()">Tải ảnh</button>
            </div>
          </div>
          <div class="hb-field">
            <label>Ảnh phụ trang trí trên thẻ (tùy chọn)</label>
            <div class="hb-inline-row">
              <input type="text" class="form-control" value="${escapeHtml(s.art_image || '')}" onchange="updateHbField(${idx}, 'art_image', this.value)">
              <input type="file" accept="image/*" style="display:none;" id="hbUploadArt_${idx}" onchange="uploadHbImageField(${idx}, 'art_image', this)">
              <button type="button" class="btn-admin btn-admin-outline hb-btn-xs" style="white-space:nowrap;" onclick="document.getElementById('hbUploadArt_${idx}').click()">Tải ảnh</button>
            </div>
          </div>
        </div>
      `;
    }

    // Tab 3: Sản phẩm & Nút / Hotspot +
    let itemsTabHtml = '';
    if (s.type === 'hotspot') {
      const hsList = Array.isArray(s.hotspots) ? s.hotspots : [];
      const imgResolved = resolveAdminImageUrl(s.image_url || 'image/hero-banner.jpg');
      const scaleVal = Math.max(50, Math.min(130, parseInt(s.image_scale, 10) || 100));
      const pinsHtml = hsList.map((h, hi) => `
        <div class="hb-pin" data-hb-slide="${idx}" data-hb-pin="${hi}" style="left:${h.x}%; top:${h.y}%;" title="Kéo để di chuyển • #${escapeHtml(h.sku || String(h.product_id || ''))}">${hi + 1}</div>
      `).join('');
      const rowsHtml = hsList.map((h, hi) => {
        const p = findHbProductById(h.product_id);
        const prodVal = p ? formatHbProductLabel(p) : (h.product_id ? `#${h.product_id}` : '');
        return `
          <tr>
            <td style="font-weight:700;">#${hi + 1}</td>
            <td><input type="number" step="0.5" min="0" max="100" class="form-control hb-num-sm" value="${h.x}" onchange="updateHbHotspot(${idx}, ${hi}, 'x', this.value)"></td>
            <td><input type="number" step="0.5" min="0" max="100" class="form-control hb-num-sm" value="${h.y}" onchange="updateHbHotspot(${idx}, ${hi}, 'y', this.value)"></td>
            <td><input type="text" list="hbProductSearchList" class="form-control" value="${escapeHtml(prodVal)}" placeholder="Tìm SKU / tên..." onchange="updateHbHotspotProduct(${idx}, ${hi}, this.value)"></td>
            <td style="width:40px;"><button type="button" class="btn-admin btn-admin-outline hb-btn-xs" style="color:#dc2626;" onclick="deleteHbHotspot(${idx}, ${hi})">×</button></td>
          </tr>
        `;
      }).join('');
      itemsTabHtml = `
        <div class="hb-field" style="margin-bottom:8px;">
          <label>Link bấm (dùng khi không gắn dấu +)</label>
          <input type="text" class="form-control" value="${escapeHtml(s.link_url || '')}" placeholder="#catalog hoặc https://..." oninput="updateHbField(${idx}, 'link_url', this.value)">
        </div>
        <div class="hb-hint">Click trực tiếp lên ảnh để thêm dấu <strong>+</strong>; kéo thả các chấm đỏ để chỉnh tọa độ.</div>
        <div class="hb-hotspot-stage-wrap">
          <div class="hb-hotspot-stage" id="hbHotspotStage" onclick="handleHbStageClick(event, ${idx})">
            <img src="${escapeHtml(imgResolved)}" alt="Hotspot preview" style="object-fit:${s.image_fit === 'cover' ? 'cover' : 'contain'}; transform:scale(${(scaleVal / 100).toFixed(2)});" onerror="this.onerror=null; this.src='../image/hero-banner.jpg';">
            ${pinsHtml}
          </div>
        </div>
        ${hsList.length ? `
          <table class="hb-hotspot-table">
            <thead><tr><th>#</th><th>X%</th><th>Y%</th><th>Sản phẩm liên kết (SKU / Tên)</th><th></th></tr></thead>
            <tbody>${rowsHtml}</tbody>
          </table>
        ` : '<div class="hb-hint" style="margin-top:8px;">Chưa có dấu +. Banner sẽ hoạt động như banner ảnh thường.</div>'}
      `;
    } else if (s.type === 'spotlight') {
      const p = findHbProductById(s.product_id);
      const prodVal = p ? formatHbProductLabel(p) : (s.product_id ? `#${s.product_id}` : '');
      itemsTabHtml = `
        <div class="hb-field" style="margin-bottom:10px;">
          <label>Sản phẩm nổi bật (từ kho)</label>
          <input type="text" list="hbProductSearchList" class="form-control" value="${escapeHtml(prodVal)}" placeholder="Tìm theo SKU hoặc tên xe..." onchange="updateHbSpotlightProduct(${idx}, this.value)">
        </div>
        ${renderHbTwoButtonsHtml(s, idx)}
      `;
    } else {
      const ids = Array.isArray(s.product_ids) ? s.product_ids : [];
      const slots = [0, 1, 2].map(si => {
        const pid = ids[si] || 0;
        const p = findHbProductById(pid);
        const val = p ? formatHbProductLabel(p) : (pid ? `#${pid}` : '');
        return `
          <div class="hb-inline-row">
            <span style="font-size:11.5px; font-weight:700; width:46px;">Xe #${si + 1}</span>
            <input type="text" list="hbProductSearchList" class="form-control" value="${escapeHtml(val)}" placeholder="Tìm theo SKU hoặc tên xe..." onchange="updateHbCollectionProduct(${idx}, ${si}, this.value)">
          </div>
        `;
      }).join('');
      itemsTabHtml = `
        <div class="hb-field" style="margin-bottom:10px;">
          <label>Chọn 2–3 sản phẩm từ kho</label>
          <div class="hb-collection-prods">${slots}</div>
        </div>
        ${renderHbTwoButtonsHtml(s, idx)}
      `;
    }

    const activeBody = hbEditorSubTab === 'visual' ? visualTabHtml : (hbEditorSubTab === 'items' ? itemsTabHtml : contentTabHtml);
    panel.innerHTML = `
      ${buildHbProductDatalistHtml()}
      <div class="hb-editor-head">
        <strong style="font-size:13px; color:#0f172a;">Chỉnh sửa Slide ${idx + 1} — ${escapeHtml(hbTypeLabel(s.type))}</strong>
        <button type="button" class="btn-admin btn-admin-outline hb-btn-xs" onclick="closeHeroSlideEditor()">Đóng</button>
      </div>
      <div class="hb-editor-layout ${hbPreviewExpanded ? 'is-preview-expanded' : ''}">
        <div>
          <div class="hb-subtabs" role="tablist">
            <button type="button" class="hb-subtab-btn ${hbEditorSubTab === 'content' ? 'active' : ''}" onclick="setHbEditorSubTab('content')">1. Nội dung &amp; Logo</button>
            <button type="button" class="hb-subtab-btn ${hbEditorSubTab === 'visual' ? 'active' : ''}" onclick="setHbEditorSubTab('visual')">2. Ảnh &amp; Hiệu ứng</button>
            <button type="button" class="hb-subtab-btn ${hbEditorSubTab === 'items' ? 'active' : ''}" onclick="setHbEditorSubTab('items')">${s.type === 'hotspot' ? '3. Điểm Hotspot +' : '3. Sản phẩm &amp; Nút'}</button>
          </div>
          ${activeBody}
        </div>
        <div class="hb-preview-col" id="hbLivePreviewMount"></div>
      </div>
    `;

    renderHeroLivePreview(idx);
    if (s.type === 'hotspot' && hbEditorSubTab === 'items') bindHbPinDragging(idx);
  }

  function handleHbStageClick(ev, idx) {
    if (ev.target.closest('.hb-pin')) return;
    const stage = document.getElementById('hbHotspotStage');
    const s = ensureHeroBannersState().slides[idx];
    if (!stage || !s) return;
    const rect = stage.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const x = Math.round(((ev.clientX - rect.left) / rect.width) * 1000) / 10;
    const y = Math.round(((ev.clientY - rect.top) / rect.height) * 1000) / 10;
    if (!Array.isArray(s.hotspots)) s.hotspots = [];
    if (s.hotspots.length >= 20) {
      adminToast('Tối đa 20 dấu + trên 1 slide.', 'warning');
      return;
    }
    s.hotspots.push({
      id: `hs_${Date.now()}`,
      x: Math.max(0, Math.min(100, x)),
      y: Math.max(0, Math.min(100, y)),
      product_id: 0,
      sku: ''
    });
    renderHeroSlideEditorPanel(idx);
  }
  window.handleHbStageClick = handleHbStageClick;

  function bindHbPinDragging(idx) {
    const stage = document.getElementById('hbHotspotStage');
    if (!stage) return;
    stage.querySelectorAll('.hb-pin').forEach(pin => {
      pin.addEventListener('pointerdown', (ev) => {
        ev.preventDefault();
        ev.stopPropagation();
        const hi = parseInt(pin.dataset.hbPin, 10);
        const s = ensureHeroBannersState().slides[idx];
        const h = s?.hotspots?.[hi];
        if (!h) return;
        pin.setPointerCapture?.(ev.pointerId);
        const onMove = (mEv) => {
          const rect = stage.getBoundingClientRect();
          if (!rect.width || !rect.height) return;
          h.x = Math.max(0, Math.min(100, Math.round(((mEv.clientX - rect.left) / rect.width) * 1000) / 10));
          h.y = Math.max(0, Math.min(100, Math.round(((mEv.clientY - rect.top) / rect.height) * 1000) / 10));
          pin.style.left = `${h.x}%`;
          pin.style.top = `${h.y}%`;
        };
        const onUp = () => {
          window.removeEventListener('pointermove', onMove);
          window.removeEventListener('pointerup', onUp);
          renderHeroSlideEditorPanel(idx);
        };
        window.addEventListener('pointermove', onMove);
        window.addEventListener('pointerup', onUp);
      });
    });
  }

  function updateHbHotspot(idx, hi, field, val) {
    const h = ensureHeroBannersState().slides[idx]?.hotspots?.[hi];
    if (!h) return;
    const n = Number(val);
    if (!Number.isFinite(n)) return;
    h[field] = Math.max(0, Math.min(100, Math.round(n * 10) / 10));
    const pin = document.querySelector(`.hb-pin[data-hb-slide="${idx}"][data-hb-pin="${hi}"]`);
    if (pin) pin.style[field === 'x' ? 'left' : 'top'] = `${h[field]}%`;
  }
  window.updateHbHotspot = updateHbHotspot;

  function updateHbHotspotProduct(idx, hi, rawVal) {
    const h = ensureHeroBannersState().slides[idx]?.hotspots?.[hi];
    if (!h) return;
    const parsed = parseHbProductIdFromInput(rawVal);
    h.product_id = parsed.id;
    h.sku = parsed.sku;
  }
  window.updateHbHotspotProduct = updateHbHotspotProduct;

  function deleteHbHotspot(idx, hi) {
    const s = ensureHeroBannersState().slides[idx];
    if (!s || !Array.isArray(s.hotspots)) return;
    s.hotspots.splice(hi, 1);
    renderHeroSlideEditorPanel(idx);
  }
  window.deleteHbHotspot = deleteHbHotspot;

  function updateHbSpotlightProduct(idx, rawVal) {
    const s = ensureHeroBannersState().slides[idx];
    if (!s) return;
    const parsed = parseHbProductIdFromInput(rawVal);
    s.product_id = parsed.id;
    s.sku = parsed.sku;
    if (parsed.id && !s.btn1_value) s.btn1_value = String(parsed.id);
    if (parsed.id && !s.btn2_value) s.btn2_value = String(parsed.id);
    renderHeroLivePreview(idx);
  }
  window.updateHbSpotlightProduct = updateHbSpotlightProduct;

  function updateHbCollectionProduct(idx, slotIdx, rawVal) {
    const s = ensureHeroBannersState().slides[idx];
    if (!s) return;
    if (!Array.isArray(s.product_ids)) s.product_ids = [];
    const parsed = parseHbProductIdFromInput(rawVal);
    const next = [s.product_ids[0] || 0, s.product_ids[1] || 0, s.product_ids[2] || 0];
    next[slotIdx] = parsed.id || 0;
    s.product_ids = next.filter(id => id > 0);
    renderHeroLivePreview(idx);
  }
  window.updateHbCollectionProduct = updateHbCollectionProduct;

  async function saveHeroBannersConfig() {
    const cfg = ensureHeroBannersState();
    cfg.logos_curated_v2 = true;
    try {
      const res = await api.put('/api/admin/settings/appearance', { hero_banners_config: cfg });
      if (!res?.success) throw new Error(res?.message || 'Lỗi lưu Hero Banner');
      adminAppearanceState = res.data;
      renderAdminHeroBannerList();
      if (api?.emitRealtimeSync) api.emitRealtimeSync('APPEARANCE_UPDATED', res.data);
      adminToast('Đã lưu Hero Banner & đồng bộ ra Storefront!', 'success');
    } catch (err) {
      adminToast('Lỗi lưu Hero Banner: ' + err.message, 'error');
    }
  }
  window.saveHeroBannersConfig = saveHeroBannersConfig;

  async function resetHeroBannersToDefault() {
    try {
      const res = await api.put('/api/admin/settings/appearance', { resetHeroBanners: true });
      if (!res?.success) throw new Error(res?.message || 'Lỗi khôi phục Hero Banner');
      adminAppearanceState = res.data;
      hbEditingSlideIdx = -1;
      renderAdminHeroBannerList();
      if (api?.emitRealtimeSync) api.emitRealtimeSync('APPEARANCE_UPDATED', res.data);
      adminToast('Đã khôi phục 4 slide Hero Banner mặc định!', 'success');
    } catch (err) {
      adminToast('Lỗi khôi phục Hero Banner: ' + err.message, 'error');
    }
  }
  window.resetHeroBannersToDefault = resetHeroBannersToDefault;

  function selectAdminThemeCard(key) {
    adminAppearanceState.store_theme_config.theme_key = key;
    const effToggle = document.getElementById('themeEnableEffectsToggle');
    const shouldEff = key === 'christmas' || key === 'tet';
    adminAppearanceState.store_theme_config.enable_effects = shouldEff;
    if (effToggle) effToggle.checked = shouldEff;
    renderAdminAppearanceUI();
  }
  window.selectAdminThemeCard = selectAdminThemeCard;

  function selectLayoutPreset(preset) {
    adminAppearanceState.store_menu_config.layout_preset = preset;
    renderAdminAppearanceUI();
  }
  window.selectLayoutPreset = selectLayoutPreset;

  function renderCmsMenuItems() {
    const mount = document.getElementById('cmsMenuItemsContainer');
    if (!mount) return;
    const items = Array.isArray(adminAppearanceState.store_menu_config?.items) ? adminAppearanceState.store_menu_config.items : [];
    mount.innerHTML = items.map((it, idx) => `
      <div class="cms-menu-row">
        <input type="text" class="form-control" value="${escapeHtml(it.label || '')}" placeholder="Tên mục menu" oninput="updateCmsMenuField(${idx}, 'label', this.value)">
        <input type="text" class="form-control" value="${escapeHtml(it.href || '')}" placeholder="#catalog hoặc URL" oninput="updateCmsMenuField(${idx}, 'href', this.value)">
        <input type="text" class="form-control" value="${escapeHtml(it.badge || '')}" placeholder="Badge" oninput="updateCmsMenuField(${idx}, 'badge', this.value)">
        <label style="display:flex; align-items:center; gap:4px; font-size:11.5px; white-space:nowrap;">
          <input type="checkbox" ${it.visible !== false ? 'checked' : ''} onchange="updateCmsMenuField(${idx}, 'visible', this.checked)"> Hiện
        </label>
        <div style="display:flex; gap:4px;">
          <button type="button" class="btn-admin btn-admin-outline" style="padding:3px 7px; font-size:11px;" ${idx === 0 ? 'disabled' : ''} onclick="moveCmsMenuItem(${idx}, -1)">▲</button>
          <button type="button" class="btn-admin btn-admin-outline" style="padding:3px 7px; font-size:11px;" ${idx === items.length - 1 ? 'disabled' : ''} onclick="moveCmsMenuItem(${idx}, 1)">▼</button>
        </div>
        <button type="button" class="btn-remove-spec-row" onclick="removeCmsMenuItem(${idx})">×</button>
      </div>
    `).join('');
  }

  function updateCmsMenuField(idx, field, val) {
    const items = adminAppearanceState.store_menu_config?.items;
    if (!items || !items[idx]) return;
    items[idx][field] = field === 'visible' ? Boolean(val) : String(val || '');
  }
  window.updateCmsMenuField = updateCmsMenuField;

  function addCmsMenuItem() {
    if (!Array.isArray(adminAppearanceState.store_menu_config.items)) adminAppearanceState.store_menu_config.items = [];
    adminAppearanceState.store_menu_config.items.push({
      id: `custom_${Date.now()}`,
      label: 'Mục mới',
      href: '#catalog',
      badge: '',
      visible: true,
      order: adminAppearanceState.store_menu_config.items.length + 1
    });
    renderCmsMenuItems();
  }
  window.addCmsMenuItem = addCmsMenuItem;

  function removeCmsMenuItem(idx) {
    adminAppearanceState.store_menu_config.items.splice(idx, 1);
    renderCmsMenuItems();
  }
  window.removeCmsMenuItem = removeCmsMenuItem;

  function moveCmsMenuItem(idx, delta) {
    const items = adminAppearanceState.store_menu_config.items;
    const to = idx + delta;
    if (to < 0 || to >= items.length) return;
    const [m] = items.splice(idx, 1);
    items.splice(to, 0, m);
    items.forEach((it, i) => { it.order = i + 1; });
    renderCmsMenuItems();
  }
  window.moveCmsMenuItem = moveCmsMenuItem;

  async function handleCmsHeroImageUpload(inputEl) {
    const file = inputEl?.files?.[0];
    if (!file) return;
    try {
      const base64 = await prepareImagePayloadForUpload(file, 1600, 0.88);
      const res = await api.post('/api/admin/upload-product-image', { filename: `hero_${file.name}`, data: base64 });
      const url = res?.success && res.data?.url ? String(res.data.url).trim() : '';
      if (!url || url.startsWith('data:')) throw new Error(res?.message || 'Upload failed');
      const el = document.getElementById('cmsHeroImageUrl');
      if (el) el.value = url;
      adminToast('Đã tải ảnh banner thành công!', 'success');
    } catch (err) {
      adminToast('Lỗi tải ảnh banner: ' + err.message, 'error');
    } finally {
      inputEl.value = '';
    }
  }
  window.handleCmsHeroImageUpload = handleCmsHeroImageUpload;

  async function saveStoreAppearance() {
    const effToggle = document.getElementById('themeEnableEffectsToggle');
    const botToggle = document.getElementById('themeChatbotSyncToggle');
    const payload = {
      store_theme_config: {
        theme_key: adminAppearanceState.store_theme_config?.theme_key || 'default',
        enable_effects: Boolean(effToggle?.checked),
        theme_chatbot: botToggle ? Boolean(botToggle.checked) : true
      },
      store_menu_config: {
        layout_preset: adminAppearanceState.store_menu_config?.layout_preset || 'classic_showroom',
        items: (adminAppearanceState.store_menu_config?.items || []).map((it, i) => ({ ...it, order: i + 1 })),
        hero_banner: {
          title: document.getElementById('cmsHeroTitle')?.value.trim() || '',
          subtitle: document.getElementById('cmsHeroSubtitle')?.value.trim() || '',
          image_url: document.getElementById('cmsHeroImageUrl')?.value.trim() || 'image/hero-banner.jpg',
          cta_label: document.getElementById('cmsHeroCtaLabel')?.value.trim() || '',
          cta_link: document.getElementById('cmsHeroCtaLink')?.value.trim() || '#catalog'
        }
      }
    };
    try {
      const res = await api.put('/api/admin/settings/appearance', payload);
      if (!res?.success) throw new Error(res?.message || 'Lỗi lưu giao diện');
      adminAppearanceState = res.data;
      renderAdminAppearanceUI();
      if (api?.emitRealtimeSync) api.emitRealtimeSync('APPEARANCE_UPDATED', res.data);
      adminToast('Đã lưu Chủ đề, Menu & Bố cục và đồng bộ ra Storefront!', 'success');
    } catch (err) {
      adminToast('Lỗi lưu giao diện: ' + err.message, 'error');
    }
  }
  window.saveStoreAppearance = saveStoreAppearance;

  async function resetStoreThemeToDefault() {
    try {
      const res = await api.put('/api/admin/settings/appearance', { reset: true });
      if (!res?.success) throw new Error(res?.message || 'Reset failed');
      adminAppearanceState = res.data;
      renderAdminAppearanceUI();
      if (api?.emitRealtimeSync) api.emitRealtimeSync('APPEARANCE_UPDATED', res.data);
      adminToast('Đã khôi phục Giao diện & Chatbox AI về Mặc định chuẩn!', 'success');
    } catch (err) {
      adminToast('Lỗi khôi phục mặc định: ' + err.message, 'error');
    }
  }
  window.resetStoreThemeToDefault = resetStoreThemeToDefault;

  function openAdminModal(modalId) {
    const modal = document.getElementById(modalId);
    if (modal) modal.classList.add('active');
  }

  function closeAdminModal(modalId) {
    if (modalId === 'adminLoginModal' || modalId === 'adminPinGateModal') return;
    const modal = document.getElementById(modalId);
    if (modal) modal.classList.remove('active');
  }

  // =====================================================================
  // 8. CHẾ ĐỘ SÁNG / TỐI (THEME) & ĐA NGÔN NGỮ (VN / EN) CHO ADMIN
  // =====================================================================
  function applyAdminTheme(theme) {
    const themeMode = theme === 'dark' ? 'dark' : 'light';
    document.documentElement.setAttribute('data-theme', themeMode);
    localStorage.setItem('minigt_theme', themeMode);
    const icon = document.getElementById('adminThemeIcon');
    const label = document.getElementById('adminThemeLabel');
    if (icon) {
      icon.className = themeMode === 'dark' ? 'fa-solid fa-sun' : 'fa-solid fa-moon';
    }
    if (label) {
      const lang = localStorage.getItem('minigt_lang') || 'vi';
      label.textContent = themeMode === 'dark'
        ? (lang === 'en' ? 'Dark' : 'Tối')
        : (lang === 'en' ? 'Light' : 'Sáng');
    }
    if (isCurrentSuperAdmin() && activeTab === 'dashboard' && cachedDashboardChartSeries) {
      renderDashboardChart(cachedDashboardChartSeries);
    }
  }

  function toggleAdminTheme() {
    const cur = document.documentElement.getAttribute('data-theme') || localStorage.getItem('minigt_theme') || 'light';
    const next = cur === 'dark' ? 'light' : 'dark';
    applyAdminTheme(next);
    const isEn = (localStorage.getItem('minigt_lang') || 'vi') === 'en';
    adminToast(
      next === 'dark'
        ? (isEn ? 'Dark Mode enabled' : 'Đã bật Giao diện Tối (Dark Mode)')
        : (isEn ? 'Light Mode enabled' : 'Đã bật Giao diện Sáng (Light Mode)'),
      'info'
    );
  }

  function refreshActiveAdminView() {
    // 1. Re-render active tab content with cached data
    if (activeTab === 'dashboard') {
      if (cachedDashboardStats) {
        renderDashboardStatusPills(cachedDashboardStats);
        const compSubEl = document.getElementById('statCompletionSub');
        if (compSubEl) {
          compSubEl.textContent = `${cachedDashboardStats.deliveredOrders || 0} / ${cachedDashboardStats.totalOrders || 0} ${t('dash_completed_orders_unit', 'đơn giao thành công')}`;
        }
        const lowStockNotice = document.getElementById('statLowStockNotice');
        if (lowStockNotice) {
          const isEn = (localStorage.getItem('minigt_lang') || 'vi') === 'en';
          lowStockNotice.textContent = isEn
            ? `(${cachedDashboardStats.lowStockProducts || 0} low ≤5)`
            : `(${cachedDashboardStats.lowStockProducts || 0} sắp hết ≤5)`;
        }
      }
      if (isCurrentSuperAdmin() && cachedDashboardChartSeries) renderDashboardChart(cachedDashboardChartSeries, cachedDashboardTimeseries);
      renderDashboardBreakdownDonuts(cachedStatusBreakdown, cachedPaymentBreakdown, Number(cachedDashboardStats?.totalOrders || 0));
      if (cachedRecentOrders && cachedRecentOrders.length) renderRecentOrdersTable(cachedRecentOrders);
      if (cachedBestSellers && cachedBestSellers.length) renderBestSellersList(cachedBestSellers);
      renderLowStockAlerts(cachedLowStockItems);
    } else if (activeTab === 'orders') {
      if (cachedOrders && cachedOrders.length) renderOrdersTable(cachedOrders);
    } else if (activeTab === 'products') {
      if (cachedProducts && cachedProducts.length) renderProductsTable(cachedProducts);
    } else if (activeTab === 'users') {
      if (cachedUsers && cachedUsers.length) renderUsersTable(cachedUsers);
    } else if (activeTab === 'audit-logs') {
      if (cachedAuditLogs && cachedAuditLogs.length) renderAuditLogsTable(cachedAuditLogs);
    } else if (activeTab === 'coupons') {
      if (typeof cachedCoupons !== 'undefined' && cachedCoupons && cachedCoupons.length) {
        renderCouponsTable(cachedCoupons);
      }
    } else if (activeTab === 'subscribers') {
      if (typeof cachedSubscribers !== 'undefined' && cachedSubscribers && cachedSubscribers.length) {
        renderSubscribersTable(cachedSubscribers);
      }
    } else if (activeTab === 'chat') {
      loadAdminChats(false);
      if (activeAdminChatId) {
        lastRenderedThreadSig = '';
        lastAdminThreadServerSig = '';
        refreshActiveAdminChatThread(true);
      }
    }

    // Re-render notifications & sound button tooltip
    renderAdminNotifications();
    updateAdminSoundButtonState();

    // Update server status pill text
    const srvText = document.getElementById('serverStatusText');
    const srvPill = document.getElementById('serverStatusPill');
    if (srvText && srvPill) {
      if (srvPill.classList.contains('offline')) {
        srvText.textContent = t('topbar_server_offline', 'Local Storage (Offline)');
      } else if (srvText.textContent.includes('Supabase') || srvText.textContent.includes('Online')) {
        srvText.textContent = t('topbar_server_online', 'Supabase Cloud (Online)');
      }
    }

    // 2. If Order Detail Modal is open, re-render it in new language
    const detailModal = document.getElementById('orderDetailModal');
    if (detailModal && detailModal.classList.contains('active') && currentDetailOrderId) {
      viewOrderDetail(currentDetailOrderId);
    }

    // 3. If Product Modal is open, update title
    const prodModal = document.getElementById('productModal');
    if (prodModal && prodModal.classList.contains('active')) {
      const editId = document.getElementById('editProductId')?.value;
      const titleEl = document.getElementById('productModalTitle');
      if (titleEl) {
        if (editId) {
          titleEl.textContent = `${t('prod_modal_edit_title', 'Chỉnh Sửa Mô Hình')}: #${editId}`;
        } else {
          titleEl.textContent = t('prod_modal_add_title', 'Thêm Mô Hình Xe Mới (Cấu hình Box & Card)');
        }
      }
    }

    // 4. If Coupon Modal is open, update title & dynamic discount label
    const coupModal = document.getElementById('couponModal');
    if (coupModal && coupModal.classList.contains('active')) {
      const editId = document.getElementById('couponEditId')?.value;
      const code = document.getElementById('couponCodeInput')?.value || '';
      const titleEl = document.getElementById('couponModalTitle');
      if (titleEl) {
        if (editId) {
          titleEl.innerHTML = `<i class="fa-solid fa-ticket" style="color:var(--color-primary);"></i> ${t('coupon_modal_edit_title', 'Sửa Mã Giảm Giá')}: <strong>${escapeHtml(code)}</strong>`;
        } else {
          titleEl.innerHTML = `<i class="fa-solid fa-ticket" style="color:var(--color-primary);"></i> ${t('coupon_modal_title', 'Tạo Mã Giảm Giá Mới')}`;
        }
      }
      const typeSel = document.getElementById('couponDiscountType');
      if (typeSel) handleDiscountTypeChange(typeSel.value);
    }

    // 5. If Display Order Modal is open, re-render dynamic page tabs & items
    const dispModal = document.getElementById('displayOrderModal');
    if (dispModal && dispModal.classList.contains('active')) {
      renderDisplayOrderManager();
    }
  }

  function applyAdminLang(lang) {
    const l = lang === 'en' ? 'en' : 'vi';
    localStorage.setItem('minigt_lang', l);
    document.documentElement.setAttribute('lang', l);

    // 1. Cập nhật nhãn nút chuyển ngôn ngữ (icon monochrome)
    const label = document.getElementById('adminLangLabel');
    if (label) label.textContent = l === 'en' ? 'EN' : 'VN';
    const flag = document.getElementById('adminLangFlag');
    if (flag) flag.innerHTML = '<i class="fa-solid fa-language"></i>';

    // 2. Dịch toàn bộ các thẻ có data-i18n và data-i18n-html (Sidebar .nav-label dùng data-i18n nên không bao giờ ghi đè .badge-count!)
    document.querySelectorAll('[data-i18n]').forEach(el => {
      const key = el.getAttribute('data-i18n');
      if (key && ADMIN_I18N[l] && ADMIN_I18N[l][key] != null) {
        el.textContent = ADMIN_I18N[l][key];
      }
    });

    document.querySelectorAll('[data-i18n-html]').forEach(el => {
      const key = el.getAttribute('data-i18n-html');
      if (key && ADMIN_I18N[l] && ADMIN_I18N[l][key] != null) {
        el.innerHTML = ADMIN_I18N[l][key];
      }
    });

    // Update browser tab title
    if (ADMIN_I18N[l] && ADMIN_I18N[l].page_doc_title) {
      document.title = ADMIN_I18N[l].page_doc_title;
    }

    // 3. Dịch placeholders
    document.querySelectorAll('[data-i18n-placeholder]').forEach(el => {
      const key = el.getAttribute('data-i18n-placeholder');
      if (key && ADMIN_I18N[l] && ADMIN_I18N[l][key] != null) {
        el.setAttribute('placeholder', ADMIN_I18N[l][key]);
      }
    });

    // 4. Dịch titles (tooltips)
    document.querySelectorAll('[data-i18n-title]').forEach(el => {
      const key = el.getAttribute('data-i18n-title');
      if (key && ADMIN_I18N[l] && ADMIN_I18N[l][key] != null) {
        el.setAttribute('title', ADMIN_I18N[l][key]);
      }
    });

    // 5. Cập nhật tiêu đề trang đang hiển thị
    const titleEl = document.getElementById('pageTitle');
    const titles = {
      dashboard: t('dash_title', 'Tổng Quan Quản Trị Store'),
      products: t('prod_title', 'Quản Lý Danh Mục & Mô Hình Xe'),
      orders: t('ord_title', 'Quản Lý Đơn Hàng & Vận Đơn SPX'),
      users: t('users_title', 'Quản Lý Khách Hàng & Phân Quyền'),
      coupons: t('coupons_title', 'Quản Lý Mã Giảm Giá & Voucher VIP'),
      chat: t('chat_title', 'Hỗ Trợ Khách Hàng & AI Chatbot'),
      subscribers: t('subscribers_title', 'Danh Sách Khách Hàng Nhận Bản Tin'),
      ads: t('ads_title', 'Quản Lý Quảng Cáo Popup Storefront'),
      settings: t('settings_title', 'Cấu Hình Cửa Hàng & Thanh Toán VietQR'),
      'audit-logs': t('audit_title', 'Nhật ký hoạt động'),
      'user-insights': t('nav_user_insights', 'Phân tích quan tâm'),
      about: t('about_title', 'Giới Thiệu Đề Tài & Nhóm Tác Giả Thực Hiện Dự Án')
    };
    if (titleEl) titleEl.textContent = titles[activeTab] || t('default_title', 'Hệ Thống Quản Trị MINI GT');

    // 6. Cập nhật lại nhãn theme theo ngôn ngữ mới
    applyAdminTheme(localStorage.getItem('minigt_theme') || 'light');

    // 7. Tự động refresh bảng dữ liệu và modal hiện hành
    refreshActiveAdminView();
  }

  function toggleAdminLang() {
    const cur = localStorage.getItem('minigt_lang') || 'vi';
    const next = cur === 'en' ? 'vi' : 'en';
    applyAdminLang(next);
    adminToast(next === 'en' ? 'Switched Admin language to English (EN)' : 'Đã chuyển ngôn ngữ Quản trị sang Tiếng Việt (VN)', 'info');
  }

  function toggleAdminSettingsMenu(event) {
    if (event) {
      if (event.stopPropagation) event.stopPropagation();
      if (event.preventDefault) event.preventDefault();
    }
    const dropdown = document.getElementById('adminSettingsDropdown');
    if (dropdown) dropdown.classList.toggle('show');
  }

  // Tự động đóng dropdown khi click bên ngoài
  document.addEventListener('click', (e) => {
    const wrap = document.getElementById('adminSettingsWrap');
    const dropdown = document.getElementById('adminSettingsDropdown');
    if (wrap && dropdown && !wrap.contains(e.target)) {
      dropdown.classList.remove('show');
    }
  });

  let adminSyncInterval = null;
  let lastKnownOrderCode = null;

  // Khởi tạo ứng dụng khi load xong DOM (chỉ chạy sau khi PIN đã được xác thực)
  function initDashboard() {
    if (!currentAdminUser || !isAdminPinVerified(currentAdminUser)) return;
    applyAdminTierPermissions();
    loadAdminNotifications();
    loadCategories();
    loadDashboard();
    loadAdminNotificationsFromDb({ isInitial: true, showAlerts: false });
    startAdminNotificationPolling();
    // Khởi tải đơn hàng nhẹ sau khi Dashboard xong để tránh nghẽn đồng thời 2 truy vấn nặng lúc mở trang
    setTimeout(() => {
      if (activeTab === 'orders' || !cachedOrders.length) loadOrders(true);
    }, 350);
    refreshAdminChatBadgeQuietly();

    // Chỉ Super Admin mới tải danh sách người dùng để đồng bộ xếp hạng VIP (Admin cấp dưới bị chặn 403)
    if (isCurrentSuperAdmin()) {
      api.get('/api/admin/users').then(res => {
        if (res && res.success && Array.isArray(res.data)) {
          cachedUsers = res.data;
          if (cachedOrders && cachedOrders.length && activeTab === 'orders') {
            renderOrdersTable(cachedOrders);
          }
        }
      }).catch(() => {});
    }

    // Kiểm tra health check backend & cập nhật trạng thái kết nối
    api.get('/api/health').then(res => {
      const text = document.getElementById('serverStatusText');
      const pill = document.getElementById('serverStatusPill');
      if (text && res && res.success) {
        text.textContent = t('topbar_server_online', 'Supabase Cloud (Online)');
        if (pill) {
          pill.title = 'Supabase PostgreSQL Cloud';
          pill.classList.remove('offline');
        }
      }
    }).catch(() => {
      const text = document.getElementById('serverStatusText');
      const pill = document.getElementById('serverStatusPill');
      if (text) {
        text.textContent = t('topbar_server_offline', 'Local Storage (Offline)');
        if (pill) {
          pill.title = 'LocalStorage Offline Fallback';
          pill.classList.add('offline');
        }
      }
    });

    // Đồng bộ mã đơn đã biết vào Set toàn cục để chống spam thông báo lặp lại
    if (Array.isArray(cachedOrders)) {
      cachedOrders.forEach(o => { if (o && o.code) adminKnownOrderCodes.add(o.code); });
    }

    let _realtimeOrdersDebounceTimer = null;
    function scheduleRealtimeOrdersReload() {
      if (_realtimeOrdersDebounceTimer) clearTimeout(_realtimeOrdersDebounceTimer);
      _realtimeOrdersDebounceTimer = setTimeout(() => {
        if (activeTab === 'dashboard') loadDashboard();
        if (activeTab === 'orders') loadOrders(true);
      }, 350);
    }

    // Lắng nghe tín hiệu Real-time ngay lập tức khi Khách hàng vừa đặt đơn hoặc cập nhật đơn
    if (!adminDashboardRealtimeBound) {
      adminDashboardRealtimeBound = true;
      window.addEventListener('minigt:realtime', (ev) => {
        if (!currentAdminUser || !isAdminPinVerified(currentAdminUser)) return;
        const detail = ev && ev.detail;
        if (!detail) return;
        const isSelfOrigin = Boolean(detail.sourceTabId && api.TAB_INSTANCE_ID && detail.sourceTabId === api.TAB_INSTANCE_ID);

        if (detail.type === 'ORDER_CREATED' && detail.payload) {
          const ord = detail.payload;
          if (ord && ord.code) adminKnownOrderCodes.add(ord.code);
          loadAdminNotificationsFromDb({ isInitial: !hasBootedAdminNotifs, showAlerts: true });
          if (!isSelfOrigin) scheduleRealtimeOrdersReload();
        } else if (detail.type === 'PAYOS_PAID' || detail.type === 'ORDER_PAID') {
          loadAdminNotificationsFromDb({ isInitial: !hasBootedAdminNotifs, showAlerts: true });
          if (!isSelfOrigin) scheduleRealtimeOrdersReload();
        } else if ((detail.type === 'CUSTOMER_REPORTED_TRANSFER' || detail.type === 'CUSTOMER_TRANSFER_REPORTED') && detail.payload) {
          loadAdminNotificationsFromDb({ isInitial: !hasBootedAdminNotifs, showAlerts: true });
          if (!isSelfOrigin) scheduleRealtimeOrdersReload();
        } else if (detail.type === 'ORDER_UPDATED' || detail.type === 'ORDERS_UPDATED') {
          if (!isSelfOrigin) {
            const p = detail.payload || {};
            const ordObj = p.order && typeof p.order === 'object' ? p.order : p;
            const st = String(p.status || ordObj.status || ordObj.Status || '').toUpperCase();
            const oCode = p.orderCode || ordObj.orderCode || ordObj.OrderCode || ordObj.code || '';
            const cReason = getOrderCancelReason(p) || getOrderCancelReason(ordObj);
            if (st === 'CANCELLED' && (p.cancelledByCustomer || cReason) && oCode) {
              adminToast(`Khách đã hủy đơn #${oCode}${cReason ? ` — Lý do: ${cReason}` : ''}`, 'warning', 'Khách Hàng Hủy Đơn');
            }
            if (document.getElementById('orderDetailModal')?.classList.contains('active') && currentDetailOrderId) {
              const targetId = Number(ordObj.id || ordObj.OrderId || 0);
              if (!targetId || targetId === Number(currentDetailOrderId)) {
                viewOrderDetail(currentDetailOrderId);
              }
            }
            scheduleRealtimeOrdersReload();
          }
        } else if (detail.type === 'USER_REGISTERED' || detail.type === 'USER_UPDATED' || detail.type === 'users_updated') {
          if (!isSelfOrigin) {
            loadDashboard();
            if (activeTab === 'users' && isCurrentSuperAdmin()) loadUsers();
          }
        } else if (detail.type === 'CHAT_ESCALATED') {
          const p = detail.payload || {};
          playOrderChimeSound();
          adminToast(
            `Khách "${p.customerName || 'Khách hàng'}" vừa hỏi câu cần Admin giải đáp: «${String(p.question || '').slice(0, 75)}»`,
            'info',
            'Cần Giải Đáp Chat AI!'
          );
          if (activeTab === 'chat') {
            loadAdminChats(false);
            if (activeAdminChatId && (!p.conversationId || Number(p.conversationId) === Number(activeAdminChatId))) {
              refreshActiveAdminChatThread();
            }
          } else {
            refreshAdminChatBadgeQuietly();
          }
        } else if (detail.type === 'CHAT_NEW_MESSAGE' || detail.type === 'CHAT_GUEST_MERGED') {
          if (activeTab === 'chat') {
            loadAdminChats(false);
            if (activeAdminChatId) refreshActiveAdminChatThread();
          } else {
            refreshAdminChatBadgeQuietly();
          }
        }
      });
    }

    // Tự động đồng bộ ngầm mỗi 8 giây (bỏ qua khi đang mở modal thao tác hoặc đang tìm kiếm để mượt mà)
    if (adminSyncInterval) clearInterval(adminSyncInterval);
    adminSyncInterval = setInterval(async () => {
      if (!currentAdminUser || !isAdminPinVerified(currentAdminUser) || (typeof document !== 'undefined' && document.hidden)) return;
      if (document.activeElement?.id === 'orderSearchInput') return;
      if (_isLoadingOrders || document.querySelector('.modal-overlay.active')) return;
      refreshAdminChatBadgeQuietly();
      try {
        const res = await api.get('/api/admin/orders', orderFilter);
        if (res.success && Array.isArray(res.data)) {
          // Chỉ thông báo cho các đơn hàng MỚI TINH thực sự vừa được tạo (dưới 5 phút)
          if (adminKnownOrderCodes.size > 0) {
            let hasFreshOrderDetected = false;
            res.data.forEach(newest => {
              if (newest && newest.code && !adminKnownOrderCodes.has(newest.code)) {
                adminKnownOrderCodes.add(newest.code);
                const orderTimeMs = newest.createdAt ? new Date(newest.createdAt).getTime() : (newest.CreatedAt ? new Date(newest.CreatedAt).getTime() : 0);
                const isFresh = orderTimeMs > 0 && (Date.now() - orderTimeMs < 5 * 60 * 1000);
                if (isFresh) {
                  hasFreshOrderDetected = true;
                  if (activeTab === 'dashboard') loadDashboard();
                }
              }
            });
            if (hasFreshOrderDetected) {
              loadAdminNotificationsFromDb({ showAlerts: true });
            }
          } else {
            res.data.forEach(o => { if (o && o.code) adminKnownOrderCodes.add(o.code); });
          }

          const orderSnapshot = buildAdminOrderSnapshot(res.data);
          const countsSnapshot = JSON.stringify(res.counts || {});
          const hasOrderDataChanged = (orderSnapshot !== window._lastAdminOrderSnapshot) || (countsSnapshot !== window._lastAdminCountsSnapshot);

          cachedOrders = res.data;
          if (activeTab === 'orders' && hasOrderDataChanged) {
            window._lastAdminOrderSnapshot = orderSnapshot;
            window._lastAdminCountsSnapshot = countsSnapshot;
            renderOrdersTable(cachedOrders);
            updateOrderTabBadges(res.counts);
            renderOrdersPagination(res.pagination);
          } else if (res.counts) {
            updateOrderTabBadges(res.counts);
          }
          const sidebarPending = document.getElementById('sidebarPendingCount');
          if (sidebarPending && res.counts) {
            if (res.counts.pending > 0) {
              sidebarPending.textContent = res.counts.pending;
              sidebarPending.style.display = 'inline-block';
            } else {
              sidebarPending.style.display = 'none';
            }
          }
        }
      } catch (e) {}
    }, 8000);
  }

  window.addEventListener('DOMContentLoaded', () => {
    initSidebarCollapseState();
    applyAdminTheme(localStorage.getItem('minigt_theme') || 'light');
    applyAdminLang(localStorage.getItem('minigt_lang') || 'vi');
    applyAdminTierPermissions();
    updateAdminSoundButtonState();
    checkAdminAuth();

    // Đóng Popover bộ lọc nâng cao & Popover nhập mã SPX khi click ra ngoài
    document.addEventListener('click', (e) => {
      const advWrap = document.getElementById('orderAdvFilterWrap');
      if (advWrap && !advWrap.contains(e.target)) {
        closeOrderAdvFilterPopover();
      }
      if (activeInlineSpxOrderId != null && !e.target.closest('.inline-spx-popover') && !e.target.closest('.btn-inline-spx-trigger')) {
        closeInlineSpxPopover();
      }
    });

    // Đóng modal khi click vào overlay (phần nền tối) — bảo vệ login/PIN gate & upload ảnh
    document.querySelectorAll('.modal-overlay').forEach(overlay => {
      overlay.addEventListener('click', function(e) {
        if (e.target !== overlay) return;
        if (this.id === 'adminLoginModal' || this.id === 'adminPinGateModal' || this.id === 'adminConfirmModal') return;
        const uploadBtn = document.querySelector('#productModal button[title*="Mở thư mục"]');
        if (this.id === 'productModal' && uploadBtn && uploadBtn.disabled) return;
        this.classList.remove('active');
      });
    });

    // Cho phép nhấn Escape để đóng popover / modal thông thường, KHÔNG đóng #adminPinGateModal / #adminLoginModal
    document.addEventListener('keydown', (e) => {
      if (e.key !== 'Escape') return;
      closeOrderAdvFilterPopover();
      closeInlineSpxPopover();
      const activeModals = Array.from(document.querySelectorAll('.modal-overlay.active'))
        .filter(m => m.id !== 'adminLoginModal' && m.id !== 'adminPinGateModal' && m.id !== 'adminConfirmModal');
      if (activeModals.length) {
        const topModal = activeModals[activeModals.length - 1];
        const uploadBtn = document.querySelector('#productModal button[title*="Mở thư mục"]');
        if (topModal.id === 'productModal' && uploadBtn && uploadBtn.disabled) return;
        topModal.classList.remove('active');
      }
    });
  });

  // Export các hàm ra window để inline HTML event listeners gọi được
  window.switchTab = switchTab;
  window.toggleSidebar = toggleSidebar;
  window.toggleSidebarCollapse = toggleSidebarCollapse;
  window.handleAdminLogin = handleAdminLogin;
  window.toggleAdminForgotNotice = toggleAdminForgotNotice;
  window.handleAdminPinVerify = handleAdminPinVerify;
  window.handleCustomerKpiClick = handleCustomerKpiClick;
  window.adminLogout = adminLogout;
  window.togglePasswordVisibility = togglePasswordVisibility;
  window.openAdminModal = openAdminModal;
  window.closeAdminModal = closeAdminModal;
  window.copyTextToClipboard = copyTextToClipboard;
  window.toggleAdminTheme = toggleAdminTheme;
  window.toggleAdminLang = toggleAdminLang;
  window.toggleAdminSettingsMenu = toggleAdminSettingsMenu;

  // Products
  window.loadProducts = loadProducts;
  window.handleProductSearchDebounced = handleProductSearchDebounced;
  window.handleProductFilterChange = handleProductFilterChange;
  window.goToProductPage = goToProductPage;
  window.openAddProductModal = openAddProductModal;
  window.openEditProductModal = openEditProductModal;
  window.updateProductImagePreview = updateProductImagePreview;
  window.handleProductImageFileUpload = handleProductImageFileUpload;
  window.clearProductImage = clearProductImage;
  window.addProductImageFromPreset = addProductImageFromPreset;
  window.addProductImageFromUrlInput = addProductImageFromUrlInput;
  window.openProductImagePicker = openProductImagePicker;
  window.renderAdminProductGallery = renderAdminProductGallery;
  window.selectAdminPreviewImage = selectAdminPreviewImage;
  window.makeGalleryImagePrimary = makeGalleryImagePrimary;
  window.moveGalleryImage = moveGalleryImage;
  window.removeGalleryImage = removeGalleryImage;
  window.openAdminGalleryLightbox = openAdminGalleryLightbox;
  window.closeAdminGalleryLightbox = closeAdminGalleryLightbox;
  window.stepAdminGalleryLightbox = stepAdminGalleryLightbox;
  window.selectAdminLightboxThumb = selectAdminLightboxThumb;
  window.handleBrandChange = handleBrandChange;
  window.setProductDiscountMode = setProductDiscountMode;
  window.handleProductPriceInput = handleProductPriceInput;
  window.applyQuickDiscountPercent = applyQuickDiscountPercent;
  window.setBoxPricePreset = setBoxPricePreset;
  window.setCardPricePreset = setCardPricePreset;
  window.setCardPriceEqualBox = setCardPriceEqualBox;
  window.addCardDiffFromBox = addCardDiffFromBox;
  window.autoCalcProductDeposit = autoCalcProductDeposit;
  window.handleStockInputs = handleStockInputs;
  window.saveProduct = saveProduct;
  window.cloneProduct = cloneProduct;
  window.deleteProduct = deleteProduct;
  window.loadCategories = loadCategories;
  window.toggleAddCategoryInline = toggleAddCategoryInline;
  window.submitNewCategoryInline = submitNewCategoryInline;
  window.syncDepositAmountToPercent = syncDepositAmountToPercent;

  async function markPreOrderArrivedAction(orderId) {
    const order = findCachedOrderById(orderId);
    const codeLabel = order?.code ? `#${order.code}` : `#${orderId}`;
    await adminConfirm({
      title: `Báo hàng Pre-Order đơn ${codeLabel} đã về kho?`,
      message: `Xác nhận lô xe Pre-Order của đơn <strong>${escapeHtml(codeLabel)}</strong> đã cập bến kho Biên Hòa?<br><div style="margin-top:6px; font-size:12px; color:#64748b;">• Đơn hàng sẽ chuyển sang <strong>Hàng đã về kho / Đóng gói</strong>.<br>• Các mô hình liên quan tự động chuyển thành <strong>Có sẵn tại kho</strong>.<br>• Khách hàng nhận ngay thông báo mở khóa vận đơn SPX.</div>`,
      type: 'warning',
      confirmText: 'Xác nhận hàng đã về',
      onConfirm: async () => {
        try {
          const res = await api.put(`/api/admin/orders/${orderId}/preorder-arrived`, {});
          if (res.success) {
            adminToast(res.message || 'Đã báo hàng về kho và chuyển sản phẩm sang hàng thường thành công!', 'success');
            const ordObj = res.data?.order || res.data || {};
            if (ordObj && (ordObj.id || ordObj.code)) applyLocalOrderUpdate(ordObj);
            if (api && typeof api.emitRealtimeSync === 'function') {
              api.emitRealtimeSync('PRODUCTS_UPDATED', {});
            }
            if (activeTab === 'products') loadProducts();
          } else {
            adminToast(res.message || 'Không thể cập nhật trạng thái đơn Pre-Order', 'error');
            throw new Error(res.message || 'Failed');
          }
        } catch (err) {
          adminToast('Lỗi cập nhật hàng về: ' + err.message, 'error');
          throw err;
        }
      }
    });
  }

  async function convertPreOrderProductToInStock(productId, productName) {
    const p = (cachedProducts || []).find(item => Number(item.id || item.ProductId) === Number(productId));
    const name = productName || p?.name || p?.Name || 'mô hình này';
    await adminConfirm({
      title: 'Chuyển mô hình Pre-Order sang Hàng Có Sẵn?',
      message: `Xác nhận lô mô hình <strong>"${escapeHtml(name)}"</strong> đã cập bến kho Biên Hòa?<br><div style="margin-top:6px; font-size:12px; color:#64748b;">• Sản phẩm sẽ mở bán ngay như hàng có sẵn.<br>• Tất cả đơn đặt cọc trước chứa mẫu xe này sẽ tự động cập nhật trạng thái <strong>Hàng đã về kho</strong>.</div>`,
      type: 'warning',
      confirmText: 'Chuyển sang Có Sẵn',
      onConfirm: async () => {
        try {
          const res = await api.put(`/api/admin/products/${productId}/convert-to-instock`, {});
          if (res && res.success) {
            adminToast(res.message || 'Đã chuyển mô hình sang trạng thái có sẵn tại kho thành công!', 'success');
            if (api && typeof api.emitRealtimeSync === 'function') {
              api.emitRealtimeSync('PRODUCTS_UPDATED', {});
              api.emitRealtimeSync('ORDERS_UPDATED', {});
            }
            if (activeTab === 'products') loadProducts();
            scheduleQuietAdminRefresh({ includeDashboard: activeTab === 'dashboard' });
          } else {
            adminToast(res?.message || 'Không thể chuyển đổi trạng thái mô hình', 'error');
            throw new Error(res?.message || 'Failed');
          }
        } catch (err) {
          adminToast('Lỗi: ' + err.message, 'error');
          throw err;
        }
      }
    });
  }

  window.convertPreOrderProductToInStock = convertPreOrderProductToInStock;
  window.markPreOrderArrivedAction = markPreOrderArrivedAction;

  // Orders
  window.loadOrders = loadOrders;
  window.setOrderTab = setOrderTab;
  window.setPreOrderSubStage = setPreOrderSubStage;
  window.handleOrderSearchDebounced = handleOrderSearchDebounced;
  window.handleOrderFilterChange = handleOrderFilterChange;
  window.filterPayosOrders = filterPayosOrders;
  window.applyOrderSlaFilter = applyOrderSlaFilter;
  window.jumpToOrdersWithSla = jumpToOrdersWithSla;
  window.toggleOrderQuickFilter = toggleOrderQuickFilter;
  window.toggleOrderAdvFilterPopover = toggleOrderAdvFilterPopover;
  window.closeOrderAdvFilterPopover = closeOrderAdvFilterPopover;
  window.clearAllOrderFilters = clearAllOrderFilters;
  window.toggleInlineSpxPopover = toggleInlineSpxPopover;
  window.closeInlineSpxPopover = closeInlineSpxPopover;
  window.pasteInlineSpxCode = pasteInlineSpxCode;
  window.saveInlineSpxTracking = saveInlineSpxTracking;
  window.goToOrderPage = goToOrderPage;
  window.viewOrderDetail = viewOrderDetail;
  window.changeOrderStatus = changeOrderStatus;
  window.confirmPaymentAction = confirmPaymentAction;
  window.markPreOrderArrivedAction = markPreOrderArrivedAction;
  window.handleProductStatusChange = handleProductStatusChange;
  window.updateExpectedDeliveryString = updateExpectedDeliveryString;
  window.setDepositPercentPreset = setDepositPercentPreset;
  window.syncDepositPercentToAmount = syncDepositPercentToAmount;
  window.openShipSpxModal = openShipSpxModal;
  window.copyShipSpxDispatchInfo = copyShipSpxDispatchInfo;
  window.pasteTrackingToInput = pasteTrackingToInput;
  window.saveSpxTrackingOnly = saveSpxTrackingOnly;
  window.confirmShipSpxSubmit = confirmShipSpxSubmit;
  window.openCancelOrderModal = openCancelOrderModal;
  window.confirmCancelOrderSubmit = confirmCancelOrderSubmit;
  window.setCancelReasonPreset = setCancelReasonPreset;
  window.changeOrderPageSize = changeOrderPageSize;
  window.markRefundedAction = markRefundedAction;
  window.exportOrdersToCSV = exportOrdersToCSV;
  window.togglePhoneMask = togglePhoneMask;
  window.copyOrderCode = copyOrderCode;
  window.printOrderInvoice = printOrderInvoice;
  window.copySpxFormattedAddress = copySpxFormattedAddress;
  window.copyCustomerAddressConfirmMsg = copyCustomerAddressConfirmMsg;
  window.toggleOrderAddressType = toggleOrderAddressType;

  // Customers, Roles, PIN & Audit Log ("Hộp đen")
  window.loadUsers = loadUsers;
  window.handleUserSearchDebounced = handleUserSearchDebounced;
  window.viewUserOrders = viewUserOrders;
  window.switchUser360Tab = switchUser360Tab;
  window.filterUser360Orders = filterUser360Orders;
  window.saveUser360AdminNotes = saveUser360AdminNotes;
  window.submitUser360PointsAdjust = submitUser360PointsAdjust;
  window.openCustomerChatFrom360 = openCustomerChatFrom360;
  window.copyUser360Text = copyUser360Text;
  window.openCreateUserModal = openCreateUserModal;
  window.openEditUserModal = openEditUserModal;
  window.handleAdminUserRoleSelectChange = handleAdminUserRoleSelectChange;
  window.saveAdminUser = saveAdminUser;
  window.openUserPinModal = openUserPinModal;
  window.submitAdminUserPin = submitAdminUserPin;
  window.toggleUserStatus = toggleUserStatus;
  window.changeUserRole = changeUserRole;
  window.deleteUserAction = deleteUserAction;
  window.loadAuditLogs = loadAuditLogs;
  window.handleAuditFilterChange = handleAuditFilterChange;
  window.handleAuditSearchDebounced = handleAuditSearchDebounced;
  window.resetAuditLogFilters = resetAuditLogFilters;
  window.goToAuditLogPage = goToAuditLogPage;
  window.loadSubscribers = loadSubscribers;
  window.handleSubscriberSearchDebounced = handleSubscriberSearchDebounced;
  window.deleteSubscriber = deleteSubscriber;
  window.selectNewsletterTemplateTopic = selectNewsletterTemplateTopic;
  window.setSubscriberTopicFilter = setSubscriberTopicFilter;
  window.toggleSubscriberCheckbox = toggleSubscriberCheckbox;
  window.selectAllVisibleSubscribers = selectAllVisibleSubscribers;
  window.openEditSubscriberModal = openEditSubscriberModal;
  window.saveSubscriberEdit = saveSubscriberEdit;
  window.sendBulkNewsletterEmails = sendBulkNewsletterEmails;
  window.sendSingleSubscriberEmail = sendSingleSubscriberEmail;
  window.updateNewsletterLivePreview = updateNewsletterLivePreview;
  window.insertNewsletterVar = insertNewsletterVar;
  window.loadNewsletterTemplate = loadNewsletterTemplate;
  window.saveNewsletterTemplate = saveNewsletterTemplate;
  window.sendTestNewsletterEmail = sendTestNewsletterEmail;
  window.loadStoreSettings = loadStoreSettings;
  window.saveStoreSettings = saveStoreSettings;

  // Notification Center & Audio Sound
  window.playOrderChimeSound = playOrderChimeSound;
  window.playNewOrderChime = playNewOrderChime;
  window.toggleAdminOrderSound = toggleAdminOrderSound;
  window.toggleAdminNotifDropdown = toggleAdminNotifDropdown;
  window.closeAdminNotifDropdown = closeAdminNotifDropdown;
  window.markAllAdminNotifsRead = markAllAdminNotifsRead;
  window.handleNotifItemClick = handleNotifItemClick;
  window.loadAdminNotifications = loadAdminNotifications;
  window.loadAdminNotificationsFromDb = loadAdminNotificationsFromDb;
  window.showAdminOrderAlertPopup = showAdminOrderAlertPopup;

  // Coupons Management
  window.loadCoupons = loadCoupons;
  window.openCouponModal = openCouponModal;
  window.handleSaveCoupon = handleSaveCoupon;
  window.handleToggleCouponStatus = handleToggleCouponStatus;
  window.handleDeleteCoupon = handleDeleteCoupon;
  window.handleDiscountTypeChange = handleDiscountTypeChange;

  // =====================================================================
  // CHAT & AI SUPPORT MANAGEMENT (PRO ADMIN ESCALATION CONSOLE v5 — ZERO-WASTE SYNC)
  // - Hiển thị dữ liệu thực tế sạch đẹp, không còn dấu ** markdown thô
  // - Ghim rõ câu hỏi khó khách hỏi trước đó + Ngữ cảnh các tin nhắn trước đó
  // - Cho phép trích dẫn trả lời trực tiếp từng câu hỏi cụ thể (Quote Reply)
  // - Chống gửi lặp tin nhắn (isAdminSendingReply mutex)
  // - Đồng bộ siêu nhẹ (clientHash / clientSig + Page Visibility API) giảm >95% băng thông
  // =====================================================================
  let activeAdminChatId = null;
  let currentAdminChatFilter = 'all';
  let currentAdminChatSearch = '';
  let adminChatPollInterval = null;
  let isAdminSendingReply = false;
  let activeReplyToMessageId = null;
  let activeReplyToPreviewText = '';
  let isAdminPendingPanelExpanded = false;
  let lastPendingQuestionsCache = [];
  let lastRenderedThreadSig = '';
  let lastAdminConvsHash = '';
  let lastAdminThreadServerSig = '';
  let adminChatSearchTimer = null;

  function stripChatMarkdownPlain(str) {
    if (!str) return '';
    return String(str)
      .replace(/\[PAYOS_CARD:([^|\]]+)[^\]]*\]/g, '[Thẻ thanh toán PayOS #$1]')
      .replace(/\*\*(.*?)\*\*/g, '$1')
      .replace(/\[([A-Z0-9][A-Z0-9\-_]{2,20})\]/g, (_, s) => (s === 'SKU' || s === 'ESCALATE' ? `[${s}]` : `#${s}`))
      .replace(/\s+/g, ' ')
      .trim();
  }

  function formatAdminChatRichText(str, isAdminBubble = false) {
    if (!str) return '';
    let html = escapeHtml(str);
    html = html.replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>');
    if (!isAdminBubble) {
      html = html.replace(/\[([A-Z0-9][A-Z0-9\-_]{2,20})\]/g, (full, s) => (s === 'SKU' || s === 'ESCALATE' ? full : `<span class="admin-msg-sku-pill">#${s}</span>`));
      html = html.replace(/#((?:MGT|MG|PR|KH|POP|INNO|TW)[A-Z0-9\-_]+)/g, '<span class="admin-msg-sku-pill">#$1</span>');
    }
    html = html.replace(/\n/g, '<br>');
    return html;
  }

  function formatAdminChatTimestamp(isoStr) {
    if (!isoStr) return '';
    const d = new Date(isoStr);
    if (isNaN(d.getTime())) return '';
    const now = new Date();
    const isToday = d.toDateString() === now.toDateString();
    const time = d.toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' });
    if (isToday) return time;
    const date = d.toLocaleDateString('vi-VN', { day: '2-digit', month: '2-digit' });
    return `${time} • ${date}`;
  }

  function getEscalationReasonLabel(reason) {
    const r = String(reason || '').toLowerCase();
    const isEn = getAdminLang() === 'en';
    if (r === 'complaint_defect') return isEn ? 'Complaint / Warranty' : 'Khiếu nại / Bảo hành sản phẩm';
    if (r === 'order_support' || r === 'order_or_complaint') return isEn ? 'Order / Shipping Support' : 'Xử lý Đơn hàng / Vận chuyển riêng';
    if (r === 'customer_request' || r === 'user_requested_human') return isEn ? 'Customer Requested Admin' : 'Khách yêu cầu gặp trực tiếp Admin';
    if (r === 'wholesale_deal' || r === 'wholesale_or_discount_negotiation') return isEn ? 'Wholesale / Custom Deal' : 'Hỏi nhập sỉ / Chiết khấu riêng';
    return isEn ? 'Escalated — Needs Admin Reply' : 'Câu hỏi ngoài dữ liệu AI — Cần Admin giải đáp';
  }

  function updateSidebarAndKpiSummary(summary) {
    if (!summary) return;
    const waitingConvs = Number(summary.waiting_conversations || 0);
    const totalPendingQs = Number(summary.total_pending_questions || waitingConvs || 0);
    const activeConvs = Number(summary.active_admin_conversations || 0);
    const botConvs = Number(summary.bot_handled_conversations || 0);
    const totalConvs = Number(summary.total_conversations || 0);

    // Cập nhật badge đỏ trên menu trái
    const badge = document.getElementById('sidebarChatCount');
    if (badge) {
      if (totalPendingQs > 0) {
        badge.textContent = totalPendingQs;
        badge.style.display = 'inline-block';
      } else {
        badge.style.display = 'none';
      }
    }

    // Cập nhật 4 thẻ KPI trên đầu trang Chat
    const kpiPending = document.getElementById('chatKpiPendingQuestions');
    const kpiActive = document.getElementById('chatKpiAdminActive');
    const kpiBot = document.getElementById('chatKpiBotActive');
    const kpiTotal = document.getElementById('chatKpiTotalConvs');
    if (kpiPending) kpiPending.textContent = totalPendingQs;
    if (kpiActive) kpiActive.textContent = activeConvs;
    if (kpiBot) kpiBot.textContent = botConvs;
    if (kpiTotal) kpiTotal.textContent = totalConvs;

    // Cập nhật số đếm trên 4 nút lọc
    const cntAll = document.getElementById('chatTabCntAll');
    const cntWaiting = document.getElementById('chatTabCntWaiting');
    const cntActive = document.getElementById('chatTabCntActive');
    const cntBot = document.getElementById('chatTabCntBot');
    if (cntAll) cntAll.textContent = totalConvs;
    if (cntWaiting) cntWaiting.textContent = waitingConvs;
    if (cntActive) cntActive.textContent = activeConvs;
    if (cntBot) cntBot.textContent = botConvs;
  }

  async function refreshAdminChatBadgeQuietly() {
    if (!currentAdminUser || !isAdminPinVerified(currentAdminUser) || document.hidden) return;
    try {
      const res = await api.get('/api/chat/admin/conversations', {
        status: 'all',
        clientHash: lastAdminConvsHash
      });
      if (res && res.hash) {
        lastAdminConvsHash = res.hash;
      }
      if (res && res.summary) {
        updateSidebarAndKpiSummary(res.summary);
      }
      if (res && res.unchanged) return;
      if (activeTab === 'chat' && res && Array.isArray(res.data) && currentAdminChatFilter === 'all' && !currentAdminChatSearch) {
        renderAdminConversationsList(res.data);
      }
    } catch (_) {}
  }

  function handleAdminChatSearchInput(val) {
    currentAdminChatSearch = String(val || '').trim();
    if (adminChatSearchTimer) clearTimeout(adminChatSearchTimer);
    adminChatSearchTimer = setTimeout(() => {
      loadAdminChats(false);
    }, 260);
  }

  async function loadAdminAiUsage() {
    const card = document.getElementById('aiQuotaMonitorCard');
    if (!card) return;
    try {
      const res = await api.get('/api/admin/ai-usage');
      if (!res || !res.success || !res.data) return;
      renderAdminAiUsage(res.data);
    } catch (err) {
      console.warn('[AI USAGE LOAD]:', err.message);
    }
  }

  function renderAdminAiUsage(data) {
    if (!data || !data.providers) return;
    const { dateVn, providers } = data;
    const gem = providers.gemini || {};
    const groq = providers.groq || {};
    const cf = providers.cloudflare || {};
    const local = providers.localFallback || {};

    const setTxt = (id, val) => {
      const el = document.getElementById(id);
      if (el) el.textContent = String(val);
    };
    const fmtNum = (n) => Number(n || 0).toLocaleString('vi-VN');

    setTxt('aiQuotaDateLabel', `Hôm nay ${dateVn || ''} (UTC+7)`);
    setTxt(
      'aiQuotaInlineSummary',
      `Gemini ${fmtNum(gem.usedCalls)}/${fmtNum(gem.dailyLimit)} • Groq ${fmtNum(groq.usedCalls)}/${fmtNum(groq.dailyLimit)} • CF ${fmtNum(cf.usedCalls)}/${fmtNum(cf.dailyLimit)}`
    );

    const primaryPill = document.getElementById('aiPrimaryStatusPill');
    if (primaryPill) {
      if (gem.configured && !(gem.cooldownSec > 0)) {
        primaryPill.className = 'ai-engine-status-pill';
        primaryPill.textContent = 'Đang chạy: Gemini Thinking + Tool DB';
      } else if (groq.configured && !(groq.cooldownSec > 0)) {
        primaryPill.className = 'ai-engine-status-pill is-warn';
        primaryPill.textContent = gem.cooldownSec > 0
          ? `Gemini tạm nghỉ (${gem.cooldownSec}s) • Đang gánh: Groq`
          : 'Đang chạy: Groq Tool DB';
      } else if (cf.configured && !(cf.cooldownSec > 0)) {
        primaryPill.className = 'ai-engine-status-pill is-warn';
        primaryPill.textContent = 'Đang gánh: Cloudflare Workers AI';
      } else {
        primaryPill.className = 'ai-engine-status-pill is-warn';
        primaryPill.textContent = 'Đang chạy: Bộ máy nội bộ';
      }
    }

    // Gemini Card — luôn hiển thị model chính (tránh ghi đè bằng tên model dự phòng khi gặp 429/404)
    const primaryGemModel = gem.defaultModel || 'gemini-3-flash-preview';
    setTxt('aiGeminiModelBadge', primaryGemModel);
    const gemState = document.getElementById('aiGeminiStateBadge');
    if (gemState) {
      if (!gem.configured) {
        gemState.className = 'ai-tier-badge is-off';
        gemState.textContent = 'Chưa gắn Key';
      } else if (gem.cooldownSec > 0) {
        gemState.className = 'ai-tier-badge is-warn';
        gemState.textContent = `Tạm nghỉ ${gem.cooldownSec}s`;
      } else {
        gemState.className = 'ai-tier-badge is-ready';
        gemState.textContent = 'Hoạt động';
      }
    }
    const gemPct = Math.min(100, Math.max(0, Number(gem.usedPct || 0)));
    const gemBar = document.getElementById('aiGeminiProgressBar');
    if (gemBar) {
      gemBar.style.width = `${gemPct}%`;
      gemBar.className = `ai-progress-fill${gemPct >= 90 ? ' is-danger' : (gemPct >= 75 ? ' is-warn' : '')}`;
    }
    setTxt('aiGeminiPctText', `${gemPct}%`);
    setTxt('aiGeminiUsedCalls', fmtNum(gem.usedCalls));
    setTxt('aiGeminiLimitCalls', fmtNum(gem.dailyLimit));
    const gemRemEl = document.getElementById('aiGeminiRemainCalls');
    if (gemRemEl) {
      gemRemEl.textContent = fmtNum(gem.remainingCalls);
      gemRemEl.className = gemPct >= 90 ? 'is-danger' : (gemPct >= 75 ? 'is-warn' : 'is-good');
    }
    const gt = gem.today || {};
    const gemFallbackNote = (gt.lastModel && gt.lastModel !== primaryGemModel)
      ? ` • Dự phòng gần nhất: ${gt.lastModel}`
      : '';
    setTxt(
      'aiGeminiSubMeta',
      `${fmtNum(gt.chatReplies)} câu trả lời • ${fmtNum(gt.toolCalls)} lượt Tool DB • ${fmtNum(gt.rateLimit429)} lần 429 • TB ${fmtNum(gt.avgLatencyMs)}ms${gemFallbackNote}`
    );

    // Groq Card
    setTxt('aiGroqModelBadge', groq.today?.lastModel || groq.defaultModel || 'qwen/qwen3.8-27b');
    const groqState = document.getElementById('aiGroqStateBadge');
    if (groqState) {
      if (!groq.configured) {
        groqState.className = 'ai-tier-badge';
        groqState.textContent = 'Tùy chọn (Chưa gắn)';
      } else if (groq.cooldownSec > 0) {
        groqState.className = 'ai-tier-badge is-warn';
        groqState.textContent = `Tạm nghỉ ${groq.cooldownSec}s`;
      } else {
        groqState.className = 'ai-tier-badge is-ready';
        groqState.textContent = 'Dự phòng sẵn sàng';
      }
    }
    const groqPct = Math.min(100, Math.max(0, Number(groq.usedPct || 0)));
    const groqBar = document.getElementById('aiGroqProgressBar');
    if (groqBar) {
      groqBar.style.width = `${groqPct}%`;
      groqBar.className = `ai-progress-fill is-groq${groqPct >= 90 ? ' is-danger' : (groqPct >= 75 ? ' is-warn' : '')}`;
    }
    setTxt('aiGroqPctText', `${groqPct}%`);
    setTxt('aiGroqUsedCalls', fmtNum(groq.usedCalls));
    setTxt('aiGroqLimitCalls', fmtNum(groq.dailyLimit));
    const groqRemEl = document.getElementById('aiGroqRemainCalls');
    if (groqRemEl) {
      groqRemEl.textContent = fmtNum(groq.remainingCalls);
      groqRemEl.className = groqPct >= 90 ? 'is-danger' : (groqPct >= 75 ? 'is-warn' : 'is-good');
    }
    const grt = groq.today || {};
    setTxt(
      'aiGroqSubMeta',
      grt.apiCalls > 0
        ? `${fmtNum(grt.chatReplies)} câu trả lời • ${fmtNum(grt.toolCalls)} lượt Tool DB • ${fmtNum(grt.rateLimit429)} lần 429 • TB ${fmtNum(grt.avgLatencyMs)}ms`
        : 'Tự động kích hoạt khi Gemini chạm hạn mức 429 hoặc phản hồi chậm'
    );

    // Cloudflare Workers AI Card (Tier 3)
    const cfRawModel = cf.today?.lastModel || cf.defaultModel || '@cf/meta/llama-3.3-70b-instruct-fp8-fast';
    setTxt('aiCfModelBadge', String(cfRawModel).replace('@cf/meta/', ''));
    const cfState = document.getElementById('aiCfStateBadge');
    if (cfState) {
      if (!cf.configured) {
        cfState.className = 'ai-tier-badge';
        cfState.textContent = 'Chưa gắn Key';
      } else if (cf.cooldownSec > 0) {
        cfState.className = 'ai-tier-badge is-warn';
        cfState.textContent = `Tạm nghỉ ${cf.cooldownSec}s`;
      } else {
        cfState.className = 'ai-tier-badge is-ready';
        cfState.textContent = 'Dự phòng sẵn sàng';
      }
    }
    const cfPct = Math.min(100, Math.max(0, Number(cf.usedPct || 0)));
    const cfBar = document.getElementById('aiCfProgressBar');
    if (cfBar) {
      cfBar.style.width = `${cfPct}%`;
      cfBar.className = `ai-progress-fill is-cloudflare${cfPct >= 90 ? ' is-danger' : (cfPct >= 75 ? ' is-warn' : '')}`;
    }
    setTxt('aiCfPctText', `${cfPct}%`);
    setTxt('aiCfUsedCalls', fmtNum(cf.usedCalls));
    setTxt('aiCfLimitCalls', fmtNum(cf.dailyLimit));
    const cfRemEl = document.getElementById('aiCfRemainCalls');
    if (cfRemEl) {
      cfRemEl.textContent = fmtNum(cf.remainingCalls);
      cfRemEl.className = cfPct >= 90 ? 'is-danger' : (cfPct >= 75 ? 'is-warn' : 'is-good');
    }
    const cft = cf.today || {};
    setTxt(
      'aiCfSubMeta',
      cft.apiCalls > 0
        ? `${fmtNum(cft.chatReplies)} câu trả lời • ${fmtNum(cft.toolCalls)} lượt Tool DB • ${fmtNum(cft.rateLimit429)} lần 429 • TB ${fmtNum(cft.avgLatencyMs)}ms`
        : (cf.configured ? 'Tự động gánh khi cả Gemini và Groq hết hạn mức' : 'Thêm CLOUDFLARE_ACCOUNT_ID & CLOUDFLARE_API_TOKEN trên Vercel')
    );

    // Local & 30d Card (Tier 4)
    const lt = local.today || {};
    const total30d = Number(gem.last30d?.chatReplies || 0) + Number(groq.last30d?.chatReplies || 0) + Number(cf.last30d?.chatReplies || 0) + Number(local.last30d?.chatReplies || 0);
    const tokensToday = Number(gt.totalTokens || 0) + Number(grt.totalTokens || 0) + Number(cft.totalTokens || 0);
    setTxt('aiLocalTodayReplies', fmtNum(lt.chatReplies || 0));
    setTxt('aiTotal30dReplies', fmtNum(total30d));
    setTxt('aiTotalTokensMeta', `Token hôm nay: ${fmtNum(tokensToday)} • Mini-Agent DB + FAQ Admin tự chạy 0đ khi hết quota`);

    const gemInput = document.getElementById('inputAiGeminiLimit');
    const groqInput = document.getElementById('inputAiGroqLimit');
    const cfInput = document.getElementById('inputAiCfLimit');
    if (gemInput && document.activeElement !== gemInput) gemInput.value = String(gem.dailyLimit || 500);
    if (groqInput && document.activeElement !== groqInput) groqInput.value = String(groq.dailyLimit || 1000);
    if (cfInput && document.activeElement !== cfInput) cfInput.value = String(cf.dailyLimit || 250);
  }

  function toggleAiQuotaEditBox(forceState) {
    if (!isCurrentSuperAdmin()) return;
    const card = document.getElementById('aiQuotaMonitorCard');
    if (card && card.classList.contains('is-collapsed') && forceState !== false) {
      toggleAiQuotaCollapse(false);
    }
    const drawer = document.getElementById('aiQuotaConfigDrawer');
    if (!drawer) return;
    const nextOpen = typeof forceState === 'boolean' ? forceState : drawer.style.display === 'none';
    drawer.style.display = nextOpen ? 'block' : 'none';
  }

  function toggleAiQuotaCollapse(forceCollapsed) {
    const card = document.getElementById('aiQuotaMonitorCard');
    const icon = document.getElementById('iconCollapseAiQuota');
    const lbl = document.getElementById('lblCollapseAiQuota');
    if (!card) return;
    const nextCollapsed = typeof forceCollapsed === 'boolean'
      ? forceCollapsed
      : !card.classList.contains('is-collapsed');
    card.classList.toggle('is-collapsed', nextCollapsed);
    if (icon) icon.className = nextCollapsed ? 'fa-solid fa-chevron-down' : 'fa-solid fa-chevron-up';
    if (lbl) lbl.textContent = nextCollapsed ? 'Xem hạn mức' : 'Thu gọn';
    try { localStorage.setItem('minigt_admin_ai_quota_collapsed', nextCollapsed ? '1' : '0'); } catch (_) {}
  }

  function applySavedAiQuotaCollapseState() {
    try {
      const saved = localStorage.getItem('minigt_admin_ai_quota_collapsed');
      // Mặc định thu gọn 1 dòng để dành toàn bộ màn hình cho Hộp thư & Tin nhắn
      toggleAiQuotaCollapse(saved !== '0');
    } catch (_) {
      toggleAiQuotaCollapse(true);
    }
  }
  applySavedAiQuotaCollapseState();

  function syncDesktopNotifButtonUI() {
    const btn = document.getElementById('btnEnableAdminDesktopNotif');
    if (!btn) return;
    if (typeof Notification === 'undefined' || Notification.permission === 'granted' || Notification.permission === 'denied') {
      btn.style.display = 'none';
    } else {
      btn.style.display = 'inline-flex';
    }
  }
  syncDesktopNotifButtonUI();

  async function requestAdminDesktopNotifPermission() {
    if (typeof Notification === 'undefined') return;
    try {
      const perm = await Notification.requestPermission();
      syncDesktopNotifButtonUI();
      if (perm === 'granted') {
        adminToast('Đã bật thông báo màn hình khi có tin nhắn khách hoặc đơn hàng mới!', 'success');
      }
    } catch (_) {}
  }
  window.requestAdminDesktopNotifPermission = requestAdminDesktopNotifPermission;

  async function saveAdminAiQuotaConfig() {
    if (!isCurrentSuperAdmin()) return;
    const gemVal = Math.max(10, parseInt(document.getElementById('inputAiGeminiLimit')?.value, 10) || 500);
    const groqVal = Math.max(10, parseInt(document.getElementById('inputAiGroqLimit')?.value, 10) || 1000);
    const cfVal = Math.max(10, parseInt(document.getElementById('inputAiCfLimit')?.value, 10) || 250);
    const btn = document.getElementById('btnSaveAiQuotaLimit');
    if (btn) btn.disabled = true;
    try {
      const res = await api.put('/api/admin/ai-usage/quota', {
        geminiDailyLimit: gemVal,
        groqDailyLimit: groqVal,
        cloudflareDailyLimit: cfVal
      });
      if (res && res.success && res.data) {
        renderAdminAiUsage(res.data);
        toggleAiQuotaEditBox(false);
        adminToast('Đã cập nhật ngưỡng theo dõi hạn mức AI!', 'success');
      }
    } catch (err) {
      adminToast(err.message || 'Không thể lưu cấu hình hạn mức AI', 'error');
    } finally {
      if (btn) btn.disabled = false;
    }
  }

  window.loadAdminAiUsage = loadAdminAiUsage;
  window.toggleAiQuotaEditBox = toggleAiQuotaEditBox;
  window.toggleAiQuotaCollapse = toggleAiQuotaCollapse;
  window.saveAdminAiQuotaConfig = saveAdminAiQuotaConfig;

  async function loadAdminChats(autoSelectFirst = false) {
    const listEl = document.getElementById('adminConversationsList');
    if (!listEl) return;

    try {
      const res = await api.get('/api/chat/admin/conversations', {
        status: currentAdminChatFilter,
        search: currentAdminChatSearch
      });
      if (currentAdminChatFilter === 'all' && !currentAdminChatSearch && res && res.hash) {
        lastAdminConvsHash = res.hash;
      }
      const convs = (res && Array.isArray(res.data)) ? res.data : [];
      if (res && res.summary) {
        updateSidebarAndKpiSummary(res.summary);
      }

      renderAdminConversationsList(convs);

      // Tự động mở cuộc hội thoại đầu tiên (ưu tiên cuộc hội thoại có câu hỏi chờ Admin!) khi Admin vừa mở tab
      if ((autoSelectFirst || !activeAdminChatId) && convs.length > 0 && activeTab === 'chat') {
        const stillExists = activeAdminChatId && convs.some(c => Number(c.id) === Number(activeAdminChatId));
        if (!stillExists) {
          selectAdminConversation(convs[0].id);
        }
      }
    } catch (err) {
      if (listEl) {
        listEl.innerHTML = `<div class="admin-chat-empty-list" style="color:#ef4444;">Không tải được danh sách hội thoại: ${escapeHtml(err.message)}</div>`;
      }
    }
  }

  function getInitials(name) {
    const parts = String(name || 'K').trim().split(/\s+/).filter(Boolean);
    if (parts.length === 0) return 'KH';
    if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
    return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
  }

  function getChatRetentionBadgeHtml(conv, compact = false) {
    if (!conv) return '';
    const isPinned = Boolean(conv.is_pinned ?? conv.isPinned);
    const isGuest = (conv.user_id == null);
    if (isPinned) {
      return `<span class="conv-pin-badge"><i class="fa-solid fa-thumbtack"></i> ${t('chat_pinned_badge', 'Đã ghim (Lưu vĩnh viễn)')}</span>`;
    }
    if (!isGuest) {
      return compact
        ? `<span class="conv-retention-badge is-permanent" style="font-size:9.5px; padding:1px 6px;"><i class="fa-solid fa-shield-halved"></i> ${t('chat_customer_perm_badge', 'Khách hàng • Lưu vĩnh viễn')}</span>`
        : `<span class="conv-retention-badge is-permanent"><i class="fa-solid fa-shield-halved"></i> ${t('chat_customer_perm_badge', 'Khách hàng • Lưu vĩnh viễn')}</span>`;
    }
    return compact
      ? `<span class="conv-retention-badge is-guest-7d" style="font-size:9.5px; padding:1px 6px;"><i class="fa-regular fa-clock"></i> ${t('chat_guest_7d_badge', 'Khách vãng lai • Tự xóa sau 7 ngày')}</span>`
      : `<span class="conv-retention-badge is-guest-7d"><i class="fa-regular fa-clock"></i> ${t('chat_guest_7d_badge', 'Khách vãng lai • Tự xóa sau 7 ngày')}</span>`;
  }

  function renderAdminConversationsList(conversations) {
    const listEl = document.getElementById('adminConversationsList');
    if (!listEl) return;

    if (!conversations || conversations.length === 0) {
      listEl.innerHTML = `
        <div class="admin-chat-empty-list">
          <i class="fa-solid fa-inbox" style="font-size:30px; margin-bottom:8px; display:block; color:#cbd5e1;"></i>
          ${escapeHtml(t('chat_empty_list', 'Chưa có cuộc hội thoại nào phù hợp trong danh mục này.'))}
        </div>
      `;
      return;
    }

    const isEn = (localStorage.getItem('minigt_lang') || 'vi') === 'en';
    listEl.innerHTML = conversations.map(c => {
      const cid = Number(c.id);
      const isSelected = Number(activeAdminChatId) === cid;
      const pendingCnt = Number(c.pending_count || 0);
      const unread = Number(c.unread_admin || 0);
      const needsReply = pendingCnt > 0 || c.status === 'waiting_admin' || (c.status === 'admin_joined' && unread > 0);
      const isPinned = Boolean(c.is_pinned ?? c.isPinned);

      const statusDotClass = needsReply
        ? 'is-urgent'
        : (c.status === 'admin_joined' ? 'is-admin' : (c.status === 'resolved' ? 'is-done' : 'is-bot'));
      const statusTitle = needsReply
        ? (isEn ? 'Needs Admin reply' : 'Cần Admin trả lời')
        : (c.status === 'admin_joined' ? (isEn ? 'Admin active' : 'Admin đang hỗ trợ') : (c.status === 'resolved' ? (isEn ? 'Resolved' : 'Đã hoàn tất') : 'Bé Bot AI'));

      const custName = c.customer_name || t('chat_guest_fallback', 'Khách vãng lai');
      const timeStr = formatAdminChatTimestamp(c.latest_pending_time || c.last_message_time || c.updated_at);

      const avatarSrc = c.customer_avatar ? resolveAdminImageUrl(c.customer_avatar) : '';
      const avatarHtml = avatarSrc
        ? `<img src="${escapeHtml(avatarSrc)}" alt="${escapeHtml(custName)}" onerror="this.parentElement.textContent='${escapeHtml(getInitials(custName))}'">`
        : escapeHtml(getInitials(custName));

      const rawPreview = c.latest_pending_question
        ? stripChatMarkdownPlain(c.latest_pending_question)
        : stripChatMarkdownPlain(c.last_message || (isEn ? 'No messages yet' : 'Chưa có nội dung'));
      const previewPrefix = c.latest_pending_question
        ? ''
        : (c.last_sender_type === 'admin' ? (isEn ? 'You: ' : 'Bạn: ') : (c.last_sender_type === 'bot' ? 'AI: ' : ''));

      const alertCount = Math.max(pendingCnt, unread);
      const rightPillHtml = alertCount > 0
        ? `<span class="conv-unread-pill" title="${escapeHtml(statusTitle)}">${alertCount > 9 ? '9+' : alertCount}</span>`
        : `<span class="conv-mini-status ${statusDotClass}">${c.status === 'admin_joined' ? 'Admin' : (c.status === 'resolved' ? 'Xong' : 'AI')}</span>`;

      const custUserId = (c.user_id != null && Number(c.user_id) > 0) ? Number(c.user_id) : 0;
      const avatarClickAttr = custUserId > 0
        ? ` onclick="event.stopPropagation(); openAdminChatCustomerProfile(${custUserId})" title="${escapeHtml(isEn ? 'View Customer 360° profile' : 'Bấm để xem Hồ sơ khách hàng 360°')}"`
        : '';

      return `
        <div class="admin-conv-item compact ${needsReply ? 'has-pending' : ''} ${unread > 0 ? 'has-unread' : ''} ${isSelected ? 'selected' : ''} ${isPinned ? 'is-pinned' : ''}" onclick="selectAdminConversation(${cid})">
          <div class="conv-compact-row">
            <div class="conv-avatar-wrap ${custUserId > 0 ? 'is-profile-link' : ''}"${avatarClickAttr}>
              <div class="conv-avatar">${avatarHtml}</div>
              <span class="conv-status-dot ${statusDotClass}" title="${escapeHtml(statusTitle)}"></span>
            </div>
            <div class="conv-compact-body">
              <div class="conv-name-row">
                <span class="conv-cust-name">${isPinned ? '<i class="fa-solid fa-thumbtack conv-pin-inline" title="Đã ghim"></i> ' : ''}${escapeHtml(custName)}</span>
                <div class="conv-meta-right">
                  <button type="button" class="conv-quick-pin-btn ${isPinned ? 'active' : ''}" onclick="event.stopPropagation(); togglePinAdminConversation(${cid}, ${!isPinned})" title="${escapeHtml(t('chat_btn_pin_tip', 'Ghim / Lưu cuộc trò chuyện'))}">
                    <i class="fa-solid fa-thumbtack"></i>
                  </button>
                  <span class="conv-time">${escapeHtml(timeStr)}</span>
                </div>
              </div>
              <div class="conv-preview-row">
                <span class="conv-last-msg ${c.latest_pending_question ? 'is-pending-q' : ''}">${escapeHtml(previewPrefix + rawPreview)}</span>
                ${rightPillHtml}
              </div>
            </div>
          </div>
        </div>
      `;
    }).join('');
  }

  function setAdminChatFilter(filter) {
    currentAdminChatFilter = filter;
    const map = {
      all: 'chatFilterAll',
      waiting_admin: 'chatFilterWaiting',
      admin_joined: 'chatFilterActive',
      bot_active: 'chatFilterBot'
    };
    Object.entries(map).forEach(([key, btnId]) => {
      const btn = document.getElementById(btnId);
      if (btn) btn.classList.toggle('active', key === filter);
    });
    loadAdminChats(true);
  }

  function startAdminQuoteReply(msgId, questionText) {
    activeReplyToMessageId = Number(msgId) || null;
    activeReplyToPreviewText = stripChatMarkdownPlain(questionText || '').slice(0, 140);

    const bar = document.getElementById('adminReplyQuoteBar');
    const txt = document.getElementById('adminReplyQuoteText');
    const input = document.getElementById('adminReplyInput');

    if (bar && txt && activeReplyToMessageId) {
      txt.textContent = `«${activeReplyToPreviewText}»`;
      bar.style.display = 'flex';
    }
    if (input) {
      input.placeholder = getAdminLang() === 'en'
        ? `Reply to question: "${activeReplyToPreviewText.slice(0, 55)}..."`
        : `Nhập câu trả lời cho câu hỏi: "${activeReplyToPreviewText.slice(0, 55)}..."`;
      input.focus();
    }
    jumpToAdminChatMsg(msgId);
  }

  function clearAdminReplyQuote() {
    activeReplyToMessageId = null;
    activeReplyToPreviewText = '';
    const bar = document.getElementById('adminReplyQuoteBar');
    const input = document.getElementById('adminReplyInput');
    if (bar) bar.style.display = 'none';
    if (input) input.placeholder = t('chat_reply_placeholder', 'Nhập câu trả lời trực tiếp gửi tới khách hàng (Enter để gửi)...');
  }

  function jumpToAdminChatMsg(msgId) {
    const threadEl = document.getElementById('adminChatMessagesThread');
    if (!threadEl || !msgId) return;
    const row = threadEl.querySelector(`[data-admin-msg-id="${msgId}"]`);
    if (row) {
      row.scrollIntoView({ behavior: 'smooth', block: 'center' });
      row.classList.add('highlight-flash');
      setTimeout(() => row.classList.remove('highlight-flash'), 2000);
    }
  }

  function insertAdminQuickReply(templateText) {
    const input = document.getElementById('adminReplyInput');
    if (!input) return;
    input.value = templateText;
    input.focus();
  }

  async function resolveSinglePendingQuestion(msgId) {
    if (!activeAdminChatId || !msgId) return;
    try {
      const res = await api.put(`/api/chat/admin/conversations/${activeAdminChatId}/questions/${msgId}/resolve`, {});
      if (Number(activeReplyToMessageId) === Number(msgId)) {
        clearAdminReplyQuote();
      }
      const handedBack = Boolean(res && res.data && res.data.handedBackToBot);
      if (handedBack) {
        isAdminPendingPanelExpanded = false;
      }
      adminToast(
        handedBack
          ? 'Đã xử lý xong & bàn giao lại cho Bé Bot AI!'
          : 'Đã đánh dấu câu hỏi này là đã xử lý!',
        'success'
      );
      await refreshActiveAdminChatThread(true);
      loadAdminChats(false);
    } catch (err) {
      adminToast('Không thể cập nhật câu hỏi: ' + err.message, 'error');
    }
  }

  function toggleAdminPendingQuestionsPanel(forceOpen) {
    isAdminPendingPanelExpanded = typeof forceOpen === 'boolean'
      ? forceOpen
      : !isAdminPendingPanelExpanded;
    renderAdminPendingQuestionsPanel(lastPendingQuestionsCache);
  }
  window.toggleAdminPendingQuestionsPanel = toggleAdminPendingQuestionsPanel;

  function openAdminChatCustomerProfile(userId) {
    const uid = Number(userId || 0);
    if (uid <= 0) {
      adminToast('Khách vãng lai chưa đăng nhập tài khoản — chỉ có thể xem lịch sử chat hoặc tra mã đơn.', 'info');
      return;
    }
    if (!isCurrentSuperAdmin()) {
      adminToast('Chức năng xem Hồ sơ khách hàng 360° chỉ dành cho Super Admin.', 'warning');
      return;
    }
    if (typeof viewUserOrders === 'function') {
      viewUserOrders(uid, 'overview');
    }
  }
  window.openAdminChatCustomerProfile = openAdminChatCustomerProfile;

  function renderAdminHeaderInfo(conv, pendingQuestions = [], totalMsgs = 0) {
    const titleEl = document.getElementById('adminChatCustomerTitle');
    const subEl = document.getElementById('adminChatCustomerSub');
    const avatarEl = document.getElementById('adminChatCustAvatar');
    const statusPill = document.getElementById('adminChatStatusBadge');
    const retentionBadge = document.getElementById('adminChatRetentionBadge');
    const pinBtn = document.getElementById('btnAdminTogglePinChat');
    const pinLbl = document.getElementById('btnAdminTogglePinChatLabel');
    const actionsEl = document.getElementById('adminChatActions');
    const composerWrap = document.getElementById('adminChatComposerWrap');

    const isEn = (localStorage.getItem('minigt_lang') || 'vi') === 'en';
    const custName = conv.customer_name || t('chat_guest_fallback', 'Khách vãng lai');
    const custUserId = (conv.user_id != null && Number(conv.user_id) > 0) ? Number(conv.user_id) : 0;

    if (titleEl) {
      titleEl.textContent = custName;
      titleEl.classList.toggle('is-profile-link', custUserId > 0);
      titleEl.title = custUserId > 0
        ? (isEn ? 'Click to view Customer 360° profile' : 'Bấm để xem Hồ sơ khách hàng 360°')
        : (isEn ? 'Guest customer (no account)' : 'Khách vãng lai chưa có tài khoản');
      titleEl.onclick = () => openAdminChatCustomerProfile(custUserId);
    }

    if (avatarEl) {
      const avSrc = conv.customer_avatar ? resolveAdminImageUrl(conv.customer_avatar) : '';
      avatarEl.innerHTML = avSrc
        ? `<img src="${escapeHtml(avSrc)}" alt="${escapeHtml(custName)}" onerror="this.parentElement.textContent='${escapeHtml(getInitials(custName))}'">`
        : escapeHtml(getInitials(custName));
      avatarEl.classList.toggle('is-profile-link', custUserId > 0);
      avatarEl.title = custUserId > 0
        ? (isEn ? 'Click to view Customer 360° profile' : 'Bấm để xem Hồ sơ khách hàng 360°')
        : (isEn ? 'Guest customer (no account)' : 'Khách vãng lai chưa có tài khoản');
      avatarEl.onclick = () => openAdminChatCustomerProfile(custUserId);
    }

    if (statusPill) {
      statusPill.style.display = 'inline-flex';
      statusPill.onclick = null;
      statusPill.style.cursor = 'default';
      statusPill.removeAttribute('title');
      if (pendingQuestions.length > 0 || conv.status === 'waiting_admin') {
        statusPill.className = 'admin-chat-status-pill conv-badge urgent is-clickable';
        statusPill.style.cursor = 'pointer';
        statusPill.title = isEn ? 'Click to show/hide pending questions' : 'Bấm để mở/thu gọn câu hỏi chờ Admin giải đáp';
        statusPill.onclick = () => toggleAdminPendingQuestionsPanel();
        statusPill.innerHTML = `<i class="fa-solid fa-bell"></i> ${pendingQuestions.length > 0 ? `${pendingQuestions.length} ${isEn ? 'pending' : 'câu hỏi chờ giải đáp'}` : (isEn ? 'Waiting Admin' : 'Chờ Admin phản hồi')}`;
      } else if (conv.status === 'admin_joined') {
        statusPill.className = 'admin-chat-status-pill conv-badge admin';
        statusPill.innerHTML = `<i class="fa-solid fa-headset"></i> ${t('chat_kpi_active', 'Admin đang hỗ trợ')}`;
      } else if (conv.status === 'resolved') {
        statusPill.className = 'admin-chat-status-pill conv-badge resolved';
        statusPill.innerHTML = `<i class="fa-solid fa-check-double"></i> ${t('chat_btn_resolve', 'Đã hoàn tất')}`;
      } else {
        statusPill.className = 'admin-chat-status-pill conv-badge bot';
        statusPill.innerHTML = `<i class="fa-solid fa-wand-magic-sparkles"></i> ${t('chat_kpi_bot', 'Bé Bot AI tự giải đáp')}`;
      }
    }

    const isPinned = Boolean(conv.is_pinned ?? conv.isPinned);
    if (retentionBadge) {
      retentionBadge.style.display = 'inline-flex';
      if (isPinned) {
        retentionBadge.className = 'conv-retention-badge is-pinned';
        retentionBadge.innerHTML = `<i class="fa-solid fa-thumbtack"></i> ${t('chat_pinned_badge', 'Đã ghim (Lưu vĩnh viễn)')}`;
      } else if (conv.user_id != null) {
        retentionBadge.className = 'conv-retention-badge is-permanent';
        retentionBadge.innerHTML = `<i class="fa-solid fa-shield-halved"></i> ${t('chat_customer_perm_badge', 'Khách hàng • Lưu vĩnh viễn')}`;
      } else {
        retentionBadge.className = 'conv-retention-badge is-guest-7d';
        retentionBadge.innerHTML = `<i class="fa-regular fa-clock"></i> ${t('chat_guest_7d_badge', 'Khách vãng lai • Tự xóa sau 7 ngày')}`;
      }
    }

    if (pinBtn) {
      pinBtn.classList.toggle('is-pinned', isPinned);
      pinBtn.dataset.pinned = isPinned ? '1' : '0';
    }
    if (pinLbl) {
      pinLbl.textContent = isPinned
        ? t('chat_btn_unpin', 'Đã ghim (Bỏ ghim)')
        : t('chat_btn_pin', 'Ghim / Lưu cuộc trò chuyện');
    }

    if (subEl) {
      const chips = [];
      if (conv.customer_email) {
        chips.push(`<span class="cust-info-chip"><i class="fa-regular fa-envelope"></i> ${escapeHtml(conv.customer_email)}</span>`);
      }
      if (conv.customer_phone) {
        const cleanPhone = String(conv.customer_phone).replace(/\D/g, '');
        chips.push(`<a href="https://zalo.me/${escapeHtml(cleanPhone)}" target="_blank" rel="noopener" class="cust-info-chip" style="color:#0284c7;text-decoration:none;" title="Zalo"><i class="fa-solid fa-phone"></i> ${escapeHtml(conv.customer_phone)} (Zalo)</a>`);
      }
      chips.push(`<span class="cust-info-chip"><i class="fa-regular fa-comments"></i> ${t('chat_total_msgs', 'Tổng')} ${totalMsgs} ${t('chat_msgs_unit', 'tin nhắn')}</span>`);
      subEl.innerHTML = chips.join('');
    }

    if (actionsEl) actionsEl.style.display = 'flex';
    if (composerWrap) composerWrap.style.display = 'flex';
  }

  function renderAdminPendingQuestionsPanel(pendingQuestions) {
    const panel = document.getElementById('adminPendingQuestionsPanel');
    if (!panel) return;

    lastPendingQuestionsCache = Array.isArray(pendingQuestions) ? pendingQuestions : [];

    if (lastPendingQuestionsCache.length === 0) {
      panel.style.display = 'none';
      panel.classList.remove('is-expanded');
      panel.innerHTML = '';
      return;
    }

    const isEn = getAdminLang() === 'en';
    const firstQ = lastPendingQuestionsCache[0];
    const firstPreview = stripChatMarkdownPlain(firstQ?.question || '').slice(0, 72);
    const singleQuickDoneBtn = lastPendingQuestionsCache.length === 1
      ? `<button type="button" class="btn-pq-bar-done" onclick="event.stopPropagation(); resolveSinglePendingQuestion(${Number(firstQ.id)})" title="Đánh dấu đã xử lý & bàn giao lại Bé Bot AI">
           <i class="fa-solid fa-check"></i> ${escapeHtml(t('chat_btn_mark_done', 'Đã xử lý'))}
         </button>`
      : '';

    panel.style.display = 'block';
    panel.classList.toggle('is-expanded', isAdminPendingPanelExpanded);

    const expandedListHtml = isAdminPendingPanelExpanded ? `
      <div class="pending-panel-drawer">
        ${lastPendingQuestionsCache.map(pq => {
          const prior = Array.isArray(pq.priorContext) ? pq.priorContext : [];
          const priorHtml = prior.length > 0 ? `
            <div class="pq-prior-context">
              <div class="pq-prior-title"><i class="fa-solid fa-clock-rotate-left"></i> ${escapeHtml(t('chat_prior_context_title', 'Ngữ cảnh tin nhắn ngay trước đó:'))}</div>
              ${prior.map(pm => {
                const roleCls = pm.sender_type === 'admin' ? 'admin' : (pm.sender_type === 'bot' ? 'bot' : 'user');
                const roleLbl = pm.sender_type === 'admin' ? 'Admin:' : (pm.sender_type === 'bot' ? `${t('chat_bot_name', 'Bé Bot AI')}:` : (isEn ? 'Customer:' : 'Khách hỏi:'));
                return `<div class="pq-prior-line"><span class="p-role ${roleCls}">${roleLbl}</span> ${escapeHtml(stripChatMarkdownPlain(pm.message))}</div>`;
              }).join('')}
            </div>
          ` : '';

          const followUpHtml = Number(pq.followUpUserMsgs || 0) > 0
            ? `<span class="pq-followup-note">${isEn ? `+${pq.followUpUserMsgs} follow-ups` : `Khách nhắn thêm ${pq.followUpUserMsgs} tin`}</span>`
            : '';

          const safeJsQ = JSON.stringify(String(pq.question || '')).replace(/"/g, '&quot;');

          return `
            <div class="pending-question-card">
              <div class="pq-top-row">
                <div style="display:flex; align-items:center; gap:6px; flex-wrap:wrap;">
                  <span class="pq-reason-badge">${escapeHtml(getEscalationReasonLabel(pq.reason))}</span>
                  ${followUpHtml}
                </div>
                <span class="pq-time"><i class="fa-regular fa-clock"></i> ${escapeHtml(formatAdminChatTimestamp(pq.created_at))}</span>
              </div>
              ${priorHtml}
              <div class="pq-main-row">
                <div class="pq-question-text">
                  <span class="q-prefix">${escapeHtml(t('chat_question_prefix', 'Câu hỏi:'))}</span> «${escapeHtml(pq.question)}»
                </div>
                <div class="pq-actions">
                  <button type="button" class="btn-pq-reply" onclick="toggleAdminPendingQuestionsPanel(false); startAdminQuoteReply(${pq.id}, ${safeJsQ})">
                    <i class="fa-solid fa-reply"></i> ${escapeHtml(t('chat_btn_reply_this', 'Trả lời câu này'))}
                  </button>
                  <button type="button" class="btn-pq-done" onclick="resolveSinglePendingQuestion(${pq.id})">
                    <i class="fa-solid fa-check"></i> ${escapeHtml(t('chat_btn_mark_done', 'Đã xử lý'))}
                  </button>
                </div>
              </div>
            </div>
          `;
        }).join('')}
      </div>
    ` : '';

    panel.innerHTML = `
      <div class="pending-panel-toggle-bar" onclick="toggleAdminPendingQuestionsPanel()" role="button" tabindex="0">
        <div class="pending-bar-left">
          <span class="pending-bar-badge"><i class="fa-solid fa-bell"></i> ${lastPendingQuestionsCache.length}</span>
          <span class="pending-bar-label">${isEn ? 'Needs Admin reply:' : 'Cần Admin giải đáp:'}</span>
          <span class="pending-bar-preview">«${escapeHtml(firstPreview)}${String(firstQ?.question || '').length > 72 ? '…' : ''}»</span>
        </div>
        <div class="pending-bar-right">
          ${singleQuickDoneBtn}
          <button type="button" class="btn-pq-bar-toggle" onclick="event.stopPropagation(); toggleAdminPendingQuestionsPanel()">
            <span>${isAdminPendingPanelExpanded ? (isEn ? 'Collapse' : 'Thu gọn') : (isEn ? 'View details' : 'Xem chi tiết')}</span>
            <i class="fa-solid ${isAdminPendingPanelExpanded ? 'fa-chevron-up' : 'fa-chevron-down'}"></i>
          </button>
        </div>
      </div>
      ${expandedListHtml}
    `;
  }

  function renderAdminChatMessages(messages, conv, pendingQuestions = [], forceScroll = false) {
    const threadEl = document.getElementById('adminChatMessagesThread');
    if (!threadEl) return;

    const sig = JSON.stringify(
      (messages || []).map(m => `${m.id}:${m.escalation_resolved ? 1 : 0}:${m.needs_admin_reply ? 1 : 0}`)
    ) + `|p:${(pendingQuestions || []).length}|c:${conv ? conv.id : 0}|lang:${getAdminLang()}`;

    if (!forceScroll && sig === lastRenderedThreadSig) {
      return;
    }
    lastRenderedThreadSig = sig;

    renderAdminHeaderInfo(conv, pendingQuestions, (messages || []).length);
    renderAdminPendingQuestionsPanel(pendingQuestions);

    // Tự động chọn sẵn câu hỏi đang chờ đầu tiên vào thanh trích dẫn nếu Admin chưa chọn câu nào khác
    if (Array.isArray(pendingQuestions) && pendingQuestions.length > 0 && !activeReplyToMessageId) {
      const firstPq = pendingQuestions[0];
      activeReplyToMessageId = Number(firstPq.id);
      activeReplyToPreviewText = stripChatMarkdownPlain(firstPq.question).slice(0, 140);
      const bar = document.getElementById('adminReplyQuoteBar');
      const txt = document.getElementById('adminReplyQuoteText');
      if (bar && txt) {
        txt.textContent = `«${activeReplyToPreviewText}»`;
        bar.style.display = 'flex';
      }
    } else if ((!pendingQuestions || pendingQuestions.length === 0) && activeReplyToMessageId) {
      clearAdminReplyQuote();
    }

    if (!messages || messages.length === 0) {
      threadEl.innerHTML = `<div class="admin-chat-empty-list" style="margin:auto;">${escapeHtml(t('chat_no_messages', 'Chưa có tin nhắn nào trong cuộc hội thoại này.'))}</div>`;
      return;
    }

    const isEnThread = getAdminLang() === 'en';
    const localeThread = isEnThread ? 'en-US' : 'vi-VN';
    let lastDateStr = '';
    const htmlParts = [];

    messages.forEach(m => {
      if (m.created_at) {
        const dObj = new Date(m.created_at);
        if (!isNaN(dObj.getTime())) {
          const dLabel = dObj.toDateString() === new Date().toDateString()
            ? t('date_today', 'Hôm nay')
            : dObj.toLocaleDateString(localeThread, { day: '2-digit', month: '2-digit', year: 'numeric' });
          if (dLabel !== lastDateStr) {
            lastDateStr = dLabel;
            htmlParts.push(`<div class="admin-msg-date-sep">${escapeHtml(dLabel)}</div>`);
          }
        }
      }

      if (m.sender_type === 'system') {
        htmlParts.push(`<div class="admin-chat-system-divider"><span><i class="fa-solid fa-code-merge"></i> ${escapeHtml(m.message || '')}</span></div>`);
        return;
      }

      const isUser = m.sender_type === 'user';
      const isAdmin = m.sender_type === 'admin';
      const needsReply = isUser && Boolean(m.needs_admin_reply) && !Boolean(m.escalation_resolved);
      const resolvedEsc = isUser && Boolean(m.needs_admin_reply) && Boolean(m.escalation_resolved);

      const roleClass = isAdmin ? 'from-admin' : (isUser ? 'from-user' : 'from-bot');
      const senderClass = isAdmin ? 'admin' : (isUser ? 'user' : 'bot');
      const senderIcon = isAdmin ? 'fa-user-shield' : (isUser ? 'fa-user' : 'fa-wand-magic-sparkles');
      const senderName = isAdmin
        ? (m.sender_name || t('chat_admin_name', 'Admin Showroom'))
        : (isUser ? (m.sender_name || conv.customer_name || t('cust_fallback_name', 'Khách hàng')) : t('chat_bot_name', 'Bé Bot AI Săn Xe'));

      const timeStr = m.created_at
        ? new Date(m.created_at).toLocaleTimeString(localeThread, { hour: '2-digit', minute: '2-digit' })
        : '';

      const quoteInsideBubble = (isAdmin && m.reply_to_preview) ? `
        <div class="admin-bubble-quote">
          <span class="abq-lbl"><i class="fa-solid fa-reply"></i> ${escapeHtml(t('chat_replying_to', 'Trả lời câu hỏi của khách:'))}</span>
          <span class="abq-txt">«${escapeHtml(m.reply_to_preview)}»</span>
        </div>
      ` : '';

      const safeJsMsg = JSON.stringify(String(m.message || '')).replace(/"/g, '&quot;');
      let footExtra = '';
      if (needsReply) {
        footExtra = `
          <span class="msg-esc-flag pending"><i class="fa-solid fa-triangle-exclamation"></i> ${escapeHtml(t('chat_bot_need_reply', 'Bot chưa hiểu • Cần trả lời'))}</span>
          <button type="button" class="btn-inline-quote-reply" onclick="startAdminQuoteReply(${m.id}, ${safeJsMsg})">
            <i class="fa-solid fa-reply"></i> ${escapeHtml(t('chat_btn_reply_this', 'Trả lời câu này'))}
          </button>
        `;
      } else if (resolvedEsc) {
        footExtra = `<span class="msg-esc-flag done"><i class="fa-solid fa-circle-check"></i> ${escapeHtml(t('chat_escalated_done', 'Đã phản hồi'))}</span>`;
      } else if (isUser) {
        footExtra = `
          <button type="button" class="btn-inline-quote-reply" style="opacity:0.75;" onclick="startAdminQuoteReply(${m.id}, ${safeJsMsg})">
            <i class="fa-solid fa-reply"></i> ${escapeHtml(t('chat_btn_quote', 'Trích dẫn'))}
          </button>
        `;
      }

      htmlParts.push(`
        <div class="admin-msg-row ${roleClass} ${needsReply ? 'needs-reply' : ''}" data-admin-msg-id="${m.id}">
          <span class="admin-msg-sender ${senderClass}">
            <i class="fa-solid ${senderIcon}"></i> ${escapeHtml(senderName)}
          </span>
          <div class="admin-msg-bubble">${quoteInsideBubble}${formatAdminChatRichText(m.message, isAdmin)}</div>
          <div class="admin-msg-foot">
            <span>${escapeHtml(timeStr)}</span>
            ${footExtra}
          </div>
        </div>
      `);
    });

    threadEl.innerHTML = htmlParts.join('');
    threadEl.scrollTop = threadEl.scrollHeight;
  }

  async function refreshActiveAdminChatThread(forceScroll = false) {
    if (!activeAdminChatId) return;
    if (!forceScroll && document.hidden) return;
    try {
      const res = await api.get(`/api/chat/admin/conversations/${activeAdminChatId}/messages`, {
        clientSig: forceScroll ? '' : lastAdminThreadServerSig
      });
      if (res && res.data) {
        if (res.data.unchanged) return;
        if (res.data.sig) {
          lastAdminThreadServerSig = res.data.sig;
        }
        renderAdminChatMessages(
          res.data.messages,
          res.data.conversation,
          res.data.pendingQuestions || [],
          forceScroll
        );
      }
    } catch (_) {}
  }

  async function selectAdminConversation(convId) {
    activeAdminChatId = Number(convId);
    isAdminPendingPanelExpanded = false;
    lastPendingQuestionsCache = [];
    lastRenderedThreadSig = '';
    lastAdminThreadServerSig = '';
    clearAdminReplyQuote();
    loadAdminChats(false);

    const threadEl = document.getElementById('adminChatMessagesThread');
    if (threadEl) {
      threadEl.innerHTML = '<div class="admin-chat-empty-list" style="margin:auto;"><i class="fa-solid fa-circle-notch fa-spin"></i> Đang tải chi tiết cuộc hội thoại...</div>';
    }

    try {
      const res = await api.get(`/api/chat/admin/conversations/${activeAdminChatId}/messages`);
      if (res && res.data) {
        if (res.data.sig) {
          lastAdminThreadServerSig = res.data.sig;
        }
        renderAdminChatMessages(
          res.data.messages,
          res.data.conversation,
          res.data.pendingQuestions || [],
          true
        );

        if (adminChatPollInterval) clearInterval(adminChatPollInterval);
        adminChatPollInterval = setInterval(() => {
          if (activeTab === 'chat' && activeAdminChatId === Number(convId) && !isAdminSendingReply) {
            refreshActiveAdminChatThread(false);
          }
        }, 3500);
      }
    } catch (err) {
      if (threadEl) {
        threadEl.innerHTML = `<div class="admin-chat-empty-list" style="margin:auto;color:#ef4444;">Lỗi tải tin nhắn: ${escapeHtml(err.message)}</div>`;
      }
    }
  }

  async function handleAdminSendReply(e) {
    if (e && e.preventDefault) e.preventDefault();
    if (!activeAdminChatId || isAdminSendingReply) return;

    const input = document.getElementById('adminReplyInput');
    const btn = document.getElementById('adminReplySendBtn');
    if (!input) return;

    const text = input.value.trim();
    if (!text) return;

    isAdminSendingReply = true;
    const replyToId = activeReplyToMessageId;
    input.value = '';
    if (btn) btn.disabled = true;

    try {
      const res = await api.post(`/api/chat/admin/conversations/${activeAdminChatId}/reply`, {
        message: text,
        replyToMessageId: replyToId
      });
      if (res && res.data) {
        clearAdminReplyQuote();
        await refreshActiveAdminChatThread(true);
        await loadAdminChats(false);

        if (api && typeof api.emitRealtimeSync === 'function') {
          api.emitRealtimeSync('CHAT_ADMIN_REPLIED', {
            conversationId: activeAdminChatId,
            replyToMessageId: replyToId
          });
        }
        adminToast('Đã gửi phản hồi trực tiếp tới khách hàng!', 'success');
      }
    } catch (err) {
      input.value = text;
      adminToast('Lỗi gửi phản hồi: ' + err.message, 'error');
    } finally {
      isAdminSendingReply = false;
      if (btn) btn.disabled = false;
      input.focus();
    }
  }

  async function setAdminConversationStatus(status) {
    if (!activeAdminChatId) return;
    try {
      await api.put(`/api/chat/admin/conversations/${activeAdminChatId}/status`, { status });
      clearAdminReplyQuote();
      adminToast(
        status === 'resolved'
          ? 'Đã đánh dấu hoàn tất toàn bộ câu hỏi của khách!'
          : 'Đã giao lại cuộc hội thoại cho Bé Bot AI tự động!',
        'success'
      );
      await refreshActiveAdminChatThread(true);
      await loadAdminChats(false);
      if (api && typeof api.emitRealtimeSync === 'function') {
        api.emitRealtimeSync('CHAT_STATUS_CHANGED', { conversationId: activeAdminChatId, status });
      }
    } catch (err) {
      adminToast('Lỗi cập nhật trạng thái: ' + err.message, 'error');
    }
  }

  async function togglePinAdminConversation(convIdParam = null, explicitPinned = null) {
    const targetId = Number(convIdParam || activeAdminChatId);
    if (!targetId) return;
    try {
      const pinBtn = document.getElementById('btnAdminTogglePinChat');
      const curPinned = (explicitPinned !== null) ? !Boolean(explicitPinned) : (pinBtn && pinBtn.dataset.pinned === '1');
      const nextPinned = explicitPinned !== null ? Boolean(explicitPinned) : !curPinned;
      const res = await api.patch(`/api/chat/admin/conversations/${targetId}/pin`, { isPinned: nextPinned });
      if (res && res.success) {
        const finalPinned = Boolean(res.data?.isPinned ?? res.data?.is_pinned ?? nextPinned);
        adminToast(
          finalPinned
            ? t('chat_pin_saved_toast', 'Đã ghim và lưu vĩnh viễn cuộc trò chuyện!')
            : t('chat_unpinned_toast', 'Đã bỏ ghim cuộc trò chuyện.'),
          'success'
        );
        lastAdminConvsHash = '';
        await loadAdminChats(false);
        if (Number(activeAdminChatId) === targetId) {
          lastAdminThreadServerSig = '';
          await refreshActiveAdminChatThread(true);
        }
      }
    } catch (err) {
      adminToast(err.message || 'Error updating pin state', 'error');
    }
  }
  window.togglePinAdminConversation = togglePinAdminConversation;

  async function deleteAdminConversationAction() {
    if (!activeAdminChatId) return;
    const { confirmed } = await adminConfirm({
      title: t('chat_delete_title', 'Xóa cuộc hội thoại?'),
      message: t('chat_delete_msg', 'Bạn có chắc chắn muốn xóa vĩnh viễn cuộc hội thoại này khỏi hộp thư hỗ trợ không?'),
      type: 'danger',
      confirmText: t('chat_delete_confirm', 'Xóa hội thoại'),
      cancelText: t('confirm_btn_cancel', 'Hủy bỏ')
    });
    if (!confirmed) return;
    const deletingId = activeAdminChatId;
    try {
      await api.delete(`/api/chat/admin/conversations/${deletingId}`);
      activeAdminChatId = null;
      lastRenderedThreadSig = '';
      lastAdminThreadServerSig = '';
      lastAdminConvsHash = '';
      clearAdminReplyQuote();
      if (adminChatPollInterval) {
        clearInterval(adminChatPollInterval);
        adminChatPollInterval = null;
      }

      const titleEl = document.getElementById('adminChatCustomerTitle');
      const subEl = document.getElementById('adminChatCustomerSub');
      const statusPill = document.getElementById('adminChatStatusBadge');
      const retentionBadge = document.getElementById('adminChatRetentionBadge');
      const actionsEl = document.getElementById('adminChatActions');
      const composerWrap = document.getElementById('adminChatComposerWrap');
      const pendingPanel = document.getElementById('adminPendingQuestionsPanel');
      const threadEl = document.getElementById('adminChatMessagesThread');

      if (titleEl) titleEl.textContent = t('chat_select_prompt', 'Chọn một cuộc hội thoại bên trái');
      if (subEl) subEl.textContent = t('chat_select_sub', 'Hệ thống tự động ghim rõ các câu hỏi khó Bé Bot chưa hiểu kèm ngữ cảnh tin nhắn trước đó để Admin giải đáp nhanh nhất.');
      if (statusPill) statusPill.style.display = 'none';
      if (retentionBadge) retentionBadge.style.display = 'none';
      if (actionsEl) actionsEl.style.display = 'none';
      if (composerWrap) composerWrap.style.display = 'none';
      if (pendingPanel) {
        pendingPanel.style.display = 'none';
        pendingPanel.innerHTML = '';
      }
      if (threadEl) {
        threadEl.innerHTML = `
          <div class="admin-chat-placeholder">
            <div class="placeholder-icon"><i class="fa-solid fa-headset"></i></div>
            <h4>${escapeHtml(t('chat_deleted_toast', 'Đã xóa cuộc hội thoại'))}</h4>
            <p>${escapeHtml(t('chat_placeholder_desc', 'Chọn một cuộc hội thoại khác ở danh sách bên trái để tiếp tục hỗ trợ khách hàng.'))}</p>
          </div>
        `;
      }

      adminToast(t('chat_deleted_toast', 'Đã xóa cuộc hội thoại!'), 'info');
      await loadAdminChats(true);
    } catch (err) {
      adminToast(err.message || 'Error deleting conversation', 'error');
    }
  }

  document.addEventListener('visibilitychange', () => {
    if (!currentAdminUser || !isAdminPinVerified(currentAdminUser)) return;
    if (api.getToken('/api/admin/notifications')) {
      startAdminNotificationPolling();
      if (!document.hidden) {
        loadAdminNotificationsFromDb({ showAlerts: true });
      }
    }
    if (!document.hidden) {
      refreshAdminChatBadgeQuietly();
      if (activeTab === 'chat' && activeAdminChatId && !isAdminSendingReply) {
        refreshActiveAdminChatThread(false);
      }
    }
  });

  window.addEventListener('focus', () => {
    if (currentAdminUser && isAdminPinVerified(currentAdminUser) && api.getToken('/api/admin/notifications')) {
      loadAdminNotificationsFromDb({ showAlerts: true });
    }
  });

  window.loadAdminChats = loadAdminChats;
  window.setAdminChatFilter = setAdminChatFilter;
  window.handleAdminChatSearchInput = handleAdminChatSearchInput;
  window.selectAdminConversation = selectAdminConversation;
  window.startAdminQuoteReply = startAdminQuoteReply;
  window.clearAdminReplyQuote = clearAdminReplyQuote;
  window.insertAdminQuickReply = insertAdminQuickReply;
  window.resolveSinglePendingQuestion = resolveSinglePendingQuestion;
  window.handleAdminSendReply = handleAdminSendReply;
  window.setAdminConversationStatus = setAdminConversationStatus;
  window.deleteAdminConversationAction = deleteAdminConversationAction;

  // =====================================================================
  // HOMEPAGE DISPLAY ORDER MANAGER (8 ITEMS / PAGE)
  // =====================================================================
  const DISPLAY_ORDER_PAGE_SIZE = 8;
  let displayOrderItems = [];
  let displayOrderPage = 1;
  let displayOrderDragIdx = null;
  let isSavingDisplayOrder = false;

  async function openDisplayOrderModal() {
    const modal = document.getElementById('displayOrderModal');
    const listEl = document.getElementById('displayOrderList');
    const tabsEl = document.getElementById('displayOrderPageTabs');
    if (!modal || !listEl) return;

    modal.classList.add('active');
    listEl.innerHTML = `<div style="text-align:center; padding:2.5rem; color:#64748b;"><i class="fa-solid fa-spinner fa-spin"></i> ${escapeHtml(t('display_order_loading', 'Đang tải danh sách sản phẩm...'))}</div>`;
    if (tabsEl) tabsEl.innerHTML = '';

    try {
      const res = await api.get('/api/admin/products', { adminAll: 'true', sort: 'display_order' });
      const rawItems = (res && res.success && Array.isArray(res.data)) ? res.data : [];
      const normalized = rawItems.map(raw => (api.normalizeProductObject ? api.normalizeProductObject(raw) : raw));
      normalized.sort((a, b) => {
        const da = (a.displayOrder ?? a.DisplayOrder ?? a.display_order);
        const db = (b.displayOrder ?? b.DisplayOrder ?? b.display_order);
        const na = (da != null && !isNaN(Number(da))) ? Number(da) : Number.MAX_SAFE_INTEGER;
        const nb = (db != null && !isNaN(Number(db))) ? Number(db) : Number.MAX_SAFE_INTEGER;
        if (na !== nb) return na - nb;
        return Number(a.id || a.ProductId || 0) - Number(b.id || b.ProductId || 0);
      });
      displayOrderItems = normalized.map((p, idx) => ({ ...p, workingOrder: idx + 1 }));
      displayOrderPage = 1;
      renderDisplayOrderManager();
    } catch (err) {
      listEl.innerHTML = `<div style="text-align:center; padding:2rem; color:#dc2626;">${escapeHtml(err.message || 'Error')}</div>`;
    }
  }

  function getDisplayOrderTotalPages() {
    return Math.max(1, Math.ceil(displayOrderItems.length / DISPLAY_ORDER_PAGE_SIZE));
  }

  function setDisplayOrderPage(page) {
    const totalPages = getDisplayOrderTotalPages();
    displayOrderPage = Math.max(1, Math.min(totalPages, parseInt(page, 10) || 1));
    renderDisplayOrderManager();
  }

  function renumberDisplayOrderItems() {
    displayOrderItems.forEach((item, idx) => {
      item.workingOrder = idx + 1;
    });
  }

  function moveDisplayOrderItem(globalIdx, delta) {
    const from = Number(globalIdx);
    const to = from + Number(delta);
    if (from < 0 || from >= displayOrderItems.length || to < 0 || to >= displayOrderItems.length) return;
    const [moved] = displayOrderItems.splice(from, 1);
    displayOrderItems.splice(to, 0, moved);
    renumberDisplayOrderItems();
    displayOrderPage = Math.floor(to / DISPLAY_ORDER_PAGE_SIZE) + 1;
    renderDisplayOrderManager();
  }

  function moveDisplayOrderItemToTopPage1(globalIdx) {
    const from = Number(globalIdx);
    if (from <= 0 || from >= displayOrderItems.length) return;
    const [moved] = displayOrderItems.splice(from, 1);
    displayOrderItems.unshift(moved);
    renumberDisplayOrderItems();
    displayOrderPage = 1;
    renderDisplayOrderManager();
  }

  function moveDisplayOrderItemToPage(globalIdx, targetPage) {
    const from = Number(globalIdx);
    const totalPages = getDisplayOrderTotalPages();
    const p = Math.max(1, Math.min(totalPages, parseInt(targetPage, 10) || 1));
    if (from < 0 || from >= displayOrderItems.length) return;
    const [moved] = displayOrderItems.splice(from, 1);
    let targetIdx = (p - 1) * DISPLAY_ORDER_PAGE_SIZE;
    if (targetIdx > displayOrderItems.length) targetIdx = displayOrderItems.length;
    displayOrderItems.splice(targetIdx, 0, moved);
    renumberDisplayOrderItems();
    displayOrderPage = p;
    renderDisplayOrderManager();
  }

  function moveDisplayOrderItemFromSelect(globalIdx) {
    const sel = document.getElementById(`dispTargetPage_${globalIdx}`);
    if (!sel) return;
    moveDisplayOrderItemToPage(globalIdx, sel.value);
  }

  function handleDisplayOrderDragStart(ev, globalIdx) {
    displayOrderDragIdx = Number(globalIdx);
    if (ev.dataTransfer) {
      ev.dataTransfer.effectAllowed = 'move';
      ev.dataTransfer.setData('text/plain', String(globalIdx));
    }
    ev.currentTarget?.classList.add('dragging');
  }

  function handleDisplayOrderDragOver(ev) {
    ev.preventDefault();
    if (ev.dataTransfer) ev.dataTransfer.dropEffect = 'move';
    ev.currentTarget?.classList.add('drag-over');
  }

  function handleDisplayOrderDragLeave(ev) {
    ev.currentTarget?.classList.remove('drag-over');
  }

  function handleDisplayOrderDrop(ev, targetGlobalIdx) {
    ev.preventDefault();
    ev.currentTarget?.classList.remove('drag-over');
    const from = displayOrderDragIdx;
    const to = Number(targetGlobalIdx);
    displayOrderDragIdx = null;
    if (from == null || isNaN(from) || from === to || from < 0 || to < 0 || from >= displayOrderItems.length || to >= displayOrderItems.length) {
      renderDisplayOrderManager();
      return;
    }
    const [moved] = displayOrderItems.splice(from, 1);
    displayOrderItems.splice(to, 0, moved);
    renumberDisplayOrderItems();
    displayOrderPage = Math.floor(to / DISPLAY_ORDER_PAGE_SIZE) + 1;
    renderDisplayOrderManager();
  }

  function handleDisplayOrderDragEnd() {
    displayOrderDragIdx = null;
    document.querySelectorAll('.display-order-row').forEach(row => {
      row.classList.remove('dragging', 'drag-over');
    });
  }

  function renderDisplayOrderManager() {
    const tabsEl = document.getElementById('displayOrderPageTabs');
    const listEl = document.getElementById('displayOrderList');
    const totalBadge = document.getElementById('displayOrderTotalBadge');
    const rangeHint = document.getElementById('displayOrderPageRangeHint');
    if (!listEl) return;

    const total = displayOrderItems.length;
    const totalPages = getDisplayOrderTotalPages();
    if (displayOrderPage > totalPages) displayOrderPage = totalPages;

    const pageLbl = t('display_order_page_prefix', 'Trang');
    const slotLbl = t('display_order_pos_prefix', 'Vị trí');

    if (totalBadge) {
      totalBadge.textContent = `${total} ${t('display_order_total_suffix', 'mô hình đang bán')}`;
    }

    if (tabsEl) {
      const tabBtns = [];
      for (let p = 1; p <= totalPages; p++) {
        const startSlot = (p - 1) * DISPLAY_ORDER_PAGE_SIZE + 1;
        const endSlot = Math.min(total, p * DISPLAY_ORDER_PAGE_SIZE);
        tabBtns.push(`
          <button type="button" class="display-order-page-tab ${p === displayOrderPage ? 'active' : ''}" data-disp-page="${p}" onclick="setDisplayOrderPage(${p})">
            <span>${escapeHtml(pageLbl)} ${p}</span>
            <small>(${total > 0 ? `${startSlot}–${endSlot}` : '0'})</small>
          </button>
        `);
      }
      tabsEl.innerHTML = tabBtns.join('');
    }

    if (total === 0) {
      listEl.innerHTML = `<div style="text-align:center; padding:2rem; color:#64748b;">${escapeHtml(t('display_order_empty', 'Chưa có sản phẩm nào đang hoạt động.'))}</div>`;
      if (rangeHint) rangeHint.textContent = '';
      return;
    }

    const startIdx = (displayOrderPage - 1) * DISPLAY_ORDER_PAGE_SIZE;
    const endIdx = Math.min(total, startIdx + DISPLAY_ORDER_PAGE_SIZE);
    const pageItems = displayOrderItems.slice(startIdx, endIdx);

    if (rangeHint) {
      rangeHint.textContent = `${pageLbl} ${displayOrderPage}/${totalPages} (${slotLbl} #${startIdx + 1} – #${endIdx} / ${total})`;
    }

    const pageOptionsHtml = (currentPage) => {
      const opts = [];
      for (let p = 1; p <= totalPages; p++) {
        opts.push(`<option value="${p}" ${p === currentPage ? 'selected' : ''}>${escapeHtml(pageLbl)} ${p}</option>`);
      }
      return opts.join('');
    };

    listEl.innerHTML = pageItems.map((p, localIdx) => {
      const globalIdx = startIdx + localIdx;
      const pid = Number(p.id || p.ProductId);
      const imgUrl = resolveAdminImageUrl(p.image || p.imageUrl || p.ImageUrl);
      const statusTxt = p.status === 'pre_order'
        ? 'Pre-Order'
        : (p.status === 'sold_out' || Number(p.stock || 0) <= 0 ? t('status_sold_out', 'Hết hàng') : t('status_in_stock', 'Có sẵn'));
      const slotNum = globalIdx + 1;

      return `
        <div class="display-order-row" data-product-id="${pid}" data-slot="${slotNum}" draggable="true"
             ondragstart="handleDisplayOrderDragStart(event, ${globalIdx})"
             ondragover="handleDisplayOrderDragOver(event)"
             ondragleave="handleDisplayOrderDragLeave(event)"
             ondrop="handleDisplayOrderDrop(event, ${globalIdx})"
             ondragend="handleDisplayOrderDragEnd()">
          <span class="display-order-drag-handle" title="${escapeHtml(t('display_order_drag_tip', 'Kéo thả'))}"><i class="fa-solid fa-grip-vertical"></i></span>
          <span class="display-order-slot-badge">#${slotNum}</span>
          <img class="display-order-thumb" src="${imgUrl}" onerror="this.onerror=null; this.src='../image/hero-banner.jpg';" alt="">
          <div class="display-order-info">
            <div class="display-order-name">${escapeHtml(p.name || p.Name || '')}</div>
            <div class="display-order-meta">
              <span style="font-family:monospace; font-weight:700;">${escapeHtml(p.sku || p.Sku || '')}</span>
              <span>&bull;</span>
              <span>${formatVND(p.finalPriceBox || p.priceBox || p.price || 0)}</span>
              <span>&bull;</span>
              <span>${escapeHtml(statusTxt)}</span>
            </div>
          </div>
          <div class="display-order-actions">
            <button type="button" class="btn-admin btn-admin-outline" style="padding:4px 8px; font-size:11.5px;" ${globalIdx === 0 ? 'disabled' : ''} onclick="moveDisplayOrderItem(${globalIdx}, -1)" title="${escapeHtml(t('display_order_btn_up', 'Lên'))}">
              <i class="fa-solid fa-arrow-up"></i>
            </button>
            <button type="button" class="btn-admin btn-admin-outline" style="padding:4px 8px; font-size:11.5px;" ${globalIdx === total - 1 ? 'disabled' : ''} onclick="moveDisplayOrderItem(${globalIdx}, 1)" title="${escapeHtml(t('display_order_btn_down', 'Xuống'))}">
              <i class="fa-solid fa-arrow-down"></i>
            </button>
            <button type="button" class="btn-admin btn-admin-outline" style="padding:4px 8px; font-size:11.5px; color:#dc2626; border-color:#fecaca;" ${globalIdx === 0 ? 'disabled' : ''} onclick="moveDisplayOrderItemToTopPage1(${globalIdx})">
              <i class="fa-solid fa-angles-up"></i> ${escapeHtml(t('display_order_btn_top1', 'Lên đầu Trang 1'))}
            </button>
            ${totalPages > 1 ? `
              <div class="display-order-move-page">
                <span style="font-size:11px; color:#64748b;">${escapeHtml(t('display_order_move_to_page', 'Sang Trang'))}</span>
                <select id="dispTargetPage_${globalIdx}" class="display-order-page-select" aria-label="Target page">
                  ${pageOptionsHtml(displayOrderPage)}
                </select>
                <button type="button" class="btn-admin btn-admin-outline" style="padding:2px 7px; font-size:11px;" onclick="moveDisplayOrderItemFromSelect(${globalIdx})">
                  ${escapeHtml(t('display_order_btn_move', 'Chuyển'))}
                </button>
              </div>
            ` : ''}
          </div>
        </div>
      `;
    }).join('');
  }

  async function saveDisplayOrder() {
    if (isSavingDisplayOrder || !displayOrderItems.length) return;
    const btn = document.getElementById('btnSaveDisplayOrder');
    const prevHtml = btn ? btn.innerHTML : '';
    isSavingDisplayOrder = true;
    if (btn) {
      btn.disabled = true;
      btn.innerHTML = `<i class="fa-solid fa-spinner fa-spin"></i> ${escapeHtml(t('display_order_saving', 'Đang lưu...'))}`;
    }

    try {
      const seen = new Set();
      const orderedIds = [];
      for (const item of displayOrderItems) {
        const pid = Number(item.id || item.ProductId);
        if (Number.isInteger(pid) && pid > 0 && !seen.has(pid)) {
          seen.add(pid);
          orderedIds.push(pid);
        }
      }

      const res = await api.put('/api/admin/products/display-order', { orderedIds });
      if (!res || res.success === false) {
        throw new Error(res?.message || 'Error saving display order');
      }

      adminToast(t('display_order_save_success', 'Đã lưu thứ tự hiển thị Trang chủ và đồng bộ Storefront!'), 'success');
      if (api && typeof api.emitRealtimeSync === 'function') {
        api.emitRealtimeSync('PRODUCTS_UPDATED', { displayOrderUpdated: true });
      } else if (typeof BroadcastChannel !== 'undefined') {
        try {
          const ch = new BroadcastChannel('minigt_sync');
          ch.postMessage({ type: 'PRODUCTS_UPDATED', payload: { displayOrderUpdated: true } });
          ch.close();
        } catch (_) {}
      }

      closeAdminModal('displayOrderModal');
      await loadProducts();
    } catch (err) {
      adminToast(err.message || 'Lỗi lưu thứ tự hiển thị', 'error');
    } finally {
      isSavingDisplayOrder = false;
      if (btn) {
        btn.disabled = false;
        btn.innerHTML = prevHtml;
      }
    }
  }

  window.openDisplayOrderModal = openDisplayOrderModal;
  window.setDisplayOrderPage = setDisplayOrderPage;
  window.moveDisplayOrderItem = moveDisplayOrderItem;
  window.moveDisplayOrderItemToTopPage1 = moveDisplayOrderItemToTopPage1;
  window.moveDisplayOrderItemToPage = moveDisplayOrderItemToPage;
  window.moveDisplayOrderItemFromSelect = moveDisplayOrderItemFromSelect;
  window.handleDisplayOrderDragStart = handleDisplayOrderDragStart;
  window.handleDisplayOrderDragOver = handleDisplayOrderDragOver;
  window.handleDisplayOrderDragLeave = handleDisplayOrderDragLeave;
  window.handleDisplayOrderDrop = handleDisplayOrderDrop;
  window.handleDisplayOrderDragEnd = handleDisplayOrderDragEnd;
  window.saveDisplayOrder = saveDisplayOrder;

  // =====================================================================
  // SUPER ADMIN USER BEHAVIOR INSIGHTS (E-COMMERCE INTEREST ANALYTICS)
  // =====================================================================
  let insightsUsersPage = 1;

  const handleInsightsSearchDebounced = debounce(() => {
    loadUserInsights(1);
  }, 250);
  window.handleInsightsSearchDebounced = handleInsightsSearchDebounced;

  function quickFilterInsights(prodFilter, custSeg) {
    const pfEl = document.getElementById('insightsProductFilter');
    const csEl = document.getElementById('insightsCustomerSegment');
    if (pfEl && prodFilter !== undefined) pfEl.value = prodFilter;
    if (csEl && custSeg !== undefined) csEl.value = custSeg;
    loadUserInsights(1);
  }
  window.quickFilterInsights = quickFilterInsights;

  function renderInsightSignalBadge(signal) {
    if (signal === 'out_of_stock_demand') {
      return '<span class="ins-signal is-danger"><i class="fa-solid fa-triangle-exclamation"></i> Cơ hội lỡ (Hết hàng)</span>';
    }
    if (signal === 'low_stock_hot') {
      return '<span class="ins-signal is-warn"><i class="fa-solid fa-fire-flame-curved"></i> Hot sắp hết kho</span>';
    }
    if (signal === 'high_view_no_sale') {
      return '<span class="ins-signal is-info"><i class="fa-solid fa-lightbulb"></i> Xem nhiều chưa bán</span>';
    }
    if (signal === 'hot_seller') {
      return '<span class="ins-signal is-good"><i class="fa-solid fa-bolt"></i> Hot bán chạy</span>';
    }
    return '<span class="ins-signal is-neutral">Đang theo dõi</span>';
  }

  function renderInsightsKpiCards(summary, curProdFilter, curCustSeg) {
    const mount = document.getElementById('insightsKpiRow');
    if (!mount) return;
    const s = summary || {};
    mount.innerHTML = `
      <button type="button" class="users-kpi-card ${curProdFilter === 'all' && curCustSeg === 'all' ? 'active' : ''}" onclick="quickFilterInsights('all', 'all')">
        <div class="users-kpi-label"><i class="fa-solid fa-eye" style="color:#2563eb;"></i> Tổng lượt quan tâm</div>
        <div class="users-kpi-val">${Number(s.total_clicks || 0).toLocaleString('vi-VN')}</div>
        <div class="ins-kpi-sub">${Number(s.viewed_products || 0)} mẫu xe • CVR TB ${Number(s.avg_conversion_pct || 0)}%</div>
      </button>
      <button type="button" class="users-kpi-card ${curCustSeg === 'active_viewers' ? 'active' : ''}" onclick="quickFilterInsights('all', 'active_viewers')">
        <div class="users-kpi-label"><i class="fa-solid fa-user-check" style="color:#059669;"></i> Tài khoản đã xem xe</div>
        <div class="users-kpi-val">${Number(s.engaged_accounts || 0).toLocaleString('vi-VN')}</div>
        <div class="ins-kpi-sub">Đã loại lượt Admin tự test</div>
      </button>
      <button type="button" class="users-kpi-card ${curProdFilter === 'low_or_out' ? 'active' : ''}" onclick="quickFilterInsights('low_or_out', 'all')">
        <div class="users-kpi-label"><i class="fa-solid fa-box-open" style="color:#dc2626;"></i> Xe hot sắp hết / Hết</div>
        <div class="users-kpi-val" style="color:${Number(s.hot_low_stock_count || 0) > 0 ? '#dc2626' : 'inherit'};">${Number(s.hot_low_stock_count || 0)}</div>
        <div class="ins-kpi-sub">Cần nhập thêm / mở Pre-Order</div>
      </button>
      <button type="button" class="users-kpi-card ${curCustSeg === 'hot_leads' ? 'active' : ''}" onclick="quickFilterInsights('all', 'hot_leads')">
        <div class="users-kpi-label"><i class="fa-solid fa-fire" style="color:#d97706;"></i> Lead nóng chưa mua</div>
        <div class="users-kpi-val" style="color:#d97706;">${Number(s.hot_leads_count || 0)}</div>
        <div class="ins-kpi-sub">Xem ≥3 lượt • 0 đơn (${Number(s.high_interest_no_sale_count || 0)} xe chưa chốt)</div>
      </button>
    `;
  }

  async function loadUserInsights(page = 1) {
    if (!isCurrentSuperAdmin()) return;
    insightsUsersPage = Math.max(1, Number(page) || 1);
    const search = document.getElementById('insightsUserSearchInput')?.value.trim() || '';
    const productSearch = document.getElementById('insightsProductSearchInput')?.value.trim() || '';
    const productFilter = document.getElementById('insightsProductFilter')?.value || 'all';
    const productSort = document.getElementById('insightsProductSort')?.value || 'clicks_desc';
    const customerSegment = document.getElementById('insightsCustomerSegment')?.value || 'all';
    const topBody = document.getElementById('insightsTopProductsTbody');
    const usersBody = document.getElementById('insightsUsersTbody');
    if (topBody) topBody.innerHTML = '<tr><td colspan="7" style="text-align:center; padding:1.25rem; color:var(--admin-text-muted);"><i class="fa-solid fa-spinner fa-spin"></i> Đang tải thống kê mô hình...</td></tr>';
    if (usersBody) usersBody.innerHTML = '<tr><td colspan="6" style="text-align:center; padding:1.25rem; color:var(--admin-text-muted);"><i class="fa-solid fa-spinner fa-spin"></i> Đang tải hành vi tài khoản...</td></tr>';

    try {
      const qs = new URLSearchParams({
        page: String(insightsUsersPage),
        limit: '20',
        topLimit: '25',
        productFilter,
        productSort,
        customerSegment
      });
      if (search) qs.set('search', search);
      if (productSearch) qs.set('productSearch', productSearch);
      const res = await api.get(`/api/admin/user-insights?${qs.toString()}`);
      const d = res?.data || {};
      const topProducts = Array.isArray(d.top_products) ? d.top_products : [];
      const customers = Array.isArray(d.customers) ? d.customers : (Array.isArray(d.users) ? d.users : []);
      const pag = d.pagination || { page: 1, totalPages: 1 };

      renderInsightsKpiCards(d.summary, productFilter, customerSegment);

      if (topBody) {
        topBody.innerHTML = topProducts.length ? topProducts.map((p, i) => {
          const imgUrl = resolveAdminImageUrl(p.image_url || 'image/logo-minigt.webp');
          const st = String(p.status || 'in_stock').toLowerCase();
          const stBadge = st === 'pre_order'
            ? '<span class="ins-mini-pill is-pre">Pre-Order</span>'
            : (st === 'sold_out' || Number(p.stock || 0) <= 0
                ? '<span class="ins-mini-pill is-out">Hết hàng</span>'
                : '<span class="ins-mini-pill is-in">Sẵn kho</span>');
          const discBadge = Number(p.discount_percent || 0) > 0
            ? `<span class="ins-mini-pill is-sale">-${Number(p.discount_percent)}%</span>`
            : '';
          const stockNum = Number(p.stock || 0);
          const stockClr = stockNum <= 0 ? '#dc2626' : (stockNum <= 2 ? '#d97706' : '#059669');
          const cvr = Number(p.conversion_rate || 0);
          const lastViewed = p.last_clicked_at ? new Date(p.last_clicked_at).toLocaleString('vi-VN') : '—';
          return `
            <tr>
              <td><strong style="font-size:13px; color:${i < 3 ? '#e10600' : 'var(--admin-text-muted)'};">#${i + 1}</strong></td>
              <td>
                <div class="ins-prod-cell">
                  <img class="ins-prod-thumb" src="${escapeHtml(imgUrl)}" alt="${escapeHtml(p.name || '')}" onerror="this.src='../image/logo-minigt.webp'">
                  <div style="min-width:0;">
                    <div class="ins-prod-name" title="${escapeHtml(p.name || '')}">
                      <span style="font-family:monospace; color:#e10600; font-weight:800;">#${escapeHtml(p.sku || String(p.product_id))}</span>
                      ${escapeHtml(p.name || 'Mô hình MINI GT')}
                    </div>
                    <div class="ins-prod-meta">
                      <strong>${formatVND(p.price_box || p.price || 0)}</strong>
                      ${stBadge}
                      ${discBadge}
                      <span style="color:var(--admin-text-muted); font-size:11px;">• ${lastViewed}</span>
                    </div>
                  </div>
                </div>
              </td>
              <td style="text-align:right;">
                <div style="font-weight:800; font-size:14px; color:var(--admin-text-main);">${Number(p.total_clicks || 0).toLocaleString('vi-VN')}</div>
                <div style="font-size:11px; color:var(--admin-text-muted); white-space:nowrap;">
                  ${Number(p.unique_user_clicks || 0)} TK • ${Number(p.guest_clicks || 0)} lẻ
                </div>
              </td>
              <td>
                <div style="font-weight:800; color:${stockClr};">${stockNum} chiếc</div>
                <div style="font-size:11px; color:var(--admin-text-muted);">Box: ${Number(p.stock_box || 0)} | Card: ${Number(p.stock_card || 0)}</div>
              </td>
              <td style="text-align:right;">
                <div style="font-weight:800; color:var(--admin-text-main);">${Number(p.sold_count || 0)} bán</div>
                <div style="font-size:11px; font-weight:700; color:${cvr >= 15 ? '#059669' : 'var(--admin-text-muted)'};">CVR ${cvr}%</div>
              </td>
              <td>${renderInsightSignalBadge(p.signal)}</td>
              <td style="text-align:right;">
                <button type="button" class="btn-admin btn-admin-outline" style="padding:4px 9px; font-size:11.5px;" onclick="openEditProductModal(${Number(p.product_id)})" title="Mở sửa giá, tồn kho hoặc trạng thái xe">
                  <i class="fa-solid fa-pen-to-square"></i> Sửa SP
                </button>
              </td>
            </tr>
          `;
        }).join('') : '<tr><td colspan="7" style="text-align:center; padding:1.75rem; color:var(--admin-text-muted);">Không có mô hình nào khớp bộ lọc hiện tại.</td></tr>';
      }

      if (usersBody) {
        usersBody.innerHTML = customers.length ? customers.map(u => {
          const uid = Number(u.user_id || 0);
          const models = Array.isArray(u.top_clicked_models) ? u.top_clicked_models : (Array.isArray(u.top_viewed_models) ? u.top_viewed_models : []);
          const vip = getCustomerVipInfo(Number(u.delivered_spent || 0));
          const avatarUrl = resolveAdminImageUrl(u.avatar_url || 'image/anh-clone.jpg');
          const phoneDigits = String(u.phone || '').replace(/\D/g, '');
          const isHotLead = Number(u.total_clicks || 0) >= 3 && Number(u.total_orders || 0) === 0;
          const topViewedHtml = models.length
            ? `<div class="ins-model-pills">${models.map(m => {
                const isLow = Number(m.stock || 0) <= 2 || String(m.status || '').toLowerCase() === 'sold_out';
                return `<span class="ins-model-pill ${isLow ? 'is-low' : ''}" title="${escapeHtml(m.name || '')} (Tồn: ${Number(m.stock || 0)})">
                  <strong>#${escapeHtml(m.sku || String(m.product_id))}</strong>
                  <span>${Number(m.click_count || 0)}x</span>
                </span>`;
              }).join('')}</div>`
            : '<span style="color:var(--admin-text-muted); font-size:12px;">Chưa xem xe nào</span>';

          return `
            <tr>
              <td>
                <div class="user-cell-identity is-clickable" onclick="viewUserOrders('${uid}', 'chat')" title="Mở Hồ sơ 360° & quan tâm của khách">
                  <img class="user-cell-avatar" src="${escapeHtml(avatarUrl)}" alt="${escapeHtml(u.full_name || '')}" onerror="this.src='../image/anh-clone.jpg'">
                  <div style="min-width:0;">
                    <div class="user-cell-name-link" style="font-weight:800; font-size:13px; color:var(--admin-text-main);">
                      ${escapeHtml(u.full_name || 'Khách hàng')}
                      ${isHotLead ? '<span class="ins-mini-pill is-lead">Lead nóng</span>' : ''}
                    </div>
                    <div style="font-size:11.5px; color:var(--admin-text-muted); word-break:break-all;">${escapeHtml(u.email || '—')}</div>
                    ${u.phone ? `<div style="font-size:11px; color:var(--admin-text-muted);"><i class="fa-solid fa-phone" style="font-size:9.5px;"></i> ${escapeHtml(u.phone)}</div>` : ''}
                  </div>
                </div>
              </td>
              <td>
                <span class="vip-badge vip-${vip.level}" style="background:${vip.bg}; color:${vip.color}; border:1px solid ${vip.border}; padding:2px 8px; border-radius:12px; font-weight:800; font-size:10.5px; display:inline-flex; align-items:center; gap:4px;">
                  <i class="fa-solid ${vip.icon}"></i> ${vip.label}
                </span>
                <div style="font-size:11.5px; margin-top:3px; color:var(--admin-text-main);">
                  <strong>${Number(u.total_orders || 0)} đơn</strong> • <span style="color:#d97706; font-weight:700;">${Number(u.loyalty_points || 0).toLocaleString('vi-VN')} điểm</span>
                </div>
              </td>
              <td style="text-align:right; font-weight:800; font-size:13.5px; color:var(--admin-text-main);">${Number(u.total_clicks || 0).toLocaleString('vi-VN')}</td>
              <td>${topViewedHtml}</td>
              <td style="color:var(--admin-text-muted); font-size:12px; white-space:nowrap;">${u.last_active_at ? new Date(u.last_active_at).toLocaleString('vi-VN') : 'Chưa ghi nhận'}</td>
              <td style="text-align:right;">
                <div style="display:inline-flex; gap:5px; justify-content:flex-end; flex-wrap:wrap;">
                  <button type="button" class="btn-admin btn-admin-outline" style="padding:4px 8px; font-size:11.5px; color:#2563eb; border-color:#93c5fd;" onclick="viewUserOrders('${uid}', 'chat')" title="Mở Hồ sơ Khách Hàng 360°">
                    <i class="fa-solid fa-id-card-clip"></i> 360°
                  </button>
                  ${phoneDigits.length >= 9 ? `<a class="btn-admin btn-admin-outline u360-btn-zalo" style="padding:4px 8px; font-size:11.5px;" href="https://zalo.me/${escapeHtml(phoneDigits)}" target="_blank" rel="noopener" title="Nhắn Zalo chăm sóc khách"><i class="fa-solid fa-comment-dots"></i> Zalo</a>` : ''}
                </div>
              </td>
            </tr>
          `;
        }).join('') : '<tr><td colspan="6" style="text-align:center; padding:1.75rem; color:var(--admin-text-muted);">Không tìm thấy khách hàng phù hợp với bộ lọc này.</td></tr>';
      }

      const pagEl = document.getElementById('insightsUsersPagination');
      if (pagEl) {
        const curPage = Number(pag.page || 1);
        const totalPages = Math.max(1, Number(pag.totalPages || 1));
        const totalRecs = Number(pag.total || customers.length || 0);
        pagEl.innerHTML = `
          <button type="button" class="btn-admin btn-admin-outline" ${curPage <= 1 ? 'disabled' : ''} onclick="loadUserInsights(${curPage - 1})">Trang trước</button>
          <span style="font-size:12.5px; font-weight:700; color:var(--admin-text-muted);">Trang ${curPage} / ${totalPages} (${totalRecs} khách)</span>
          <button type="button" class="btn-admin btn-admin-outline" ${curPage >= totalPages ? 'disabled' : ''} onclick="loadUserInsights(${curPage + 1})">Trang sau</button>
        `;
      }
    } catch (err) {
      if (topBody) topBody.innerHTML = `<tr><td colspan="7" style="color:#dc2626; text-align:center; padding:1rem;">${escapeHtml(err.message)}</td></tr>`;
      if (usersBody) usersBody.innerHTML = `<tr><td colspan="6" style="color:#dc2626; text-align:center; padding:1rem;">${escapeHtml(err.message)}</td></tr>`;
    }
  }
  window.loadUserInsights = loadUserInsights;

  // =====================================================================
  // ADMIN LOYALTY MANAGEMENT (4 SUB-TABS CONSOLIDATED IN #pane-coupons)
  // =====================================================================
  let cachedAdminLoyaltyData = { config: {}, leaderboard: [], missions: [], rewards: [], redemptions: [] };

  function switchCouponSubTab(subKey) {
    const valid = ['vouchers', 'leaderboard', 'missions', 'rewards'].includes(subKey) ? subKey : 'vouchers';
    ['vouchers', 'leaderboard', 'missions', 'rewards'].forEach(k => {
      const pane = document.getElementById(`couponSubPane_${k}`);
      const btn = document.getElementById(`couponSubTabBtn_${k}`);
      if (pane) pane.style.display = k === valid ? 'block' : 'none';
      if (btn) btn.classList.toggle('active', k === valid);
    });
    if (valid !== 'vouchers') {
      loadAdminLoyaltyDashboard();
    } else {
      loadCoupons();
    }
  }
  window.switchCouponSubTab = switchCouponSubTab;

  async function loadAdminLoyaltyDashboard() {
    try {
      const res = await api.get('/api/admin/loyalty/dashboard');
      if (res && res.success && res.data) {
        cachedAdminLoyaltyData = res.data;
        const cfg = res.data.config || {};
        const setVal = (id, v) => { const el = document.getElementById(id); if (el) el.value = String(v ?? 0); };
        setVal('cfgPtsWelcome', cfg.welcome_first_login_points ?? 20);
        setVal('cfgPtsDailyLogin', cfg.daily_login_points ?? 5);
        setVal('cfgPtsBrowse15s', cfg.daily_browse_15s_points ?? 5);
        setVal('cfgPtsOrderPlaced', cfg.order_placed_points ?? 10);
        setVal('cfgPtsOrderDelivered', cfg.order_delivered_points ?? 30);

        renderAdminLoyaltyLeaderboard();
        renderAdminLoyaltyMissions();
        renderAdminLoyaltyRewards();
        renderAdminLoyaltyRedemptions();
      }
    } catch (err) {
      adminToast('Không tải được dữ liệu điểm tích lũy: ' + (err?.message || ''), 'error');
    }
  }
  window.loadAdminLoyaltyDashboard = loadAdminLoyaltyDashboard;

  function renderAdminLoyaltyLeaderboard() {
    const tbody = document.getElementById('loyaltyLeaderboardTbody');
    if (!tbody) return;
    const kw = (document.getElementById('loyaltyLeaderboardSearch')?.value || '').trim().toLowerCase();
    const list = (cachedAdminLoyaltyData.leaderboard || []).filter(u => {
      if (!kw) return true;
      return String(u.full_name || '').toLowerCase().includes(kw) || String(u.email || '').toLowerCase().includes(kw);
    });
    if (!list.length) {
      tbody.innerHTML = '<tr><td colspan="6" style="text-align:center; padding:1.5rem; color:#64748b;">Chưa có tài khoản khách hàng phù hợp.</td></tr>';
      return;
    }
    tbody.innerHTML = list.map((u, idx) => `
      <tr>
        <td><strong>#${idx + 1}</strong></td>
        <td>
          <strong>${escapeHtml(u.full_name || 'Hội viên')}</strong>
          <div style="font-size:11.5px; color:#64748b;">${escapeHtml(u.email || '')}</div>
        </td>
        <td>${escapeHtml(u.phone || '-')}</td>
        <td style="text-align:right; font-weight:800; color:#d97706;">${Number(u.loyalty_points || 0)}</td>
        <td style="text-align:right;">${Number(u.delivered_orders || 0)}</td>
        <td style="text-align:right;">
          <div style="display:inline-flex; gap:6px;">
            <button type="button" class="btn-admin btn-admin-outline" style="padding:3px 8px; font-size:11.5px;" onclick="openAdminLoyaltyHistoryModal(${Number(u.user_id)})">Lịch sử</button>
            <button type="button" class="btn-admin btn-admin-primary" style="padding:3px 8px; font-size:11.5px;" onclick="openAdminAdjustPointsModal(${Number(u.user_id)}, '${escapeHtml(u.full_name || '')}', '${escapeHtml(u.email || '')}', ${Number(u.loyalty_points || 0)})">+/- Điểm</button>
          </div>
        </td>
      </tr>
    `).join('');
  }
  window.renderAdminLoyaltyLeaderboard = renderAdminLoyaltyLeaderboard;

  async function openAdminLoyaltyHistoryModal(userId) {
    const modal = document.getElementById('loyaltyHistoryModal');
    const body = document.getElementById('loyaltyHistoryBody');
    if (!modal || !body) return;
    body.innerHTML = '<div style="padding:20px; text-align:center; color:#64748b;">Đang tải lịch sử điểm...</div>';
    modal.classList.add('active');
    try {
      const res = await api.get(`/api/admin/loyalty/users/${userId}/transactions?limit=80`);
      const u = res?.data?.user || {};
      const txs = Array.isArray(res?.data?.transactions) ? res.data.transactions : [];
      body.innerHTML = `
        <div style="background:#f8fafc; border:1px solid #e2e8f0; border-radius:8px; padding:10px 12px; margin-bottom:12px; font-size:12.5px;">
          <strong>${escapeHtml(u.full_name || '')}</strong> (${escapeHtml(u.email || '')}) • Số dư hiện tại: <strong style="color:#d97706;">${Number(u.loyalty_points || 0)} điểm</strong>
        </div>
        <table class="admin-table">
          <thead>
            <tr><th>Thời gian</th><th>Loại</th><th>Ghi chú</th><th style="text-align:right;">Biến động</th><th style="text-align:right;">Số dư</th></tr>
          </thead>
          <tbody>
            ${txs.length ? txs.map(t => {
              const d = Number(t.delta_points || 0);
              return `
                <tr>
                  <td style="font-size:11.5px; color:#64748b;">${new Date(t.created_at).toLocaleString('vi-VN')}</td>
                  <td><code>${escapeHtml(t.type)}</code></td>
                  <td style="font-size:12px;">${escapeHtml(t.note || '')}</td>
                  <td style="text-align:right; font-weight:800; color:${d >= 0 ? '#059669' : '#dc2626'};">${d >= 0 ? `+${d}` : d}</td>
                  <td style="text-align:right; font-weight:700;">${Number(t.balance_after || 0)}</td>
                </tr>
              `;
            }).join('') : '<tr><td colspan="5" style="text-align:center; padding:16px; color:#64748b;">Chưa có giao dịch điểm nào.</td></tr>'}
          </tbody>
        </table>
      `;
    } catch (err) {
      body.innerHTML = `<div style="color:#dc2626; padding:16px;">${escapeHtml(err.message)}</div>`;
    }
  }
  window.openAdminLoyaltyHistoryModal = openAdminLoyaltyHistoryModal;

  function openAdminAdjustPointsModal(userId, fullName, email, curPts) {
    document.getElementById('adjPtsUserId').value = String(userId);
    document.getElementById('adjPtsDelta').value = '';
    document.getElementById('adjPtsReason').value = '';
    document.getElementById('adjPtsUserSummary').innerHTML = `<strong>${escapeHtml(fullName)}</strong> (${escapeHtml(email)})<br>Số dư hiện tại: <strong style="color:#d97706;">${curPts} điểm</strong>`;
    document.getElementById('loyaltyAdjustModal').classList.add('active');
  }
  window.openAdminAdjustPointsModal = openAdminAdjustPointsModal;

  async function submitAdminAdjustPoints(e) {
    if (e && e.preventDefault) e.preventDefault();
    const userId = parseInt(document.getElementById('adjPtsUserId').value, 10);
    const delta = parseInt(document.getElementById('adjPtsDelta').value, 10);
    const reason = document.getElementById('adjPtsReason').value.trim();
    if (!userId || !delta || !reason) {
      adminToast('Vui lòng nhập số điểm khác 0 và lý do điều chỉnh!', 'error');
      return;
    }
    try {
      const res = await api.post('/api/admin/loyalty/adjust-points', { user_id: userId, delta_points: delta, reason });
      if (res && res.success) {
        adminToast('Đã cập nhật điểm tích lũy thành công!', 'success');
        closeAdminModal('loyaltyAdjustModal');
        loadAdminLoyaltyDashboard();
      } else {
        throw new Error(res?.message || 'Lỗi điều chỉnh điểm');
      }
    } catch (err) {
      adminToast(err.message || 'Lỗi điều chỉnh điểm', 'error');
    }
  }
  window.submitAdminAdjustPoints = submitAdminAdjustPoints;

  async function saveAdminLoyaltyConfig() {
    const payload = {
      welcome_first_login_points: Math.max(0, parseInt(document.getElementById('cfgPtsWelcome')?.value, 10) || 0),
      daily_login_points: Math.max(0, parseInt(document.getElementById('cfgPtsDailyLogin')?.value, 10) || 0),
      daily_browse_15s_points: Math.max(0, parseInt(document.getElementById('cfgPtsBrowse15s')?.value, 10) || 0),
      order_placed_points: Math.max(0, parseInt(document.getElementById('cfgPtsOrderPlaced')?.value, 10) || 0),
      order_delivered_points: Math.max(0, parseInt(document.getElementById('cfgPtsOrderDelivered')?.value, 10) || 0)
    };
    try {
      const res = await api.put('/api/admin/loyalty/config', payload);
      if (res && res.success) {
        adminToast('Đã lưu cấu hình mức điểm thưởng!', 'success');
        loadAdminLoyaltyDashboard();
      }
    } catch (err) {
      adminToast('Lỗi lưu cấu hình điểm: ' + err.message, 'error');
    }
  }
  window.saveAdminLoyaltyConfig = saveAdminLoyaltyConfig;

  function renderAdminLoyaltyMissions() {
    const tbody = document.getElementById('loyaltyMissionsTbody');
    if (!tbody) return;
    const list = cachedAdminLoyaltyData.missions || [];
    tbody.innerHTML = list.length ? list.map(m => {
      const startStr = m.start_at ? new Date(m.start_at).toLocaleDateString('vi-VN') : 'Ngay';
      const endStr = m.end_at ? new Date(m.end_at).toLocaleDateString('vi-VN') : 'Không giới hạn';
      return `
        <tr>
          <td><code>${escapeHtml(m.code)}</code></td>
          <td>
            <strong>${escapeHtml(m.title)}</strong>
            <div style="font-size:11.5px; color:#64748b;">${escapeHtml(m.description || '')}</div>
          </td>
          <td>${m.is_system ? '<span class="status-badge" style="background:#e0f2fe; color:#0369a1;">Hệ thống</span>' : '<span class="status-badge" style="background:#fef3c7; color:#b45309;">Sự kiện lễ</span>'}</td>
          <td style="text-align:right; font-weight:800; color:#d97706;">+${Number(m.points_reward || 0)}</td>
          <td style="font-size:12px;">${startStr} → ${endStr}</td>
          <td>${m.is_active ? '<span class="status-badge" style="background:#ecfdf5; color:#059669;">Đang bật</span>' : '<span class="status-badge" style="background:#f1f5f9; color:#64748b;">Đang tắt</span>'}</td>
          <td style="text-align:right;">
            <div style="display:inline-flex; gap:6px;">
              <button type="button" class="btn-admin btn-admin-outline" style="padding:3px 8px; font-size:11.5px;" onclick="openLoyaltyMissionModal(${Number(m.id)})">Sửa</button>
              ${!m.is_system ? `<button type="button" class="btn-admin btn-admin-outline" style="padding:3px 8px; font-size:11.5px; color:#dc2626;" onclick="deleteAdminLoyaltyMission(${Number(m.id)})">Xóa</button>` : ''}
            </div>
          </td>
        </tr>
      `;
    }).join('') : '<tr><td colspan="7" style="text-align:center; padding:1.5rem; color:#64748b;">Chưa có nhiệm vụ nào.</td></tr>';
  }

  function openLoyaltyMissionModal(missionId = null) {
    const m = missionId ? (cachedAdminLoyaltyData.missions || []).find(x => Number(x.id) === Number(missionId)) : null;
    document.getElementById('editMissionId').value = m ? String(m.id) : '';
    document.getElementById('loyaltyMissionModalTitle').textContent = m ? `Sửa Nhiệm Vụ #${m.id}` : 'Tạo Nhiệm Vụ Dịp Lễ';
    const codeEl = document.getElementById('missionCodeInput');
    codeEl.value = m?.code || `EVENT_${Date.now().toString().slice(-5)}`;
    codeEl.disabled = Boolean(m);
    document.getElementById('missionPointsInput').value = String(m?.points_reward ?? 30);
    document.getElementById('missionTitleInput').value = m?.title || '';
    document.getElementById('missionDescInput').value = m?.description || '';
    document.getElementById('missionStartInput').value = m?.start_at ? new Date(m.start_at).toISOString().slice(0, 10) : '';
    document.getElementById('missionEndInput').value = m?.end_at ? new Date(m.end_at).toISOString().slice(0, 10) : '';
    document.getElementById('missionMaxClaimsInput').value = String(m?.max_claims_per_user ?? 1);
    document.getElementById('missionIsActiveCheckbox').checked = m ? Boolean(m.is_active) : true;
    document.getElementById('loyaltyMissionModal').classList.add('active');
  }
  window.openLoyaltyMissionModal = openLoyaltyMissionModal;

  async function saveAdminLoyaltyMission(e) {
    if (e && e.preventDefault) e.preventDefault();
    const id = document.getElementById('editMissionId').value.trim();
    const payload = {
      code: document.getElementById('missionCodeInput').value.trim(),
      title: document.getElementById('missionTitleInput').value.trim(),
      description: document.getElementById('missionDescInput').value.trim(),
      points_reward: Math.max(0, parseInt(document.getElementById('missionPointsInput').value, 10) || 0),
      start_at: document.getElementById('missionStartInput').value || null,
      end_at: document.getElementById('missionEndInput').value || null,
      max_claims_per_user: Math.max(1, parseInt(document.getElementById('missionMaxClaimsInput').value, 10) || 1),
      is_active: document.getElementById('missionIsActiveCheckbox').checked,
      mission_type: 'seasonal_event'
    };
    try {
      const res = id
        ? await api.put(`/api/admin/loyalty/missions/${id}`, payload)
        : await api.post('/api/admin/loyalty/missions', payload);
      if (res && res.success) {
        adminToast('Đã lưu nhiệm vụ thành công!', 'success');
        closeAdminModal('loyaltyMissionModal');
        loadAdminLoyaltyDashboard();
      }
    } catch (err) {
      adminToast('Lỗi lưu nhiệm vụ: ' + err.message, 'error');
    }
  }
  window.saveAdminLoyaltyMission = saveAdminLoyaltyMission;

  async function deleteAdminLoyaltyMission(id) {
    const { confirmed } = await adminConfirm({ type: 'danger', title: 'Xóa nhiệm vụ?', message: 'Bạn chắc chắn muốn xóa nhiệm vụ sự kiện này?', confirmText: 'Xóa', cancelText: 'Hủy bỏ' });
    if (!confirmed) return;
    try {
      await api.delete(`/api/admin/loyalty/missions/${id}`);
      adminToast('Đã xóa nhiệm vụ!', 'success');
      loadAdminLoyaltyDashboard();
    } catch (err) {
      adminToast('Lỗi xóa nhiệm vụ: ' + err.message, 'error');
    }
  }
  window.deleteAdminLoyaltyMission = deleteAdminLoyaltyMission;

  function renderAdminLoyaltyRewards() {
    const tbody = document.getElementById('loyaltyRewardsTbody');
    if (!tbody) return;
    const list = cachedAdminLoyaltyData.rewards || [];
    tbody.innerHTML = list.length ? list.map(r => `
      <tr>
        <td>
          <strong>${escapeHtml(r.title)}</strong>
          <div style="font-size:11.5px; color:#64748b;">${escapeHtml(r.description || '')}</div>
        </td>
        <td>${r.reward_type === 'product' ? '<span class="status-badge" style="background:#fef3c7; color:#b45309;">Mô hình xe (Zalo)</span>' : '<span class="status-badge" style="background:#e0f2fe; color:#0369a1;">Voucher</span>'}</td>
        <td style="text-align:right; font-weight:800; color:#d97706;">${Number(r.points_cost || 0)}</td>
        <td>${Number(r.redeemed_count || 0)} / ${r.stock_limit != null ? r.stock_limit : '∞'}</td>
        <td>${r.is_active ? '<span class="status-badge" style="background:#ecfdf5; color:#059669;">Đang mở</span>' : '<span class="status-badge" style="background:#f1f5f9; color:#64748b;">Tạm tắt</span>'}</td>
        <td style="text-align:right;">
          <div style="display:inline-flex; gap:6px;">
            <button type="button" class="btn-admin btn-admin-outline" style="padding:3px 8px; font-size:11.5px;" onclick="openLoyaltyRewardModal(${Number(r.id)})">Sửa</button>
            <button type="button" class="btn-admin btn-admin-outline" style="padding:3px 8px; font-size:11.5px; color:#dc2626;" onclick="deleteAdminLoyaltyReward(${Number(r.id)})">Xóa</button>
          </div>
        </td>
      </tr>
    `).join('') : '<tr><td colspan="6" style="text-align:center; padding:1.5rem; color:#64748b;">Chưa có phần quà đổi điểm nào.</td></tr>';
  }

  function renderAdminLoyaltyRedemptions() {
    const tbody = document.getElementById('loyaltyRedemptionsTbody');
    if (!tbody) return;
    const list = (cachedAdminLoyaltyData.redemptions || []).filter(rd => rd.reward_type === 'product');
    tbody.innerHTML = list.length ? list.map(rd => {
      const code = rd.redemption_code || rd.order_code || `#GIFT-${rd.id}`;
      const isDone = String(rd.status || '').toUpperCase() === 'COMPLETED';
      return `
        <tr>
          <td><code style="font-weight:800; color:#0284c7;">${escapeHtml(code)}</code></td>
          <td>
            <strong>${escapeHtml(rd.full_name || 'Khách hàng')}</strong>
            <div style="font-size:11.5px; color:#64748b;">${escapeHtml(rd.phone || rd.email || '')}</div>
          </td>
          <td>${escapeHtml(rd.reward_title || '')}</td>
          <td style="text-align:right; font-weight:700;">-${Number(rd.points_spent || 0)}</td>
          <td style="font-size:11.5px; color:#64748b;">${new Date(rd.created_at).toLocaleString('vi-VN')}</td>
          <td>${isDone ? '<span class="status-badge" style="background:#ecfdf5; color:#059669;">Đã xử lý</span>' : '<span class="status-badge" style="background:#fef3c7; color:#b45309;">Chờ liên hệ Zalo</span>'}</td>
          <td style="text-align:right;">
            ${isDone
              ? `<button type="button" class="btn-admin btn-admin-outline" style="padding:3px 8px; font-size:11.5px;" onclick="updateAdminRedemptionStatus(${Number(rd.id)}, 'PENDING_CONTACT')">Mở lại</button>`
              : `<button type="button" class="btn-admin btn-admin-primary" style="padding:3px 8px; font-size:11.5px;" onclick="updateAdminRedemptionStatus(${Number(rd.id)}, 'COMPLETED')">Đánh dấu đã xử lý</button>`}
          </td>
        </tr>
      `;
    }).join('') : '<tr><td colspan="7" style="text-align:center; padding:1.5rem; color:#64748b;">Chưa có khách nào đổi mô hình bằng điểm.</td></tr>';
  }

  function toggleLoyaltyRewardTypeFields() {
    const type = document.getElementById('rewardTypeSelect')?.value || 'voucher';
    const vBox = document.getElementById('rewardVoucherFields');
    const pBox = document.getElementById('rewardProductFields');
    if (vBox) vBox.style.display = type === 'voucher' ? 'grid' : 'none';
    if (pBox) pBox.style.display = type === 'product' ? 'block' : 'none';
  }
  window.toggleLoyaltyRewardTypeFields = toggleLoyaltyRewardTypeFields;

  async function openLoyaltyRewardModal(rewardId = null) {
    const r = rewardId ? (cachedAdminLoyaltyData.rewards || []).find(x => Number(x.id) === Number(rewardId)) : null;
    if ((!cachedProducts || !cachedProducts.length)) {
      try {
        const pRes = await api.get('/api/admin/products?limit=200');
        if (pRes && pRes.success && Array.isArray(pRes.data)) cachedProducts = pRes.data;
      } catch (_) {}
    }
    const sel = document.getElementById('rewardProductSelect');
    if (sel) {
      sel.innerHTML = (cachedProducts || []).map(p => `<option value="${Number(p.id || p.ProductId)}">#${escapeHtml(p.sku || p.SKU || '')} — ${escapeHtml(p.name || p.Name || '')}</option>`).join('');
    }
    document.getElementById('editRewardId').value = r ? String(r.id) : '';
    document.getElementById('loyaltyRewardModalTitle').textContent = r ? `Sửa Quà Đổi #${r.id}` : 'Thêm Quà Đổi Điểm';
    const typeEl = document.getElementById('rewardTypeSelect');
    typeEl.value = r?.reward_type || 'voucher';
    typeEl.disabled = Boolean(r);
    document.getElementById('rewardCostInput').value = String(r?.points_cost ?? 50);
    document.getElementById('rewardTitleInput').value = r?.title || '';
    document.getElementById('rewardDescInput').value = r?.description || '';
    document.getElementById('rewardDiscType').value = r?.discount_type || 'amount';
    document.getElementById('rewardDiscVal').value = String(r?.discount_value ?? 30000);
    document.getElementById('rewardMinOrder').value = String(r?.min_order_amount ?? 300000);
    document.getElementById('rewardValidDays').value = String(r?.valid_days ?? 30);
    if (sel && r?.product_id) sel.value = String(r.product_id);
    document.getElementById('rewardStockLimitInput').value = r?.stock_limit != null ? String(r.stock_limit) : '';
    document.getElementById('rewardIsActiveCheckbox').checked = r ? Boolean(r.is_active) : true;
    toggleLoyaltyRewardTypeFields();
    document.getElementById('loyaltyRewardModal').classList.add('active');
  }
  window.openLoyaltyRewardModal = openLoyaltyRewardModal;

  async function saveAdminLoyaltyReward(e) {
    if (e && e.preventDefault) e.preventDefault();
    const id = document.getElementById('editRewardId').value.trim();
    const rewardType = document.getElementById('rewardTypeSelect').value;
    const stockLimRaw = document.getElementById('rewardStockLimitInput').value.trim();
    const payload = {
      reward_type: rewardType,
      points_cost: Math.max(1, parseInt(document.getElementById('rewardCostInput').value, 10) || 50),
      title: document.getElementById('rewardTitleInput').value.trim(),
      description: document.getElementById('rewardDescInput').value.trim(),
      discount_type: document.getElementById('rewardDiscType').value,
      discount_value: Math.max(0, Number(document.getElementById('rewardDiscVal').value || 0)),
      min_order_amount: Math.max(0, Number(document.getElementById('rewardMinOrder').value || 0)),
      valid_days: Math.max(1, parseInt(document.getElementById('rewardValidDays').value, 10) || 30),
      product_id: rewardType === 'product' ? (parseInt(document.getElementById('rewardProductSelect').value, 10) || null) : null,
      stock_limit: stockLimRaw ? Math.max(1, parseInt(stockLimRaw, 10) || 1) : null,
      is_active: document.getElementById('rewardIsActiveCheckbox').checked
    };
    try {
      const res = id
        ? await api.put(`/api/admin/loyalty/rewards/${id}`, payload)
        : await api.post('/api/admin/loyalty/rewards', payload);
      if (res && res.success) {
        adminToast('Đã lưu phần quà đổi điểm!', 'success');
        closeAdminModal('loyaltyRewardModal');
        loadAdminLoyaltyDashboard();
      }
    } catch (err) {
      adminToast('Lỗi lưu phần quà: ' + err.message, 'error');
    }
  }
  window.saveAdminLoyaltyReward = saveAdminLoyaltyReward;

  async function deleteAdminLoyaltyReward(id) {
    const { confirmed } = await adminConfirm({ type: 'danger', title: 'Xóa quà đổi điểm?', message: 'Bạn chắc chắn muốn xóa phần quà này?', confirmText: 'Xóa', cancelText: 'Hủy bỏ' });
    if (!confirmed) return;
    try {
      await api.delete(`/api/admin/loyalty/rewards/${id}`);
      adminToast('Đã xóa quà đổi điểm!', 'success');
      loadAdminLoyaltyDashboard();
    } catch (err) {
      adminToast('Lỗi xóa quà: ' + err.message, 'error');
    }
  }
  window.deleteAdminLoyaltyReward = deleteAdminLoyaltyReward;

  async function updateAdminRedemptionStatus(id, nextStatus) {
    try {
      const res = await api.put(`/api/admin/loyalty/redemptions/${id}/status`, { status: nextStatus });
      if (res && res.success) {
        adminToast('Đã cập nhật trạng thái xử lý đổi mô hình!', 'success');
        loadAdminLoyaltyDashboard();
      }
    } catch (err) {
      adminToast('Lỗi cập nhật trạng thái: ' + err.message, 'error');
    }
  }
  window.updateAdminRedemptionStatus = updateAdminRedemptionStatus;

})();
