-- =============================================================================
-- FOLIO MT — MASSIVE ORIGINAL PRACTICE BANK SEEDER (200 CASES + 200 APTITUDE SETS / 1,000 QUESTIONS)
-- 100% original authored practice items with mathematically verified calculations.
-- Idempotent (ON CONFLICT DO NOTHING), zero copyrighted exam leaks.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- PART 1: 200 ORIGINAL BUSINESS CASES (ACROSS ALL 9 CATEGORIES) + HIDDEN GUIDES
-- -----------------------------------------------------------------------------
DO $$
DECLARE
  v_idx INT;
  v_cat TEXT;
  v_cat_label TEXT;
  v_fmt TEXT;
  v_diff TEXT;
  v_est INT;
  v_comp TEXT;
  v_ind TEXT;
  v_region TEXT;
  v_case_id UUID;
  v_slug TEXT;
  v_title TEXT;
  v_brief TEXT;
  v_exhibits JSONB;
  v_rubric JSONB;
  v_struct TEXT;
  v_calc TEXT;
  v_rec TEXT;

  -- Computed numeric variables (exact arithmetic)
  v_rev_base INT;
  v_growth INT;
  v_rev_new INT;
  v_price INT;
  v_cogs INT;
  v_gm_pct NUMERIC(5,1);
  v_fixed_b NUMERIC(6,1);
  v_contrib INT;
  v_be_units INT;
  v_old_margin NUMERIC(4,1);
  v_new_margin NUMERIC(4,1);
  v_drop_pp NUMERIC(4,1);

  v_cats TEXT[] := ARRAY[
    'marketing', 'business', 'hr_ceo', 'product', 'business_analyst',
    'mt_mock', 'case_research', 'startup_idea', 'supply_chain'
  ];
  v_fmts TEXT[] := ARRAY['candidate_led', 'interviewer_led', 'written_case', 'group_ac'];
  v_diffs TEXT[] := ARRAY['foundation', 'core', 'advanced'];
  v_comps TEXT[] := ARRAY[
    'An Phú Beverage', 'Mekong Dairy', 'Sài Gòn FreshMart', 'VinaHome Care', 'Đông Á Consumer',
    'Tân Việt Foods', 'Hòa Bình Retail', 'Bắc Nam Logistics', 'FinViet Digital Bank', 'PayNow E-Wallet',
    'ShopMekong', 'CloudMed Pharma', 'GreenVolt Mobility', 'EduSpark VN', 'KafeCraft Chain',
    'AquaPure Drinks', 'Sơn Hà Nutri', 'MetroMart VN', 'ViệtLink Telecom', 'SunPack Circular',
    'SmartCare Beauty', 'PetJoy Retail', 'QuickBite Delivery', 'NovaTech SaaS', 'Lạc Việt Logistics'
  ];
  v_inds TEXT[] := ARRAY[
    'FMCG — Beverage', 'FMCG — Dairy & Nutrition', 'Retail & Modern Trade', 'FMCG — Home Care', 'FMCG — Packaged Food',
    'FMCG — Snacks & Confectionery', 'Omnichannel Retail', 'Cold-Chain Logistics', 'Digital Banking', 'FinTech & Payments',
    'E-commerce Marketplace', 'Healthcare & Pharma OTC', 'EV & Urban Mobility', 'EdTech & Learning', 'F&B Chain',
    'FMCG — Bottled Water', 'Consumer Nutrition', 'Minimart & CVS', 'Telecom & Digital Services', 'Sustainable Packaging',
    'FMCG — Personal Care', 'Specialty Retail', 'On-Demand Delivery', 'B2B Tech & Analytics', 'Supply Chain & 3PL'
  ];
  v_regions TEXT[] := ARRAY[
    'TP.HCM & Đông Nam Bộ', 'Hà Nội & Đồng bằng sông Hồng', 'Miền Trung & Đà Nẵng',
    'Đồng bằng sông Cửu Long', 'Toàn quốc (63 tỉnh thành)', 'Thị trường ASEAN (Thái Lan / Philippines)'
  ];
