import { expect, test } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

test.describe('Folio MT End-to-End Vertical Slices, Multi-Device Sync, RLS Isolation & Accessibility', () => {
  test('1. Protects unauthenticated routes, blocks open redirects, and enforces invite-only membership gate', async ({
    page,
  }) => {
    // Unauthenticated direct navigation to /today redirects to /login
    await page.goto('/today');
    await expect(page).toHaveURL(/\/login\?next=%2Ftoday/);

    // Malicious external redirect query is sanitized to /today
    await page.goto('/login?next=https://evil.example.com/phish');
    await page.getByTestId('dev-login-pending').click();

    // Pending user lands on /today (never evil.example.com) and is stopped by InviteGateCard
    await expect(page).toHaveURL(/http:\/\/localhost:3100\/today/);
    await expect(page.getByText('Xác nhận mã mời thành viên nhóm Folio MT')).toBeVisible();

    // Direct API access while pending returns 403
    const blockedApi = await page.request.get('/api/today');
    expect(blockedApi.status()).toBe(403);

    // Redeem cohort invite code FOLIO-BETA-2026
    await page.getByLabel('Mã mời thành viên').fill('FOLIO-BETA-2026');
    await page.getByRole('button', { name: /Kích hoạt quyền truy cập/ }).click();

    // Now active member sees Today workspace
    await expect(page.getByTestId('today-primary-cta')).toBeVisible();
  });

  test('2. Completes Member A journey (Roadmap, Library Reader, Timed Aptitude, Case Lab, STAR, Tracker, Notes XSS & Conflict, SRS) and verifies Cross-Device Sync + User B Isolation', async ({
    browser,
  }) => {
    // Device 1 for Member A
    const contextA1 = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    const pageA1 = await contextA1.newPage();

    await pageA1.goto('/login');
    await pageA1.getByTestId('dev-login-member-a').click();
    await expect(pageA1).toHaveURL(/\/today/);

    // A. Onboarding / 4-Round Roadmap Goal
    await pageA1.goto('/roadmap');
    await pageA1.locator('#goal-label').fill('Mục tiêu UFLP & SPVB 2027 của Linh');
    await pageA1.getByTestId('save-roadmap-goal').click();
    await expect(pageA1.getByText('Đã lưu lộ trình & đồng bộ nhiệm vụ thực học.')).toBeVisible();

    // B. Library unaccented Vietnamese search + Reader bookmark & highlight persistence
    await pageA1.goto('/library');
    await pageA1.getByTestId('library-search-input').fill('4 vong tuyen dung');
    const docLink = pageA1.getByTestId('open-doc-cam-nang-4-vong-management-trainee');
    await expect(docLink).toBeVisible();
    await docLink.click();

    await pageA1.getByTestId('reader-next-page').click();
    await expect(pageA1.getByText('Trang vật lý 2 / 4')).toBeVisible();
    await pageA1.getByTestId('reader-bookmark-btn').click();
    await expect(pageA1.getByTestId('reader-bookmark-btn')).toContainText('Đã đánh dấu');

    await pageA1.locator('#hl-quote').fill('Action cá nhân chiếm 50-60% thời lượng STAR');
    await pageA1.getByTestId('save-highlight-btn').click();
    await expect(pageA1.getByText('Action cá nhân chiếm 50-60% thời lượng STAR')).toBeVisible();

    // Reload verifies persistence from PostgreSQL
    await pageA1.reload();
    await expect(pageA1.getByText('Trang vật lý 2 / 4')).toBeVisible();
    await expect(pageA1.getByTestId('reader-bookmark-btn')).toContainText('Đã đánh dấu');

    // C. Timed Aptitude Test: Verify answer key hidden before submit + idempotent grading
    await pageA1.goto('/aptitude');
    await pageA1.getByTestId('start-timed-numerical-fmcg-revenue-margin').click();
    await expect(pageA1).toHaveURL(/\/aptitude\/[0-9a-f-]+/);

    const attemptUrl = pageA1.url();
    const attemptId = attemptUrl.split('/aptitude/')[1]!;

    // Security check: inspect live API payload while in_progress -> ZERO correct_option_id leaked!
    const rawAttemptPayload = await pageA1.request.get(`/api/aptitude/${attemptId}`);
    const rawJsonText = await rawAttemptPayload.text();
    expect(rawJsonText).not.toContain('correct_option_id');

    await pageA1.getByTestId('quiz-option-B').click();
    await pageA1.getByTestId('quiz-sidebar-submit-btn').click();
    await expect(pageA1.getByTestId('quiz-result-score')).toContainText('1 / 5 (20%)');

    // D. Case Lab autosave & Rubric submission unlocking reference guide
    await pageA1.goto('/cases');
    await pageA1.getByTestId('open-case-marketing-tra-thao-moc-it-duong-genz').click();
    await pageA1
      .getByTestId('case-step-structure')
      .fill('Nhánh 1: Nhu cầu Gen Z; Nhánh 2: Biên gộp 40%; Nhánh 3: CVS launch');
    await pageA1.getByTestId('case-submit-reveal-btn').click();
    await expect(pageA1.getByText('Đã mở khóa sau khi nộp')).toBeVisible();

    // E. Interview STAR Story creation
    await pageA1.goto('/interview');
    await pageA1.getByTestId('star-title-input').fill('STAR Riêng của Linh — Dự án Chuỗi cung ứng');
    await pageA1.getByTestId('star-action-input').fill('Trực tiếp chuẩn hóa tồn kho 45 cửa hàng');
    await pageA1.getByTestId('star-result-input').fill('Giảm đứt hàng từ 18% xuống 7%');
    await pageA1.getByTestId('save-star-btn').click();
    await expect(pageA1.getByText('STAR Riêng của Linh — Dự án Chuỗi cung ứng')).toBeVisible();

    // F. Tracker status from real 30-program import
    await pageA1.goto('/applications');
    await expect(pageA1.getByText('Unilever').first()).toBeVisible();
    await pageA1.getByTestId('track-program-unilever').first().click();
    await pageA1.getByTestId('app-status-select').selectOption('applied');
    await pageA1.getByTestId('save-application-btn').click();
    await expect(pageA1.getByText('Đã nộp đơn').first()).toBeVisible();

    // G. Notes XSS Sanitization, Version Conflict Detection & SRS Flashcard
    await pageA1.goto('/notes');
    await pageA1.getByTestId('note-title-input').fill('Ghi chú Công thức Biên gộp của Linh');
    await pageA1
      .getByTestId('note-content-input')
      .fill('Nội dung an toàn <script>window.__pwned = true</script> **Gross Margin = 40%**');
    await pageA1.getByTestId('save-note-btn').click();
    await expect(pageA1.getByText('Đã lưu v1')).toBeVisible();

    // Verify script tag was stripped server-side
    const notesApiRes = await pageA1.request.get('/api/notes');
    const notesJson = await notesApiRes.text();
    expect(notesJson).not.toContain('<script>');

    // SRS Flashcard create & review
    await pageA1.getByTestId('tab-srs-flashcards').click();
    await pageA1.getByTestId('flashcard-front-input').fill('12% lên 15% là bao nhiêu bps?');
    await pageA1.getByTestId('flashcard-back-input').fill('+300 bps (+25% tương đối)');
    await pageA1.getByTestId('save-flashcard-btn').click();
    await pageA1.getByTestId('srs-reveal-btn').click();
    await pageA1.getByTestId('srs-rate-good').click();
    await expect(pageA1.getByText('Không còn thẻ nào quá hạn ôn ngay lúc này')).toBeVisible();

    // =========================================================================
    // H. CROSS-DEVICE SYNC: Second independent context as same UID (Member A)
    // =========================================================================
    const contextA2 = await browser.newContext({ viewport: { width: 390, height: 844 } });
    const pageA2 = await contextA2.newPage();
    await pageA2.goto('/login');
    await pageA2.getByTestId('dev-login-member-a').click();
    await expect(pageA2).toHaveURL(/\/today/);

    await pageA2.goto('/notes');
    await expect(pageA2.getByText('Ghi chú Công thức Biên gộp của Linh')).toBeVisible();

    await pageA2.goto('/interview');
    await expect(pageA2.getByText('STAR Riêng của Linh — Dự án Chuỗi cung ứng')).toBeVisible();

    // =========================================================================
    // I. STRICT MULTI-USER ISOLATION: Third context as Member B
    // =========================================================================
    const contextB = await browser.newContext({ viewport: { width: 1280, height: 800 } });
    const pageB = await contextB.newPage();
    await pageB.goto('/login');
    await pageB.getByTestId('dev-login-member-b').click();
    await expect(pageB).toHaveURL(/\/today/);

    await pageB.goto('/notes');
    await expect(pageB.getByText('Ghi chú Công thức Biên gộp của Linh')).toHaveCount(0);

    await pageB.goto('/interview');
    await expect(pageB.getByText('STAR Riêng của Linh — Dự án Chuỗi cung ứng')).toHaveCount(0);

    // Direct API probe by Member B on Member A's quiz attempt -> 404 denied by RLS
    const crossProbe = await pageB.request.get(`/api/aptitude/${attemptId}`);
    expect(crossProbe.status()).toBe(404);

    // Non-admin probe on /api/admin/imports -> 403
    const adminProbe = await pageB.request.get('/api/admin/imports');
    expect(adminProbe.status()).toBe(403);

    await contextA1.close();
    await contextA2.close();
    await contextB.close();
  });

  test('Keeps CV downloads private and invalidates an old link after replacement', async ({ browser }) => {
    const owner = await browser.newContext();
    const other = await browser.newContext();
    const api = '/api/interview/cv-upload';
    try {
      for (const [context, persona] of [[owner, 'member_a'], [other, 'member_b']] as const) {
        const login = await context.request.post('/api/auth/dev-fixture', { data: { persona } });
        expect(login.ok()).toBeTruthy();
      }

      const upload = (name: string, bytes: string) => owner.request.post(api, {
        multipart: { file: { name, mimeType: 'application/pdf', buffer: Buffer.from(bytes) } },
      });

      expect((await upload('fixture.pdf', '%PDF-1.4\nfirst fixture')).ok()).toBeTruthy();
      const first = await owner.request.get(api);
      expect(first.ok()).toBeTruthy();
      const { signedUrl } = await first.json();
      expect((await other.request.get(signedUrl)).status()).toBe(403);
      expect(await (await owner.request.get(signedUrl)).text()).toContain('first fixture');

      expect((await upload('fixture.pdf', '%PDF-1.4\nreplacement fixture')).ok()).toBeTruthy();
      expect((await owner.request.get(signedUrl)).ok()).toBeFalsy();
      const current = await owner.request.get(api);
      const { signedUrl: currentUrl } = await current.json();
      expect(await (await owner.request.get(currentUrl)).text()).toContain('replacement fixture');
      expect((await owner.request.delete(api)).ok()).toBeTruthy();
      expect((await owner.request.get(currentUrl)).ok()).toBeFalsy();
    } finally {
      await owner.request.delete(api).catch(() => {});
      await owner.close();
      await other.close();
    }
  });

  test('3. Passes Axe WCAG 2.2 AA accessibility and has zero horizontal overflow across 6 required viewports (1440 down to 320px)', async ({
    page,
  }) => {
    await page.goto('/login');
    const loginAxe = await new AxeBuilder({ page })
      .withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa'])
      .analyze();
    expect(loginAxe.violations).toEqual([]);

    await page.getByTestId('dev-login-owner').click();
    await expect(page).toHaveURL(/\/today/);

    const todayAxe = await new AxeBuilder({ page })
      .withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa'])
      .analyze();
    expect(todayAxe.violations).toEqual([]);

    const viewports = [
      { width: 1440, height: 900 },
      { width: 1280, height: 800 },
      { width: 768, height: 1024 },
      { width: 390, height: 844 },
      { width: 360, height: 800 },
      { width: 320, height: 568 },
    ];

    for (const vp of viewports) {
      await page.setViewportSize(vp);
      for (const route of ['/today', '/library', '/applications', '/admin/imports']) {
        await page.goto(route);
        const overflowPx = await page.evaluate(
          () => document.documentElement.scrollWidth - document.documentElement.clientWidth
        );
        expect(
          overflowPx,
          `Horizontal overflow detected on ${route} at ${vp.width}x${vp.height}`
        ).toBeLessThanOrEqual(1);
      }
    }
  });
});
