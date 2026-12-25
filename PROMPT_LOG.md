# NHẬT KÝ PROMPT (PROMPT LOG) — ĐỒ ÁN CUỐI KHÓA

- **Tên đề tài:** Xây dựng hệ thống Web Thương mại Điện tử & Back-end tích hợp AI — **MINI GT STORE BIÊN HÒA (Săn Xe Biên Hòa)**
- **Nhóm thực hiện (Nhóm 2 — Trường Đại học Lạc Hồng):**
  - **Đỗ Quốc Thịnh:** Back-end (Node.js/Express), Cơ sở dữ liệu PostgreSQL (Supabase), Thanh toán PayOS, Bảo mật phân quyền & Trợ lý AI Chatbox 4 tầng.
  - **Nguyễn Đình Nam:** Front-end Storefront, Admin Portal UI/UX, Responsive Mobile, Trình quản lý Hero Banner & Chủ đề lễ hội.
- **Deploy trực tuyến:** `https://projectnhom2.vercel.app` (Admin: `/admin/`, Swagger UI: `/api-docs`)
- **Công cụ AI sử dụng:** Antigravity AI Agent (Gemini), kết hợp kiểm thử và đối chiếu thủ công từng module.

---

## DANH SÁCH 12 PROMPT QUAN TRỌNG NHẤT TRONG QUÁ TRÌNH XÂY DỰNG

### Prompt 1 — Thiết kế kiến trúc Layered Back-end & Cơ sở dữ liệu
- **Nội dung Prompt:**
  > *"Thiết kế cấu trúc Back-end Node.js + Express theo kiến trúc phân tầng rõ ràng (`routes` → `services` → `config/db`, tách riêng `middleware` và `utils`) cho website bán mô hình xe diecast 1:64, có đầy đủ tìm kiếm, lọc đa tiêu chí, phân trang, đăng ký/đăng nhập JWT và kết nối PostgreSQL Supabase ổn định trên Vercel Serverless."*
- **Tại sao dùng Prompt này:** Đặt nền móng kiến trúc ngay từ đầu để tránh viết dồn toàn bộ SQL vào file route, giúp dễ mở rộng, dễ bảo trì và chạy mượt trên cả máy local lẫn Vercel Serverless.
- **Kết quả & Kiểm soát:** Hình thành kiến trúc chuẩn trong `server/server.js`, `server/routes/*`, `server/services/*`, `server/middleware/auth.js`, `server/config/db.js`.

---

### Prompt 2 — Quy cách sản phẩm kép (Box & Blister Card) + Transaction trừ kho chống bán âm
- **Nội dung Prompt:**
  > *"Nâng cấp bảng `products` và luồng đặt hàng trong `orderService.js` để mỗi mẫu xe quản lý tách biệt tồn kho & giá cho 2 phiên bản `Box` (hộp giấy) và `Card` (vỉ nhựa Blister). Mọi thao tác tạo đơn, cập nhật số lượng và hủy đơn phải chạy trong PostgreSQL transaction tuần tự (không dùng `Promise.all` chung 1 client transaction) để trừ kho và hoàn kho chính xác tuyệt đối."*
- **Tại sao dùng Prompt này:** Trong thực tế bán mô hình 1:64, cùng 1 xe nhưng bản Box và bản Card có giá và tồn kho khác nhau. Ràng buộc không chạy `Promise.all` trong cùng 1 transaction `node-postgres` xuất phát từ lỗi thực tế gặp phải khi kiểm thử đồng thời.
- **Kết quả & Kiểm soát:** Tạo migration `003_add_stock_box_card.js` và khóa kiểm tra tồn kho nguyên tử trong `server/services/orderService.js`.

---

### Prompt 3 — Tích hợp Thanh toán VietQR PayOS, Đặt cọc 30% & Nhận tại Showroom giữ xe 7 ngày
- **Nội dung Prompt:**
  > *"Tích hợp cổng thanh toán VietQR PayOS (tạo link QR tự động + webhook xác nhận trạng thái đã thanh toán), hỗ trợ đặt cọc 30% cho xe Pre-Order. Với hình thức nhận trực tiếp tại Showroom Biên Hòa: phí ship 0đ, cho phép khách hẹn ngày lấy, giữ xe tối đa 7 ngày rồi tự động hủy & hoàn kho nếu quá hạn, và ẩn phần gán mã vận đơn SPX."*
