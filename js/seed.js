// Starter data: 40 common IELTS words (band 5–6.5) and a few grammar notes.
window.SEED_WORDS = [
  ["significant", "/sɪɡˈnɪfɪkənt/", "adj", "đáng kể, quan trọng", "There was a significant increase in the number of students.", "Đã có sự tăng đáng kể về số lượng sinh viên."],
  ["approximately", "/əˈprɒksɪmətli/", "adv", "xấp xỉ, khoảng", "Approximately 40% of people use public transport.", "Khoảng 40% người dân dùng phương tiện công cộng."],
  ["decline", "/dɪˈklaɪn/", "v/n", "giảm, sự suy giảm", "The birth rate declined steadily after 1990.", "Tỉ lệ sinh giảm đều đặn sau năm 1990."],
  ["fluctuate", "/ˈflʌktʃueɪt/", "v", "dao động, lên xuống thất thường", "Oil prices fluctuated throughout the year.", "Giá dầu dao động suốt cả năm."],
  ["proportion", "/prəˈpɔːʃn/", "n", "tỉ lệ, phần", "A large proportion of the budget was spent on education.", "Một phần lớn ngân sách được chi cho giáo dục."],
  ["trend", "/trend/", "n", "xu hướng", "There is a growing trend towards online shopping.", "Có xu hướng ngày càng tăng về mua sắm trực tuyến."],
  ["benefit", "/ˈbenɪfɪt/", "n/v", "lợi ích; có lợi", "Regular exercise benefits both body and mind.", "Tập thể dục thường xuyên có lợi cho cả cơ thể và tinh thần."],
  ["drawback", "/ˈdrɔːbæk/", "n", "nhược điểm, hạn chế", "The main drawback of living in a city is pollution.", "Nhược điểm chính của sống ở thành phố là ô nhiễm."],
  ["issue", "/ˈɪʃuː/", "n", "vấn đề", "Climate change is a serious global issue.", "Biến đổi khí hậu là một vấn đề toàn cầu nghiêm trọng."],
  ["essential", "/ɪˈsenʃl/", "adj", "thiết yếu, cần thiết", "Clean water is essential for good health.", "Nước sạch là thiết yếu cho sức khoẻ."],
  ["contribute", "/kənˈtrɪbjuːt/", "v", "đóng góp, góp phần", "Cars contribute to air pollution in big cities.", "Ô tô góp phần gây ô nhiễm không khí ở thành phố lớn."],
  ["consequence", "/ˈkɒnsɪkwəns/", "n", "hậu quả", "Poor diet can have serious consequences for health.", "Chế độ ăn kém có thể gây hậu quả nghiêm trọng cho sức khoẻ."],
  ["solution", "/səˈluːʃn/", "n", "giải pháp", "Governments should find a solution to traffic congestion.", "Chính phủ nên tìm giải pháp cho tắc nghẽn giao thông."],
  ["opportunity", "/ˌɒpəˈtjuːnəti/", "n", "cơ hội", "Studying abroad gives students the opportunity to grow.", "Du học cho sinh viên cơ hội trưởng thành."],
  ["environment", "/ɪnˈvaɪrənmənt/", "n", "môi trường", "We must protect the environment for future generations.", "Chúng ta phải bảo vệ môi trường cho thế hệ sau."],
  ["pollution", "/pəˈluːʃn/", "n", "sự ô nhiễm", "Air pollution is a major problem in Hanoi.", "Ô nhiễm không khí là vấn đề lớn ở Hà Nội."],
  ["sustainable", "/səˈsteɪnəbl/", "adj", "bền vững", "We need more sustainable sources of energy.", "Chúng ta cần thêm nguồn năng lượng bền vững."],
  ["urban", "/ˈɜːbən/", "adj", "thuộc đô thị", "Urban areas are becoming more crowded.", "Khu vực đô thị ngày càng đông đúc."],
  ["rural", "/ˈrʊərəl/", "adj", "thuộc nông thôn", "Many young people leave rural areas to find work.", "Nhiều người trẻ rời nông thôn để tìm việc."],
  ["employment", "/ɪmˈplɔɪmənt/", "n", "việc làm, sự tuyển dụng", "Tourism creates employment for local people.", "Du lịch tạo việc làm cho người dân địa phương."],
  ["income", "/ˈɪnkʌm/", "n", "thu nhập", "People with a higher income tend to travel more.", "Người có thu nhập cao hơn thường đi du lịch nhiều hơn."],
  ["affordable", "/əˈfɔːdəbl/", "adj", "giá phải chăng", "Housing should be affordable for young families.", "Nhà ở nên có giá phải chăng cho các gia đình trẻ."],
  ["access", "/ˈækses/", "n/v", "sự tiếp cận; truy cập", "Everyone should have access to education.", "Mọi người nên được tiếp cận giáo dục."],
  ["advantage", "/ədˈvɑːntɪdʒ/", "n", "lợi thế, ưu điểm", "One advantage of online learning is flexibility.", "Một ưu điểm của học trực tuyến là sự linh hoạt."],
  ["influence", "/ˈɪnfluəns/", "n/v", "ảnh hưởng", "Social media has a strong influence on teenagers.", "Mạng xã hội có ảnh hưởng mạnh tới thanh thiếu niên."],
  ["encourage", "/ɪnˈkʌrɪdʒ/", "v", "khuyến khích", "Parents should encourage children to read.", "Cha mẹ nên khuyến khích con đọc sách."],
  ["reduce", "/rɪˈdjuːs/", "v", "giảm bớt", "Recycling helps to reduce waste.", "Tái chế giúp giảm rác thải."],
  ["increase", "/ɪnˈkriːs/", "v", "tăng", "The number of tourists increased dramatically.", "Số lượng khách du lịch tăng mạnh."],
  ["dramatically", "/drəˈmætɪkli/", "adv", "một cách mạnh mẽ, đột ngột", "Sales rose dramatically in December.", "Doanh số tăng mạnh vào tháng Mười Hai."],
  ["gradually", "/ˈɡrædʒuəli/", "adv", "dần dần", "The temperature gradually decreased.", "Nhiệt độ giảm dần."],
  ["whereas", "/ˌweərˈæz/", "conj", "trong khi (đối lập)", "Men prefer football, whereas women prefer tennis.", "Nam thích bóng đá, trong khi nữ thích quần vợt."],
  ["furthermore", "/ˌfɜːðəˈmɔː(r)/", "adv", "hơn nữa", "Furthermore, public transport is cheaper.", "Hơn nữa, phương tiện công cộng rẻ hơn."],
  ["however", "/haʊˈevə(r)/", "adv", "tuy nhiên", "However, this view is not shared by everyone.", "Tuy nhiên, không phải ai cũng có quan điểm này."],
  ["therefore", "/ˈðeəfɔː(r)/", "adv", "vì vậy, do đó", "Therefore, the government should invest more in schools.", "Do đó, chính phủ nên đầu tư nhiều hơn vào trường học."],
  ["crucial", "/ˈkruːʃl/", "adj", "cực kỳ quan trọng", "Sleep is crucial for learning.", "Giấc ngủ cực kỳ quan trọng cho việc học."],
  ["obtain", "/əbˈteɪn/", "v", "đạt được, có được", "You need to obtain a visa before travelling.", "Bạn cần xin được thị thực trước khi đi."],
  ["individual", "/ˌɪndɪˈvɪdʒuəl/", "n/adj", "cá nhân; riêng lẻ", "Each individual has a responsibility to save energy.", "Mỗi cá nhân có trách nhiệm tiết kiệm năng lượng."],
  ["community", "/kəˈmjuːnəti/", "n", "cộng đồng", "Volunteering helps build a stronger community.", "Tình nguyện giúp xây dựng cộng đồng vững mạnh hơn."],
  ["tackle", "/ˈtækl/", "v", "giải quyết (vấn đề khó)", "The city must tackle the problem of traffic jams.", "Thành phố phải giải quyết vấn đề kẹt xe."],
  ["widespread", "/ˈwaɪdspred/", "adj", "phổ biến, lan rộng", "The use of smartphones is now widespread.", "Việc dùng điện thoại thông minh hiện rất phổ biến."]
];

