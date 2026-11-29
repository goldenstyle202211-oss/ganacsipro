import React from 'react';
import * as Dialog from '@radix-ui/react-dialog';
import * as SwitchPrimitive from '@radix-ui/react-switch';
import { ChevronDown, ChevronLeft, TrendingDown, TrendingUp, X } from 'lucide-react';
import { useNavigate } from 'react-router-dom';

export function BrandMark({
  withText = false,
  size = 'md',
}: {
  withText?: boolean;
  size?: 'sm' | 'md' | 'lg';
}) {
  const boxCls =
    size === 'lg' ? 'w-14 h-14 rounded-2xl' : size === 'sm' ? 'w-9 h-9 rounded-xl' : 'w-10 h-10 rounded-xl';
  return (
    <div className="inline-flex items-center gap-2.5">
      <div
        style={{
          backgroundImage: 'linear-gradient(135deg, var(--brand-primary-light), var(--brand-primary))',
        }}
        className={`${boxCls} flex items-center justify-center shadow-float shrink-0`}
      >
        <div className="flex items-end gap-[3px]">
          <span style={{ backgroundColor: 'var(--brand-primary-fg)' }} className="w-[3.5px] h-2 rounded-full opacity-90" />
          <span style={{ backgroundColor: 'var(--brand-primary-fg)' }} className="w-[3.5px] h-3.5 rounded-full" />
          <span style={{ backgroundColor: 'var(--brand-primary-fg)' }} className="w-[3.5px] h-5 rounded-full" />
        </div>
      </div>
      {withText && (
        <div className="leading-none">
          <div className="font-heading text-[18px] font-extrabold tracking-tight text-foreground">
            Ganacsi<span className="text-primary">Pro</span>
          </div>
          <div className="text-[9.5px] font-semibold tracking-[0.16em] text-muted-foreground mt-0.5">
            BUSINESS OS
          </div>
        </div>
      )}
    </div>
  );
}

export function Card({
  children,
  className = '',
  onClick,
}: {
  children: React.ReactNode;
  className?: string;
  onClick?: () => void;
}) {
  const Tag = onClick ? 'button' : 'div';
  return (
    <Tag
      type={onClick ? 'button' : undefined}
      onClick={onClick}
      className={`rounded-[18px] border border-border/80 bg-card p-4 shadow-card text-left ${
        onClick ? 'w-full press cursor-pointer hover:border-primary/30 transition-colors' : ''
      } ${className}`}
    >
      {children}
    </Tag>
  );
}

export function SectionHeader({
  title,
  subtitle,
  actionLabel,
  onAction,
}: {
  title: string;
  subtitle?: string;
  actionLabel?: string;
  onAction?: () => void;
}) {
  return (
    <div className="flex items-center justify-between gap-2">
      <div>
        <h2 className="font-heading text-[15px] font-bold tracking-tight text-foreground">{title}</h2>
        {subtitle && <p className="text-[11.5px] text-muted-foreground mt-0.5">{subtitle}</p>}
      </div>
      {actionLabel && onAction && (
        <button
          type="button"
          onClick={onAction}
          className="text-[12.5px] font-semibold text-primary hover:underline shrink-0 py-1 px-1"
        >
          {actionLabel}
        </button>
      )}
    </div>
  );
}

export function Field({
  label,
  required,
  hint,
  error,
  children,
}: {
  label?: string;
  required?: boolean;
  hint?: string;
  error?: string;
  children: React.ReactNode;
}) {
  return (
    <div className="space-y-1.5">
      {label && (
        <label className="block text-[12px] font-semibold text-foreground">
          {label}
          {required && <span className="text-destructive ml-0.5">*</span>}
        </label>
      )}
      {children}
      {error ? (
        <p className="text-[11px] font-medium text-destructive">{error}</p>
      ) : hint ? (
        <p className="text-[11px] text-muted-foreground">{hint}</p>
      ) : null}
    </div>
  );
}

export function TextInput({
  leftIcon,
  rightIcon,
  className = '',
  ...props
}: React.InputHTMLAttributes<HTMLInputElement> & {
  leftIcon?: React.ReactNode;
  rightIcon?: React.ReactNode;
}) {
  return (
    <div className="relative flex items-center">
      {leftIcon && <span className="absolute left-3 text-muted-foreground pointer-events-none">{leftIcon}</span>}
      <input
        {...props}
        className={`w-full rounded-xl border border-input bg-card py-2.5 text-[12.5px] text-foreground placeholder:text-muted-foreground/70 outline-none focus:border-primary focus:ring-4 focus:ring-primary/10 transition-all ${
          leftIcon ? 'pl-9' : 'px-3'
        } ${rightIcon ? 'pr-9' : 'pr-3'} ${className}`}
      />
      {rightIcon && <span className="absolute right-3 flex items-center">{rightIcon}</span>}
    </div>
  );
}

