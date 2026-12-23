'use client';

import React, { useMemo, useState } from 'react';
import { Award, Flame, Gamepad2, RotateCcw, ShieldCheck, TrendingUp, Zap } from 'lucide-react';
import { Badge, Button, Panel } from '@/components/ui';

interface DecisionOption {
  id: 'A' | 'B' | 'C';
  label: string;
  tag: string;
  dRevenue: number;
  dEbitPp: number;
  dOtif: number;
  dCash: number;
  dMorale: number;
  isOptimal: boolean;
  debrief: string;
}

interface GameEventCard {
  id: string;
  sector: string;
  headline: string;
  situation: string;
  options: DecisionOption[];
}

const EVENT_DECK: GameEventCard[] = [
  {
    id: 'ev1',
    sector: 'FMCG · Modern Trade',
    headline: 'Chuỗi Minimart đòi tăng chiết khấu niêm yết +4% ngay trước cao điểm hè',
    situation:
      'Đối tác Modern Trade chiếm 32% sản lượng yêu cầu tăng Slotting Fee & chiết khấu thương mại thêm 4% nếu không sẽ giảm mặt trưng bày trên kệ.',
    options: [
      {
        id: 'A',
        label: 'Chấp nhận giảm giá ngay 4% để giữ toàn bộ kệ trưng bày',
        tag: 'Nhượng bộ nhanh',
        dRevenue: 25,
        dEbitPp: -2.8,
        dOtif: 0,
        dCash: -18,
        dMorale: -4,
        isOptimal: false,
        debrief: 'Giữ được sản lượng nhưng ăn mòn trực tiếp biên EBIT và tạo tiền lệ xấu cho các chuỗi khác.',
      },
      {
        id: 'B',
        label: 'Đàm phán JBP: Đổi 2% ngân sách kích hoạt gắn KPI sản lượng + độc quyền SKU biên cao',
        tag: 'Joint Business Planning',
        dRevenue: 55,
        dEbitPp: 1.6,
        dOtif: 1,
        dCash: 15,
        dMorale: 8,
        isOptimal: true,
        debrief: 'Chuẩn tư duy Trade Marketing MT: chuyển chiết khấu cố định thành đầu tư tăng trưởng có điều kiện (Pay-for-Performance).',
      },
      {
        id: 'C',
        label: 'Rút hàng khỏi chuỗi và chuyển toàn bộ sang tạp hóa GT',
        tag: 'Cứng rắn cực đoan',
        dRevenue: -75,
        dEbitPp: -1.2,
        dOtif: -3,
        dCash: -25,
        dMorale: -10,
        isOptimal: false,
        debrief: 'Mất ngay 32% đầu ra trong khi kênh GT cần 6–9 tháng mới hấp thụ nổi sản lượng dư.',
      },
    ],
  },
  {
    id: 'ev2',
    sector: 'Supply Chain · Tết Peak',
    headline: 'Thiếu 30% xe tải lạnh thuê ngoài 3 tuần trước Tết & tồn kho nhóm C tăng mạnh',
    situation:
      'Sản lượng Tết tăng gấp 2,4 lần nhưng đội xe lạnh quá tải, OTIF có nguy cơ rơi xuống 82% và 20 SKU hộp quà nhóm C dự báo sai số 48%.',
    options: [
      {
        id: 'A',
        label: 'Áp dụng Packaging Postponement cho nhóm C + thưởng nhận hàng sớm tuần T-2 cho siêu thị',
        tag: 'S&OP Postponement',
        dRevenue: 60,
        dEbitPp: 2.2,
        dOtif: 5,
        dCash: 28,
        dMorale: 10,
        isOptimal: true,
        debrief: 'Xuất sắc! Dàn phẳng lịch giao hàng (Load Leveling) giữ OTIF >95% và tránh hàng chục tỷ thanh lý sau Tết.',
      },
      {
        id: 'B',
        label: 'Thuê xe lạnh khẩn cấp ngoài thị trường với giá gấp 2,5 lần để giao bằng mọi giá',
        tag: 'Chữa cháy tốn kém',
        dRevenue: 30,
        dEbitPp: -3.1,
        dOtif: 2,
        dCash: -35,
        dMorale: -2,
        isOptimal: false,
        debrief: 'Bảo vệ được một phần OTIF nhưng chi phí logistics khẩn cấp thổi bay toàn bộ lợi nhuận mùa Tết.',
      },
      {
        id: 'C',
        label: 'Cắt giảm 40% đơn hàng của các siêu thị lớn để giữ chi phí vận tải',
        tag: 'Cắt doanh số',
        dRevenue: -85,
        dEbitPp: -0.8,
        dOtif: -9,
        dCash: -10,
        dMorale: -8,
        isOptimal: false,
        debrief: 'Gây đứt hàng nghiêm trọng trên kệ (OSA tụt mạnh) và mất khách vào tay đối thủ ngay mùa cao điểm.',
      },
    ],
  },
  {
    id: 'ev3',
    sector: 'E-commerce · Product BA',
    headline: 'Bản cập nhật App v4.8 làm rớt 40% bước xác nhận OTP riêng trên Android',
    situation:
      'Tỷ lệ hoàn tất đơn hàng trên Android giảm từ 55% xuống 33% suốt 48 giờ, trong khi iOS và Mobile Web vẫn bình thường.',
    options: [
      {
        id: 'A',
        label: 'Đổ thêm 20 tỷ ngân sách quảng cáo TikTok để bù lại lượng đơn bị mất',
        tag: 'Đổ tiền vào phễu thủng',
        dRevenue: 10,
        dEbitPp: -2.9,
        dOtif: -2,
        dCash: -30,
        dMorale: -6,
        isOptimal: false,
        debrief: 'Tăng traffic vào một phễu thanh toán đang hỏng chỉ làm tăng CAC và tỷ lệ người dùng tức giận.',
      },
      {
        id: 'B',
        label: 'Họp khẩn Engineering rollback SDK cổng thanh toán Android + bật fallback ví/COD tức thì',
        tag: 'Funnel Root-Cause Fix',
        dRevenue: 50,
        dEbitPp: 1.8,
        dOtif: 3,
        dCash: 22,
        dMorale: 9,
        isOptimal: true,
        debrief: 'Chuẩn Business Analyst MT: khoanh đúng tầng (Bước 3 × Android), vá điểm gãy kỹ thuật ngay thay vì đốt tiền Marketing.',
      },
      {
        id: 'C',
        label: 'Chờ tới kỳ release v4.9 cuối tháng sau rồi gộp sửa một thể',
        tag: 'Chậm trễ nghiêm trọng',
        dRevenue: -65,
        dEbitPp: -2.0,
        dOtif: -4,
        dCash: -20,
        dMorale: -7,
        isOptimal: false,
        debrief: 'Mỗi ngày trì hoãn mất hàng tỷ GMV và khiến khách hàng chuyển sang sàn đối thủ.',
      },
    ],
  },
  {
    id: 'ev4',
    sector: 'FinTech · Risk Guardrails',
    headline: 'Ra mắt tính năng Mua trước Trả sau (BNPL): Hội đồng Rủi ro đặt trần NPL30+ ≤ 2,5%',
    situation:
      'Đội Growth muốn mở BNPL cho toàn bộ 12 triệu người dùng ngay ngày đầu, nhưng nhóm Tier C (khách mới) có lịch sử hoàn hủy COD tới 14,2%.',
    options: [
      {
        id: 'A',
        label: 'Mở đại trà cho cả 12 triệu người dùng để tối đa hóa GMV quý này',
        tag: 'Tăng trưởng mù rủi ro',
        dRevenue: 80,
        dEbitPp: -4.2,
        dOtif: -3,
        dCash: -45,
        dMorale: -5,
        isOptimal: false,
        debrief: 'NPL30+ vọt lên 6,8%, vượt xa trần 2,5% của Hội đồng Rủi ro và gây trích lập dự phòng nợ xấu khổng lồ.',
      },
      {
        id: 'B',
        label: 'Pilot 90 ngày chỉ Whitelist nhóm Tier A (hoàn hủy <2%), hạn mức bậc thang 1,5 triệu + đo holdout 10%',
        tag: 'Risk-Gated Pilot',
        dRevenue: 55,
        dEbitPp: 2.1,
        dOtif: 2,
        dCash: 20,
        dMorale: 8,
        isOptimal: true,
        debrief: 'Chuẩn Product Strategy: dùng tín hiệu thay thế (lịch sử COD & thâm niên ví) để giữ NPL30+ dưới 1,8% mà vẫn tăng AOV.',
      },
      {
        id: 'C',
        label: 'Hủy hẳn dự án BNPL vì sợ rủi ro nợ xấu',
        tag: 'Bỏ lỡ cơ hội',
        dRevenue: -20,
        dEbitPp: 0.2,
        dOtif: 0,
        dCash: 0,
        dMorale: -6,
        isOptimal: false,
        debrief: 'An toàn tuyệt đối nhưng mất động lực tăng AOV và để đối thủ chiếm tệp khách hàng trung thành Tier A.',
      },
    ],
  },
  {
    id: 'ev5',
    sector: 'Retail · Fresh Shrinkage',
    headline: 'Hao hụt rau củ tươi sống (Shrinkage) tăng vọt từ 3,0% lên 5,5% doanh thu',
    situation:
      'Doanh thu mỗi cửa hàng tăng +6% nhưng biên EBIT rơi mạnh vì hàng tươi sống hủy cuối ngày quá nhiều.',
    options: [
      {
        id: 'A',
        label: 'Cắt giảm 50% danh mục rau củ tươi sống để giảm tỷ lệ hủy',
        tag: 'Mất traffic lõi',
        dRevenue: -70,
        dEbitPp: -0.9,
        dOtif: -2,
        dCash: -10,
        dMorale: -5,
        isOptimal: false,
        debrief: 'Thực phẩm tươi sống là "traffic driver" kéo khách vào cửa hàng hàng ngày; cắt bỏ sẽ làm sập cả doanh thu hàng khô.',
      },
      {
        id: 'B',
        label: 'Áp dụng dự báo đặt hàng theo khung giờ + tem giảm giá động 30% sau 19:00 + kiểm chuỗi lạnh',
        tag: 'Dynamic Markdown & Cold-Chain',
        dRevenue: 35,
        dEbitPp: 2.6,
        dOtif: 3,
        dCash: 25,
        dMorale: 7,
        isOptimal: true,
        debrief: 'Giữ trọn lượng khách ghé cửa hàng đồng thời kéo Shrinkage về 3,0%, thu hồi ngay +2,5 điểm % EBIT!',
      },
      {
        id: 'C',
        label: 'Tăng giá bán lẻ thêm 8% để bù lỗ hao hụt',
        tag: 'Đẩy chi phí sang khách',
        dRevenue: -45,
        dEbitPp: -0.5,
        dOtif: 0,
        dCash: -8,
        dMorale: -4,
        isOptimal: false,
        debrief: 'Hàng tươi sống cực kỳ nhạy giá; tăng giá 8% làm khách chuyển ngay sang chợ truyền thống và đối thủ.',
      },
    ],
  },
  {
    id: 'ev6',
    sector: 'Regional · ASEAN Market Entry',
    headline: 'Chọn thị trường xuất khẩu Sữa hạt đầu tiên: Philippines vs Malaysia',
    situation:
      'Philippines (195M USD, phân mảnh, đăng ký FDA 4 tháng) vs Malaysia (140M USD, Top 3 chiếm 68%, bắt buộc chứng nhận Halal JAKIM).',
    options: [
      {
        id: 'A',
        label: 'Vào Philippines Năm 1 qua đối tác Modern Trade Manila, song song nâng cấp chuẩn Halal mở Malaysia Năm 2',
        tag: 'Phased Regional Entry',
        dRevenue: 75,
        dEbitPp: 1.9,
        dOtif: 2,
        dCash: 18,
        dMorale: 10,
        isOptimal: true,
        debrief: 'Tư duy chiến lược quốc tế mẫu mực: ăn ngay thị trường lớn & phân mảnh trước, chuẩn bị bài bản rào cản Halal cho pha 2.',
      },
      {
        id: 'B',
        label: 'Đổ toàn bộ vốn mở cả 2 nước cùng lúc trong 6 tháng đầu',
        tag: 'Dàn trải quá sức',
        dRevenue: 20,
        dEbitPp: -3.0,
        dOtif: -6,
        dCash: -40,
        dMorale: -8,
        isOptimal: false,
        debrief: 'Chưa có chứng nhận Halal JAKIM khiến hàng bị tắc tại Malaysia và làm cạn dòng tiền.',
      },
      {
        id: 'C',
        label: 'Tự xây nhà máy 100 triệu USD tại Malaysia trước khi có đơn hàng đầu tiên',
        tag: 'CAPEX rủi ro cao',
        dRevenue: 0,
        dEbitPp: -2.5,
        dOtif: 0,
        dCash: -55,
        dMorale: -4,
        isOptimal: false,
        debrief: 'Khóa chết vốn cố định khi chưa kiểm chứng product-market fit tại nước sở tại.',
      },
    ],
  },
  {
    id: 'ev7',
    sector: 'HR & CEO · Talent Retention',
    headline: '45% Management Trainee nghỉ việc ở tháng thứ 15–22 trước khi lên Assistant Manager',
    situation:
      'Exit interview chỉ ra 63% thiếu rõ ràng về vị trí đích (Landing Role) và 52% bị giao việc hành chính rời rạc.',
    options: [
      {
        id: 'A',
        label: 'Chỉ tăng lương cứng thêm 20% mà giữ nguyên quy trình luân chuyển cũ',
        tag: 'Sai nguyên nhân gốc',
        dRevenue: 0,
        dEbitPp: -1.8,
        dOtif: 0,
        dCash: -22,
        dMorale: 2,
        isOptimal: false,
        debrief: 'Tốn ngân sách lớn nhưng không giải quyết 2 nguyên nhân hàng đầu là sự bất định Landing Role (63%) và chất lượng coaching (52%).',
      },
      {
        id: 'B',
        label: 'Bắt buộc Project Charter mỗi kỳ rotation + công bố bản đồ Landing Role tháng 13 + Review mốc 12 tháng',
        tag: 'Systemic People Fix',
        dRevenue: 30,
        dEbitPp: 1.5,
        dOtif: 3,
        dCash: 16,
        dMorale: 14,
        isOptimal: true,
        debrief: 'Đánh trúng 100% điểm gãy hành trình nhân tài, bảo toàn hàng tỷ đồng chi phí đào tạo mỗi khóa MT.',
      },
      {
        id: 'C',
        label: 'Yêu cầu ký hợp đồng ràng buộc phạt tiền nếu nghỉ trước 3 năm',
        tag: 'Ép buộc phản tác dụng',
        dRevenue: -15,
        dEbitPp: -0.5,
        dOtif: -2,
        dCash: 0,
        dMorale: -15,
        isOptimal: false,
        debrief: 'Làm giảm mạnh sức hút thương hiệu tuyển dụng (Employer Branding) và khiến ứng viên giỏi rời bỏ ngay từ vòng nộp đơn.',
      },
    ],
  },
  {
    id: 'ev8',
    sector: 'Marketing · Shoppertainment',
    headline: 'Doanh thu TikTok Shop tăng +40% nhưng lợi nhuận ròng lại âm vì phí sàn & hoa hồng KOL',
    situation:
      'Đội E-commerce đang bán các SKU giá rẻ 39k chịu phí vận chuyển, phí sàn và hoa hồng affiliate lên tới 38%.',
    options: [
      {
        id: 'A',
        label: 'Thiết kế Combo độc quyền giá trị cao (AOV ≥ 199k) + chuyển ngân sách sang phiên Mega-Live hiệu suất cao',
        tag: 'AOV & Mix Engineering',
        dRevenue: 65,
        dEbitPp: 2.4,
        dOtif: 1,
        dCash: 26,
        dMorale: 8,
        isOptimal: true,
        debrief: 'Kéo AOV lên gấp 4 lần giúp giãn tỷ trọng phí giao hàng cố định và đưa kênh Shoppertainment có lãi ròng bền vững!',
      },
      {
        id: 'B',
        label: 'Tăng hoa hồng KOL lên 25% để đẩy thêm sản lượng SKU 39k',
        tag: 'Bán càng nhiều lỗ càng sâu',
        dRevenue: 45,
        dEbitPp: -3.5,
        dOtif: -1,
        dCash: -32,
        dMorale: -3,
        isOptimal: false,
        debrief: 'Kinh tế đơn vị âm thì tăng quy mô chỉ làm lỗ ròng phình to nhanh hơn.',
      },
      {
        id: 'C',
        label: 'Đóng gian hàng TikTok Shop vĩnh viễn',
        tag: 'Bỏ kênh tăng trưởng',
        dRevenue: -60,
        dEbitPp: 0.4,
        dOtif: 0,
        dCash: -10,
        dMorale: -7,
        isOptimal: false,
        debrief: 'Mất kênh tiếp cận Gen Z số 1 Việt Nam thay vì tối ưu cơ cấu giỏ hàng (Price-Pack Architecture).',
      },
    ],
  },
];

