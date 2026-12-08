# Bật bản web/điện thoại của Tennis Group bằng Firebase (miễn phí)

App chạy tại **https://cozyline.github.io/tennis-group/**. Mở được trên trình duyệt máy tính hay điện thoại, và cài lên màn hình chính được, giống Đá Bào.

## Firebase hay Google Sheets?
App dùng được cả hai kho dữ liệu, và tự chọn theo cấu hình:

| | **Firebase** (hướng dẫn này) | **Google Sheets** ([HUONG-DAN-GOOGLE-SHEETS.md](HUONG-DAN-GOOGLE-SHEETS.md)) |
|---|---|---|
| Cập nhật giữa các máy | Tức thì | Khoảng 15 giây |
| Thành viên vào app | Đăng nhập Google/email, rồi được cấp quyền | Mở link riêng do Ban điều hành gửi qua Zalo |
| Xem dữ liệu dạng bảng | Trong Firebase Console | Ngay trong file Sheets (tab Thành viên, Thu chi, Hội phí) |
| Chạy khi mất mạng | Có, dữ liệu tự gửi khi có mạng lại | Chỉ xem dữ liệu đã tải |

- Khi `firebase-config.js` **có cấu hình**, app dùng Firebase. Nếu để trống, app dùng Google Sheets (`sheets-config.js`).
- Hai kho **độc lập**, không tự đồng bộ cho nhau. Muốn chuyển từ kho này sang kho kia thì dùng **⚙︎ Cài đặt → Xuất toàn bộ dữ liệu**, rồi **Nhập dữ liệu** ở kho mới.
- Có thể cài sẵn cả hai, để Google Sheets làm kho dự phòng.

## 0. GitHub Pages
Repo đã công khai. Vào **Settings → Pages**, ở mục **Source** chọn **Deploy from a branch**, nhánh **main**, thư mục **/ (root)**, rồi bấm **Save**. Khoảng 1–2 phút sau, link app ở trên mở được.

## 1. Tạo dự án Firebase
1. Vào https://console.firebase.google.com và đăng nhập Google. Nên dùng tài khoản chung của hội hoặc của người quản lý kỹ thuật.
2. Bấm **Create a project** (Tạo dự án), đặt tên `tennis-group`. Tắt Google Analytics (không cần), rồi bấm **Create**.

## 2. Bật kho dữ liệu (Firestore)
1. Ở menu trái, chọn **Build → Firestore Database → Create database**.
2. Chọn vị trí **asia-southeast1 (Singapore)** cho gần Việt Nam, rồi chọn **Start in production mode** và bấm **Create**.
3. Mở tab **Rules**. Xoá hết nội dung có sẵn, dán **toàn bộ** file [`firestore.rules`](firestore.rules) vào, rồi bấm **Publish**.

## 3. Bật đăng nhập
1. Chọn **Build → Authentication → Get started**.
2. Trong tab **Sign-in method**:
   - Bật **Google**, chọn email hỗ trợ, rồi bấm **Save**.
   - Bật **Email/Password**, tick thêm **Email link (passwordless sign-in)**, rồi bấm **Save**.
3. Trong tab **Settings → Authorized domains**, bấm **Add domain** và nhập `cozyline.github.io`.

## 4. Lấy cấu hình web
1. Bấm bánh răng ⚙ → **Project settings**. Kéo xuống mục **Your apps**, bấm biểu tượng **</>** (Web).
2. Đặt tên `Tennis Group web`. Không tick Firebase Hosting. Bấm **Register app**.
3. Firebase hiện một đoạn `const firebaseConfig = { apiKey: "...", authDomain: "...", ... }`. Sao chép đoạn trong ngoặc `{ ... }`.
4. Gửi đoạn đó cho Claude để dán vào app. Hoặc tự mở file [`firebase-config.js`](firebase-config.js) trên GitHub, bấm bút ✏️, sửa thành:
   ```js
   window.FIREBASE_CONFIG = { apiKey: "...", authDomain: "...", projectId: "...", storageBucket: "...", messagingSenderId: "...", appId: "..." };
   ```
   rồi bấm **Commit changes**.

   Đoạn cấu hình này **không phải mật khẩu**, để công khai được. Quyền đọc/ghi do `firestore.rules` ở bước 2 quyết định.

