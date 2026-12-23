'use client';

import React, { useMemo, useState } from 'react';
import {
  BarChart3,
  Box,
  Calculator,
  Gamepad2,
  Image as ImageIcon,
  RotateCcw,
  Search,
  Sliders,
} from 'lucide-react';
import { Badge, Button, Panel } from '@/components/ui';
import { LatexFormula } from '@/components/latex-formula';
import { MtStrategyGame } from '@/components/mt-strategy-game';
import { Webgl3DViewer, type WebglSceneMode } from '@/components/webgl-3d-viewer';

type VisualLabTab = '3d-webgl' | 'game' | 'latex' | 'studio';

interface FormulaItem {
  id: string;
  group:
    | 'P&L & Profitability'
    | 'FMCG & Commercial'
    | 'E-commerce & Product'
    | 'Supply Chain'
    | 'Banking & FinTech';
  name: string;
  tex: string;
  variables: string;
  example: string;
  unit: string;
  trap: string;
}

const INDUSTRIES = [
  'FMCG — Đồ uống đóng chai', 'FMCG — Sữa & Dinh dưỡng', 'FMCG — Chăm sóc nhà cửa', 'FMCG — Hóa mỹ phẩm',
  'FMCG — Thực phẩm đóng gói', 'Bán lẻ — Minimart Proximity', 'Bán lẻ — Cửa hàng tiện lợi (CVS)',
  'Bán lẻ — Chuỗi nhà thuốc', 'TMĐT — Sàn E-commerce', 'TMĐT — Livestream Shoppertainment',
  'Ngân hàng số (Digital Banking)', 'FinTech — Ví điện tử & BNPL', 'Logistics — Chuỗi lạnh (Cold-Chain)',
  'Logistics — Giao nhận chặng cuối', 'Chuỗi F&B & Cà phê', 'Dược phẩm OTC', 'Viễn thông & Dịch vụ số',
  'Năng lượng mặt trời áp mái', 'Xe điện & Di chuyển đô thị', 'Bao bì tuần hoàn & Refill',
  'EdTech & Đào tạo trực tuyến', 'B2B SaaS doanh nghiệp', 'Hàng gia dụng thông minh', 'Thời trang bán lẻ đa kênh', 'Nông nghiệp công nghệ cao',
] as const;

const SCENARIOS = [
  'Tăng trưởng chuẩn (Baseline)', 'Mở rộng kênh Modern Trade', 'Tối ưu chiết khấu Trade Spend',
  'Khủng hoảng hao hụt tươi sống', 'Tăng giá nguyên liệu COGS +10%', 'Ra mắt SKU cao cấp (Premium)',
  'Đẩy mạnh Livestream TikTok Shop', 'Tối ưu tồn kho cao điểm Tết', 'Mở rộng thị trường ASEAN',
  'Chiến dịch kích hoạt Gen Z tại CVS', 'Cắt giảm SKU đuôi dài nhóm C', 'Triển khai Packaging Postponement',
  'Thí điểm gói thành viên trả phí', 'Xử lý rớt phễu OTP trên Android', 'Tăng tốc chuyển đổi Shopee Mall',
  'Mở kênh Horeca Hybrid', 'Kiểm soát nợ xấu BNPL < 2.5%', 'Tối ưu chi phí thuê mặt bằng',
  'Chuyển đổi O2O Micro-Fulfillment', 'Tái cấu trúc biên EBIT +3 điểm %',
] as const;

