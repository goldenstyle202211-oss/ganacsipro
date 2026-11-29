import React, { useState } from 'react';
import { Link, Navigate } from 'react-router-dom';
import { Lock, ShieldCheck } from 'lucide-react';
import { toast } from 'sonner';
import { useAdminAuth } from '../lib/adminContext';

export function AdminLoginPage() {
  const { admin, loading, needsBootstrap, login, bootstrap } = useAdminAuth();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');

  // First-run Super Admin setup state (shown only if no admin exists yet and ADMIN_PASSCODE is unset)
  const [bootName, setBootName] = useState('');
  const [bootEmail, setBootEmail] = useState('');
  const [bootPhone, setBootPhone] = useState('+252 63 ');
  const [bootPassword, setBootPassword] = useState('');
  const [bootConfirm, setBootConfirm] = useState('');
  const [submitting, setSubmitting] = useState(false);

  if (!loading && admin) {
    return <Navigate to="/admin/dashboard" replace />;
  }

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      await login(email, password);
      toast.success('Signed in to Super Admin Console');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Sign in failed');
    } finally {
      setSubmitting(false);
    }
  };

  const handleBootstrap = async (e: React.FormEvent) => {
    e.preventDefault();
    if (bootPassword.length < 8) {
      toast.error('Password must be at least 8 characters');
      return;
    }
    if (bootPassword !== bootConfirm) {
      toast.error('Passwords do not match');
      return;
    }
    setSubmitting(true);
    try {
      await bootstrap({
        name: bootName,
        email: bootEmail,
        phone: bootPhone,
        password: bootPassword,
      });
      toast.success('Initial Super Admin account created and signed in');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Initialization failed');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#FCFCFD] text-[#14171F] flex flex-col justify-center items-center px-4 py-10">
      <div className="w-full max-w-md space-y-6">
        <div className="text-center space-y-2">
          <Link to="/" className="font-heading text-2xl font-extrabold tracking-tight text-[#14171F]">
            Ganacsi<span className="text-[#FF5A00]">Pro</span>
          </Link>
          <div className="text-xs font-bold uppercase tracking-[0.14em] text-[#FF5A00]">
            SUPER ADMIN PLATFORM
          </div>
          <h1 className="font-heading text-2xl font-extrabold text-[#14171F]">
            {needsBootstrap ? 'Initialize Super Admin Account' : 'Administrator Sign In'}
          </h1>
          <p className="text-xs text-slate-600">
            {needsBootstrap
              ? 'First-run security setup: claim the initial Super Admin role for this workspace.'
              : 'Sign in with your assigned Super Admin, Finance Admin, Reviewer, or Support credentials.'}
          </p>
        </div>

        <div className="rounded-3xl border border-[#ECEEF2] bg-white p-7 shadow-xs">
          {loading ? (
            <div className="py-10 text-center text-xs text-slate-500">Checking platform security state...</div>
          ) : needsBootstrap ? (
            <form onSubmit={handleBootstrap} className="space-y-4">
              <div className="rounded-xl bg-[#FFF6F0] border border-[#FFD6BF] p-3 text-[11px] text-[#9A3700] flex items-start gap-2">
                <ShieldCheck className="w-4 h-4 text-[#FF5A00] shrink-0 mt-0.5" />
                <span>
                  This one-time setup locks immediately once the initial Super Admin is created.
                </span>
              </div>

              <label className="block space-y-1 text-xs font-semibold">
                <span>Full Name *</span>
                <input
                  required
                  value={bootName}
                  onChange={(e) => setBootName(e.target.value)}
                  placeholder="Super Administrator"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-[#ECEEF2] bg-[#FCFCFD] text-sm"
                />
              </label>
              <label className="block space-y-1 text-xs font-semibold">
                <span>Admin Email *</span>
                <input
                  required
                  type="email"
                  value={bootEmail}
                  onChange={(e) => setBootEmail(e.target.value)}
                  placeholder="admin@ganacsipro.com"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-[#ECEEF2] bg-[#FCFCFD] text-sm"
                />
              </label>
              <label className="block space-y-1 text-xs font-semibold">
                <span>Phone</span>
                <input
                  value={bootPhone}
                  onChange={(e) => setBootPhone(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-[#ECEEF2] bg-[#FCFCFD] text-sm"
                />
              </label>
              <label className="block space-y-1 text-xs font-semibold">
                <span>Password * (min 8 chars)</span>
                <input
                  required
                  type="password"
                  minLength={8}
                  value={bootPassword}
                  onChange={(e) => setBootPassword(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-[#ECEEF2] bg-[#FCFCFD] text-sm"
                />
              </label>
              <label className="block space-y-1 text-xs font-semibold">
                <span>Confirm Password *</span>
                <input
                  required
                  type="password"
                  minLength={8}
                  value={bootConfirm}
                  onChange={(e) => setBootConfirm(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-[#ECEEF2] bg-[#FCFCFD] text-sm"
                />
              </label>

              <button
                type="submit"
                disabled={submitting}
                className="w-full py-3 rounded-full bg-[#FF5A00] hover:bg-[#E54E00] disabled:opacity-50 text-white text-xs font-bold cursor-pointer"
              >
                {submitting ? 'Initializing...' : 'Claim Super Admin & Enter Dashboard'}
              </button>
            </form>
          ) : (
            <form onSubmit={handleLogin} className="space-y-4">
              <label className="block space-y-1 text-xs font-semibold">
                <span>Admin Email *</span>
                <input
                  required
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="admin@ganacsipro.com"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-[#ECEEF2] bg-[#FCFCFD] text-sm"
                />
              </label>
              <label className="block space-y-1 text-xs font-semibold">
                <span>Password *</span>
                <input
                  required
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter admin password"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-[#ECEEF2] bg-[#FCFCFD] text-sm"
                />
              </label>
              <button
                type="submit"
                disabled={submitting}
                className="w-full py-3 rounded-full bg-[#FF5A00] hover:bg-[#E54E00] disabled:opacity-50 text-white text-xs font-bold inline-flex items-center justify-center gap-2 cursor-pointer"
              >
                <Lock className="w-3.5 h-3.5" />
                <span>{submitting ? 'Signing in...' : 'Sign In to Admin Console'}</span>
              </button>
            </form>
          )}
        </div>

        <div className="text-center text-xs text-slate-500">
          <Link to="/" className="hover:text-[#FF5A00]">
            ← Return to GanacsiPro Website
          </Link>
        </div>
      </div>
    </div>
  );
}
