import React from 'react';
import { ArrowLeft } from 'lucide-react';
import { StatusBadge } from '@/src/Business/components/ui/Primitives';

export function DetailHeader({
  kicker,
  title,
  status,
  subtitle,
  onBack,
  leading,
  actions,
}: {
  kicker?: string;
  title: string;
  status?: string;
  subtitle?: React.ReactNode;
  onBack?: () => void;
  leading?: React.ReactNode;
  actions?: React.ReactNode;
}) {
  return (
    <div className="print:hidden flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4 pb-5 border-b border-border/80">
      <div className="flex items-start sm:items-center gap-3 min-w-0 flex-1">
        {onBack && (
          <button
            type="button"
            onClick={onBack}
            aria-label="Go back"
            className="h-9 w-9 rounded-xl border border-border bg-card flex items-center justify-center text-muted-foreground hover:text-foreground hover:bg-muted/70 transition-colors cursor-pointer shrink-0 mt-0.5 sm:mt-0"
          >
            <ArrowLeft className="h-4 w-4" />
          </button>
        )}
        {leading && <div className="shrink-0">{leading}</div>}
        <div className="min-w-0 flex-1">
          {kicker && (
            <div className="text-[11px] font-bold uppercase tracking-[0.12em] text-muted-foreground mb-1">
              {kicker}
            </div>
          )}
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-lg sm:text-2xl font-bold tracking-tight text-foreground break-words">
              {title}
            </h1>
            {status && <StatusBadge status={status} />}
          </div>
          {subtitle && (
            <div className="text-xs sm:text-[13px] text-muted-foreground mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5">
              {subtitle}
            </div>
          )}
        </div>
      </div>

      {actions && (
        <div className="flex flex-wrap items-center gap-2 w-full lg:w-auto lg:shrink-0">
          {actions}
        </div>
      )}
    </div>
  );
}

export interface DetailMetricItem {
  label: string;
  value: React.ReactNode;
  hint?: React.ReactNode;
  tone?: 'default' | 'primary' | 'success' | 'warning' | 'danger' | 'info';
}

export function DetailMetricsBar({
  items,
  className = '',
}: {
  items: DetailMetricItem[];
  className?: string;
}) {
  const toneClass = {
    default: 'text-foreground',
    primary: 'text-primary',
    success: 'text-emerald-600 dark:text-emerald-400',
    warning: 'text-amber-600 dark:text-amber-400',
    danger: 'text-rose-600 dark:text-rose-400',
    info: 'text-sky-600 dark:text-sky-400',
  };

  const colsClass =
    items.length >= 5
      ? 'sm:grid-cols-2 lg:grid-cols-5'
      : items.length === 4
      ? 'sm:grid-cols-2 lg:grid-cols-4'
      : items.length === 3
      ? 'sm:grid-cols-3'
      : 'sm:grid-cols-2';

  return (
    <div
      className={`gp-card grid grid-cols-1 ${colsClass} divide-y sm:divide-y-0 sm:divide-x divide-border overflow-hidden ${className}`}
    >
      {items.map((item, idx) => (
        <div key={idx} className="px-5 py-4 flex flex-col justify-between gap-1">
          <span className="text-[11px] font-semibold uppercase tracking-[0.08em] text-muted-foreground">
            {item.label}
          </span>
          <div className={`text-xl font-bold tracking-tight tabular ${toneClass[item.tone || 'default']}`}>
            {item.value}
          </div>
          {item.hint && <div className="text-xs text-muted-foreground">{item.hint}</div>}
        </div>
      ))}
    </div>
  );
}

export function DetailSplit({
  main,
  aside,
  className = '',
}: {
  main: React.ReactNode;
  aside: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={`grid grid-cols-1 lg:grid-cols-[1fr_340px] gap-6 items-start ${className}`}>
      <div className="space-y-6 min-w-0">{main}</div>
      <div className="space-y-5 min-w-0">{aside}</div>
    </div>
  );
}

export function DetailSection({
  title,
  subtitle,
  action,
  children,
  noPadding = false,
  className = '',
}: {
  title: string;
  subtitle?: string;
  action?: React.ReactNode;
  children: React.ReactNode;
  noPadding?: boolean;
  className?: string;
}) {
  return (
    <section className={`gp-card overflow-hidden ${className}`}>
      <div className="px-5 py-4 border-b border-border/80 flex items-center justify-between gap-3">
        <div className="min-w-0">
          <h2 className="text-[14px] font-bold text-foreground">{title}</h2>
          {subtitle && <p className="text-xs text-muted-foreground mt-0.5">{subtitle}</p>}
        </div>
        {action && <div className="shrink-0">{action}</div>}
      </div>
      <div className={noPadding ? '' : 'p-5'}>{children}</div>
    </section>
  );
}

export interface SpecItem {
  label: string;
  value: React.ReactNode;
  mono?: boolean;
  fullWidth?: boolean;
}

export function SpecList({
  items,
  columns = 1,
}: {
  items: SpecItem[];
  columns?: 1 | 2;
}) {
  if (columns === 2) {
    return (
      <dl className="grid grid-cols-1 sm:grid-cols-2 divide-y sm:divide-y-0 border-t border-border/70">
        {items.map((item, idx) => (
          <div
            key={idx}
            className={`py-3 px-1 sm:px-3 border-b border-border/70 flex flex-col gap-0.5 ${
              item.fullWidth ? 'sm:col-span-2' : ''
            }`}
          >
            <dt className="text-[11px] font-semibold uppercase tracking-[0.07em] text-muted-foreground">
              {item.label}
            </dt>
            <dd className={`text-sm font-medium text-foreground ${item.mono ? 'font-mono tabular' : 'tabular'}`}>
              {item.value || '—'}
            </dd>
          </div>
        ))}
      </dl>
    );
  }

  return (
    <dl className="divide-y divide-border/70">
      {items.map((item, idx) => (
        <div key={idx} className="py-2.5 flex items-start justify-between gap-4 text-sm">
          <dt className="text-xs font-medium text-muted-foreground shrink-0">{item.label}</dt>
          <dd
            className={`text-right text-[13px] font-semibold text-foreground break-words min-w-0 ${
              item.mono ? 'font-mono tabular' : 'tabular'
            }`}
          >
            {item.value || '—'}
          </dd>
        </div>
      ))}
    </dl>
  );
}

export function ProgressMeter({
  label,
  valueLabel,
  value,
  max,
  tone = 'primary',
}: {
  label: string;
  valueLabel?: string;
  value: number;
  max: number;
  tone?: 'primary' | 'success' | 'warning' | 'danger';
}) {
  const pct = Math.min(100, Math.max(0, (value / Math.max(1, max)) * 100));
  const barCls = {
    primary: 'bg-primary',
    success: 'bg-emerald-500',
    warning: 'bg-amber-500',
    danger: 'bg-rose-500',
  }[tone];

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between gap-2 text-xs">
        <span className="font-semibold text-muted-foreground">{label}</span>
        <span className="font-bold text-foreground tabular">{valueLabel ?? `${Math.round(pct)}%`}</span>
      </div>
      <div className="h-2 w-full rounded-full bg-muted overflow-hidden">
        <div className={`h-full rounded-full transition-all duration-300 ${barCls}`} style={{ width: `${pct}%` }} />
      </div>
    </div>
  );
}