- **Tại sao dùng Prompt này:** Giải quyết trọn vẹn nghiệp vụ thực tế của cửa hàng mô hình (có cả giao nhanh SPX lẫn nhận trực tiếp, vừa bán hàng sẵn vừa mở cọc Pre-Order).
- **Kết quả & Kiểm soát:** Triển khai trong `server/routes/orders.js`, `server/services/orderService.js` và giao diện checkout 4 bước tại `js/app.js`.

---

### Prompt 4 — Đồng bộ đơn hàng đa thiết bị & Tính giá thời gian thực
- **Nội dung Prompt:**
  > *"Khắc phục lỗi cùng 1 tài khoản đăng nhập trên Laptop và Điện thoại hiển thị đơn hàng không khớp do phụ thuộc `localStorage`. Chuyển toàn bộ trạng thái giỏ hàng, đơn hàng, trạng thái đã đọc thông báo và lịch sử chat sang đồng bộ trực tiếp từ PostgreSQL theo `user_id`; đồng thời cập nhật tức thì thành tiền từng món và tổng đơn khi thay đổi số lượng."*
- **Tại sao dùng Prompt này:** Đảm bảo tính nhất quán dữ liệu (Single Source of Truth) ở tầng Back-end thay vì lưu tạm trên trình duyệt.
- **Kết quả & Kiểm soát:** Đồng bộ API `/api/auth/state`, `/api/orders`, và cơ chế làm mới tự động trong `js/api.js` + `js/app.js`.

---

### Prompt 5 — Hệ thống thông báo 2 chiều (Khách hàng & Admin) lưu Database
- **Nội dung Prompt:**
  > *"Xây dựng `notificationService.js` với bảng `notifications` cho cả Khách hàng và Admin: tự động báo khi có đơn mới, đổi trạng thái đơn, khách báo chuyển khoản và khi có tin nhắn chat cần Admin giải đáp; gộp trùng thông báo trên cùng đơn/hội thoại, hỗ trợ đánh dấu đã đọc 1 chạm trên Chuông Admin và gửi email cảnh báo có chống spam 10 phút/lần."*
- **Tại sao dùng Prompt này:** Admin không thể mở trang chat trực 24/7; cần có chuông thông báo, âm thanh, popup góc màn hình, Desktop Notification và email dự phòng để không bỏ sót khách.
- **Kết quả & Kiểm soát:** Hoàn thiện `server/services/notificationService.js`, `server/services/mailService.js` và bộ lắng nghe thông báo trong `admin/js/admin.js`.

---

### Prompt 6 — Địa chỉ hành chính Việt Nam 2 chế độ (Trước & Sau sáp nhập)
- **Nội dung Prompt:**
  > *"Tạo dữ liệu JSON tĩnh cục bộ cho địa chỉ hành chính Việt Nam cả 2 hệ thống: Cũ (3 cấp: 63 Tỉnh/TP → Quận/Huyện → Phường/Xã) và Mới sau sáp nhập (2 cấp: 34 Tỉnh/TP → Phường/Xã/Đặc khu). Lưu cấu trúc phân tầng vào `users` và `orders` qua migration `007`, làm dropdown tìm kiếm có dấu/không dấu dùng chung cho Hồ sơ hội viên và Checkout."*
- **Tại sao dùng Prompt này:** Bắt kịp thay đổi địa giới hành chính thực tế tại Việt Nam và giúp địa chỉ giao hàng SPX chính xác, không phụ thuộc API bên thứ 3 lúc đang bán hàng.
- **Kết quả & Kiểm soát:** Tạo `data/vn-address-old.json`, `data/vn-address-new.json` và `server/migrations/007_address_vip_display_order.js`.

---