window.SEED_NOTES = [
  {
    title: "Hiện tại hoàn thành vs Quá khứ đơn",
    tags: "tense, writing",
    content: `## Quá khứ đơn (Past simple)
Dùng khi có **thời điểm cụ thể** đã kết thúc.
- In 2010, the population **was** 5 million.
- I **visited** London last year.

## Hiện tại hoàn thành (Present perfect)
Dùng khi **không nói thời điểm**, hoặc kéo dài đến hiện tại.
- The population **has increased** since 2010.
- I **have visited** London twice.

> Mẹo IELTS Task 1: biểu đồ có năm trong quá khứ → dùng quá khứ đơn. Có "since / so far / up to now" → hiện tại hoàn thành.`
  },
  {
    title: "So sánh số liệu (Task 1)",
    tags: "writing task 1",
    content: `## Cấu trúc so sánh
- A is **higher than** B.
- A is **twice as high as** B.
- A is **slightly / significantly / much** higher than B.
- **The highest** figure was for A.

## Mô tả thay đổi
- **rose sharply / increased dramatically** (tăng mạnh)
- **rose gradually / steadily** (tăng dần / đều)
- **fell slightly** (giảm nhẹ)
- **remained stable / stayed the same** (giữ ổn định)
- **fluctuated** (dao động)

## Danh từ thay cho động từ
- There was a **sharp rise in** sales. = Sales rose sharply.`
  },
  {
    title: "Câu phức với mệnh đề quan hệ",
    tags: "grammar range",
    content: `Câu phức giúp tăng điểm **Grammatical Range**.

## who / which / that
- People **who** live in cities often feel stressed.
- Cars, **which** cause pollution, should be taxed.

## Rút gọn mệnh đề quan hệ
- Students **studying** abroad = Students **who study** abroad.
- The money **spent** on roads = The money **which is spent** on roads.

> Lưu ý: sau dấu phẩy không dùng **that**.`
  }
];