const FORMULAS: FormulaItem[] = [
  {
    id: 'f1',
    group: 'P&L & Profitability',
    name: 'Doanh thu thuần (Net Revenue)',
    tex: String.raw`\text{Net Revenue} = Q \times P_{\text{list}} \times (1 - d_{\text{trade}})`,
    variables: 'Q: Sản lượng tiêu thụ; P_list: Giá bán niêm yết; d_trade: Tỷ lệ chiết khấu thương mại & hoàn trả.',
    example: 'Bán 20 triệu chai × 12.000đ, chiết khấu MT 12% ⇒ Net Revenue = 240 × 0,88 = 211,2 tỷ VND.',
    unit: 'VND / kỳ',
    trap: 'Nhầm Gross Sales (chưa trừ Trade Spend/Rebate) với Net Revenue làm phóng đại biên lợi nhuận.',
  },
  {
    id: 'f2',
    group: 'P&L & Profitability',
    name: 'Biên lợi nhuận gộp (Gross Margin %)',
    tex: String.raw`\text{GM\%} = \frac{\text{Net Revenue} - \text{COGS}}{\text{Net Revenue}} \times 100\%`,
    variables: 'Net Revenue: Doanh thu thuần; COGS: Giá vốn hàng bán trực tiếp.',
    example: 'Net Revenue = 920 tỷ, COGS = 533,6 tỷ ⇒ GM% = (920 − 533,6) / 920 = 42,0%.',
    unit: '%',
    trap: 'Chia nhầm cho COGS (ra tỷ lệ Markup) thay vì chia cho Net Revenue.',
  },
  {
    id: 'f3',
    group: 'P&L & Profitability',
    name: 'Lãi đóng góp đơn vị (Unit Contribution)',
    tex: String.raw`CM_u = P_{\text{net}} - VC_u`,
    variables: 'P_net: Giá bán thuần mỗi đơn vị; VC_u: Biến phí đơn vị (nguyên liệu, bao bì, hoa hồng, giao hàng).',
    example: 'Giá thuần 45.000đ/đv, biến phí 26.000đ/đv ⇒ CM_u = 19.000đ/đv.',
    unit: 'VND / đơn vị',
    trap: 'Đưa định phí thuê mặt bằng hoặc khấu hao nhà máy vào biến phí đơn vị.',
  },
  {
    id: 'f4',
    group: 'P&L & Profitability',
    name: 'Sản lượng hòa vốn (Breakeven Volume)',
    tex: String.raw`Q_{\text{BE}} = \frac{\text{Fixed Costs}}{P_{\text{net}} - VC_u} = \frac{FC}{CM_u}`,
    variables: 'FC: Tổng định phí trong kỳ; CM_u: Lãi đóng góp mỗi đơn vị.',
    example: 'Định phí mở kho 12 tỷ, lãi đóng góp 19.000đ/đv ⇒ Q_BE = 12.000.000.000 / 19.000 ≈ 631.579 đơn vị.',
    unit: 'Đơn vị',
    trap: 'Quên đồng bộ đơn vị thời gian (lấy định phí cả năm chia cho lãi đóng góp theo tháng).',
  },
  {
    id: 'f5',
    group: 'P&L & Profitability',
    name: 'Biên lợi nhuận hoạt động (EBIT Margin)',
    tex: String.raw`\text{EBIT\%} = \frac{\text{Net Revenue} - \text{COGS} - \text{OPEX}}{\text{Net Revenue}} \times 100\%`,
    variables: 'OPEX: Chi phí bán hàng, marketing & quản lý doanh nghiệp (SG&A).',
    example: 'DT thuần 920 tỷ, EBIT = 110,4 tỷ ⇒ EBIT% = 12,0%.',
    unit: '%',
    trap: 'Nhầm thay đổi phần trăm tương đối (%) với điểm phần trăm (pp / bps).',
  },
  {
    id: 'f6',
    group: 'P&L & Profitability',
    name: 'Điểm phần trăm (Percentage Points & bps)',
    tex: String.raw`\Delta_{\text{pp}} = r_{\text{new}} - r_{\text{old}}, \quad 1\text{ pp} = 100\text{ bps}`,
    variables: 'r_new, r_old: Tỷ lệ phần trăm kỳ mới và kỳ cũ; bps: Điểm cơ bản (basis points).',
    example: 'Biên EBIT tăng từ 12% lên 15% là tăng +3 pp (+300 bps), tương đương mức tăng tương đối +25%.',
    unit: 'pp / bps',
    trap: 'Nói "tăng 3%" khi thực tế muốn diễn đạt "tăng 3 điểm phần trăm".',
  },
  {
    id: 'f7',
    group: 'P&L & Profitability',
    name: 'Thời gian hoàn vốn (Payback Period)',
    tex: String.raw`\text{Payback} = \frac{\text{CAPEX}_0}{\text{Monthly Net Cash Flow}}`,
    variables: 'CAPEX_0: Tổng vốn đầu tư ban đầu; Monthly Net Cash Flow: Dòng tiền thuần tạo ra hàng tháng.',
    example: 'CAPEX mở 1 cửa hàng = 1,8 tỷ, dòng tiền ròng 120 triệu/tháng ⇒ Hoàn vốn sau 15 tháng.',
    unit: 'Tháng / Năm',
    trap: 'Quên trừ OPEX duy trì hàng tháng hoặc bỏ qua chi phí vốn lưu động ban đầu.',
  },
  {
    id: 'f8',
    group: 'P&L & Profitability',
    name: 'Tăng trưởng kép hàng năm (CAGR)',
    tex: String.raw`\text{CAGR} = \left(\frac{V_{\text{end}}}{V_{\text{start}}}\right)^{\frac{1}{n}} - 1`,
    variables: 'V_start, V_end: Giá trị năm đầu và năm cuối; n: Số khoảng năm tăng trưởng.',
    example: 'Doanh thu tăng từ 500 tỷ lên 864 tỷ sau 3 năm ⇒ CAGR = (864/500)^(1/3) − 1 = 20,0%/năm.',
    unit: '% / năm',
    trap: 'Lấy tổng % tăng trưởng (72,8%) chia đều cho 3 năm (ra 24,3% — sai) thay vì lấy căn bậc n.',
  },
  {
    id: 'f9',
    group: 'FMCG & Commercial',
    name: 'Quy mô toàn thị trường (Market Size)',
    tex: String.raw`\text{Market Size} = \frac{\text{Brand Revenue}}{\text{Market Share (\%)} }`,
    variables: 'Brand Revenue: Doanh thu của thương hiệu; Market Share: Thị phần của thương hiệu.',
    example: 'Thương hiệu đạt 450 tỷ với 18% thị phần ⇒ Tổng quy mô ngành = 450 / 0,18 = 2.500 tỷ VND.',
    unit: 'Tỷ VND',
    trap: 'Nhân thay vì chia khi suy ngược từ doanh thu thương hiệu ra tổng quy mô ngành.',
  },
  {
    id: 'f10',
    group: 'FMCG & Commercial',
    name: 'Phương trình Tăng trưởng FMCG (4 Đòn bẩy)',
    tex: String.raw`\text{Rev} = N_{\text{HH}} \times \text{Pen} \times \text{Freq} \times \text{Basket}`,
    variables: 'N_HH: Tổng số hộ dân; Pen: Độ phủ hộ mua; Freq: Tần suất mua/năm; Basket: Giá trị mỗi lần mua.',
    example: '25 triệu hộ × 40% × 6 lần/năm × 65.000đ = 3.900 tỷ VND/năm.',
    unit: 'VND / năm',
    trap: 'Bỏ sót hiệu ứng Cannibalization (ăn mòn SKU cũ) khi tung SKU mới.',
  },
  {
    id: 'f11',
    group: 'FMCG & Commercial',
    name: 'Tỷ lệ hiện diện trên kệ (OSA)',
    tex: String.raw`\text{OSA\%} = \frac{\text{Stores In-Stock on Shelf}}{\text{Total Listed Stores}} \times 100\%`,
    variables: 'Tỷ lệ điểm bán niêm yết thực sự còn hàng trưng bày sẵn trên kệ tại thời điểm kiểm tra.',
    example: '890 / 1.000 cửa hàng có sẵn hàng trên kệ ⇒ OSA = 89,0% (thấp hơn chuẩn 95% của FMCG).',
    unit: '%',
    trap: 'Kho nhà phân phối còn hàng nhưng kệ siêu thị hết hàng vẫn bị tính là đứt hàng (OOS).',
  },
  {
    id: 'f12',
    group: 'FMCG & Commercial',
    name: 'Hiệu quả Khuyến mãi Thương mại (Promo ROI)',
    tex: String.raw`\text{Promo ROI} = \frac{\Delta \text{Gross Profit} - \text{Promo Cost}}{\text{Promo Cost}} \times 100\%`,
    variables: 'ΔGross Profit: Lãi gộp tăng thêm từ sản lượng gia tăng (Incremental Volume); Promo Cost: Tổng chi phí CTKM.',
    example: 'Lãi gộp tăng thêm 4,2 tỷ, chi phí khuyến mãi 3,0 tỷ ⇒ Promo ROI = (4,2 − 3,0)/3,0 = +40%.',
    unit: '%',
    trap: 'Tính trên tổng Doanh thu tăng thêm thay vì Lãi gộp tăng thêm sau khi trừ sản lượng bán nền (Baseline).',
  },
  {
    id: 'f13',
    group: 'FMCG & Commercial',
    name: 'Tăng trưởng Cửa hàng cũ (SSSG)',
    tex: String.raw`\text{SSSG\%} = \frac{\text{Rev}_{\ge 12\text{m}, t} - \text{Rev}_{\ge 12\text{m}, t-1}}{\text{Rev}_{\ge 12\text{m}, t-1}} \times 100\%`,
    variables: 'Chỉ tính trên nhóm cửa hàng đã hoạt động tối thiểu 12 tháng liên tục ở cả 2 kỳ so sánh.',
    example: 'Nhóm 200 cửa hàng cũ tăng từ 1.200 tỷ lên 1.296 tỷ ⇒ SSSG = +8,0%.',
    unit: '%',
    trap: 'Gộp doanh thu từ cửa hàng mới mở làm che giấu sự suy giảm của cửa hàng hiện hữu.',
  },
  {
    id: 'f14',
    group: 'FMCG & Commercial',
    name: 'Năng suất Diện tích Bán lẻ (Sales per m²)',
    tex: String.raw`\text{Sales / m}^2 = \frac{\text{Store Net Revenue}}{\text{Net Selling Area (m}^2\text{)}}`,
    variables: 'Đo hiệu quả khai thác không gian trưng bày tại chuỗi bán lẻ, minimart và CVS.',
    example: 'Cửa hàng 120 m² đạt doanh thu 1,8 tỷ/tháng ⇒ 15 triệu VND / m² / tháng.',
    unit: 'VND / m²',
    trap: 'So sánh trực tiếp đại siêu thị (Hypermarket) với CVS mà không chuẩn hóa diện tích và cấu trúc SKU.',
  },
  {
    id: 'f15',
    group: 'FMCG & Commercial',
    name: 'Tỷ lệ Ăn mòn Nội bộ (Cannibalization Rate)',
    tex: String.raw`\text{Cannib\%} = \frac{\Delta Q_{\text{lost, existing}}}{Q_{\text{new SKU}}} \times 100\%`,
    variables: 'ΔQ_lost: Sản lượng sụt giảm của SKU hiện hữu; Q_new: Sản lượng bán ra của SKU mới.',
    example: 'SKU mới bán 100k thùng nhưng làm SKU cũ giảm 28k thùng ⇒ Cannibalization = 28%.',
    unit: '%',
    trap: 'Không kiểm tra xem SKU mới có biên lợi nhuận gộp cao hơn hay thấp hơn SKU bị ăn mòn.',
  },
  {
    id: 'f16',
    group: 'E-commerce & Product',
    name: 'Chuyển đổi Phễu Liên tiếp (End-to-End CVR)',
    tex: String.raw`\text{CVR}_{\text{E2E}} = \prod_{i=1}^{k} p_i = p_1 \times p_2 \times p_3`,
    variables: 'p_1, p_2, p_3: Xác suất chuyển đổi có điều kiện tại từng bước phễu (Xem → Giỏ → Thanh toán).',
    example: 'p1 = 76%, p2 = 80%, p3 = 55% ⇒ CVR_E2E = 0,76 × 0,80 × 0,55 = 33,4%.',
    unit: '%',
    trap: 'Cộng trung bình các bước thay vì nhân xác suất điều kiện liên tiếp.',
  },
  {
    id: 'f17',
    group: 'E-commerce & Product',
    name: 'Giá trị Đơn hàng Trung bình (AOV)',
    tex: String.raw`\text{AOV} = \frac{\text{Total Net GMV}}{\text{Completed Orders}}`,
    variables: 'Total Net GMV: Tổng giá trị hàng hóa thành công; Completed Orders: Số đơn hoàn tất giao nhận.',
    example: 'GMV ròng 42 tỷ từ 150.000 đơn thành công ⇒ AOV = 280.000đ/đơn.',
    unit: 'VND / đơn',
    trap: 'Tính cả đơn hủy/hoàn COD vào mẫu số hoặc tử số không đồng nhất.',
  },
  {
    id: 'f18',
    group: 'E-commerce & Product',
    name: 'Tỷ suất Doanh thu Quảng cáo (ROAS)',
    tex: String.raw`\text{ROAS} = \frac{\text{Attributed Ad Revenue}}{\text{Ad Spend}}, \quad \text{ROAS}_{\text{BE}} = \frac{1}{\text{GM\%}}`,
    variables: 'ROAS_BE: Ngưỡng ROAS hòa vốn phụ thuộc trực tiếp vào biên lợi nhuận gộp (GM%).',
    example: 'Chi 100 triệu chạy Ads thu về 350 triệu ⇒ ROAS = 3,5x. Nếu GM% = 25%, ROAS hòa vốn phải là 4,0x (vẫn lỗ!).',
    unit: 'x (lần)',
    trap: 'Nhìn thấy ROAS 3x tưởng có lãi trong khi biên gộp sản phẩm thấp hơn 33%.',
  },
  {
    id: 'f19',
    group: 'E-commerce & Product',
    name: 'Chi phí Thu hút Khách hàng (CAC)',
    tex: String.raw`\text{CAC} = \frac{\text{Total Sales \& Marketing Spend}}{\text{New Paying Customers}}`,
    variables: 'Mẫu số bắt buộc là khách hàng MỚI đã phát sinh đơn hàng trả tiền thực tế.',
    example: 'Chi 600 triệu marketing, thu về 4.000 khách mua hàng đầu tiên ⇒ CAC = 150.000đ/khách.',
    unit: 'VND / khách',
    trap: 'Chia cho lượt cài đặt ứng dụng (Install) hoặc Lead chưa thanh toán làm méo chi phí thực.',
  },
  {
    id: 'f20',
    group: 'E-commerce & Product',
    name: 'Giá trị Vòng đời Khách hàng (LTV)',
    tex: String.raw`\text{LTV} = \text{AOV} \times \text{Freq}_{\text{yr}} \times \text{GM\%} \times T_{\text{lifespan}}`,
    variables: 'T_lifespan: Số năm giữ chân trung bình; chuẩn khỏe mạnh thường là LTV / CAC ≥ 3,0x.',
    example: 'AOV 280k × 5 đơn/năm × GM 40% × 2 năm = 1.120.000đ ⇒ Với CAC 150k, LTV/CAC = 7,5x.',
    unit: 'VND / khách',
    trap: 'Quên nhân với Biên lợi nhuận gộp (GM%) khiến LTV bị thổi phồng gấp 2–3 lần.',
  },
  {
    id: 'f21',
    group: 'E-commerce & Product',
    name: 'Độ gắn kết Người dùng (Stickiness)',
    tex: String.raw`\text{Stickiness} = \frac{\text{DAU}}{\text{MAU}} \times 100\%`,
    variables: 'DAU: Người dùng hoạt động hàng ngày; MAU: Người dùng hoạt động hàng tháng.',
    example: 'DAU = 450.000, MAU = 1.500.000 ⇒ Stickiness = 30% (trung bình dùng ~9 ngày/tháng).',
    unit: '%',
    trap: 'Đo trên tập người dùng mới đang săn voucher thay vì đo trên cohort ổn định sau 90 ngày.',
  },
  {
    id: 'f22',
    group: 'Supply Chain',
    name: 'Giao hàng Đúng hạn Đủ lượng (OTIF)',
    tex: String.raw`\text{OTIF\%} = \frac{\text{Orders Delivered On-Time AND In-Full}}{\text{Total Orders Shipped}} \times 100\%`,
    variables: 'Đơn hàng chỉ đạt OTIF khi thỏa mãn ĐỒNG THỜI đúng khung giờ cam kết và đủ 100% số lượng SKU.',
    example: '9.350 / 10.000 đơn đạt chuẩn cả hai điều kiện ⇒ OTIF = 93,5%.',
    unit: '%',
    trap: 'Giao đúng giờ nhưng thiếu 1 thùng hoặc sai chứng từ vẫn bị tính là trượt OTIF.',
  },
  {
    id: 'f23',
    group: 'Supply Chain',
    name: 'Vòng quay Tồn kho (Inventory Turnover)',
    tex: String.raw`\text{Inv. Turnover} = \frac{\text{COGS}}{\text{Average Inventory}}`,
    variables: 'Average Inventory = (Tồn đầu kỳ + Tồn cuối kỳ) / 2 tính theo giá vốn.',
    example: 'COGS năm = 600 tỷ, tồn kho bình quân = 50 tỷ ⇒ Vòng quay = 12 vòng/năm.',
    unit: 'Vòng / năm',
    trap: 'Lấy Doanh thu (có lợi nhuận gộp) chia cho Tồn kho (tính theo giá vốn) làm sai lệch tỷ số.',
  },
  {
    id: 'f24',
    group: 'Supply Chain',
    name: 'Số ngày Tồn kho Bình quân (DIO)',
    tex: String.raw`\text{DIO} = \frac{\text{Average Inventory}}{\text{COGS}} \times 365`,
    variables: 'Số ngày trung bình hàng nằm trong kho trước khi được bán ra.',
    example: 'Vòng quay tồn kho = 12 vòng/năm ⇒ DIO = 365 / 12 ≈ 30,4 ngày.',
    unit: 'Ngày',
    trap: 'Không đối chiếu DIO với hạn sử dụng tối thiểu (Shelf-life) của ngành sữa/thực phẩm tươi sống.',
  },
  {
    id: 'f25',
    group: 'Supply Chain',
    name: 'Sai số Dự báo Nhu cầu (MAPE)',
    tex: String.raw`\text{MAPE} = \frac{100\%}{n} \sum_{t=1}^{n} \left| \frac{A_t - F_t}{A_t} \right|`,
    variables: 'A_t: Nhu cầu thực tế kỳ t; F_t: Sản lượng dự báo kỳ t; n: Số kỳ quan sát.',
    example: 'Thực tế 1.000 thùng, dự báo 850 thùng ⇒ Sai số kỳ đó = |1000 − 850| / 1000 = 15%.',
    unit: '%',
    trap: 'Nhóm SKU đuôi dài (nhóm C) có MAPE >40% dễ gây ứ đọng vốn lưu động và hàng cận date.',
  },
  {
    id: 'f26',
    group: 'Supply Chain',
    name: 'Tỷ lệ Hao hụt & Hủy hàng (Shrinkage %)',
    tex: String.raw`\text{Shrinkage\%} = \frac{\text{Spoilage} + \text{Damage} + \text{Theft}}{\text{Net Revenue}} \times 100\%`,
    variables: 'Tổng giá trị hàng hư hỏng, hết hạn, thất thoát chia cho doanh thu thuần.',
    example: 'Hàng tươi sống hủy 3,2 tỷ trên doanh thu 100 tỷ ⇒ Shrinkage = 3,2%.',
    unit: '%',
    trap: 'Tăng 2,5 pp Shrinkage sẽ bào mòn trực tiếp 2,5 pp biên lợi nhuận EBIT cửa hàng.',
  },
  {
    id: 'f27',
    group: 'Banking & FinTech',
    name: 'Tỷ lệ Tiền gửi Không kỳ hạn (CASA)',
    tex: String.raw`\text{CASA\%} = \frac{\text{Current + Savings Demand Deposits}}{\text{Total Customer Deposits}} \times 100\%`,
    variables: 'Nguồn vốn chi phí cực thấp giúp ngân hàng mở rộng biên lãi thuần (NIM).',
    example: 'Tiền gửi không kỳ hạn 180.000 tỷ / Tổng tiền gửi 450.000 tỷ ⇒ CASA = 40,0%.',
    unit: '%',
    trap: 'Chỉ nhìn tăng trưởng CASA mà bỏ qua chi phí marketing & đầu tư hạ tầng ngân hàng số.',
  },
  {
    id: 'f28',
    group: 'Banking & FinTech',
    name: 'Biên Lãi thuần (NIM)',
    tex: String.raw`\text{NIM\%} = \frac{\text{Interest Income} - \text{Interest Expense}}{\text{Average Earning Assets}} \times 100\%`,
    variables: 'Đo lường khả năng sinh lời cốt lõi từ hoạt động huy động và cho vay của ngân hàng.',
    example: 'Thu nhập lãi thuần 18.000 tỷ trên tài sản sinh lời bình quân 400.000 tỷ ⇒ NIM = 4,5%.',
    unit: '%',
    trap: 'Chỉ nhìn tăng trưởng tín dụng mà bỏ qua áp lực tăng chi phí vốn huy động (COF).',
  },
  {
    id: 'f29',
    group: 'Banking & FinTech',
    name: 'Tỷ lệ Chi phí trên Thu nhập (CIR)',
    tex: String.raw`\text{CIR\%} = \frac{\text{Operating Expenses (OPEX)}}{\text{Total Operating Income (TOI)}} \times 100\%`,
    variables: 'CIR càng thấp chứng tỏ hiệu suất vận hành và mức độ số hóa càng cao.',
    example: 'OPEX = 6.400 tỷ, TOI = 20.000 tỷ ⇒ CIR = 32,0% (rất tối ưu trong khối ngân hàng bán lẻ).',
    unit: '%',
    trap: 'Cắt giảm OPEX ngắn hạn vào bảo mật/IT làm tăng rủi ro vận hành dài hạn.',
  },
  {
    id: 'f30',
    group: 'Banking & FinTech',
    name: 'Tỷ lệ Nợ quá hạn 30+ ngày (NPL30+)',
    tex: String.raw`\text{NPL}_{30+} = \frac{\text{Loans Past Due} > 30\text{ Days}}{\text{Total Gross Loan Portfolio}} \times 100\%`,
    variables: 'Chỉ số hàng rào rủi ro (Risk Guardrail) bắt buộc khi mở rộng BNPL hoặc thẻ tín dụng.',
    example: 'Dư nợ quá hạn >30 ngày = 42 tỷ trên tổng dư nợ 2.000 tỷ ⇒ NPL30+ = 2,1%.',
    unit: '%',
    trap: 'Nới lỏng duyệt vay để tăng trưởng GMV nhanh sẽ làm nợ xấu nổ trễ sau 2–3 quý.',
  },
];