export function Select({
  children,
  className = '',
  ...props
}: React.SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <div className="relative">
      <select
        {...props}
        className={`w-full appearance-none rounded-xl border border-input bg-card px-3 py-2.5 pr-9 text-[12.5px] text-foreground outline-none focus:border-primary focus:ring-4 focus:ring-primary/10 transition-all ${className}`}
      >
        {children}
      </select>
      <ChevronDown className="w-4 h-4 text-muted-foreground absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
    </div>
  );
}

export function TextArea({ className = '', ...props }: React.TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return (
    <textarea
      {...props}
      className={`w-full rounded-xl border border-input bg-card px-3 py-2.5 text-[12.5px] text-foreground placeholder:text-muted-foreground/70 outline-none focus:border-primary focus:ring-4 focus:ring-primary/10 resize-none transition-all ${className}`}
    />
  );
}

export function Toggle({
  title,
  description,
  checked,
  onCheckedChange,
}: {
  title: string;
  description?: string;
  checked: boolean;
  onCheckedChange: (checked: boolean) => void;
}) {
  return (
    <div className="flex items-center justify-between gap-3 py-2">
      <div className="min-w-0">
        <div className="text-[12.5px] font-semibold text-foreground">{title}</div>
        {description && <div className="text-[11px] text-muted-foreground mt-0.5">{description}</div>}
      </div>
      <SwitchPrimitive.Root
        checked={checked}
        onCheckedChange={onCheckedChange}
        className="w-11 h-6 rounded-full bg-input data-[state=checked]:bg-primary transition-colors relative shrink-0 cursor-pointer"
      >
        <SwitchPrimitive.Thumb className="block w-5 h-5 rounded-full bg-white shadow transition-transform translate-x-0.5 data-[state=checked]:translate-x-[22px]" />
      </SwitchPrimitive.Root>
    </div>
  );
}

export function Chips({
  items,
  value,
  onChange,
}: {
  items: { id: string; label: string }[];
  value: string;
  onChange: (id: string) => void;
}) {
  return (
    <div className="flex items-center gap-2 overflow-x-auto no-scrollbar -mx-4 px-4 py-1">
      {items.map((it) => {
        const active = it.id === value;
        return (
          <button
            key={it.id}
            type="button"
            onClick={() => onChange(it.id)}
            className={`whitespace-nowrap shrink-0 rounded-full px-4 py-1.5 text-[12.5px] font-bold transition-all press border ${
              active
                ? 'bg-primary text-primary-foreground border-primary shadow-sm'
                : 'bg-card text-slate-600 dark:text-slate-300 border-border hover:text-foreground'
            }`}
          >
            {it.label}
          </button>
        );
      })}
    </div>
  );
}

export function Segmented({
  options,
  value,
  onChange,
}: {
  options: { id: string; label: string }[];
  value: string;
  onChange: (id: string) => void;
}) {
  return (
    <div className="flex rounded-xl bg-muted p-1 gap-1">
      {options.map((opt) => {
        const active = opt.id === value;
        return (
          <button
            key={opt.id}
            type="button"
            onClick={() => onChange(opt.id)}
            className={`flex-1 py-1.5 px-2 rounded-[10px] text-[12px] font-semibold whitespace-nowrap transition-all ${
              active ? 'bg-card text-foreground shadow-sm' : 'text-muted-foreground hover:text-foreground'
            }`}
          >
            {opt.label}
          </button>
        );
      })}
    </div>
  );
}

export function TabBar({
  tabs,
  value,
  onChange,
}: {
  tabs: { id: string; label: string }[];
  value: string;
  onChange: (id: string) => void;
}) {
  return (
    <div className="flex items-center border-b border-border/80 -mx-4 px-4 overflow-x-auto no-scrollbar">
      {tabs.map((tab) => {
        const active = tab.id === value;
        return (
          <button
            key={tab.id}
            type="button"
            onClick={() => onChange(tab.id)}
            className={`relative flex-1 min-w-[72px] py-2.5 text-[12.5px] font-semibold whitespace-nowrap transition-colors ${
              active ? 'text-primary' : 'text-muted-foreground hover:text-foreground'
            }`}
          >
            {tab.label}
            {active && <span className="absolute bottom-0 inset-x-2 h-[2.5px] rounded-full bg-primary" />}
          </button>
        );
      })}
    </div>
  );
}

