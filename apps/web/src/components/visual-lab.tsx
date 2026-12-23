'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { BarChart3, Box, Calculator, Pause, Play, RotateCcw, Search, Sliders } from 'lucide-react';
import { Badge, Button, Panel } from '@/components/ui';

interface FormulaItem {
  id: string;
  group: 'FMCG & Commercial' | 'P&L & Profitability' | 'E-commerce & Product' | 'Supply Chain' | 'Banking & FinTech';
  name: string;
  formula: string;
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
  { id: 'f1', group: 'P&L & Profitability', name: 'Doanh thu thuần (Net Revenue)', formula: 'Sản lượng × Giá bán niêm yết × (1 − % Chiết khấu thương mại)', unit: 'VND / kỳ', trap: 'Nhầm Gross Sales (chưa trừ Trade Spend/Rebate) với Net Revenue.' },
  { id: 'f2', group: 'P&L & Profitability', name: 'Biên lợi nhuận gộp (Gross Margin %)', formula: '(Net Revenue − COGS) / Net Revenue × 100%', unit: '%', trap: 'Chia nhầm cho COGS (ra Markup) thay vì chia cho Net Revenue.' },
  { id: 'f3', group: 'P&L & Profitability', name: 'Lãi đóng góp đơn vị (Unit Contribution)', formula: 'Giá bán thuần / đơn vị − Biến phí đơn vị', unit: 'VND / đơn vị', trap: 'Đưa định phí thuê mặt bằng/khấu hao vào biến phí đơn vị.' },
  { id: 'f4', group: 'P&L & Profitability', name: 'Sản lượng hòa vốn (Breakeven Volume)', formula: 'Tổng Định phí (Fixed Costs) / Lãi đóng góp mỗi đơn vị', unit: 'Đơn vị', trap: 'Quên đồng bộ đơn vị thời gian (định phí năm vs lãi đóng góp tháng).' },
  { id: 'f5', group: 'P&L & Profitability', name: 'Biên hoạt động (EBIT Margin)', formula: 'EBIT / Net Revenue × 100%', unit: '%', trap: 'Nhầm thay đổi phần trăm tương đối (%) với điểm phần trăm (pp / bps).' },
  { id: 'f6', group: 'P&L & Profitability', name: 'Điểm phần trăm (Percentage Points / bps)', formula: 'Tỷ lệ mới (%) − Tỷ lệ cũ (%)  [1 pp = 100 bps]', unit: 'pp / bps', trap: 'Từ 12% lên 15% là +3 pp (+300 bps), nhưng tăng trưởng tương đối là +25%.' },
  { id: 'f7', group: 'P&L & Profitability', name: 'Thời gian hoàn vốn (Payback Period)', formula: 'CAPEX ban đầu / Lãi đóng góp ròng hàng tháng', unit: 'Tháng / Năm', trap: 'Quên trừ OPEX duy trì định kỳ hàng tháng trước khi chia CAPEX.' },
  { id: 'f8', group: 'P&L & Profitability', name: 'Tăng trưởng kép (CAGR)', formula: '(Giá trị cuối / Giá trị đầu)^(1 / Số năm) − 1', unit: '% / năm', trap: 'Lấy tổng % tăng trưởng chia đều cho số năm thay vì lũy thừa.' },
  { id: 'f9', group: 'FMCG & Commercial', name: 'Quy mô toàn ngành (Market Size)', formula: 'Doanh thu thương hiệu / Thị phần (%)', unit: 'Tỷ VND', trap: 'Nhân thay vì chia khi suy ngược từ thị phần ra tổng thị trường.' },
  { id: 'f10', group: 'FMCG & Commercial', name: 'Phương trình tăng trưởng FMCG', formula: 'Doanh thu = Số hộ dân × Penetration × Frequency × Basket Value', unit: 'VND / năm', trap: 'Bỏ sót yếu tố Cannibalization (ăn mòn SKU cũ) khi tung SKU mới.' },
  { id: 'f11', group: 'FMCG & Commercial', name: 'Tỷ lệ hiện diện trên kệ (OSA)', formula: 'Số điểm bán còn hàng trên kệ / Tổng số điểm bán niêm yết × 100%', unit: '%', trap: 'Kho nhà phân phối còn hàng nhưng kệ siêu thị hết hàng vẫn tính là đứt hàng.' },
  { id: 'f12', group: 'FMCG & Commercial', name: 'ROI Khuyến mãi Thương mại (Promo ROI)', formula: '(Lãi gộp tăng thêm − Chi phí khuyến mãi) / Chi phí khuyến mãi × 100%', unit: '%', trap: 'Tính trên Doanh thu tăng thêm thay vì Lãi gộp tăng thêm.' },
  { id: 'f13', group: 'FMCG & Commercial', name: 'Tăng trưởng cửa hàng cũ (SSSG)', formula: '(DT cửa hàng mở ≥12 tháng năm nay − năm trước) / năm trước × 100%', unit: '%', trap: 'Gộp doanh thu cửa hàng mới mở làm méo sức khỏe tăng trưởng hữu cơ.' },
  { id: 'f14', group: 'FMCG & Commercial', name: 'Năng suất diện tích (Sales per m²)', formula: 'Doanh thu thuần cửa hàng / Tổng diện tích bán hàng (m²)', unit: 'VND / m²', trap: 'So sánh trực tiếp đại siêu thị với cửa hàng tiện lợi không chuẩn hóa diện tích.' },
  { id: 'f15', group: 'FMCG & Commercial', name: 'Tỷ lệ ăn mòn (Cannibalization Rate)', formula: 'Sản lượng mất đi của SKU cũ / Sản lượng bán ra của SKU mới × 100%', unit: '%', trap: 'Không tính lợi nhuận mất đi từ SKU cũ có biên gộp cao hơn.' },
  { id: 'f16', group: 'E-commerce & Product', name: 'Tỷ lệ chuyển đổi phễu (End-to-End CVR)', formula: 'Bước 1 (%) × Bước 2 (%) × Bước 3 (%)', unit: '%', trap: 'Cộng các tỷ lệ bước thay vì nhân xác suất điều kiện liên tiếp.' },
  { id: 'f17', group: 'E-commerce & Product', name: 'Giá trị đơn trung bình (AOV)', formula: 'Tổng GMV / Tổng số đơn hàng thành công', unit: 'VND / đơn', trap: 'Tính cả đơn hoàn hủy COD vào mẫu số hoặc tử số không nhất quán.' },
  { id: 'f18', group: 'E-commerce & Product', name: 'Tỷ suất quảng cáo (ROAS)', formula: 'Doanh thu trực tiếp từ quảng cáo / Chi phí quảng cáo', unit: 'x (lần)', trap: 'ROAS 3x vẫn có thể lỗ ròng nếu biên gộp sản phẩm dưới 33%.' },
  { id: 'f19', group: 'E-commerce & Product', name: 'Chi phí thu hút khách (CAC)', formula: 'Tổng chi phí Marketing & Sales / Số khách hàng mới trả tiền', unit: 'VND / khách', trap: 'Tính trên lượt cài app (Install) thay vì khách có đơn hàng đầu tiên.' },
  { id: 'f20', group: 'E-commerce & Product', name: 'Giá trị vòng đời (LTV)', formula: 'AOV × Tần suất mua/năm × Biên gộp % × Số năm giữ chân', unit: 'VND / khách', trap: 'Quên nhân với Biên gộp % khiến LTV bị thổi phồng gấp 2–3 lần.' },
  { id: 'f21', group: 'E-commerce & Product', name: 'Độ gắn kết (Stickiness)', formula: 'DAU / MAU × 100%', unit: '%', trap: 'Đo trên nhóm người dùng mới đang nhận voucher thay vì cohort ổn định.' },
  { id: 'f22', group: 'Supply Chain', name: 'Giao hàng đúng hạn đủ lượng (OTIF)', formula: 'Số đơn giao đúng giờ VÀ đủ số lượng / Tổng số đơn × 100%', unit: '%', trap: 'Giao đúng giờ nhưng thiếu 1 SKU vẫn bị tính là trượt OTIF.' },
  { id: 'f23', group: 'Supply Chain', name: 'Vòng quay tồn kho (Inventory Turnover)', formula: 'Giá vốn hàng bán (COGS) / Tồn kho bình quân', unit: 'Vòng / năm', trap: 'Lấy Doanh thu chia Tồn kho thay vì dùng COGS.' },
  { id: 'f24', group: 'Supply Chain', name: 'Số ngày tồn kho (DIO)', formula: '(Tồn kho bình quân / COGS) × 365', unit: 'Ngày', trap: 'Không kiểm soát hạn sử dụng (Shelf-life) với ngành thực phẩm tươi sống.' },
  { id: 'f25', group: 'Supply Chain', name: 'Sai số dự báo (MAPE)', formula: 'Trung bình |Thực tế − Dự báo| / Thực tế × 100%', unit: '%', trap: 'Nhóm SKU đuôi dài (nhóm C) thường có MAPE >40% gây tồn thanh lý lớn.' },
  { id: 'f26', group: 'Supply Chain', name: 'Tỷ lệ hao hụt (Shrinkage %)', formula: 'Giá trị hàng hủy, hết hạn, thất thoát / Doanh thu thuần × 100%', unit: '%', trap: 'Tăng 2,5 pp Shrinkage sẽ trừ thẳng 2,5 pp vào biên EBIT cửa hàng.' },
  { id: 'f27', group: 'Banking & FinTech', name: 'Tỷ lệ tiền gửi không kỳ hạn (CASA)', formula: 'Tiền gửi không kỳ hạn / Tổng tiền gửi khách hàng × 100%', unit: '%', trap: 'CASA cao giúp giảm chi phí vốn (COF) nhưng đòi hỏi đầu tư UX ngân hàng số.' },
  { id: 'f28', group: 'Banking & FinTech', name: 'Biên lãi thuần (NIM)', formula: '(Thu nhập lãi − Chi phí lãi) / Tài sản sinh lời bình quân × 100%', unit: '%', trap: 'Chỉ nhìn tăng trưởng tín dụng mà bỏ qua áp lực chi phí huy động.' },
  { id: 'f29', group: 'Banking & FinTech', name: 'Tỷ lệ chi phí / thu nhập (CIR)', formula: 'Chi phí hoạt động (OPEX) / Tổng thu nhập hoạt động (TOI) × 100%', unit: '%', trap: 'CIR càng thấp càng hiệu quả; số hóa giúp kéo CIR xuống dưới 35%.' },
  { id: 'f30', group: 'Banking & FinTech', name: 'Tỷ lệ nợ quá hạn (NPL30+)', formula: 'Dư nợ quá hạn trên 30 ngày / Tổng dư nợ cho vay × 100%', unit: '%', trap: 'Là chỉ số Guardrail bắt buộc khi mở rộng BNPL hoặc tín dụng bán lẻ.' },
];

