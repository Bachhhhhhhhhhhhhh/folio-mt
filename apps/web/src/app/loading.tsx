import React from 'react';

export default function AppLoading() {
  return (
    <div
      aria-busy="true"
      aria-label="Đang tải không gian học tập"
      className="mx-auto w-full max-w-[1240px] space-y-5 py-2"
    >
      <div className="h-7 w-56 animate-pulse rounded-input bg-subtle" />
      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        <div className="h-28 animate-pulse rounded-panel border border-border bg-surface" />
        <div className="h-28 animate-pulse rounded-panel border border-border bg-surface" />
        <div className="h-28 animate-pulse rounded-panel border border-border bg-surface" />
      </div>
      <div className="h-56 animate-pulse rounded-panel border border-border bg-surface" />
    </div>
  );
}
