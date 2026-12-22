-- =============================================================================
-- FOLIO MT — AUTHORED ORIGINAL LEARNING CONTENT SEED (0002_seed_authored_learning_content.sql)
-- 100% original authored study guides, aptitude items, 8+1 business cases & interview bank.
-- Zero proprietary exam items or personal CV data. Idempotent via ON CONFLICT.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- 1. APPROVED LIBRARY GUIDES (Authored Original, Multi-Page Structured Sections)
-- -----------------------------------------------------------------------------
INSERT INTO public.documents (
  id, slug, title, summary, category, round_number, company_tag, difficulty,
  tags, mime_type, page_count, rights_status, visibility, sections
) VALUES
(
  '10000000-0000-4000-8000-000000000001',
  'cam-nang-4-vong-management-trainee',
  'Cẩm nang Cấu trúc 4 Vòng Tuyển dụng Management Trainee (FMCG, Banking & Tech)',
  'Bản đồ tổng thể 4 giai đoạn sàng lọc MT và các biến thể thực tế giữa FMCG, Ngân hàng và Công nghệ.',
  'Lộ trình nền tảng',
  1,
  'Đa tập đoàn',
  'foundation',
  ARRAY['roadmap', 'mt-overview', '4-rounds'],
  'text/markdown',
  4,
  'authored_original',
  'approved_member_catalog',
  '[
    {
      "page": 1,
      "label": "Trang 1 — Bản chất chương trình MT",
      "heading": "1. Management Trainee tìm kiếm điều gì khác với Fresh Graduate thông thường?",
      "body": "Chương trình Management Trainee (MT) hoặc Graduate Development Program (GDP) được thiết kế để ươm mầm đội ngũ quản lý cấp trung trong 24–36 tháng thông qua luân chuyển phòng ban (job rotation).\n\nBa trụ cột năng lực thường xuyên được chấm xuyên suốt các vòng:\n- **Analytical & Structured Thinking:** Khả năng bóc tách vấn đề mơ hồ thành các nhánh độc lập, dựa trên dữ liệu.\n- **Learning Agility & Ownership:** Tốc độ thích nghi khi chuyển sang mảng chức năng mới và tinh thần chịu trách nhiệm đến kết quả cuối cùng.\n- **Collaborative Leadership:** Dẫn dắt đồng đội qua ảnh hưởng thực tế thay vì chức danh."
    },
    {
      "page": 2,
      "label": "Trang 2 — Vòng 1 & Vòng 2",
      "heading": "2. Vòng 1 (Application & CV) và Vòng 2 (Online Assessment)",
      "body": "**Vòng 1 — Application Form & Screening:**\nNgoài CV 1 trang chuẩn hóa theo cấu trúc *Hành động + Bối cảnh + Kết quả định lượng*, nhiều tập đoàn FMCG thay thế CV truyền thống bằng câu hỏi tự luận ngắn (Application Questions) nhằm kiểm tra động lực ngành (Commercial / Supply Chain / Finance / Marketing).\n\n**Vòng 2 — Online Assessment / Gamified & Cognitive Test:**\n- **Numerical Reasoning:** Đọc bảng số liệu tài chính, thị phần, tỷ giá, tốc độ tăng trưởng dưới áp lực 45–75 giây/câu.\n- **Verbal / Deductive Logic:** Đánh giá suy luận chặt chẽ (*True / False / Cannot Say*) và nhận diện quy luật.\n- **Situational Judgement Test (SJT):** Đặt ứng viên vào tình huống xung đột ưu tiên hoặc phối hợp liên phòng ban."
    },
    {
      "page": 3,
      "label": "Trang 3 — Vòng 3 & Vòng 4",
      "heading": "3. Vòng 3 (Initial / Digital Interview) và Vòng 4 (Assessment Centre)",
      "body": "**Vòng 3 — Digital HireVue & HR / Line Manager Interview:**\nThường khai thác sâu 4–6 câu chuyện thực tế theo mô hình **STAR** (*Situation – Task – Action – Result*). Người chấm chú ý đặc biệt tới phần **Action của cá nhân bạn** (chiếm 50–60% thời lượng trả lời), không phải thành tích chung của cả câu lạc bộ.\n\n**Vòng 4 — Assessment Centre (AC) & Panel Business Case:**\nỨng viên đọc bộ hồ sơ kinh doanh (case brief 8–20 trang kèm bảng biểu), thảo luận nhóm (Group Discussion) hoặc thuyết trình cá nhân trước hội đồng Giám đốc khối (Panel Pitch + Q&A)."
    },
    {
      "page": 4,
      "label": "Trang 4 — Lưu ý biến thể theo hãng",
      "heading": "4. Biến thể quy trình giữa các nhóm doanh nghiệp",
      "body": "Không phải mọi doanh nghiệp đều có đúng 4 vòng cố định:\n- **Nhóm FMCG đa quốc gia:** Thường có chuỗi *Application → Gamified/Cognitive Test → Digital Video + Mini Case → Assessment Centre cả ngày*.\n- **Nhóm Ngân hàng & Tài chính:** Có thể tách riêng vòng thi chuyên môn (Domain/Technical Test cho Data, Risk, Corporate Banking) trước vòng Panel.\n- **Nhóm Công nghệ & Thương mại điện tử:** Thường bổ sung bài *Take-home Product/SQL/ Excel Case* giữa vòng phỏng vấn HR và Hiring Manager.\n\nLuôn đối chiếu trang tuyển dụng chính thức của từng kỳ trước khi chốt lịch ôn."
    }
  ]'::jsonb
),
(
  '10000000-0000-4000-8000-000000000002',
  'so-tay-cv-va-application-essay-mt',
  'Sổ tay Chuẩn hóa CV 1 Trang & Câu trả lời Đơn ứng tuyển MT',
  'Nguyên tắc viết bullet định lượng tác động, tránh sáo ngữ và kiểm soát rủi ro trước khi nộp hồ sơ.',
  'Vòng 1 — Hồ sơ & CV',
  1,
  'Đa tập đoàn',
  'foundation',
  ARRAY['cv', 'application-form', 'round-1'],
  'text/markdown',
  3,
  'authored_original',
  'approved_member_catalog',
  '[
    {
      "page": 1,
      "label": "Trang 1 — Cấu trúc CV 1 trang",
      "heading": "1. Nguyên tắc 30 giây trên CV ứng tuyển Management Trainee",
      "body": "Một CV MT hiệu quả gói gọn trong **01 trang A4**, phân bổ tỷ trọng rõ ràng:\n1. **Header gọn:** Họ tên, điện thoại, email chuyên nghiệp, LinkedIn (không cần ảnh chân dung hay ngày sinh chi tiết nếu hãng không yêu cầu).\n2. **Work & Internship Experience / Leadership Projects:** Ưu tiên 3–4 trải nghiệm tạo ra thay đổi đo lường được.\n3. **Education & Honours:** GPA thực tế, học bổng hoặc giải thưởng Business Case có quy mô rõ ràng.\n4. **Skills & Tools:** Chỉ ghi công cụ bạn giải thích và thao tác được ngay khi bị hỏi sâu (Excel Pivot/PowerQuery, SQL, Python, Nielsen/Kantar concepts)."
    },
    {
      "page": 2,
      "label": "Trang 2 — Công thức viết Bullet",
      "heading": "2. Chuyển từ mô tả nhiệm vụ sang bằng chứng tác động",
      "body": "Tránh câu mô tả thụ động như *\"Phụ trách truyền thông fanpage dự án\"*. Hãy dùng cấu trúc:\n\n**Động từ hành động mạnh + Phạm vi/Phương pháp thực hiện + Kết quả định lượng (so với mốc nền)**\n\nVí dụ minh họa tự soạn:\n- *Trước:* Hỗ trợ nhóm bán hàng kiểm tra trưng bày tại cửa hàng tạp hóa.\n- *Sau:* Khảo sát trực tiếp 45 điểm bán kênh General Trade tại Quận Bình Thạnh, chuẩn hóa bảng theo dõi tồn kho SKU chủ lực giúp giảm tỷ lệ đứt hàng cuối tuần từ 18% xuống 7% sau 6 tuần."
    },
    {
      "page": 3,
      "label": "Trang 3 — Application Essays",
      "heading": "3. Trả lời câu hỏi tự luận trên cổng tuyển dụng",
      "body": "Với câu hỏi *\"Vì sao bạn chọn phòng ban X tại công ty Y?\"* (giới hạn 150–250 từ):\n- **70% bằng chứng thực chứng:** Kết nối một bài toán thật của ngành/phòng ban với trải nghiệm bạn từng trực tiếp thử sức.\n- **30% sự phù hợp lộ trình:** Giải thích vì sao môi trường luân chuyển MT là bước hợp lý tiếp theo.\n- Không sao chép khẩu hiệu quảng cáo của thương hiệu mà thiếu góc nhìn vận hành."
    }
  ]'::jsonb
),
(
  '10000000-0000-4000-8000-000000000003',
  'phuong-phap-numerical-data-interpretation',
  'Phương pháp Giải nhanh Numerical & Data Interpretation dưới áp lực thời gian',
  'Kỹ thuật đọc bảng chéo, phân biệt phần trăm vs điểm phần trăm (bps/pp) và kiểm soát tốc độ 60 giây/câu.',
  'Vòng 2 — Online Assessment',
  2,
  'SHL / Cognitive Prep',
  'core',
  ARRAY['numerical', 'aptitude', 'round-2'],
  'text/markdown',
  3,
  'authored_original',
  'approved_member_catalog',
  '[
    {
      "page": 1,
      "label": "Trang 1 — Bẫy đơn vị & tỷ lệ",
      "heading": "1. Ba nhầm lẫn phổ biến nhất trong bài thi Numerical",
      "body": "1. **Phần trăm thay đổi (%) vs Điểm phần trăm (percentage points / bps):** Biên lợi nhuận tăng từ 12,0% lên 15,0% là tăng **3,0 điểm phần trăm (300 bps)**, nhưng xét về tốc độ tăng tương đối là `(15 - 12) / 12 = +25%`.\n2. **Đơn vị hàng nghìn / triệu / tỷ và tỷ giá quy đổi:** Đọc dòng chú thích dưới tiêu đề bảng (*Unit: VND Billion* vs *USD Million*) trước khi bấm máy tính.\n3. **Cơ số gốc (Base year):** Khi đề hỏi *\"Năm 2025 giảm bao nhiêu % so với 2024\"*, mẫu số bắt buộc là giá trị năm 2024."
    },
    {
      "page": 2,
      "label": "Trang 2 — Công thức cốt lõi",
      "heading": "2. Nhóm công thức vận hành cần phản xạ tức thì",
      "body": "- **Doanh thu thuần (Net Revenue):** `Sản lượng × Giá bán bình quân × (1 - % Chiết khấu thương mại)`\n- **Thị phần (Market Share):** `Doanh thu thương hiệu / Tổng quy mô toàn ngành` → suy ra `Tổng quy mô ngành = Doanh thu thương hiệu / Thị phần`\n- **Biên lợi nhuận hoạt động (Operating Margin):** `EBIT / Net Revenue`\n- **Tốc độ tăng trưởng kép trung bình (CAGR xấp xỉ nhanh):** Dùng phép nhân lũy tiến để loại trừ nhanh các phương án lệch bậc."
    },
    {
      "page": 3,
      "label": "Trang 3 — Chiến thuật phân bổ giờ",
      "heading": "3. Quản trị đồng hồ trong bài Timed Mock",
      "body": "Một đề thi 18 phút / 15 câu cho phép trung bình **72 giây/câu**:\n- Câu đầu tiên của một bảng số liệu mới có thể tốn 85–95 giây để nắm cấu trúc cột.\n- Câu thứ hai và thứ ba dùng chung bảng đó chỉ nên tốn 40–50 giây.\n- Nếu sau 60 giây vẫn chưa xác định được phép tính, hãy đánh dấu **Xem lại (Flag)**, chọn phương án ước lượng hợp lý nhất và chuyển câu ngay để bảo toàn điểm các câu cuối."
    }
  ]'::jsonb
),
(
  '10000000-0000-4000-8000-000000000004',
  'khung-tu-duy-issue-tree-mece-6-frameworks',
  'Khung Tư duy Issue Tree, MECE & 6 Frameworks cốt lõi cho Business Case',
  'Diễn giải nguyên bản nguyên lý MECE, cây giả thuyết và cách tùy biến 6 khung phân tích không rập khuôn.',
  'Vòng 4 — Business Case',
  4,
  'Case Lab',
  'core',
  ARRAY['case-study', 'mece', 'frameworks', 'round-4'],
  'text/markdown',
  4,
  'authored_original',
  'approved_member_catalog',
  '[
    {
      "page": 1,
      "label": "Trang 1 — Nguyên lý MECE & Giả thuyết",
      "heading": "1. MECE không phải là học thuộc lòng mẫu cây có sẵn",
      "body": "**MECE** (*Mutually Exclusive, Collectively Exhaustive* — Không chồng chéo, Không bỏ sót) là kỷ luật chia nhỏ bài toán để khoanh vùng nguyên nhân gốc rễ nhanh nhất.\n\nHai cách tách nhánh luôn đảm bảo MECE:\n- **Tách theo phương trình đại số:** `Lợi nhuận = Doanh thu - Chi phí`; `Doanh thu = Số khách hàng × Tần suất mua × Giá trị giỏ hàng`.\n- **Tách theo chuỗi hành trình (Process Funnel):** `Nhận biết → Dùng thử → Mua lặp lại → Trung thành`."
    },
    {
      "page": 2,
      "label": "Trang 2 — Profitability & 3C",
      "heading": "2. Khung Profitability (Lợi nhuận) & 3C (Bối cảnh chiến lược)",
      "body": "**Khung Profitability:** Dùng khi đề bài nêu lợi nhuận sụt giảm. Luôn kiểm tra trước xem đây là vấn đề **toàn ngành** hay **riêng công ty**, sau đó tách nhánh Doanh thu (Giá, Sản lượng, Cơ cấu SKU/Kênh) và Chi phí (Định phí vs Biến phí đơn vị).\n\n**Khung 3C tùy biến cho MT:**\n- **Customer:** Phân khúc nào tăng trưởng? Nhu cầu chưa được đáp ứng (unmet need) và độ nhạy giá?\n- **Competition:** Thị phần tương đối, điểm khác biệt kênh phân phối và phản ứng dự kiến.\n- **Company:** Năng lực cốt lõi về chuỗi cung ứng, thương hiệu, biên gộp hiện có."
    },
    {
      "page": 3,
      "label": "Trang 3 — 4P/Channel & Market Entry",
      "heading": "3. Khung Thương mại (4P + Channel) & Thâm nhập thị trường (Market Entry)",
      "body": "Trong FMCG và Bán lẻ Việt Nam, **Channel / Route-to-Market** (General Trade tạp hóa truyền thống vs Modern Trade siêu thị/minimart vs E-commerce) quyết định sống còn:\n- Sản phẩm biên gộp thấp nhưng xoay vòng nhanh cần độ phủ GT sâu.\n- Sản phẩm cao cấp mới ra mắt thường dùng MT và E-commerce để giáo dục người dùng trước.\n\nKhi giải bài **Market Entry**, luôn kiểm tra 4 chốt: (1) Quy mô & tốc độ tăng trưởng hấp dẫn không? (2) Rào cản gia nhập & pháp lý? (3) Công ty có lợi thế thắng cuộc không? (4) Phương thức vào (tự xây, JV hay M&A) và điểm hòa vốn?"
    },
    {
      "page": 4,
      "label": "Trang 4 — Tổng hợp Pyramid Principle",
      "heading": "4. Khép lại bài Case bằng nguyên lý Kim tự tháp",
      "body": "Khi còn 90 giây cuối, hãy trình bày theo thứ tự từ trên xuống:\n1. **Khuyến nghị trực diện (Headline Recommendation):** Quyết định làm gì, ở phân khúc/kênh nào, mục tiêu định lượng bao nhiêu.\n2. **3 luận cứ bảo chứng có số liệu** rút ra từ quá trình phân tích bảng biểu.\n3. **Rủi ro trọng yếu nhất & Biện pháp giảm thiểu (Mitigation)** kèm bước hành động 30–90 ngày đầu tiên."
    }
  ]'::jsonb
),
(
  '10000000-0000-4000-8000-000000000005',
  'chien-thuat-assessment-centre-va-star',
  'Chiến thuật Assessment Centre: Group Discussion, Role-Play, In-Tray & STAR',
  'Hướng dẫn phối hợp thảo luận nhóm không lấn át, xử lý bài tập In-tray và cấu trúc câu chuyện STAR sắc gọn.',
  'Vòng 3 & 4 — Phỏng vấn & AC',
  3,
  'Assessment Centre',
  'advanced',
  ARRAY['interview', 'star', 'assessment-centre', 'round-3', 'round-4'],
  'text/markdown',
  3,
  'authored_original',
  'approved_member_catalog',
  '[
    {
      "page": 1,
      "label": "Trang 1 — Thảo luận nhóm (GD)",
      "heading": "1. Group Discussion: Tạo cấu trúc chung thay vì tranh giành thời lượng nói",
      "body": "Giám khảo Assessment Centre không chọn người nói to nhất mà quan sát ai giúp cả nhóm đi từ hỗn loạn sang quyết định có căn cứ:\n- **Phút 1–3:** Đề xuất khung chia giờ (ví dụ: 5 phút thống nhất tiêu chí quyết định, 12 phút phân tích dữ liệu, 5 phút chốt rủi ro & phân vai trình bày).\n- **Giữa phiên:** Kết nối ý kiến của thành viên ít nói (*\"Mình thấy số liệu chi phí logistics bạn Minh vừa nêu ảnh hưởng trực tiếp tới phương án B, nhóm mình kiểm tra nhanh biên gộp nhé\"*).\n- **Cuối phiên:** Giữ kỷ luật thời gian và tóm tắt rõ sự đánh đổi (trade-off)."
    },
    {
      "page": 2,
      "label": "Trang 2 — Role-Play & In-Tray",
      "heading": "2. Xử lý bài tập Role-Play và In-Tray (Hộp thư khẩn)",
      "body": "**In-Tray Exercise:** Bạn nhận 10–15 email/sự cố dồn dập trong 30 phút. Hãy phân loại theo ma trận **Mức độ khẩn cấp × Tác động kinh doanh/An toàn/Tuân thủ** (vấn đề an toàn sản phẩm, pháp lý và khách hàng trọng yếu luôn ưu tiên xử lý trước).\n\n**Role-Play:** Lắng nghe mục tiêu ngầm của đối tác/đồng nghiệp giả định trước khi đưa giải pháp win-win dựa trên dữ liệu."
    },
    {
      "page": 3,
      "label": "Trang 3 — Kiểm định câu chuyện STAR",
      "heading": "3. Checklist tự kiểm tra 6 câu chuyện STAR chủ lực",
      "body": "Mỗi ứng viên nên chuẩn bị sẵn 5–6 câu chuyện thật phủ đủ các nhóm năng lực: *Dẫn dắt thay đổi, Giải quyết bất đồng, Thất bại & Bài học, Ra quyết định khi thiếu dữ liệu, Tối ưu quy trình*.\n- **Situation + Task (20%):** Nêu ngắn gọn bối cảnh và thách thức định lượng.\n- **Action (55%):** Dùng ngôi thứ nhất (*\"Tôi đã đề xuất...\", \"Tôi trực tiếp thiết kế...\"*), nêu rõ lý do chọn cách làm đó.\n- **Result + Learning (25%):** Con số kết quả cụ thể và điều bạn sẽ làm tốt hơn nếu lặp lại."
    }
  ]'::jsonb
)
ON CONFLICT (id) DO NOTHING;

