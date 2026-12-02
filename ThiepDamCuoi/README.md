# Thiệp cưới điện tử

Mẫu thiệp cưới Next.js gồm trang thiệp công khai và trang quản lý nội dung tại `/admin`.

## Chạy dự án

```bash
npm install
npm run dev
```

Mở `http://localhost:3000` để xem thiệp và `http://localhost:3000/admin` để chỉnh sửa.

## Chức năng chính

- Thiệp dọc mobile-first với hiệu ứng mở rèm, thông tin hai gia đình, địa điểm, lịch cưới, RSVP, quà mừng và album ảnh.
- Trang quản lý cập nhật tên cô dâu/chú rể, ngày giờ, địa chỉ, bảng màu, nhạc và thông tin quà mừng.
- Ba ảnh trong khung được đọc theo tên cố định từ `public/images`; album chỉ lấy ảnh trong
  `public/anh-cuoi` và sắp xếp theo tên file.
- Mỗi RSVP được ghi thành một dòng trong `data/danh-sach-khach.xlsx`; trang quản lý có tìm kiếm, lọc và xóa phản hồi.
- Khung xem trước điện thoại cập nhật ngay khi nhập.

## Kiểm tra bản production

```bash
npm run typecheck
npm run build
npm run start
```

Ứng dụng cần chạy bằng máy chủ Node để đọc thư mục ảnh và ghi file Excel. Không dùng chế độ
static export hoặc ổ đĩa tạm của nền tảng serverless.

## Lưu trữ

- Ảnh trong khung: thay đúng ba file `public/images/couple-hero.png`,
  `public/images/couple-garden.png` và `public/images/couple-window.png`.
- Album: chép ảnh vào `public/anh-cuoi`; tất cả ảnh ở đây được đưa vào album theo thứ tự tên
  file, riêng `qr.*` được dùng làm mã QR quà mừng và không xuất hiện trong album.
- Khách xác nhận: `data/danh-sach-khach.xlsx`.
- Nội dung thiệp (tên, ngày giờ, địa chỉ, màu sắc...): vẫn tự lưu trong `localStorage` của
  trình duyệt quản trị.

Khi website được đưa lên Internet, nên bổ sung đăng nhập cho trang `/admin` và API quản lý
khách. Nếu chạy nhiều máy chủ, hãy chuyển RSVP sang cơ sở dữ liệu và dùng kho ảnh dùng chung.
