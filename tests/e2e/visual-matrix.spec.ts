import path from 'node:path';
import fs from 'node:fs';
import { expect, test } from '@playwright/test';

const SCREENSHOT_DIR = process.env.FOLIO_QA_SCREENSHOT_DIR
  ? path.resolve(process.env.FOLIO_QA_SCREENSHOT_DIR)
  : path.resolve(process.cwd(), '.local-data', 'qa-screenshots');

test('Captures full 10-screen & 6-viewport Light/Dark visual QA matrix with zero console errors', async ({
  page,
}) => {
  fs.mkdirSync(SCREENSHOT_DIR, { recursive: true });
  const pageErrors: string[] = [];
  page.on('pageerror', (err) => pageErrors.push(err.message));

  // 1. Login (1440x900 Light)
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/login');
  await expect(page.getByText('Đăng nhập bằng Google')).toBeVisible();
  await page.screenshot({ path: path.join(SCREENSHOT_DIR, '01-login-1440-light.png') });

  // Sign in as Owner / Admin
  await page.getByTestId('dev-login-owner').click();
  await expect(page).toHaveURL(/\/today/);

  // 2. Today (1440x900 Light & Dark)
  await expect(page.getByTestId('today-primary-cta')).toBeVisible();
  await page.screenshot({ path: path.join(SCREENSHOT_DIR, '02-today-1440-light.png') });
  await page.getByLabel('Chuyển chế độ giao diện Sáng / Tối').click();
  await page.screenshot({ path: path.join(SCREENSHOT_DIR, '03-today-1440-dark.png') });
  await page.getByLabel('Chuyển chế độ giao diện Sáng / Tối').click();

  // 3. Core Desktop Screens (1440x900 & 1280x800)
  await page.goto('/roadmap');
  await expect(page.getByText('Lộ trình ôn luyện Management Trainee')).toBeVisible();
  await page.screenshot({ path: path.join(SCREENSHOT_DIR, '04-roadmap-1440-light.png') });

  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto('/library');
  await expect(page.getByText('Cẩm nang Cấu trúc 4 Vòng').first()).toBeVisible();
  await page.screenshot({ path: path.join(SCREENSHOT_DIR, '05-library-1280-light.png') });

  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/library/10000000-0000-4000-8000-000000000001');
  await expect(page.getByText('Mục lục trang')).toBeVisible();
  await page.screenshot({ path: path.join(SCREENSHOT_DIR, '06-reader-1440-light.png') });

  await page.goto('/aptitude');
  await page.getByTestId('start-timed-numerical-fmcg-revenue-margin').click();
  await expect(page.getByText('Bảng điều hướng câu hỏi')).toBeVisible();
  await page.screenshot({ path: path.join(SCREENSHOT_DIR, '07-quiz-timed-1440-light.png') });

  await page.goto('/cases/30000000-0000-4000-8000-000000000001');
  await expect(page.getByText('Trình soạn bài giải 4 bước')).toBeVisible();
  await page.screenshot({ path: path.join(SCREENSHOT_DIR, '08-caselab-1440-light.png') });

  await page.goto('/interview');
  await expect(page.getByText('Ngân hàng STAR, Checklist CV riêng & Câu hỏi Năng lực')).toBeVisible();
  await page.screenshot({ path: path.join(SCREENSHOT_DIR, '09-interview-1440-light.png') });

  await page.goto('/applications');
  await expect(page.getByText('Unilever').first()).toBeVisible();
  await page.screenshot({ path: path.join(SCREENSHOT_DIR, '10-tracker-1440-light.png') });

  await page.goto('/settings');
  await expect(page.getByText('Cài đặt hệ thống')).toBeVisible();
  await page.screenshot({ path: path.join(SCREENSHOT_DIR, '11-settings-1440-light.png') });

  await page.goto('/admin/imports');
  await expect(page.getByText('Đối soát Manifest Google Drive & Duyệt Catalog')).toBeVisible();
  await page.screenshot({ path: path.join(SCREENSHOT_DIR, '12-admin-imports-1440-light.png') });

  // 4. Tablet & Mobile Viewports (768x1024, 390x844 Light & Dark, 360x800, 320x568)
  await page.setViewportSize({ width: 768, height: 1024 });
  await page.goto('/today');
  await expect(page.getByTestId('today-primary-cta')).toBeVisible();
  await page.screenshot({ path: path.join(SCREENSHOT_DIR, '13-today-768x1024-tablet.png') });

  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/applications');
  await expect(
    page.getByRole('button', { name: /Ghim theo dõi|Cập nhật/ }).first()
  ).toBeVisible();
  await page.screenshot({ path: path.join(SCREENSHOT_DIR, '14-tracker-390x844-mobile-light.png') });
  await page.getByLabel('Chuyển chế độ giao diện Sáng / Tối').click();
  await page.screenshot({ path: path.join(SCREENSHOT_DIR, '15-tracker-390x844-mobile-dark.png') });
  await page.getByLabel('Chuyển chế độ giao diện Sáng / Tối').click();

  await page.setViewportSize({ width: 360, height: 800 });
  await page.goto('/library');
  await expect(page.getByText('Cẩm nang Cấu trúc 4 Vòng').first()).toBeVisible();
  await page.screenshot({ path: path.join(SCREENSHOT_DIR, '16-library-360x800-mobile.png') });

  await page.setViewportSize({ width: 320, height: 568 });
  await page.goto('/today');
  await expect(page.getByTestId('today-primary-cta')).toBeVisible();
  await page.screenshot({ path: path.join(SCREENSHOT_DIR, '17-today-320x568-compact.png') });

  expect(pageErrors).toEqual([]);
});