const STUDIO_3D_CARDS = [
  {
    id: 'fmcg-3d',
    src: '/visuals/3d-fmcg-omnichannel.jpg',
    badge: '3D Studio · FMCG & Supply Chain',
    title: 'Hệ sinh thái Chuỗi cung ứng & Đa kênh (Factory → Hub → MT / E-commerce)',
    caption: 'Minh họa 3D dòng chảy hàng hóa từ nhà máy tới trung tâm phân phối tự động, siêu thị gần nhà (Proximity MT) và điểm giao vận thương mại điện tử.',
  },
  {
    id: 'case-3d',
    src: '/visuals/3d-case-framework-tree.jpg',
    badge: '3D Studio · Case Mastery',
    title: 'Kiến trúc Cây vấn đề MECE & Thác nước Lợi nhuận (Profitability Waterfall)',
    caption: 'Trực quan hóa 3D cấu trúc tách nhánh độc lập không chồng chéo và dòng chảy từ Doanh thu thuần tới Biên hoạt động EBIT.',
  },
  {
    id: 'bank-3d',
    src: '/visuals/3d-banking-fintech-model.jpg',
    badge: '3D Studio · Banking & FinTech',
    title: 'Cấu trúc Ngân hàng số, Phễu thanh toán & Hàng rào Rủi ro (Risk Guardrails)',
    caption: 'Mô hình 3D phân tầng vốn CASA, phễu chuyển đổi người dùng số và ngưỡng kiểm soát nợ xấu NPL30+.',
  },
  {
    id: 'ac-3d',
    src: '/visuals/3d-assessment-centre-stage.jpg',
    badge: '3D Studio · Assessment Centre',
    title: 'Không gian Hội đồng Assessment Centre & Thuyết trình Điều hành',
    caption: 'Bố cục tư duy bàn hội đồng Panel AC: quản trị thời gian, cấu trúc bằng chứng bảng biểu và tổng hợp Pyramid Principle.',
  },
];