const PILL_STYLES: Record<string, string> = {
  paid: 'bg-success/12 text-success',
  active: 'bg-success/12 text-success',
  completed: 'bg-success/12 text-success',
  present: 'bg-success/12 text-success',
  received: 'bg-success/12 text-success',
  in: 'bg-success/12 text-success',
  excellent: 'bg-success/12 text-success',
  good: 'bg-success/12 text-success',
  resolved: 'bg-success/12 text-success',
  partial: 'bg-warning/15 text-warning',
  pending: 'bg-warning/15 text-warning',
  overdue: 'bg-warning/15 text-warning',
  low: 'bg-warning/15 text-warning',
  late: 'bg-warning/15 text-warning',
  medium: 'bg-warning/15 text-warning',
  onleave: 'bg-warning/15 text-warning',
  outstanding: 'bg-warning/15 text-warning',
  ordered: 'bg-warning/15 text-warning',
  unpaid: 'bg-destructive/12 text-destructive',
  cancelled: 'bg-destructive/12 text-destructive',
  absent: 'bg-destructive/12 text-destructive',
  out: 'bg-destructive/12 text-destructive',
  high: 'bg-destructive/12 text-destructive',
  poor: 'bg-destructive/12 text-destructive',
  in_transit: 'bg-info/12 text-info',
  scheduled: 'bg-info/12 text-info',
  receivable: 'bg-info/12 text-info',
  transfer: 'bg-info/12 text-info',
  in_progress: 'bg-info/12 text-info',
  open: 'bg-info/12 text-info',
  draft: 'bg-muted text-muted-foreground',
  inactive: 'bg-muted text-muted-foreground',
  todo: 'bg-muted text-muted-foreground',
};

export function Pill({
  status,
  label,
}: {
  status: string;
  label?: string;
}) {
  const key = status.toLowerCase().replace(/\s+/g, '_');
  const cls = PILL_STYLES[key] || 'bg-muted text-muted-foreground';
  const display =
    label ||
    (key === 'in'
      ? 'In Stock'
      : key === 'low'
      ? 'Low Stock'
      : key === 'out'
      ? 'Out Of Stock'
      : status.replace(/_/g, ' '));
  return (
    <span className={`inline-flex items-center rounded-full px-2 py-[3px] text-[10.5px] font-semibold capitalize whitespace-nowrap ${cls}`}>
      {display}
    </span>
  );
}

export function Tag({
  children,
  tone = 'neutral',
}: {
  children: React.ReactNode;
  tone?: 'neutral' | 'primary' | 'success' | 'warning' | 'danger' | 'info';
}) {
  const map = {
    neutral: 'bg-muted text-muted-foreground',
    primary: 'bg-primary/10 text-primary',
    success: 'bg-success/12 text-success',
    warning: 'bg-warning/15 text-warning',
    danger: 'bg-destructive/12 text-destructive',
    info: 'bg-info/12 text-info',
  };
  return (
    <span className={`inline-flex items-center rounded-full px-2 py-0.5 text-[10px] font-bold ${map[tone]}`}>
      {children}
    </span>
  );
}

export function IconBubble({
  icon,
  tone = 'primary',
  size = 'md',
}: {
  icon: React.ReactNode;
  tone?: 'primary' | 'success' | 'warning' | 'danger' | 'info' | 'neutral';
  size?: 'sm' | 'md' | 'lg';
}) {
  const tones = {
    primary: 'bg-primary/10 text-primary',
    success: 'bg-success/12 text-success',
    warning: 'bg-warning/15 text-warning',
    danger: 'bg-destructive/12 text-destructive',
    info: 'bg-info/12 text-info',
    neutral: 'bg-muted text-muted-foreground',
  };
  const sizes = {
    sm: 'w-8 h-8 rounded-xl',
    md: 'w-9 h-9 rounded-xl',
    lg: 'w-11 h-11 rounded-2xl',
  };
  return <div className={`${sizes[size]} ${tones[tone]} flex items-center justify-center shrink-0`}>{icon}</div>;
}

