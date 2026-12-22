export type ThemeMode = 'light' | 'dark';
export type ThemePreference = 'light' | 'dark' | 'system';
export type SupportedLocale = 'vi' | 'en';

export interface SemanticColorTokens {
  bg: string;
  surface: string;
  subtleSurface: string;
  text: string;
  textSecondary: string;
  primary: string;
  primaryHover: string;
  onPrimary: string;
  accent: string;
  border: string;
  danger: string;
  dangerSubtle: string;
  warning: string;
  warningSubtle: string;
  success: string;
  successSubtle: string;
  focusRing: string;
}

/**
 * Editorial Forest Minimalism — Verified WCAG 2.2 AA Contrast Tokens
 * Light primary text #263C30 on #F8F9F6 = 11.5:1; secondary #53635C = 5.9:1;
 * primary button #FFFFFF on #3B5D46 = 7.2:1; danger #B42318 on #FFFFFF = 6.28:1.
 * Dark primary text #EBEFE9 on #151916 = 14.8:1; muted #ADB9AE on #202622 = 7.4:1;
 * primary button #152118 on #A4C5A4 = 9.1:1.
 */
export const colorTokens: Record<ThemeMode, SemanticColorTokens> = {
  light: {
    bg: '#F8F9F6',
    surface: '#FFFFFF',
    subtleSurface: '#F0F2ED',
    text: '#263C30',
    textSecondary: '#53635C',
    primary: '#3B5D46',
    primaryHover: '#2F4F39',
    onPrimary: '#FFFFFF',
    accent: '#DCE6DD',
    border: '#DFE3DB',
    danger: '#B42318',
    dangerSubtle: '#FDF2F1',
    warning: '#854D0E',
    warningSubtle: '#FEF8EC',
    success: '#25603B',
    successSubtle: '#ECF5EE',
    focusRing: '#527C5F',
  },
  dark: {
    bg: '#151916',
    surface: '#202622',
    subtleSurface: '#28302B',
    text: '#EBEFE9',
    textSecondary: '#ADB9AE',
    primary: '#A4C5A4',
    primaryHover: '#B9D5B9',
    onPrimary: '#152118',
    accent: '#2C382F',
    border: '#38433A',
    danger: '#F97066',
    dangerSubtle: '#351D1C',
    warning: '#F5C26B',
    warningSubtle: '#332816',
    success: '#86CFA0',
    successSubtle: '#1C3123',
    focusRing: '#84B089',
  },
};

export const spacingScale = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
  '2xl': 32,
  '3xl': 48,
} as const;

export const radiusScale = {
  input: 7,
  panel: 10,
  pill: 999,
} as const;

export const typographyScale = {
  desktop: {
    body: 15,
    label: 13,
    headingSm: 18,
    headingMd: 24,
    headingLg: 30,
    readerBody: 18,
    readerLineHeight: 1.72,
  },
  mobile: {
    body: 16,
    label: 13,
    headingSm: 18,
    headingMd: 22,
    headingLg: 25,
    readerBody: 17,
    readerLineHeight: 1.68,
  },
  minTouchTargetPx: 44,
} as const;

export const messages = {
  vi: {
    'app.name': 'Folio MT',
    'app.tagline': 'Không gian ôn luyện Management Trainee & Business Case độc lập',
    'app.disclaimer':
      'Folio MT là công cụ học tập cá nhân và nhóm kín độc lập; không đại diện hoặc liên kết chính thức với các doanh nghiệp được liệt kê.',
    'nav.today': 'Hôm nay',
    'nav.roadmap': 'Lộ trình 4 vòng',
    'nav.library': 'Thư viện',
    'nav.aptitude': 'Aptitude Test',
    'nav.cases': 'Case Lab',
    'nav.interview': 'Phỏng vấn & AC',
    'nav.applications': 'Theo dõi MT',
    'nav.planner': 'Kế hoạch',
    'nav.notes': 'Ghi chú & SRS',
    'nav.insights': 'Phân tích',
    'nav.groups': 'Nhóm học',
    'nav.settings': 'Cài đặt',
    'nav.adminImports': 'Duyệt nguồn',
    'mobile.learn': 'Học liệu',
    'mobile.practice': 'Luyện thi',
    'mobile.tracker': 'Theo dõi',
    'mobile.more': 'Mở rộng',
    'today.continueCta': 'Tiếp tục ôn tập',
    'today.startOnboarding': 'Thiết lập mục tiêu MT',
    'today.emptyStudy': 'Chưa có phiên học nào được ghi nhận. Hãy bắt đầu từ một tài liệu hoặc đề luyện ngắn.',
    'auth.signInGoogle': 'Đăng nhập bằng Google',
    'auth.inviteRequired': 'Không gian Beta giới hạn theo lời mời',
    'auth.signOut': 'Đăng xuất',
    'common.unverified': 'Chưa xác minh',
    'common.needsReverification': 'Cần đối chiếu cổng chính thức',
    'common.authoredOriginal': 'Nội dung luyện tập tự soạn',
    'common.privateDefault': 'Riêng tư mặc định',
    'common.saved': 'Đã lưu',
    'common.saving': 'Đang lưu...',
    'common.offline': 'Đang ngoại tuyến — thay đổi nháp lưu cục bộ theo tài khoản',
  },
  en: {
    'app.name': 'Folio MT',
    'app.tagline': 'Independent Management Trainee & Business Case Workspace',
    'app.disclaimer':
      'Folio MT is an independent study workspace for individuals and invite-only cohorts; it is not affiliated with listed employers.',
    'nav.today': 'Today',
    'nav.roadmap': '4-Round Roadmap',
    'nav.library': 'Library',
    'nav.aptitude': 'Aptitude Test',
    'nav.cases': 'Case Lab',
    'nav.interview': 'Interview & AC',
    'nav.applications': 'MT Tracker',
    'nav.planner': 'Planner',
    'nav.notes': 'Notes & SRS',
    'nav.insights': 'Insights',
    'nav.groups': 'Study Groups',
    'nav.settings': 'Settings',
    'nav.adminImports': 'Source Review',
    'mobile.learn': 'Learn',
    'mobile.practice': 'Practice',
    'mobile.tracker': 'Tracker',
    'mobile.more': 'More',
    'today.continueCta': 'Continue Studying',
    'today.startOnboarding': 'Set MT Target',
    'today.emptyStudy': 'No study sessions recorded yet. Start with a core guide or short practice set.',
    'auth.signInGoogle': 'Sign in with Google',
    'auth.inviteRequired': 'Invite-only cohort beta',
    'auth.signOut': 'Sign out',
    'common.unverified': 'Unverified',
    'common.needsReverification': 'Verify on official portal',
    'common.authoredOriginal': 'Original authored practice item',
    'common.privateDefault': 'Private by default',
    'common.saved': 'Saved',
    'common.saving': 'Saving...',
    'common.offline': 'Offline — drafts isolated to current user namespace',
  },
} as const;

export type MessageKey = keyof typeof messages.vi;

export function t(
  locale: SupportedLocale | string | undefined,
  key: MessageKey,
  vars?: Record<string, string | number>
): string {
  const safeLocale: SupportedLocale = locale === 'en' ? 'en' : 'vi';
  let template: string = messages[safeLocale][key] ?? messages.vi[key] ?? key;
  if (vars) {
    for (const [k, v] of Object.entries(vars)) {
      template = template.replaceAll(`{${k}}`, String(v));
    }
  }
  return template;
}