### Prompt 7 — Phân quyền quản trị 2 cấp, Mã PIN 6 số & Nhật ký hoạt động (Audit Log)
- **Nội dung Prompt:**
  > *"Triển khai phân quyền quản trị 2 cấp qua migration `009`: cố định 2 tài khoản `super_admin` ở tầng Back-end (chặn tuyệt đối xóa/hạ quyền trả về 403), chặn triệt để `admin` cấp dưới xem doanh thu/báo cáo tài chính bằng cách lọc sạch trường tiền ngay trong JSON API; bổ sung lớp xác thực Mã PIN 6 số (khóa 15 phút sau 5 lần sai) và ghi mọi thao tác quản trị vào `admin_audit_logs`."*
- **Tại sao dùng Prompt này:** Nâng cao bảo mật thực tế cho hệ thống thương mại điện tử: không chỉ ẩn nút trên giao diện mà phải chặn tận gốc ở middleware và API response để không lộ doanh thu qua DevTools.
- **Kết quả & Kiểm soát:** Triển khai trong `server/middleware/auth.js`, `server/routes/admin.js`, `server/services/auditService.js` và `server/migrations/009_super_admin_pin_audit.js`.

---

### Prompt 8 — Thống kê Super Admin chuẩn múi giờ VN (UTC+7), Xuất CSV & Swagger UI
- **Nội dung Prompt:**
  > *"Nâng cấp `analyticsService.js` quy đổi toàn bộ truy vấn ngày/tháng sang `AT TIME ZONE 'Asia/Ho_Chi_Minh'`, hỗ trợ lọc Hôm nay / 7 ngày / 30 ngày / 12 tháng / Tùy chỉnh, bóc tách tiền hàng / phí ship / cọc đang giữ / AOV / % tăng trưởng, xuất báo cáo CSV có BOM tiếng Việt và tự động sinh trang tài liệu Swagger UI tại `/api-docs`."*
- **Tại sao dùng Prompt này:** Tránh lỗi lệch ngày giữa máy chủ cloud UTC (Vercel/Supabase) và giờ Việt Nam, đồng thời đáp ứng đầy đủ yêu cầu tài liệu hóa API chuẩn OpenAPI/Swagger của đồ án.
- **Kết quả & Kiểm soát:** Xây dựng `server/services/analyticsService.js` và `server/config/swagger.js`.

---

### Prompt 9 — Điểm tích lũy (Loyalty), Nhiệm vụ đổi quà chống gian lận & Phân tích quan tâm
- **Nội dung Prompt:**
  > *"Tạo migration `011` cho hệ thống Điểm tích lũy & Đổi quà (ràng buộc `UNIQUE(user_id, mission_code, period_key)` chống spam điểm danh/nhận thưởng trùng, đổi điểm lấy voucher cá nhân `owner_user_id` hoặc quà mô hình) và hệ thống theo dõi hành vi xem xe siêu nhẹ cộng dồn trên `product_click_stats` & `user_product_clicks` (chỉ Super Admin xem tại tab Phân tích quan tâm)."*
- **Tại sao dùng Prompt này:** Tăng trải nghiệm giữ chân khách hàng như sàn TMĐT thật mà vẫn tối ưu dung lượng database free tier (không lưu log click thô gây phình bảng).
- **Kết quả & Kiểm soát:** Hoàn thiện `server/services/loyaltyService.js`, `server/services/trackingService.js` và `server/migrations/011_loyalty_tracking_user_prefs.js`.

---

### Prompt 10 — Trình quản lý Hero Banner động & Xem trước trực tiếp 1:1
- **Nội dung Prompt:**
  > *"Xây dựng trình chỉnh sửa Hero Banner động lưu JSON trong bảng `settings` (không cần migration mới), hỗ trợ 3 bố cục `hotspot` (chấm `+` tương tác kéo thả tọa độ X%/Y%), `spotlight` (1 xe nổi bật) và `collection` (bộ 2–3 xe), kèm khung xem trước 1:1 khớp tỷ lệ hiển thị trên Storefront và đồng bộ kích thước đồng nhất khi chuyển slide."*
- **Tại sao dùng Prompt này:** Giúp chủ shop tự thay đổi chiến dịch banner, gắn logo hãng và chỉnh tọa độ hotspot ngay trên Admin mà không cần sửa code HTML/CSS.
- **Kết quả & Kiểm soát:** Triển khai trong `server/routes/settings.js`, `admin/js/admin.js`, `js/app.js` và `css/components.css`.

