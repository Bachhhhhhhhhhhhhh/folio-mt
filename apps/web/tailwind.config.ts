import type { Config } from 'tailwindcss';

const config: Config = {
  darkMode: ['class', '[data-theme="dark"]'],
  content: ['./src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        bg: 'var(--bg)',
        surface: 'var(--surface)',
        subtle: 'var(--subtle-surface)',
        ink: 'var(--text)',
        muted: 'var(--text-secondary)',
        primary: {
          DEFAULT: 'var(--primary)',
          hover: 'var(--primary-hover)',
          fg: 'var(--on-primary)',
        },
        accent: 'var(--accent)',
        border: 'var(--border)',
        danger: {
          DEFAULT: 'var(--danger)',
          subtle: 'var(--danger-subtle)',
        },
        warning: {
          DEFAULT: 'var(--warning)',
          subtle: 'var(--warning-subtle)',
        },
        success: {
          DEFAULT: 'var(--success)',
          subtle: 'var(--success-subtle)',
        },
        ring: 'var(--focus-ring)',
      },
      borderRadius: {
        input: '7px',
        panel: '10px',
      },
      fontFamily: {
        sans: ['var(--font-sans)', 'Inter', 'Be Vietnam Pro', 'system-ui', 'sans-serif'],
        serif: ['var(--font-serif)', 'Source Serif 4', 'Georgia', 'serif'],
      },
    },
  },
  plugins: [],
};

export default config;
