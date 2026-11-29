import React, { useMemo, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import {
  BarChart3, Box, Boxes, Briefcase, Building2, CheckSquare, ChevronDown, ChevronRight,
  Clock, CreditCard, Landmark, LayoutGrid, Receipt, Search, Settings, ShoppingBag,
  ShoppingCart, Sparkles, Store, Truck, User, UserCheck, Users, Wallet, Wrench, X,
} from 'lucide-react';
import { NAV_GROUPS } from '@/src/Business/lib/nav';
import { useBusiness } from '@/src/Business/lib/businessContext';

const ICONS: Record<string, React.ComponentType<{ className?: string }>> = {
  LayoutGrid, ShoppingCart, Store, Box, Boxes, ShoppingBag, Truck, Users, Wallet,
  Landmark, Receipt, UserCheck, Clock, CreditCard, Briefcase, Wrench, CheckSquare,
  BarChart3, Sparkles, Building2, Settings, User,
};

export function Sidebar({
  mobileOpen,
  onCloseMobile,
}: {
  mobileOpen: boolean;
  onCloseMobile: () => void;
}) {
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const { app, sidebarCollapsed, canMod, tr } = useBusiness();
  const [menuQuery, setMenuQuery] = useState('');

  const initialOpen = useMemo(() => {
    const active = NAV_GROUPS.find((g) => g.items.some((i) => pathname === i.to || pathname.startsWith(i.to + '/')));
    return active ? [active.id] : ['overview'];
  }, [pathname]);

  const [openGroups, setOpenGroups] = useState<string[]>(initialOpen);

  const toggleGroup = (id: string) => {
    setOpenGroups((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const q = menuQuery.trim().toLowerCase();

  const filteredGroups = useMemo(() => {
    return NAV_GROUPS.filter((g) => canMod(g.module))
      .map((g) => {
        const channelItems =
          app.workspaceChannel === 'retail'
            ? g.items.filter((i) => i.to !== '/business/products/pack-units')
            : g.items;
        if (!q) return { ...g, items: channelItems };
        const groupMatch = g.label.toLowerCase().includes(q) || g.soLabel.toLowerCase().includes(q);
        const matchingItems = channelItems.filter(
          (i) => i.label.toLowerCase().includes(q) || (i.soLabel && i.soLabel.toLowerCase().includes(q))
        );
        if (groupMatch) return { ...g, items: channelItems };
        if (matchingItems.length) return { ...g, items: matchingItems };
        return null;
      })
      .filter(Boolean) as typeof NAV_GROUPS;
  }, [canMod, q, app.workspaceChannel]);

  const isGlassSurface = app.state.business.brandTheme?.surfaceStyle === 'glass';
  const isCustomDarkSidebar =
    app.state.business.brandTheme?.surfaceStyle === 'navy' ||
    app.state.business.brandTheme?.surfaceStyle === 'dark';

  const content = (
    <aside
      style={{
        backgroundColor: 'var(--brand-sidebar-bg)',
        color: 'var(--brand-sidebar-fg)',
        borderColor: 'var(--brand-sidebar-border)',
      }}
      className={`flex flex-col h-full border-r transition-all duration-200 ${
        isGlassSurface ? 'backdrop-blur-xl' : ''
      } ${sidebarCollapsed ? 'w-[76px]' : 'w-[260px]'}`}
    >
      {/* Brand Block */}
      <div
        style={{ borderColor: 'var(--brand-sidebar-border)' }}
        className="h-16 px-4 flex items-center justify-between border-b shrink-0"
      >
        <Link to="/business/dashboard" className="flex items-center gap-2.5 min-w-0">
          {app.state.business.logo ? (
            <img
              src={app.state.business.logo}
              alt={app.state.business.name || 'Business Logo'}
              className="h-9 w-9 rounded-[10px] object-contain bg-white border border-border/70 p-0.5 shrink-0 shadow-xs"
            />
          ) : (
            <div className="h-9 w-9 rounded-[10px] bg-primary text-primary-foreground flex items-center justify-center font-extrabold text-base shrink-0 shadow-xs">
              {(app.state.business.name || 'G').charAt(0).toUpperCase()}
            </div>
          )}
          {!sidebarCollapsed && (
            <div className="min-w-0">
              <div className="text-[15px] font-extrabold tracking-tight leading-tight truncate">
                {app.state.business.name || 'GanacsiPro'}
              </div>
              <div
                style={
                  app.workspaceChannel !== 'wholesale'
                    ? { color: 'var(--brand-sidebar-active-fg)' }
                    : undefined
                }
                className={`text-[10px] font-bold uppercase tracking-[0.14em] ${
                  app.workspaceChannel === 'wholesale' ? 'text-amber-500' : ''
                }`}
              >
                {app.workspaceChannel === 'wholesale' ? 'WHOLESALE PORTAL' : 'RETAIL PORTAL'}
              </div>
            </div>
          )}
        </Link>
        <button
          type="button"
          onClick={onCloseMobile}
          className="lg:hidden h-8 w-8 rounded-lg flex items-center justify-center opacity-75 hover:opacity-100"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      {/* Menu Search */}
      {!sidebarCollapsed && (
        <div className="px-3 pt-3 pb-2 shrink-0">
          <div className="relative">
            <Search
              style={{ color: 'var(--brand-sidebar-muted)' }}
              className="h-3.5 w-3.5 absolute left-3 top-1/2 -translate-y-1/2"
            />
            <input
              value={menuQuery}
              onChange={(e) => setMenuQuery(e.target.value)}
              placeholder={tr('Search menu', 'Raadi liiska')}
              style={{
                borderColor: 'var(--brand-sidebar-border)',
                color: 'var(--brand-sidebar-fg)',
                backgroundColor: isCustomDarkSidebar ? 'rgba(255,255,255,0.06)' : undefined,
              }}
              className="h-9 w-full rounded-lg border bg-muted/45 pl-8 pr-7 text-[13px] placeholder:opacity-60 focus:outline-none focus:ring-2 focus:ring-primary/25"
            />
            {menuQuery && (
              <button
                type="button"
                onClick={() => setMenuQuery('')}
                style={{ color: 'var(--brand-sidebar-muted)' }}
                className="absolute right-2 top-1/2 -translate-y-1/2 cursor-pointer"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
        </div>
      )}

      {/* Navigation Accordions */}
      <nav className="flex-1 overflow-y-auto px-2.5 py-2 space-y-0.5">
        {filteredGroups.map((group) => {
          const Icon = ICONS[group.iconName] || LayoutGrid;
          const isSingle = group.items.length === 1;
          const isGroupActive = group.items.some(
            (i) => pathname === i.to || pathname.startsWith(i.to + '/')
          );
          const isOpen = q ? true : openGroups.includes(group.id) || isGroupActive;

          if (sidebarCollapsed) {
            return (
              <button
                key={group.id}
                type="button"
                title={tr(group.label, group.soLabel)}
                onClick={() => navigate(group.items[0].to)}
                style={
                  isGroupActive
                    ? {
                        backgroundColor: 'var(--brand-sidebar-active-bg)',
                        color: 'var(--brand-sidebar-active-fg)',
                      }
                    : { color: 'var(--brand-sidebar-muted)' }
                }
                className="w-full h-10 rounded-lg flex items-center justify-center transition-colors cursor-pointer hover:bg-white/10"
              >
                <Icon className="h-[18px] w-[18px]" />
              </button>
            );
          }

          if (isSingle) {
            const target = group.items[0];
            return (
              <Link
                key={group.id}
                to={target.to}
                onClick={onCloseMobile}
                style={
                  isGroupActive
                    ? {
                        backgroundColor: 'var(--brand-sidebar-active-bg)',
                        color: 'var(--brand-sidebar-active-fg)',
                      }
                    : { color: 'var(--brand-sidebar-fg)' }
                }
                className={`flex items-center gap-2.5 h-9 px-3 rounded-lg text-[13.5px] transition-colors ${
                  isGroupActive ? 'font-semibold' : 'font-medium opacity-85 hover:opacity-100'
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span className="truncate">{tr(group.label, group.soLabel)}</span>
              </Link>
            );
          }

          return (
            <div key={group.id} className="space-y-0.5">
              <button
                type="button"
                onClick={() => toggleGroup(group.id)}
                style={
                  isGroupActive
                    ? { color: 'var(--brand-sidebar-active-fg)' }
                    : { color: 'var(--brand-sidebar-fg)' }
                }
                className={`w-full flex items-center justify-between h-9 px-3 rounded-lg text-[13.5px] transition-colors cursor-pointer ${
                  isGroupActive ? 'font-semibold' : 'font-medium opacity-85 hover:opacity-100'
                }`}
              >
                <span className="flex items-center gap-2.5 min-w-0">
                  <Icon className="h-4 w-4 shrink-0" />
                  <span className="truncate">{tr(group.label, group.soLabel)}</span>
                </span>
                {isOpen ? (
                  <ChevronDown className="h-3.5 w-3.5 opacity-60 shrink-0" />
                ) : (
                  <ChevronRight className="h-3.5 w-3.5 opacity-60 shrink-0" />
                )}
              </button>

              {isOpen && (
                <div className="pl-7 pr-1 py-0.5 space-y-0.5">
                  {group.items.map((item) => {
                    const active = pathname === item.to || pathname.startsWith(item.to + '/');
                    return (
                      <Link
                        key={item.to}
                        to={item.to}
                        onClick={onCloseMobile}
                        style={
                          active
                            ? {
                                backgroundColor: 'var(--brand-sidebar-active-bg)',
                                color: 'var(--brand-sidebar-active-fg)',
                              }
                            : { color: 'var(--brand-sidebar-muted)' }
                        }
                        className={`block py-1.5 px-2.5 rounded-lg text-[13px] transition-colors truncate ${
                          active ? 'font-semibold' : 'hover:opacity-100'
                        }`}
                      >
                        {tr(item.label, item.soLabel)}
                      </Link>
                    );
                  })}
                </div>
              )}
            </div>
          );
        })}
      </nav>

      {/* Bottom Sync Card */}
      {!sidebarCollapsed && (
        <div
          style={{ borderColor: 'var(--brand-sidebar-border)' }}
          className="p-3 border-t space-y-2.5 shrink-0"
        >
          <div
            style={{
              borderColor: 'var(--brand-sidebar-border)',
              backgroundColor: isCustomDarkSidebar ? 'rgba(255,255,255,0.05)' : undefined,
            }}
            className="rounded-xl bg-muted/50 border p-3 space-y-1.5"
          >
            <div className="text-xs font-bold">Shared with mobile app</div>
            <p style={{ color: 'var(--brand-sidebar-muted)' }} className="text-[11px] leading-relaxed">
              Sales, stock and payments stay in sync across every branch and device.
            </p>
          </div>
          <div
            style={{ color: 'var(--brand-sidebar-muted)' }}
            className="flex items-center justify-between px-1 text-[10px] font-semibold uppercase tracking-[0.12em]"
          >
            <span>V1.0 · CONNECTED</span>
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
          </div>
        </div>
      )}
    </aside>
  );

  return (
    <>
      <div className="hidden lg:block h-screen sticky top-0 shrink-0 z-30">{content}</div>
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div className="fixed inset-0 bg-slate-950/45" onClick={onCloseMobile} />
          <div className="relative z-10 h-full">{content}</div>
        </div>
      )}
    </>
  );
}
