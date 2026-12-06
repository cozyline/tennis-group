# Tennis Group

App quản lý hội tennis phong trào (12–16 thành viên cố định + vãng lai), một file `index.html` chạy dưới dạng **artifact dùng chung trên claude.ai**: mọi thành viên mở cùng một link, dữ liệu lưu chung và cập nhật tức thì.

- App đang chạy: https://claude.ai/artifact/JLfzTMwLiYeUKD29tFydHz
- Giao diện tiếng Việt, tối ưu điện thoại, có chế độ tối, tông Grand Slam sân cứng.

## Tính năng

| Nhóm | Nội dung |
|---|---|
| **Giới thiệu** | 11 slide giới thiệu hội và hướng dẫn dùng app, xem được qua link công khai |
| **Thành viên** | Bạn là ai (chọn tên), thành viên cố định / vãng lai, Ban điều hành và phân quyền, điểm trình 450–800 (cách tính nội bộ), đăng ký nghỉ (off) |
| **Gia nhập** | Form tên, SĐT Zalo, giới tính, độ tuổi, kinh nghiệm, khảo sát 12 kỹ thuật (1–5) gợi ý trình; Ban điều hành cho ý kiến, Chủ tịch duyệt/phủ quyết; người xem công khai gửi đơn qua Zalo |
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
capabilities.json   khai báo quyền db của artifact
tests/mock.js       db giả lập trong bộ nhớ để chạy thử ngoài claude.ai
tests/smoke.js      kiểm thử Playwright (điện thoại + máy tính, sáng + tối)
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

- **Người xem** (link công khai): xem lịch, xếp hạng, quỹ, điều lệ, slide; gửi đơn gia nhập qua Zalo. Không thấy SĐT.
- **Thành viên** (được Share với quyền Contributor/Editor): đăng ký buổi, ghi & xác nhận tỉ số, đóng phí.
- **Chủ tịch**: duyệt thành viên/vãng lai (phủ quyết), chốt điểm trình, sửa điều lệ, bốc thăm.
- **Phó chủ tịch tài chính**: nhắc phí, trích giải, ghi chi liên hoan.
- **Ủy viên tổ chức**: bốc thăm tournament. **Ủy viên dự khuyết**: cho ý kiến đơn gia nhập.

## Phát hành

App là artifact `Tennis Group` (slug `8c6a8485-35e6-4ccf-9050-f880c39e1be9`). Cập nhật bằng cách phát hành lại `index.html` lên artifact; nếu đổi quyền db thì khai báo `capabilities.json` trước khi phát hành code dùng quyền mới.

## Chạy thử

```bash
npm install        # hoặc dùng playwright có sẵn
npm test
```
