'use client';

import React, { useEffect, useMemo, useState } from 'react';
import {
  CalendarDays,
  Cloud,
  CloudDrizzle,
  CloudLightning,
  CloudSun,
  Compass,
  Droplets,
  MapPin,
  Sparkles,
  Star,
  Sun,
  Wind,
} from 'lucide-react';
import { Badge, Panel } from '@/components/ui';
import type { LobbyWeatherMood } from '@/components/lobby-3d-sphere';

export interface LobbyCity {
  id: string;
  name: string;
  lat: number;
  lon: number;
}

export const VIETNAM_CITIES: LobbyCity[] = [
  { id: 'hanoi', name: 'Hà Nội', lat: 21.0285, lon: 105.8542 },
  { id: 'hcmc', name: 'TP. Hồ Chí Minh', lat: 10.8231, lon: 106.6297 },
  { id: 'danang', name: 'Đà Nẵng', lat: 16.0544, lon: 108.2022 },
  { id: 'haiphong', name: 'Hải Phòng', lat: 20.8449, lon: 106.6881 },
  { id: 'cantho', name: 'Cần Thơ', lat: 10.0452, lon: 105.7469 },
];

const STEMS = ['Giáp', 'Ất', 'Bính', 'Đinh', 'Mậu', 'Kỷ', 'Canh', 'Tân', 'Nhâm', 'Quý'] as const;
const BRANCHES = ['Tý', 'Sửu', 'Dần', 'Mão', 'Thìn', 'Tỵ', 'Ngọ', 'Mùi', 'Thân', 'Dậu', 'Tuất', 'Hợi'] as const;

const HOUR_RANGES = [
  '23:00–01:00',
  '01:00–03:00',
  '03:00–05:00',
  '05:00–07:00',
  '07:00–09:00',
  '09:00–11:00',
  '11:00–13:00',
  '13:00–15:00',
  '15:00–17:00',
  '17:00–19:00',
  '19:00–21:00',
  '21:00–23:00',
] as const;

// Authentic Vietnamese Giờ Hoàng Đạo lookup by Day Địa Chi index (0=Tý .. 11=Hợi)
const AUSPICIOUS_HOURS_BY_DAY_BRANCH: Record<number, number[]> = {
  0: [0, 1, 3, 6, 8, 9], // Tý, Ngọ
  6: [0, 1, 3, 6, 8, 9],
  1: [2, 3, 5, 8, 10, 11], // Sửu, Mùi
  7: [2, 3, 5, 8, 10, 11],
  2: [0, 1, 4, 5, 7, 10], // Dần, Thân
  8: [0, 1, 4, 5, 7, 10],
  3: [0, 2, 3, 6, 7, 9], // Mão, Dậu
  9: [0, 2, 3, 6, 7, 9],
  4: [2, 4, 5, 8, 9, 11], // Thìn, Tuất
  10: [2, 4, 5, 8, 9, 11],
  5: [1, 4, 6, 7, 10, 11], // Tỵ, Hợi
  11: [1, 4, 6, 7, 10, 11],
};

const AUSPICIOUS_STARS = ['Thanh Long', 'Minh Đường', 'Kim Quỹ', 'Bảo Quang', 'Ngọc Đường', 'Tư Mệnh'] as const;

const DIRECTIONS = [
  'Đông Nam (Tài Thần) · Đông Bắc (Hỷ Thần)',
  'Đông Nam (Tài Thần) · Tây Bắc (Hỷ Thần)',
  'Đông (Tài Thần) · Tây Nam (Hỷ Thần)',
  'Đông (Tài Thần) · Chính Nam (Hỷ Thần)',
  'Chính Bắc (Tài Thần) · Đông Nam (Hỷ Thần)',
  'Chính Nam (Tài Thần) · Đông Bắc (Hỷ Thần)',
  'Tây Nam (Tài Thần) · Tây Bắc (Hỷ Thần)',
  'Tây Nam (Tài Thần) · Tây Nam (Hỷ Thần)',
  'Chính Tây (Tài Thần) · Chính Nam (Hỷ Thần)',
  'Tây Bắc (Tài Thần) · Đông Nam (Hỷ Thần)',
];

