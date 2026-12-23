'use client';

import React, { useMemo } from 'react';
import katex from 'katex';
import 'katex/dist/katex.min.css';

export function LatexFormula({
  tex,
  displayMode = true,
  className = '',
}: {
  tex: string;
  displayMode?: boolean;
  className?: string;
}) {
  const html = useMemo(() => {
    try {
      return katex.renderToString(tex, {
        displayMode,
        throwOnError: false,
        strict: false,
        trust: false,
      });
    } catch {
      return tex;
    }
  }, [tex, displayMode]);

  return (
    <div
      className={`overflow-x-auto py-1 text-ink [&_.katex-display]:my-1 [&_.katex]:text-[0.95rem] ${className}`}
      dangerouslySetInnerHTML={{ __html: html }}
    />
  );
}
