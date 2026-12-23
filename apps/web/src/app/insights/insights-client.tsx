'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import { useQuery } from '@tanstack/react-query';
import { Activity, BarChart3, Clock, Compass, Target, TrendingUp } from 'lucide-react';
import { folioQueryKeys } from '@folio/data';
import { formatDateVi } from '@folio/domain';
import { Badge, EmptyState, PageHeader, Panel } from '@/components/ui';

interface InsightsPayload {
  hasRealActivity: boolean;
  totalStudyMinutes: number;
  submittedQuizzesCount: number;
  submittedCasesCount: number;
  starStoriesCount: number;
  documentsStartedCount: number;
  rounds: Array<{
    roundNumber: number;
    code: string;
    titleVi: string;
    studyMinutes: number;
    progress: {
      completedItems: number;
      totalItems: number;
      percent: number;
    };
  }>;
  skillAccuracy: Array<{
    skillTag: string;
    correct: number;
    total: number;
    accuracyPct: number;
  }>;
  quizHistory: Array<{
    attemptOrder: number;
    accuracyPct: number;
    durationSeconds: number;
    submittedAt: string | null;
  }>;
  dailyActivity?: Array<{
    day: string;
    label: string;
    minutes: number;
    quizzes: number;
  }>;
}

const ROUND_COLORS = ['#3B5D46', '#6F9678', '#C5A35E', '#4F635B'] as const;