-- -----------------------------------------------------------------------------
-- 2. APTITUDE QUESTION SETS, QUESTIONS & HIDDEN ANSWER KEYS (Authored Original)
-- -----------------------------------------------------------------------------
INSERT INTO public.question_sets (
  id, slug, title, category, description, time_limit_seconds, question_count, difficulty, provenance_label
) VALUES
(
  '20000000-0000-4000-8000-000000000001',
  'numerical-fmcg-revenue-margin',
  'Numerical Reasoning — Doanh thu, Thị phần & Biên lợi nhuận FMCG',
  'numerical',
  'Bộ 5 câu hỏi đọc bảng số liệu kinh doanh đa kênh (GT, MT, E-commerce), tính tăng trưởng, cơ cấu chi phí và điểm phần trăm.',
  450,
  5,
  'core',
  'Câu hỏi luyện tập tự soạn (Authored Original)'
),
(
  '20000000-0000-4000-8000-000000000002',
  'verbal-corporate-strategy-tfcs',
  'Verbal Reasoning — Corporate Operations & Market Expansion (T/F/CS)',
  'verbal',
  'Bộ 4 câu hỏi suy luận ngôn ngữ tiếng Anh theo chuẩn True / False / Cannot Say dựa trên đoạn văn vận hành doanh nghiệp nguyên bản.',
  360,
  4,
  'core',
  'Câu hỏi luyện tập tự soạn (Authored Original)'
),
(
  '20000000-0000-4000-8000-000000000003',
  'logical-deductive-supply-allocation',
  'Logical & Deductive — Quy luật Chuỗi số & Ràng buộc Điều phối',
  'logical',
  'Bộ 4 câu hỏi tư duy quy luật dãy biến thiên và suy luận điều kiện phân bổ nguồn lực.',
  360,
  4,
  'core',
  'Câu hỏi luyện tập tự soạn (Authored Original)'
),
(
  '20000000-0000-4000-8000-000000000004',
  'sjt-mt-workplace-dilemmas',
  'Situational Judgement (SJT) — Tình huống Phối hợp Liên phòng ban',
  'sjt',
  'Bộ 4 tình huống công sở dành cho Management Trainee kèm rubric minh họa (lưu ý: SJT chỉ mang tính tham khảo tư duy, không đại diện đáp án tuyệt đối của nhà tuyển dụng).',
  420,
  4,
  'foundation',
  'Tình huống SJT tự soạn kèm Rubric minh họa'
)
ON CONFLICT (id) DO NOTHING;

