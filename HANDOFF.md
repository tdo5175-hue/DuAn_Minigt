# HANDOFF - MINI GT Store (`Project_SanxeBienHoa`)

## Trạng thái
- 2026-12-09 09:21 (+07:00): Đã hoàn tất tối ưu hiệu năng Admin/Storefront, hộp thoại xác nhận, đồng bộ lý do hủy đơn và sửa lỗi treo mã QR PayOS; mọi thay đổi đã push lên `origin/main` (commit `e7bbc0d`).

## Đã xong
- Tối ưu API & đồng bộ dữ liệu: `server/services/orderService.js` (cooldown `30s` tự hủy quá hạn, bỏ `GROUP BY` toàn bảng), `server/routes/admin.js` (chạy song song dashboard/orders, gỡ FK khi xóa user), `server/routes/orders.js` (chuẩn `ok()`, cache `payosLinkMemoryCache` 15 phút + timeout `5s/7.5s` + fallback VietQR động). Đã kiểm thử HTTP trên `127.0.0.1:5000` (tạo đơn -> trừ/hoàn kho -> PayOS `1995ms` lần 1 / `224ms` cache).
- Hộp thoại xác nhận & Admin mượt mà: `admin/index.html`, `admin/css/admin.css`, `admin/js/admin.js` (`#adminConfirmModal`, cache đơn mở modal, đồng bộ `Map`, tách tab nguồn `TAB_INSTANCE_ID` trong `js/api.js`, tăng polling `8000ms`).
- Hiển thị lý do hủy & sửa UI Storefront: `index.html`, `css/style.css`, `css/components.css` (sửa `#storeConfirmModal` dùng `.modal-container` + `.modal-close-btn` tránh mất nền), `js/app.js` (`parseOrderCancelMeta` ở top-level, khôi phục QR trong `restoreOpenCustomerQrPanels()`, cache QR trong `sessionStorage`, tắt polling QR khi đóng modal). Đã kiểm tra `node --check` 8 tệp JS và test VM cho `renderMyOrdersCenterUI`.
- GitHub `main...origin/main` đã đồng bộ tới commit `e7bbc0d` (`ed2202f` -> `0c82f8b` -> `5708870` -> `ce81c66` -> `0cd9f5e` -> `e7bbc0d`).

## Bước tiếp theo
1. Kiểm tra UI trực tiếp trên trình duyệt (đăng nhập Admin + Storefront, xác nhận không còn lỗi hiển thị trên `https://projectnhom2.vercel.app` sau khi deploy commit `e7bbc0d`, hoặc khởi động lại `node server/server.js` nếu test local tại `http://127.0.0.1:5000`).
2. Rà soát 2 tệp ảnh mới chưa theo dõi git (`image/1248_1.jpg`, `image/1248_card.webp`) xem có thuộc sản phẩm mới cần cập nhật/commit hay không.

## Chờ tôi quyết định
- Có cần giữ, gắn vào sản phẩm nào, hay xóa 2 tệp ảnh untracked `image/1248_1.jpg` và `image/1248_card.webp` trong workspace?
- Có cần mở trình duyệt kiểm tra trực tiếp lại bản deploy Vercel (`projectnhom2.vercel.app`) và admin ngay bây giờ không?
- Yêu cầu tính năng hoặc chỉnh sửa tiếp theo cho phiên mới (nếu có).

## Bẫy đã gặp
- Server local cổng `5000` (`node server/server.js`) đã dừng sau khi workspace restart; phải bật lại trước khi chạy test local.
- Node `pg` Transaction (`db.withTransaction`) dùng 1 connection: không chạy `Promise.all` song song các query trên cùng client transaction.
- Luôn định nghĩa helper (như `parseOrderCancelMeta`) ở top-level trong `js/app.js` thay vì lồng bên trong hàm khác gây `ReferenceError`.
- Storefront dùng `.modal-container` + `.modal-close-btn` (`css/components.css`), còn Admin dùng `.modal-card` + `.modal-close` (`admin/css/admin.css`); dùng nhầm sẽ mất nền modal.
- Sau khi sửa frontend phải tăng query version (`?v=...`) trong `index.html`, `css/style.css`, `admin/index.html` để tránh dính cache trình duyệt/Vercel.
- `server/scripts/test_system_e2e.js` còn dùng cú pháp SQL Server cũ (`dbo.vw_ProductList`), không tương thích Supabase PostgreSQL hiện tại.
- Trong `js/app.js`, re-render danh sách đơn mà chỉ set `display = 'block'` cho `#qrPanel_*` mà không gọi `loadPayosQrForOrderPanel(code)` sẽ làm spinner quay vô tận.
- Hạn chế dùng `rg` (không có sẵn trên PowerShell Windows này); dùng `Select-String` và pipeline `node -` thay thế khi truyền code có dấu nháy vào Node.