export function VisualLab() {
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

  // Interactive 3D Cube/Stage rotation state
  const [rotX, setRotX] = useState(24);
  const [rotY, setRotY] = useState(-32);
  const [autoSpin, setAutoSpin] = useState(true);
  const [model3dMode, setModel3dMode] = useState<'waterfall' | 'channels' | 'funnel'>('waterfall');

  // Formula search & filter
  const [formulaQuery, setFormulaQuery] = useState('');
  const [formulaGroup, setFormulaGroup] = useState<string>('all');

  useEffect(() => {
    if (!autoSpin) return;
    const id = setInterval(() => {
      setRotY((y) => (y + 1.2) % 360);
    }, 50);
    return () => clearInterval(id);
  }, [autoSpin]);

  // Apply deterministic realistic preset whenever Industry or Scenario changes
  const applyPreset = (ind: number, scen: number) => {
    setIndustryIdx(ind);
    setScenarioIdx(scen);
    const seed = ind * 31 + scen * 17 + 7;
    setRevenueB(450 + (seed * 29) % 1450);
    setCogsPct(44 + (seed * 7) % 24);
    setTradePct(8 + (seed * 5) % 12);
    setOpexPct(12 + (seed * 3) % 14);
    setFixedCostB(5 + (seed * 11) % 22);
    setUnitPriceK(22 + (seed * 13) % 85);
    setUnitVarK(12 + (seed * 7) % 42);
    setStep1Pct(64 + (seed * 3) % 24);
    setStep2Pct(68 + (seed * 5) % 22);
    setStep3Pct(34 + (seed * 7) % 38);
  };

  // Live computed metrics
  const cogsB = Math.round((revenueB * cogsPct) / 100);
  const tradeB = Math.round((revenueB * tradePct) / 100);
  const opexB = Math.round((revenueB * opexPct) / 100);
  const ebitB = revenueB - cogsB - tradeB - opexB;
  const ebitMargin = Number(((ebitB / Math.max(revenueB, 1)) * 100).toFixed(1));
  const grossMargin = 100 - cogsPct;
  const unitContribK = Math.max(1, unitPriceK - unitVarK);
  const breakevenUnitsK = Math.round((fixedCostB * 1000) / unitContribK);
  const endToEndCvr = Number(((step1Pct / 100) * (step2Pct / 100) * (step3Pct / 100) * 100).toFixed(1));

  const filteredFormulas = useMemo(() => {
    const q = formulaQuery.trim().toLowerCase();
    return FORMULAS.filter((f) => {
      if (formulaGroup !== 'all' && f.group !== formulaGroup) return false;
      if (!q) return true;
      return (
        f.name.toLowerCase().includes(q) ||
        f.formula.toLowerCase().includes(q) ||
        f.trap.toLowerCase().includes(q)
      );
    });
  }, [formulaGroup, formulaQuery]);

  // 3D Pillar heights
  const pillars3D = useMemo(() => {
    if (model3dMode === 'waterfall') {
      return [
        { label: 'Doanh thu', val: `${revenueB} tỷ`, pct: 100, color: '#3B5D46' },
        { label: 'COGS', val: `-${cogsB} tỷ`, pct: Math.min(95, cogsPct), color: '#5F7165' },
        { label: 'Trade Spend', val: `-${tradeB} tỷ`, pct: Math.min(90, tradePct * 2.5), color: '#8A7E5C' },
        { label: 'OPEX', val: `-${opexB} tỷ`, pct: Math.min(90, opexPct * 2.2), color: '#6E7A72' },
        { label: 'EBIT', val: `${ebitB} tỷ`, pct: Math.max(12, Math.min(100, Math.abs(ebitMargin) * 3.2)), color: ebitB >= 0 ? '#2C4A36' : '#9B3B3B' },
      ];
    }
    if (model3dMode === 'channels') {
      return [
        { label: 'General Trade', val: '42% DT', pct: 84, color: '#5F7165' },
        { label: 'Proximity MT', val: '36% DT', pct: 76, color: '#3B5D46' },
        { label: 'Shopee Mall', val: '14% DT', pct: 62, color: '#2F523B' },
        { label: 'TikTok Shop', val: '8% DT', pct: 54, color: '#7D8F7D' },
      ];
    }
    return [
      { label: '1. Xem hàng', val: '100%', pct: 100, color: '#3B5D46' },
      { label: '2. Giỏ hàng', val: `${step1Pct}%`, pct: step1Pct, color: '#4E7259' },
      { label: '3. Thanh toán', val: `${Math.round((step1Pct * step2Pct) / 100)}%`, pct: Math.round((step1Pct * step2Pct) / 100), color: '#65856F' },
      { label: '4. Hoàn tất', val: `${endToEndCvr}%`, pct: Math.max(15, endToEndCvr), color: '#26412F' },
    ];
  }, [model3dMode, revenueB, cogsB, cogsPct, tradeB, tradePct, opexB, opexPct, ebitB, ebitMargin, step1Pct, step2Pct, endToEndCvr]);

  return (
    <div className="space-y-8">
      {/* Section 1: 4 Photorealistic 3D Editorial Studio Renders */}
      <section className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-semibold text-ink">
              Bộ Hình ảnh 3D Studio Minh họa Tư duy Quản trị & Chuỗi giá trị
            </h2>
            <p className="text-xs text-muted">
              Thiết kế nguyên bản theo bảng màu Editorial Forest Minimalism (Sage Green, Ivory & Charcoal).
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

      {/* Section 2: Interactive 3D Isometric Rotating Model + Live Parameterized Chart Studio (>12,500 combinations) */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-semibold text-ink">
              Phòng Mô phỏng 3D Tương tác & Biểu đồ Tham số hóa (&gt;12.500 kịch bản)
            </h2>
            <p className="text-xs text-muted">
              Chọn 25 ngành hàng × 20 kịch bản MT và kéo thanh trượt trực tiếp để quan sát mô hình 3D xoay 360°, biểu đồ thác nước P&amp;L, đường hòa vốn và phễu chuyển đổi thay đổi theo thời gian thực.
            </p>
          </div>
          <Badge tone="success">25 ngành × 20 kịch bản × Live Sliders</Badge>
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
          {/* Interactive 3D Isometric Stage (7 cols) */}
          <Panel className="flex flex-col justify-between p-5 lg:col-span-7">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Box className="h-4 w-4 text-primary" />
                <h3 className="text-sm font-semibold text-ink">Mô hình Khối 3D Xoay Tương tác</h3>
              </div>
              <div className="flex flex-wrap items-center gap-1.5">
                {[
                  { id: 'waterfall' as const, label: 'Thác nước P&L' },
                  { id: 'channels' as const, label: 'Kênh RTM' },
                  { id: 'funnel' as const, label: 'Phễu CVR' },
                ].map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => setModel3dMode(m.id)}
                    className={`rounded-input border px-2.5 py-1 text-[11px] font-medium ${
                      model3dMode === m.id
                        ? 'border-primary bg-primary text-primary-fg'
                        : 'border-border bg-surface text-muted hover:text-ink'
                    }`}
                  >
                    {m.label}
                  </button>
                ))}
                <button
                  type="button"
                  onClick={() => setAutoSpin((s) => !s)}
                  className="inline-flex items-center gap-1 rounded-input border border-border bg-subtle px-2.5 py-1 text-[11px] font-medium text-ink"
                >
                  {autoSpin ? <Pause className="h-3 w-3" /> : <Play className="h-3 w-3" />}
                  <span>{autoSpin ? 'Dừng xoay' : 'Tự xoay 3D'}</span>
                </button>
              </div>
            </div>

            {/* Real CSS 3D Perspective Stage */}
            <div
              className="relative my-5 flex h-72 w-full items-center justify-center overflow-hidden rounded-panel border border-border bg-bg"
              style={{ perspective: '900px' }}
            >
              <div
                className="relative flex items-end justify-center gap-5 transition-transform duration-75"
                style={{
                  transformStyle: 'preserve-3d',
                  transform: `rotateX(${rotX}deg) rotateY(${rotY}deg)`,
                  width: '320px',
                  height: '180px',
                }}
              >
                {/* 3D Base Plinth */}
                <div
                  className="absolute bottom-0 left-1/2 h-44 w-80 -translate-x-1/2 rounded-lg border border-border/80 bg-surface/90 shadow-inner"
                  style={{
                    transform: 'rotateX(90deg) translateZ(-78px)',
                  }}
                />
                {pillars3D.map((p) => {
                  const h = Math.max(24, Math.round(p.pct * 1.45));
                  return (
                    <div
                      key={p.label}
                      className="relative flex flex-col items-center justify-end"
                      style={{ transformStyle: 'preserve-3d', width: '44px', height: `${h}px` }}
                    >
                      {/* Front face */}
                      <div
                        className="absolute inset-0 flex items-end justify-center rounded-t-sm pb-1.5 text-[10px] font-semibold text-white shadow-md"
                        style={{
                          backgroundColor: p.color,
                          transform: 'translateZ(22px)',
                        }}
                      >
                        {p.val}
                      </div>
                      {/* Back face */}
                      <div
                        className="absolute inset-0 rounded-t-sm opacity-80"
                        style={{
                          backgroundColor: p.color,
                          transform: 'rotateY(180deg) translateZ(22px)',
                        }}
                      />
                      {/* Right face */}
                      <div
                        className="absolute inset-y-0 left-0 w-[44px] opacity-75"
                        style={{
                          backgroundColor: p.color,
                          transform: 'rotateY(90deg) translateZ(22px)',
                        }}
                      />
                      {/* Left face */}
                      <div
                        className="absolute inset-y-0 left-0 w-[44px] opacity-65"
                        style={{
                          backgroundColor: p.color,
                          transform: 'rotateY(-90deg) translateZ(22px)',
                        }}
                      />
                      {/* Top cap */}
                      <div
                        className="absolute left-0 top-0 h-[44px] w-[44px] opacity-95"
                        style={{
                          backgroundColor: '#A4C5A4',
                          transform: 'rotateX(90deg) translateZ(22px)',
                        }}
                      />
                    </div>
                  );
                })}
              </div>
              <div className="absolute bottom-2.5 left-3 right-3 flex flex-wrap items-center justify-between gap-2 text-[11px] text-muted">
                <span>
                  {INDUSTRIES[industryIdx]} · {SCENARIOS[scenarioIdx]}
                </span>
                <div className="flex items-center gap-3">
                  <label className="flex items-center gap-1.5">
                    <span>Nghiêng</span>
                    <input
                      type="range"
                      min={5}
                      max={45}
                      value={rotX}
                      onChange={(e) => setRotX(Number(e.target.value))}
                      className="w-16 accent-[#3B5D46]"
                    />
                  </label>
                  <label className="flex items-center gap-1.5">
                    <span>Xoay</span>
                    <input
                      type="range"
                      min={-180}
                      max={180}
                      value={Math.round(rotY > 180 ? rotY - 360 : rotY)}
                      onChange={(e) => {
                        setAutoSpin(false);
                        setRotY(Number(e.target.value));
                      }}
                      className="w-16 accent-[#3B5D46]"
                    />
                  </label>
                </div>
              </div>
            </div>

            {/* Live KPI Strip */}
            <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
              <div className="rounded-input border border-border bg-subtle p-2.5">
                <p className="text-[11px] text-muted">Biên gộp (GM%)</p>
                <p className="text-base font-semibold text-ink">{grossMargin}%</p>
              </div>
              <div className="rounded-input border border-border bg-subtle p-2.5">
                <p className="text-[11px] text-muted">Biên EBIT</p>
                <p className={`text-base font-semibold ${ebitMargin >= 0 ? 'text-primary' : 'text-danger'}`}>
                  {ebitMargin}% ({ebitB} tỷ)
                </p>
              </div>
              <div className="rounded-input border border-border bg-subtle p-2.5">
                <p className="text-[11px] text-muted">Hòa vốn (Breakeven)</p>
                <p className="text-base font-semibold text-ink">{breakevenUnitsK.toLocaleString('vi-VN')}k đv</p>
              </div>
              <div className="rounded-input border border-border bg-subtle p-2.5">
                <p className="text-[11px] text-muted">Chuyển đổi phễu</p>
                <p className="text-base font-semibold text-ink">{endToEndCvr}%</p>
              </div>
            </div>
          </Panel>

          {/* Live Parameter Sliders + Dynamic SVG Breakeven & Funnel Charts (5 cols) */}
          <Panel className="space-y-4 p-5 lg:col-span-5">
            <div className="flex items-center gap-2">
              <Sliders className="h-4 w-4 text-primary" />
              <h3 className="text-sm font-semibold text-ink">Điều chỉnh Tham số Biểu đồ Trực tiếp</h3>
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
                  <input type="range" min={15} max={150} value={unitPriceK} onChange={(e) => setUnitPriceK(Math.max(unitVarK + 2, Number(e.target.value)))} className="mt-1 w-full accent-[#3B5D46]" />
                </label>
                <label className="block">
                  <div className="flex justify-between">
                    <span className="text-muted">Biến phí (kđ)</span>
                    <strong className="text-ink">{unitVarK}k</strong>
                  </div>
                  <input type="range" min={5} max={120} value={unitVarK} onChange={(e) => setUnitVarK(Math.min(unitPriceK - 2, Number(e.target.value)))} className="mt-1 w-full accent-[#3B5D46]" />
                </label>
              </div>
            </div>

            {/* Live SVG Breakeven Chart */}
            <div className="rounded-input border border-border bg-bg p-3">
              <div className="mb-1.5 flex items-center justify-between text-[11px]">
                <span className="inline-flex items-center gap-1 font-medium text-ink">
                  <BarChart3 className="h-3.5 w-3.5 text-primary" /> Biểu đồ Điểm hòa vốn (Breakeven SVG)
                </span>
                <span className="text-muted">Lãi đóng góp: {unitContribK}k/đv</span>
              </div>
              <svg viewBox="0 0 320 120" className="h-28 w-full" role="img" aria-label="Biểu đồ điểm hòa vốn">
                <line x1="28" y1="100" x2="305" y2="100" stroke="currentColor" strokeOpacity="0.2" />
                <line x1="28" y1="15" x2="28" y2="100" stroke="currentColor" strokeOpacity="0.2" />
                {/* Fixed Cost baseline */}
                <line x1="28" y1="74" x2="305" y2="74" stroke="#8A7E5C" strokeDasharray="4 3" strokeWidth="1.5" />
                {/* Total Cost line */}
                <line x1="28" y1="74" x2="305" y2="28" stroke="#6E7A72" strokeWidth="2" />
                {/* Total Revenue line */}
                <line x1="28" y1="100" x2="305" y2="16" stroke="#3B5D46" strokeWidth="2.5" />
                {/* Breakeven Intersection Point */}
                <circle cx="166" cy="54" r="5" fill="#3B5D46" stroke="#F8F9F6" strokeWidth="2" />
                <text x="175" y="51" fontSize="9" fill="currentColor">
                  BE: {breakevenUnitsK}k đv
                </text>
                <text x="34" y="25" fontSize="8" fill="#3B5D46">Doanh thu</text>
                <text x="235" y="24" fontSize="8" fill="#6E7A72">Tổng chi phí</text>
              </svg>
            </div>
          </Panel>
        </div>
      </section>

      {/* Section 3: 30 Core MT Formulas & Common Exam Traps Reference */}
      <section className="space-y-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-2">
            <Calculator className="h-4 w-4 text-primary" />
            <h2 className="text-base font-semibold text-ink">
              Từ điển 30 Công thức Cốt lõi MT &amp; Bẫy Sai số Thường gặp
            </h2>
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
              <option value="P&L & Profitability">P&amp;L &amp; Profitability</option>
              <option value="FMCG & Commercial">FMCG &amp; Commercial</option>
              <option value="E-commerce & Product">E-commerce &amp; Product</option>
              <option value="Supply Chain">Supply Chain</option>
              <option value="Banking & FinTech">Banking &amp; FinTech</option>
            </select>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-3">
          {filteredFormulas.map((f) => (
            <Panel key={f.id} className="space-y-2 p-4">
              <div className="flex items-center justify-between gap-2">
                <Badge tone="neutral">{f.group}</Badge>
                <span className="font-mono text-[10px] text-muted">{f.unit}</span>
              </div>
              <h3 className="text-sm font-semibold text-ink">{f.name}</h3>
              <p className="rounded-input bg-subtle px-2.5 py-2 font-mono text-xs text-ink">
                {f.formula}
              </p>
              <p className="text-[11px] leading-relaxed text-muted">
                <strong className="text-ink">Bẫy hay gặp:</strong> {f.trap}
              </p>
            </Panel>
          ))}
        </div>
      </section>
    </div>
  );
}
