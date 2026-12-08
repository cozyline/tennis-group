# Bật bản web/điện thoại của Tennis Group (dữ liệu trên Google Sheets)

App chạy tại **https://cozyline.github.io/tennis-group/**: mở trên trình duyệt máy tính hay điện thoại, và cài lên màn hình chính được, giống Đá Bào. Toàn bộ dữ liệu của hội nằm trong **một file Google Sheets** của hội, miễn phí, chỉ cần một tài khoản Google.

- **Khách** (mở link chung): xem lịch, xếp hạng, quỹ, điều lệ và gửi đơn gia nhập. Không thấy số điện thoại.
- **Thành viên** mở **link riêng** do Ban điều hành gửi qua Zalo. Không cần đăng nhập. Mở một lần là máy nhớ, app tự nhận ra "bạn là thành viên số N".
- **Quản trị** tạo hoặc thu hồi link riêng ngay trong app (nút 👤).

Làm một lần, khoảng 10 phút.

## 0. Bật GitHub Pages cho repo
1. Vào **Settings → General → Danger Zone → Change visibility → Make public**. Công khai chỉ là mã nguồn. Dữ liệu hội nằm trong Google Sheets, không nằm trong repo.
2. Vào **Settings → Pages**. Ở mục **Source**, chọn **Deploy from a branch**, nhánh **main**, thư mục **/ (root)**, rồi bấm **Save**.

## 1. Tạo file Google Sheets của hội
1. Đăng nhập tài khoản Google sẽ giữ dữ liệu hội. Nên dùng tài khoản chung của hội hoặc của Chủ tịch.
2. Mở https://sheets.new và đặt tên file `Tennis Group – dữ liệu`.

## 2. Dán đoạn cầu nối (Apps Script)
1. Trong file Sheets, chọn **Tiện ích mở rộng → Apps Script**.
2. Xoá hết nội dung có sẵn. Dán **toàn bộ** file [`apps-script/Code.gs`](apps-script/Code.gs) vào, rồi bấm 💾 **Lưu**.
3. Ở thanh trên, chọn hàm **`caiDat`** rồi bấm **▶ Chạy**.
   - Google hỏi quyền: chọn **Xem xét quyền**, chọn tài khoản, bấm **Nâng cao**, bấm **Đi tới … (không an toàn)**, rồi bấm **Cho phép**. Đây là đoạn mã của chính bạn, chỉ truy cập file Sheets này.
4. Quay lại file Sheets. Tab **keys** sẽ có một dòng `admin`. Cột đầu tiên là **mã quản trị**, hãy giữ kín mã này.

## 3. Triển khai thành ứng dụng web
1. Trong Apps Script, bấm **Triển khai → Tùy chọn triển khai mới**.
2. Bấm ⚙ cạnh "Chọn loại" và chọn **Ứng dụng web**.
   - **Thực thi với tư cách:** *Tôi*
   - **Người có quyền truy cập:** *Bất kỳ ai*
3. Bấm **Triển khai** và sao chép **URL ứng dụng web** (dạng `https://script.google.com/macros/s/…/exec`).
4. Gửi URL này cho Claude để dán vào app. Hoặc tự sửa file [`sheets-config.js`](sheets-config.js) trên GitHub (bấm ✏️) thành:
   ```js
   window.SHEETS_URL = "https://script.google.com/macros/s/…/exec";
   ```
   rồi bấm **Commit changes**.

   "Bất kỳ ai" chỉ có nghĩa là app gọi được tới đoạn cầu nối. Ai được đọc số điện thoại hay được ghi dữ liệu là do **link riêng** quyết định.

## 4. Vào app với quyền quản trị và chuyển dữ liệu cũ
1. Mở `https://cozyline.github.io/tennis-group/#k=MÃ_QUẢN_TRỊ`. Thay `MÃ_QUẢN_TRỊ` bằng mã ở tab **keys**. Hoặc mở app, bấm **👤** và dán mã vào.
2. Trên **cùng một máy**:
   - Ở bản claude.ai (https://claude.ai/artifact/JLfzTMwLiYeUKD29tFydHz), bấm **⚙︎ Cài đặt → Xuất toàn bộ dữ liệu**. App sẽ sao chép dữ liệu vào bộ nhớ tạm.
   - Ở bản web, bấm **⚙︎ Cài đặt → Nhập dữ liệu**, dán vào, bấm **Nhập** rồi bấm **Đồng ý**.

## 5. Gửi link riêng cho từng thành viên
1. Bấm **👤** để thấy danh sách **Link riêng của thành viên**. Bấm **Tạo link cho … người chưa có**, hoặc bấm **Tạo link** từng người.
2. Bấm **Gửi** ở từng người. App soạn sẵn tin Zalo có link riêng ("Chào thành viên số 7!…"). Gửi riêng cho đúng người.
3. Thành viên mở link. App tự nhận ra số của họ và hỏi tên một lần.
4. Mất điện thoại, đổi máy hay rời hội: bấm **Thu hồi** rồi tạo link mới.
5. Muốn thêm người làm quản trị, ví dụ Chủ tịch: ở mục **Link quản trị**, chọn người, bấm **Tạo & sao chép** rồi gửi riêng cho họ.

Người mới đăng ký ở form **Thành viên mới** không cần link. Khi Chủ tịch duyệt (với link quản trị), app tự tạo link riêng cho người mới và soạn tin Zalo để gửi.

## Lưu ý
- **Tốc độ:** thay đổi của người khác hiện trên máy bạn sau khoảng 15 giây, hoặc ngay khi bạn mở lại app. Việc bạn tự bấm thì hiện ngay.
- **Không chia sẻ file Sheets ra ngoài.** File chứa số điện thoại thành viên, chỉ nên chia sẻ cho Ban điều hành.
- **Bảng dễ đọc cho Ban điều hành:** trong file Sheets chọn menu **Tennis Group → Làm mới bảng xem**. Lệnh này tạo các tab **Thành viên**, **Thu chi**, **Hội phí** để xem và in. Muốn sửa dữ liệu thì sửa trong app, đừng sửa tab `docs`.
- **Cập nhật đoạn cầu nối** khi Claude sửa `Code.gs`: dán bản mới, rồi vào **Triển khai → Quản lý tùy chọn triển khai → ✏️ → Phiên bản: Phiên bản mới → Triển khai**. URL giữ nguyên.
- **Sao lưu:** Google Sheets tự lưu lịch sử phiên bản (**Tệp → Nhật ký phiên bản**). Ngoài ra, trong app có **⚙︎ Cài đặt → Xuất toàn bộ dữ liệu**.
