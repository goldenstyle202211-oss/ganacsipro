import React, { useState } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { Sidebar } from './Sidebar';
import { TopHeader } from './TopHeader';
import { useBusiness } from '@/src/Business/lib/businessContext';
import { findRouteContext } from '@/src/Business/lib/nav';
import { PermissionGate } from '@/src/Business/components/ui/Primitives';

export function BusinessLayout({ children }: { children: React.ReactNode }) {
  const { pathname } = useLocation();
  const { authenticated } = useBusiness();
  const [mobileOpen, setMobileOpen] = useState(false);

  if (!authenticated) {
    return <Navigate to="/business/login" replace />;
  }

  const { group } = findRouteContext(pathname);
  const isPosFullscreen = pathname === '/business/pos/terminal' || pathname.startsWith('/business/pos/terminal/');

  if (isPosFullscreen) {
    return (
      <div className="h-screen w-full overflow-hidden flex flex-col bg-background text-foreground print:h-auto print:overflow-visible print:bg-white print:text-slate-900">
        <PermissionGate module={group.module}>{children}</PermissionGate>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex bg-background text-foreground print:bg-white print:text-slate-900">
      <div className="print:hidden">
        <Sidebar mobileOpen={mobileOpen} onCloseMobile={() => setMobileOpen(false)} />
      </div>

      <div className="flex-1 min-w-0 flex flex-col">
        <div className="print:hidden">
          <TopHeader onOpenMobile={() => setMobileOpen(true)} />
        </div>
        <main className="flex-1 w-full max-w-[1560px] mx-auto px-4 lg:px-7 py-6 print:max-w-none print:p-0">
          <PermissionGate module={group.module}>{children}</PermissionGate>
        </main>
        <footer className="print:hidden border-t border-border py-3.5 px-6 text-center text-[11.5px] text-muted-foreground">
          GanacsiPro · Your Business. Under Control. — shared data layer with the GanacsiPro mobile app.
        </footer>
      </div>
    </div>
  );
}
