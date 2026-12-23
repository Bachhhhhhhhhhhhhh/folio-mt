'use client';

import React from 'react';

/**
 * Editorial Forest Minimalism — Core UI Primitives
 * Designed upfront to avoid repetitive generic AI-card layouts:
 * - Hairline borders (`border-border`), flat surfaces, crisp typographic hierarchy,
 * - Minimum 44px touch targets on mobile controls, visible keyboard focus rings,
 * - Semantic badges for provenance (`authored_original`, `needs_reverification`, `private`).
 */

export function PageHeader({
  eyebrow,
  title,
  description,
  actions,
}: {
  eyebrow?: string;
  title: string;
  description?: string;
  actions?: React.ReactNode;
}) {
  return (
    <header className="flex flex-col gap-3 border-b border-border pb-5 sm:flex-row sm:items-end sm:justify-between">
      <div className="min-w-0 space-y-1">
        {eyebrow ? (
          <p className="text-xs font-medium uppercase tracking-wider text-muted">{eyebrow}</p>
        ) : null}
        <h1 className="text-[22px] font-semibold leading-tight tracking-tight text-ink lg:text-[28px]">
          {title}
        </h1>
        {description ? (
          <p className="max-w-2xl text-sm leading-relaxed text-muted">{description}</p>
        ) : null}
      </div>
      {actions ? <div className="flex shrink-0 flex-wrap items-center gap-2">{actions}</div> : null}
    </header>
  );
}

export function Panel({
  children,
  className = '',
  subtle = false,
  interactive = false,
}: {
  children: React.ReactNode;
  className?: string;
  subtle?: boolean;
  interactive?: boolean;
}) {
  return (
    <section
      className={`folio-card rounded-panel border border-border ${
        subtle ? 'bg-subtle' : 'bg-surface'
      } ${interactive ? 'folio-card-interactive' : ''} ${className}`}
    >
      {children}
    </section>
  );
}

export function Badge({
  children,
  tone = 'neutral',
  title,
}: {
  children: React.ReactNode;
  tone?: 'neutral' | 'primary' | 'success' | 'warning' | 'danger';
  title?: string;
}) {
  const toneClass =
    tone === 'primary'
      ? 'bg-accent text-ink border-border'
      : tone === 'success'
        ? 'bg-success-subtle text-success border-success/25'
        : tone === 'warning'
          ? 'bg-warning-subtle text-warning border-warning/25'
          : tone === 'danger'
            ? 'bg-danger-subtle text-danger border-danger/25'
            : 'bg-subtle text-muted border-border';

  return (
    <span
      title={title}
      className={`inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-input border px-2 py-0.5 text-xs font-medium ${toneClass}`}
    >
      {children}
    </span>
  );
}

export function Button({
  children,
  variant = 'primary',
  size = 'md',
  className = '',
  type = 'button',
  ...rest
}: React.ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: 'primary' | 'secondary' | 'ghost' | 'danger';
  size?: 'sm' | 'md';
}) {
  const variantCls =
    variant === 'primary'
      ? 'bg-primary text-primary-fg hover:bg-primary-hover border border-transparent'
      : variant === 'secondary'
        ? 'bg-surface text-ink border border-border hover:bg-subtle'
        : variant === 'danger'
          ? 'bg-danger-subtle text-danger border border-danger/30 hover:bg-danger hover:text-white'
          : 'bg-transparent text-muted hover:text-ink hover:bg-subtle border border-transparent';

  const sizeCls =
    size === 'sm'
      ? 'min-h-[44px] sm:min-h-[36px] px-3 py-1.5 text-xs whitespace-nowrap'
      : 'min-h-[44px] px-4 py-2 text-sm whitespace-nowrap';

  return (
    <button
      type={type}
      className={`inline-flex items-center justify-center gap-2 rounded-input font-medium transition-all duration-150 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-50 disabled:active:scale-100 ${variantCls} ${sizeCls} ${className}`}
      {...rest}
    >
      {children}
    </button>
  );
}