const ZODIAC_ANIMALS = [
  { id: 'ty', label: 'Tuổi Tý', element: 'Thủy' },
  { id: 'suu', label: 'Tuổi Sửu', element: 'Thổ' },
  { id: 'dan', label: 'Tuổi Dần', element: 'Mộc' },
  { id: 'mao', label: 'Tuổi Mão', element: 'Mộc' },
  { id: 'thin', label: 'Tuổi Thìn', element: 'Thổ' },
  { id: 'ti', label: 'Tuổi Tỵ', element: 'Hỏa' },
  { id: 'ngo', label: 'Tuổi Ngọ', element: 'Hỏa' },
  { id: 'mui', label: 'Tuổi Mùi', element: 'Thổ' },
  { id: 'than', label: 'Tuổi Thân', element: 'Kim' },
  { id: 'dau', label: 'Tuổi Dậu', element: 'Kim' },
  { id: 'tuat', label: 'Tuổi Tuất', element: 'Thổ' },
  { id: 'hoi', label: 'Tuổi Hợi', element: 'Thủy' },
] as const;

const WESTERN_SIGNS = [
  { id: 'aries', label: 'Bạch Dương', element: 'Lửa' },
  { id: 'taurus', label: 'Kim Ngưu', element: 'Đất' },
  { id: 'gemini', label: 'Song Tử', element: 'Khí' },
  { id: 'cancer', label: 'Cự Giải', element: 'Nước' },
  { id: 'leo', label: 'Sư Tử', element: 'Lửa' },
  { id: 'virgo', label: 'Xử Nữ', element: 'Đất' },
  { id: 'libra', label: 'Thiên Bình', element: 'Khí' },
  { id: 'scorpio', label: 'Bọ Cạp', element: 'Nước' },
  { id: 'sagittarius', label: 'Nhân Mã', element: 'Lửa' },
  { id: 'capricorn', label: 'Ma Kết', element: 'Đất' },
  { id: 'aquarius', label: 'Bảo Bình', element: 'Khí' },
  { id: 'pisces', label: 'Song Ngư', element: 'Nước' },
] as const;

const LUCKY_COLORS = [
  'Xanh Lá Xô Thơm (Sage)',
  'Trắng Ngà (Ivory)',
  'Vàng Đồng Ấm (Brass)',
  'Xanh Cổ Vịt (Deep Teal)',
  'Nâu Trầm Học Thuật',
  'Xám Đá Slate',
] as const;

const HOROSCOPE_ADVICES = [
  'Trí tuệ sắc bén, cực kỳ thuận lợi để giải Case Profitability và tổng hợp cây vấn đề MECE mạch lạc.',
  'Vượng khí giao tiếp và thuyết trình; thích hợp luyện phản biện nhóm (Group Discussion) hoặc phỏng vấn STAR.',
  'Tư duy định lượng ổn định; nên dành 30 phút làm đề Numerical & Logical bấm giờ để bứt phá tốc độ.',
  'Cơ hội quý nhân và học hỏi từ nhóm học tập; chia sẻ góc nhìn ngắn gọn theo cấu trúc Pyramid sẽ ghi điểm lớn.',
  'Năng lượng bền bỉ, hợp rà soát CV 1 trang, chuẩn hóa số liệu thành tích và lên lịch nộp hồ sơ MT.',
  'Góc nhìn chiến lược rộng mở; dễ nhận ra bẫy dữ liệu trong bảng biểu và tối ưu hóa quyết định thương mại.',
  'Tâm thế vững vàng trước áp lực thời gian; thích hợp thi thử full mock Assessment Centre hoặc chơi mô phỏng P&L.',
  'Dễ nảy sinh ý tưởng đột phá cho bài Case Go-to-Market; nhớ kiểm chứng giả định bằng số liệu biên lợi nhuận.',
] as const;

export interface AlmanacSnapshot {
  dayCanChi: string;
  yearCanChi: string;
  dayStemIdx: number;
  dayBranchIdx: number;
  currentHourBranch: string;
  isAuspiciousNow: boolean;
  auspiciousHours: Array<{ branch: string; range: string; star: string; isNow: boolean }>;
  directionText: string;
  dateLabelVi: string;
  timeLabelVi: string;
  daySeed: number;
}

function getJulianDayNumber(y: number, m: number, d: number): number {
  const a = Math.floor((14 - m) / 12);
  const y2 = y + 4800 - a;
  const m2 = m + 12 * a - 3;
  return (
    d +
    Math.floor((153 * m2 + 2) / 5) +
    365 * y2 +
    Math.floor(y2 / 4) -
    Math.floor(y2 / 100) +
    Math.floor(y2 / 400) -
    32045
  );
}