INSERT INTO public.questions (
  id, question_set_id, ordinal, skill_tag, prompt_text, exhibit_table, options
) VALUES
-- Set 1: Numerical (5 questions)
(
  '21000000-0000-4000-8000-000000000001',
  '20000000-0000-4000-8000-000000000001',
  1,
  'Tăng trưởng & Tỷ trọng kênh',
  'Dựa vào bảng kết quả kinh doanh ngành hàng Đồ uống (đơn vị: tỷ đồng), tổng doanh thu thuần năm 2025 của cả 3 kênh tăng bao nhiêu phần trăm so với năm 2024 (làm tròn 1 chữ số thập phân)?',
  '{"caption":"Kết quả doanh thu thuần & biên gộp theo kênh phân phối (Tỷ VND)","headers":["Kênh phân phối","DT 2024","DT 2025","Biên gộp 2024","Biên gộp 2025"],"rows":[["General Trade (GT)","420","441","34,0%","33,5%"],["Modern Trade (MT)","260","312","38,0%","39,0%"],["E-commerce","120","167","41,0%","42,0%"]]}'::jsonb,
  '[{"id":"A","text":"12,5%"},{"id":"B","text":"15,0%"},{"id":"C","text":"16,2%"},{"id":"D","text":"18,4%"}]'::jsonb
),
(
  '21000000-0000-4000-8000-000000000002',
  '20000000-0000-4000-8000-000000000001',
  2,
  'Lợi nhuận gộp tuyệt đối',
  'Từ cùng bảng số liệu trên, lợi nhuận gộp tuyệt đối (tỷ đồng) của kênh Modern Trade (MT) năm 2025 tăng thêm bao nhiêu tỷ đồng so với năm 2024?',
  '{"caption":"Kết quả doanh thu thuần & biên gộp theo kênh phân phối (Tỷ VND)","headers":["Kênh phân phối","DT 2024","DT 2025","Biên gộp 2024","Biên gộp 2025"],"rows":[["General Trade (GT)","420","441","34,0%","33,5%"],["Modern Trade (MT)","260","312","38,0%","39,0%"],["E-commerce","120","167","41,0%","42,0%"]]}'::jsonb,
  '[{"id":"A","text":"19,76 tỷ đồng"},{"id":"B","text":"22,88 tỷ đồng"},{"id":"C","text":"25,40 tỷ đồng"},{"id":"D","text":"52,00 tỷ đồng"}]'::jsonb
),
(
  '21000000-0000-4000-8000-000000000003',
  '20000000-0000-4000-8000-000000000001',
  3,
  'Ước tính quy mô thị trường',
  'Nếu tổng doanh thu thuần năm 2025 của công ty ở cả 3 kênh tương ứng với 18,4% thị phần toàn ngành hàng, quy mô toàn ngành năm 2025 đạt bao nhiêu tỷ đồng?',
  '{"caption":"Kết quả doanh thu thuần & biên gộp theo kênh phân phối (Tỷ VND)","headers":["Kênh phân phối","DT 2024","DT 2025","Biên gộp 2024","Biên gộp 2025"],"rows":[["General Trade (GT)","420","441","34,0%","33,5%"],["Modern Trade (MT)","260","312","38,0%","39,0%"],["E-commerce","120","167","41,0%","42,0%"]]}'::jsonb,
  '[{"id":"A","text":"4.600 tỷ đồng"},{"id":"B","text":"4.850 tỷ đồng"},{"id":"C","text":"5.000 tỷ đồng"},{"id":"D","text":"5.250 tỷ đồng"}]'::jsonb
),
(
  '21000000-0000-4000-8000-000000000004',
  '20000000-0000-4000-8000-000000000001',
  4,
  'Điểm phần trăm & Cơ cấu kênh',
  'Tỷ trọng đóng góp doanh thu của kênh E-commerce trong tổng doanh thu công ty năm 2025 đã tăng thêm bao nhiêu điểm phần trăm (percentage points) so với năm 2024?',
  '{"caption":"Kết quả doanh thu thuần & biên gộp theo kênh phân phối (Tỷ VND)","headers":["Kênh phân phối","DT 2024","DT 2025","Biên gộp 2024","Biên gộp 2025"],"rows":[["General Trade (GT)","420","441","34,0%","33,5%"],["Modern Trade (MT)","260","312","38,0%","39,0%"],["E-commerce","120","167","41,0%","42,0%"]]}'::jsonb,
  '[{"id":"A","text":"2,85 điểm phần trăm"},{"id":"B","text":"3,15 điểm phần trăm"},{"id":"C","text":"4,20 điểm phần trăm"},{"id":"D","text":"21,00 điểm phần trăm"}]'::jsonb
),
(
  '21000000-0000-4000-8000-000000000005',
  '20000000-0000-4000-8000-000000000001',
  5,
  'Dự phóng mục tiêu năm tới',
  'Năm 2026, ban giám đốc đặt mục tiêu kênh E-commerce tiếp tục tăng trưởng doanh thu 25% so với năm 2025 và giữ biên gộp 42,0%. Lợi nhuận gộp dự kiến năm 2026 của kênh E-commerce gần nhất với giá trị nào?',
  '{"caption":"Kết quả doanh thu thuần & biên gộp theo kênh phân phối (Tỷ VND)","headers":["Kênh phân phối","DT 2024","DT 2025","Biên gộp 2024","Biên gộp 2025"],"rows":[["General Trade (GT)","420","441","34,0%","33,5%"],["Modern Trade (MT)","260","312","38,0%","39,0%"],["E-commerce","120","167","41,0%","42,0%"]]}'::jsonb,
  '[{"id":"A","text":"78,45 tỷ đồng"},{"id":"B","text":"84,12 tỷ đồng"},{"id":"C","text":"87,68 tỷ đồng"},{"id":"D","text":"91,85 tỷ đồng"}]'::jsonb
),
-- Set 2: Verbal (4 questions)
(
  '22000000-0000-4000-8000-000000000001',
  '20000000-0000-4000-8000-000000000002',
  1,
  'Verbal Inference — True/False/Cannot Say',
  'Passage: "Over the past eighteen months, Mekong Consumer Goods consolidated four regional warehouses into two automated fulfilment hubs. While upfront capital expenditure depressed quarterly free cash flow during the transition, average order lead time to secondary cities fell by 28%, and inventory write-offs declined noticeably." — Statement: Consolidating warehouses immediately increased Mekong Consumer Goods'' quarterly free cash flow during the transition period.',
  NULL,
  '[{"id":"T","text":"True"},{"id":"F","text":"False"},{"id":"CS","text":"Cannot Say"}]'::jsonb
),
(
  '22000000-0000-4000-8000-000000000002',
  '20000000-0000-4000-8000-000000000002',
  2,
  'Verbal Inference — True/False/Cannot Say',
  'Passage: "Over the past eighteen months, Mekong Consumer Goods consolidated four regional warehouses into two automated fulfilment hubs. While upfront capital expenditure depressed quarterly free cash flow during the transition, average order lead time to secondary cities fell by 28%, and inventory write-offs declined noticeably." — Statement: Delivery lead times to tier-one metropolitan cities fell by more than 28% after automation.',
  NULL,
  '[{"id":"T","text":"True"},{"id":"F","text":"False"},{"id":"CS","text":"Cannot Say"}]'::jsonb
),
(
  '22000000-0000-4000-8000-000000000003',
  '20000000-0000-4000-8000-000000000002',
  3,
  'Verbal Inference — True/False/Cannot Say',
  'Passage: "All Management Trainees joining the Commercial track complete at least six months of field sales supervision before managing national key accounts. Candidates with prior retail analytics internships may fast-track the induction workshop, yet none are exempt from the field sales rotation." — Statement: A trainee with two years of retail analytics internship experience must still complete at least six months of field sales supervision.',
  NULL,
  '[{"id":"T","text":"True"},{"id":"F","text":"False"},{"id":"CS","text":"Cannot Say"}]'::jsonb
),
(
  '22000000-0000-4000-8000-000000000004',
  '20000000-0000-4000-8000-000000000002',
  4,
  'Verbal Inference — True/False/Cannot Say',
  'Passage: "All Management Trainees joining the Commercial track complete at least six months of field sales supervision before managing national key accounts. Candidates with prior retail analytics internships may fast-track the induction workshop, yet none are exempt from the field sales rotation." — Statement: Trainees in the Supply Chain track are exempt from field visits during their first year.',
  NULL,
  '[{"id":"T","text":"True"},{"id":"F","text":"False"},{"id":"CS","text":"Cannot Say"}]'::jsonb
),
-- Set 3: Logical (4 questions)
(
  '23000000-0000-4000-8000-000000000001',
  '20000000-0000-4000-8000-000000000003',
  1,
  'Quy luật dãy số hai tầng',
  'Tìm số tiếp theo trong dãy chỉ số sản lượng điều phối: 6, 11, 21, 36, 56, ?',
  NULL,
  '[{"id":"A","text":"76"},{"id":"B","text":"81"},{"id":"C","text":"86"},{"id":"D","text":"91"}]'::jsonb
),
(
  '23000000-0000-4000-8000-000000000002',
  '20000000-0000-4000-8000-000000000003',
  2,
  'Suy luận ràng buộc thứ tự',
  'Bốn dự án luân chuyển (Alpha, Beta, Gamma, Delta) được trình bày trong 4 khung giờ liên tiếp từ Ca 1 đến Ca 4. Biết rằng: (1) Alpha trình bày ngay trước Gamma; (2) Delta không nằm ở Ca 1 cũng không ở Ca 4; (3) Beta trình bày sau Delta. Hỏi dự án nào được trình bày ở Ca 1?',
  NULL,
  '[{"id":"A","text":"Alpha"},{"id":"B","text":"Beta"},{"id":"C","text":"Gamma"},{"id":"D","text":"Delta"}]'::jsonb
),
(
  '23000000-0000-4000-8000-000000000003',
  '20000000-0000-4000-8000-000000000003',
  3,
  'Suy luận mệnh đề điều kiện',
  'Quy định kiểm soát chất lượng nêu: "Nếu lô hàng có độ ẩm vượt ngưỡng 14%, bộ phận QA bắt buộc tạm giữ lô hàng. Nếu bộ phận QA tạm giữ lô hàng, biên bản cảnh báo sẽ được gửi cho nhà máy trong vòng 2 giờ." Sáng nay không có biên bản cảnh báo nào được gửi cho nhà máy trong vòng 2 giờ. Kết luận nào chắc chắn đúng?',
  NULL,
  '[{"id":"A","text":"Lô hàng có độ ẩm đúng bằng 14,0%"},{"id":"B","text":"Lô hàng không có độ ẩm vượt ngưỡng 14%"},{"id":"C","text":"Nhà máy đã tạm dừng nhập nguyên liệu"},{"id":"D","text":"Bộ phận QA chưa kiểm tra lô hàng"}]'::jsonb
),
(
  '23000000-0000-4000-8000-000000000004',
  '20000000-0000-4000-8000-000000000003',
  4,
  'Biến thiên tỷ lệ luân phiên',
  'Tìm giá trị còn thiếu trong chuỗi biến đổi: 96 → 48 → 52 → 26 → 30 → 15 → ?',
  NULL,
  '[{"id":"A","text":"17"},{"id":"B","text":"19"},{"id":"C","text":"21"},{"id":"D","text":"30"}]'::jsonb
),
-- Set 4: SJT (4 questions)
(
  '24000000-0000-4000-8000-000000000001',
  '20000000-0000-4000-8000-000000000004',
  1,
  'Ownership & Data Integrity',
  'Còn 2 giờ nữa đến buổi họp duyệt ngân sách khuyến mãi quý cùng Giám đốc Thương mại, bạn phát hiện bảng dự phóng ROI mà bạn tổng hợp có một công thức tham chiếu nhầm cột chiết khấu, làm ROI dự kiến bị thổi phồng từ 14% lên 22%. Quản lý trực tiếp đang bận họp với khách hàng. Cách xử lý nào phù hợp nhất?',
  NULL,
  '[{"id":"A","text":"Giữ nguyên slide cho kịp buổi họp rồi âm thầm sửa lại trong bản gửi email sau cuộc họp để tránh gây hoang mang."},{"id":"B","text":"Sửa ngay công thức để tính lại phương án thực tế (14% và kịch bản tối ưu chi phí), nhắn tin ngắn gọn báo rõ số liệu cập nhật cho quản lý trực tiếp trước giờ họp để thống nhất hướng trình bày trung thực."},{"id":"C","text":"Hủy toàn bộ buổi họp với Giám đốc Thương mại ngay lập tức mà không hỏi ý kiến quản lý trực tiếp."},{"id":"D","text":"Chỉ xóa con số ROI khỏi slide để không ai phát hiện sai sót."}]'::jsonb
),
(
  '24000000-0000-4000-8000-000000000002',
  '20000000-0000-4000-8000-000000000004',
  2,
  'Cross-functional Alignment',
  'Bạn phụ trách ra mắt bao bì Tết của nhóm Trade Marketing. Phía Nhà máy báo rằng nếu giữ lịch giao hàng sớm như nhóm Sales yêu cầu thì tỷ lệ hao hụt vật tư sẽ tăng 8%, vượt trần chi phí của Supply Chain. Bước tiếp theo hiệu quả nhất là gì?',
  NULL,
  '[{"id":"A","text":"Yêu cầu Nhà máy bắt buộc phải chạy theo lịch của Sales vì doanh thu mùa Tết luôn quan trọng hơn chi phí."},{"id":"B","text":"Chấp nhận lùi lịch giao hàng toàn quốc 2 tuần mà không cần trao đổi lại với nhóm Sales."},{"id":"C","text":"Tổng hợp nhanh dữ liệu doanh số theo vùng để đề xuất phương án giao cuốn chiếu (ưu tiên nhóm siêu thị trọng điểm trước, các điểm bán thứ cấp sau 5 ngày), rồi họp nhanh 20 phút cùng Sales & Supply Chain để chốt phương án cân bằng chi phí và độ phủ."},{"id":"D","text":"Chuyển tiếp chuỗi email tranh luận lên Tổng giám đốc để lãnh đạo tự quyết định."}]'::jsonb
),
(
  '24000000-0000-4000-8000-000000000003',
  '20000000-0000-4000-8000-000000000004',
  3,
  'Stakeholder Communication',
  'Trong tháng đầu luân chuyển xuống kho vận, một giám sát kho lâu năm tỏ ý không muốn áp dụng biểu mẫu quét mã lô hàng mới do bạn thiết kế vì cho rằng tốn thêm thao tác lúc cao điểm chiều. Bạn nên làm gì trước tiên?',
  NULL,
  '[{"id":"A","text":"Báo cáo ngay với Giám đốc Kho vận rằng nhân sự tuyến đầu thiếu tinh thần hợp tác đổi mới."},{"id":"B","text":"Trực tiếp đứng quan sát ca xuất hàng cao điểm cùng giám sát kho để đo thời gian thao tác thực tế, lắng nghe điểm nghẽn cụ thể và tinh chỉnh biểu mẫu giảm bước nhập tay thừa trước khi mở rộng."},{"id":"C","text":"Bỏ hẳn dự án chuẩn hóa mã lô hàng để giữ hòa khí với đội ngũ tại kho."},{"id":"D","text":"Gửi email nhắc nhở toàn bộ nhân viên kho rằng biểu mẫu mới là quy định bắt buộc từ trụ sở chính."}]'::jsonb
),
(
  '24000000-0000-4000-8000-000000000004',
  '20000000-0000-4000-8000-000000000004',
  4,
  'Prioritization under Ambiguity',
  'Thứ Sáu lúc 15:30, bạn cùng lúc nhận 3 việc: (1) Báo cáo phân tích đối thủ cho cuộc họp chiến lược sáng thứ Tư tuần sau; (2) Khiếu nại từ đại lý phân phối lớn về lô hàng giao thiếu chứng từ xuất kho khiến xe tải đang kẹt tại cổng cảng; (3) Sửa màu sắc biểu đồ nội bộ không gấp của nhóm dự án phụ. Thứ tự ưu tiên xử lý hợp lý là gì?',
  NULL,
  '[{"id":"A","text":"(1) → (2) → (3) vì báo cáo chiến lược giúp bạn ghi điểm trực tiếp với lãnh đạo cấp cao."},{"id":"B","text":"(3) → (1) → (2) để dọn việc nhỏ nhanh trước."},{"id":"C","text":"(2) xử lý ngay cùng bộ phận chứng từ/kho vận để giải phóng xe hàng cho đại lý → xác nhận khung dữ liệu cần chuẩn bị cho (1) → sắp xếp (3) sau cùng."},{"id":"D","text":"Từ chối việc (2) vì bạn là Management Trainee chứ không phải nhân viên chứng từ."}]'::jsonb
)
ON CONFLICT (id) DO NOTHING;

