# =============================================================================
# FOLIO MT — INTERACTIVE CLOUD BOOTSTRAP HELPER (PowerShell)
# Run this script in your own terminal to authenticate Supabase, Vercel & Expo EAS
# without ever pasting secrets or passwords into chat.
# =============================================================================

$ErrorActionPreference = "Stop"
$repoRoot = Split-Path -Parent $PSScriptRoot
Set-Location $repoRoot

Write-Host "=== FOLIO MT CLOUD BOOTSTRAP ===" -ForegroundColor Cyan

Write-Host "`n[1/4] Checking Supabase CLI authentication..." -ForegroundColor Yellow
npx --yes supabase projects list
if ($LASTEXITCODE -ne 0) {
  Write-Host "Opening browser for Supabase login..." -ForegroundColor Green
  npx --yes supabase login
}

Write-Host "`n[2/4] Checking Vercel CLI authentication..." -ForegroundColor Yellow
npx --yes vercel whoami
if ($LASTEXITCODE -ne 0) {
  Write-Host "Opening browser for Vercel login..." -ForegroundColor Green
  npx --yes vercel login
}

Write-Host "`n[3/4] Checking Expo EAS CLI authentication..." -ForegroundColor Yellow
npx --yes eas-cli whoami
if ($LASTEXITCODE -ne 0) {
  Write-Host "Prompting Expo EAS login..." -ForegroundColor Green
  npx --yes eas-cli login
}

Write-Host "`n[4/4] All cloud CLIs checked! Return to Antigravity chat and reply 'đã đăng nhập' so the agent can push migrations, configure preview staging, and trigger your Android APK build." -ForegroundColor Cyan
