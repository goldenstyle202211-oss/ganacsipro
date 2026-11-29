import React from 'react';
import { ArrowDownRight, ArrowUpRight, ShieldAlert, X } from 'lucide-react';
import { humanizeStatus, statusTone } from '@/src/Business/lib/format';
import { ModuleKey } from '@/src/Business/lib/nav';
import { useBusiness } from '@/src/Business/lib/businessContext';

export function BizButton({
  variant = 'primary',
  size = 'md',
  className = '',
  children,
  ...rest
}: React.ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: 'primary' | 'secondary' | 'outline' | 'ghost' | 'danger';
  size?: 'sm' | 'md' | 'lg';
}) {
  const base =
    'inline-flex items-center justify-center gap-2 font-semibold rounded-lg transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed whitespace-nowrap';
  const sizes = {
    sm: 'h-8 px-3 text-xs',
    md: 'h-9 px-3.5 text-[13px]',
    lg: 'h-10 px-4 text-sm',
  }[size];
  const variants = {
    primary: 'bg-primary text-primary-foreground hover:opacity-95 shadow-xs',
    secondary: 'bg-secondary text-secondary-foreground hover:bg-muted',
    outline: 'border border-border bg-card text-foreground hover:bg-muted/70',
    ghost: 'text-muted-foreground hover:bg-muted hover:text-foreground',
    danger: 'bg-destructive text-destructive-foreground hover:opacity-95',
  }[variant];
  return (
    <button type="button" className={`${base} ${sizes} ${variants} ${className}`} {...rest}>
      {children}
    </button>
  );
}

export function BizInput({
  label,
  className = '',
  ...rest
}: React.InputHTMLAttributes<HTMLInputElement> & { label?: string }) {
  return (
    <div className="space-y-1.5">
      {label && <label className="gp-label">{label}</label>}
      <input
        className={`h-9 w-full rounded-lg border border-input bg-background px-3 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/25 focus:border-primary ${className}`}
        {...rest}
      />
    </div>
  );
}

export function BizSelect({
  label,
  className = '',
  children,
  ...rest
}: React.SelectHTMLAttributes<HTMLSelectElement> & { label?: string }) {
  return (
    <div className="space-y-1.5">
      {label && <label className="gp-label">{label}</label>}
      <select
        className={`h-9 w-full rounded-lg border border-input bg-background px-3 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-primary/25 focus:border-primary ${className}`}
        {...rest}
      >
        {children}
      </select>
    </div>
  );
}