INSERT INTO private_grading.question_answer_keys (
  question_id, correct_option_id, explanation_text, is_illustrative_sjt
) VALUES
(
  '21000000-0000-4000-8000-000000000001',
  'B',
  'Tổng doanh thu 2024 = 420 + 260 + 120 = 800 tỷ đồng. Tổng doanh thu 2025 = 441 + 312 + 167 = 920 tỷ đồng. Tốc độ tăng trưởng = (920 - 800) / 800 = 120 / 800 = 15,0%.',
  FALSE
),
(
  '21000000-0000-4000-8000-000000000002',
  'B',
  'Lợi nhuận gộp MT 2024 = 260 × 38,0% = 98,80 tỷ đồng. Lợi nhuận gộp MT 2025 = 312 × 39,0% = 121,68 tỷ đồng. Mức tăng tuyệt đối = 121,68 - 98,80 = 22,88 tỷ đồng.',
  FALSE
),
(
  '21000000-0000-4000-8000-000000000003',
  'C',
  'Tổng doanh thu công ty năm 2025 là 920 tỷ đồng, chiếm 18,4% thị phần → Quy mô toàn ngành = 920 / 0,184 = 5.000 tỷ đồng.',
  FALSE
),
(
  '21000000-0000-4000-8000-000000000004',
  'B',
  'Tỷ trọng E-commerce 2024 = 120 / 800 = 15,00%. Tỷ trọng E-commerce 2025 = 167 / 920 ≈ 18,152%. Chênh lệch = 18,15% - 15,00% = +3,15 điểm phần trăm.',
  FALSE
),
(
  '21000000-0000-4000-8000-000000000005',
  'C',
  'Doanh thu dự kiến E-commerce 2026 = 167 × 1,25 = 208,75 tỷ đồng. Lợi nhuận gộp dự kiến = 208,75 × 42,0% = 87,675 ≈ 87,68 tỷ đồng.',
  FALSE
),
(
  '22000000-0000-4000-8000-000000000001',
  'F',
  'Đoạn văn nêu rõ "upfront capital expenditure depressed quarterly free cash flow during the transition" (chi phí đầu tư ban đầu làm giảm dòng tiền tự do hàng quý trong giai đoạn chuyển đổi), trái ngược hoàn toàn với nhận định.',
  FALSE
),
(
  '22000000-0000-4000-8000-000000000002',
  'CS',
  'Đoạn văn chỉ cung cấp số liệu giảm 28% thời gian giao hàng tới "secondary cities" (đô thị loại hai), hoàn toàn không đề cập số liệu của "tier-one metropolitan cities".',
  FALSE
),
(
  '22000000-0000-4000-8000-000000000003',
  'T',
  'Đoạn văn khẳng định ứng viên có kinh nghiệm thực tập phân tích bán lẻ có thể rút ngắn buổi định hướng nhưng "none are exempt from the field sales rotation" (không ai được miễn kỳ luân chuyển giám sát bán hàng thực địa tối thiểu 6 tháng).',
  FALSE
),
(
  '22000000-0000-4000-8000-000000000004',
  'CS',
  'Đoạn văn chỉ quy định lộ trình của nhóm "Commercial track", không có thông tin về quy định đi thực địa của nhóm "Supply Chain track".',
  FALSE
),
(
  '23000000-0000-4000-8000-000000000001',
  'B',
  'Hiệu số giữa các số hạng liên tiếp tăng đều thêm 5: +5, +10, +15, +20 → bước tiếp theo cộng +25: 56 + 25 = 81.',
  FALSE
),
(
  '23000000-0000-4000-8000-000000000002',
  'A',
  'Delta chỉ có thể ở Ca 2 hoặc Ca 3. Vì Beta sau Delta và Alpha đi liền trước Gamma (cặp 2 ca liên tiếp), nếu Delta ở Ca 2 thì cặp (Alpha, Gamma) không còn chỗ liền nhau khi Beta ở Ca 3/4. Do đó cặp (Alpha, Gamma) ở Ca 1–Ca 2, Delta ở Ca 3 và Beta ở Ca 4 → Ca 1 là Alpha.',
  FALSE
),
(
  '23000000-0000-4000-8000-000000000003',
  'B',
  'Theo quy tắc phản đảo (Modus Tollens): Độ ẩm > 14% ⇒ QA tạm giữ ⇒ Gửi cảnh báo trong 2 giờ. Không có cảnh báo trong 2 giờ ⇒ QA không tạm giữ ⇒ Độ ẩm không vượt ngưỡng 14%.',
  FALSE
),
(
  '23000000-0000-4000-8000-000000000004',
  'B',
  'Quy luật luân phiên hai phép toán: chia 2 rồi cộng 4 (96 ÷ 2 = 48; 48 + 4 = 52; 52 ÷ 2 = 26; 26 + 4 = 30; 30 ÷ 2 = 15; tiếp theo 15 + 4 = 19).',
  FALSE
),
(
  '24000000-0000-4000-8000-000000000001',
  'B',
  'Rubric minh họa SJT: Thể hiện tính chính trực dữ liệu (Data Integrity), chủ động khắc phục kèm giải pháp thay thế và báo tin sớm cho quản lý trực tiếp để không làm lãnh đạo bị động.',
  TRUE
),
(
  '24000000-0000-4000-8000-000000000002',
  'C',
  'Rubric minh họa SJT: Không đẩy xung đột lên cấp trên hoặc áp đặt một chiều; dùng dữ liệu phân tầng điểm bán để thiết kế phương án giao cuốn chiếu cân bằng mục tiêu thương mại và chi phí vận hành.',
  TRUE
),
(
  '24000000-0000-4000-8000-000000000003',
  'B',
  'Rubric minh họa SJT: Tôn trọng kinh nghiệm vận hành thực địa (Gemba), đo lường nguyên nhân gây nghẽn thao tác thực tế rồi cùng cải tiến quy trình để tạo sự đồng thuận bền vững.',
  TRUE
),
(
  '24000000-0000-4000-8000-000000000004',
  'C',
  'Rubric minh họa SJT: Phân loại đúng ma trận Khẩn cấp × Tác động vận hành khách hàng (xe kẹt tại cảng gây thiệt hại tức thời), đồng thời vẫn chủ động chốt khung dữ liệu cho báo cáo chiến lược tuần sau.',
  TRUE
)
ON CONFLICT (question_id) DO NOTHING;