export function EmptyState({
  title,
  description,
  action,
}: {
  title: string;
  description: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="rounded-panel border border-dashed border-border bg-subtle/50 px-5 py-8 text-center">
      <h3 className="text-sm font-semibold text-ink">{title}</h3>
      <p className="mx-auto mt-1.5 max-w-md text-xs leading-relaxed text-muted">{description}</p>
      {action ? <div className="mt-4 flex justify-center">{action}</div> : null}
    </div>
  );
}

export function VerificationBadge({ status, reviewedAt }: { status: string; reviewedAt?: string | null }) {
  const rev = reviewedAt ? ` · ${reviewedAt}` : '';
  if (status === 'verified_open') {
    return <Badge tone="success">Đang mở đã đối chiếu{rev}</Badge>;
  }
  if (status === 'upcoming_window') {
    return <Badge tone="primary">Sắp tới kỳ mở đơn{rev}</Badge>;
  }
  if (status === 'closed_by_deadline') {
    return <Badge tone="neutral">Đã qua hạn ghi nhận{rev}</Badge>;
  }
  if (status === 'needs_reverification') {
    return <Badge tone="warning">Cần đối chiếu cổng{rev}</Badge>;
  }
  return <Badge tone="neutral">Chưa xác minh lịch mới</Badge>;
}

/**
 * Safe inline & block Markdown formatter (**bold**, *italic*, `code`, bullet lists)
 * Normalizes escaped literal \n sequences and renders zero raw HTML.
 */
function renderInlineTokens(line: string): React.ReactNode[] {
  const tokens = line.split(/(\*\*[^*]+\*\*|`[^`]+`|\*[^*]+\*)/g);
  return tokens.map((tok, i) => {
    if (tok.startsWith('**') && tok.endsWith('**') && tok.length > 4) {
      return (
        <strong key={i} className="font-semibold text-ink">
          {tok.slice(2, -2)}
        </strong>
      );
    }
    if (tok.startsWith('`') && tok.endsWith('`') && tok.length > 2) {
      return (
        <code
          key={i}
          className="rounded border border-border bg-subtle px-1.5 py-0.5 font-mono text-[0.88em] text-ink"
        >
          {tok.slice(1, -1)}
        </code>
      );
    }
    if (tok.startsWith('*') && tok.endsWith('*') && tok.length > 2) {
      return (
        <em key={i} className="italic">
          {tok.slice(1, -1)}
        </em>
      );
    }
    return <React.Fragment key={i}>{tok}</React.Fragment>;
  });
}

export function FormattedMarkdown({
  text,
  className = '',
}: {
  text: string;
  className?: string;
}) {
  const normalized = (text ?? '').replace(/\\n/g, '\n').trim();
  if (!normalized) return null;

  const blocks = normalized.split(/\n{2,}/);
  return (
    <div className={`space-y-3 ${className}`}>
      {blocks.map((block, bIdx) => {
        const lines = block.split('\n').map((l) => l.trim()).filter(Boolean);
        const allBullets = lines.length > 0 && lines.every((l) => /^[-•]\s+/.test(l));
        const allNumbered = lines.length > 0 && lines.every((l) => /^\d+\.\s+/.test(l));

        if (allBullets) {
          return (
            <ul key={bIdx} className="list-disc space-y-1.5 pl-5">
              {lines.map((l, lIdx) => (
                <li key={lIdx}>{renderInlineTokens(l.replace(/^[-•]\s+/, ''))}</li>
              ))}
            </ul>
          );
        }

        if (allNumbered) {
          return (
            <ol key={bIdx} className="list-decimal space-y-1.5 pl-5">
              {lines.map((l, lIdx) => (
                <li key={lIdx}>{renderInlineTokens(l.replace(/^\d+\.\s+/, ''))}</li>
              ))}
            </ol>
          );
        }

        return (
          <p key={bIdx} className="leading-relaxed">
            {lines.map((line, lIdx) => (
              <React.Fragment key={lIdx}>
                {lIdx > 0 ? <br /> : null}
                {renderInlineTokens(line.replace(/^[-•]\s+/, '• '))}
              </React.Fragment>
            ))}
          </p>
        );
      })}
    </div>
  );
}
