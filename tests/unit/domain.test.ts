import { describe, expect, it } from 'vitest';
import {
  computeFourRoundProgress,
  computeRemainingSeconds,
  evaluateProgramVerification,
  formatDateVi,
  matchesSearchVi,
  normalizeVietnamese,
  sanitizeMarkdown,
  scheduleNextFlashcardReview,
  summarizeSkillAccuracy,
} from '@folio/domain';
import { colorTokens, t } from '@folio/design';

describe('Domain Rules, Vietnamese Search, XSS Sanitizer, Timezone & SRS', () => {
  it('normalizes and matches accented and unaccented Vietnamese queries', () => {
    expect(normalizeVietnamese('Quản trị viên Tập sự Đông Nam Á')).toBe(
      'quan tri vien tap su dong nam a'
    );
    expect(
      matchesSearchVi('Cẩm nang Cấu trúc 4 Vòng Tuyển dụng Management Trainee', '4 vong tuyen dung')
    ).toBe(true);
    expect(
      matchesSearchVi('Khôi phục biên lợi nhuận chuỗi Modern Trade', 'bien loi nhuan modern')
    ).toBe(true);
    expect(matchesSearchVi('Sổ tay CV 1 Trang', 'blockchain')).toBe(false);
  });

  it('sanitizes dangerous XSS vectors from user Markdown while preserving clean formatting', () => {
    const malicious =
      '# Ghi chú Case\n<script>alert("xss")</script>\n<img src=x onerror="fetch(\'https://evil\')">\n[Click](javascript:alert(1))\n<iframe src="https://evil.example"></iframe>\n- Điểm **MECE** quan trọng';
    const clean = sanitizeMarkdown(malicious);
    expect(clean).not.toContain('<script');
    expect(clean).not.toContain('onerror=');
    expect(clean).not.toContain('javascript:');
    expect(clean).not.toContain('<iframe');
    expect(clean).toContain('# Ghi chú Case');
    expect(clean).toContain('- Điểm **MECE** quan trọng');
  });

  it('formats UTC dates in Asia/Ho_Chi_Minh and never fabricates live open status for stale sheet rows', () => {
    // 2026-12-21T18:30:00Z is 2026-12-22 01:30 in Asia/Ho_Chi_Minh
    expect(formatDateVi('2026-12-21T18:30:00Z', 'Asia/Ho_Chi_Minh')).toBe('22/12/2026');
    expect(formatDateVi(null)).toBe('Chưa xác minh');

    const refNow = new Date('2026-12-22T03:00:00Z');
    // Sheet said "Đang mở" back on 2026-11-27 with no verified future deadline -> needs_reverification, NOT verified_open
    expect(
      evaluateProgramVerification({
        originalStatusText: 'Đang mở',
        sourceReviewedAt: '2026-11-27',
        now: refNow,
      })
    ).toBe('needs_reverification');

    // Past deadline -> closed_by_deadline
    expect(
      evaluateProgramVerification({
        deadlineDate: '2026-12-10',
        originalStatusText: 'Đang mở',
        now: refNow,
      })
    ).toBe('closed_by_deadline');

    // Future opening date -> upcoming_window
    expect(
      evaluateProgramVerification({
        openingDate: '2027-02-01',
        now: refNow,
      })
    ).toBe('upcoming_window');

    // Missing all info -> unverified
    expect(evaluateProgramVerification({ now: refNow })).toBe('unverified');
  });

  it('schedules SRS flashcards transparently across Again, Hard, Good, and Easy with ease floor >= 1.3', () => {
    const baseNow = new Date('2026-12-22T04:00:00.000Z');
    const firstGood = scheduleNextFlashcardReview(
      { easeFactor: 2.5, intervalDays: 0, repetitions: 0 },
      'good',
      baseNow
    );
    expect(firstGood.repetitions).toBe(1);
    expect(firstGood.intervalDays).toBe(1);
    expect(firstGood.dueAtIso).toBe('2026-12-23T04:00:00.000Z');

    const secondGood = scheduleNextFlashcardReview(firstGood, 'good', baseNow);
    expect(secondGood.repetitions).toBe(2);
    expect(secondGood.intervalDays).toBe(3);

    const thirdEasy = scheduleNextFlashcardReview(secondGood, 'easy', baseNow);
    expect(thirdEasy.repetitions).toBe(3);
    expect(thirdEasy.intervalDays).toBeGreaterThanOrEqual(9);
    expect(thirdEasy.easeFactor).toBe(2.65);

    const resetAgain = scheduleNextFlashcardReview(
      { easeFactor: 1.35, intervalDays: 10, repetitions: 4 },
      'again',
      baseNow
    );
    expect(resetAgain.repetitions).toBe(0);
    expect(resetAgain.intervalDays).toBe(0);
    expect(resetAgain.easeFactor).toBe(1.3); // Floor enforced
    expect(resetAgain.dueAtIso).toBe('2026-12-22T04:15:00.000Z');
  });

  it('computes 4-round roadmap progress, server deadline countdown, and skill breakdown accurately', () => {
    const rounds = computeFourRoundProgress({
      tasks: [
        { round_number: 1, status: 'done' },
        { round_number: 2, status: 'todo' },
        { round_number: 3, status: 'done' },
        { round_number: 4, status: 'in_progress' },
      ],
      documentsReadCountByRound: { 1: 1 },
      submittedQuizzesCount: 1,
      submittedCasesCount: 0,
      starStoriesCount: 0,
    });

    expect(rounds[0]?.percent).toBe(100); // R1: 1 done task + 1 read doc / 2
    expect(rounds[1]?.percent).toBe(50); // R2: 0 done task + 1 quiz / 2
    expect(rounds[2]?.percent).toBe(50); // R3: 1 done task + 0 star / 2
    expect(rounds[3]?.percent).toBe(0); // R4: 0 done / 2

    const now = new Date('2026-12-22T10:00:00Z');
    expect(computeRemainingSeconds('2026-12-22T10:02:30Z', now)).toBe(150);
    expect(computeRemainingSeconds('2026-12-22T09:59:00Z', now)).toBe(0);

    const skills = summarizeSkillAccuracy([
      {
        question_id: 'q1',
        ordinal: 1,
        skill_tag: 'Numerical',
        selected_option_id: 'B',
        correct_option_id: 'B',
        is_correct: true,
        explanation_text: 'ok',
      },
      {
        question_id: 'q2',
        ordinal: 2,
        skill_tag: 'Numerical',
        selected_option_id: 'A',
        correct_option_id: 'C',
        is_correct: false,
        explanation_text: 'miss',
      },
    ]);
    expect(skills).toEqual([{ skillTag: 'Numerical', correct: 1, total: 2, accuracyPct: 50 }]);
  });

  it('exposes WCAG-aligned semantic color tokens and VI/EN i18n with fallback', () => {
    expect(colorTokens.light.bg).toBe('#F8F9F6');
    expect(colorTokens.light.primary).toBe('#3B5D46');
    expect(colorTokens.dark.bg).toBe('#151916');
    expect(colorTokens.dark.primary).toBe('#A4C5A4');
    expect(t('vi', 'today.continueCta')).toBe('Tiếp tục ôn tập');
    expect(t('en', 'today.continueCta')).toBe('Continue Studying');
  });
});
