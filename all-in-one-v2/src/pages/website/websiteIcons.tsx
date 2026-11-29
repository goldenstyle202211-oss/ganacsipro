import React from 'react';
import {
  Banknote,
  BarChart3,
  BookOpen,
  Bot,
  Boxes,
  Building2,
  ClipboardList,
  Coffee,
  Cpu,
  Hammer,
  HeartHandshake,
  type LucideIcon,
  Receipt,
  ScanBarcode,
  Shirt,
  ShoppingBag,
  Smartphone,
  Store,
  Truck,
  UserCheck,
  Users,
  Utensils,
  Wallet,
  Warehouse,
  Wrench,
  Pill,
} from 'lucide-react';

export const FEATURE_ICON_MAP: Record<string, LucideIcon> = {
  inventory: Boxes,
  pos: ScanBarcode,
  sales: Receipt,
  purchases: ClipboardList,
  finance: Wallet,
  accounting: BookOpen,
  crm: HeartHandshake,
  customers: Users,
  suppliers: Building2,
  employees: UserCheck,
  payroll: Banknote,
  reports: BarChart3,
  'ai-assistant': Bot,
  'offline-mobile': Smartphone,
};

export const SOLUTION_ICON_MAP: Record<string, LucideIcon> = {
  retail: Store,
  wholesale: Warehouse,
  restaurants: Utensils,
  cafes: Coffee,
  pharmacies: Pill,
  supermarkets: ShoppingBag,
  electronics: Cpu,
  clothing: Shirt,
  hardware: Hammer,
  distribution: Truck,
  'service-businesses': Wrench,
};

interface IconMedallionProps {
  icon: LucideIcon;
  variant?: 'soft' | 'solid' | 'dark' | 'glass';
  size?: 'sm' | 'md' | 'lg';
  interactive?: boolean;
  className?: string;
}

const SIZE_CLASSES: Record<'sm' | 'md' | 'lg', { box: string; icon: string }> = {
  sm: { box: 'w-9 h-9 rounded-xl', icon: 'w-[18px] h-[18px]' },
  md: { box: 'w-11 h-11 rounded-xl', icon: 'w-5 h-5' },
  lg: { box: 'w-12 h-12 rounded-2xl', icon: 'w-[22px] h-[22px]' },
};

const VARIANT_CLASSES: Record<'soft' | 'solid' | 'dark' | 'glass', string> = {
  soft: 'bg-[linear-gradient(135deg,var(--brand-surface-accent),var(--brand-primary-soft))] text-[var(--brand-accent-fg)] ring-1 ring-[var(--brand-primary)]/20',
  solid:
    'bg-[linear-gradient(135deg,var(--brand-primary-light),var(--brand-primary-hover))] text-[var(--brand-primary-fg)] shadow-[0_10px_22px_-8px_var(--brand-primary-tint)] ring-1 ring-inset ring-white/25',
  dark: 'bg-[#14171F] text-white ring-1 ring-white/10 shadow-sm',
  glass: 'bg-white/15 text-[var(--brand-primary-fg)] ring-1 ring-white/25 backdrop-blur-xs',
};

export function IconMedallion({
  icon: Icon,
  variant = 'soft',
  size = 'md',
  interactive = false,
  className = '',
}: IconMedallionProps) {
  const s = SIZE_CLASSES[size];
  const v = VARIANT_CLASSES[variant];
  const hover = interactive
    ? 'transition-all duration-200 group-hover:scale-105 group-hover:bg-[linear-gradient(135deg,var(--brand-primary-light),var(--brand-primary-hover))] group-hover:text-[var(--brand-primary-fg)] group-hover:ring-[var(--brand-primary)]/40'
    : '';

  return (
    <div
      className={`${s.box} ${v} ${hover} flex items-center justify-center shrink-0 ${className}`}
      aria-hidden="true"
    >
      <Icon className={s.icon} strokeWidth={1.9} />
    </div>
  );
}
