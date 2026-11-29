import React, { useMemo, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import {
  Bell, Boxes, Building2, Check, ChevronDown, Globe, HelpCircle, LogOut, Menu, Moon,
  PanelLeftClose, PanelLeftOpen, Plus, Search, Store, Sun, User,
} from 'lucide-react';
import { findRouteContext } from '@/src/Business/lib/nav';
import { initials } from '@/src/Business/lib/format';
import { useBusiness } from '@/src/Business/lib/businessContext';
import { scopeStateToBranch } from '@/src/lib/branchFilter';

export function TopHeader({ onOpenMobile }: { onOpenMobile: () => void }) {
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const {
    app,
    activeOrg,
    activeUser,
    sidebarCollapsed,
    setSidebarCollapsed,
    logoutUser,
    tr,
  } = useBusiness();

  const [search, setSearch] = useState('');
  const [branchMenu, setBranchMenu] = useState(false);
  const [createMenu, setCreateMenu] = useState(false);
  const [userMenu, setUserMenu] = useState(false);

  const { group, item } = findRouteContext(pathname);
  const { scopedState } = useMemo(() => scopeStateToBranch(app.state), [app.state]);
  const unreadCount = scopedState.notifications.filter((n) => !n.read).length;

  const activeBranchName =
    app.state.prefs.activeBranchId === 'all'
      ? 'All branches'
      : app.state.branches.find((b) => b.id === app.state.prefs.activeBranchId)?.name || 'All branches';

  const searchHits = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return [];
    const results: { title: string; subtitle: string; to: string }[] = [];
    scopedState.products
      .filter((p) => p.name.toLowerCase().includes(q) || p.sku.toLowerCase().includes(q))
      .slice(0, 3)
      .forEach((p) =>
        results.push({ title: p.name, subtitle: `Product · ${p.sku}`, to: `/business/products/detail/${p.id}` })
      );
    scopedState.sales
      .filter((s) => s.number.toLowerCase().includes(q) || s.customerName.toLowerCase().includes(q))
      .slice(0, 2)
      .forEach((s) =>
        results.push({ title: s.number, subtitle: `Invoice · ${s.customerName}`, to: `/business/sales/detail/${s.id}` })
      );
    scopedState.customers
      .filter((c) => c.name.toLowerCase().includes(q))
      .slice(0, 2)
      .forEach((c) =>
        results.push({ title: c.name, subtitle: `Customer · ${c.phone}`, to: `/business/customers/detail/${c.id}` })
      );
    return results.slice(0, 6);
  }, [search, scopedState.products, scopedState.sales, scopedState.customers]);

  return (
    <header className="sticky top-0 z-20 h-16 bg-card/85 backdrop-blur-md border-b border-border px-4 lg:px-6 flex items-center justify-between gap-3">
      {/* Left: Toggle + Breadcrumb */}
      <div className="flex items-center gap-3 min-w-0">
        <button
          type="button"
          onClick={onOpenMobile}
          className="lg:hidden h-9 w-9 rounded-lg border border-border flex items-center justify-center text-foreground hover:bg-muted cursor-pointer"
        >
          <Menu className="h-4 w-4" />
        </button>

        <button
          type="button"
          onClick={() => setSidebarCollapsed(!sidebarCollapsed)}
          className="hidden lg:flex h-8 w-8 rounded-lg border border-border items-center justify-center text-muted-foreground hover:bg-muted hover:text-foreground cursor-pointer"
          title="Toggle sidebar"
        >
          {sidebarCollapsed ? <PanelLeftOpen className="h-4 w-4" /> : <PanelLeftClose className="h-4 w-4" />}
        </button>

        <div className="min-w-0">
          <div className="flex items-center gap-1.5 text-xs text-muted-foreground truncate">
            <span>Business</span>
            <span>/</span>
            <span>{tr(group.label, group.soLabel)}</span>
            {item && (
              <>
                <span>/</span>
                <span className="font-semibold text-foreground">{tr(item.label, item.soLabel)}</span>
              </>
            )}
          </div>
          <div className="text-[12.5px] font-bold text-foreground truncate">{activeOrg.name}</div>
        </div>
      </div>

      {/* Right Controls */}
      <div className="flex items-center gap-2">
        {/* Isolated Retail / Wholesale Channel Switch */}
        <div className="hidden lg:inline-flex items-center rounded-lg border border-border bg-muted/40 p-0.5">
          <button
            type="button"
            onClick={() => app.setWorkspaceChannel('retail')}
            className={`h-7 px-2.5 rounded-md text-xs font-bold inline-flex items-center gap-1.5 transition-colors cursor-pointer ${
              app.workspaceChannel === 'retail'
                ? 'bg-primary text-primary-foreground shadow-xs'
                : 'text-muted-foreground hover:text-foreground'
            }`}
          >
            <Store className="h-3.5 w-3.5" />
            <span>Retail</span>
          </button>
          <button
            type="button"
            onClick={() => app.setWorkspaceChannel('wholesale')}
            className={`h-7 px-2.5 rounded-md text-xs font-bold inline-flex items-center gap-1.5 transition-colors cursor-pointer ${
              app.workspaceChannel === 'wholesale'
                ? 'bg-amber-600 text-white shadow-xs'
                : 'text-muted-foreground hover:text-foreground'
            }`}
          >
            <Boxes className="h-3.5 w-3.5" />
            <span>Wholesale</span>
          </button>
        </div>

        {/* Global Search */}
        <div className="relative hidden md:block w-56 lg:w-64">
          <Search className="h-3.5 w-3.5 text-muted-foreground absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={tr('Search anything...', 'Raadi wax kasta...')}
            className="h-9 w-full rounded-lg border border-border bg-muted/45 pl-8 pr-3 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/20 focus:bg-background"
          />
          {searchHits.length > 0 && (
            <div className="absolute left-0 right-0 mt-1.5 rounded-xl border border-border bg-popover p-1.5 shadow-xl z-40">
              {searchHits.map((hit) => (
                <button
                  key={hit.to + hit.title}
                  type="button"
                  onClick={() => {
                    setSearch('');
                    navigate(hit.to);
                  }}
                  className="w-full text-left px-3 py-2 rounded-lg hover:bg-muted cursor-pointer"
                >
                  <div className="text-xs font-semibold text-foreground">{hit.title}</div>
                  <div className="text-[11px] text-muted-foreground">{hit.subtitle}</div>
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Branch Selector */}
        <div className="relative hidden sm:block">
          <button
            type="button"
            onClick={() => {
              setBranchMenu((v) => !v);
              setCreateMenu(false);
              setUserMenu(false);
            }}
            className="h-9 px-3 rounded-lg border border-border bg-card hover:bg-muted/70 text-[13px] font-medium text-foreground inline-flex items-center gap-2 cursor-pointer"
          >
            <Building2 className="h-3.5 w-3.5 text-muted-foreground" />
            <span className="max-w-[120px] truncate">{activeBranchName}</span>
            <ChevronDown className="h-3.5 w-3.5 text-muted-foreground" />
          </button>
          {branchMenu && (
            <div className="absolute right-0 mt-1.5 w-52 rounded-xl border border-border bg-popover p-1.5 shadow-xl z-40 space-y-0.5">
              <button
                type="button"
                onClick={() => {
                  app.setActiveBranch('all');
                  setBranchMenu(false);
                }}
                className={`w-full text-left px-3 py-2 rounded-lg text-xs flex items-center justify-between cursor-pointer ${
                  app.state.prefs.activeBranchId === 'all'
                    ? 'bg-primary/10 text-primary font-semibold'
                    : 'font-medium hover:bg-muted'
                }`}
              >
                <span>All branches</span>
                {app.state.prefs.activeBranchId === 'all' && <Check className="h-3.5 w-3.5 shrink-0" />}
              </button>
              {app.state.branches.map((b) => {
                const selected = app.state.prefs.activeBranchId === b.id;
                return (
                  <button
                    key={b.id}
                    type="button"
                    onClick={() => {
                      app.setActiveBranch(b.id);
                      setBranchMenu(false);
                    }}
                    className={`w-full text-left px-3 py-2 rounded-lg text-xs flex items-center justify-between cursor-pointer ${
                      selected
                        ? 'bg-primary/10 text-primary font-semibold'
                        : 'font-medium hover:bg-muted'
                    }`}
                  >
                    <span className="truncate">{b.name}</span>
                    {selected && <Check className="h-3.5 w-3.5 shrink-0" />}
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* + Create */}
        <div className="relative">
          <button
            type="button"
            onClick={() => {
              setCreateMenu((v) => !v);
              setBranchMenu(false);
              setUserMenu(false);
            }}
            className="h-9 px-3.5 rounded-lg bg-primary text-primary-foreground text-[13px] font-semibold inline-flex items-center gap-1.5 hover:opacity-95 cursor-pointer"
          >
            <Plus className="h-4 w-4" />
            <span className="hidden sm:inline">{tr('Create', 'Abuur')}</span>
          </button>
          {createMenu && (
            <div className="absolute right-0 mt-1.5 w-48 rounded-xl border border-border bg-popover p-1.5 shadow-xl z-40 space-y-0.5">
              {[
                { label: 'New sale', to: '/business/sales/new' },
                { label: 'Open POS', to: '/business/pos/terminal' },
                { label: 'Add product', to: '/business/products/add' },
                { label: 'New purchase', to: '/business/purchases/new' },
                { label: 'Add customer', to: '/business/customers/add' },
                { label: 'Record expense', to: '/business/expenses/add' },
              ].map((act) => (
                <button
                  key={act.to}
                  type="button"
                  onClick={() => {
                    setCreateMenu(false);
                    navigate(act.to);
                  }}
                  className="w-full text-left px-3 py-2 rounded-lg text-xs font-medium text-foreground hover:bg-muted cursor-pointer"
                >
                  {act.label}
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Notifications */}
        <button
          type="button"
          onClick={() => navigate('/business/notifications')}
          className="relative h-9 w-9 rounded-lg flex items-center justify-center text-muted-foreground hover:bg-muted hover:text-foreground cursor-pointer"
          title="Notifications"
        >
          <Bell className="h-4 w-4" />
          {unreadCount > 0 && (
            <span className="absolute -top-0.5 -right-0.5 h-4 min-w-4 px-1 rounded-full bg-rose-600 text-white text-[10px] font-bold flex items-center justify-center">
              {unreadCount}
            </span>
          )}
        </button>

        {/* Theme */}
        <button
          type="button"
          onClick={() => app.setTheme(app.state.prefs.theme === 'dark' ? 'light' : 'dark')}
          className="h-9 w-9 rounded-lg flex items-center justify-center text-muted-foreground hover:bg-muted hover:text-foreground cursor-pointer"
          title="Toggle theme"
        >
          {app.state.prefs.theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
        </button>

        {/* Language */}
        <button
          type="button"
          onClick={() => app.setLanguage(app.state.prefs.language === 'en' ? 'so' : 'en')}
          className="h-9 px-2.5 rounded-lg hidden sm:inline-flex items-center gap-1.5 text-xs font-semibold text-foreground hover:bg-muted cursor-pointer"
          title="Switch language"
        >
          <Globe className="h-3.5 w-3.5 text-muted-foreground" />
          {app.state.prefs.language.toUpperCase()}
        </button>

        {/* Support */}
        <button
          type="button"
          onClick={() => navigate('/business/support')}
          className="h-9 w-9 rounded-lg hidden md:flex items-center justify-center text-muted-foreground hover:bg-muted hover:text-foreground cursor-pointer"
          title="Help & Support"
        >
          <HelpCircle className="h-4 w-4" />
        </button>

        {/* User Profile Dropdown */}
        <div className="relative">
          <button
            type="button"
            onClick={() => {
              setUserMenu((v) => !v);
              setCreateMenu(false);
              setBranchMenu(false);
            }}
            className="flex items-center gap-2 pl-1.5 pr-2 py-1 rounded-lg hover:bg-muted cursor-pointer"
          >
            <div className="h-8 w-8 rounded-full bg-primary/15 text-primary text-xs font-bold flex items-center justify-center">
              {initials(activeUser.name)}
            </div>
            <div className="hidden xl:block text-left leading-tight">
              <div className="text-xs font-bold text-foreground">{activeUser.name}</div>
              <div className="text-[11px] text-muted-foreground">{activeUser.role}</div>
            </div>
            <ChevronDown className="h-3.5 w-3.5 text-muted-foreground hidden xl:block" />
          </button>

          {userMenu && (
            <div className="absolute right-0 mt-1.5 w-56 rounded-xl border border-border bg-popover p-1.5 shadow-xl z-40 space-y-0.5">
              <div className="px-3 py-2 border-b border-border mb-1">
                <div className="text-xs font-bold text-foreground">{activeUser.name}</div>
                <div className="text-[11px] text-muted-foreground">{activeUser.email}</div>
              </div>
              <button
                type="button"
                onClick={() => {
                  setUserMenu(false);
                  navigate('/business/profile');
                }}
                className="w-full flex items-center gap-2 px-3 py-2 rounded-lg text-xs font-medium hover:bg-muted cursor-pointer"
              >
                <User className="h-3.5 w-3.5" /> Profile
              </button>
              <button
                type="button"
                onClick={() => {
                  setUserMenu(false);
                  navigate('/business/settings/business-profile');
                }}
                className="w-full flex items-center gap-2 px-3 py-2 rounded-lg text-xs font-medium hover:bg-muted cursor-pointer"
              >
                <Building2 className="h-3.5 w-3.5" /> Settings
              </button>
              <div className="border-t border-border my-1" />
              <button
                type="button"
                onClick={() => {
                  setUserMenu(false);
                  logoutUser();
                  navigate('/business/login');
                }}
                className="w-full flex items-center gap-2 px-3 py-2 rounded-lg text-xs font-medium text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/30 cursor-pointer"
              >
                <LogOut className="h-3.5 w-3.5" /> Sign out
              </button>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
