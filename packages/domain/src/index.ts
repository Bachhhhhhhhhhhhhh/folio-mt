import { z } from 'zod';

// =============================================================================
// 1. VIETNAMESE NORMALIZATION, MARKDOWN SANITIZATION & TIMEZONE RULES
// =============================================================================

const VN_FROM =
  'àáạảãâầấậẩẫăằắặẳẵèéẹẻẽêềếệểễìíịỉĩòóọỏõôồốộổỗơờớợởỡùúụủũưừứựửữỳýỵỷỹđÀÁẠẢÃÂẦẤẬẨẪĂẰẮẶẲẴÈÉẸẺẼÊỀẾỆỂỄÌÍỊỈĨÒÓỌỎÕÔỒỐỘỔỖƠỜỚỢỞỠÙÚỤỦŨƯỪỨỰỬỮỲÝỴỶỸĐ';
const VN_TO =
  'aaaaaaaaaaaaaaaaaeeeeeeeeeeeiiiiiooooooooooooooooouuuuuuuuuuuyyyyydAAAAAAAAAAAAAAAAAEEEEEEEEEEEIIIIIOOOOOOOOOOOOOOOOOUUUUUUUUUUUYYYYYD';

export function normalizeVietnamese(input: string): string {
  let out = '';
  for (const ch of input) {
    const idx = VN_FROM.indexOf(ch);
    out += idx >= 0 ? VN_TO[idx] : ch;
  }
  return out.toLowerCase().trim();
}

export function matchesSearchVi(haystack: string, query: string): boolean {
  const q = normalizeVietnamese(query);
  if (!q) return true;
  const h = normalizeVietnamese(haystack);
  return q.split(/\s+/).every((token) => h.includes(token));
}

/**
 * Strips script tags, event handlers, javascript:/data:text/html URIs, iframes, objects
 * so user-authored or imported Markdown never injects executable HTML/XSS.
 */
export function sanitizeMarkdown(raw: string): string {
  return raw
    .replace(/<\s*\/?\s*(script|iframe|object|embed|style|link|meta|form|input|button)[^>]*>/gi, '')
    .replace(/\son[a-z]+\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/gi, '')
    .replace(/javascript\s*:/gi, 'blocked:')
    .replace(/vbscript\s*:/gi, 'blocked:')
    .replace(/data\s*:\s*text\/html/gi, 'blocked:text/html')
    .trim();
}

export const DEFAULT_TIMEZONE = 'Asia/Ho_Chi_Minh';

export function formatDateVi(
  isoOrDate: string | Date | null | undefined,
  timezone: string = DEFAULT_TIMEZONE
): string {
  if (!isoOrDate) return 'Chưa xác minh';
  const d = typeof isoOrDate === 'string' ? new Date(isoOrDate) : isoOrDate;
  if (Number.isNaN(d.getTime())) return 'Chưa xác minh';
  return new Intl.DateTimeFormat('vi-VN', {
    timeZone: timezone,
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  }).format(d);
}

export type ProgramVerificationStatus =
  | 'verified_open'
  | 'upcoming_window'
  | 'closed_by_deadline'
  | 'needs_reverification'
  | 'unverified';

/**
 * Evaluates program verification honestly against reference date in Asia/Ho_Chi_Minh.
 * Never claims real-time "open" merely because a past review sheet said "Đang mở".
 */