---

### Prompt 11 — Tái thiết kế Admin Portal chuẩn SaaS & Trung tâm xử lý đơn SLA
- **Nội dung Prompt:**
  > *"Tái thiết kế giao diện Admin Portal theo phong cách SaaS hiện đại: sidebar tối phân 4 nhóm có nút thu gọn, tách gọn trang Tổng quan (loại bỏ bảng trùng lặp với tab Đơn hàng), bổ sung thanh cảnh báo tồn đọng SLA (đơn chờ duyệt >24h/48h, đơn chưa gán mã SPX >48h) và rà soát sửa sạch các lỗi logic đếm khách hàng, mã giảm giá hết lượt, cảnh báo tồn kho Box/Card."*
- **Tại sao dùng Prompt này:** Đảm bảo giao diện quản trị vừa trực quan dễ vận hành, vừa thống nhất dữ liệu tuyệt đối giữa biểu đồ Tổng quan và các trang nghiệp vụ.
- **Kết quả & Kiểm soát:** Cập nhật toàn diện `admin/index.html`, `admin/css/admin.css`, `admin/js/admin.js` và `server/services/analyticsService.js`.

---

### Prompt 12 — Xây dựng Trợ lý AI Bán Hàng 4 Tầng (Thinking + Tool DB) & Cơ chế nhường Admin
- **Nội dung Prompt:**
  > *"Xây dựng AI Sales Agent trong `aiAgentService.js` với kiến trúc 4 tầng tự động dự phòng: Tầng 1 Google Gemini (Thinking + Native Function Calling tra cứu trực tiếp PostgreSQL) → Tầng 2 Groq (`qwen/qwen3.8-27b`) → Tầng 3 Cloudflare Workers AI → Tầng 4 Bộ máy nội bộ 0-token + Fast-path FAQ; ghi nhận hạn mức theo ngày vào `ai_usage_daily`, rút gọn lịch sử 6 tin để tiết kiệm token, và khi Admin đã vào hỗ trợ thì AI tự nhường không trả lời ngang."*
- **Tại sao dùng Prompt này:** Đây là tính năng AI trọng tâm của đồ án — giúp chatbot trả lời chính xác 100% giá/tồn kho/đơn hàng thật từ DB (chống bịa số liệu), chịu tải tốt khi dùng API miễn phí nhờ 4 tầng dự phòng và phối hợp mượt mà giữa AI với nhân viên thật.
- **Kết quả & Kiểm soát:** Hoàn thiện `server/services/aiAgentService.js`, `server/routes/chat.js`, bảng theo dõi 4 tầng trong Admin và giao diện chat đồng bộ chủ đề lễ hội tại `css/chat.css`.

---

## GỢI Ý ĐOẠN CODE KHÓ ĐỂ GIẢI THÍCH TRONG VIDEO DEMO (3–5 PHÚT)

1. **Đỗ Quốc Thịnh (Back-end & AI):**
   - Giải thích vòng lặp **Tool-Calling + 4-Tier Failover** trong `server/services/aiAgentService.js` (`runSmartSalesAgent`, `runGeminiAgent`, `runOpenAiCompatAgent`, `executeAgentTool`): cách AI không tự bịa giá/tồn kho mà gọi công cụ đọc PostgreSQL sống, cách xử lý lỗi `429 Too Many Requests` bằng cooldown 45 giây để tự chuyển tầng sang Groq / Cloudflare / Bộ máy nội bộ, và cơ chế bảo mật chỉ cho tra đơn của đúng `userId` từ JWT đã xác thực.
2. **Nguyễn Đình Nam (Front-end & UI/UX):**
   - Giải thích cơ chế **Render động Hero Banner + Đồng bộ tọa độ Hotspot/Logo 1:1** giữa Admin Preview (`1360×560`) và Storefront (`js/app.js`, `admin/js/admin.js`), hoặc cơ chế **Giao diện AI Chatbox đồng bộ chủ đề bằng CSS Custom Properties (`--chat-*`) + Mobile Bottom Sheet phản ứng theo `visualViewport`** khi mở bàn phím điện thoại (`css/chat.css`).
