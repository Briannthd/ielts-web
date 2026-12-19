# IELTS Vocab — web học từ vựng cá nhân

Web tĩnh, chạy hoàn toàn trên trình duyệt, **miễn phí 100%**. Dữ liệu lưu ngay trên máy bạn (IndexedDB qua Dexie.js).

## Tính năng
- **Từ vựng**: thẻ từ kiểu YouPass (từ, phiên âm, từ loại, nghĩa Việt, định nghĩa, câu ví dụ + dịch, đồng nghĩa, nhãn). Tìm, lọc, sửa, xoá. Thêm nhiều từ một lúc.
- **Tự tra nghĩa**: mặc định dùng từ điển miễn phí dictionaryapi.dev + dịch miễn phí MyMemory. Nếu dán API key Gemini (có gói free) trong Cài đặt thì AI viết nghĩa Việt và câu ví dụ kiểu IELTS.
- **Ôn tập flashcard** theo lặp lại ngắt quãng (kiểu SM-2): Quên / Khó / Nhớ / Dễ. Phím tắt: Space để lật, 1–4 để chấm.
- **Phát âm**: giọng đọc có sẵn của trình duyệt (Web Speech API), có nút đọc chậm 🐢.
- **Quiz**: trắc nghiệm (2 chiều), điền từ vào câu ví dụ, nghe rồi viết. Câu sai tự đưa từ vào lịch ôn hôm nay.
- **Ghi chú ngữ pháp**: viết bằng cú pháp đơn giản (## tiêu đề, **đậm**, - gạch đầu dòng, > lưu ý). Danh sách tự chia mục **Writing Task 1 / Writing Task 2 / Writing chung / Khác** theo nhãn (nhãn có "task 1" hoặc "task 2"), bấm tên mục để thu gọn.
- **Nhập ghi chú**: nút **Nhập** trong tab Ngữ pháp nhận file `.json` ghi chú, chỉ thêm ghi chú mới, không xoá hay ghi đè dữ liệu khác. File `ghi-chu-writing-band6.json` có sẵn 22 ghi chú tóm tắt sách *IELTS Writing Journey: From Basics to Band 6.0*.
- **Thống kê**: streak, mục tiêu ngày, biểu đồ 14 ngày, lịch học 18 tuần, thẻ sắp đến hạn.
- **Nhập từ file** Excel (.xlsx/.xls), CSV, TXT (kể cả file xuất từ Quizlet/Anki): tự nhận cột, cho chỉnh ghép cột, xem trước, tự tra phần còn thiếu, xử lý từ trùng. Có file Excel mẫu.
- **Nhập từ ảnh chụp màn hình**: chọn / kéo thả / Ctrl+V ảnh → Tesseract.js đọc chữ ngay trên máy → chọn từ muốn thêm.
- **Sao lưu / khôi phục** bằng file JSON. Có bộ 40 từ IELTS mẫu để bắt đầu.

## Chạy thử trên máy
Cách 1: mở thẳng file `index.html` bằng Chrome hoặc Edge.
Cách 2 (ổn định hơn): trong thư mục này chạy `python -m http.server 8000` rồi mở http://localhost:8000

## Đưa lên mạng miễn phí bằng GitHub Pages
1. Tạo repo mới trên GitHub (vd. `ielts-vocab`), để Public.
2. Tải toàn bộ file trong thư mục này lên repo (nút **Add file → Upload files**), giữ nguyên cấu trúc thư mục `js/` và `vendor/`.
3. Vào **Settings → Pages**, phần *Build and deployment* chọn **Deploy from a branch**, branch `main`, thư mục `/ (root)`, bấm Save.
4. Sau 1–2 phút web có ở `https://<tên-github>.github.io/ielts-vocab/`.

Lưu ý: dữ liệu nằm riêng trong từng trình duyệt / từng máy. Muốn chuyển sang máy khác (hoặc điện thoại), bấm **Sao lưu** ở máy cũ rồi **Khôi phục** ở máy mới.

## Cấu trúc
- `index.html`, `style.css`
- `js/db.js`: cơ sở dữ liệu, lịch ôn ngắt quãng, streak, sao lưu
- `js/lookup.js`: tra từ (từ điển, dịch, Gemini)
- `js/app.js`: giao diện các tab
- `js/seed.js`: 40 từ mẫu + ghi chú ngữ pháp mẫu
- `js/import.js`: nhập từ file Excel/CSV/TXT
- `js/icons.js`: icon Lucide (ISC)
- `vendor/dexie.min.js`: thư viện Dexie 4 (Apache-2.0)
- `vendor/xlsx.full.min.js`: SheetJS 0.18.5 đọc/ghi Excel (Apache-2.0)