-- -----------------------------------------------------------------------------
-- 3. CASE LAB — ALL 8 CASE MASTERY CATEGORIES + SUPPLY CHAIN (Authored Original)
-- -----------------------------------------------------------------------------
INSERT INTO public.cases (
  id, slug, title, category, industry, format, difficulty, estimated_minutes,
  provenance_label, brief_md, exhibits, rubric_criteria
) VALUES
(
  '30000000-0000-4000-8000-000000000001',
  'marketing-tra-thao-moc-it-duong-genz',
  'Tái định vị dòng Trà thảo mộc ít đường cho phân khúc Gen Z đô thị',
  'marketing',
  'FMCG — Beverage',
  'candidate_led',
  'core',
  35,
  'Tình huống giả định tự soạn (Original Practice Case)',
  'Thương hiệu **An Trà** hiện đứng thứ 2 thị trường trà đóng chai truyền thống tại Việt Nam (doanh thu 1.450 tỷ VND/năm), nhưng tốc độ tăng trưởng 2 năm gần đây chững lại ở mức +2%/năm trong khi phân khúc **trà ít đường / không đường tốt cho sức khỏe** tăng trưởng +22%/năm.\n\nBan Giám đốc dự kiến tung dòng **An Trà Botanics (ít đường, 350ml)** hướng tới người tiêu dùng trẻ 18–27 tuổi tại TP.HCM và Hà Nội, mục tiêu đạt 180 tỷ VND doanh thu năm đầu và biên lợi nhuận gộp tối thiểu 38%. Hãy xây dựng cấu trúc phân tích, ước lượng tính khả thi quy mô và đề xuất chiến lược 4P / kênh phân phối mở màn.',
  '[
    {
      "title": "Exhibit 1 — Cơ cấu kênh bán & Biên gộp ngành trà đóng chai",
      "headers": ["Kênh phân phối", "Tỷ trọng ngành", "Biên gộp nhà sản xuất", "Tỷ lệ khách 18–27 tuổi mua thử"],
      "rows": [
        ["Cửa hàng tiện lợi (CVS - Circle K, GS25...)", "22%", "41%", "46%"],
        ["Siêu thị & Minimart", "28%", "39%", "24%"],
        ["Tạp hóa truyền thống (GT)", "42%", "34%", "19%"],
        ["Food Delivery & E-commerce", "8%", "37%", "11%"]
      ]
    },
    {
      "title": "Exhibit 2 — Chi phí đơn vị dự kiến (chai PET 350ml)",
      "headers": ["Khoản mục", "Giá trị (VND / chai)"],
      "rows": [
        ["Giá bán lẻ khuyến nghị (gồm VAT 8%)", "12.000"],
        ["Giá bán xuất xưởng thuần (Net Factory Price)", "7.800"],
        ["Giá vốn nguyên liệu, bao bì & gia công (COGS)", "4.680"]
      ]
    }
  ]'::jsonb,
  '[
    {"key":"structure","label":"Cấu trúc Issue Tree & MECE","max":5,"guide":"Tách rõ 4 nhánh: Hấp dẫn phân khúc khách hàng, Định vị sản phẩm & Kinh tế đơn vị, Lựa chọn kênh Route-to-Market, Kế hoạch kích hoạt dùng thử."},
    {"key":"numerical","label":"Tính toán Kinh tế đơn vị & Sản lượng hòa vốn","max":5,"guide":"Tính đúng biên gộp (7.800 - 4.680)/7.800 = 40% (>38% đạt chuẩn) và sản lượng mục tiêu 180 tỷ / 7.800 ≈ 23,08 triệu chai."},
    {"key":"insight","label":"Commercial Insight từ Exhibit","max":5,"guide":"Nhận ra CVS có tỷ lệ mua thử của Gen Z cao nhất (46%) và biên gộp 41% phù hợp làm kênh launch trước khi phủ rộng GT."},
    {"key":"feasibility","label":"Tính khả thi & Rủi ro ăn mòn (Cannibalization)","max":5,"guide":"Đánh giá rủi ro ăn mòn dòng trà truyền thống và chi phí listing fee tại chuỗi CVS."},
    {"key":"communication","label":"Tổng hợp điều hành (Pyramid Synthesis)","max":5,"guide":"Đưa khuyến nghị rõ theo giai đoạn 90 ngày đầu và KPI theo dõi tỷ lệ mua lặp lại (repeat rate)."}
  ]'::jsonb
),
(
  '30000000-0000-4000-8000-000000000002',
  'business-khoi-phuc-bien-loi-nhuan-modern-trade',
  'Khôi phục biên lợi nhuận hoạt động chuỗi cửa hàng bách hóa miền Nam',
  'business',
  'Retail & Modern Trade',
  'interviewer_led',
  'core',
  40,
  'Tình huống giả định tự soạn (Original Practice Case)',
  'Chuỗi minimart **VinaFresh** (320 cửa hàng tại miền Nam) ghi nhận doanh thu trên mỗi cửa hàng (Same-Store Sales) tăng +6% trong năm qua, nhưng **biên lợi nhuận hoạt động (EBIT margin) lại giảm từ 5,4% xuống 2,1%**. Tổng giám đốc cần bạn xác định nguyên nhân gốc rễ và đề xuất kế hoạch khôi phục biên lợi nhuận về trên 4,8% trong 12 tháng tới mà không làm mất tệp khách hàng mua thực phẩm tươi sống hàng ngày.',
  '[
    {
      "title": "Exhibit 1 — Cơ cấu P&L bình quân mỗi cửa hàng (Triệu VND / tháng)",
      "headers": ["Khoản mục", "Năm trước", "Năm nay"],
      "rows": [
        ["Doanh thu thuần", "850", "901"],
        ["Giá vốn hàng bán (COGS)", "637,5", "684,8"],
        ["Hao hụt & Hủy hàng tươi sống (Shrinkage)", "25,5", "49,6"],
        ["Chi phí nhân sự, thuê mặt bằng & điện lạnh", "141,1", "147,7"],
        ["Lợi nhuận hoạt động (EBIT)", "45,9", "18,9"]
      ]
    }
  ]'::jsonb,
  '[
    {"key":"structure","label":"Cây Lợi nhuận (Profitability Tree)","max":5,"guide":"Tách bạch Doanh thu (giá, cơ cấu ngành hàng) và Chi phí (COGS thương mại, hao hụt tươi sống, OPEX vận hành cửa hàng)."},
    {"key":"numerical","label":"Định lượng tác động dòng chảy lợi nhuận","max":5,"guide":"Chỉ ra tỷ lệ hao hụt tăng từ 3,0% lên 5,5% doanh thu (mất 2,5 điểm % EBIT) cộng thêm biên gộp trước hao hụt giảm từ 25% xuống 24%."},
    {"key":"insight","label":"Chẩn đoán nguyên nhân vận hành","max":5,"guide":"Liên kết hao hụt tươi sống với dự báo đặt hàng ca sáng, quy trình giảm giá cuối ngày (markdown) và kỷ luật chuỗi lạnh."},
    {"key":"feasibility","label":"Giải pháp thực thi không làm rớt traffic","max":5,"guide":"Tự động hóa ngưỡng đặt hàng theo giờ bán và khung giảm giá động sau 19h thay vì cắt giảm danh mục tươi sống kéo khách."},
    {"key":"communication","label":"Khuyến nghị định lượng rõ mục tiêu","max":5,"guide":"Chốt lộ trình kéo hao hụt từ 5,5% về 3,0% giúp thu hồi ~22,5 triệu EBIT/cửa hàng/tháng."}
  ]'::jsonb
),
(
  '30000000-0000-4000-8000-000000000003',
  'hr-ceo-giu-chan-management-trainee-sau-18-thang',
  'Thiết kế cơ chế giữ chân & phát triển Management Trainee sau 18 tháng luân chuyển',
  'hr_ceo',
  'Conglomerate / People Strategy',
  'written_case',
  'core',
  35,
  'Tình huống giả định tự soạn (Original Practice Case)',
  'Tập đoàn sản xuất – phân phối **Đông Á Corp** tuyển 20 Management Trainee mỗi năm với chi phí tuyển dụng và đào tạo bình quân 420 triệu VND/người. Tuy nhiên, thống kê 3 khóa gần nhất cho thấy **45% MT rời công ty ngay giữa tháng thứ 15 và tháng thứ 22** (trước khi tốt nghiệp lên vị trí Assistant Manager ở tháng 24). Hội đồng Nhân sự & CEO yêu cầu bạn chẩn đoán điểm gãy trong hành trình luân chuyển và thiết kế gói can thiệp có hiệu quả chi phí rõ ràng.',
  '[
    {
      "title": "Exhibit 1 — Khảo sát Exit Interview & Dữ liệu luân chuyển (n = 27 MT nghỉ việc)",
      "headers": ["Lý do chính ghi nhận", "Tỷ lệ nêu", "Ghi chú thực tế"],
      "rows": [
        ["Thiếu rõ ràng về vị trí đích (Landing Role) sau tốt nghiệp", "63%", "Chỉ biết vị trí chính thức trước 3 tuần cuối"],
        ["Quản lý phòng ban tiếp nhận giao việc hành chính rời rạc", "52%", "KPI phòng ban không gắn với chất lượng huấn luyện MT"],
        ["Chênh lệch đãi ngộ ở mốc năm thứ 2 so với thị trường", "33%", "Mức lương giữ cố định suốt 24 tháng không có mốc review giữa kỳ"]
      ]
    }
  ]'::jsonb,
  '[
    {"key":"structure","label":"Cấu trúc Hành trình Nhân tài (Employee Lifecycle)","max":5,"guide":"Phân tích theo 3 trục: Thiết kế công việc & Huấn luyện tại kỳ luân chuyển, Minh bạch lộ trình Landing Role, Cơ chế đánh giá & đãi ngộ mốc 12 tháng."},
    {"key":"numerical","label":"Phân tích ROI giữ chân nhân sự","max":5,"guide":"Tính chi phí tổn thất hiện tại (9 MT nghỉ/khóa × 420 triệu ≈ 3,78 tỷ VND/năm) để chứng minh ngân sách cải tiến hoàn toàn khả thi."},
    {"key":"insight","label":"Gốc rễ quản trị thay vì chỉ tăng lương","max":5,"guide":"Nhận diện nguyên nhân lớn nhất nằm ở sự bất định vị trí đích (63%) và thiếu cam kết từ Line Manager tiếp nhận (52%)."},
    {"key":"feasibility","label":"Cơ chế quản trị thực tế","max":5,"guide":"Đề xuất Project Charter bắt buộc trước mỗi kỳ rotation, chốt danh sách Landing Role ở tháng 14 và mốc Mid-program Milestone Review tháng 12."},
    {"key":"communication","label":"Trình bày cấp CEO/CHRO","max":5,"guide":"Ngắn gọn, gắn chỉ số Retention mục tiêu >= 75% và lịch triển khai ngay cho cohort đang ở tháng thứ 10."}
  ]'::jsonb
),
(
  '30000000-0000-4000-8000-000000000004',
  'product-tinh-nang-tra-sau-vi-mo-ecommerce',
  'Chiến lược ra mắt tính năng Mua trước Trả sau (BNPL) an toàn trên sàn TMĐT',
  'product',
  'Tech & FinTech',
  'candidate_led',
  'advanced',
  40,
  'Tình huống giả định tự soạn (Original Practice Case)',
  'Nền tảng thương mại điện tử **ShopViet** (12 triệu người mua hoạt động hàng tháng — MAU) muốn thí điểm sản phẩm **Trả sau 30 ngày miễn lãi** cho các đơn hàng gia dụng & điện tử từ 500.000 đến 4.000.000 VND nhằm tăng giá trị giỏ hàng trung bình (AOV), nhưng Hội đồng Rủi ro yêu cầu **tỷ lệ nợ quá hạn trên 30 ngày (NPL30+) không vượt quá 2,5%**. Bạn là Product MT phụ trách thiết kế phễu sản phẩm, phân khúc mở quyền (whitelist) và chỉ số North Star cho đợt pilot 90 ngày.',
  '[
    {
      "title": "Exhibit 1 — Dữ liệu hành vi 3 nhóm người dùng trên ShopViet",
      "headers": ["Nhóm người dùng", "Quy mô MAU", "AOV hiện tại (VND)", "Tần suất mua/tháng", "Tỷ lệ hoàn hủy COD lịch sử"],
      "rows": [
        ["Tier A — Khách trung thành (>18 tháng, liên kết ví)", "2,4 triệu", "620.000", "4,5", "1,8%"],
        ["Tier B — Khách thường xuyên (6–18 tháng, chủ yếu COD)", "5,1 triệu", "380.000", "2,2", "6,5%"],
        ["Tier C — Khách mới (<6 tháng)", "4,5 triệu", "240.000", "1,1", "14,2%"]
      ]
    }
  ]'::jsonb,
  '[
    {"key":"structure","label":"Khung Product Strategy & Risk Guardrails","max":5,"guide":"Kết hợp mục tiêu tăng trưởng GMV/AOV với mô hình kiểm soát hạn mức tín dụng động và UX thanh toán không gây ma sát."},
    {"key":"numerical","label":"Ước lượng GMV tăng thêm & Ngưỡng rủi ro","max":5,"guide":"Tính toán kịch bản pilot trên tập con Tier A giúp kiểm soát rủi ro dưới trần 2,5% trước khi mở hạn mức nhỏ cho nhóm đầu Tier B."},
    {"key":"insight","label":"Tín hiệu dữ liệu thay thế (Alternative Scoring)","max":5,"guide":"Sử dụng tỷ lệ hoàn hủy COD lịch sử và thâm niên ví làm biến sàng lọc rủi ro hành vi cực kỳ hiệu quả."},
    {"key":"feasibility","label":"Thiết kế thí điểm A/B & Cơ chế hạn mức bậc thang","max":5,"guide":"Khởi tạo hạn mức nhỏ 1,0–1,5 triệu VND, tự động khóa khi trễ hạn và nhắc lịch minh bạch không phí ẩn."},
    {"key":"communication","label":"Hệ thống Metrics rõ ràng","max":5,"guide":"Xác định rõ North Star (Incremental Net GMV sau chi phí vốn & dự phòng rủi ro) cùng Guardrail metric (NPL30+)."}
  ]'::jsonb
),
(
  '30000000-0000-4000-8000-000000000005',
  'ba-chan-doan-roi-bo-gio-hang-thanh-toan',
  'Chẩn đoán sự cố tụt tỷ lệ chuyển đổi bước Thanh toán trên ứng dụng di động',
  'business_analyst',
  'E-commerce & Analytics',
  'interviewer_led',
  'core',
  30,
  'Tình huống giả định tự soạn (Original Practice Case)',
  'Trong 3 tuần kể từ bản cập nhật ứng dụng v4.8, tỷ lệ chuyển đổi tổng thể từ **Xem giỏ hàng → Đặt hàng thành công** của nền tảng bán lẻ đa kênh **OmniMart** giảm từ **34,0% xuống 26,8%**, mặc dù lưu lượng truy cập và số lượng thêm vào giỏ vẫn ổn định. Với vai trò Business Analyst MT, hãy khoanh vùng chính xác điểm nghẽn theo dữ liệu phễu và đề xuất phương án xác minh + khắc phục.',
  '[
    {
      "title": "Exhibit 1 — Tỷ lệ đi tiếp qua từng bước phễu theo nền tảng (Tuần trước v4.8 vs Tuần này)",
      "headers": ["Bước chuyển tiếp", "iOS (Trước → Nay)", "Android (Trước → Nay)", "Mobile Web (Trước → Nay)"],
      "rows": [
        ["1. Giỏ hàng → Chọn địa chỉ giao", "78% → 78%", "76% → 76%", "70% → 70%"],
        ["2. Địa chỉ giao → Chọn phương thức thanh toán", "82% → 81%", "80% → 80%", "75% → 75%"],
        ["3. Chọn thanh toán → Xác nhận OTP / Hoàn tất đơn", "56% → 56%", "55% → 33%", "50% → 50%"]
      ]
    }
  ]'::jsonb,
  '[
    {"key":"structure","label":"Phân rã phễu đa chiều (Funnel × Segment)","max":5,"guide":"Chia cắt có hệ thống theo Bước phễu × Hệ điều hành × Phương thức thanh toán (Thẻ/Ví/COD) × Phiên bản App."},
    {"key":"numerical","label":"Đọc chuẩn điểm gãy số liệu","max":5,"guide":"Xác định 100% độ sụt tập trung tại Bước 3 trên riêng nền tảng Android (giảm từ 55% xuống 33%, tức mất 40% lượng hoàn tất ở bước cuối trên Android)."},
    {"key":"insight","label":"Giả thuyết kỹ thuật – nghiệp vụ sát thực tế","max":5,"guide":"Liên hệ tới luồng redirect WebView cổng thanh toán/ví điện tử hoặc quyền đọc OTP tự động bị lỗi trên bản build Android v4.8."},
    {"key":"feasibility","label":"Kế hoạch kiểm chứng log & Rollback/Hotfix","max":5,"guide":"Truy vấn bảng payment_events theo payment_method + app_version trên Android, bật fallback COD/deep-link hoặc hotfix ngay."},
    {"key":"communication","label":"Báo cáo súc tích cho Product & Engineering","max":5,"guide":"Nêu rõ quy mô đơn hàng thất thoát mỗi ngày và cơ chế cảnh báo sớm (alerting) theo platform sau khi vá lỗi."}
  ]'::jsonb
),
(
  '30000000-0000-4000-8000-000000000006',
  'mt-mock-mo-rong-kenh-horeca-do-uong',
  'Đề thi thử Panel AC: Mở rộng kênh Horeca cho danh mục Nước khoáng có ga',
  'mt_mock',
  'FMCG — Commercial & Finance',
  'group_ac',
  'advanced',
  45,
  'Tình huống giả định tự soạn (Original Practice Case)',
  'Công ty đồ uống **LaVieon** sở hữu dòng nước khoáng có ga đóng chai thủy tinh 330ml đang bán tốt ở kênh siêu thị cao cấp, nay cân nhắc đầu tư đội ngũ bán hàng chuyên trách để thâm nhập **2.500 nhà hàng – quán cà phê – khách sạn 4 sao (kênh Horeca)** tại TP.HCM, Đà Nẵng và Hà Nội. Hội đồng Giám đốc yêu cầu bạn tính toán điểm hòa vốn đội ngũ Sales Horeca và lựa chọn mô hình phân phối (trực tiếp vs qua nhà phân phối chuyên biệt).',
  '[
    {
      "title": "Exhibit 1 — So sánh 2 mô hình triển khai kênh Horeca",
      "headers": ["Chỉ tiêu", "Mô hình A: Đội Sales & Giao nhận trực tiếp", "Mô hình B: Qua Nhà phân phối Horeca sẵn có"],
      "rows": [
        ["Định phí đội ngũ & hậu cần / năm", "14,4 tỷ VND", "3,6 tỷ VND"],
        ["Doanh thu thuần nhà sản xuất thu về / thùng 24 chai", "192.000 VND", "162.000 VND"],
        ["Giá vốn sản xuất & vỏ chai thu hồi / thùng", "108.000 VND", "108.000 VND"],
        ["Số điểm bán Horeca có thể phủ thực tế trong Năm 1", "900 điểm", "1.800 điểm"]
      ]
    }
  ]'::jsonb,
  '[
    {"key":"structure","label":"So sánh Kinh tế Mô hình Phân phối (RTM Economics)","max":5,"guide":"Đặt khung đánh giá dựa trên: Lợi nhuận đóng góp/thùng, Sản lượng hòa vốn, Tốc độ độ phủ năm đầu và Quyền kiểm soát hình ảnh thương hiệu tại bàn ăn."},
    {"key":"numerical","label":"Tính Contribution Margin & Điểm hòa vốn","max":5,"guide":"Mô hình A lãi gộp 84.000đ/thùng (hòa vốn ~171.429 thùng ≈ 190 thùng/điểm/năm); Mô hình B lãi gộp 54.000đ/thùng (hòa vốn 66.667 thùng ≈ 37 thùng/điểm/năm)."},
    {"key":"insight","label":"Nhận diện mô hình lai (Hybrid Route-to-Market)","max":5,"guide":"Thấy rằng 190 thùng/điểm/năm chỉ khả thi ở nhóm Flagship chuỗi lớn, trong khi nhà hàng vừa cần NPP ghép đơn đa mặt hàng."},
    {"key":"feasibility","label":"Chiến lược Hybrid thực tế","max":5,"guide":"Key Account trực tiếp cho top 250 chuỗi/khách sạn 4–5 sao tạo chuẩn trưng bày, kết hợp NPP Horeca cho 1.500 điểm độc lập."},
    {"key":"communication","label":"Phong thái trình bày Panel AC","max":5,"guide":"Lập luận đanh thép bằng con số sản lượng/điểm/tuần và nêu cơ chế kiểm soát thu hồi vỏ chai thủy tinh."}
  ]'::jsonb
),
(
  '30000000-0000-4000-8000-000000000007',
  'case-research-tham-nhap-sua-hat-dong-nam-a',
  'Nghiên cứu mở rộng thị trường Sữa hạt đóng hộp sang Philippines hoặc Malaysia',
  'case_research',
  'Consumer Nutrition — Regional',
  'written_case',
  'advanced',
  40,
  'Tình huống giả định tự soạn (Original Practice Case)',
  'Doanh nghiệp dinh dưỡng **NutriVina** đã đạt thị phần số 1 mảng sữa hạt tiệt trùng tại Việt Nam và muốn chọn **01 thị trường xuất khẩu trọng điểm đầu tiên tại Đông Nam Á** trong năm 2027 giữa **Philippines** và **Malaysia**. Hãy lập khung chấm điểm lựa chọn thị trường và đề xuất phương thức thâm nhập ban đầu.',
  '[
    {
      "title": "Exhibit 1 — Dữ liệu vĩ mô & Ngành đồ uống thực vật (Plant-based Dairy)",
      "headers": ["Tiêu chí", "Philippines", "Malaysia"],
      "rows": [
        ["Quy mô ngành sữa thực vật hiện tại", "195 triệu USD", "140 triệu USD"],
        ["Tăng trưởng kép dự kiến (CAGR 5 năm)", "14%/năm", "11%/năm"],
        ["Thị phần gộp của Top 3 đối thủ dẫn đầu", "41% (phân mảnh)", "68% (tập trung cao)"],
        ["Yêu cầu chứng nhận đặc thù & Thuế nhập khẩu ASEAN (ATIGA)", "0% thuế ATIGA; FDA đăng ký ~4 tháng", "0% thuế ATIGA; chứng nhận Halal JAKIM bắt buộc cho kênh đại chúng"]
      ]
    }
  ]'::jsonb,
  '[
    {"key":"structure","label":"Ma trận Lựa chọn Thị trường Quốc tế","max":5,"guide":"Đánh giá theo 4 trụ: Độ hấp dẫn quy mô & tăng trưởng, Mức độ tập trung cạnh tranh, Rào cản pháp lý/văn hóa (Halal/FDA), Tương thích chuỗi cung ứng."},
    {"key":"numerical","label":"Dự phóng quy mô tăng thêm sau 5 năm","max":5,"guide":"Ước tính quy mô Philippines tăng lên ~375 triệu USD (lớn hơn đáng kể cả về dư địa tuyệt đối lẫn độ mở thị phần khi Top 3 mới chiếm 41%)."},
    {"key":"insight","label":"Phân tích rào cản chứng nhận & cấu trúc kênh","max":5,"guide":"Nhận diện chứng nhận Halal chuẩn JAKIM là điều kiện tiên quyết cần chuẩn bị dây chuyền trước khi vào Malaysia, nên Philippines thuận lợi hơn để đi bước 1."},
    {"key":"feasibility","label":"Lộ trình theo pha (Phased Regional Expansion)","max":5,"guide":"Năm 1 vào Metro Manila qua đối tác phân phối Modern Trade tại Philippines, đồng thời nâng cấp chuẩn Halal nhà máy để mở Malaysia ở Năm 2."},
    {"key":"communication","label":"Bản tổng hợp chuẩn tư vấn chiến lược","max":5,"guide":"Trình bày bảng chấm điểm có trọng số minh bạch và điều kiện dừng/mở rộng (Stage-gate)."}
  ]'::jsonb
),
(
  '30000000-0000-4000-8000-000000000008',
  'startup-idea-tram-refill-tai-tuan-hoan-chung-cu',
  'Thẩm định mô hình Trạm nạp lại (Refill Station) sản phẩm chăm sóc nhà cửa tại chung cư',
  'startup_idea',
  'Sustainability & New Ventures',
  'candidate_led',
  'core',
  35,
  'Tình huống giả định tự soạn (Original Practice Case)',
  'Nhóm đổi mới sáng tạo nội bộ (Corporate Venture) của một tập đoàn Hóa mỹ phẩm đề xuất đặt **máy nạp tự động nước giặt & nước rửa chén (Smart Refill Kiosk)** tại sảnh các khu chung cư từ 1.200 căn hộ trở lên ở TP.HCM nhằm giảm 70% nhựa dùng một lần và bán rẻ hơn chai mới 18%. Hãy kiểm định bài toán kinh tế đơn vị (Unit Economics) trên mỗi trạm để quyết định có nên rót vốn mở rộng 100 trạm hay không.',
  '[
    {
      "title": "Exhibit 1 — Thông số thí điểm 1 Kiosk tại khu chung cư 1.500 căn hộ",
      "headers": ["Thông số", "Giá trị ghi nhận"],
      "rows": [
        ["Chi phí đầu tư máy ban đầu (CAPEX, khấu hao 36 tháng)", "72.000.000 VND"],
        ["Thuê vị trí, điện, kết nối IoT & tiếp liệu định kỳ / tháng", "4.200.000 VND"],
        ["Giá bán trung bình mỗi lần nạp 1,5 lít", "55.000 VND"],
        ["Giá vốn dung dịch & vệ sinh bồn chứa mỗi lần nạp", "30.000 VND"]
      ]
    }
  ]'::jsonb,
  '[
    {"key":"structure","label":"Khung Unit Economics & Hành vi Lặp lại","max":5,"guide":"Tách rõ chi phí cố định hàng tháng (gồm khấu hao CAPEX + OPEX), lãi đóng góp mỗi lượt nạp và phễu chuyển đổi hộ gia đình trong chung cư."},
    {"key":"numerical","label":"Tính số lượt nạp hòa vốn / tháng","max":5,"guide":"Khấu hao 2,0 triệu + OPEX 4,2 triệu = 6,2 triệu/tháng; lãi đóng góp 25.000đ/lượt → cần 248 lượt nạp/tháng (~16,5% số hộ nạp 1 lần/tháng)."},
    {"key":"insight","label":"Đánh giá rào cản thói quen người dùng","max":5,"guide":"Đạt 16,5% hộ dùng đều đặn hàng tháng đòi hỏi giải quyết bài toán quên mang bình rỗng và niềm tin vệ sinh vòi chiết."},
    {"key":"feasibility","label":"Điều kiện mở rộng có kiểm soát","max":5,"guide":"Tích hợp bình thông minh có mã QR nhận ưu đãi tích điểm, chỉ mở tại cụm >=1.800 căn hộ hoặc ghép điểm đặt cùng chuỗi siêu thị nội khu."},
    {"key":"communication","label":"Quyết định đầu tư dựa trên cột mốc chứng thực","max":5,"guide":"Đề xuất pilot 10 trạm trong 4 tháng, chỉ mở lên 100 trạm nếu tỷ lệ nạp lặp lại tháng thứ 3 đạt >= 260 lượt/trạm."}
  ]'::jsonb
),
(
  '30000000-0000-4000-8000-000000000009',
  'supply-chain-toi-uu-otif-va-ton-kho-tet',
  'Cân bằng tỷ lệ giao hàng đúng hạn (OTIF) và tồn kho an toàn dịp cao điểm Tết',
  'supply_chain',
  'Supply Chain & Operations',
  'interviewer_led',
  'advanced',
  40,
  'Tình huống giả định tự soạn (Original Practice Case)',
  'Khối Chuỗi cung ứng của hãng thực phẩm **vFood** chuẩn bị bước vào chiến dịch Tết 8 tuần (sản lượng gấp 2,4 lần tháng thường). Năm ngoái, chỉ số **OTIF (On-Time In-Full)** cho nhóm siêu thị trọng điểm tụt xuống **81%** ở 2 tuần sát Tết do thiếu xe tải lạnh thuê ngoài, đồng thời sau Tết lại dư 19 tỷ VND hàng bao bì mùa vụ phải bán thanh lý giảm 35%. Hãy đề xuất kế hoạch S&OP và vận tải cho mùa Tết năm nay.',
  '[
    {
      "title": "Exhibit 1 — Phân tích 45 SKU mùa Tết năm ngoái",
      "headers": ["Nhóm SKU", "Số lượng SKU", "Đóng góp doanh thu Tết", "Tỷ lệ sai lệch dự báo (MAPE)", "Tỷ trọng hàng tồn sau Tết"],
      "rows": [
        ["Nhóm A — Hộp quà chủ lực bán chạy", "8 SKU", "68%", "11%", "15%"],
        ["Nhóm B — Gia vị & thực phẩm thiết yếu", "15 SKU", "23%", "14%", "10%"],
        ["Nhóm C — Hộp quà phiên bản giới hạn phức tạp", "22 SKU", "9%", "48%", "75%"]
      ]
    }
  ]'::jsonb,
  '[
    {"key":"structure","label":"Khung S&OP End-to-End (Demand – Inventory – Logistics)","max":5,"guide":"Chia bài toán theo: Tinh gọn danh mục & Postponement bao bì, Phân tầng tồn kho an toàn ABC, Khóa năng lực vận tải đỉnh điểm."},
    {"key":"numerical","label":"Phân tích Pareto 80/20 trên danh mục SKU","max":5,"guide":"Chỉ ra 22 SKU nhóm C chỉ mang lại 9% doanh thu nhưng gây tới 75% lượng hàng tồn thanh lý (~14,25 tỷ VND) do sai số dự báo 48%."},
    {"key":"insight","label":"Kỹ thuật trì hoãn đóng gói (Packaging Postponement)","max":5,"guide":"Dùng ruột sản phẩm chuẩn kết hợp vỏ hộp/sleeve Tết đóng gói muộn theo đơn đặt thực tế thay vì khóa chết thành phẩm mùa vụ từ sớm."},
    {"key":"feasibility","label":"Giải pháp nâng OTIF lên >=95%","max":5,"guide":"Ký hợp đồng giữ tải (committed capacity) từ tháng 10 cho nhóm siêu thị trọng điểm và khuyến khích chiết khấu nhận hàng sớm trước tuần cao điểm."},
    {"key":"communication","label":"Tổng hợp điều hành chuỗi cung ứng","max":5,"guide":"Định lượng rõ số tiền giảm thanh lý sau Tết và cam kết SLA OTIF theo từng tuần cao điểm."}
  ]'::jsonb
)
ON CONFLICT (id) DO NOTHING;