const STUDIO_3D_CARDS = [
  {
    id: 'fmcg-3d',
    src: '/visuals/3d-fmcg-omnichannel.jpg',
    badge: '3D Studio · FMCG & Supply Chain',
    title: 'Hệ sinh thái Chuỗi cung ứng & Đa kênh (Factory → Hub → MT / E-commerce)',
    caption:
      'Minh họa 3D dòng chảy hàng hóa từ nhà máy tới trung tâm phân phối tự động, siêu thị gần nhà (Proximity MT) và điểm giao vận thương mại điện tử.',
  },
  {
    id: 'case-3d',
    src: '/visuals/3d-case-framework-tree.jpg',
    badge: '3D Studio · Case Mastery',
    title: 'Kiến trúc Cây vấn đề MECE & Thác nước Lợi nhuận (Profitability Waterfall)',
    caption:
      'Trực quan hóa 3D cấu trúc tách nhánh độc lập không chồng chéo và dòng chảy từ Doanh thu thuần tới Biên hoạt động EBIT.',
  },
  {
    id: 'bank-3d',
    src: '/visuals/3d-banking-fintech-model.jpg',
    badge: '3D Studio · Banking & FinTech',
    title: 'Cấu trúc Ngân hàng số, Phễu thanh toán & Hàng rào Rủi ro (Risk Guardrails)',
    caption:
      'Mô hình 3D phân tầng vốn CASA, phễu chuyển đổi người dùng số và ngưỡng kiểm soát nợ xấu NPL30+.',
  },
  {
    id: 'ac-3d',
    src: '/visuals/3d-assessment-centre-stage.jpg',
    badge: '3D Studio · Assessment Centre',
    title: 'Không gian Hội đồng Assessment Centre & Thuyết trình Điều hành',
    caption:
      'Bố cục tư duy bàn hội đồng Panel AC: quản trị thời gian, cấu trúc bằng chứng bảng biểu và tổng hợp Pyramid Principle.',
  },
];