export function computeVietnamAlmanac(now: Date): AlmanacSnapshot {
  // Shift to Vietnam UTC+7 cleanly using Intl parts
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Asia/Ho_Chi_Minh',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  }).formatToParts(now);

  const getNum = (type: string) => Number(parts.find((p) => p.type === type)?.value ?? '0');
  const year = getNum('year') || 2026;
  const month = getNum('month') || 1;
  const day = getNum('day') || 1;
  const hour = getNum('hour') % 24;
  const minute = getNum('minute');
  const second = getNum('second');

  const jdn = getJulianDayNumber(year, month, day);
  const dayStemIdx = (jdn + 9) % 10;
  const dayBranchIdx = (jdn + 1) % 12;

  const yearStemIdx = (year + 6) % 10;
  const yearBranchIdx = (year + 8) % 12;

  const currentHourBranchIdx = Math.floor(((hour + 1) % 24) / 2);
  const auspiciousIndices = AUSPICIOUS_HOURS_BY_DAY_BRANCH[dayBranchIdx] ?? [0, 1, 3, 6, 8, 9];

  const auspiciousHours = auspiciousIndices.map((bIdx, idx) => ({
    branch: BRANCHES[bIdx] ?? 'Tý',
    range: HOUR_RANGES[bIdx] ?? '07:00–09:00',
    star: AUSPICIOUS_STARS[idx] ?? 'Thanh Long',
    isNow: bIdx === currentHourBranchIdx,
  }));

  const dateLabelVi = new Intl.DateTimeFormat('vi-VN', {
    timeZone: 'Asia/Ho_Chi_Minh',
    weekday: 'long',
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  }).format(now);

  const pad = (n: number) => String(n).padStart(2, '0');

  return {
    dayCanChi: `Ngày ${STEMS[dayStemIdx]} ${BRANCHES[dayBranchIdx]}`,
    yearCanChi: `Năm ${STEMS[yearStemIdx]} ${BRANCHES[yearBranchIdx]}`,
    dayStemIdx,
    dayBranchIdx,
    currentHourBranch: BRANCHES[currentHourBranchIdx] ?? 'Ngọ',
    isAuspiciousNow: auspiciousIndices.includes(currentHourBranchIdx),
    auspiciousHours,
    directionText: DIRECTIONS[dayStemIdx] ?? DIRECTIONS[0]!,
    dateLabelVi,
    timeLabelVi: `${pad(hour)}:${pad(minute)}:${pad(second)}`,
    daySeed: year * 10000 + month * 100 + day,
  };
}

function interpretWeatherCode(code: number): { label: string; mood: LobbyWeatherMood } {
  if (code === 0) return { label: 'Trời quang nắng đẹp', mood: 'clear' };
  if (code <= 3) return { label: 'Ít mây, nắng nhẹ', mood: 'cloudy' };
  if (code <= 48) return { label: 'Có sương mù nhẹ', mood: 'cloudy' };
  if (code <= 67) return { label: 'Mưa rào nhẹ', mood: 'rain' };
  if (code <= 82) return { label: 'Mưa rào rải rác', mood: 'rain' };
  return { label: 'Có dông nhẹ', mood: 'rain' };
}

export interface LiveWeatherState {
  tempC: number | null;
  feelsLikeC: number | null;
  humidity: number | null;
  windKmh: number | null;
  label: string;
  mood: LobbyWeatherMood;
  loading: boolean;
}

export function useLobbyWeather(city: LobbyCity): LiveWeatherState {
  const [weather, setWeather] = useState<LiveWeatherState>({
    tempC: 27,
    feelsLikeC: 29,
    humidity: 68,
    windKmh: 11,
    label: 'Ít mây, mát dịu',
    mood: 'clear',
    loading: true,
  });

  useEffect(() => {
    let cancelled = false;
    setWeather((prev) => ({ ...prev, loading: true }));

    const url = `https://api.open-meteo.com/v1/forecast?latitude=${city.lat}&longitude=${city.lon}&current=temperature_2m,relative_humidity_2m,apparent_temperature,weather_code,wind_speed_10m&timezone=Asia%2FHo_Chi_Minh`;

    fetch(url)
      .then((res) => (res.ok ? res.json() : Promise.reject(new Error('WEATHER_HTTP_ERROR'))))
      .then(
        (json: {
          current?: {
            temperature_2m?: number;
            apparent_temperature?: number;
            relative_humidity_2m?: number;
            wind_speed_10m?: number;
            weather_code?: number;
          };
        }) => {
          if (cancelled || !json.current) return;
          const interpreted = interpretWeatherCode(json.current.weather_code ?? 1);
          setWeather({
            tempC: Math.round(json.current.temperature_2m ?? 27),
            feelsLikeC: Math.round(json.current.apparent_temperature ?? 29),
            humidity: Math.round(json.current.relative_humidity_2m ?? 68),
            windKmh: Math.round(json.current.wind_speed_10m ?? 10),
            label: interpreted.label,
            mood: interpreted.mood,
            loading: false,
          });
        }
      )
      .catch(() => {
        if (!cancelled) {
          setWeather((prev) => ({ ...prev, loading: false }));
        }
      });

    return () => {
      cancelled = true;
    };
  }, [city.lat, city.lon]);

  return weather;
}

