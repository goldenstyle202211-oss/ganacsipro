import React, { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Bell, Boxes, Check, ChevronDown, Home, LayoutGrid, Package, Plus, ReceiptText, ShoppingCart, Store } from 'lucide-react';
import { MobileFrame } from './MobileFrame';
import { Avatar, Sheet } from '@/src/components/ui-kit';
import { useAppStore } from '@/src/store/AppStore';
import { scopeStateToBranch } from '@/src/lib/branchFilter';

export function AppShell({
  children,
  hideBottomNav = false,
}: {
  children: React.ReactNode;
  hideBottomNav?: boolean;
}) {
  const { state, t, setActiveBranch, workspaceChannel, setWorkspaceChannel } = useAppStore();
  const [branchSheetOpen, setBranchSheetOpen] = useState(false);
  const location = useLocation();
  const navigate = useNavigate();

  const { scopedState, activeBranch, isAllBranches } = scopeStateToBranch(state);
  const unreadCount = scopedState.notifications.filter((n) => !n.read).length;

  const isActive = (prefix: string) => location.pathname.startsWith(prefix);
  const hideNav =
    hideBottomNav ||
    location.pathname === '/mobile/app/pos/payment' ||
    location.pathname === '/mobile/app/pos/success' ||
    location.pathname.includes('/new') ||
    location.pathname.includes('/add') ||
    location.pathname.includes('/edit/');

  return (
    <MobileFrame>
      {/* TopBar — sticky, glass, safe-top */}
      <header className="print:hidden sticky top-0 z-30 glass border-b border-border/70 px-4 pt-[calc(max(env(safe-area-inset-top,0px),16px)+10px)] pb-3 flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 min-w-0">
          {state.business.logo ? (
            <img
              src={state.business.logo}
              alt={state.business.name || 'Business Logo'}
              className="w-9 h-9 rounded-xl object-contain bg-white border border-border/70 p-0.5 shrink-0 shadow-sm"
            />
          ) : (
            <div
              style={{
                backgroundImage: 'linear-gradient(135deg, var(--brand-primary), var(--brand-secondary))',
                color: 'var(--brand-primary-fg)',
              }}
              className="w-9 h-9 rounded-xl font-heading text-[15px] font-extrabold flex items-center justify-center shrink-0 shadow-sm"
            >
              {(state.business.name || 'A')[0].toUpperCase()}
            </div>
          )}
          <div className="min-w-0">
            <div className="flex items-center gap-1.5 min-w-0">
              <span className="font-heading text-[13.5px] font-extrabold text-foreground truncate leading-tight">
                {state.business.name || 'GanacsiPro'}
              </span>
              <button
                type="button"
                onClick={() => setBranchSheetOpen(true)}
                className={`shrink-0 rounded-full px-2 py-0.5 text-[9.5px] font-extrabold uppercase tracking-wider ${
                  workspaceChannel === 'wholesale'
                    ? 'bg-amber-500/15 text-amber-700 dark:text-amber-300'
                    : 'bg-primary/12 text-primary'
                }`}
              >
                {workspaceChannel === 'wholesale' ? 'Wholesale' : 'Retail'}
              </button>
            </div>
            <button
              type="button"
              onClick={() => setBranchSheetOpen(true)}
              className="inline-flex items-center gap-1 text-[11px] font-medium text-muted-foreground hover:text-foreground transition-colors"
            >
              <span className="truncate">{isAllBranches ? 'All branches' : activeBranch?.name || 'Main Branch'}</span>
              <ChevronDown className="w-3 h-3 shrink-0" />
            </button>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => navigate('/mobile/app/notifications')}
            aria-label="Notifications"
            className="relative w-9 h-9 rounded-full border border-border bg-card flex items-center justify-center text-foreground press"
          >
            <Bell className="w-[17px] h-[17px]" />
            {unreadCount > 0 && (
              <span className="absolute -top-1 -right-1 w-4 h-4 rounded-full bg-destructive text-white text-[10px] font-bold flex items-center justify-center ring-2 ring-card">
                {unreadCount > 9 ? '9+' : unreadCount}
              </span>
            )}
          </button>
          <button
            type="button"
            onClick={() => navigate('/mobile/app/profile')}
            aria-label="Profile"
            className="rounded-full ring-2 ring-card press"
          >
            <Avatar name={state.session.name} size="sm" />
          </button>
        </div>
      </header>

      <main className={`flex-1 ${hideNav ? 'pb-24' : 'pb-28'} print:pb-0`}>{children}</main>

      {/* BottomNav — floating pill with center POS FAB */}
      {!hideNav && (
        <nav className="print:hidden fixed bottom-0 left-1/2 -translate-x-1/2 w-full max-w-[430px] z-40 pb-[calc(env(safe-area-inset-bottom)+12px)] pointer-events-none">
          <div className="mx-3.5 rounded-[26px] border border-border/80 bg-card/90 backdrop-blur-xl shadow-nav px-2 py-1.5 pointer-events-auto relative">
            <div className="grid grid-cols-5 items-center">
              <NavTab
                to="/mobile/app/dashboard"
                label={t('nav.home')}
                icon={<Home className="w-[19px] h-[19px]" />}
                active={isActive('/mobile/app/dashboard')}
              />
              <NavTab
                to="/mobile/app/sales"
                label={t('nav.sales')}
                icon={<ReceiptText className="w-[19px] h-[19px]" />}
                active={isActive('/mobile/app/sales')}
              />

              {/* Center FAB */}
              <div className="flex justify-center relative">
                <Link
                  to="/mobile/app/pos"
                  aria-label="Open POS"
                  className="w-[58px] h-[58px] rounded-[20px] bg-primary text-primary-foreground flex items-center justify-center ring-4 ring-card -translate-y-4 shadow-[0_14px_28px_-10px_hsl(var(--primary)/0.8)] press relative"
                >
                  <ShoppingCart className="w-6 h-6" />
                  {state.cart.length > 0 && (
                    <span className="absolute -top-1 -right-1 min-w-5 h-5 px-1 rounded-full bg-destructive text-white text-[10px] font-bold flex items-center justify-center ring-2 ring-card">
                      {state.cart.reduce((s, c) => s + c.qty, 0)}
                    </span>
                  )}
                </Link>
              </div>

              <NavTab
                to="/mobile/app/inventory"
                label={t('nav.inventory')}
                icon={<Package className="w-[19px] h-[19px]" />}
                active={isActive('/mobile/app/inventory') || isActive('/mobile/app/products')}
              />
              <NavTab
                to="/mobile/app/more"
                label={t('nav.more')}
                icon={<LayoutGrid className="w-[19px] h-[19px]" />}
                active={isActive('/mobile/app/more')}
              />
            </div>
          </div>
        </nav>
      )}

      {/* Branch & Workspace Switcher Sheet */}
      <Sheet
        open={branchSheetOpen}
        onOpenChange={setBranchSheetOpen}
        title="Workspace & Branch"
        description="Retail and Wholesale operate independently"
      >
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => {
                setWorkspaceChannel('retail');
                setBranchSheetOpen(false);
              }}
              className={`rounded-xl border-2 p-2.5 text-left transition-all press flex items-center gap-2 ${
                workspaceChannel === 'retail' ? 'border-primary bg-primary/10' : 'border-border bg-card'
              }`}
            >
              <Store className={`w-4 h-4 shrink-0 ${workspaceChannel === 'retail' ? 'text-primary' : 'text-muted-foreground'}`} />
              <div>
                <div className="text-[12px] font-bold text-foreground">Retail</div>
                <div className="text-[10px] text-muted-foreground">Tafaariiq</div>
              </div>
            </button>
            <button
              type="button"
              onClick={() => {
                setWorkspaceChannel('wholesale');
                setBranchSheetOpen(false);
              }}
              className={`rounded-xl border-2 p-2.5 text-left transition-all press flex items-center gap-2 ${
                workspaceChannel === 'wholesale' ? 'border-amber-600 bg-amber-500/10' : 'border-border bg-card'
              }`}
            >
              <Boxes className={`w-4 h-4 shrink-0 ${workspaceChannel === 'wholesale' ? 'text-amber-600' : 'text-muted-foreground'}`} />
              <div>
                <div className="text-[12px] font-bold text-foreground">Wholesale</div>
                <div className="text-[10px] text-muted-foreground">Jumlo</div>
              </div>
            </button>
          </div>

          <div className="space-y-2.5">
          <button
            type="button"
            onClick={() => {
              setActiveBranch('all');
              setBranchSheetOpen(false);
            }}
            className={`w-full flex items-center justify-between gap-3 p-3 rounded-2xl border transition-all text-left press ${
              isAllBranches ? 'border-primary bg-primary/5' : 'border-border bg-card'
            }`}
          >
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-primary/10 text-primary font-heading font-extrabold flex items-center justify-center">
                ALL
              </div>
              <div>
                <div className="text-[13px] font-bold text-foreground">All branches</div>
                <div className="text-[11.5px] text-muted-foreground">Combined company view · {state.branches.length} branches</div>
              </div>
            </div>
            {isAllBranches && (
              <div className="w-6 h-6 rounded-full bg-primary text-primary-foreground flex items-center justify-center">
                <Check className="w-3.5 h-3.5" />
              </div>
            )}
          </button>
          {state.branches.map((br) => {
            const active = !isAllBranches && br.id === activeBranch?.id;
            return (
              <button
                key={br.id}
                type="button"
                onClick={() => {
                  setActiveBranch(br.id);
                  setBranchSheetOpen(false);
                }}
                className={`w-full flex items-center justify-between gap-3 p-3 rounded-2xl border transition-all text-left press ${
                  active ? 'border-primary bg-primary/5' : 'border-border bg-card'
                }`}
              >
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-primary/10 text-primary font-heading font-extrabold flex items-center justify-center">
                    {br.name.slice(0, 2).toUpperCase()}
                  </div>
                  <div>
                    <div className="text-[13px] font-bold text-foreground">{br.name}</div>
                    <div className="text-[11.5px] text-muted-foreground">{br.location} · {br.manager}</div>
                  </div>
                </div>
                {active && (
                  <div className="w-6 h-6 rounded-full bg-primary text-primary-foreground flex items-center justify-center">
                    <Check className="w-3.5 h-3.5" />
                  </div>
                )}
              </button>
            );
          })}
          <button
            type="button"
            onClick={() => {
              setBranchSheetOpen(false);
              navigate('/mobile/app/settings/branches');
            }}
            className="w-full py-3 rounded-2xl border border-dashed border-primary/40 text-primary text-[12.5px] font-bold flex items-center justify-center gap-1.5 press"
          >
            <Plus className="w-4 h-4" />
            Manage branches
          </button>
        </div>
        </div>
      </Sheet>
    </MobileFrame>
  );
}

function NavTab({
  to,
  label,
  icon,
  active,
}: {
  to: string;
  label: string;
  icon: React.ReactNode;
  active: boolean;
}) {
  return (
    <Link to={to} className="flex flex-col items-center justify-center py-0.5 gap-0.5 press">
      <div
        className={`w-11 h-8 rounded-xl flex items-center justify-center transition-colors ${
          active ? 'bg-primary/10 text-primary' : 'text-muted-foreground'
        }`}
      >
        {icon}
      </div>
      <span
        className={`text-[9.5px] font-semibold tracking-tight ${
          active ? 'text-primary font-bold' : 'text-muted-foreground'
        }`}
      >
        {label}
      </span>
    </Link>
  );
}
