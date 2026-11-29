import React from 'react';
import { Card } from '@/src/components/ui-kit';

export function DetailHero({
  kicker,
  value,
  subValue,
  subLabel,
  meta,
  tone = 'surface',
  footer,
}: {
  kicker: string;
  value: React.ReactNode;
  subValue?: React.ReactNode;
  subLabel?: string;
  meta?: React.ReactNode;
  tone?: 'brand' | 'surface' | 'danger';
  footer?: React.ReactNode;
}) {
  if (tone === 'brand') {
    return (
      <div
        style={{
          backgroundImage: 'linear-gradient(135deg, var(--brand-primary-light), var(--brand-primary), var(--brand-primary-deep))',
          color: 'var(--brand-primary-fg)',
        }}
        className="rounded-[22px] p-4.5 shadow-float"
      >
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="text-[10.5px] font-bold uppercase tracking-[0.14em] opacity-75">{kicker}</div>
            <div className="tnum font-heading text-[28px] font-extrabold leading-tight mt-0.5">{value}</div>
          </div>
          {subValue !== undefined && (
            <div className="text-right shrink-0">
              {subLabel && (
                <div className="text-[10px] font-bold uppercase tracking-[0.14em] opacity-75">{subLabel}</div>
              )}
              <div className="tnum font-heading text-[18px] font-extrabold leading-tight mt-0.5">{subValue}</div>
            </div>
          )}
        </div>
        {meta && <div className="mt-3 text-[12px] opacity-85 flex flex-wrap items-center gap-x-2 gap-y-1">{meta}</div>}
        {footer && <div className="mt-3.5 pt-3 border-t border-current/20">{footer}</div>}
      </div>
    );
  }

  return (
    <Card className="p-4.5 space-y-3">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="text-[10.5px] font-bold uppercase tracking-[0.12em] text-muted-foreground">{kicker}</div>
          <div
            className={`tnum font-heading text-[26px] font-extrabold leading-tight mt-0.5 ${
              tone === 'danger' ? 'text-destructive' : 'text-foreground'
            }`}
          >
            {value}
          </div>
        </div>
        {subValue !== undefined && (
          <div className="text-right shrink-0">
            {subLabel && (
              <div className="text-[10px] font-bold uppercase tracking-[0.12em] text-muted-foreground">{subLabel}</div>
            )}
            <div className="tnum font-heading text-[16px] font-extrabold text-foreground leading-tight mt-0.5">
              {subValue}
            </div>
          </div>
        )}
      </div>
      {meta && <div className="text-[12px] text-muted-foreground flex flex-wrap items-center gap-x-2 gap-y-1">{meta}</div>}
      {footer && <div className="pt-3 border-t border-border/70">{footer}</div>}
    </Card>
  );
}

export function DetailSectionTitle({
  title,
  meta,
  action,
}: {
  title: string;
  meta?: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="flex items-center justify-between gap-2 px-0.5">
      <div className="flex items-baseline gap-2 min-w-0">
        <h3 className="text-[11.5px] font-bold uppercase tracking-[0.1em] text-muted-foreground">{title}</h3>
        {meta && <span className="text-[11px] font-medium text-muted-foreground/80 truncate">{meta}</span>}
      </div>
      {action && <div className="shrink-0">{action}</div>}
    </div>
  );
}

export interface MobileSpecRow {
  label: string;
  value: React.ReactNode;
  mono?: boolean;
  highlight?: 'primary' | 'success' | 'warning' | 'danger';
}

export function SpecListCard({
  title,
  subtitle,
  rows,
  note,
  rightAction,
}: {
  title?: string;
  subtitle?: string;
  rows: MobileSpecRow[];
  note?: React.ReactNode;
  rightAction?: React.ReactNode;
}) {
  const toneCls = {
    primary: 'text-primary',
    success: 'text-success',
    warning: 'text-warning',
    danger: 'text-destructive',
  };

  return (
    <Card className="p-0 overflow-hidden">
      {(title || rightAction) && (
        <div className="px-4 py-3 border-b border-border/70 flex items-center justify-between gap-2">
          <div>
            {title && <h3 className="font-heading text-[14px] font-bold text-foreground">{title}</h3>}
            {subtitle && <p className="text-[11px] text-muted-foreground mt-0.5">{subtitle}</p>}
          </div>
          {rightAction}
        </div>
      )}
      <dl className="divide-y divide-border/70 px-4">
        {rows.map((row, idx) => (
          <div key={idx} className="min-h-[44px] py-2.5 flex items-center justify-between gap-3 text-[12.5px]">
            <dt className="text-muted-foreground shrink-0">{row.label}</dt>
            <dd
              className={`text-right font-semibold min-w-0 break-words ${
                row.highlight ? toneCls[row.highlight] : 'text-foreground'
              } ${row.mono ? 'font-mono tnum' : 'tnum'}`}
            >
              {row.value || '—'}
            </dd>
          </div>
        ))}
      </dl>
      {note && (
        <div className="px-4 py-3 border-t border-border/70 bg-muted/30 text-[12px] text-muted-foreground leading-relaxed">
          {note}
        </div>
      )}
    </Card>
  );
}

export function MetricStrip({
  items,
}: {
  items: { label: string; value: React.ReactNode; tone?: 'default' | 'primary' | 'success' | 'warning' | 'danger' }[];
}) {
  const toneCls = {
    default: 'text-foreground',
    primary: 'text-primary',
    success: 'text-success',
    warning: 'text-warning',
    danger: 'text-destructive',
  };

  return (
    <Card className={`p-0 grid ${items.length === 2 ? 'grid-cols-2' : 'grid-cols-2 sm:grid-cols-4'} divide-x divide-y sm:divide-y-0 divide-border/70 overflow-hidden`}>
      {items.map((item, idx) => (
        <div key={idx} className="p-3.5 min-w-0">
          <div className="text-[10.5px] font-bold uppercase tracking-[0.08em] text-muted-foreground truncate">
            {item.label}
          </div>
          <div className={`tnum font-heading text-[17px] font-extrabold mt-1 truncate ${toneCls[item.tone || 'default']}`}>
            {item.value}
          </div>
        </div>
      ))}
    </Card>
  );
}

export function DetailButton({
  icon,
  label,
  onClick,
  variant = 'outline',
  fullWidth = false,
}: {
  icon?: React.ReactNode;
  label: string;
  onClick: () => void;
  variant?: 'primary' | 'success' | 'outline' | 'danger';
  fullWidth?: boolean;
}) {
  const styles = {
    primary: 'bg-primary text-primary-foreground shadow-float border border-transparent',
    success: 'bg-success text-white shadow-sm border border-transparent',
    outline: 'bg-card text-foreground border border-border shadow-card hover:bg-muted/50',
    danger: 'bg-card text-destructive border border-destructive/30 hover:bg-destructive/5',
  }[variant];

  return (
    <button
      type="button"
      onClick={onClick}
      className={`min-h-[44px] px-3.5 py-2.5 rounded-2xl text-[12.5px] font-bold inline-flex items-center justify-center gap-2 whitespace-nowrap press transition-colors cursor-pointer ${
        fullWidth ? 'w-full' : ''
      } ${styles}`}
    >
      {icon}
      <span>{label}</span>
    </button>
  );
}
