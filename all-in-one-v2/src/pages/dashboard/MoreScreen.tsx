import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ArrowLeftRight, Award, BadgeDollarSign, BarChart3, Bell, BookOpen, Box, Boxes,
  Briefcase, Building2, Calendar, CheckSquare, ChevronRight, ClipboardList, Clock,
  CreditCard, HelpCircle, KeyRound, Landmark, Layers, Package, ReceiptText, Ruler, Search, Settings,
  Shield, ShoppingBag, ShoppingCart, Sparkles, Tag, TrendingDown, Truck, User, UserCheck,
  Users, Wallet, Warehouse, Wrench,
} from 'lucide-react';
import { AppShell } from '@/src/components/layout/AppShell';
import { Avatar, Card, IconBubble, TextInput } from '@/src/components/ui-kit';
import { useAppStore } from '@/src/store/AppStore';

interface ModuleTile {
  label: string;
  to: string;
  icon: React.ReactNode;
  badge?: string;
  perm?: string;
}

export function MoreScreen() {
  const navigate = useNavigate();
  const { state, t, can, workspaceChannel } = useAppStore();
  const [query, setQuery] = useState('');

  const sections: { title: string; items: ModuleTile[] }[] = [
    {
      title: 'BUSINESS OPERATIONS',
      items: [
        { label: 'Sales', to: '/mobile/app/sales', icon: <ReceiptText className="w-4 h-4" />, perm: 'sales.view' },
        { label: 'Point of Sale', to: '/mobile/app/pos', icon: <ShoppingCart className="w-4 h-4" />, badge: 'POS', perm: 'pos.use' },
        { label: 'Cash Register & Z-Report', to: '/mobile/app/pos/z-report', icon: <ClipboardList className="w-4 h-4" />, perm: 'pos.use' },
        { label: 'Products', to: '/mobile/app/products', icon: <Box className="w-4 h-4" />, perm: 'products.view' },
        { label: 'Categories', to: '/mobile/app/categories', icon: <Tag className="w-4 h-4" /> },
        { label: 'Brands', to: '/mobile/app/products/brands', icon: <Tag className="w-4 h-4" /> },
        { label: 'Units', to: '/mobile/app/products/units', icon: <Ruler className="w-4 h-4" /> },
        ...(workspaceChannel === 'wholesale'
          ? [{ label: 'Pack Units', to: '/mobile/app/products/pack-units', icon: <Boxes className="w-4 h-4" /> }]
          : []),
        { label: 'Inventory', to: '/mobile/app/inventory', icon: <Boxes className="w-4 h-4" />, perm: 'inventory.view' },
        { label: 'Warehouses', to: '/mobile/app/inventory/warehouses', icon: <Warehouse className="w-4 h-4" /> },
        { label: 'Purchases', to: '/mobile/app/purchases', icon: <ShoppingBag className="w-4 h-4" />, perm: 'purchases.view' },
        { label: 'Suppliers', to: '/mobile/app/suppliers', icon: <Truck className="w-4 h-4" /> },
      ],
    },
    {
      title: 'CUSTOMERS',
      items: [
        { label: 'Customers', to: '/mobile/app/customers', icon: <Users className="w-4 h-4" />, perm: 'customers.view' },
        { label: 'Customer Groups', to: '/mobile/app/customers/groups', icon: <Layers className="w-4 h-4" /> },
        { label: 'Loyalty', to: '/mobile/app/customers/loyalty', icon: <Award className="w-4 h-4" /> },
      ],
    },
    {
      title: 'FINANCE',
      items: [
        { label: 'Debts', to: '/mobile/app/debts', icon: <Wallet className="w-4 h-4" />, perm: 'debts.view' },
        { label: 'Receivables', to: '/mobile/app/debts/receivables', icon: <BadgeDollarSign className="w-4 h-4" /> },
        { label: 'Payables', to: '/mobile/app/debts/payables', icon: <Truck className="w-4 h-4" /> },
        { label: 'Accounts', to: '/mobile/app/finance/accounts', icon: <Landmark className="w-4 h-4" /> },
        { label: 'Transactions', to: '/mobile/app/finance/transactions', icon: <ArrowLeftRight className="w-4 h-4" /> },
        { label: 'Transfers', to: '/mobile/app/finance/transfers', icon: <ArrowLeftRight className="w-4 h-4" /> },
        { label: 'Expenses', to: '/mobile/app/expenses', icon: <TrendingDown className="w-4 h-4" /> },
        { label: 'Accounting', to: '/mobile/app/finance', icon: <BookOpen className="w-4 h-4" /> },
      ],
    },
    {
      title: 'TEAM MANAGEMENT',
      items: [
        { label: 'Portal Users', to: '/mobile/app/users', icon: <KeyRound className="w-4 h-4" />, badge: 'ROLES' },
        { label: 'Employees', to: '/mobile/app/employees', icon: <UserCheck className="w-4 h-4" /> },
        { label: 'Attendance', to: '/mobile/app/attendance', icon: <Calendar className="w-4 h-4" /> },
        { label: 'Shifts', to: '/mobile/app/shifts', icon: <Clock className="w-4 h-4" /> },
        { label: 'Payroll', to: '/mobile/app/payroll', icon: <CreditCard className="w-4 h-4" /> },
        { label: 'Roles & Permissions', to: '/mobile/app/employees/roles', icon: <Shield className="w-4 h-4" /> },
      ],
    },
    {
      title: 'BUSINESS TOOLS',
      items: [
        { label: 'Assets', to: '/mobile/app/assets', icon: <Briefcase className="w-4 h-4" /> },
        { label: 'Services', to: '/mobile/app/services', icon: <Wrench className="w-4 h-4" /> },
        { label: 'Bookings', to: '/mobile/app/bookings', icon: <Calendar className="w-4 h-4" /> },
        { label: 'Tasks', to: '/mobile/app/tasks', icon: <CheckSquare className="w-4 h-4" /> },
        { label: 'Reminders', to: '/mobile/app/reminders', icon: <Bell className="w-4 h-4" /> },
        { label: 'Reports', to: '/mobile/app/reports', icon: <BarChart3 className="w-4 h-4" /> },
        { label: 'AI Assistant', to: '/mobile/app/ai', icon: <Sparkles className="w-4 h-4" />, badge: 'AI' },
      ],
    },
    {
      title: 'ACCOUNT',
      items: [
        { label: 'Business Settings', to: '/mobile/app/settings', icon: <Settings className="w-4 h-4" /> },
        { label: 'Branches', to: '/mobile/app/settings/branches', icon: <Building2 className="w-4 h-4" /> },
        { label: 'Subscription', to: '/mobile/app/subscription', icon: <CreditCard className="w-4 h-4" /> },
        { label: 'Notifications', to: '/mobile/app/notifications', icon: <Bell className="w-4 h-4" /> },
        { label: 'Help & Support', to: '/mobile/app/support', icon: <HelpCircle className="w-4 h-4" /> },
        { label: 'Profile', to: '/mobile/app/profile', icon: <User className="w-4 h-4" /> },
      ],
    },
  ];

  const q = query.trim().toLowerCase();

  return (
    <AppShell>
      <div className="px-4 pt-3 space-y-4">
        <div>
          <h1 className="font-heading text-[21px] font-extrabold tracking-tight text-foreground">
            {t('common.allModulesTitle')}
          </h1>
          <p className="text-[12px] text-muted-foreground">{t('common.everything')}</p>
        </div>

        <TextInput
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          leftIcon={<Search className="w-4 h-4" />}
          placeholder="Search modules and settings"
        />

        <Card onClick={() => navigate('/mobile/app/profile')} className="flex items-center justify-between gap-3 py-3.5">
          <div className="flex items-center gap-3">
            <Avatar name={state.session.name} size="md" />
            <div>
              <div className="text-[13.5px] font-bold text-foreground">{state.session.name}</div>
              <div className="text-[11.5px] text-muted-foreground capitalize">
                {state.business.name} · {state.session.role}
              </div>
            </div>
          </div>
          <ChevronRight className="w-4 h-4 text-muted-foreground" />
        </Card>

        <Card
          onClick={() => navigate('/business/dashboard')}
          className="flex items-center justify-between gap-3 py-3 bg-primary/5 border-primary/25 cursor-pointer"
        >
          <div className="flex items-center gap-3">
            {state.business.logo ? (
              <img
                src={state.business.logo}
                alt={state.business.name || 'Logo'}
                className="h-9 w-9 rounded-xl object-contain bg-white border border-border p-0.5 shrink-0"
              />
            ) : (
              <div className="h-9 w-9 rounded-xl bg-primary text-primary-foreground flex items-center justify-center font-extrabold text-sm">
                {(state.business.name || 'G').charAt(0).toUpperCase()}
              </div>
            )}
            <div>
              <div className="text-[13px] font-bold text-foreground">Open Business Portal</div>
              <div className="text-[11px] text-muted-foreground">
                Full desktop workspace synced with mobile data
              </div>
            </div>
          </div>
          <ChevronRight className="w-4 h-4 text-primary" />
        </Card>

        {sections.map((sec) => {
          const visible = sec.items.filter((it) => {
            if (it.perm && !can(it.perm)) return false;
            if (q && !it.label.toLowerCase().includes(q)) return false;
            return true;
          });
          if (!visible.length) return null;
          return (
            <div key={sec.title} className="space-y-2.5">
              <div className="text-[10.5px] font-bold tracking-[0.14em] text-muted-foreground uppercase px-0.5">
                {sec.title}
              </div>
              <div className="grid grid-cols-3 gap-2.5">
                {visible.map((item) => (
                  <button
                    key={item.to}
                    type="button"
                    onClick={() => navigate(item.to)}
                    className="relative rounded-[18px] border border-border/80 bg-card p-3 shadow-card flex flex-col items-center justify-center gap-2 text-center min-h-[88px] press hover:border-primary/30 transition-colors"
                  >
                    {item.badge && (
                      <span className="absolute top-2 right-2 rounded-full bg-primary text-primary-foreground text-[9px] font-extrabold px-1.5 py-0.5">
                        {item.badge}
                      </span>
                    )}
                    <IconBubble icon={item.icon} tone="primary" size="md" />
                    <span className="text-[11.5px] font-bold text-foreground leading-tight">{item.label}</span>
                  </button>
                ))}
              </div>
            </div>
          );
        })}

        <button
          type="button"
          onClick={() => navigate('/mobile/app/help')}
          className="w-full py-3 rounded-2xl bg-muted text-[12.5px] font-bold text-muted-foreground hover:text-foreground press"
        >
          Help centre & guides
        </button>
      </div>
    </AppShell>
  );
}