export function StatusBadge({ status, label }: { status: string; label?: string }) {
  const tone = statusTone(status);
  const styles = {
    success: 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300',
    warning: 'bg-amber-50 text-amber-700 dark:bg-amber-950/50 dark:text-amber-300',
    danger: 'bg-rose-50 text-rose-700 dark:bg-rose-950/50 dark:text-rose-300',
    info: 'bg-sky-50 text-sky-700 dark:bg-sky-950/50 dark:text-sky-300',
    neutral: 'bg-muted text-muted-foreground',
  }[tone];
  const dot = {
    success: 'bg-emerald-500',
    warning: 'bg-amber-500',
    danger: 'bg-rose-500',
    info: 'bg-sky-500',
    neutral: 'bg-slate-400',
  }[tone];
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-semibold ${styles}`}>
      <span className={`h-1.5 w-1.5 rounded-full ${dot}`} />
      {label || humanizeStatus(status)}
    </span>
  );
}

export interface KpiCardProps {
  title: string;
  value: string | number;
  subtitle?: string;
  trend?: number;
  icon: React.ReactNode;
  tone?: 'primary' | 'success' | 'warning' | 'info' | 'danger';
}

export function KPICard({ title, value, subtitle, trend, icon, tone = 'primary' }: KpiCardProps) {
  const toneClasses = {
    primary: 'bg-accent text-accent-foreground',
    success: 'bg-emerald-50 text-emerald-600 dark:bg-emerald-950/60 dark:text-emerald-400',
    warning: 'bg-amber-50 text-amber-600 dark:bg-amber-950/60 dark:text-amber-400',
    info: 'bg-cyan-50 text-cyan-600 dark:bg-cyan-950/60 dark:text-cyan-400',
    danger: 'bg-rose-50 text-rose-600 dark:bg-rose-950/60 dark:text-rose-400',
  }[tone];

  return (
    <div className="gp-card p-5 flex flex-col justify-between gap-3">
      <div className="flex items-start justify-between gap-3">
        <span className="text-[13px] font-medium text-muted-foreground">{title}</span>
        <div className={`h-9 w-9 rounded-lg flex items-center justify-center shrink-0 ${toneClasses}`}>
          {icon}
        </div>
      </div>
      <div>
        <div className="text-2xl font-bold tracking-tight text-foreground tabular">{value}</div>
        {(subtitle || typeof trend === 'number') && (
          <div className="mt-1 flex items-center gap-1.5 text-xs text-muted-foreground">
            {typeof trend === 'number' && (
              <span
                className={`inline-flex items-center font-semibold tabular ${
                  trend >= 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'
                }`}
              >
                {trend >= 0 ? <ArrowUpRight className="h-3.5 w-3.5" /> : <ArrowDownRight className="h-3.5 w-3.5" />}
                {Math.abs(trend).toFixed(1)}%
              </span>
            )}
            {subtitle && <span>{subtitle}</span>}
          </div>
        )}
      </div>
    </div>
  );
}

export function ChartCard({
  title,
  subtitle,
  action,
  children,
}: {
  title: string;
  subtitle?: string;
  action?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <div className="gp-card p-5 space-y-4">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h3 className="text-[15px] font-bold text-foreground">{title}</h3>
          {subtitle && <p className="text-xs text-muted-foreground mt-0.5">{subtitle}</p>}
        </div>
        {action}
      </div>
      <div>{children}</div>
    </div>
  );
}

export function PageHeader({
  kicker,
  title,
  subtitle,
  actions,
}: {
  kicker?: string;
  title: string;
  subtitle?: string;
  actions?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
      <div>
        {kicker && (
          <div className="text-[11px] font-bold uppercase tracking-[0.12em] text-muted-foreground mb-1">
            {kicker}
          </div>
        )}
        <h1 className="text-2xl font-bold tracking-tight text-foreground">{title}</h1>
        {subtitle && <p className="text-sm text-muted-foreground mt-0.5">{subtitle}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}

export function EmptyState({
  icon,
  title,
  description,
  action,
}: {
  icon?: React.ReactNode;
  title: string;
  description: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="gp-card py-12 px-6 flex flex-col items-center justify-center text-center gap-3">
      {icon && (
        <div className="h-12 w-12 rounded-xl bg-muted flex items-center justify-center text-muted-foreground">
          {icon}
        </div>
      )}
      <div className="max-w-md space-y-1">
        <div className="text-base font-bold text-foreground">{title}</div>
        <p className="text-sm text-muted-foreground">{description}</p>
      </div>
      {action}
    </div>
  );
}

export function ModalDialog({
  open,
  onClose,
  title,
  subtitle,
  children,
  footer,
  maxWidth = 'max-w-lg',
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  children: React.ReactNode;
  footer?: React.ReactNode;
  maxWidth?: string;
}) {
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/45 backdrop-blur-xs">
      <div
        className={`w-full ${maxWidth} rounded-2xl border border-border bg-card shadow-2xl overflow-hidden animate-in fade-in zoom-in-95 duration-150`}
      >
        <div className="px-5 py-4 border-b border-border flex items-start justify-between gap-3">
          <div>
            <h3 className="text-base font-bold text-foreground">{title}</h3>
            {subtitle && <p className="text-xs text-muted-foreground mt-0.5">{subtitle}</p>}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="h-8 w-8 rounded-lg flex items-center justify-center text-muted-foreground hover:bg-muted hover:text-foreground cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
        <div className="p-5 max-h-[75vh] overflow-y-auto space-y-4">{children}</div>
        {footer && (
          <div className="px-5 py-3.5 border-t border-border bg-muted/40 flex items-center justify-end gap-2">
            {footer}
          </div>
        )}
      </div>
    </div>
  );
}

export function PermissionGate({
  module,
  children,
}: {
  module: ModuleKey;
  children: React.ReactNode;
}) {
  const { canMod, activeUser, switchRole } = useBusiness();
  if (canMod(module)) return <>{children}</>;
  return (
    <EmptyState
      icon={<ShieldAlert className="h-6 w-6 text-rose-500" />}
      title="Access restricted for your role"
      description={`Your current role (${activeUser.role}) does not include permission for this module.`}
      action={
        <BizButton onClick={() => switchRole('Business Owner')}>
          Switch to Business Owner
        </BizButton>
      }
    />
  );
}