function shuffleDeck(deck: GameEventCard[]): GameEventCard[] {
  const copy = [...deck];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j]!, copy[i]!];
  }
  return copy.slice(0, 6);
}

export function MtStrategyGame() {
  const [deck, setDeck] = useState<GameEventCard[]>(() => EVENT_DECK.slice(0, 6));
  const [quarter, setQuarter] = useState(1);
  const [revenue, setRevenue] = useState(500);
  const [ebitMargin, setEbitMargin] = useState(12.0);
  const [otif, setOtif] = useState(93);
  const [cash, setCash] = useState(150);
  const [morale, setMorale] = useState(80);
  const [score, setScore] = useState(0);
  const [streak, setStreak] = useState(0);
  const [lastOutcome, setLastOutcome] = useState<{
    option: DecisionOption;
    pointsEarned: number;
  } | null>(null);
  const [finished, setFinished] = useState(false);

  const currentCard = deck[quarter - 1];

  const handleChoose = (opt: DecisionOption) => {
    if (lastOutcome || finished) return;
    const nextStreak = opt.isOptimal ? streak + 1 : 0;
    const multiplier = opt.isOptimal ? Math.min(3, 1 + Math.floor(nextStreak / 2)) : 1;
    const pointsEarned = (opt.isOptimal ? 250 : 60) * multiplier;

    setRevenue((r) => Math.max(100, r + opt.dRevenue));
    setEbitMargin((m) => Number(Math.max(-5, Math.min(35, m + opt.dEbitPp)).toFixed(1)));
    setOtif((o) => Math.max(50, Math.min(100, o + opt.dOtif)));
    setCash((c) => Math.max(0, c + opt.dCash));
    setMorale((m) => Math.max(20, Math.min(100, m + opt.dMorale)));
    setStreak(nextStreak);
    setScore((s) => s + pointsEarned);
    setLastOutcome({ option: opt, pointsEarned });
  };

  const handleNextQuarter = () => {
    setLastOutcome(null);
    if (quarter >= deck.length) {
      setFinished(true);
    } else {
      setQuarter((q) => q + 1);
    }
  };

  const handleRestart = () => {
    setDeck(shuffleDeck(EVENT_DECK));
    setQuarter(1);
    setRevenue(500);
    setEbitMargin(12.0);
    setOtif(93);
    setCash(150);
    setMorale(80);
    setScore(0);
    setStreak(0);
    setLastOutcome(null);
    setFinished(false);
  };

  const finalRank = useMemo(() => {
    if (score >= 2200 && ebitMargin >= 15 && otif >= 95) {
      return { grade: 'S', title: 'Fast-Track Future Director (Top 1% Panel AC)', tone: 'success' as const };
    }
    if (score >= 1400 && ebitMargin >= 12) {
      return { grade: 'A', title: 'Outstanding Management Trainee Offer', tone: 'primary' as const };
    }
    if (score >= 900) {
      return { grade: 'B', title: 'Promising Commercial Analyst', tone: 'warning' as const };
    }
    return { grade: 'C', title: 'Cần luyện thêm Tư duy Trade-off & P&L', tone: 'neutral' as const };
  }, [score, ebitMargin, otif]);

  return (
    <Panel className="space-y-5 border-primary/30 p-5 sm:p-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-4">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <Gamepad2 className="h-5 w-5 text-primary" />
            <h2 className="text-base font-semibold text-ink">
              Game Mô phỏng: MT Executive Tycoon (6 Quý Điều hành Doanh nghiệp)
            </h2>
            <Badge tone="primary">Interactive Boardroom Game</Badge>
          </div>
          <p className="text-xs text-muted">
            Vào vai Quản trị viên Tập sự điều hành P&amp;L, Chuỗi cung ứng và Tăng trưởng trong 6 quý liên tiếp. Chọn đúng quyết định tối ưu để kích hoạt chuỗi Combo điểm ×2 / ×3!
          </p>
        </div>

        <div className="flex items-center gap-2">
          {streak >= 2 ? (
            <Badge tone="warning">
              <Flame className="mr-1 inline h-3.5 w-3.5" />
              Combo ×{Math.min(3, 1 + Math.floor(streak / 2))} ({streak} chuỗi chuẩn)
            </Badge>
          ) : null}
          <Badge tone="success">Điểm AC: {score.toLocaleString('vi-VN')}</Badge>
          <Button variant="secondary" size="sm" onClick={handleRestart}>
            <RotateCcw className="h-3.5 w-3.5" />
            <span>Chơi lại</span>
          </Button>
        </div>
      </div>

      {/* Live Executive HUD Meters */}
      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-5">
        <div className="rounded-input border border-border bg-subtle p-3">
          <p className="text-[11px] text-muted">Doanh thu (Q{quarter}/6)</p>
          <p className="mt-0.5 text-base font-semibold text-ink">{revenue} tỷ</p>
        </div>
        <div className="rounded-input border border-border bg-subtle p-3">
          <p className="text-[11px] text-muted">Biên EBIT</p>
          <p className={`mt-0.5 text-base font-semibold ${ebitMargin >= 12 ? 'text-primary' : 'text-danger'}`}>
            {ebitMargin}%
          </p>
        </div>
        <div className="rounded-input border border-border bg-subtle p-3">
          <p className="text-[11px] text-muted">OTIF Vận hành</p>
          <p className="mt-0.5 text-base font-semibold text-ink">{otif}%</p>
        </div>
        <div className="rounded-input border border-border bg-subtle p-3">
          <p className="text-[11px] text-muted">Tiền mặt (Cash)</p>
          <p className="mt-0.5 text-base font-semibold text-ink">{cash} tỷ</p>
        </div>
        <div className="col-span-2 rounded-input border border-border bg-subtle p-3 sm:col-span-1">
          <p className="text-[11px] text-muted">Tinh thần nhóm</p>
          <p className="mt-0.5 text-base font-semibold text-ink">{morale}/100</p>
        </div>
      </div>

      {/* Main Play Area */}
      {finished ? (
        <div className="space-y-4 rounded-panel border border-primary/30 bg-accent/40 p-6 text-center">
          <div className="mx-auto inline-flex h-14 w-14 items-center justify-center rounded-full bg-primary text-2xl font-bold text-primary-fg shadow">
            {finalRank.grade}
          </div>
          <div className="space-y-1">
            <p className="text-xs font-semibold uppercase tracking-wider text-primary">
              Kết quả Hội đồng Assessment Centre
            </p>
            <h3 className="text-xl font-semibold text-ink">{finalRank.title}</h3>
            <p className="text-xs text-muted">
              Tổng điểm: <strong>{score.toLocaleString('vi-VN')}</strong> · Doanh thu cuối kỳ:{' '}
              <strong>{revenue} tỷ VND</strong> · Biên EBIT: <strong>{ebitMargin}%</strong> · OTIF:{' '}
              <strong>{otif}%</strong>
            </p>
          </div>
          <div className="pt-2">
            <Button variant="primary" size="md" onClick={handleRestart}>
              <Award className="h-4 w-4" />
              <span>Chơi ván mới (Bộ sự kiện ngẫu nhiên)</span>
            </Button>
          </div>
        </div>
      ) : currentCard ? (
        <div className="space-y-4">
          <div className="rounded-panel border border-border bg-bg p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <Badge tone="neutral">Quý {quarter} / {deck.length} · {currentCard.sector}</Badge>
              <span className="inline-flex items-center gap-1 text-xs font-medium text-primary">
                <Zap className="h-3.5 w-3.5" /> Tình huống Hội đồng Khẩn
              </span>
            </div>
            <h3 className="mt-2 text-base font-semibold text-ink">{currentCard.headline}</h3>
            <p className="mt-1 text-xs leading-relaxed text-muted">{currentCard.situation}</p>
          </div>

          <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
            {currentCard.options.map((opt) => {
              const selected = lastOutcome?.option.id === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  disabled={lastOutcome !== null}
                  onClick={() => handleChoose(opt)}
                  className={`flex flex-col justify-between rounded-panel border p-4 text-left transition-all ${
                    selected
                      ? opt.isOptimal
                        ? 'border-primary bg-accent shadow-sm'
                        : 'border-danger/60 bg-danger-subtle/50'
                      : lastOutcome
                        ? 'border-border bg-surface/60 opacity-60'
                        : 'border-border bg-surface hover:-translate-y-0.5 hover:border-primary hover:shadow-sm'
                  }`}
                >
                  <div className="space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-subtle text-xs font-bold text-ink">
                        {opt.id}
                      </span>
                      <Badge tone="neutral">{opt.tag}</Badge>
                    </div>
                    <p className="text-xs font-medium leading-relaxed text-ink">{opt.label}</p>
                  </div>
                  <p className="mt-3 text-[11px] font-medium text-primary">
                    {lastOutcome ? (opt.isOptimal ? '✓ Phương án tối ưu' : 'Xem phân tích bên dưới') : 'Chọn quyết định này →'}
                  </p>
                </button>
              );
            })}
          </div>

          {lastOutcome ? (
            <div className="flex flex-col justify-between gap-4 rounded-panel border border-primary/30 bg-subtle p-4 sm:flex-row sm:items-center">
              <div className="space-y-1.5">
                <div className="flex flex-wrap items-center gap-2">
                  <ShieldCheck className="h-4 w-4 text-primary" />
                  <span className="text-xs font-semibold text-ink">
                    Phản hồi Giám đốc Khối (+{lastOutcome.pointsEarned} điểm AC)
                  </span>
                  <Badge tone={lastOutcome.option.dRevenue >= 0 ? 'success' : 'warning'}>
                    DT {lastOutcome.option.dRevenue >= 0 ? '+' : ''}
                    {lastOutcome.option.dRevenue} tỷ
                  </Badge>
                  <Badge tone={lastOutcome.option.dEbitPp >= 0 ? 'success' : 'warning'}>
                    EBIT {lastOutcome.option.dEbitPp >= 0 ? '+' : ''}
                    {lastOutcome.option.dEbitPp} pp
                  </Badge>
                </div>
                <p className="text-xs leading-relaxed text-muted">{lastOutcome.option.debrief}</p>
              </div>
              <Button variant="primary" size="sm" onClick={handleNextQuarter} className="shrink-0">
                <TrendingUp className="h-3.5 w-3.5" />
                <span>{quarter >= deck.length ? 'Xem Xếp hạng AC' : `Sang Quý ${quarter + 1} →`}</span>
              </Button>
            </div>
          ) : null}
        </div>
      ) : null}
    </Panel>
  );
}