## 5. Nhận quyền chủ app và chuyển dữ liệu
1. Mở nơi đang có dữ liệu: bản claude.ai (https://claude.ai/artifact/JLfzTMwLiYeUKD29tFydHz), hoặc bản Google Sheets nếu hội đã dùng. Vào **⚙︎ Cài đặt → Xuất toàn bộ dữ liệu**. App sao chép toàn bộ dữ liệu vào bộ nhớ tạm. Nếu chưa sao chép được, bấm vào ô hiện ra để chọn hết rồi tự sao chép.
2. Mở bản web, bấm **👤 → Đăng nhập Google**, rồi bấm **Nhận quyền chủ app**. Việc này chỉ làm một lần: người bấm đầu tiên sẽ là chủ app.
3. Vào **⚙︎ Cài đặt → Nhập dữ liệu**, dán nội dung vào ô, bấm **Nhập** rồi bấm **Đồng ý**.

   Làm bước 1 và 3 trên **cùng một máy**, vì bộ nhớ tạm không chuyển được giữa hai máy.

## 6. Mời thành viên
- Gửi link app vào nhóm Zalo. Nút **Mời cả hội qua Zalo** đã dùng sẵn link bản web.
- Mỗi người mở link, bấm **👤 → Đăng nhập**, chọn **số thứ tự** của mình (ví dụ "Member 7", Ban điều hành báo trước) rồi bấm **Xin quyền ghi dữ liệu**. Khi được cấp quyền, app hỏi tên một lần.
- Chủ app (hoặc người được chủ app cho làm **Quản trị**) mở **👤**, bấm **Cấp** cho từng yêu cầu.
- Người mới đăng ký qua form **Thành viên mới** thì đăng nhập khi gửi đơn. Khi Chủ tịch duyệt đơn, tài khoản đó tự có quyền.
- Thu hồi quyền: chủ app hoặc quản trị mở **👤 → Thu hồi**.

## Cài lên điện thoại
Bấm nút **📲 Cài app** ở hàng trên cùng của app. App hiện hướng dẫn đúng cho máy đang dùng, kèm link để gửi cho người khác. Trên Android/máy tính, nếu trình duyệt cho phép, app cài luôn mà không cần làm tay.

- **iPhone (Safari):** bấm nút Chia sẻ → **Thêm vào MH chính**.
- **Android (Chrome):** bấm ⋮ → **Thêm vào màn hình chính** (hoặc **Cài đặt ứng dụng**).

## Ai được làm gì
| Ai | Xem lịch, xếp hạng, quỹ | Xem SĐT, đơn gia nhập | Ghi dữ liệu | Cấp/thu hồi quyền |
|---|---|---|---|---|
| Khách (chưa đăng nhập) | ✓ | – | – (gửi đơn qua Zalo) | – |
| Đã đăng nhập, chưa được cấp | ✓ | – | chỉ gửi đơn gia nhập / xin quyền | – |
| Thành viên được ghi | ✓ | ✓ | ✓ | – (Chủ tịch duyệt đơn thì tự cấp cho người mới) |
| Quản trị | ✓ | ✓ | ✓ | ✓ |
| Chủ app | ✓ | ✓ | ✓ | ✓ + chỉ định quản trị |

Vai trò trong hội (Chủ tịch, Phó chủ tịch – Tài chính, …) vẫn đặt trong **Thành viên** như trước. Quyền tài khoản ở bảng trên chỉ quyết định ai được ghi dữ liệu.

## Hạn mức gói miễn phí (Spark)
Mỗi ngày được 50.000 lượt đọc và 20.000 lượt ghi, lưu tối đa 1 GB. Hội 20 người dùng hằng ngày chỉ tốn vài phần trăm hạn mức này. Không cần nhập thẻ thanh toán.

Gói miễn phí chỉ cho gửi **rất ít email chứa link đăng nhập mỗi ngày**. Vì vậy nên để mọi người **đăng nhập bằng Google**, còn email chỉ dành cho người không có tài khoản Google. Đăng nhập một lần thì máy nhớ luôn, lần sau không phải đăng nhập lại.