export function StatCard({
  label,
  value,
  subtext,
  icon,
  tone = 'primary',
  delta,
  onClick,
}: {
  label: string;
  value: string;
  subtext?: string;
  icon: React.ReactNode;
  tone?: 'primary' | 'success' | 'warning' | 'danger' | 'info' | 'neutral';
  delta?: { value: string; up?: boolean };
  onClick?: () => void;
}) {
  return (
    <Card className="p-3.5" onClick={onClick}>
      <div className="flex items-start justify-between gap-2">
        <span className="text-[10.5px] font-bold uppercase tracking-wider text-muted-foreground leading-tight">
          {label}
        </span>
        <IconBubble icon={icon} tone={tone} size="sm" />
      </div>
      <div className="tnum font-heading text-[19px] font-extrabold text-foreground mt-2 leading-tight">
        {value}
      </div>
      {(subtext || delta) && (
        <div className="flex items-center justify-between gap-1 mt-1">
          {subtext && <span className="text-[11px] text-muted-foreground truncate">{subtext}</span>}
          {delta && (
            <span
              className={`inline-flex items-center gap-0.5 text-[10.5px] font-semibold ${
                delta.up ? 'text-success' : 'text-destructive'
              }`}
            >
              {delta.up ? <TrendingUp className="w-3 h-3" /> : <TrendingDown className="w-3 h-3" />}
              {delta.value}
            </span>
          )}
        </div>
      )}
    </Card>
  );
}

export function PageHeader({
  title,
  subtitle,
  backTo,
  right,
  badge,
}: {
  title: string;
  subtitle?: string;
  backTo?: string | number;
  right?: React.ReactNode;
  badge?: React.ReactNode;
}) {
  const navigate = useNavigate();
  const handleBack = () => {
    if (typeof backTo === 'string') navigate(backTo);
    else navigate(-1);
  };
  return (
    <div className="flex items-center justify-between gap-3 py-1">
      <div className="flex items-center gap-3 min-w-0">
        {backTo !== undefined && (
          <button
            type="button"
            onClick={handleBack}
            aria-label="Back"
            className="w-9 h-9 rounded-full border border-border bg-card flex items-center justify-center text-foreground shrink-0 press shadow-sm"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
        )}
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <h1 className="font-heading text-[18px] font-extrabold tracking-tight text-foreground truncate">
              {title}
            </h1>
            {badge}
          </div>
          {subtitle && <p className="text-[11.5px] text-muted-foreground truncate">{subtitle}</p>}
        </div>
      </div>
      {right && <div className="shrink-0">{right}</div>}
    </div>
  );
}

