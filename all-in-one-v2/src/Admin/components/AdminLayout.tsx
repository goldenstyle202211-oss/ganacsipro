import React, { useState } from 'react';
import { Link, Navigate, useLocation } from 'react-router-dom';
import {
  BarChart3,
  Bell,
  Building2,
  ClipboardCheck,
  CreditCard,
  FileText,
  Layers,
  LayoutDashboard,
  LifeBuoy,
  LogOut,
  Menu,
  PackageCheck,
  Settings,
  Shield,
  Users,
  X,
} from 'lucide-react';
import { AdminPermission } from '@/src/lib/platformApi';
import { useAdminAuth } from '../lib/adminContext';

interface SidebarItem {
  label: string;
  to: string;
  icon: React.ComponentType<{ className?: string }>;
  permission?: AdminPermission;
}

const SIDEBAR_ITEMS: SidebarItem[] = [
  { label: 'Dashboard', to: '/admin/dashboard', icon: LayoutDashboard },
  { label: 'Business Applications', to: '/admin/applications', icon: ClipboardCheck, permission: 'view_applications' },
  { label: 'All Businesses', to: '/admin/businesses', icon: Building2, permission: 'manage_businesses' },
  { label: 'Payments', to: '/admin/payments', icon: CreditCard, permission: 'view_payments' },
  { label: 'Subscriptions', to: '/admin/subscriptions', icon: PackageCheck, permission: 'manage_subscriptions' },
  { label: 'Plans & Pricing', to: '/admin/plans', icon: Layers, permission: 'manage_plans' },
  { label: 'Admin Users', to: '/admin/users', icon: Users, permission: 'manage_users_roles' },
  { label: 'Roles & Permissions', to: '/admin/roles', icon: Shield, permission: 'manage_users_roles' },
  { label: 'Support & Tickets', to: '/admin/support', icon: LifeBuoy, permission: 'manage_support' },
  { label: 'Notifications', to: '/admin/notifications', icon: Bell },
  { label: 'Reports & Analytics', to: '/admin/reports', icon: BarChart3, permission: 'view_reports' },
  { label: 'Audit Logs', to: '/admin/audit-logs', icon: FileText, permission: 'view_audit_logs' },
  { label: 'Settings', to: '/admin/settings', icon: Settings, permission: 'manage_settings' },
];

export function AdminLayout({ children }: { children: React.ReactNode }) {
  const { admin, loading, hasPermission, logout } = useAdminAuth();
  const { pathname } = useLocation();
  const [sidebarOpen, setSidebarOpen] = useState(false);

  if (loading) {
    return (
      <div className="min-h-screen bg-[#FCFCFD] flex items-center justify-center text-xs font-semibold text-slate-500">
        Loading Super Admin session...
      </div>
    );
  }

  if (!admin) {
    return <Navigate to="/admin/login" replace />;
  }

  const visibleItems = SIDEBAR_ITEMS.filter((item) => !item.permission || hasPermission(item.permission));
  const isItemActive = (to: string) => pathname === to || pathname.startsWith(`${to}/`);

  const SidebarNav = (
    <div className="flex flex-col h-full bg-white border-r border-[#ECEEF2]">
      <div className="h-16 px-5 border-b border-[#ECEEF2] flex items-center justify-between">
        <Link to="/admin/dashboard" className="font-heading text-lg font-extrabold tracking-tight text-[#14171F]">
          Ganacsi<span className="text-[#FF5A00]">Pro</span>
          <span className="ml-1.5 text-[10px] font-bold uppercase tracking-wider text-slate-400">Admin</span>
        </Link>
        <button
          type="button"
          onClick={() => setSidebarOpen(false)}
          className="lg:hidden p-1.5 rounded-lg text-slate-500 cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1">
        {visibleItems.map((item) => {
          const Icon = item.icon;
          const active = isItemActive(item.to);
          return (
            <Link
              key={item.to}
              to={item.to}
              onClick={() => setSidebarOpen(false)}
              className={`flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-xs font-semibold transition-colors ${
                active
                  ? 'bg-[#FF5A00] text-white shadow-xs'
                  : 'text-slate-600 hover:bg-[#FFF5EE] hover:text-[#FF5A00]'
              }`}
            >
              <Icon className="w-4 h-4 shrink-0" />
              <span className="truncate">{item.label}</span>
            </Link>
          );
        })}
      </nav>

      <div className="p-4 border-t border-[#ECEEF2] space-y-3">
        <div className="rounded-xl bg-[#FCFCFD] border border-[#ECEEF2] p-3">
          <div className="text-xs font-bold text-[#14171F] truncate">{admin.name}</div>
          <div className="text-[11px] font-semibold text-[#FF5A00] truncate">{admin.roleName}</div>
        </div>
        <button
          type="button"
          onClick={logout}
          className="w-full py-2 px-3 rounded-xl border border-[#ECEEF2] hover:border-red-300 hover:text-red-600 text-xs font-semibold text-slate-600 inline-flex items-center justify-center gap-1.5 cursor-pointer"
        >
          <LogOut className="w-3.5 h-3.5" />
          <span>Sign Out</span>
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-[#FCFCFD] text-[#14171F] flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:block w-64 shrink-0 sticky top-0 h-screen">{SidebarNav}</aside>

      {/* Mobile Drawer */}
      {sidebarOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div className="w-64 h-full">{SidebarNav}</div>
          <div className="flex-1 bg-black/30" onClick={() => setSidebarOpen(false)} />
        </div>
      )}

      {/* Main Content */}
      <div className="flex-1 min-w-0 flex flex-col">
        <header className="sticky top-0 z-30 h-16 bg-white/95 backdrop-blur-md border-b border-[#ECEEF2] px-4 sm:px-6 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              className="lg:hidden p-2 rounded-lg border border-[#ECEEF2] text-[#14171F] cursor-pointer"
            >
              <Menu className="w-4 h-4" />
            </button>
            <div className="text-xs font-semibold text-slate-500">
              Platform Governance · <span className="text-[#14171F] font-bold">{admin.roleName}</span>
            </div>
          </div>

          <div className="flex items-center gap-3 text-xs">
            <Link to="/" className="text-slate-600 hover:text-[#FF5A00] font-semibold whitespace-nowrap">
              Public Website
            </Link>
            <Link to="/register" className="text-slate-600 hover:text-[#FF5A00] font-semibold whitespace-nowrap hidden sm:inline">
              Registration Wizard
            </Link>
            <Link
              to="/admin/notifications"
              className="w-8 h-8 rounded-full border border-[#ECEEF2] flex items-center justify-center text-slate-600 hover:border-[#FF5A00] hover:text-[#FF5A00]"
            >
              <Bell className="w-4 h-4" />
            </Link>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-[1400px] w-full mx-auto">{children}</main>
      </div>
    </div>
  );
}