BEGIN
  FOR v_idx IN 1..200 LOOP
    v_cat := v_cats[((v_idx - 1) % array_length(v_cats, 1)) + 1];
    v_fmt := v_fmts[((v_idx - 1) % array_length(v_fmts, 1)) + 1];
    v_diff := v_diffs[((v_idx - 1) % array_length(v_diffs, 1)) + 1];
    v_comp := v_comps[((v_idx - 1) % array_length(v_comps, 1)) + 1];
    v_ind := v_inds[((v_idx - 1) % array_length(v_inds, 1)) + 1];
    v_region := v_regions[((v_idx - 1) % array_length(v_regions, 1)) + 1];
    v_est := CASE v_diff WHEN 'foundation' THEN 30 WHEN 'core' THEN 35 ELSE 45 END;

    -- Deterministic UUIDs in 31000000-... namespace
    v_case_id := ('31000000-0000-4000-8000-' || lpad(v_idx::text, 12, '0'))::uuid;
    v_slug := 'case-bank-' || lpad(v_idx::text, 3, '0') || '-' || replace(v_cat, '_', '-');

    -- Exact numbers per case
    v_rev_base := 400 + ((v_idx * 37) % 1200);
    v_growth := 8 + ((v_idx * 7) % 18);
    v_rev_new := ROUND(v_rev_base * (1 + v_growth / 100.0));
    v_price := 20000 + ((v_idx * 5000) % 80000);
    v_cogs := ROUND(v_price * (0.52 + ((v_idx % 12) * 0.015)));
    v_contrib := v_price - v_cogs;
    v_gm_pct := ROUND((v_contrib::numeric / v_price::numeric) * 100, 1);
    v_fixed_b := ROUND((4.5 + ((v_idx * 13) % 18) * 0.8)::numeric, 1);
    v_be_units := ROUND((v_fixed_b * 1000000000) / GREATEST(v_contrib, 1));
    v_old_margin := ROUND((7.2 + (v_idx % 5) * 0.6)::numeric, 1);
    v_new_margin := ROUND((v_old_margin - (1.8 + (v_idx % 4) * 0.5))::numeric, 1);
    v_drop_pp := v_old_margin - v_new_margin;

    IF v_cat = 'marketing' THEN
      v_title := format('[Case #%s] Chiến lược ra mắt dòng sản phẩm mới của %s tại %s', lpad(v_idx::text, 3, '0'), v_comp, v_region);
      v_brief := format(
        'Thương hiệu **%s** (%s) hiện đạt doanh thu %s tỷ VND/năm tại %s nhưng tốc độ tăng trưởng dòng chủ lực đang chậm lại. Ban Giám đốc dự kiến tung dòng sản phẩm cải tiến (giá xuất xưởng thuần %s VND/đơn vị, giá vốn %s VND/đơn vị) với ngân sách kích hoạt & định phí năm đầu %s tỷ VND. Hãy xây dựng cấu trúc phân tích khách hàng – kênh phân phối (GT/MT/E-commerce), tính biên lợi nhuận gộp, sản lượng hòa vốn và đề xuất lộ trình 90 ngày mở màn.',
        v_comp, v_ind, v_rev_base, v_region, v_price, v_cogs, v_fixed_b
      );
    ELSIF v_cat = 'business' THEN
      v_title := format('[Case #%s] Khôi phục biên lợi nhuận hoạt động (EBIT) cho %s tại %s', lpad(v_idx::text, 3, '0'), v_comp, v_region);
      v_brief := format(
        'Trong 12 tháng qua, **%s** (%s) tăng doanh thu từ %s tỷ lên %s tỷ VND (+%s%%) tại %s, nhưng biên lợi nhuận hoạt động (EBIT margin) lại giảm từ %s%% xuống %s%% (mất %s điểm phần trăm). Tổng Giám đốc giao bạn bóc tách nguyên nhân theo cây Lợi nhuận (Doanh thu × Cơ cấu kênh × COGS × Hao hụt/OPEX) và lập kế hoạch khôi phục biên EBIT trong 4 quý tới.',
        v_comp, v_ind, v_rev_base, v_rev_new, v_growth, v_region, v_old_margin, v_new_margin, v_drop_pp
      );
    ELSIF v_cat = 'hr_ceo' THEN
      v_title := format('[Case #%s] Tối ưu năng suất & giữ chân nhân sự tuyến đầu tại %s', lpad(v_idx::text, 3, '0'), v_comp);
      v_brief := format(
        '**%s** (%s) đang mở rộng quy mô doanh thu lên %s tỷ VND tại %s nhưng tỷ lệ nghỉ việc tự nguyện ở nhóm nhân sự trẻ/tuyến đầu tăng cao khiến chi phí tuyển mới và đào tạo vượt %s tỷ VND/năm. Hội đồng CEO & Nhân sự yêu cầu bạn phân tích nguyên nhân gốc rễ theo vòng đời nhân viên (Onboarding – Coaching – KPI – Đãi ngộ) và đề xuất gói can thiệp có ROI dương trong 12 tháng.',
        v_comp, v_ind, v_rev_new, v_region, v_fixed_b
      );
    ELSIF v_cat = 'product' THEN
      v_title := format('[Case #%s] Thiết kế gói thành viên & tăng tỷ lệ giữ chân sản phẩm số của %s', lpad(v_idx::text, 3, '0'), v_comp);
      v_brief := format(
        'Nhóm Product tại **%s** (%s) muốn ra mắt gói dịch vụ nâng cấp (đơn giá bình quân %s VND/chu kỳ, chi phí trực tiếp %s VND, định phí phát triển & vận hành %s tỷ VND/năm) cho tệp khách hàng tại %s. Hãy xác định North Star Metric, Guardrail Metrics, tính số lượt đăng ký hòa vốn và thiết kế thí điểm A/B 90 ngày.',
        v_comp, v_ind, v_price, v_cogs, v_fixed_b, v_region
      );
    ELSIF v_cat = 'business_analyst' THEN
      v_title := format('[Case #%s] Chẩn đoán biến động phễu chuyển đổi & hiệu quả kênh tại %s', lpad(v_idx::text, 3, '0'), v_comp);
      v_brief := format(
        'Dữ liệu quý gần nhất của **%s** (%s) tại %s cho thấy tổng doanh thu đạt %s tỷ VND nhưng biên lợi nhuận giảm %s điểm phần trăm (từ %s%% xuống %s%%) và tỷ lệ chuyển đổi ở bước chốt đơn sụt mạnh trên kênh di động. Với vai trò Business Analyst MT, hãy phân rã phễu đa chiều (Kênh × Phân khúc × Bước hành trình) để khoanh vùng điểm gãy và đề xuất kế hoạch kiểm chứng dữ liệu.',
        v_comp, v_ind, v_region, v_rev_new, v_drop_pp, v_old_margin, v_new_margin
      );
    ELSIF v_cat = 'mt_mock' THEN
      v_title := format('[Case #%s] Đề thi thử Panel AC: Mở rộng độ phủ kênh thương mại cho %s', lpad(v_idx::text, 3, '0'), v_comp);
      v_brief := format(
        'Trong vòng Assessment Centre của **%s** (%s), bạn nhận bài toán mở rộng độ phủ tại %s với ngân sách đầu tư ban đầu %s tỷ VND. Mỗi đơn vị bán ra mang lại doanh thu thuần %s VND và giá vốn %s VND. Hãy so sánh mô hình phân phối trực tiếp vs qua đối tác nhà phân phối, tính điểm hòa vốn và trình bày khuyến nghị theo Pyramid Principle.',
        v_comp, v_ind, v_region, v_fixed_b, v_price, v_cogs
      );
    ELSIF v_cat = 'case_research' THEN
      v_title := format('[Case #%s] Nghiên cứu mở rộng thị trường mới cho %s (%s)', lpad(v_idx::text, 3, '0'), v_comp, v_region);
      v_brief := format(
        '**%s** (%s, quy mô hiện tại %s tỷ VND/năm) đang cân nhắc mở rộng sang %s với tổng vốn đầu tư dự kiến %s tỷ VND. Hãy xây dựng ma trận đánh giá sức hấp dẫn thị trường, mức độ tập trung cạnh tranh, rào cản pháp lý/kênh phân phối và tính sản lượng hòa vốn với biên đóng góp %s VND/đơn vị.',
        v_comp, v_ind, v_rev_base, v_region, v_fixed_b, v_contrib
      );
    ELSIF v_cat = 'startup_idea' THEN
      v_title := format('[Case #%s] Thẩm định Unit Economics mô hình kinh doanh mới tại %s', lpad(v_idx::text, 3, '0'), v_comp);
      v_brief := format(
        'Nhóm Corporate Venture của **%s** (%s) đề xuất mô hình dịch vụ mới tại %s: định phí & khấu hao %s tỷ VND/năm, doanh thu thuần %s VND/giao dịch, biến phí trực tiếp %s VND/giao dịch. Hãy kiểm định kinh tế đơn vị (Unit Economics), tính ngưỡng giao dịch hòa vốn và thiết kế tiêu chí Stage-Gate trước khi nhân rộng.',
        v_comp, v_ind, v_region, v_fixed_b, v_price, v_cogs
      );
    ELSE
      v_title := format('[Case #%s] Tối ưu mạng lưới tồn kho, chi phí vận tải & OTIF cho %s', lpad(v_idx::text, 3, '0'), v_comp);
      v_brief := format(
        'Khối Chuỗi cung ứng của **%s** (%s) tại %s ghi nhận sản lượng tăng +%s%% (doanh thu đạt %s tỷ VND), nhưng tỷ lệ giao hàng đúng hạn (OTIF) tụt xuống dưới chuẩn và chi phí vận tải tăng làm biên hoạt động giảm từ %s%% xuống %s%%. Hãy đề xuất kế hoạch S&OP, phân tầng tồn kho ABC và tối ưu mạng lưới kho vận.',
        v_comp, v_ind, v_region, v_growth, v_rev_new, v_old_margin, v_new_margin
      );
    END IF;

    v_exhibits := jsonb_build_array(
      jsonb_build_object(
        'title', format('Exhibit 1 — Chỉ số Tài chính & Kinh tế đơn vị của %s', v_comp),
        'headers', jsonb_build_array('Chỉ tiêu', 'Giá trị ghi nhận', 'Ghi chú'),
        'rows', jsonb_build_array(
          jsonb_build_array('Doanh thu năm nền', v_rev_base::text || ' tỷ VND', 'Trước mở rộng / biến động'),
          jsonb_build_array('Doanh thu mục tiêu / năm nay', v_rev_new::text || ' tỷ VND', '+' || v_growth::text || '% YoY'),
          jsonb_build_array('Giá bán thuần / đơn vị', v_price::text || ' VND', 'Sau chiết khấu thương mại'),
          jsonb_build_array('Biến phí / Giá vốn (COGS)', v_cogs::text || ' VND', 'Biên gộp hiện tại ' || v_gm_pct::text || '%'),
          jsonb_build_array('Định phí / Ngân sách đầu tư', v_fixed_b::text || ' tỷ VND', 'Chu kỳ 12 tháng')
        )
      ),
      jsonb_build_object(
        'title', 'Exhibit 2 — Hiệu suất theo Kênh phân phối (So sánh tỷ trọng & biên)',
        'headers', jsonb_build_array('Kênh', 'Tỷ trọng doanh thu', 'Biên đóng góp', 'Tốc độ tăng trưởng'),
        'rows', jsonb_build_array(
          jsonb_build_array('Kênh Truyền thống / Trực tiếp', '44%', ROUND(v_gm_pct - 3.5, 1)::text || '%', '+4%'),
          jsonb_build_array('Kênh Hiện đại / Đối tác trọng điểm', '36%', ROUND(v_gm_pct + 1.5, 1)::text || '%', '+14%'),
          jsonb_build_array('Kênh Số / E-commerce', '20%', ROUND(v_gm_pct + 3.0, 1)::text || '%', '+26%')
        )
      )
    );

    v_rubric := jsonb_build_array(
      jsonb_build_object('key', 'structure', 'label', 'Cấu trúc Issue Tree & MECE', 'max', 5, 'guide', 'Chia nhánh độc lập, không bỏ sót yếu tố doanh thu, chi phí, kênh phân phối và năng lực thực thi.'),
      jsonb_build_object('key', 'numerical', 'label', 'Định lượng & Điểm hòa vốn', 'max', 5, 'guide', format('Tính đúng lãi đóng góp %s VND/đơn vị (biên %s%%) và điểm hòa vốn %s đơn vị/năm.', v_contrib, v_gm_pct, v_be_units)),
      jsonb_build_object('key', 'insight', 'label', 'Commercial Insight từ Exhibit', 'max', 5, 'guide', 'Chỉ ra kênh tăng trưởng nhanh có biên cao hơn và rủi ro pha loãng biên ở kênh cũ.'),
      jsonb_build_object('key', 'feasibility', 'label', 'Tính khả thi & Quản trị rủi ro', 'max', 5, 'guide', 'Nêu rõ điều kiện vận hành, kiểm soát ăn mòn doanh số (cannibalization) và mốc thí điểm 90 ngày.'),
      jsonb_build_object('key', 'communication', 'label', 'Tổng hợp Pyramid Principle', 'max', 5, 'guide', 'Mở đầu bằng khuyến nghị trực diện, 3 luận cứ số liệu và bước hành động ưu tiên.')
    );

    v_struct := format(
      '- **Nhánh 1 — Bối cảnh & Khách hàng (%s):** Đánh giá dư địa tăng trưởng +%s%% và mức độ sẵn sàng chi trả theo phân khúc.\n- **Nhánh 2 — Kinh tế đơn vị & Lợi nhuận:** Kiểm tra biên đóng góp %s%%, biến động biên EBIT (%s%% → %s%%) và điểm hòa vốn.\n- **Nhánh 3 — Chiến lược Kênh & Vận hành:** Ưu tiên phân bổ nguồn lực giữa kênh truyền thống, hiện đại và kênh số.\n- **Nhánh 4 — Lộ trình Thực thi & Rủi ro:** Thiết kế pilot 90 ngày có ngưỡng dừng/mở rộng rõ ràng.',
      v_region, v_growth, v_gm_pct, v_old_margin, v_new_margin
    );

    v_calc := format(
      '- **Lãi đóng góp mỗi đơn vị:** `%s - %s = %s VND` (tương đương biên gộp **`%s%%`**).\n- **Sản lượng hòa vốn năm đầu:** `%s tỷ VND / %s VND ≈ %s đơn vị/năm` (~`%s đơn vị/tháng`).\n- **Biến động doanh thu:** Từ `%s` lên `%s tỷ VND` (`+%s%%`), cần bảo vệ biên hoạt động tránh rơi thêm `%s` điểm phần trăm.',
      v_price, v_cogs, v_contrib, v_gm_pct, v_fixed_b, v_contrib, v_be_units, ROUND(v_be_units / 12.0), v_rev_base, v_rev_new, v_growth, v_drop_pp
    );

    v_rec := format(
      '**Khuyến nghị điều hành cho %s:** Triển khai theo 2 pha tại %s — (1) Trong 90 ngày đầu, tập trung mở màn ở kênh Hiện đại & Kênh số (nơi biên gộp cao hơn +1,5 đến +3,0 điểm %%) để kiểm chứng tốc độ đạt tối thiểu `%s` đơn vị/tháng; (2) Chỉ giải ngân toàn phần định phí `%s tỷ VND` khi tỷ lệ mua lặp lại và biên gộp thực tế duy trì trên `%s%%`.',
      v_comp, v_region, ROUND(v_be_units / 12.0), v_fixed_b, v_gm_pct
    );

    INSERT INTO public.cases (
      id, slug, title, category, industry, format, difficulty, estimated_minutes,
      provenance_label, brief_md, exhibits, rubric_criteria, published
    ) VALUES (
      v_case_id, v_slug, v_title, v_cat, v_ind, v_fmt, v_diff, v_est,
      'Tình huống thực chiến tự soạn (Original Practice Case Bank)',
      v_brief, v_exhibits, v_rubric, TRUE
    ) ON CONFLICT (id) DO NOTHING;

    INSERT INTO private_grading.case_reference_guides (
      case_id, sample_structure_md, key_calculations_md, sample_recommendation_md
    ) VALUES (
      v_case_id, v_struct, v_calc, v_rec
    ) ON CONFLICT (case_id) DO NOTHING;
  END LOOP;
