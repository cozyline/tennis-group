# Tennis Group

App quản lý hội tennis phong trào (12–16 thành viên cố định + vãng lai). Một file `index.html` chạy được ở hai nơi. Mọi thành viên mở cùng một link, dữ liệu lưu chung và cập nhật tức thì.

- **Bản web/điện thoại** (cài lên màn hình chính được): https://cozyline.github.io/tennis-group/. Dữ liệu lưu ở **Firebase** ([HUONG-DAN-FIREBASE.md](HUONG-DAN-FIREBASE.md): tức thì, đăng nhập Google/email) hoặc **Google Sheets** ([HUONG-DAN-GOOGLE-SHEETS.md](HUONG-DAN-GOOGLE-SHEETS.md): link riêng cho từng thành viên).
- **Bản claude.ai** (artifact): https://claude.ai/artifact/JLfzTMwLiYeUKD29tFydHz

App tự nhận biết đang chạy ở đâu: có `window.claude` thì dùng db của artifact, không có thì `firebase-config.js` có cấu hình → Firestore; nếu không → `sheets-config.js` → Google Sheets qua Apps Script (`apps-script/Code.gs`). Cả hai có cùng kiểu API (`collection().onSnapshot`, `doc().set/delete`). Bản Sheets đồng bộ bằng cách hỏi máy chủ mỗi 15 giây, có bộ nhớ đệm trên máy.
- Giao diện tiếng Việt, tối ưu điện thoại, có chế độ tối, tông Grand Slam sân cứng.

## Tính năng

| Nhóm | Nội dung |
|---|---|
| **Thanh trên cùng** | Trang chủ · Giới thiệu · Điều lệ · Quỹ · 📲 Cài app (hướng dẫn cài theo từng loại máy; ẩn khi đã mở bằng app đã cài) |
| **Giới thiệu** | 11 slide giới thiệu hội và hướng dẫn dùng app, xem được qua link công khai |
| **Thành viên** | Bạn là ai (chọn tên), thành viên cố định / vãng lai, Ban điều hành và phân quyền, điểm trình 450–800 (cách tính nội bộ), đăng ký nghỉ (off) |
| **Gia nhập** | Form tên, SĐT Zalo, giới tính, độ tuổi, kinh nghiệm, khảo sát 12 kỹ thuật (1–5) gợi ý trình; Ban điều hành cho ý kiến, Chủ tịch duyệt/phủ quyết; người xem công khai gửi đơn qua Zalo |
| **Số hội viên cố định** | Cài đặt "Số hội viên cố định mong muốn" (hội tự đổi theo thời điểm); thẻ tiến độ n/mục tiêu, còn thiếu bao nhiêu, phí tháng dự kiến khi đủ người; **Thêm suất** tạo sẵn "Member N" để mời qua Zalo; người mới được duyệt tự vào suất trống |
| **Tuyển thành viên** | Soạn bài quảng bá Facebook / Zalo / TikTok kèm link |
| **Lịch chơi** | Lặp hàng tuần, đăng ký tham gia, điểm danh, vãng lai (mỗi thành viên giới thiệu 1 người/tháng, Chủ tịch duyệt), buổi trong 24h được làm nổi bật |
| **Chia trận** | Ghép cặp ngẫu nhiên (hoặc cân bằng trình), đánh xong mới ghi tỉ số |
| **Xếp hạng** | Mã trận theo tháng, đủ người trong trận xác nhận mới hợp lệ; thắng 3 · hoà 5–5 được 1 · thua 0; đánh đơn ×1.2; kỳ 6 tháng; đề xuất điều chỉnh trình |
| **Tournament** | 2 lần/năm (T6, T12); 50% điểm cao bốc thăm với 50% điểm thấp |
| **Quỹ** | Phí tháng = hội phí + tiền banh (8 hộp × 200k chia đều); tiền sân, banh tự trừ; quỹ sân và quỹ tournament; quỹ theo tháng; dự toán năm; trích giải nhất/nhì/đồng ba/khác; liên hoan sau giải (thiếu chia đều); tài khoản quỹ công khai + MoMo |
| **Nhắc phí** | Đầu tháng nhắc qua Zalo từng người / cả nhóm, theo dõi đã nhắc, hạn đóng |
| **Điều lệ** | 10 điều tự điền theo cài đặt; Chủ tịch sửa được |

## Cấu trúc