export function Sheet({
  open,
  onOpenChange,
  title,
  description,
  children,
  footer,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description?: string;
  children: React.ReactNode;
  footer?: React.ReactNode;
}) {
  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-black/45 backdrop-blur-xs animate-fade" />
        <Dialog.Content className="fixed bottom-0 left-1/2 -translate-x-1/2 z-50 w-full max-w-[430px] max-h-[88dvh] flex flex-col rounded-t-3xl bg-card border-t border-border shadow-float outline-none">
          <div className="w-10 h-1 rounded-full bg-border mx-auto mt-2.5 mb-1 shrink-0" />
          <div className="flex items-start justify-between gap-3 px-4 py-2.5 border-b border-border/70 shrink-0">
            <div>
              <Dialog.Title className="font-heading text-[16px] font-extrabold text-foreground">
                {title}
              </Dialog.Title>
              {description && (
                <Dialog.Description className="text-[11.5px] text-muted-foreground mt-0.5">
                  {description}
                </Dialog.Description>
              )}
            </div>
            <Dialog.Close asChild>
              <button
                type="button"
                className="w-8 h-8 rounded-full bg-muted flex items-center justify-center text-muted-foreground hover:text-foreground"
              >
                <X className="w-4 h-4" />
              </button>
            </Dialog.Close>
          </div>
          <div className="flex-1 overflow-y-auto px-4 py-3 space-y-3">{children}</div>
          {footer && (
            <div className="px-4 py-3 border-t border-border/70 bg-card safe-bottom shrink-0">{footer}</div>
          )}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

export function ConfirmDialog({
  open,
  onOpenChange,
  title,
  description,
  confirmLabel = 'Confirm',
  onConfirm,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description: string;
  confirmLabel?: string;
  onConfirm: () => void;
}) {
  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs" />
        <Dialog.Content className="fixed top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 z-50 w-[90%] max-w-[360px] rounded-2xl bg-card border border-border p-5 shadow-float outline-none">
          <Dialog.Title className="font-heading text-[16px] font-extrabold text-foreground">{title}</Dialog.Title>
          <Dialog.Description className="text-[12.5px] text-muted-foreground mt-1.5 leading-relaxed">
            {description}
          </Dialog.Description>
          <div className="flex items-center gap-2.5 mt-5">
            <button
              type="button"
              onClick={() => onOpenChange(false)}
              className="flex-1 py-2.5 rounded-xl border border-border bg-card text-[12.5px] font-bold text-foreground press"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={() => {
                onConfirm();
                onOpenChange(false);
              }}
              className="flex-1 py-2.5 rounded-xl bg-destructive text-[12.5px] font-bold text-destructive-foreground press"
            >
              {confirmLabel}
            </button>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

export function EmptyState({
  icon,
  title,
  description,
  actionLabel,
  onAction,
}: {
  icon: React.ReactNode;
  title: string;
  description: string;
  actionLabel?: string;
  onAction?: () => void;
}) {
  return (
    <div className="rounded-[18px] border border-dashed border-border bg-card/60 p-6 text-center flex flex-col items-center">
      <IconBubble icon={icon} tone="primary" size="lg" />
      <h3 className="font-heading text-[14px] font-bold text-foreground mt-3">{title}</h3>
      <p className="text-[12px] text-muted-foreground mt-1 max-w-[260px]">{description}</p>
      {actionLabel && onAction && (
        <button
          type="button"
          onClick={onAction}
          className="mt-4 px-4 py-2 rounded-xl bg-primary text-primary-foreground text-[12px] font-bold shadow-sm press"
        >
          {actionLabel}
        </button>
      )}
    </div>
  );
}

const AVATAR_TONES = [
  'bg-primary/12 text-primary',
  'bg-info/12 text-info',
  'bg-success/12 text-success',
  'bg-warning/15 text-warning',
  'bg-purple-500/12 text-purple-600 dark:text-purple-300',
];

export function Avatar({ name, size = 'md' }: { name: string; size?: 'sm' | 'md' | 'lg' }) {
  const parts = (name || 'G').trim().split(/\s+/);
  const initials = parts.length >= 2 ? `${parts[0][0]}${parts[1][0]}` : parts[0].slice(0, 2);
  let hash = 0;
  for (let i = 0; i < name.length; i++) hash = name.charCodeAt(i) + ((hash << 5) - hash);
  const tone = AVATAR_TONES[Math.abs(hash) % AVATAR_TONES.length];
  const sz =
    size === 'sm' ? 'w-8 h-8 text-[11px]' : size === 'lg' ? 'w-12 h-12 text-[15px]' : 'w-9 h-9 text-[12px]';
  return (
    <div className={`${sz} ${tone} rounded-full font-heading font-extrabold flex items-center justify-center shrink-0 uppercase`}>
      {initials}
    </div>
  );
}

export function ProgressBar({ value, max = 100, tone = 'primary' }: { value: number; max?: number; tone?: 'primary' | 'success' | 'warning' | 'danger' }) {
  const pct = Math.min(100, Math.max(0, (value / Math.max(1, max)) * 100));
  const barCls =
    tone === 'success' ? 'bg-success' : tone === 'warning' ? 'bg-warning' : tone === 'danger' ? 'bg-destructive' : 'bg-primary';
  return (
    <div className="w-full h-2 rounded-full bg-muted overflow-hidden">
      <div className={`h-full rounded-full transition-all ${barCls}`} style={{ width: `${pct}%` }} />
    </div>
  );
}

export function Skeleton({ className = 'h-16 w-full rounded-2xl' }: { className?: string }) {
  return <div className={`shimmer ${className}`} />;
}

export function OtpInput({
  value,
  onChange,
}: {
  value: string;
  onChange: (val: string) => void;
}) {
  const digits = Array.from({ length: 6 }, (_, i) => value[i] || '');
  return (
    <div className="grid grid-cols-6 gap-2">
      {digits.map((d, idx) => (
        <input
          key={idx}
          type="text"
          inputMode="numeric"
          maxLength={1}
          value={d}
          onChange={(e) => {
            const ch = e.target.value.replace(/\D/g, '').slice(-1);
            const arr = [...digits];
            arr[idx] = ch;
            onChange(arr.join(''));
            if (ch && idx < 5) {
              const next = e.target.parentElement?.children[idx + 1] as HTMLInputElement | undefined;
              next?.focus();
            }
          }}
          className="h-12 rounded-xl border border-input bg-card text-center font-heading text-[18px] font-bold text-foreground outline-none focus:border-primary focus:ring-4 focus:ring-primary/10"
        />
      ))}
    </div>
  );
}

export function StickyFooter({ children }: { children: React.ReactNode }) {
  return (
    <div className="fixed bottom-0 left-1/2 -translate-x-1/2 w-full max-w-[430px] z-30 glass border-t border-border/80 px-4 py-3 safe-bottom">
      {children}
    </div>
  );
}