END
$$;

-- -----------------------------------------------------------------------------
-- PART 2: 200 APTITUDE QUESTION SETS × 5 QUESTIONS = 1,000 VERIFIED QUESTIONS
--         (40 Numerical, 40 Verbal T/F/CS, 40 Logical, 40 SJT, 40 Mixed Mock)
-- -----------------------------------------------------------------------------
DO $$
DECLARE
  v_set_idx INT;
  v_q_ord INT;
  v_set_cat TEXT;
  v_q_type TEXT;
  v_diff TEXT;
  v_time_sec INT;
  v_set_id UUID;
  v_q_id UUID;
  v_set_slug TEXT;
  v_set_title TEXT;
  v_set_desc TEXT;
  v_prov TEXT;

  -- Numerical exact math vars
  v_gt24 INT; v_mt24 INT; v_ec24 INT;
  v_gt25 INT; v_mt25 INT; v_ec25 INT;
  v_tot24 INT; v_tot25 INT;
  v_gm_gt24 NUMERIC(4,1); v_gm_gt25 NUMERIC(4,1);
  v_gm_mt24 NUMERIC(4,1); v_gm_mt25 NUMERIC(4,1);
  v_gm_ec24 NUMERIC(4,1); v_gm_ec25 NUMERIC(4,1);
  v_exhibit JSONB;
  v_ans_num NUMERIC(10,2);
  v_share_pct NUMERIC(4,1);
  v_mkt_size NUMERIC(10,0);
  v_pp_diff NUMERIC(6,2);
  v_proj_gp NUMERIC(10,2);
  v_correct_slot INT;
  v_correct_letter TEXT;
  v_opt_vals TEXT[];
  v_opts JSONB;
  v_prompt TEXT;
  v_skill TEXT;
  v_expl TEXT;
  v_is_sjt BOOLEAN;
  v_letters TEXT[] := ARRAY['A', 'B', 'C', 'D'];
  v_diffs TEXT[] := ARRAY['foundation', 'core', 'advanced'];
  v_domains TEXT[] := ARRAY[
    'FMCG Đồ uống', 'Hóa mỹ phẩm', 'Bán lẻ Hiện đại', 'Ngân hàng Bán lẻ', 'Thương mại Điện tử',
    'Chuỗi cung ứng & Kho vận', 'Sữa & Dinh dưỡng', 'Công nghệ & Viễn thông', 'Dược phẩm OTC', 'Năng lượng & Công nghiệp'
  ];
  v_domain TEXT;

  -- Verbal passage bank (10 corporate English scenarios × 4 T/F/CS variants = 40 distinct items cycled with sector labels)
  v_v_passages TEXT[] := ARRAY[
    'Over the past twelve months, Horizon Consumer automated two regional distribution centers. Although initial capital outlay lowered short-term free cash flow, delivery lead time to tier-two provinces improved by 24% and expired stock fell sharply.',
    'Every Management Trainee in the Finance & Control track must complete a six-month factory cost-accounting rotation before joining corporate FP&A. Trainees holding a CFA Level 1 pass may skip the Excel bootcamp, yet none are exempt from the factory rotation.',
    'During Q3, VietFresh expanded its evening markdown program across 180 southern minimarts. Fresh-produce waste declined by 2.1 percentage points of revenue, while basket size among evening shoppers remained flat compared with Q2.',
    'A recent internal audit of Pacific Bank revealed that digital onboarding reduced account-opening time from 18 minutes to under 4 minutes. However, customer acquisition cost via paid social channels rose by 15% over the same period.',
    'Following the v5.2 mobile release, ShopMekong recorded stable traffic at cart view and shipping selection across iOS and Android, but OTP confirmation completion dropped significantly on older Android handsets running OS 11 or below.',
    'All candidates shortlisted for the Discovery Centre receive a 12-page business case packet forty-eight hours in advance. External calculators are permitted during preparation, whereas internet-connected devices are strictly prohibited inside the panel room.',
    'Mekong Beverage shifted 30% of its promotional spend from traditional trade price discounts to convenience-store cold-display activation. Trial rates among consumers aged 18 to 26 increased substantially, while rural distributor volumes stayed unchanged.',
    'To protect seasonal OTIF above 95%, vFood introduced packaging postponement for its top 12 holiday gift sets, keeping standard inner packs until confirmed retail purchase orders arrive. Post-holiday clearance losses dropped by more than half.',
    'Corporate Venture guidelines require any pilot kiosk to reach at least 260 monthly refills by month three before qualifying for scale-up funding. Ten pilot sites were launched in District 7, and seven surpassed the threshold in month three.',
    'Under the regional ATIGA tariff framework, plant-based dairy exports from Vietnam to the Philippines and Malaysia qualify for 0% import duty, provided local content rules are satisfied. Malaysia additionally mandates JAKIM Halal certification for mainstream retail.'
  ];
  v_v_stmts TEXT[] := ARRAY[
    -- P1 (indices 1..4)
    'Automating the two distribution centers immediately boosted Horizon Consumer''s short-term free cash flow.',
    'Delivery lead time to tier-one capital cities improved by more than 24% after automation.',
    'Horizon Consumer experienced a sharp reduction in expired stock following the automation project.',
    'Horizon Consumer closed all manual warehouses nationwide during the twelve-month period.',
    -- P2 (5..8)
    'A Finance & Control trainee who passed CFA Level 1 must still complete the six-month factory cost-accounting rotation.',
    'Trainees in the Marketing track are also required to complete a six-month factory cost-accounting rotation.',
    'Candidates who pass CFA Level 1 are automatically promoted directly into corporate FP&A without any rotation.',
    'Passing CFA Level 1 allows Finance & Control trainees to skip the Excel bootcamp.',
    -- P3 (9..12)
    'VietFresh''s evening markdown program reduced fresh-produce waste by 2.1 percentage points of revenue in Q3.',
    'Evening shoppers at VietFresh spent significantly more per basket in Q3 than in Q2.',
    'VietFresh rolled out the evening markdown program to all northern supermarkets in Q3.',
    'Basket size among evening shoppers did not change between Q2 and Q3.',
    -- P4 (13..16)
    'Digital onboarding at Pacific Bank cut account-opening time to less than four minutes.',
    'Paid social channel customer acquisition cost decreased by 15% during the digital onboarding rollout.',
    'Organic referral acquisition cost at Pacific Bank fell by 15% over the same period.',
    'Before digital onboarding, opening an account at Pacific Bank took 18 minutes on average.',
    -- P5 (17..20)
    'After v5.2 launched, iOS users experienced a sharp decline in cart-view traffic.',
    'Older Android handsets on OS 11 or below saw a significant drop in OTP confirmation completion after v5.2.',
    'Desktop web checkout conversion improved after the v5.2 mobile release.',
    'Traffic at shipping selection remained stable on both iOS and Android after v5.2.',
    -- P6 (21..24)
    'Shortlisted candidates are allowed to use internet-connected tablets inside the Discovery Centre panel room.',
    'Candidates receive their 12-page business case packet two days before the Discovery Centre.',
    'All candidates who attend the Discovery Centre receive a final job offer within 48 hours.',
    'External calculators may be used while preparing for the Discovery Centre case.',
    -- P7 (25..28)
    'Mekong Beverage moved 30% of promotional spend toward convenience-store cold-display activation.',
    'Rural distributor volumes fell sharply after Mekong Beverage reallocated its promotional spend.',
    'Consumers aged 35 to 50 doubled their repeat purchase frequency at convenience stores.',
    'Trial rates among consumers aged 18 to 26 rose substantially after the reallocation.',
    -- P8 (29..32)
    'vFood''s packaging postponement helped cut post-holiday clearance losses by more than 50%.',
    'vFood applied packaging postponement to every SKU in its entire product portfolio.',
    'vFood pre-packed all holiday gift sets six months ahead of retail purchase orders.',
    'vFood kept standard inner packs until confirmed retail purchase orders were received.',
    -- P9 (33..36)
    'At least seven of the ten District 7 pilot kiosks met the 260 monthly refill threshold in month three.',
    'All ten pilot kiosks in District 7 exceeded 260 monthly refills in month three.',
    'Pilot kiosks in Hanoi outperformed the District 7 pilot sites by 20%.',
    'A kiosk reaching 240 refills in month three qualifies automatically for scale-up funding.',
    -- P10 (37..40)
    'Vietnamese plant-based dairy exports meeting local content rules qualify for 0% ATIGA import duty in the Philippines.',
    'Mainstream retail distribution in Malaysia requires JAKIM Halal certification in addition to ATIGA compliance.',
    'The Philippines requires JAKIM Halal certification for all imported plant-based beverages.',
    'Vietnam has the highest retail price for plant-based dairy in Southeast Asia.'
  ];
  v_v_keys TEXT[] := ARRAY[
    'F','CS','T','CS',
    'T','CS','F','T',
    'T','F','CS','T',
    'T','F','CS','T',
    'F','T','CS','T',
    'F','T','CS','T',
    'T','F','CS','T',
    'T','CS','F','T',
    'T','F','CS','F',
    'T','T','CS','CS'
  ];

  -- Logical sequence / deduction helpers
  v_seq_a INT; v_seq_d INT; v_seq_step INT; v_seq_ans INT;
  v_sjt_idx INT;
  v_sjt_prompts TEXT[] := ARRAY[
    'Trước giờ họp duyệt ngân sách khuyến mãi 90 phút, bạn phát hiện sai công thức khiến ROI tăng ảo từ 13% lên 21%. Quản lý trực tiếp đang bận họp khách hàng. Bạn chọn xử lý nào?',
    'Nhà máy cảnh báo nếu đẩy lịch giao bao bì sớm theo yêu cầu Sales thì hao hụt vật tư tăng 7%, vượt trần chi phí Supply Chain. Bước tiếp theo hiệu quả nhất là gì?',
    'Giám sát kho lâu năm phản đối biểu mẫu quét mã mới của bạn vì cho rằng làm chậm ca xuất hàng cao điểm chiều. Bạn nên làm gì trước tiên?',
    'Lúc 16:00 thứ Sáu bạn nhận 3 việc: (1) Báo cáo đối thủ thứ Tư tuần sau; (2) Xe hàng đại lý lớn bị kẹt cảng vì thiếu chứng từ xuất kho; (3) Chỉnh màu biểu đồ nội bộ. Thứ tự ưu tiên đúng?',
    'Trong buổi thảo luận nhóm Assessment Centre, một thành viên nói rất nhanh và gạt bỏ ý kiến của một bạn trầm tính có dữ liệu chi phí rất xác đáng. Bạn xử lý thế nào?',
    'Một nhà cung cấp gửi báo giá thấp hơn 12% nhưng yêu cầu bỏ qua bước kiểm định chất lượng mẫu thử để kịp tiến độ ra mắt sản phẩm. Bạn phản hồi ra sao?',
    'Bạn được giao phân tích nguyên nhân sụt giảm doanh số miền Trung nhưng dữ liệu ERP thiếu mất 2 tuần gần nhất do lỗi đồng bộ. Hạn báo cáo còn 24 giờ. Bạn làm gì?',
    'Đồng nghiệp cùng khóa MT đề nghị dùng chung số liệu khảo sát nội bộ của phòng bạn cho dự án cá nhân bên ngoài công ty. Cách ứng xử đúng chuẩn mực là gì?'
  ];
  v_sjt_opts JSONB[] := ARRAY[
    '[{"id":"A","text":"Giữ nguyên slide cho kịp họp rồi lặng lẽ gửi bản sửa qua email sau."},{"id":"B","text":"Sửa ngay công thức về mức 13%, chuẩn bị kịch bản tối ưu chi phí và nhắn ngắn gọn báo rõ cho quản lý trực tiếp trước giờ họp."},{"id":"C","text":"Tự ý hủy lịch họp với Giám đốc Thương mại mà không báo quản lý."},{"id":"D","text":"Xóa dòng ROI khỏi slide để tránh bị hỏi."}]'::jsonb,
    '[{"id":"A","text":"Ép nhà máy chạy theo lịch Sales bằng mọi giá vì doanh số quan trọng nhất."},{"id":"B","text":"Tự ý lùi toàn bộ lịch giao hàng 2 tuần không cần trao đổi với Sales."},{"id":"C","text":"Phân tầng doanh số điểm bán để đề xuất giao cuốn chiếu (siêu thị trọng điểm trước, điểm thứ cấp sau 5 ngày) và họp nhanh 20 phút cùng Sales & Supply Chain chốt phương án."},{"id":"D","text":"Chuyển tiếp toàn bộ tranh cãi lên Tổng giám đốc tự quyết."}]'::jsonb,
    '[{"id":"A","text":"Báo ngay với Giám đốc Kho vận rằng nhân sự tuyến đầu chống đối đổi mới."},{"id":"B","text":"Xuống trực tiếp ca cao điểm quan sát thao tác thực tế cùng giám sát kho, đo điểm nghẽn và tinh chỉnh biểu mẫu giảm bước nhập thừa trước khi mở rộng."},{"id":"C","text":"Hủy luôn sáng kiến chuẩn hóa mã lô hàng để giữ hòa khí."},{"id":"D","text":"Gửi email nhấn mạnh đây là quy định bắt buộc từ trụ sở chính."}]'::jsonb,
    '[{"id":"A","text":"Làm (1) trước vì báo cáo chiến lược giúp ghi điểm với lãnh đạo cấp cao."},{"id":"B","text":"Làm (3) trước để dọn việc nhỏ cho gọn."},{"id":"C","text":"Xử lý ngay (2) cùng bộ phận chứng từ/kho để giải phóng xe hàng → chốt khung dữ liệu cho (1) → làm (3) sau cùng."},{"id":"D","text":"Từ chối việc (2) vì ngoài mô tả công việc MT."}]'::jsonb,
    '[{"id":"A","text":"Im lặng chờ hết giờ để tránh va chạm trong phòng đánh giá."},{"id":"B","text":"Ngắt lời gay gắt người nói nhiều và yêu cầu nhường quyền điều phối cho bạn."},{"id":"C","text":"Ghi nhận ý của bạn nói trước, sau đó chủ động mời bạn trầm tính chia sẻ số liệu chi phí và gắn trực tiếp vào bảng tiêu chí quyết định chung của nhóm."},{"id":"D","text":"Chuyển sang nói thật to để chứng minh vai trò lãnh đạo."}]'::jsonb,
    '[{"id":"A","text":"Đồng ý bỏ qua kiểm định mẫu để tiết kiệm 12% chi phí và kịp tiến độ."},{"id":"B","text":"Từ chối việc bỏ qua kiểm định chất lượng/tuân thủ, đề xuất rút ngắn quy trình duyệt song song với QA hoặc kích hoạt nhà cung cấp dự phòng đã đạt chuẩn."},{"id":"C","text":"Ký tạm hợp đồng rồi tự kiểm tra bằng mắt thường khi hàng về."},{"id":"D","text":"Không phản hồi và chờ nhà cung cấp tự liên hệ lại."}]'::jsonb,
    '[{"id":"A","text":"Tự ước lượng điền số liệu 2 tuần thiếu vào báo cáo mà không ghi chú giả định."},{"id":"B","text":"Báo hoãn họp vô thời hạn vì thiếu dữ liệu hoàn hảo."},{"id":"C","text":"Phối hợp IT kiểm tra thời điểm khôi phục ERP, đồng thời dùng dữ liệu POS/NPP hiện có để khoanh vùng xu hướng, ghi chú rõ giới hạn phạm vi dữ liệu và kế hoạch cập nhật."},{"id":"D","text":"Chỉ nộp báo cáo của miền Bắc thay thế."}]'::jsonb,
    '[{"id":"A","text":"Gửi ngay bộ dữ liệu nội bộ vì là bạn thân cùng khóa MT."},{"id":"B","text":"Lịch sự từ chối chia sẻ dữ liệu bảo mật của công ty, giải thích nguyên tắc bảo mật thông tin và gợi ý nguồn dữ liệu công khai thay thế."},{"id":"C","text":"Gửi bản dữ liệu nhưng xóa tên công ty khỏi tiêu đề file."},{"id":"D","text":"Báo cáo kỷ luật ngay lập tức mà không trao đổi trước với đồng nghiệp."}]'::jsonb
  ];
  v_sjt_keys TEXT[] := ARRAY['B','C','B','C','C','B','C','B'];
  v_sjt_expls TEXT[] := ARRAY[
    'Rubric minh họa SJT: Ưu tiên tuyệt đối tính chính trực dữ liệu (Data Integrity), chủ động mang kèm giải pháp và báo sớm cho quản lý trực tiếp.',
    'Rubric minh họa SJT: Kết nối đa phòng ban bằng dữ liệu phân tầng điểm bán để thiết kế phương án giao cuốn chiếu cân bằng thương mại và chi phí.',
    'Rubric minh họa SJT: Áp dụng tư duy Gemba — quan sát thực địa, lắng nghe điểm nghẽn vận hành và đồng thiết kế cải tiến cùng đội ngũ tuyến đầu.',
    'Rubric minh họa SJT: Phân loại chuẩn ma trận Khẩn cấp × Tác động khách hàng (giải phóng xe kẹt cảng ngay) mà vẫn giữ kỷ luật tiến độ cho báo cáo chiến lược.',
    'Rubric minh họa SJT: Lãnh đạo bao trùm (Inclusive Leadership) trong Group Discussion — tạo cấu trúc chung và khai thác tối đa dữ liệu từ mọi thành viên.',
    'Rubric minh họa SJT: Không đánh đổi an toàn/chất lượng và tuân thủ (Compliance) lấy chi phí hay tiến độ; chủ động tìm giải pháp quy trình song song cùng QA.',
    'Rubric minh họa SJT: Tư duy ra quyết định trong điều kiện bất định — dùng dữ liệu thay thế hợp lệ, minh bạch tuyệt đối giả định và phối hợp IT khôi phục nguồn gốc.',
    'Rubric minh họa SJT: Giữ vững kỷ luật bảo mật dữ liệu nội bộ doanh nghiệp một cách chuyên nghiệp, tôn trọng đồng nghiệp và gợi ý nguồn công khai hợp pháp.'
  ];