export function LobbyAlmanacPanel({
  city,
  onCityChange,
  weather,
  almanac,
}: {
  city: LobbyCity;
  onCityChange: (next: LobbyCity) => void;
  weather: LiveWeatherState;
  almanac: AlmanacSnapshot;
}) {
  const [horoscopeMode, setHoroscopeMode] = useState<'zodiac' | 'western'>('zodiac');
  const [selectedIdx, setSelectedIdx] = useState<number>(6); // Default Tuổi Ngọ / Sư Tử

  const signs = horoscopeMode === 'zodiac' ? ZODIAC_ANIMALS : WESTERN_SIGNS;
  const activeSign = signs[selectedIdx] ?? signs[0]!;

  const dailyReading = useMemo(() => {
    const hash = (almanac.daySeed * 13 + selectedIdx * 29 + (horoscopeMode === 'zodiac' ? 7 : 41)) % 997;
    const careerStars = 3 + (hash % 3); // 3..5
    const studyStars = 4 + ((hash >> 2) % 2); // 4..5
    const wealthStars = 3 + ((hash >> 4) % 3); // 3..5
    const luckyNum1 = (hash % 9) + 1;
    const luckyNum2 = ((hash * 7) % 88) + 10;
    const luckyColor = LUCKY_COLORS[hash % LUCKY_COLORS.length] ?? LUCKY_COLORS[0];
    const advice = HOROSCOPE_ADVICES[hash % HOROSCOPE_ADVICES.length] ?? HOROSCOPE_ADVICES[0];
    const goldenHour = almanac.auspiciousHours[hash % almanac.auspiciousHours.length];
    return {
      careerStars,
      studyStars,
      wealthStars,
      luckyNumbers: `${luckyNum1}, ${luckyNum2}`,
      luckyColor,
      advice,
      goldenHour: goldenHour ? `${goldenHour.branch} (${goldenHour.range})` : '09:00–11:00',
    };
  }, [almanac.daySeed, almanac.auspiciousHours, selectedIdx, horoscopeMode]);

  const WeatherIcon =
    weather.mood === 'clear'
      ? Sun
      : weather.mood === 'rain'
        ? CloudDrizzle
        : weather.label.includes('dông')
          ? CloudLightning
          : weather.label.includes('mây')
            ? CloudSun
            : Cloud;

  const renderStars = (count: number) => (
    <span className="inline-flex items-center gap-0.5 text-[#C5A35E]">
      {Array.from({ length: 5 }).map((_, i) => (
        <Star
          key={i}
          className={`h-3 w-3 ${i < count ? 'fill-[#C5A35E] text-[#C5A35E]' : 'text-border'}`}
        />
      ))}
    </span>
  );

  return (
    <div className="space-y-3.5">
      {/* Card 1: Live Weather + Can Chi & Giờ Hoàng Đạo */}
      <Panel className="space-y-3.5 p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <WeatherIcon className="h-5 w-5 text-primary" />
            <div>
              <div className="flex items-center gap-1.5">
                <span className="text-lg font-semibold leading-none text-ink">
                  {weather.tempC !== null ? `${weather.tempC}°C` : '—'}
                </span>
                <span className="text-xs text-muted">{weather.label}</span>
              </div>
              <p className="mt-0.5 text-[11px] text-muted">
                Cảm giác {weather.feelsLikeC ?? '—'}°C · <Droplets className="inline h-3 w-3" />{' '}
                {weather.humidity ?? '—'}% · <Wind className="inline h-3 w-3" />{' '}
                {weather.windKmh ?? '—'} km/h
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5">
            <MapPin className="h-3.5 w-3.5 text-muted" />
            <select
              aria-label="Chọn thành phố xem thời tiết"
              value={city.id}
              onChange={(e) => {
                const found = VIETNAM_CITIES.find((c) => c.id === e.target.value);
                if (found) onCityChange(found);
              }}
              className="rounded-input border border-border bg-bg px-2 py-1 text-xs font-medium text-ink"
            >
              {VIETNAM_CITIES.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Can Chi & Giờ Hoàng Đạo Grid */}
        <div className="space-y-2 border-t border-border pt-3">
          <div className="flex flex-wrap items-center justify-between gap-1.5 text-xs">
            <span className="inline-flex items-center gap-1.5 font-semibold text-ink">
              <CalendarDays className="h-3.5 w-3.5 text-primary" />
              {almanac.dayCanChi} · {almanac.yearCanChi}
            </span>
            <Badge tone={almanac.isAuspiciousNow ? 'success' : 'neutral'}>
              {almanac.isAuspiciousNow ? 'Đang trong Giờ Hoàng Đạo' : `Hiện tại: Giờ ${almanac.currentHourBranch}`}
            </Badge>
          </div>

          <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-3">
            {almanac.auspiciousHours.map((h) => (
              <div
                key={h.branch}
                className={`rounded-input border px-2 py-1.5 text-[11px] ${
                  h.isNow
                    ? 'border-primary bg-primary/10 text-ink'
                    : 'border-border/70 bg-subtle/70 text-muted'
                }`}
              >
                <div className="flex items-center justify-between font-semibold text-ink">
                  <span>Giờ {h.branch}</span>
                  <span className="text-[10px] font-normal text-primary">{h.star}</span>
                </div>
                <div className="font-mono text-[10px]">{h.range}</div>
              </div>
            ))}
          </div>

          <p className="flex items-center gap-1.5 text-[11px] text-muted">
            <Compass className="h-3.5 w-3.5 shrink-0 text-primary" />
            <span>
              <strong className="text-ink">Hướng xuất hành tốt:</strong> {almanac.directionText}
            </span>
          </p>
        </div>
      </Panel>

      {/* Card 2: Tử vi Hôm nay (12 Con Giáp / 12 Cung Hoàng Đạo) */}
      <Panel className="space-y-3 p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-1.5">
            <Sparkles className="h-4 w-4 text-primary" />
            <h3 className="text-xs font-semibold uppercase tracking-wide text-ink">
              Tử vi &amp; Năng lượng Hôm nay
            </h3>
          </div>

          <div className="inline-flex rounded-input border border-border bg-subtle p-0.5 text-[11px]">
            <button
              type="button"
              onClick={() => setHoroscopeMode('zodiac')}
              className={`rounded px-2 py-0.5 font-medium transition-colors ${
                horoscopeMode === 'zodiac' ? 'bg-primary text-primary-fg' : 'text-muted hover:text-ink'
              }`}
            >
              12 Con Giáp
            </button>
            <button
              type="button"
              onClick={() => setHoroscopeMode('western')}
              className={`rounded px-2 py-0.5 font-medium transition-colors ${
                horoscopeMode === 'western' ? 'bg-primary text-primary-fg' : 'text-muted hover:text-ink'
              }`}
            >
              12 Cung
            </button>
          </div>
        </div>

        {/* Sign selector */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <select
            aria-label="Chọn tuổi hoặc cung hoàng đạo"
            value={selectedIdx}
            onChange={(e) => setSelectedIdx(Number(e.target.value))}
            className="min-h-[34px] flex-1 rounded-input border border-border bg-bg px-2.5 text-xs font-medium text-ink"
          >
            {signs.map((s, idx) => (
              <option key={s.id} value={idx}>
                {s.label} · Hành {s.element}
              </option>
            ))}
          </select>
          <Badge tone="neutral">Số may mắn: {dailyReading.luckyNumbers}</Badge>
        </div>

        {/* Ratings */}
        <div className="grid grid-cols-3 gap-2 rounded-input bg-subtle p-2.5 text-[11px]">
          <div className="space-y-0.5">
            <p className="text-muted">Học tập / Case</p>
            {renderStars(dailyReading.studyStars)}
          </div>
          <div className="space-y-0.5">
            <p className="text-muted">Sự nghiệp MT</p>
            {renderStars(dailyReading.careerStars)}
          </div>
          <div className="space-y-0.5">
            <p className="text-muted">Tài lộc</p>
            {renderStars(dailyReading.wealthStars)}
          </div>
        </div>

        <div className="space-y-1 text-xs leading-relaxed text-muted">
          <p>
            <strong className="text-ink">{activeSign.label}:</strong> {dailyReading.advice}
          </p>
          <p className="text-[11px]">
            <strong className="text-ink">Giờ vàng ôn thi:</strong> {dailyReading.goldenHour} ·{' '}
            <strong className="text-ink">Màu hợp:</strong> {dailyReading.luckyColor}
          </p>
        </div>
      </Panel>
    </div>
  );
}