```
index.html          app (HTML + CSS + JS, không cần build)
capabilities.json   khai báo quyền db của artifact (bản claude.ai)
firebase-config.js  cấu hình Firebase (để null nếu dùng Google Sheets) – không phải mật khẩu
firestore.rules     quy tắc bảo mật Firestore (dán vào Firebase Console)
sheets-config.js    địa chỉ Apps Script của Google Sheets hội (bản web)
apps-script/Code.gs cầu nối Google Sheets ↔ app: lưu dữ liệu, link riêng (key) của thành viên, quyền đọc/ghi
manifest.webmanifest, icon-*.png   cài lên điện thoại
tests/mock.js       db giả lập trong bộ nhớ để chạy thử bản claude.ai
tests/smoke.js      kiểm thử Playwright bản claude.ai (điện thoại + máy tính, sáng + tối)
tests/fake-gas.js   chạy chính Code.gs trong Node với Google Sheets giả lập
tests/rules.mjs     kiểm thử 33 tình huống quyền của firestore.rules
tests/web-firebase.js kiểm thử bản web Firebase với máy giả lập (đăng nhập, cấp quyền, duyệt đơn, thu hồi)
tests/web.js        kiểm thử bản web Google Sheets: khách, link quản trị, link riêng thành viên, duyệt đơn, thu hồi, nhập dữ liệu
```

## Dữ liệu (db của artifact)

| Đường dẫn | Nội dung | Ai đọc |
|---|---|---|
| `club/info`, `club/budget`, `club/charter` | cài đặt hội, dự toán, điều lệ | mọi người |
| `members/{id}` | tên, trình, vai trò, loại | mọi người |
| `contacts/{id}` | SĐT Zalo, giới tính, độ tuổi, kinh nghiệm, khảo sát | chỉ thành viên (quyền chỉnh sửa) |
| `joins/{id}`, `jvotes/{joinId}__{memberId}` | đơn gia nhập, ý kiến Ban điều hành | chỉ thành viên |
| `sessions`, `rsvp`, `guests` | lịch chơi, đăng ký, vãng lai | mọi người |
| `matches`, `confirms` | trận đấu, xác nhận tỉ số | mọi người |
| `dues/{YYYY-MM}__{id}`, `moneys`, `reminds` | đóng phí, thu chi, đã nhắc | mọi người (minh bạch quỹ) |
| `tourney/{YYYY-H1/H2}`, `offs`, `live/pairing` | bốc thăm, giải, liên hoan; nghỉ; chia trận hôm nay | mọi người |

Mỗi lượt đăng ký/xác nhận/đóng phí là một document riêng để nhiều người bấm cùng lúc không ghi đè nhau.

## Quyền

Bản web Firebase: khách xem trang công khai; đăng nhập Google/email, chọn số thứ tự, xin quyền → chủ app/quản trị cấp; người mới gửi đơn khi đã đăng nhập thì được cấp quyền tự động lúc Chủ tịch duyệt.

Bản web Google Sheets: khách (link chung) xem trang công khai và gửi được đơn gia nhập. Thành viên mở **link riêng** (`#k=…`, tạo trong 👤) thì được ghi và thấy SĐT; app tự nhận ra số thứ tự. **Quản trị** tạo, gửi, thu hồi link riêng. Chủ tịch duyệt đơn bằng link quản trị thì người mới tự có link. Chi tiết: [HUONG-DAN-GOOGLE-SHEETS.md](HUONG-DAN-GOOGLE-SHEETS.md).

Vai trò trong hội (cả hai bản):

- **Người xem** (link công khai): xem lịch, xếp hạng, quỹ, điều lệ, slide; gửi đơn gia nhập qua Zalo. Không thấy SĐT.
- **Thành viên** (được Share với quyền Contributor/Editor): đăng ký buổi, ghi & xác nhận tỉ số, đóng phí.
- **Chủ tịch**: duyệt thành viên/vãng lai (phủ quyết), chốt điểm trình, sửa điều lệ, bốc thăm.
- **Phó chủ tịch tài chính**: nhắc phí, trích giải, ghi chi liên hoan.
- **Ủy viên tổ chức**: bốc thăm tournament. **Ủy viên dự khuyết**: cho ý kiến đơn gia nhập.

## Phát hành

- **Bản web:** GitHub Pages phục vụ thẳng repo này (nhánh `main`, thư mục gốc). Đẩy lên `main` thì khoảng 1–2 phút sau app tự cập nhật. Sửa `apps-script/Code.gs` thì dán lại vào Apps Script và triển khai phiên bản mới (URL giữ nguyên).
- **Bản claude.ai:** artifact `Tennis Group` (slug `8c6a8485-35e6-4ccf-9050-f880c39e1be9`) – phát hành lại `index.html`; nếu đổi quyền db thì khai báo `capabilities.json` trước.

## Chạy thử

```bash
npm install && npx playwright install chromium
npm test             # bản claude.ai
npm run test:web       # bản web Google Sheets (chạy chính Code.gs trên Sheets giả lập)
npm run test:firebase  # bản web Firebase với máy giả lập (cần Java)
npm run test:rules     # quy tắc bảo mật Firestore (cần Java)
```