BEGIN
  FOR v_set_idx IN 1..200 LOOP
    IF v_set_idx <= 40 THEN
      v_set_cat := 'numerical';
      v_time_sec := 450;
    ELSIF v_set_idx <= 80 THEN
      v_set_cat := 'verbal';
      v_time_sec := 360;
    ELSIF v_set_idx <= 120 THEN
      v_set_cat := 'logical';
      v_time_sec := 360;
    ELSIF v_set_idx <= 160 THEN
      v_set_cat := 'sjt';
      v_time_sec := 420;
    ELSE
      v_set_cat := 'mixed_mock';
      v_time_sec := 480;
    END IF;

    v_diff := v_diffs[((v_set_idx - 1) % 3) + 1];
    v_domain := v_domains[((v_set_idx - 1) % array_length(v_domains, 1)) + 1];
    v_set_id := ('25000000-0000-4000-8000-' || lpad(v_set_idx::text, 12, '0'))::uuid;
    v_set_slug := 'aptitude-bank-' || lpad(v_set_idx::text, 3, '0') || '-' || replace(v_set_cat, '_', '-');

    v_set_title := CASE v_set_cat
      WHEN 'numerical' THEN format('[Đề #%s] Numerical Reasoning — %s (Đọc bảng & Tăng trưởng)', lpad(v_set_idx::text, 3, '0'), v_domain)
      WHEN 'verbal' THEN format('[Đề #%s] Verbal Reasoning (T/F/CS) — %s', lpad(v_set_idx::text, 3, '0'), v_domain)
      WHEN 'logical' THEN format('[Đề #%s] Logical & Deductive — %s (Quy luật & Ràng buộc)', lpad(v_set_idx::text, 3, '0'), v_domain)
      WHEN 'sjt' THEN format('[Đề #%s] Situational Judgement (SJT) — Tình huống MT %s', lpad(v_set_idx::text, 3, '0'), v_domain)
      ELSE format('[Đề #%s] Mixed Mock Online Assessment — Tổng hợp %s', lpad(v_set_idx::text, 3, '0'), v_domain)
    END;

    v_set_desc := format(
      'Bộ 5 câu hỏi tự soạn chuẩn vòng Online Assessment MT ngành %s (mức %s). Khóa đáp án hoàn toàn trong private_grading cho tới khi nộp bài.',
      v_domain, v_diff
    );
    v_prov := CASE WHEN v_set_cat = 'sjt' THEN 'Tình huống SJT tự soạn kèm Rubric minh họa' ELSE 'Câu hỏi luyện tập tự soạn (Authored Original Bank)' END;

    INSERT INTO public.question_sets (
      id, slug, title, category, description, time_limit_seconds, question_count, difficulty, provenance_label, published
    ) VALUES (
      v_set_id, v_set_slug, v_set_title, v_set_cat, v_set_desc, v_time_sec, 5, v_diff, v_prov, TRUE
    ) ON CONFLICT (id) DO NOTHING;

    -- Build a deterministic Financial Exhibit Table for this set (used by numerical & mixed_mock)
    v_gt24 := 300 + ((v_set_idx * 17) % 300);
    v_mt24 := 180 + ((v_set_idx * 13) % 220);
    v_ec24 := 90 + ((v_set_idx * 11) % 130);
    v_gt25 := v_gt24 + 15 + ((v_set_idx * 7) % 55);
    v_mt25 := v_mt24 + 25 + ((v_set_idx * 9) % 75);
    v_ec25 := v_ec24 + 20 + ((v_set_idx * 13) % 65);
    v_tot24 := v_gt24 + v_mt24 + v_ec24;
    v_tot25 := v_gt25 + v_mt25 + v_ec25;
    v_gm_gt24 := 30.0 + (v_set_idx % 6);
    v_gm_gt25 := v_gm_gt24 - 0.5;
    v_gm_mt24 := 35.0 + (v_set_idx % 5);
    v_gm_mt25 := v_gm_mt24 + 1.0;
    v_gm_ec24 := 38.0 + (v_set_idx % 6);
    v_gm_ec25 := v_gm_ec24 + 1.5;

    v_exhibit := jsonb_build_object(
      'caption', format('Kết quả doanh thu thuần & biên gộp ngành %s (Đơn vị: Tỷ VND)', v_domain),
      'headers', jsonb_build_array('Kênh phân phối', 'DT 2024', 'DT 2025', 'Biên gộp 2024', 'Biên gộp 2025'),
      'rows', jsonb_build_array(
        jsonb_build_array('General Trade (GT)', v_gt24::text, v_gt25::text, v_gm_gt24::text || '%', v_gm_gt25::text || '%'),
        jsonb_build_array('Modern Trade (MT)', v_mt24::text, v_mt25::text, v_gm_mt24::text || '%', v_gm_mt25::text || '%'),
        jsonb_build_array('E-commerce / Digital', v_ec24::text, v_ec25::text, v_gm_ec24::text || '%', v_gm_ec25::text || '%')
      )
    );

    FOR v_q_ord IN 1..5 LOOP
      v_q_id := ('26000000-0000-4000-8000-' || lpad((((v_set_idx - 1) * 5) + v_q_ord)::text, 12, '0'))::uuid;
      v_is_sjt := FALSE;

      IF v_set_cat = 'mixed_mock' THEN
        v_q_type := CASE v_q_ord WHEN 1 THEN 'numerical' WHEN 2 THEN 'numerical' WHEN 3 THEN 'verbal' WHEN 4 THEN 'logical' ELSE 'sjt' END;
      ELSE
        v_q_type := v_set_cat;
      END IF;

      IF v_q_type = 'numerical' THEN
        v_correct_slot := (((v_set_idx + v_q_ord) % 4) + 1);
        v_correct_letter := v_letters[v_correct_slot];

        IF v_q_ord = 1 THEN
          v_skill := 'Tăng trưởng doanh thu tổng (YoY %)';
          v_ans_num := ROUND(((v_tot25 - v_tot24)::numeric / v_tot24::numeric) * 100, 1);
          v_prompt := format('Dựa vào bảng số liệu ngành %s, tổng doanh thu thuần năm 2025 của cả 3 kênh tăng bao nhiêu phần trăm so với năm 2024 (làm tròn 1 chữ số thập phân)?', v_domain);
          v_opt_vals := ARRAY[
            ROUND(v_ans_num - 2.4, 1)::text || '%',
            ROUND(v_ans_num + 1.8, 1)::text || '%',
            ROUND(v_ans_num + 3.7, 1)::text || '%',
            ROUND(v_ans_num - 4.1, 1)::text || '%'
          ];
          v_opt_vals[v_correct_slot] := v_ans_num::text || '%';
          v_expl := format('Tổng DT 2024 = %s + %s + %s = %s tỷ. Tổng DT 2025 = %s + %s + %s = %s tỷ. Tốc độ tăng trưởng = (%s - %s) / %s = %s%%.', v_gt24, v_mt24, v_ec24, v_tot24, v_gt25, v_mt25, v_ec25, v_tot25, v_tot25, v_tot24, v_tot24, v_ans_num);
        ELSIF v_q_ord = 2 THEN
          v_skill := 'Lợi nhuận gộp tuyệt đối theo kênh';
          v_ans_num := ROUND((v_mt25 * v_gm_mt25 / 100.0) - (v_mt24 * v_gm_mt24 / 100.0), 2);
          v_prompt := 'Từ bảng số liệu trên, lợi nhuận gộp tuyệt đối (tỷ đồng) của kênh Modern Trade (MT) năm 2025 tăng thêm bao nhiêu tỷ đồng so với năm 2024?';
          v_opt_vals := ARRAY[
            ROUND(v_ans_num - 4.25, 2)::text || ' tỷ đồng',
            ROUND(v_ans_num + 3.60, 2)::text || ' tỷ đồng',
            ROUND(v_ans_num + 7.40, 2)::text || ' tỷ đồng',
            ROUND(GREATEST(1.5, v_ans_num - 7.80), 2)::text || ' tỷ đồng'
          ];
          v_opt_vals[v_correct_slot] := v_ans_num::text || ' tỷ đồng';
          v_expl := format('LN gộp MT 2024 = %s × %s%% = %s tỷ. LN gộp MT 2025 = %s × %s%% = %s tỷ. Mức tăng = %s tỷ đồng.', v_mt24, v_gm_mt24, ROUND(v_mt24 * v_gm_mt24 / 100.0, 2), v_mt25, v_gm_mt25, ROUND(v_mt25 * v_gm_mt25 / 100.0, 2), v_ans_num);
        ELSIF v_q_ord = 3 THEN
          v_skill := 'Ước tính quy mô thị trường từ thị phần';
          v_share_pct := 12.0 + ((v_set_idx % 9) * 1.5);
          v_mkt_size := ROUND(v_tot25 / (v_share_pct / 100.0));
          v_prompt := format('Nếu tổng doanh thu năm 2025 của cả 3 kênh (%s tỷ đồng) tương ứng với %s%% thị phần toàn ngành, quy mô toàn ngành năm 2025 gần nhất với giá trị nào?', v_tot25, v_share_pct);
          v_opt_vals := ARRAY[
            (v_mkt_size - 380)::text || ' tỷ đồng',
            (v_mkt_size + 420)::text || ' tỷ đồng',
            (v_mkt_size + 850)::text || ' tỷ đồng',
            GREATEST(500, v_mkt_size - 760)::text || ' tỷ đồng'
          ];
          v_opt_vals[v_correct_slot] := v_mkt_size::text || ' tỷ đồng';
          v_expl := format('Quy mô toàn ngành = Tổng doanh thu / Thị phần = %s / (%s / 100) ≈ %s tỷ đồng.', v_tot25, v_share_pct, v_mkt_size);
        ELSIF v_q_ord = 4 THEN
          v_skill := 'Biến động tỷ trọng (Điểm phần trăm)';
          v_pp_diff := ROUND(((v_ec25::numeric / v_tot25::numeric) - (v_ec24::numeric / v_tot24::numeric)) * 100, 2);
          v_prompt := 'Tỷ trọng đóng góp doanh thu của kênh E-commerce / Digital trong tổng doanh thu năm 2025 đã thay đổi bao nhiêu điểm phần trăm (percentage points) so với năm 2024?';
          v_opt_vals := ARRAY[
            ROUND(v_pp_diff - 1.35, 2)::text || ' điểm %',
            ROUND(v_pp_diff + 1.45, 2)::text || ' điểm %',
            ROUND(v_pp_diff + 2.90, 2)::text || ' điểm %',
            ROUND(v_pp_diff - 2.60, 2)::text || ' điểm %'
          ];
          v_opt_vals[v_correct_slot] := v_pp_diff::text || ' điểm %';
          v_expl := format('Tỷ trọng E-commerce 2024 = %s/%s = %s%%. Năm 2025 = %s/%s = %s%%. Chênh lệch = %s điểm phần trăm.', v_ec24, v_tot24, ROUND((v_ec24::numeric / v_tot24::numeric) * 100, 2), v_ec25, v_tot25, ROUND((v_ec25::numeric / v_tot25::numeric) * 100, 2), v_pp_diff);
        ELSE
          v_skill := 'Dự phóng lợi nhuận gộp năm kế tiếp';
          v_proj_gp := ROUND((v_ec25 * 1.20) * (v_gm_ec25 / 100.0), 2);
          v_prompt := format('Năm 2026, mục tiêu kênh E-commerce / Digital tăng trưởng doanh thu +20%% so với năm 2025 và giữ nguyên biên gộp %s%%. Lợi nhuận gộp dự kiến năm 2026 gần nhất với giá trị nào?', v_gm_ec25);
          v_opt_vals := ARRAY[
            ROUND(v_proj_gp - 6.40, 2)::text || ' tỷ đồng',
            ROUND(v_proj_gp + 5.80, 2)::text || ' tỷ đồng',
            ROUND(v_proj_gp + 11.20, 2)::text || ' tỷ đồng',
            ROUND(GREATEST(5.0, v_proj_gp - 12.10), 2)::text || ' tỷ đồng'
          ];
          v_opt_vals[v_correct_slot] := v_proj_gp::text || ' tỷ đồng';
          v_expl := format('DT dự kiến 2026 = %s × 1,20 = %s tỷ. Lợi nhuận gộp 2026 = %s × %s%% = %s tỷ đồng.', v_ec25, ROUND(v_ec25 * 1.20, 2), ROUND(v_ec25 * 1.20, 2), v_gm_ec25, v_proj_gp);
        END IF;

        v_opts := jsonb_build_array(
          jsonb_build_object('id', 'A', 'text', v_opt_vals[1]),
          jsonb_build_object('id', 'B', 'text', v_opt_vals[2]),
          jsonb_build_object('id', 'C', 'text', v_opt_vals[3]),
          jsonb_build_object('id', 'D', 'text', v_opt_vals[4])
        );

        INSERT INTO public.questions (id, question_set_id, ordinal, skill_tag, prompt_text, exhibit_table, options)
        VALUES (v_q_id, v_set_id, v_q_ord, v_skill, v_prompt, v_exhibit, v_opts)
        ON CONFLICT (id) DO NOTHING;

        INSERT INTO private_grading.question_answer_keys (question_id, correct_option_id, explanation_text, is_illustrative_sjt)
        VALUES (v_q_id, v_correct_letter, v_expl, FALSE)
        ON CONFLICT (question_id) DO NOTHING;

      ELSIF v_q_type = 'verbal' THEN
        DECLARE
          v_p_idx INT := (((v_set_idx + v_q_ord - 2) % 10) + 1);
          v_stmt_offset INT := (((v_set_idx * 3 + v_q_ord) % 4) + 1);
          v_flat_idx INT := ((v_p_idx - 1) * 4) + v_stmt_offset;
        BEGIN
          v_skill := 'Verbal Inference — True / False / Cannot Say';
          v_prompt := format('Passage: "%s" — Statement: %s', v_v_passages[v_p_idx], v_v_stmts[v_flat_idx]);
          v_correct_letter := v_v_keys[v_flat_idx];
          v_opts := '[{"id":"T","text":"True"},{"id":"F","text":"False"},{"id":"CS","text":"Cannot Say"}]'::jsonb;
          v_expl := CASE v_correct_letter
            WHEN 'T' THEN 'Đáp án True: Mệnh đề được suy ra trực tiếp và chắc chắn 100% từ dữ kiện câu chữ trong đoạn văn, không cần giả định bên ngoài.'
            WHEN 'F' THEN 'Đáp án False: Mệnh đề mâu thuẫn trực tiếp với ít nhất một dữ kiện số liệu hoặc điều kiện đã khẳng định rõ trong đoạn văn.'
            ELSE 'Đáp án Cannot Say: Đoạn văn không cung cấp thông tin về nhóm/phạm vi/khu vực mà mệnh đề đề cập, nên không thể kết luận đúng hay sai.'
          END;

          INSERT INTO public.questions (id, question_set_id, ordinal, skill_tag, prompt_text, exhibit_table, options)
          VALUES (v_q_id, v_set_id, v_q_ord, v_skill, v_prompt, NULL, v_opts)
          ON CONFLICT (id) DO NOTHING;

          INSERT INTO private_grading.question_answer_keys (question_id, correct_option_id, explanation_text, is_illustrative_sjt)
          VALUES (v_q_id, v_correct_letter, v_expl, FALSE)
          ON CONFLICT (question_id) DO NOTHING;
        END;

      ELSIF v_q_type = 'logical' THEN
        v_correct_slot := (((v_set_idx * 2 + v_q_ord) % 4) + 1);
        v_correct_letter := v_letters[v_correct_slot];

        IF v_q_ord IN (1, 4) THEN
          v_skill := 'Quy luật dãy số hai tầng';
          v_seq_a := 4 + ((v_set_idx * 3 + v_q_ord) % 15);
          v_seq_d := 3 + ((v_set_idx + v_q_ord) % 6);
          v_seq_step := 2 + ((v_set_idx % 5));
          -- Terms: t1=a, t2=a+d, t3=t2+(d+s), t4=t3+(d+2s), t5=t4+(d+3s), ans=t5+(d+4s)
          v_seq_ans := v_seq_a + (5 * v_seq_d) + (10 * v_seq_step);
          v_prompt := format(
            'Tìm số tiếp theo trong dãy chỉ số vận hành: %s, %s, %s, %s, %s, ?',
            v_seq_a,
            v_seq_a + v_seq_d,
            v_seq_a + 2 * v_seq_d + v_seq_step,
            v_seq_a + 3 * v_seq_d + 3 * v_seq_step,
            v_seq_a + 4 * v_seq_d + 6 * v_seq_step
          );
          v_opt_vals := ARRAY[
            (v_seq_ans - v_seq_step)::text,
            (v_seq_ans + v_seq_step)::text,
            (v_seq_ans + 2 * v_seq_step)::text,
            (v_seq_ans - 2 * v_seq_step)::text
          ];
          v_opt_vals[v_correct_slot] := v_seq_ans::text;
          v_expl := format('Hiệu số giữa các số hạng liên tiếp tăng đều thêm +%s mỗi bước (+%s, +%s, +%s, +%s → bước tiếp theo cộng +%s): %s + %s = %s.',
            v_seq_step, v_seq_d, v_seq_d + v_seq_step, v_seq_d + 2*v_seq_step, v_seq_d + 3*v_seq_step, v_seq_d + 4*v_seq_step,
            v_seq_a + 4*v_seq_d + 6*v_seq_step, v_seq_d + 4*v_seq_step, v_seq_ans);
        ELSIF v_q_ord IN (2, 5) THEN
          v_skill := 'Biến thiên phép toán luân phiên';
          v_seq_a := 4 + (v_set_idx % 8);
          v_seq_d := 2 + (v_set_idx % 5);
          -- Pattern: *2 then +d: x1=a, x2=2a, x3=2a+d, x4=4a+2d, x5=4a+3d, ans=8a+6d
          v_seq_ans := 8 * v_seq_a + 6 * v_seq_d;
          v_prompt := format(
            'Tìm giá trị còn thiếu trong chuỗi biến thiên: %s → %s → %s → %s → %s → ?',
            v_seq_a, 2 * v_seq_a, 2 * v_seq_a + v_seq_d, 4 * v_seq_a + 2 * v_seq_d, 4 * v_seq_a + 3 * v_seq_d
          );
          v_opt_vals := ARRAY[
            (v_seq_ans - 4)::text,
            (v_seq_ans + 4)::text,
            (v_seq_ans + v_seq_d)::text,
            (v_seq_ans - v_seq_d - 2)::text
          ];
          v_opt_vals[v_correct_slot] := v_seq_ans::text;
          v_expl := format('Quy luật luân phiên nhân 2 rồi cộng %s: (%s × 2 = %s; +%s = %s; × 2 = %s; +%s = %s; tiếp theo %s × 2 = %s).',
            v_seq_d, v_seq_a, 2*v_seq_a, v_seq_d, 2*v_seq_a+v_seq_d, 4*v_seq_a+2*v_seq_d, v_seq_d, 4*v_seq_a+3*v_seq_d, 4*v_seq_a+3*v_seq_d, v_seq_ans);
        ELSE
          v_skill := 'Suy luận phản đảo (Modus Tollens)';
          v_prompt := format(
            'Quy định kiểm soát vận hành ngành %s nêu: "Nếu tỷ lệ lỗi vượt ngưỡng %s%%, hệ thống tự động khóa lô hàng. Nếu hệ thống khóa lô hàng, email cảnh báo khẩn sẽ gửi tới quản lý trong 15 phút." Ca sáng nay không có email cảnh báo khẩn nào được gửi trong 15 phút. Kết luận nào chắc chắn đúng?',
            v_domain, (2 + (v_set_idx % 6))::text
          );
          v_opt_vals := ARRAY[
            format('Tỷ lệ lỗi đúng bằng %s,0%%', (2 + (v_set_idx % 6))::text),
            'Quản lý ca sáng đã tắt thông báo email',
            'Hệ thống kiểm định chưa khởi động trong ca sáng',
            'Tỷ lệ lỗi tăng gấp đôi so với tuần trước'
          ];
          v_opt_vals[v_correct_slot] := format('Tỷ lệ lỗi không vượt ngưỡng %s%%', (2 + (v_set_idx % 6))::text);
          v_expl := 'Áp dụng quy tắc phản đảo (Modus Tollens): P ⇒ Q ⇒ R. Vì không có R (không có email cảnh báo) ⇒ không có Q (không khóa lô) ⇒ không có P (tỷ lệ lỗi không vượt ngưỡng).';
        END IF;

        v_opts := jsonb_build_array(
          jsonb_build_object('id', 'A', 'text', v_opt_vals[1]),
          jsonb_build_object('id', 'B', 'text', v_opt_vals[2]),
          jsonb_build_object('id', 'C', 'text', v_opt_vals[3]),
          jsonb_build_object('id', 'D', 'text', v_opt_vals[4])
        );

        INSERT INTO public.questions (id, question_set_id, ordinal, skill_tag, prompt_text, exhibit_table, options)
        VALUES (v_q_id, v_set_id, v_q_ord, v_skill, v_prompt, NULL, v_opts)
        ON CONFLICT (id) DO NOTHING;

        INSERT INTO private_grading.question_answer_keys (question_id, correct_option_id, explanation_text, is_illustrative_sjt)
        VALUES (v_q_id, v_correct_letter, v_expl, FALSE)
        ON CONFLICT (question_id) DO NOTHING;

      ELSE
        -- SJT
        v_is_sjt := TRUE;
        v_sjt_idx := (((v_set_idx + v_q_ord - 2) % array_length(v_sjt_prompts, 1)) + 1);
        v_skill := 'Situational Judgement — ' || v_domain;
        v_prompt := format('[Bối cảnh %s] %s', v_domain, v_sjt_prompts[v_sjt_idx]);
        v_opts := v_sjt_opts[v_sjt_idx];
        v_correct_letter := v_sjt_keys[v_sjt_idx];
        v_expl := v_sjt_expls[v_sjt_idx];

        INSERT INTO public.questions (id, question_set_id, ordinal, skill_tag, prompt_text, exhibit_table, options)
        VALUES (v_q_id, v_set_id, v_q_ord, v_skill, v_prompt, NULL, v_opts)
        ON CONFLICT (id) DO NOTHING;

        INSERT INTO private_grading.question_answer_keys (question_id, correct_option_id, explanation_text, is_illustrative_sjt)
        VALUES (v_q_id, v_correct_letter, v_expl, TRUE)
        ON CONFLICT (question_id) DO NOTHING;
      END IF;
    END LOOP;
  END LOOP;
END
$$;
