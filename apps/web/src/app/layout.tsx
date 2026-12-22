import type { Metadata, Viewport } from 'next';
import { Inter, Source_Serif_4 } from 'next/font/google';
import '@/styles/globals.css';
import { resolveCurrentSession } from '@/lib/server/auth';
import { FolioProviders } from '@/components/providers';
import { WorkspaceShell } from '@/components/workspace-shell';

const inter = Inter({
  subsets: ['latin', 'vietnamese'],
  weight: ['400', '500', '600'],
  variable: '--font-sans',
  display: 'swap',
});

const sourceSerif = Source_Serif_4({
  subsets: ['latin', 'vietnamese'],
  weight: ['400', '600'],
  variable: '--font-serif',
  display: 'swap',
});

export const metadata: Metadata = {
  title: 'Folio MT — Không gian ôn thi Management Trainee & Business Case',
  description:
    'Nền tảng học thuật và quản trị hành trình ứng tuyển Management Trainee, Aptitude Test và Business Case riêng tư theo từng cá nhân.',
  manifest: '/manifest.webmanifest',
  icons: {
    icon: '/icon.svg',
    apple: '/folio-192.png',
  },
  appleWebApp: {
    capable: true,
    statusBarStyle: 'default',
    title: 'Folio MT',
  },
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: '#F8F9F6' },
    { media: '(prefers-color-scheme: dark)', color: '#151916' },
  ],
};

const THEME_INIT_SCRIPT = `
(function() {
  try {
    var pref = localStorage.getItem('folio_theme_pref') || 'system';
    var dark = pref === 'dark' || (pref === 'system' && window.matchMedia('(prefers-color-scheme: dark)').matches);
    document.documentElement.setAttribute('data-theme', dark ? 'dark' : 'light');
  } catch (e) {}
})();
`;

export const dynamic = 'force-dynamic';

export default async function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const { session } = await resolveCurrentSession();

  return (
    <html
      lang={session?.locale ?? 'vi'}
      suppressHydrationWarning
      className={`${inter.variable} ${sourceSerif.variable}`}
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_INIT_SCRIPT }} />
      </head>
      <body>
        <FolioProviders initialSession={session}>
          <WorkspaceShell>{children}</WorkspaceShell>
        </FolioProviders>
      </body>
    </html>
  );
}