export function VisualLab() {
  const [activeTab, setActiveTab] = useState<VisualLabTab>('3d-webgl');
  const [webglMode, setWebglMode] = useState<WebglSceneMode>('supply_chain');

  const [industryIdx, setIndustryIdx] = useState(0);
  const [scenarioIdx, setScenarioIdx] = useState(0);
  const [revenueB, setRevenueB] = useState(920);
  const [cogsPct, setCogsPct] = useState(58);
  const [tradePct, setTradePct] = useState(14);
  const [opexPct, setOpexPct] = useState(18);
  const [fixedCostB, setFixedCostB] = useState(12);
  const [unitPriceK, setUnitPriceK] = useState(45);
  const [unitVarK, setUnitVarK] = useState(26);
  const [step1Pct, setStep1Pct] = useState(76);
  const [step2Pct, setStep2Pct] = useState(80);
  const [step3Pct, setStep3Pct] = useState(55);

  const [formulaQuery, setFormulaQuery] = useState('');
  const [formulaGroup, setFormulaGroup] = useState<string>('all');

  const applyPreset = (ind: number, scen: number) => {
    setIndustryIdx(ind);
    setScenarioIdx(scen);
    const seed = ind * 31 + scen * 17 + 7;
    setRevenueB(450 + ((seed * 29) % 1450));
    setCogsPct(44 + ((seed * 7) % 24));
    setTradePct(8 + ((seed * 5) % 12));
    setOpexPct(12 + ((seed * 3) % 14));
    setFixedCostB(5 + ((seed * 11) % 22));
    setUnitPriceK(22 + ((seed * 13) % 85));
    setUnitVarK(12 + ((seed * 7) % 42));
    setStep1Pct(64 + ((seed * 3) % 24));
    setStep2Pct(68 + ((seed * 5) % 22));
    setStep3Pct(34 + ((seed * 7) % 38));
  };

  const cogsB = Math.round((revenueB * cogsPct) / 100);
  const tradeB = Math.round((revenueB * tradePct) / 100);
  const opexB = Math.round((revenueB * opexPct) / 100);
  const ebitB = revenueB - cogsB - tradeB - opexB;
  const ebitMargin = Number(((ebitB / Math.max(revenueB, 1)) * 100).toFixed(1));
  const grossMargin = 100 - cogsPct;
  const unitContribK = Math.max(1, unitPriceK - unitVarK);
  const breakevenUnitsK = Math.round((fixedCostB * 1000) / unitContribK);
  const endToEndCvr = Number(
    ((step1Pct / 100) * (step2Pct / 100) * (step3Pct / 100) * 100).toFixed(1)
  );

  // Dynamic SVG Breakeven intersection coordinate
  const beRatio = Math.min(0.85, Math.max(0.18, breakevenUnitsK / 1800));
  const beX = Math.round(28 + beRatio * 277);
  const beY = Math.round(100 - beRatio * 84);
  const fcY = Math.round(92 - Math.min(48, fixedCostB * 1.15));

  const filteredFormulas = useMemo(() => {
    const q = formulaQuery.trim().toLowerCase();
    return FORMULAS.filter((f) => {
      if (formulaGroup !== 'all' && f.group !== formulaGroup) return false;
      if (!q) return true;
      return (
        f.name.toLowerCase().includes(q) ||
        f.tex.toLowerCase().includes(q) ||
        f.variables.toLowerCase().includes(q) ||
        f.example.toLowerCase().includes(q) ||
        f.trap.toLowerCase().includes(q)
      );
    });
  }, [formulaGroup, formulaQuery]);

  const livePnlTex = useMemo(
    () =>
      String.raw`\text{EBIT} = ${revenueB} - ${cogsB}_{\text{COGS}} - ${tradeB}_{\text{Trade}} - ${opexB}_{\text{OPEX}} = \mathbf{${ebitB}\text{ tỷ}} \quad \left(${ebitMargin}\%\right)`,
    [revenueB, cogsB, tradeB, opexB, ebitB, ebitMargin]
  );

  const liveBeTex = useMemo(
    () =>
      String.raw`Q_{\text{BE}} = \frac{${fixedCostB}\text{ tỷ}}{${unitPriceK}\text{k} - ${unitVarK}\text{k}} = \mathbf{${breakevenUnitsK.toLocaleString('vi-VN')}\text{k đv}}`,
    [fixedCostB, unitPriceK, unitVarK, breakevenUnitsK]
  );

  const tabs: Array<{ id: VisualLabTab; label: string; badge: string; icon: React.ReactNode }> = [
    {
      id: '3d-webgl',
      label: 'Phòng 3D WebGL Xoay 360°',
      badge: 'Three.js PBR',
      icon: <Box className="h-4 w-4" />,
    },
    {
      id: 'game',
      label: 'Game: MT Executive Tycoon',
      badge: 'Chơi ngay',
      icon: <Gamepad2 className="h-4 w-4" />,
    },
    {
      id: 'latex',
      label: '30 Công thức LaTeX Chi tiết',
      badge: 'KaTeX',
      icon: <Calculator className="h-4 w-4" />,
    },
    {
      id: 'studio',
      label: 'Bộ Ảnh 3D Studio HD',
      badge: '4 Mô hình',
      icon: <ImageIcon className="h-4 w-4" />,
    },
  ];

  return (
    <div className="space-y-6">
      {/* Sub-navigation inside Visual Lab */}
      <div className="flex flex-wrap items-center gap-2 border-b border-border pb-3">
        {tabs.map((tab) => {
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`inline-flex items-center gap-2 rounded-input border px-3.5 py-2 text-xs font-medium transition-colors ${
                isActive
                  ? 'border-primary bg-primary text-primary-fg shadow-sm'
                  : 'border-border bg-surface text-ink hover:border-primary/40 hover:bg-subtle'
              }`}
            >
              {tab.icon}
              <span>{tab.label}</span>
              <span
                className={`rounded px-1.5 py-0.5 text-[10px] font-semibold ${
                  isActive ? 'bg-white/20 text-white' : 'bg-subtle text-muted'
                }`}
              >
                {tab.badge}
              </span>
            </button>
          );
        })}
      </div>

      {/* TAB 1: Real Three.js PBR WebGL 3D Studio + Parameterized Charts + Live LaTeX */}
      {activeTab === '3d-webgl' && (
        <section className="space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-semibold text-ink">
                Phòng Mô phỏng 3D WebGL Siêu thực &amp; Biểu đồ Tham số hóa (&gt;12.500 kịch bản)
              </h2>
              <p className="text-xs text-muted">
                Kéo trực tiếp bằng chuột hoặc ngón tay để xoay mô hình 3D 360°, cuộn phóng to/thu nhỏ và kéo thanh trượt để thấy P&amp;L 3D + công thức LaTeX cập nhật theo thời gian thực.
              </p>
            </div>
            <div className="flex items-center gap-2">
              <Badge tone="success">25 ngành × 20 kịch bản</Badge>
              <Button variant="secondary" size="sm" onClick={() => setActiveTab('game')}>
                <Gamepad2 className="h-3.5 w-3.5" />
                <span>Chơi Game Điều hành MT</span>
              </Button>
            </div>
          </div>

          {/* Industry & Scenario Selector Bar */}
          <Panel className="grid grid-cols-1 gap-3 p-4 md:grid-cols-12">
            <div className="md:col-span-5">
              <label htmlFor="vl-industry" className="block text-xs font-medium text-ink">
                Ngành hàng mô phỏng (25 ngành)
              </label>
              <select
                id="vl-industry"
                value={industryIdx}
                onChange={(e) => applyPreset(Number(e.target.value), scenarioIdx)}
                className="mt-1 min-h-[38px] w-full rounded-input border border-border bg-bg px-3 text-xs text-ink"
              >
                {INDUSTRIES.map((name, idx) => (
                  <option key={name} value={idx}>
                    {idx + 1}. {name}
                  </option>
                ))}
              </select>
            </div>
            <div className="md:col-span-5">
              <label htmlFor="vl-scenario" className="block text-xs font-medium text-ink">
                Kịch bản Case / Vận hành (20 kịch bản)
              </label>
              <select
                id="vl-scenario"
                value={scenarioIdx}
                onChange={(e) => applyPreset(industryIdx, Number(e.target.value))}
                className="mt-1 min-h-[38px] w-full rounded-input border border-border bg-bg px-3 text-xs text-ink"
              >
                {SCENARIOS.map((name, idx) => (
                  <option key={name} value={idx}>
                    {idx + 1}. {name}
                  </option>
                ))}
              </select>
            </div>
            <div className="flex items-end md:col-span-2">
              <Button
                variant="secondary"
                size="sm"
                className="w-full"
                onClick={() =>
                  applyPreset(
                    Math.floor(Math.random() * INDUSTRIES.length),
                    Math.floor(Math.random() * SCENARIOS.length)
                  )
                }
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span>Ngẫu nhiên</span>
              </Button>
            </div>
          </Panel>

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            {/* WebGL 3D Studio (7 cols) */}
            <Panel className="flex flex-col justify-between gap-4 p-5 lg:col-span-7">
              <Webgl3DViewer
                mode={webglMode}
                onModeChange={setWebglMode}
                revenueB={revenueB}
                cogsPct={cogsPct}
                tradePct={tradePct}
                opexPct={opexPct}
                ebitMargin={ebitMargin}
                step1Pct={step1Pct}
                step2Pct={step2Pct}
                endToEndCvr={endToEndCvr}
                industryLabel={INDUSTRIES[industryIdx] ?? INDUSTRIES[0]}
                scenarioLabel={SCENARIOS[scenarioIdx] ?? SCENARIOS[0]}
              />

              {/* Live LaTeX Equation Strip synced with 3D model */}
              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                <div className="rounded-input border border-border bg-subtle px-3 py-2">
                  <p className="text-[10px] font-semibold uppercase tracking-wide text-muted">
                    Phương trình P&amp;L Trực tiếp (LaTeX)
                  </p>
                  <LatexFormula tex={livePnlTex} />
                </div>
                <div className="rounded-input border border-border bg-subtle px-3 py-2">
                  <p className="text-[10px] font-semibold uppercase tracking-wide text-muted">
                    Điểm Hòa vốn Trực tiếp (LaTeX)
                  </p>
                  <LatexFormula tex={liveBeTex} />
                </div>
              </div>

              {/* Live KPI Strip */}
              <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                <div className="rounded-input border border-border bg-bg p-2.5">
                  <p className="text-[11px] text-muted">Biên gộp (GM%)</p>
                  <p className="text-base font-semibold text-ink">{grossMargin}%</p>
                </div>
                <div className="rounded-input border border-border bg-bg p-2.5">
                  <p className="text-[11px] text-muted">Biên EBIT</p>
                  <p className={`text-base font-semibold ${ebitMargin >= 0 ? 'text-primary' : 'text-danger'}`}>
                    {ebitMargin}% ({ebitB} tỷ)
                  </p>
                </div>
                <div className="rounded-input border border-border bg-bg p-2.5">
                  <p className="text-[11px] text-muted">Hòa vốn (Breakeven)</p>
                  <p className="text-base font-semibold text-ink">{breakevenUnitsK.toLocaleString('vi-VN')}k đv</p>
                </div>
                <div className="rounded-input border border-border bg-bg p-2.5">
                  <p className="text-[11px] text-muted">Chuyển đổi phễu</p>
                  <p className="text-base font-semibold text-ink">{endToEndCvr}%</p>
                </div>
              </div>
            </Panel>

            {/* Live Parameter Sliders + Dynamic SVG Breakeven Chart (5 cols) */}
            <Panel className="space-y-4 p-5 lg:col-span-5">
              <div className="flex items-center gap-2">
                <Sliders className="h-4 w-4 text-primary" />
                <h3 className="text-sm font-semibold text-ink">Điều chỉnh Tham số Mô hình 3D Trực tiếp</h3>
              </div>

              <div className="space-y-2.5 text-xs">
                <label className="block">
                  <div className="flex justify-between">
                    <span className="text-muted">Doanh thu thuần (tỷ VND)</span>
                    <strong className="text-ink">{revenueB} tỷ</strong>
                  </div>
                  <input type="range" min={200} max={2500} step={10} value={revenueB} onChange={(e) => setRevenueB(Number(e.target.value))} className="mt-1 w-full accent-[#3B5D46]" />
                </label>

                <label className="block">
                  <div className="flex justify-between">
                    <span className="text-muted">Giá vốn COGS (% DT)</span>
                    <strong className="text-ink">{cogsPct}%</strong>
                  </div>
                  <input type="range" min={25} max={78} value={cogsPct} onChange={(e) => setCogsPct(Number(e.target.value))} className="mt-1 w-full accent-[#3B5D46]" />
                </label>

                <label className="block">
                  <div className="flex justify-between">
                    <span className="text-muted">Trade Spend &amp; Chiết khấu (% DT)</span>
                    <strong className="text-ink">{tradePct}%</strong>
                  </div>
                  <input type="range" min={4} max={28} value={tradePct} onChange={(e) => setTradePct(Number(e.target.value))} className="mt-1 w-full accent-[#3B5D46]" />
                </label>

                <label className="block">
                  <div className="flex justify-between">
                    <span className="text-muted">Chi phí vận hành OPEX (% DT)</span>
                    <strong className="text-ink">{opexPct}%</strong>
                  </div>
                  <input type="range" min={6} max={32} value={opexPct} onChange={(e) => setOpexPct(Number(e.target.value))} className="mt-1 w-full accent-[#3B5D46]" />
                </label>

                <label className="block">
                  <div className="flex justify-between">
                    <span className="text-muted">Định phí triển khai (tỷ VND)</span>
                    <strong className="text-ink">{fixedCostB} tỷ</strong>
                  </div>
                  <input type="range" min={2} max={40} value={fixedCostB} onChange={(e) => setFixedCostB(Number(e.target.value))} className="mt-1 w-full accent-[#3B5D46]" />
                </label>

                <div className="grid grid-cols-2 gap-3">
                  <label className="block">
                    <div className="flex justify-between">
                      <span className="text-muted">Giá thuần (kđ)</span>
                      <strong className="text-ink">{unitPriceK}k</strong>
                    </div>
                    <input
                      type="range"
                      min={15}
                      max={150}
                      value={unitPriceK}
                      onChange={(e) => setUnitPriceK(Math.max(unitVarK + 2, Number(e.target.value)))}
                      className="mt-1 w-full accent-[#3B5D46]"
                    />
                  </label>
                  <label className="block">
                    <div className="flex justify-between">
                      <span className="text-muted">Biến phí (kđ)</span>
                      <strong className="text-ink">{unitVarK}k</strong>
                    </div>
                    <input
                      type="range"
                      min={5}
                      max={120}
                      value={unitVarK}
                      onChange={(e) => setUnitVarK(Math.min(unitPriceK - 2, Number(e.target.value)))}
                      className="mt-1 w-full accent-[#3B5D46]"
                    />
                  </label>
                </div>

                <div className="grid grid-cols-3 gap-2 pt-1">
                  <label className="block">
                    <span className="text-[11px] text-muted">Phễu B1: {step1Pct}%</span>
                    <input type="range" min={35} max={95} value={step1Pct} onChange={(e) => setStep1Pct(Number(e.target.value))} className="mt-1 w-full accent-[#3B5D46]" />
                  </label>
                  <label className="block">
                    <span className="text-[11px] text-muted">Phễu B2: {step2Pct}%</span>
                    <input type="range" min={35} max={95} value={step2Pct} onChange={(e) => setStep2Pct(Number(e.target.value))} className="mt-1 w-full accent-[#3B5D46]" />
                  </label>
                  <label className="block">
                    <span className="text-[11px] text-muted">Phễu B3: {step3Pct}%</span>
                    <input type="range" min={20} max={90} value={step3Pct} onChange={(e) => setStep3Pct(Number(e.target.value))} className="mt-1 w-full accent-[#3B5D46]" />
                  </label>
                </div>
              </div>

              {/* Dynamic SVG Breakeven Chart */}
              <div className="rounded-input border border-border bg-bg p-3">
                <div className="mb-1.5 flex items-center justify-between text-[11px]">
                  <span className="inline-flex items-center gap-1 font-medium text-ink">
                    <BarChart3 className="h-3.5 w-3.5 text-primary" /> Biểu đồ Điểm hòa vốn Động (SVG)
                  </span>
                  <span className="text-muted">CM: {unitContribK}k/đv</span>
                </div>
                <svg viewBox="0 0 320 120" className="h-28 w-full" role="img" aria-label="Biểu đồ điểm hòa vốn">
                  <line x1="28" y1="100" x2="305" y2="100" stroke="currentColor" strokeOpacity="0.2" />
                  <line x1="28" y1="15" x2="28" y2="100" stroke="currentColor" strokeOpacity="0.2" />
                  <line x1="28" y1={fcY} x2="305" y2={fcY} stroke="#8A7E5C" strokeDasharray="4 3" strokeWidth="1.5" />
                  <line x1="28" y1={fcY} x2="305" y2={Math.max(18, beY - 18)} stroke="#6E7A72" strokeWidth="2" />
                  <line x1="28" y1="100" x2="305" y2="16" stroke="#3B5D46" strokeWidth="2.5" />
                  <circle cx={beX} cy={beY} r="5" fill="#3B5D46" stroke="#F8F9F6" strokeWidth="2" />
                  <text x={Math.min(220, beX + 8)} y={Math.max(24, beY - 6)} fontSize="9" fill="currentColor">
                    BE: {breakevenUnitsK}k đv
                  </text>
                  <text x="34" y="25" fontSize="8" fill="#3B5D46">Doanh thu</text>
                  <text x="235" y="24" fontSize="8" fill="#6E7A72">Tổng chi phí</text>
                </svg>
              </div>
            </Panel>
          </div>
        </section>
      )}

      {/* TAB 2: Interactive Playable MT Executive Tycoon Game */}
      {activeTab === 'game' && <MtStrategyGame />}

      {/* TAB 3: 30 Core MT Formulas in Full KaTeX LaTeX with Variables & Worked Examples */}
      {activeTab === 'latex' && (
        <section className="space-y-4">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <div className="flex items-center gap-2">
                <Calculator className="h-4 w-4 text-primary" />
                <h2 className="text-base font-semibold text-ink">
                  Từ điển 30 Công thức Cốt lõi MT — Định dạng LaTeX Chuẩn Học thuật
                </h2>
              </div>
              <p className="text-xs text-muted">
                Đầy đủ biểu thức toán học LaTeX, giải thích từng biến số, ví dụ số liệu thực tế Việt Nam và bẫy thường gặp tại Assessment Centre.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <div className="relative">
                <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted" />
                <input
                  type="search"
                  value={formulaQuery}
                  onChange={(e) => setFormulaQuery(e.target.value)}
                  placeholder="Tìm công thức (CAGR, OTIF, NIM...)"
                  className="min-h-[36px] rounded-input border border-border bg-surface pl-8 pr-3 text-xs text-ink"
                />
              </div>
              <select
                aria-label="Lọc nhóm công thức"
                value={formulaGroup}
                onChange={(e) => setFormulaGroup(e.target.value)}
                className="min-h-[36px] rounded-input border border-border bg-surface px-2.5 text-xs text-ink"
              >
                <option value="all">Tất cả 5 nhóm (30)</option>
                <option value="P&L & Profitability">P&amp;L &amp; Profitability (8)</option>
                <option value="FMCG & Commercial">FMCG &amp; Commercial (7)</option>
                <option value="E-commerce & Product">E-commerce &amp; Product (6)</option>
                <option value="Supply Chain">Supply Chain (5)</option>
                <option value="Banking & FinTech">Banking &amp; FinTech (4)</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            {filteredFormulas.map((f) => (
              <Panel key={f.id} className="space-y-2.5 p-4">
                <div className="flex items-center justify-between gap-2">
                  <Badge tone="neutral">{f.group}</Badge>
                  <span className="font-mono text-[10px] text-muted">{f.unit}</span>
                </div>
                <h3 className="text-sm font-semibold text-ink">{f.name}</h3>
                <div className="rounded-input border border-border/70 bg-subtle px-3 py-2">
                  <LatexFormula tex={f.tex} />
                </div>
                <div className="space-y-1.5 text-[11px] leading-relaxed">
                  <p className="text-muted">
                    <strong className="text-ink">Giải thích biến số:</strong> {f.variables}
                  </p>
                  <p className="text-muted">
                    <strong className="text-primary">Ví dụ tính thực tế:</strong> {f.example}
                  </p>
                  <p className="rounded bg-bg px-2.5 py-1.5 text-muted">
                    <strong className="text-ink">Bẫy hay gặp:</strong> {f.trap}
                  </p>
                </div>
              </Panel>
            ))}
          </div>
        </section>
      )}

      {/* TAB 4: 4 Photorealistic 3D Editorial Studio Renders */}
      {activeTab === 'studio' && (
        <section className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-semibold text-ink">
                Bộ 4 Hình ảnh 3D Studio Minh họa Tư duy Quản trị &amp; Chuỗi giá trị
              </h2>
              <p className="text-xs text-muted">
                Thiết kế nguyên bản theo bảng màu Editorial Forest Minimalism (Sage Green, Ivory &amp; Charcoal).
              </p>
            </div>
            <Badge tone="primary">4 Mô hình 3D Studio HD</Badge>
          </div>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {STUDIO_3D_CARDS.map((card) => (
              <Panel
                key={card.id}
                className="group overflow-hidden transition-transform duration-300 hover:-translate-y-0.5"
              >
                <div className="relative aspect-video w-full overflow-hidden bg-subtle">
                  <img
                    src={card.src}
                    alt={card.title}
                    loading="lazy"
                    className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.03]"
                  />
                </div>
                <div className="space-y-1.5 p-4">
                  <Badge tone="neutral">{card.badge}</Badge>
                  <h3 className="text-sm font-semibold leading-snug text-ink">{card.title}</h3>
                  <p className="text-xs leading-relaxed text-muted">{card.caption}</p>
                </div>
              </Panel>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