INSERT INTO private_grading.case_reference_guides (
  case_id, sample_structure_md, key_calculations_md, sample_recommendation_md
) VALUES
(
  '30000000-0000-4000-8000-000000000001',
  '- **Nhánh 1 — Khách hàng & Định vị:** Nhu cầu đồ uống ít đường tiện lợi giờ nghỉ chiều của sinh viên/nhân viên văn phòng trẻ.\n- **Nhánh 2 — Kinh tế sản phẩm:** Kiểm tra biên gộp nhà sản xuất và quy mô chai cần bán.\n- **Nhánh 3 — Chiến lược kênh (RTM):** Ưu tiên kênh có mật độ Gen Z dùng thử cao trước khi mở rộng tạp hóa.\n- **Nhánh 4 — Kích hoạt & Kiểm soát rủi ro:** Tránh ăn mòn dòng trà truyền thống có đường.',
  '- Biên lợi nhuận gộp nhà sản xuất = `(7.800 - 4.680) / 7.800 = 3.120 / 7.800 = 40,0%` (Đạt vượt ngưỡng yêu cầu 38%).\n- Sản lượng cần đạt Năm 1 = `180.000.000.000 / 7.800 ≈ 23,08 triệu chai` (~1,92 triệu chai/tháng).',
  '**Khuyến nghị:** Tung dòng An Trà Botanics 350ml mở màn tại hệ thống CVS & Minimart tại TP.HCM/Hà Nội trong Quý 1–2 để tận dụng tỷ lệ mua thử 46% và biên gộp kênh 41%, kết hợp combo bữa trưa trên ứng dụng giao đồ ăn; chỉ mở rộng sang điểm bán GT chọn lọc khi tỷ lệ mua lặp lại đạt >=25%.'
),
(
  '30000000-0000-4000-8000-000000000002',
  '- **Doanh thu:** Đã tăng từ 850 lên 901 triệu (+6%), không phải nguồn gốc sụt lợi nhuận.\n- **Biên thương mại trước hao hụt:** COGS tăng từ 75,0% lên 76,0% doanh thu (mất 1,0 điểm %).\n- **Hao hụt tươi sống (Shrinkage):** Nhảy vọt từ 3,0% lên 5,5% doanh thu (mất 2,5 điểm % — nguyên nhân lớn nhất).\n- **OPEX cố định:** Giảm nhẹ tỷ trọng từ 16,6% xuống 16,4% nhờ đòn bẩy doanh thu.',
  '- EBIT cũ: `45,9 / 850 = 5,4%`. EBIT mới: `18,9 / 901 = 2,1%` (giảm 3,3 điểm %).\n- Nếu kéo hao hụt từ 5,5% về lại 3,0% trên nền doanh thu 901 triệu → tiết kiệm `901 × 2,5% = 22,53 triệu/tháng`, đưa EBIT lên `41,43 triệu` (`4,60%`), cộng thêm tối ưu 0,4% cơ cấu giá nhập sẽ vượt mốc `5,0%`.',
  '**Khuyến nghị:** Tập trung 80% nguồn lực vào chương trình kiểm soát hao hụt tươi sống (chuẩn hóa lịch châm hàng theo khung giờ, áp dụng tem giảm giá tự động 25–40% sau 19:00 và kiểm tra nhiệt độ tủ mát), đồng thời đàm phán lại chiết khấu nhóm nhà cung cấp chủ lực.'
),
(
  '30000000-0000-4000-8000-000000000003',
  '- **Trước và trong kỳ luân chuyển:** Chất lượng giao dự án & trách nhiệm của Line Manager.\n- **Giai đoạn chuyển giao (Tháng 12–18):** Minh bạch hóa vị trí tốt nghiệp (Landing Role).\n- **Đãi ngộ & Ghi nhận:** Đánh giá giữa kỳ gắn với năng lực thực chứng.',
  '- Tổn thất hiện tại: `20 MT × 45% = 9 MT nghỉ/khóa` → chi phí đầu tư chìm `9 × 420 triệu = 3,78 tỷ VND/khóa`.\n- Nếu giảm tỷ lệ nghỉ từ 45% xuống 20% (giữ thêm 5 MT/khóa) → bảo toàn giá trị đào tạo `2,1 tỷ VND/năm`, dư sức tài trợ cho cơ chế phụ cấp mốc 12 tháng.',
  '**Khuyến nghị:** Ban hành 3 thay đổi ngay trong quý tới: (1) Bắt buộc có Project Charter đầu ra đo lường được trước mỗi kỳ rotation 6 tháng và đưa chỉ số coaching vào đánh giá Line Manager; (2) Công bố bản đồ Landing Role từ tháng thứ 13; (3) Bổ sung kỳ đánh giá nâng bậc lương giữa chương trình ở tháng thứ 12.'
),
(
  '30000000-0000-4000-8000-000000000004',
  '- **Phân khúc mở quyền (Whitelisting):** Chọn tập khách hàng có tín hiệu tin cậy cao.\n- **Thiết kế hạn mức & UX:** Giảm ma sát thanh toán nhưng khóa rủi ro đạo đức.\n- **Kinh tế tài chính & Guardrails:** Theo dõi GMV tăng thêm ròng so với NPL30+.',
  '- Thí điểm trên 20% nhóm Tier A (480.000 người dùng có lịch sử hoàn hủy COD chỉ 1,8%): nếu 15% kích hoạt 1 đơn trung bình 1.200.000đ → tạo `86,4 tỷ VND GMV` thử nghiệm với rủi ro dự kiến thấp hơn ngưỡng 2,5%.',
  '**Khuyến nghị:** Triển khai pilot 90 ngày chỉ mở whitelist cho nhóm Tier A (hạn mức khởi điểm 1,5 triệu VND, miễn lãi 30 ngày, tự động nhắc thanh toán qua ví liên kết), đo lường AOV uplift bằng nhóm đối chứng holdout 10% trước khi xét mở sang top 25% nhóm Tier B.'
),
(
  '30000000-0000-4000-8000-000000000005',
  '- **Khoanh vùng theo bước phễu:** Bước 1 và Bước 2 giữ nguyên; độ gãy nằm trọn ở Bước 3.\n- **Khoanh vùng theo nền tảng:** iOS và Mobile Web không đổi; chỉ Android sụt mạnh.\n- **Giả thuyết kỹ thuật:** Lỗi tích hợp SDK cổng thanh toán/ví hoặc callback OTP trên bản Android v4.8.',
  '- Tỷ lệ chuyển đổi Android cũ = `0,76 × 0,80 × 0,55 = 33,44%`.\n- Tỷ lệ chuyển đổi Android mới = `0,76 × 0,80 × 0,33 = 20,06%` (giảm hơn 13,3 điểm %, kéo toàn sàn từ 34,0% xuống 26,8%).',
  '**Khuyến nghị:** Họp khẩn cùng Mobile Engineering kiểm tra log mã lỗi Bước 3 trên Android v4.8 theo từng cổng thanh toán trong 2 giờ tới, tung bản hotfix/rollback luồng callback lỗi và thiết lập cảnh báo tự động theo cặp `(platform × funnel_step)`.'
),
(
  '30000000-0000-4000-8000-000000000006',
  '- **Kinh tế đơn vị từng mô hình:** Lãi gộp/thùng vs Định phí/năm.\n- **Độ phủ & Năng suất điểm bán:** Số thùng mỗi nhà hàng cần tiêu thụ để hòa vốn.\n- **Mô hình Hybrid:** Phối hợp Key Account trực tiếp và Nhà phân phối Horeca.',
  '- **Mô hình A (Trực tiếp):** Lãi đóng góp = `192k - 108k = 84k/thùng`. Hòa vốn = `14,4 tỷ / 84k = 171.429 thùng/năm`. Với 900 điểm → cần `190,5 thùng/điểm/năm` (~3,7 thùng/tuần — chỉ chuỗi lớn mới đạt).\n- **Mô hình B (NPP):** Lãi đóng góp = `162k - 108k = 54k/thùng`. Hòa vốn = `3,6 tỷ / 54k = 66.667 thùng/năm` (~37 thùng/điểm/năm trên 1.800 điểm — rất khả thi).',
  '**Khuyến nghị:** Áp dụng mô hình Hybrid — lập đội Key Account tinh gọn chăm sóc trực tiếp 200 khách sạn/chuỗi flagship để xây dựng hình ảnh thương hiệu và biên cao, đồng thời hợp tác Nhà phân phối Horeca sẵn có để phủ nhanh 1.600 điểm nhà hàng/cà phê với rủi ro định phí thấp.'
),
(
  '30000000-0000-4000-8000-000000000007',
  '- **Quy mô & Tốc độ tăng trưởng ngành.**\n- **Cấu trúc cạnh tranh & Khả năng giành kệ hàng.**\n- **Rào cản pháp lý / Chứng nhận tôn giáo – văn hóa.**\n- **Phương thức thâm nhập & Lộ trình khu vực.**',
  '- Quy mô Philippines hiện lớn hơn Malaysia `39%` (`195M` vs `140M USD`) và tăng nhanh hơn (`14%` vs `11%`). Phần thị trường ngoài Top 3 tại Philippines là `59% (~115M USD)` so với chỉ `32% (~44,8M USD)` tại Malaysia.',
  '**Khuyến nghị:** Chọn **Philippines (Metro Manila)** làm thị trường bàn đạp Năm 2027 thông qua đối tác phân phối Modern Trade do thị trường lớn, phân mảnh và đăng ký FDA 4 tháng khả thi ngay; song song đầu tư chuẩn hóa dây chuyền Halal JAKIM tại nhà máy Việt Nam để mở rộng sang Malaysia vào Năm 2028.'
),
(
  '30000000-0000-4000-8000-000000000008',
  '- **Chi phí vận hành cố định/trạm/tháng.**\n- **Lãi đóng góp mỗi lượt nạp & Ngưỡng hòa vốn.**\n- **Tỷ lệ thâm nhập hộ gia đình thực tế & Rào cản hành vi.**',
  '- Khấu hao máy/tháng = `72 triệu / 36 = 2,0 triệu VND`. Tổng định phí/tháng = `2,0 + 4,2 = 6,2 triệu VND`.\n- Lãi đóng góp/lượt = `55.000 - 30.000 = 25.000 VND`.\n- Điểm hòa vốn = `6.200.000 / 25.000 = 248 lượt nạp/tháng` (~8,3 lượt/ngày, tương đương 16,5% trong 1.500 hộ nạp 1 lần mỗi tháng).',
  '**Khuyến nghị:** Chưa mở ồ ạt 100 trạm ngay. Thí điểm 10 trạm tại các khu căn hộ >=1.800 hộ có siêu thị tiện lợi ở tầng trệt để giảm chi phí tiếp liệu rời rạc, tích hợp bình nạp gắn QR tích điểm; chỉ nhân rộng khi đạt >=270 lượt nạp/trạm/tháng ổn định sau tháng thứ 3.'
),
(
  '30000000-0000-4000-8000-000000000009',
  '- **Quản trị danh mục SKU mùa vụ (Portfolio Rationalization).**\n- **Trì hoãn hoàn thiện bao bì (Postponement) & Tồn kho phân tầng.**\n- **Khóa tải vận chuyển lạnh & Dàn phẳng lịch giao hàng (Load Leveling).**',
  '- Nhóm C (22 SKU) chỉ đóng góp `9%` doanh thu Tết nhưng chiếm `75%` giá trị tồn kho dư (`0,75 × 19 tỷ = 14,25 tỷ VND`), gây lỗ thanh lý `14,25 tỷ × 35% ≈ 4,99 tỷ VND`. Cắt giảm một nửa SKU nhóm C và áp dụng sleeve bao bì rời giúp bảo toàn ngay hàng tỷ đồng biên lợi nhuận.',
  '**Khuyến nghị:** Tinh gọn ít nhất 12 SKU hộp quà nhóm C có sai số dự báo cao, áp dụng đóng gói vỏ hộp Tết theo tuần đặt hàng thực tế (postponement), đồng thời ký hợp đồng cam kết sản lượng xe lạnh từ đầu Quý 4 và áp dụng thưởng giao sớm cho siêu thị nhận hàng trước tuần T-2.'
)
ON CONFLICT (case_id) DO NOTHING;

