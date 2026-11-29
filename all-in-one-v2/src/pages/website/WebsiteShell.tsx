import React, { useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { ArrowRight, Globe, Menu, TrendingUp, X } from 'lucide-react';

interface WebsiteShellProps {
  children: React.ReactNode;
}

const BRAND_LOGO_SRC = '/assets/aistudio/IMG_1371_9829a28b.jpeg';

export function GanacsiProLogo({ size = 'md' }: { size?: 'sm' | 'md' }) {
  const [failed, setFailed] = useState(false);
  const heightCls = size === 'sm' ? 'h-9' : 'h-10 sm:h-11';

  if (failed) {
    return (
      <span className="inline-flex items-center gap-2 font-heading text-xl font-extrabold tracking-tight text-[#14171F] whitespace-nowrap shrink-0">
        <span
          className="w-8 h-8 rounded-xl bg-[linear-gradient(135deg,var(--brand-primary-light),var(--brand-primary-hover))] text-[var(--brand-primary-fg)] flex items-center justify-center"
          aria-hidden="true"
        >
          <TrendingUp className="w-4 h-4" strokeWidth={2.4} />
        </span>
        <span>
          GANACSI<span className="ml-1 px-1.5 py-0.5 rounded-md bg-[var(--brand-primary)] text-[var(--brand-primary-fg)]">PRO</span>
        </span>
      </span>
    );
  }

  return (
    <span className="inline-flex items-center rounded-xl overflow-hidden bg-[var(--brand-primary)] px-1.5 py-0.5 shadow-[0_6px_16px_-6px_var(--brand-primary-tint)] ring-1 ring-[var(--brand-primary)]/25 shrink-0">
      <img
        src={BRAND_LOGO_SRC}
        alt="GanacsiPro"
        referrerPolicy="no-referrer"
        onError={() => setFailed(true)}
        className={`${heightCls} w-auto object-contain block select-none`}
      />
    </span>
  );
}

const NAV_LINKS = [
  { label: 'Home', to: '/' },
  { label: 'Features', to: '/features' },
  { label: 'Solutions', to: '/solutions' },
  { label: 'Pricing', to: '/pricing' },
  { label: 'How It Works', to: '/how-it-works' },
  { label: 'About', to: '/about' },
  { label: 'Contact', to: '/contact' },
];

export function WebsiteShell({ children }: WebsiteShellProps) {
  const { pathname } = useLocation();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const isActive = (to: string) => {
    if (to === '/') return pathname === '/';
    return pathname === to || pathname.startsWith(`${to}/`);
  };

  return (
    <div className="min-h-screen bg-[#FCFCFD] text-[#14171F] flex flex-col overflow-x-hidden">
      {/* Top Navigation Bar */}
      <header className="sticky top-0 z-40 border-b border-[#ECEEF2] bg-white/95 backdrop-blur-md">
        <div className="max-w-[1240px] mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-6">
          <Link
            to="/"
            aria-label="GanacsiPro Home"
            className="inline-flex items-center whitespace-nowrap shrink-0"
          >
            <GanacsiProLogo size="md" />
          </Link>

          <nav className="hidden lg:flex items-center gap-6 text-[13px] font-medium text-slate-600">
            {NAV_LINKS.map((item) => (
              <Link
                key={item.to}
                to={item.to}
                className={`whitespace-nowrap shrink-0 py-1 underline-offset-4 transition-colors ${
                  isActive(item.to)
                    ? 'text-[var(--brand-primary)] font-semibold underline decoration-2'
                    : 'hover:text-[var(--brand-primary)] hover:underline'
                }`}
              >
                {item.label}
              </Link>
            ))}
          </nav>

          <div className="hidden lg:flex items-center gap-3 shrink-0">
            <Link
              to="/login"
              className="px-4 py-2 min-h-[40px] inline-flex items-center rounded-full text-[13px] font-semibold text-[#14171F] hover:text-[var(--brand-primary)] transition-colors whitespace-nowrap shrink-0"
            >
              Login
            </Link>
            <Link
              to="/register"
              className="px-5 py-2 min-h-[40px] inline-flex items-center gap-1.5 rounded-full bg-[var(--brand-primary)] hover:bg-[var(--brand-primary-hover)] text-[var(--brand-primary-fg)] text-[13px] font-bold transition-colors whitespace-nowrap shrink-0 shadow-[0_8px_18px_-8px_var(--brand-primary-tint)]"
            >
              <span>Get Started</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>

          <button
            type="button"
            onClick={() => setMobileMenuOpen((v) => !v)}
            aria-label="Toggle navigation menu"
            aria-expanded={mobileMenuOpen}
            className="lg:hidden min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl border border-[#ECEEF2] text-[#14171F] hover:border-[var(--brand-primary)]/40 cursor-pointer"
          >
            {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>

        {/* Mobile Drawer */}
        {mobileMenuOpen && (
          <div className="lg:hidden border-t border-[#ECEEF2] bg-white px-4 py-4 space-y-1.5">
            {NAV_LINKS.map((item) => (
              <Link
                key={item.to}
                to={item.to}
                onClick={() => setMobileMenuOpen(false)}
                className={`flex items-center justify-between px-3.5 py-2.5 min-h-[44px] rounded-xl text-sm font-medium ${
                  isActive(item.to)
                    ? 'bg-[var(--brand-surface-accent)] text-[var(--brand-accent-fg)] font-semibold'
                    : 'text-slate-700 hover:bg-slate-50'
                }`}
              >
                <span>{item.label}</span>
                <ArrowRight className="w-3.5 h-3.5 opacity-50" />
              </Link>
            ))}
            <div className="pt-3 border-t border-[#ECEEF2] flex items-center gap-2.5">
              <Link
                to="/login"
                onClick={() => setMobileMenuOpen(false)}
                className="flex-1 text-center py-2.5 min-h-[44px] flex items-center justify-center rounded-full border border-[#ECEEF2] text-sm font-semibold text-[#14171F]"
              >
                Login
              </Link>
              <Link
                to="/register"
                onClick={() => setMobileMenuOpen(false)}
                className="flex-1 text-center py-2.5 min-h-[44px] flex items-center justify-center rounded-full bg-[var(--brand-primary)] text-[var(--brand-primary-fg)] text-sm font-bold"
              >
                Get Started
              </Link>
            </div>
          </div>
        )}
      </header>

      <main className="flex-1">{children}</main>

      {/* Structured 12th Section Footer */}
      <footer className="border-t border-[#ECEEF2] bg-white text-[#14171F]">
        <div className="max-w-[1240px] mx-auto px-4 sm:px-6 lg:px-8 py-12 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-8">
          <div className="lg:col-span-2 space-y-3">
            <Link to="/" aria-label="GanacsiPro Home" className="inline-flex items-center">
              <GanacsiProLogo size="md" />
            </Link>
            <p className="text-xs text-slate-600 leading-relaxed max-w-sm">
              Nidaam casri ah oo ganacsiyada u sahlaya maamulka iibka, bakhaarka, daymaha, kharashaadka, shaqaalaha iyo xisaabaadka hal meel.
            </p>
            <div className="inline-flex items-center gap-1.5 text-xs text-slate-500 pt-1">
              <Globe className="w-3.5 h-3.5 text-[var(--brand-primary)]" />
              <span>Africa/Mogadishu · USD · SOS · SLS</span>
            </div>
          </div>

          <div className="space-y-2.5 text-xs">
            <div className="font-heading font-bold text-[#14171F] uppercase tracking-wider text-[11px]">
              Platform
            </div>
            <div className="flex flex-col gap-2 text-slate-600">
              <Link to="/features" className="hover:text-[var(--brand-primary)]">Features</Link>
              <Link to="/solutions" className="hover:text-[var(--brand-primary)]">Solutions</Link>
              <Link to="/pricing" className="hover:text-[var(--brand-primary)]">Pricing</Link>
              <Link to="/how-it-works" className="hover:text-[var(--brand-primary)]">How It Works</Link>
            </div>
          </div>

          <div className="space-y-2.5 text-xs">
            <div className="font-heading font-bold text-[#14171F] uppercase tracking-wider text-[11px]">
              Company &amp; Apps
            </div>
            <div className="flex flex-col gap-2 text-slate-600">
              <Link to="/about" className="hover:text-[var(--brand-primary)]">About Us</Link>
              <Link to="/contact" className="hover:text-[var(--brand-primary)]">Contact</Link>
              <Link to="/faq" className="hover:text-[var(--brand-primary)]">FAQ</Link>
              <Link to="/business/login" className="hover:text-[var(--brand-primary)]">Business Portal</Link>
              <Link to="/mobile" className="hover:text-[var(--brand-primary)]">Mobile App</Link>
              <Link to="/admin/login" className="hover:text-[var(--brand-primary)]">Super Admin</Link>
            </div>
          </div>

          <div className="space-y-2.5 text-xs">
            <div className="font-heading font-bold text-[#14171F] uppercase tracking-wider text-[11px]">
              Legal
            </div>
            <div className="flex flex-col gap-2 text-slate-600">
              <Link to="/terms" className="hover:text-[var(--brand-primary)]">Terms of Service</Link>
              <Link to="/privacy" className="hover:text-[var(--brand-primary)]">Privacy Policy</Link>
              <Link to="/subscription-terms" className="hover:text-[var(--brand-primary)]">Subscription Terms</Link>
              <Link to="/refund-policy" className="hover:text-[var(--brand-primary)]">Refund Policy</Link>
            </div>
          </div>
        </div>

        <div className="border-t border-[#ECEEF2] bg-[#FCFCFD]">
          <div className="max-w-[1240px] mx-auto px-4 sm:px-6 lg:px-8 py-4 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-slate-500">
            <div>© {new Date().getFullYear()} GanacsiPro. All rights reserved.</div>
            <div>Built for Modern Commerce Across Somalia &amp; East Africa</div>
          </div>
        </div>
      </footer>
    </div>
  );
}