export function InsightsClient({ userId }: { userId: string }) {
  const [trendMetric, setTrendMetric] = useState<'accuracy' | 'duration'>('accuracy');
  const [hoveredRound, setHoveredRound] = useState<number | null>(null);
  const [hoveredAttempt, setHoveredAttempt] = useState<number | null>(null);
  const [hoveredDay, setHoveredDay] = useState<string | null>(null);

  const { data, isLoading, isError, refetch } = useQuery<InsightsPayload>({
    queryKey: folioQueryKeys.insights(userId),
    queryFn: async () => {
      const res = await fetch('/api/insights', { cache: 'no-store' });
      if (!res.ok) throw new Error('INSIGHTS_LOAD_FAILED');
      return res.json();
    },
  });

  const analytics = useMemo(() => {
    if (!data) return null;
    const avgReadiness = Math.round(
      data.rounds.reduce((sum, r) => sum + r.progress.percent, 0) / Math.max(1, data.rounds.length)
    );
    const avgAccuracy =
      data.quizHistory.length > 0
        ? Math.round(
            data.quizHistory.reduce((sum, q) => sum + q.accuracyPct, 0) / data.quizHistory.length
          )
        : 0;
    const avgDuration =
      data.quizHistory.length > 0
        ? Math.round(
            data.quizHistory.reduce((sum, q) => sum + q.durationSeconds, 0) /
              data.quizHistory.length
          )
        : 0;

    // 5-axis radar values (0..100)
    const radarAxes = [
      { label: 'Vòng 1 · CV', value: data.rounds[0]?.progress.percent ?? 0 },
      { label: 'Vòng 2 · Aptitude', value: data.rounds[1]?.progress.percent ?? 0 },
      { label: 'Vòng 3 · STAR', value: data.rounds[2]?.progress.percent ?? 0 },
      { label: 'Vòng 4 · Case/AC', value: data.rounds[3]?.progress.percent ?? 0 },
      { label: 'Độ chính xác', value: avgAccuracy },
    ];

    return { avgReadiness, avgAccuracy, avgDuration, radarAxes };
  }, [data]);

  if (isError) {
    return (
      <EmptyState
        title="Không thể tải dữ liệu phân tích"
        description="Kết nối máy chủ bị gián đoạn tạm thời. Vui lòng thử tải lại."
        action={
          <button
            type="button"
            onClick={() => void refetch()}
            className="inline-flex min-h-[40px] items-center rounded-input bg-primary px-4 text-xs font-medium text-primary-fg hover:bg-primary-hover"
          >
            Tải lại phân tích
          </button>
        }
      />
    );
  }

  if (isLoading || !data || !analytics) {
    return <div className="h-72 animate-pulse rounded-panel bg-subtle" />;
  }

  // Radar geometry helpers
  const radarCx = 140;
  const radarCy = 128;
  const radarMaxR = 86;
  const getRadarPoint = (index: number, pct: number) => {
    const angle = -Math.PI / 2 + (index * 2 * Math.PI) / 5;
    const r = (Math.max(4, pct) / 100) * radarMaxR;
    return {
      x: radarCx + Math.cos(angle) * r,
      y: radarCy + Math.sin(angle) * r,
    };
  };

  const radarPolygonPoints = analytics.radarAxes
    .map((ax, i) => {
      const pt = getRadarPoint(i, ax.value);
      return `${pt.x.toFixed(1)},${pt.y.toFixed(1)}`;
    })
    .join(' ');

  const targetPolygonPoints = analytics.radarAxes
    .map((_, i) => {
      const pt = getRadarPoint(i, 75);
      return `${pt.x.toFixed(1)},${pt.y.toFixed(1)}`;
    })
    .join(' ');

  // Multi-ring concentric radial chart geometry for 4 rounds
  const ringRadii = [84, 68, 52, 36];

  // Quiz Trend Chart geometry
  const trendW = 460;
  const trendH = 180;
  const padL = 36;
  const padR = 20;
  const padT = 18;
  const padB = 28;
  const plotW = trendW - padL - padR;
  const plotH = trendH - padT - padB;
  const maxDuration = Math.max(
    60,
    ...data.quizHistory.map((q) => q.durationSeconds)
  );
  const trendPoints = data.quizHistory.map((q, idx) => {
    const x =
      data.quizHistory.length === 1
        ? padL + plotW / 2
        : padL + (idx / (data.quizHistory.length - 1)) * plotW;
    const ratio =
      trendMetric === 'accuracy'
        ? Math.min(100, Math.max(0, q.accuracyPct)) / 100
        : Math.min(1, q.durationSeconds / maxDuration);
    const y = padT + plotH * (1 - ratio);
    return { x, y, item: q };
  });

  const trendLinePath = trendPoints
    .map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`)
    .join(' ');

  const trendAreaPath =
    trendPoints.length >= 2
      ? `${trendLinePath} L ${trendPoints[trendPoints.length - 1]!.x.toFixed(1)} ${(padT + plotH).toFixed(1)} L ${trendPoints[0]!.x.toFixed(1)} ${(padT + plotH).toFixed(1)} Z`
      : '';

  const dailyActivity = data.dailyActivity ?? [];
  const maxDailyScore = Math.max(
    1,
    ...dailyActivity.map((d) => d.minutes + d.quizzes * 15)
  );

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Dữ liệu thực chứng cá nhân"
        title="Phân tích tiến độ & Độ chính xác kỹ năng"
        description="Toàn bộ biểu đồ dưới đây được tính trực tiếp từ lịch sử học tập thật của riêng bạn trong cơ sở dữ liệu — trực quan hóa năng lực 4 vòng, xu hướng điểm và nhịp độ ôn luyện."
      />

      {!data.hasRealActivity ? (
        <EmptyState
          title="Chưa có đủ dữ liệu hoạt động để tổng hợp biểu đồ"
          description="Khi bạn đọc một tài liệu trong Thư viện, nộp bài thi Aptitude, lưu một câu chuyện STAR hoặc hoàn tất một phiên Focus Timer, toàn bộ hệ biểu đồ phân tích sẽ xuất hiện tại đây."
          action={
            <Link
              href="/aptitude"
              className="inline-flex min-h-[40px] items-center rounded-input bg-primary px-4 text-xs font-medium text-primary-fg hover:bg-primary-hover"
            >
              Làm thử 1 đề Aptitude ngắn
            </Link>
          }
        />
      ) : (
        <>
          {/* KPI Summary Strip */}
          <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
            <Panel className="flex items-center justify-between p-4">
              <div>
                <p className="text-xs text-muted">Độ sẵn sàng 4 vòng</p>
                <p className="mt-1 text-2xl font-semibold text-primary">
                  {analytics.avgReadiness}%
                </p>
                <p className="mt-0.5 text-[11px] text-muted">
                  {data.totalStudyMinutes} phút thực học
                </p>
              </div>
              <div className="flex h-10 w-10 items-center justify-center rounded-full bg-primary/10 text-primary">
                <Target className="h-5 w-5" />
              </div>
            </Panel>

            <Panel className="flex items-center justify-between p-4">
              <div>
                <p className="text-xs text-muted">Đề Aptitude đã nộp</p>
                <p className="mt-1 text-2xl font-semibold text-ink">
                  {data.submittedQuizzesCount}
                </p>
                <p className="mt-0.5 text-[11px] text-muted">
                  Chính xác TB: <strong className="text-ink">{analytics.avgAccuracy}%</strong>
                </p>
              </div>
              <div className="flex h-10 w-10 items-center justify-center rounded-full bg-subtle text-primary">
                <TrendingUp className="h-5 w-5" />
              </div>
            </Panel>

            <Panel className="flex items-center justify-between p-4">
              <div>
                <p className="text-xs text-muted">Bài giải Case hoàn tất</p>
                <p className="mt-1 text-2xl font-semibold text-ink">{data.submittedCasesCount}</p>
                <p className="mt-0.5 text-[11px] text-muted">
                  Tốc độ đề TB: {analytics.avgDuration}s
                </p>
              </div>
              <div className="flex h-10 w-10 items-center justify-center rounded-full bg-subtle text-primary">
                <BarChart3 className="h-5 w-5" />
              </div>
            </Panel>

            <Panel className="flex items-center justify-between p-4">
              <div>
                <p className="text-xs text-muted">STAR &amp; Tài liệu đã đọc</p>
                <p className="mt-1 text-2xl font-semibold text-ink">
                  {data.starStoriesCount}{' '}
                  <span className="text-sm font-normal text-muted">STAR</span>
                </p>
                <p className="mt-0.5 text-[11px] text-muted">
                  {data.documentsStartedCount} giáo trình đã mở
                </p>
              </div>
              <div className="flex h-10 w-10 items-center justify-center rounded-full bg-subtle text-primary">
                <Compass className="h-5 w-5" />
              </div>
            </Panel>
          </div>

          {/* Row 1: 5-Axis Radar Chart + 4-Round Concentric Radial Donut */}
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            {/* Radar Chart (6 cols) */}
            <Panel className="flex flex-col justify-between space-y-3 p-5 lg:col-span-6">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="text-sm font-semibold text-ink">
                    Biểu đồ Radar 5 Trục Năng lực MT
                  </h2>
                  <p className="text-xs text-muted">
                    So sánh hồ sơ thực tế của bạn với ngưỡng chuẩn 75% (đường nét đứt).
                  </p>
                </div>
                <Badge tone="primary">5 Trục Thực chứng</Badge>
              </div>

              <div className="flex flex-col items-center gap-4 sm:flex-row">
                <svg
                  viewBox="0 0 280 250"
                  className="h-56 w-64 shrink-0"
                  role="img"
                  aria-label="Biểu đồ Radar 5 trục năng lực Management Trainee"
                >
                  {/* Concentric pentagon grids */}
                  {[25, 50, 75, 100].map((lvl) => {
                    const pts = analytics.radarAxes
                      .map((_, i) => {
                        const p = getRadarPoint(i, lvl);
                        return `${p.x.toFixed(1)},${p.y.toFixed(1)}`;
                      })
                      .join(' ');
                    return (
                      <polygon
                        key={lvl}
                        points={pts}
                        fill="none"
                        stroke="currentColor"
                        strokeOpacity={lvl === 100 ? 0.22 : 0.12}
                        strokeWidth="1"
                      />
                    );
                  })}

                  {/* Spokes */}
                  {analytics.radarAxes.map((_, i) => {
                    const outer = getRadarPoint(i, 100);
                    return (
                      <line
                        key={i}
                        x1={radarCx}
                        y1={radarCy}
                        x2={outer.x}
                        y2={outer.y}
                        stroke="currentColor"
                        strokeOpacity="0.14"
                      />
                    );
                  })}

                  {/* 75% Benchmark Polygon */}
                  <polygon
                    points={targetPolygonPoints}
                    fill="none"
                    stroke="#C5A35E"
                    strokeDasharray="4 3"
                    strokeWidth="1.5"
                  />

                  {/* User Actual Polygon */}
                  <polygon
                    points={radarPolygonPoints}
                    fill="#3B5D46"
                    fillOpacity="0.28"
                    stroke="#3B5D46"
                    strokeWidth="2.2"
                  />

                  {/* Axis Nodes & Labels */}
                  {analytics.radarAxes.map((ax, i) => {
                    const pt = getRadarPoint(i, ax.value);
                    const lblPt = getRadarPoint(i, 122);
                    return (
                      <g key={ax.label}>
                        <circle
                          cx={pt.x}
                          cy={pt.y}
                          r="4"
                          fill="#3B5D46"
                          stroke="#F8F9F6"
                          strokeWidth="1.5"
                        />
                        <text
                          x={lblPt.x}
                          y={lblPt.y}
                          textAnchor="middle"
                          fontSize="9"
                          fontWeight="600"
                          fill="currentColor"
                        >
                          {ax.label}
                        </text>
                        <text
                          x={lblPt.x}
                          y={lblPt.y + 11}
                          textAnchor="middle"
                          fontSize="8.5"
                          fill="#3B5D46"
                        >
                          {ax.value}%
                        </text>
                      </g>
                    );
                  })}
                </svg>

                <div className="flex-1 space-y-2 text-xs">
                  {analytics.radarAxes.map((ax) => (
                    <div key={ax.label} className="space-y-1">
                      <div className="flex items-center justify-between">
                        <span className="text-muted">{ax.label}</span>
                        <span className="font-semibold text-ink">{ax.value}%</span>
                      </div>
                      <div className="h-1.5 w-full overflow-hidden rounded-full bg-subtle">
                        <div
                          className="h-full rounded-full bg-primary transition-all duration-500"
                          style={{ width: `${ax.value}%` }}
                        />
                      </div>
                    </div>
                  ))}
                  <div className="flex items-center gap-3 pt-1 text-[11px] text-muted">
                    <span className="inline-flex items-center gap-1">
                      <span className="h-2 w-2 rounded-full bg-[#3B5D46]" /> Thực tế
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <span className="h-2 w-2 rounded-full bg-[#C5A35E]" /> Mục tiêu 75%
                    </span>
                  </div>
                </div>
              </div>
            </Panel>

            {/* 4-Round Concentric Radial Progress Chart (6 cols) */}
            <Panel className="flex flex-col justify-between space-y-3 p-5 lg:col-span-6">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="text-sm font-semibold text-ink">
                    Biểu đồ Vòng tròn Đồng tâm — 4 Vòng Ứng tuyển
                  </h2>
                  <p className="text-xs text-muted">
                    Di chuột vào từng vòng để xem chi tiết tỷ lệ hoàn thành &amp; số phút ôn luyện.
                  </p>
                </div>
                <Badge tone="neutral">4 Vòng MT</Badge>
              </div>

              <div className="flex flex-col items-center gap-5 sm:flex-row">
                <svg
                  viewBox="0 0 210 210"
                  className="h-52 w-52 shrink-0"
                  role="img"
                  aria-label="Biểu đồ vòng tròn đồng tâm tiến độ 4 vòng tuyển dụng"
                >
                  {data.rounds.map((r, idx) => {
                    const radius = ringRadii[idx] ?? 36;
                    const circumference = 2 * Math.PI * radius;
                    const dashOffset = circumference * (1 - r.progress.percent / 100);
                    const color = ROUND_COLORS[idx] ?? '#3B5D46';
                    const isHighlighted = hoveredRound === null || hoveredRound === r.roundNumber;
                    return (
                      <g
                        key={r.roundNumber}
                        className="cursor-pointer transition-opacity duration-200"
                        opacity={isHighlighted ? 1 : 0.3}
                        onMouseEnter={() => setHoveredRound(r.roundNumber)}
                        onMouseLeave={() => setHoveredRound(null)}
                      >
                        <circle
                          cx="105"
                          cy="105"
                          r={radius}
                          fill="none"
                          stroke="currentColor"
                          strokeOpacity="0.1"
                          strokeWidth="10"
                        />
                        <circle
                          cx="105"
                          cy="105"
                          r={radius}
                          fill="none"
                          stroke={color}
                          strokeWidth="10"
                          strokeLinecap="round"
                          strokeDasharray={circumference}
                          strokeDashoffset={dashOffset}
                          transform="rotate(-90 105 105)"
                        />
                      </g>
                    );
                  })}
                  <text
                    x="105"
                    y="102"
                    textAnchor="middle"
                    fontSize="20"
                    fontWeight="700"
                    fill="currentColor"
                  >
                    {hoveredRound
                      ? `${data.rounds.find((r) => r.roundNumber === hoveredRound)?.progress.percent ?? 0}%`
                      : `${analytics.avgReadiness}%`}
                  </text>
                  <text
                    x="105"
                    y="118"
                    textAnchor="middle"
                    fontSize="9"
                    fill="currentColor"
                    opacity="0.65"
                  >
                    {hoveredRound ? `Vòng ${hoveredRound}` : 'Tổng sẵn sàng'}
                  </text>
                </svg>

                <div className="flex-1 space-y-2.5 text-xs">
                  {data.rounds.map((r, idx) => {
                    const color = ROUND_COLORS[idx] ?? '#3B5D46';
                    return (
                      <div
                        key={r.roundNumber}
                        onMouseEnter={() => setHoveredRound(r.roundNumber)}
                        onMouseLeave={() => setHoveredRound(null)}
                        className={`cursor-pointer rounded-input border px-3 py-2 transition-colors ${
                          hoveredRound === r.roundNumber
                            ? 'border-primary bg-subtle'
                            : 'border-border/70 bg-bg'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="inline-flex items-center gap-2 font-medium text-ink">
                            <span
                              className="h-2.5 w-2.5 rounded-full"
                              style={{ backgroundColor: color }}
                            />
                            {r.titleVi}
                          </span>
                          <span className="font-semibold text-ink">{r.progress.percent}%</span>
                        </div>
                        <p className="mt-0.5 pl-4 text-[11px] text-muted">
                          {r.progress.completedItems}/{r.progress.totalItems} mục · {r.studyMinutes}{' '}
                          phút
                        </p>
                      </div>
                    );
                  })}
                </div>
              </div>
            </Panel>
          </div>

          {/* Row 2: Quiz Trend Line/Area Chart + Skill Accuracy Vertical Bar Chart */}
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            {/* Trend Area Chart (7 cols) */}
            <Panel className="space-y-4 p-5 lg:col-span-7">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="text-sm font-semibold text-ink">
                    Biểu đồ Xu hướng Điểm &amp; Tốc độ Aptitude
                  </h2>
                  <p className="text-xs text-muted">
                    Theo dõi biến thiên kết quả qua từng lượt nộp đề thực tế.
                  </p>
                </div>

                <div className="inline-flex rounded-input border border-border bg-subtle p-0.5 text-[11px]">
                  <button
                    type="button"
                    onClick={() => setTrendMetric('accuracy')}
                    className={`rounded px-2.5 py-1 font-medium transition-colors ${
                      trendMetric === 'accuracy'
                        ? 'bg-primary text-primary-fg'
                        : 'text-muted hover:text-ink'
                    }`}
                  >
                    Độ chính xác (%)
                  </button>
                  <button
                    type="button"
                    onClick={() => setTrendMetric('duration')}
                    className={`rounded px-2.5 py-1 font-medium transition-colors ${
                      trendMetric === 'duration'
                        ? 'bg-primary text-primary-fg'
                        : 'text-muted hover:text-ink'
                    }`}
                  >
                    Thời gian (giây)
                  </button>
                </div>
              </div>

              {data.quizHistory.length === 0 ? (
                <div className="flex h-44 items-center justify-center rounded-input border border-dashed border-border bg-bg text-xs text-muted">
                  Nộp tối thiểu 1 đề Aptitude để hiển thị biểu đồ xu hướng.
                </div>
              ) : (
                <div className="space-y-2">
                  <svg
                    viewBox={`0 0 ${trendW} ${trendH}`}
                    className="h-48 w-full"
                    role="img"
                    aria-label="Biểu đồ đường xu hướng điểm Aptitude"
                  >
                    <defs>
                      <linearGradient id="folioTrendGrad" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="#3B5D46" stopOpacity="0.32" />
                        <stop offset="100%" stopColor="#3B5D46" stopOpacity="0.02" />
                      </linearGradient>
                    </defs>

                    {/* Horizontal Grid Lines */}
                    {[0, 25, 50, 75, 100].map((tick) => {
                      const y = padT + plotH * (1 - tick / 100);
                      const label =
                        trendMetric === 'accuracy'
                          ? `${tick}%`
                          : `${Math.round((tick / 100) * maxDuration)}s`;
                      return (
                        <g key={tick}>
                          <line
                            x1={padL}
                            y1={y}
                            x2={trendW - padR}
                            y2={y}
                            stroke="currentColor"
                            strokeOpacity="0.1"
                          />
                          <text
                            x={padL - 6}
                            y={y + 3}
                            textAnchor="end"
                            fontSize="9"
                            fill="currentColor"
                            opacity="0.6"
                          >
                            {label}
                          </text>
                        </g>
                      );
                    })}

                    {/* 80% Pass Benchmark Line */}
                    {trendMetric === 'accuracy' && (
                      <g>
                        <line
                          x1={padL}
                          y1={padT + plotH * 0.2}
                          x2={trendW - padR}
                          y2={padT + plotH * 0.2}
                          stroke="#C5A35E"
                          strokeDasharray="4 3"
                          strokeWidth="1.4"
                        />
                        <text
                          x={trendW - padR}
                          y={padT + plotH * 0.2 - 4}
                          textAnchor="end"
                          fontSize="8.5"
                          fill="#C5A35E"
                        >
                          Ngưỡng đỗ 80%
                        </text>
                      </g>
                    )}

                    {/* Area & Line */}
                    {trendAreaPath && <path d={trendAreaPath} fill="url(#folioTrendGrad)" />}
                    {trendPoints.length >= 2 && (
                      <path
                        d={trendLinePath}
                        fill="none"
                        stroke="#3B5D46"
                        strokeWidth="2.4"
                        strokeLinejoin="round"
                      />
                    )}

                    {/* Interactive Data Points */}
                    {trendPoints.map((pt) => {
                      const isActive = hoveredAttempt === pt.item.attemptOrder;
                      return (
                        <g
                          key={pt.item.attemptOrder}
                          className="cursor-pointer"
                          onMouseEnter={() => setHoveredAttempt(pt.item.attemptOrder)}
                          onMouseLeave={() => setHoveredAttempt(null)}
                        >
                          <circle
                            cx={pt.x}
                            cy={pt.y}
                            r={isActive ? 6.5 : 4.5}
                            fill="#3B5D46"
                            stroke="#F8F9F6"
                            strokeWidth="2"
                          />
                          <text
                            x={pt.x}
                            y={trendH - 8}
                            textAnchor="middle"
                            fontSize="9"
                            fill="currentColor"
                            opacity="0.65"
                          >
                            #{pt.item.attemptOrder}
                          </text>
                        </g>
                      );
                    })}
                  </svg>

                  {/* Active point summary bar */}
                  <div className="flex flex-wrap items-center justify-between gap-2 rounded-input bg-subtle px-3 py-2 text-xs">
                    {(() => {
                      const active =
                        data.quizHistory.find((q) => q.attemptOrder === hoveredAttempt) ??
                        data.quizHistory[data.quizHistory.length - 1]!;
                      return (
                        <>
                          <span className="font-medium text-ink">
                            Lượt #{active.attemptOrder} ({formatDateVi(active.submittedAt)})
                          </span>
                          <span className="text-muted">
                            Chính xác:{' '}
                            <strong className="text-primary">
                              {Math.round(active.accuracyPct)}%
                            </strong>{' '}
                            · Thời gian: <strong className="text-ink">{active.durationSeconds}s</strong>
                          </span>
                        </>
                      );
                    })()}
                  </div>
                </div>
              )}
            </Panel>

            {/* Vertical Bar Chart: Skill Accuracy (5 cols) */}
            <Panel className="space-y-4 p-5 lg:col-span-5">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <h2 className="text-sm font-semibold text-ink">
                    Biểu đồ Cột Độ chính xác theo Kỹ năng
                  </h2>
                  <p className="text-xs text-muted">
                    Tách chi tiết từng nhóm câu hỏi Aptitude đã làm.
                  </p>
                </div>
                <Badge tone="neutral">{data.skillAccuracy.length} kỹ năng</Badge>
              </div>

              {data.skillAccuracy.length === 0 ? (
                <div className="flex h-44 items-center justify-center rounded-input border border-dashed border-border bg-bg text-xs text-muted">
                  Chưa có dữ liệu từng kỹ năng Aptitude.
                </div>
              ) : (
                <div className="space-y-3">
                  {/* Vertical Bar Stage */}
                  <div className="relative flex h-44 items-end justify-around gap-3 rounded-input border border-border bg-bg px-4 pb-7 pt-6">
                    {/* 75% Reference Line */}
                    <div
                      className="pointer-events-none absolute left-3 right-3 border-t border-dashed border-[#C5A35E]/70"
                      style={{ bottom: 'calc(28px + (100% - 52px) * 0.75)' }}
                    >
                      <span className="absolute -top-4 right-0 text-[9px] font-medium text-[#C5A35E]">
                        75%
                      </span>
                    </div>

                    {data.skillAccuracy.map((sk) => {
                      const barColor =
                        sk.accuracyPct >= 75
                          ? '#3B5D46'
                          : sk.accuracyPct >= 50
                            ? '#C5A35E'
                            : '#9B4D4D';
                      const shortName = sk.skillTag.split('—')[0]?.trim() ?? sk.skillTag;
                      return (
                        <div
                          key={sk.skillTag}
                          className="flex h-full flex-1 flex-col items-center justify-end"
                        >
                          <span className="mb-1 text-[10px] font-semibold text-ink">
                            {sk.accuracyPct}%
                          </span>
                          <div className="flex w-full max-w-[44px] flex-1 items-end">
                            <div
                              className="w-full rounded-t-md transition-all duration-500"
                              style={{
                                height: `${Math.max(8, sk.accuracyPct)}%`,
                                backgroundColor: barColor,
                              }}
                              title={`${sk.skillTag}: ${sk.correct}/${sk.total} (${sk.accuracyPct}%)`}
                            />
                          </div>
                          <span
                            className="mt-1.5 max-w-[76px] truncate text-[10px] text-muted"
                            title={sk.skillTag}
                          >
                            {shortName}
                          </span>
                        </div>
                      );
                    })}
                  </div>

                  {/* Detailed legend */}
                  <div className="space-y-1 text-xs">
                    {data.skillAccuracy.map((sk) => (
                      <div key={sk.skillTag} className="flex items-center justify-between text-muted">
                        <span className="truncate">{sk.skillTag}</span>
                        <span className="shrink-0 font-semibold text-ink">
                          {sk.correct}/{sk.total} ({sk.accuracyPct}%)
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </Panel>
          </div>

          {/* Row 3: 14-Day Study & Practice Consistency Bar Chart */}
          {dailyActivity.length > 0 && (
            <Panel className="space-y-4 p-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Activity className="h-4 w-4 text-primary" />
                  <div>
                    <h2 className="text-sm font-semibold text-ink">
                      Biểu đồ Nhịp độ Ôn luyện 14 Ngày Gần Nhất
                    </h2>
                    <p className="text-xs text-muted">
                      Tổng hợp phút học Focus Timer và lượt nộp đề Aptitude theo từng ngày.
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-2 text-xs text-muted">
                  <Clock className="h-3.5 w-3.5 text-primary" />
                  {(() => {
                    const active = dailyActivity.find((d) => d.day === hoveredDay);
                    if (active) {
                      return (
                        <span>
                          Ngày <strong className="text-ink">{active.label}</strong>: {active.minutes}{' '}
                          phút · {active.quizzes} đề nộp
                        </span>
                      );
                    }
                    return <span>Di chuột vào từng cột ngày để xem chi tiết</span>;
                  })()}
                </div>
              </div>

              <div className="grid grid-cols-[repeat(14,minmax(0,1fr))] items-end gap-1.5 rounded-input border border-border bg-bg px-3 pb-2 pt-5 sm:gap-2">
                {dailyActivity.map((d) => {
                  const score = d.minutes + d.quizzes * 15;
                  const heightPct = score > 0 ? Math.max(16, Math.round((score / maxDailyScore) * 100)) : 6;
                  const hasWork = score > 0;
                  return (
                    <div
                      key={d.day}
                      onMouseEnter={() => setHoveredDay(d.day)}
                      onMouseLeave={() => setHoveredDay(null)}
                      className="flex cursor-pointer flex-col items-center gap-1.5"
                    >
                      <div className="flex h-24 w-full items-end justify-center">
                        <div
                          className={`w-full max-w-[26px] rounded-t transition-all duration-300 ${
                            hasWork
                              ? hoveredDay === d.day
                                ? 'bg-[#2C4A36]'
                                : 'bg-primary'
                              : 'bg-subtle'
                          }`}
                          style={{ height: `${heightPct}%` }}
                          title={`${d.label}: ${d.minutes} phút, ${d.quizzes} đề`}
                        />
                      </div>
                      <span className="text-[9px] text-muted">{d.label}</span>
                    </div>
                  );
                })}
              </div>
            </Panel>
          )}
        </>
      )}
    </div>
  );
}