-- -----------------------------------------------------------------------------
-- 4. INTERVIEW COMPETENCY QUESTION BANK (Bilingual VI / EN, Authored Original)
-- -----------------------------------------------------------------------------
INSERT INTO public.interview_questions (
  id, competency, round_type, prompt_vi, prompt_en, rubric_points
) VALUES
(
  '40000000-0000-4000-8000-000000000001',
  'Leading without Authority',
  'behavioral',
  'Hãy kể về một lần bạn phải thuyết phục các thành viên không thuộc quyền quản lý của mình thay đổi cách làm việc để cứu một mục tiêu chung.',
  'Tell me about a time you influenced teammates without formal authority to change their approach and deliver a shared goal.',
  '["Nêu rõ vì sao các bên ban đầu phản đối hoặc có ưu tiên khác nhau","Trình bày cách lắng nghe động lực của họ và dùng dữ liệu/thử nghiệm nhỏ để thuyết phục","Định lượng kết quả đạt được và mối quan hệ hợp tác sau dự án"]'::jsonb
),
(
  '40000000-0000-4000-8000-000000000002',
  'Analytical Decision under Ambiguity',
  'digital_hirevue',
  'Mô tả một quyết định quan trọng bạn phải đưa ra khi chỉ có chưa tới một nửa dữ liệu cần thiết và thời gian rất gấp.',
  'Describe an important decision you had to make under tight time pressure with incomplete data.',
  '["Xác định rõ 2–3 biến số trọng yếu nhất cần ước lượng nhanh","Nêu giả định hợp lý và cách kiểm soát rủi ro nếu giả định lệch","Kết quả thực tế và bài học rút ra về tốc độ vs độ chính xác"]'::jsonb
),
(
  '40000000-0000-4000-8000-000000000003',
  'Resilience & Learning from Failure',
  'behavioral',
  'Kể về một dự án hoặc mục tiêu mà bạn đã không đạt được như kỳ vọng. Bạn đã xử lý hậu quả và thay đổi phương pháp của mình ra sao sau đó?',
  'Share an example of a project or goal where you fell short of expectations. How did you handle the aftermath and adapt afterward?',
  '["Nhận trách nhiệm thẳng thắn về phần sai sót của cá nhân, không đổ lỗi hoàn cảnh","Hành động khắc phục thiệt hại ngay thời điểm đó","Bằng chứng cụ thể bạn đã áp dụng bài học đó thành công ở một dự án tiếp theo"]'::jsonb
),
(
  '40000000-0000-4000-8000-000000000004',
  'Process Optimization & Ownership',
  'functional',
  'Hãy chia sẻ một quy trình thủ công hoặc kém hiệu quả mà bạn đã chủ động cải tiến dù không ai giao nhiệm vụ đó cho bạn.',
  'Tell me about an inefficient workflow or problem you proactively improved without being asked.',
  '["Đo lường mức lãng phí thời gian/chi phí trước khi cải tiến","Giải pháp thiết kế có tính bền vững để người khác tiếp tục dùng được","Con số tiết kiệm thực tế sau khi áp dụng"]'::jsonb
),
(
  '40000000-0000-4000-8000-000000000005',
  'Conflict Resolution',
  'behavioral',
  'Kể về một lần bạn bất đồng quan điểm gay gắt với trưởng nhóm hoặc đồng sự về hướng giải quyết bài toán chuyên môn.',
  'Describe a situation where you had a strong professional disagreement with a team lead or peer.',
  '["Tách biệt bất đồng chuyên môn khỏi cảm xúc cá nhân","Đưa tiêu chí khách quan hoặc dữ liệu khách hàng làm trọng tài","Chấp nhận cam kết thực thi khi nhóm đã chốt hoặc chứng minh kết quả hòa hợp"]'::jsonb
),
(
  '40000000-0000-4000-8000-000000000006',
  'Assessment Centre — Executive Pitch',
  'assessment_centre',
  'Nếu chỉ có 60 giây trong thang máy với Tổng giám đốc để bảo vệ khuyến nghị Business Case vừa rồi, bạn sẽ nói gì?',
  'If you had 60 seconds with the CEO to defend your Business Case recommendation, what would you say?',
  '["Mở đầu ngay bằng quyết định đề xuất và mục tiêu tác động tài chính","Nêu đúng 2–3 luận cứ số liệu mạnh nhất","Chủ động chỉ ra 1 rủi ro lớn nhất kèm biện pháp phòng vệ"]'::jsonb
)
ON CONFLICT (id) DO NOTHING;