export function evaluateProgramVerification(params: {
  deadlineDate?: string | null;
  openingDate?: string | null;
  originalStatusText?: string | null;
  sourceReviewedAt?: string | null;
  now?: Date;
}): ProgramVerificationStatus {
  const now = params.now ?? new Date();
  const vnTodayStr = new Intl.DateTimeFormat('en-CA', {
    timeZone: DEFAULT_TIMEZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(now); // YYYY-MM-DD in Asia/Ho_Chi_Minh

  if (params.deadlineDate && /^\d{4}-\d{2}-\d{2}$/.test(params.deadlineDate)) {
    if (params.deadlineDate < vnTodayStr) {
      return 'closed_by_deadline';
    }
  }

  if (params.openingDate && /^\d{4}-\d{2}-\d{2}$/.test(params.openingDate)) {
    if (params.openingDate > vnTodayStr) {
      return 'upcoming_window';
    }
  }

  if (params.originalStatusText && params.originalStatusText.trim().length > 0) {
    // Sheet reviewed earlier (e.g., 2026-11-27) -> require portal re-verification rather than claiming live open
    return 'needs_reverification';
  }

  return 'unverified';
}

// =============================================================================
// 2. 4-ROUND APPLICATION JOURNEY & PROGRESS ENGINE
// =============================================================================

export interface RoundDefinition {
  roundNumber: 1 | 2 | 3 | 4;
  code: string;
  titleVi: string;
  titleEn: string;
  subtitleVi: string;
  coreSkills: string[];
}

export const FOUR_ROUNDS: readonly RoundDefinition[] = [
  {
    roundNumber: 1,
    code: 'R1',
    titleVi: 'Vòng 1 — CV & Đơn ứng tuyển',
    titleEn: 'Round 1 — CV & Application Form',
    subtitleVi: 'Chuẩn hóa CV 1 trang, câu hỏi động lực ngành và lọc danh mục tập đoàn mục tiêu.',
    coreSkills: ['CV định lượng tác động', 'Application Essays', 'Chọn Track chức năng'],
  },
  {
    roundNumber: 2,
    code: 'R2',
    titleVi: 'Vòng 2 — Online Assessment',
    titleEn: 'Round 2 — Online Assessment',
    subtitleVi: 'Luyện tốc độ và độ chính xác Numerical, Verbal (T/F/CS), Deductive Logic & SJT.',
    coreSkills: ['Numerical Data Tables', 'Verbal T/F/CS', 'Logical Patterns', 'Workplace SJT'],
  },
  {
    roundNumber: 3,
    code: 'R3',
    titleVi: 'Vòng 3 — Initial & Behavioral Interview',
    titleEn: 'Round 3 — Initial & Digital Interview',
    subtitleVi: 'Xây dựng ngân hàng 6 câu chuyện STAR cá nhân, luyện HireVue/HR & câu hỏi năng lực.',
    coreSkills: ['Ngân hàng STAR', 'Digital Interview Timer', 'Functional Motivation'],
  },
  {
    roundNumber: 4,
    code: 'R4',
    titleVi: 'Vòng 4 — Assessment Centre & Final Case',
    titleEn: 'Round 4 — Assessment Centre & Business Case',
    subtitleVi: 'Giải Business Case có cấu trúc MECE, tính toán kinh tế đơn vị, thảo luận nhóm & Panel Pitch.',
    coreSkills: ['Issue Tree & MECE', 'Commercial Sizing', 'Group Discussion & In-Tray', 'Executive Pitch'],
  },
] as const;

export interface RoundProgressInput {
  tasks: Array<{ round_number: number; status: 'todo' | 'in_progress' | 'done' }>;
  documentsReadCountByRound: Record<number, number>;
  submittedQuizzesCount: number;
  submittedCasesCount: number;
  starStoriesCount: number;
}

export interface RoundProgressSummary {
  roundNumber: 1 | 2 | 3 | 4;
  completedItems: number;
  totalItems: number;
  percent: number;
  status: 'not_started' | 'in_progress' | 'completed';
}

export function computeFourRoundProgress(input: RoundProgressInput): RoundProgressSummary[] {
  return FOUR_ROUNDS.map((r) => {
    const roundTasks = input.tasks.filter((t) => t.round_number === r.roundNumber);
    const doneTasks = roundTasks.filter((t) => t.status === 'done').length;
    const docsRead = input.documentsReadCountByRound[r.roundNumber] ?? 0;

    let milestoneBonusDone = 0;
    const milestoneBonusTarget = 1;
    if (r.roundNumber === 1 && docsRead >= 1) milestoneBonusDone = 1;
    if (r.roundNumber === 2 && input.submittedQuizzesCount >= 1) milestoneBonusDone = 1;
    if (r.roundNumber === 3 && input.starStoriesCount >= 1) milestoneBonusDone = 1;
    if (r.roundNumber === 4 && input.submittedCasesCount >= 1) milestoneBonusDone = 1;

    const totalItems = roundTasks.length + milestoneBonusTarget;
    const completedItems = doneTasks + milestoneBonusDone;
    const percent = totalItems > 0 ? Math.min(100, Math.round((completedItems / totalItems) * 100)) : 0;
    const status: RoundProgressSummary['status'] =
      completedItems === 0 ? 'not_started' : percent >= 100 ? 'completed' : 'in_progress';

    return {
      roundNumber: r.roundNumber,
      completedItems,
      totalItems,
      percent,
      status,
    };
  });
}

// =============================================================================
// 3. TRANSPARENT SPACED REPETITION (SRS) SCHEDULER
// =============================================================================

export type SrsRating = 'again' | 'hard' | 'good' | 'easy';

export interface SrsState {
  easeFactor: number;
  intervalDays: number;
  repetitions: number;
}

export interface SrsScheduleResult extends SrsState {
  dueAtIso: string;
}

export function scheduleNextFlashcardReview(
  current: SrsState,
  rating: SrsRating,
  now: Date = new Date()
): SrsScheduleResult {
  let ease = Math.max(1.3, current.easeFactor || 2.5);
  let reps = Math.max(0, current.repetitions || 0);
  let interval = Math.max(0, current.intervalDays || 0);

  if (rating === 'again') {
    reps = 0;
    interval = 0;
    ease = Math.max(1.3, Number((ease - 0.2).toFixed(2)));
    // Due again in 15 minutes for immediate reinforcement
    const due = new Date(now.getTime() + 15 * 60 * 1000);
    return { easeFactor: ease, intervalDays: interval, repetitions: reps, dueAtIso: due.toISOString() };
  }

  if (rating === 'hard') {
    reps += 1;
    interval = interval === 0 ? 1 : Math.max(1, Math.round(interval * 1.2));
    ease = Math.max(1.3, Number((ease - 0.15).toFixed(2)));
  } else if (rating === 'good') {
    reps += 1;
    if (reps === 1) interval = 1;
    else if (reps === 2) interval = 3;
    else interval = Math.max(4, Math.round(interval * ease));
  } else {
    // easy
    reps += 1;
    if (reps === 1) interval = 4;
    else interval = Math.max(6, Math.round(interval * ease * 1.3));
    ease = Number((ease + 0.15).toFixed(2));
  }

  const due = new Date(now.getTime() + interval * 24 * 60 * 60 * 1000);
  return {
    easeFactor: ease,
    intervalDays: interval,
    repetitions: reps,
    dueAtIso: due.toISOString(),
  };
}

// =============================================================================
// 4. APTITUDE SCORING & SERVER DEADLINE CALCULATOR
// =============================================================================

export function computeRemainingSeconds(deadlineAtIso: string | null | undefined, now: Date = new Date()): number | null {
  if (!deadlineAtIso) return null;
  const deadlineMs = new Date(deadlineAtIso).getTime();
  if (Number.isNaN(deadlineMs)) return null;
  return Math.max(0, Math.floor((deadlineMs - now.getTime()) / 1000));
}

export interface GradedQuestionItem {
  question_id: string;
  ordinal: number;
  skill_tag: string;
  selected_option_id: string | null;
  correct_option_id: string;
  is_correct: boolean;
  explanation_text: string;
  is_illustrative_sjt?: boolean;
}

export function summarizeSkillAccuracy(items: GradedQuestionItem[]): Array<{
  skillTag: string;
  correct: number;
  total: number;
  accuracyPct: number;
}> {
  const map = new Map<string, { correct: number; total: number }>();
  for (const item of items) {
    const prev = map.get(item.skill_tag) ?? { correct: 0, total: 0 };
    prev.total += 1;
    if (item.is_correct) prev.correct += 1;
    map.set(item.skill_tag, prev);
  }
  return Array.from(map.entries()).map(([skillTag, v]) => ({
    skillTag,
    correct: v.correct,
    total: v.total,
    accuracyPct: v.total > 0 ? Math.round((v.correct / v.total) * 1000) / 10 : 0,
  }));
}

// =============================================================================
// 5. CASE LAB CATEGORIES & ORIGINAL FRAMEWORK LIBRARY
// =============================================================================

export const CASE_CATEGORIES = [
  { id: 'marketing', labelVi: 'Marketing & Thương hiệu', labelEn: 'Marketing' },
  { id: 'business', labelVi: 'Kinh doanh & Lợi nhuận', labelEn: 'Business Strategy' },
  { id: 'hr_ceo', labelVi: 'Nhân sự & Quản trị CEO', labelEn: 'HR & CEO' },
  { id: 'product', labelVi: 'Quản trị Sản phẩm số', labelEn: 'Product Management' },
  { id: 'business_analyst', labelVi: 'Phân tích Dữ liệu (BA)', labelEn: 'Business Analytics' },
  { id: 'mt_mock', labelVi: 'Thi thử Panel MT', labelEn: 'MT Assessment Mock' },
  { id: 'case_research', labelVi: 'Nghiên cứu Thị trường', labelEn: 'Market Research' },
  { id: 'startup_idea', labelVi: 'Thẩm định Mô hình mới', labelEn: 'New Venture & Idea' },
  { id: 'supply_chain', labelVi: 'Chuỗi cung ứng (S&OP)', labelEn: 'Supply Chain' },
] as const;

export interface OriginalFrameworkCard {
  id: string;
  name: string;
  whenToUse: string;
  branches: string[];
  hypotheticalExample: string;
}

export const ORIGINAL_FRAMEWORKS: readonly OriginalFrameworkCard[] = [
  {
    id: 'profitability',
    name: 'Profitability & Unit Economics Tree',
    whenToUse: 'Khi lợi nhuận ròng, EBIT hoặc biên gộp sụt giảm hoặc cần tìm điểm hòa vốn đầu tư mới.',
    branches: [
      'Doanh thu thuần = Sản lượng × Giá bán bình quân × Cơ cấu kênh/SKU',
      'Biến phí đơn vị = Nguyên vật liệu + Bao bì + Chiết khấu kênh + Vận chuyển chặng cuối',
      'Định phí vận hành = Nhân sự + Thuê mặt bằng/kho + Khấu hao thiết bị',
    ],
    hypotheticalExample:
      'Ví dụ giả định: Biên EBIT chuỗi bách hóa giảm 3,3 điểm % dù doanh thu tăng 6% — bóc tách cho thấy 2,5 điểm % thất thoát nằm ở tỷ lệ hủy hàng tươi sống cuối ngày.',
  },
  {
    id: '3c',
    name: '3C Strategic Context (Customer – Competition – Company)',
    whenToUse: 'Khi chẩn đoán vị thế cạnh tranh, tăng trưởng chững lại hoặc định hình chiến lược trung hạn.',
    branches: [
      'Customer: Phân khúc quy mô/tăng trưởng, nhu cầu chưa thỏa mãn (unmet needs), hành vi chuyển đổi',
      'Competition: Thị phần tương đối, độ phủ kênh, cấu trúc giá và khả năng phản đòn',
      'Company: Năng lực sản xuất, thương hiệu, tài chính và điểm nghẽn thực thi nội bộ',
    ],
    hypotheticalExample:
      'Ví dụ giả định: Thương hiệu trà đóng chai số 2 thị trường nhận ra nhóm 18–27 tuổi rời bỏ trà nhiều đường sang trà thảo mộc ít đường tại kênh CVS.',
  },
  {
    id: '4p_channel',
    name: 'Commercial 4P + Route-to-Market (RTM)',
    whenToUse: 'Khi ra mắt SKU mới, tái định vị thương hiệu hoặc mở rộng độ phủ GT / MT / Horeca / E-commerce.',
    branches: [
      'Product & Pack Architecture: Dung tích, công năng cốt lõi, quy cách đóng gói theo dịp tiêu dùng',
      'Price & Trade Terms: Giá bán lẻ đề xuất, biên nhà phân phối/điểm bán, tránh xung đột giá giữa các kênh',
      'Place / RTM: Ưu tiên kênh dùng thử (CVS/MT) vs kênh sản lượng rộng (GT/NPP)',
      'Promotion & Activation: Cơ chế kéo khách dùng thử lần đầu và giữ tỷ lệ mua lặp lại',
    ],
    hypotheticalExample:
      'Ví dụ giả định: Nước khoáng chai thủy tinh chọn mô hình Hybrid — Key Account trực tiếp cho 200 khách sạn 4–5 sao và qua NPP Horeca cho 1.600 quán ăn độc lập.',
  },
  {
    id: 'market_entry',
    name: 'Market Entry & Expansion Gateways',
    whenToUse: 'Khi doanh nghiệp cân nhắc mở rộng sang quốc gia mới, ngành hàng mới hoặc phân khúc khách hàng mới.',
    branches: [
      'Độ hấp dẫn thị trường: Quy mô hiện tại, tốc độ CAGR, biên lợi nhuận bình quân ngành',
      'Rào cản & Pháp lý: Tập trung thị phần Top 3, thuế quan, chứng nhận bắt buộc (FDA, Halal...)',
      'Quyền thắng cuộc (Right to Win): Lợi thế sản phẩm/chuỗi cung ứng khi mang sang thị trường đích',
      'Phương thức gia nhập: Xuất khẩu qua NPP, Liên doanh (JV), M&A hay tự đầu tư trực tiếp',
    ],
    hypotheticalExample:
      'Ví dụ giả định: Doanh nghiệp sữa hạt chọn vào Philippines trước Malaysia nhờ thị trường phân mảnh hơn và không vướng thời gian nâng cấp dây chuyền Halal ngay Năm 1.',
  },
  {
    id: 'growth',
    name: 'Organic Growth Levers (Core – Adjacencies – New Models)',
    whenToUse: 'Khi đề bài yêu cầu tăng doanh thu X% trong 12–36 tháng với nguồn lực giới hạn.',
    branches: [
      'Tối ưu cốt lõi: Tăng tần suất mua, nâng giá trị giỏ hàng (upsell/cross-sell/bundle), giảm rời bỏ (churn)',
      'Mở rộng liền kề: Mở vùng địa lý loại 2/3, mở kênh bán mới cho sản phẩm đã chứng minh sức mua',
      'Động lực mới: Phát triển dòng sản phẩm/dịch vụ giải quyết nhu cầu lân cận của cùng tệp khách',
    ],
    hypotheticalExample:
      'Ví dụ giả định: Sàn TMĐT mở tính năng Trả sau 30 ngày riêng cho nhóm khách trung thành >18 tháng có tỷ lệ hoàn COD <2% để nâng AOV an toàn.',
  },
  {
    id: 'operations',
    name: 'Operations & Supply Chain S&OP Balance',
    whenToUse: 'Khi xử lý đứt hàng, tồn kho dư sau mùa vụ, chậm giao hàng (OTIF thấp) hoặc nghẽn công suất.',
    branches: [
      'Demand & SKU Portfolio: Phân nhóm ABC/XYZ theo doanh thu và độ lệch dự báo (MAPE)',
      'Inventory & Postponement: Tồn kho an toàn phân tầng, trì hoãn đóng gói bao bì mùa vụ đến sát đơn thật',
      'Fulfilment & Logistics: Khóa năng lực vận tải đỉnh điểm, dàn phẳng lịch giao hàng (load leveling)',
    ],
    hypotheticalExample:
      'Ví dụ giả định: Hãng thực phẩm cắt 12 SKU hộp quà Tết nhóm C có sai số dự báo 48% và dùng vỏ hộp rời đóng muộn, giảm 70% hàng thanh lý sau Tết.',
  },
] as const;

// =============================================================================
// 6. CV CHECKLIST ITEMS (100% ORIGINAL & PRIVATE TO USER)
// =============================================================================

export const CV_CHECKLIST_ITEMS = [
  {
    id: 'one_page_clean',
    category: 'Bố cục & Trình bày',
    label: 'Gói gọn đúng 01 trang A4, phông chữ đồng nhất, lề cân đối, xuất file PDF chuẩn tên chuyên nghiệp.',
  },
  {
    id: 'quantified_bullets',
    category: 'Tác động định lượng',
    label: 'Ít nhất 80% gạch đầu dòng kinh nghiệm có con số quy mô, tần suất hoặc % thay đổi so với mốc nền.',
  },
  {
    id: 'individual_action',
    category: 'Vai trò cá nhân',
    label: 'Phân biệt rõ hành động trực tiếp của cá nhân bạn thay vì chỉ liệt kê quy mô chung của cả ban tổ chức.',
  },
  {
    id: 'track_alignment',
    category: 'Độ khớp phòng ban (Track Fit)',
    label: 'Các từ khóa kỹ năng & dự án khớp trực tiếp với Track ứng tuyển (Commercial, Marketing, Supply Chain, Finance, Tech).',
  },
  {
    id: 'zero_pii_excess',
    category: 'An toàn thông tin cá nhân',
    label: 'Không để lộ số CCCD, địa chỉ nhà riêng chi tiết hoặc thông tin nhạy cảm không được nhà tuyển dụng yêu cầu.',
  },
  {
    id: 'proofread_bilingual',
    category: 'Chính tả & Thuật ngữ',
    label: 'Đã kiểm tra không sai ngữ pháp tiếng Anh, thì động từ quá khứ/hiện tại nhất quán và link LinkedIn/Portfolio mở được.',
  },
] as const;

// =============================================================================
// 7. ZOD VALIDATION SCHEMAS FOR API / FORM PAYLOADS
// =============================================================================

export const OnboardingGoalSchema = z.object({
  targetProgramIds: z.array(z.string().uuid()).max(10).default([]),
  customTargetLabel: z.string().trim().max(120).optional().nullable(),
  targetDate: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, 'Ngày mục tiêu phải theo định dạng YYYY-MM-DD')
    .optional()
    .nullable(),
  dailyMinutes: z.number().int().min(15).max(480),
  focusRound: z.number().int().min(1).max(4),
  preferredTracks: z.array(z.string().trim().max(60)).max(6).default([]),
});

export const TaskUpsertSchema = z.object({
  id: z.string().uuid().optional(),
  title: z.string().trim().min(2, 'Tiêu đề công việc cần ít nhất 2 ký tự').max(200),
  description: z.string().trim().max(1000).default(''),
  roundNumber: z.number().int().min(1).max(4).default(1),
  skillTag: z.string().trim().max(60).default('general'),
  status: z.enum(['todo', 'in_progress', 'done']).default('todo'),
  dueDate: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .optional()
    .nullable(),
  estimatedMinutes: z.number().int().min(5).max(360).default(30),
  linkedRoute: z.string().trim().max(160).optional().nullable(),
});

export const NoteSaveSchema = z.object({
  id: z.string().uuid().optional(),
  documentId: z.string().uuid().optional().nullable(),
  title: z.string().trim().min(1, 'Vui lòng nhập tiêu đề ghi chú').max(200),
  contentMd: z.string().max(40000),
  tags: z.array(z.string().trim().max(40)).max(12).default([]),
  roundNumber: z.number().int().min(1).max(4).optional().nullable(),
  expectedVersion: z.number().int().min(1).optional(),
  forceOverwrite: z.boolean().optional().default(false),
});

export const FlashcardCreateSchema = z.object({
  deckName: z.string().trim().min(1).max(80).default('Trọng tâm MT'),
  frontText: z.string().trim().min(2, 'Mặt trước cần ít nhất 2 ký tự').max(1000),
  backText: z.string().trim().min(2, 'Mặt sau cần ít nhất 2 ký tự').max(2000),
  roundNumber: z.number().int().min(1).max(4).default(2),
});

export const FlashcardReviewSchema = z.object({
  flashcardId: z.string().uuid(),
  rating: z.enum(['again', 'hard', 'good', 'easy']),
});

export const ReadingProgressSchema = z.object({
  documentId: z.string().uuid(),
  currentPage: z.number().int().min(1),
  totalPages: z.number().int().min(1),
  bookmarked: z.boolean().optional(),
  lastSectionTitle: z.string().trim().max(200).optional().nullable(),
});

export const HighlightCreateSchema = z.object({
  documentId: z.string().uuid(),
  pageLocator: z.number().int().min(1),
  originalPageLabel: z.string().trim().max(80).optional().nullable(),
  quoteText: z.string().trim().min(2).max(1500),
  annotationNote: z.string().trim().max(1500).default(''),
  colorToken: z.enum(['sage', 'amber', 'slate']).default('sage'),
});

export const QuizStartSchema = z.object({
  questionSetId: z.string().uuid(),
  mode: z.enum(['practice', 'timed']),
});

export const QuizDraftUpdateSchema = z.object({
  attemptId: z.string().uuid(),
  draftAnswers: z.record(z.string(), z.string()),
  flaggedQuestions: z.array(z.string()).max(100).default([]),
});

export const QuizSubmitSchema = z.object({
  attemptId: z.string().uuid(),
  answers: z.record(z.string(), z.string()).optional(),
});

export const CaseAttemptSaveSchema = z.object({
  id: z.string().uuid().optional(),
  caseId: z.string().uuid(),
  mode: z.enum(['practice', 'timed']).default('practice'),
  stepStructureMd: z.string().max(15000).default(''),
  stepSizingMd: z.string().max(15000).default(''),
  stepAnalysisMd: z.string().max(15000).default(''),
  stepRecommendationMd: z.string().max(15000).default(''),
  selfScores: z.record(z.string(), z.number().int().min(0).max(5)).optional(),
  reflectionNote: z.string().max(4000).optional(),
  submitFinal: z.boolean().optional().default(false),
});

export const StarStorySchema = z.object({
  id: z.string().uuid().optional(),
  title: z.string().trim().min(2, 'Tiêu đề câu chuyện STAR cần ít nhất 2 ký tự').max(180),
  competencyTags: z.array(z.string().trim().max(50)).max(8).default([]),
  situationMd: z.string().max(5000).default(''),
  taskMd: z.string().max(5000).default(''),
  actionMd: z.string().max(8000).default(''),
  resultMd: z.string().max(5000).default(''),
  metricsEvidence: z.string().max(1000).default(''),
  followUpQa: z.string().max(5000).default(''),
  selfRating: z.number().int().min(1).max(5).optional().nullable(),
});

export const ApplicationUpsertSchema = z.object({
  programId: z.string().uuid(),
  status: z.enum([
    'pinned',
    'interested',
    'preparing',
    'applied',
    'assessment',
    'interview',
    'assessment_centre',
    'offer',
    'rejected',
    'withdrawn',
  ]),
  priority: z.enum(['high', 'medium', 'low']).default('medium'),
  targetTrack: z.string().trim().max(100).optional().nullable(),
  personalDeadline: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .optional()
    .nullable(),
  privateNote: z.string().max(4000).default(''),
});

export const ProfileSettingsSchema = z.object({
  displayName: z.string().trim().min(2).max(80),
  locale: z.enum(['vi', 'en']),
  timezone: z.string().trim().min(3).max(64),
  themePreference: z.enum(['light', 'dark', 'system']),
  aiOptIn: z.boolean().optional(),
  notificationOptIn: z.boolean().optional(),
});

export const GroupCreateSchema = z.object({
  name: z.string().trim().min(2).max(100),
  description: z.string().trim().max(400).default(''),
});

export const GroupShareSchema = z.object({
  groupId: z.string().uuid(),
  resourceType: z.enum(['document', 'note']),
  resourceId: z.string().uuid(),
  expiresInDays: z.number().int().min(1).max(90).optional().nullable(),
});
