import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  ArrowRight,
  Building2,
  ClipboardCheck,
  Clock,
  CreditCard,
  DollarSign,
  PackageCheck,
  ShieldAlert,
  TrendingUp,
} from 'lucide-react';
import { toast } from 'sonner';
import { adminApi, AuditLogEntry, BusinessApplication, PaymentRecord } from '@/src/lib/platformApi';

export function AdminDashboardPage() {
  const [data, setData] = useState<{
    kpis: {
      totalBusinesses: number;
      activeBusinesses: number;
      pendingApplications: number;
      pendingPayments: number;
      activeSubscriptions: number;
      monthlyRevenue: number;
      expiringSubscriptions: number;
      suspendedBusinesses: number;
    };
    charts: {
      timeline: { label: string; registrations: number; revenue: number; activeBusinesses: number }[];
      planDistribution: { planName: string; subscriptions: number; revenue: number }[];
    };
    recentApplications: BusinessApplication[];
    recentPayments: PaymentRecord[];
    activityFeed: AuditLogEntry[];
  } | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    adminApi
      .dashboard()
      .then(setData)
      .catch((err) => toast.error(err instanceof Error ? err.message : 'Failed to load dashboard'))
      .finally(() => setLoading(false));
  }, []);

  if (loading || !data) {
    return (
      <div className="space-y-6">
        <div className="h-8 w-64 bg-slate-200/70 rounded-lg animate-pulse" />
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {[1, 2, 3, 4, 5, 6, 7, 8].map((i) => (
            <div key={i} className="h-28 rounded-2xl bg-white border border-[#ECEEF2] animate-pulse" />
          ))}
        </div>
      </div>
    );
  }

  const kpiCards = [
    { label: 'Total Businesses', value: data.kpis.totalBusinesses, icon: Building2, accent: false },
    { label: 'Active Businesses', value: data.kpis.activeBusinesses, icon: TrendingUp, accent: false },
    { label: 'Pending Applications', value: data.kpis.pendingApplications, icon: ClipboardCheck, accent: true },
    { label: 'Pending Payments', value: data.kpis.pendingPayments, icon: CreditCard, accent: true },
    { label: 'Active Subscriptions', value: data.kpis.activeSubscriptions, icon: PackageCheck, accent: false },
    {
      label: 'Monthly Revenue',
      value: `$${data.kpis.monthlyRevenue.toLocaleString()}`,
      icon: DollarSign,
      accent: false,
    },
    { label: 'Expiring Subscriptions', value: data.kpis.expiringSubscriptions, icon: Clock, accent: true },
    { label: 'Suspended Businesses', value: data.kpis.suspendedBusinesses, icon: ShieldAlert, accent: false },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-heading text-2xl font-extrabold text-[#14171F]">Super Admin Overview</h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Live metrics computed directly from registered businesses, applications, payments, and subscriptions.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Link
            to="/admin/applications"
            className="px-4 py-2 rounded-full bg-[#FF5A00] hover:bg-[#E54E00] text-white text-xs font-bold inline-flex items-center gap-1.5"
          >
            <span>Review Queue</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>
      </div>

      {/* 8 Live KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {kpiCards.map((k) => {
          const Icon = k.icon;
          return (
            <div key={k.label} className="rounded-2xl border border-[#ECEEF2] bg-white p-5 space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-slate-500">{k.label}</span>
                <span
                  className={`w-8 h-8 rounded-lg flex items-center justify-center ${
                    k.accent ? 'bg-[#FFF1E8] text-[#FF5A00]' : 'bg-[#F7F8FA] text-slate-600'
                  }`}
                >
                  <Icon className="w-4 h-4" />
                </span>
              </div>
              <div className="font-heading text-2xl font-extrabold text-[#14171F] tabular-nums">{k.value}</div>
            </div>
          );
        })}
      </div>

      {/* Charts Grid: Registration & Revenue + Subscriptions & Business Growth */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="rounded-2xl border border-[#ECEEF2] bg-white p-6 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="font-heading text-sm font-bold text-[#14171F]">Registrations &amp; Verified Revenue</h2>
              <p className="text-[11px] text-slate-500">Rolling 30-day backend activity buckets</p>
            </div>
          </div>
          <div className="h-60">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={data.charts.timeline}>
                <CartesianGrid strokeDasharray="3 3" stroke="#ECEEF2" />
                <XAxis dataKey="label" tick={{ fontSize: 11, fill: '#64748B' }} />
                <YAxis tick={{ fontSize: 11, fill: '#64748B' }} />
                <Tooltip />
                <Area type="monotone" dataKey="revenue" name="Revenue ($)" stroke="#FF5A00" fill="#FFE6D6" strokeWidth={2} />
                <Area type="monotone" dataKey="registrations" name="Applications" stroke="#14171F" fill="#E2E8F0" strokeWidth={2} />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="rounded-2xl border border-[#ECEEF2] bg-white p-6 space-y-4">
          <div>
            <h2 className="font-heading text-sm font-bold text-[#14171F]">Subscriptions &amp; Plan Revenue</h2>
            <p className="text-[11px] text-slate-500">Live distribution across Starter, Growth, Professional &amp; Enterprise</p>
          </div>
          <div className="h-60">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data.charts.planDistribution}>
                <CartesianGrid strokeDasharray="3 3" stroke="#ECEEF2" />
                <XAxis dataKey="planName" tick={{ fontSize: 11, fill: '#64748B' }} />
                <YAxis tick={{ fontSize: 11, fill: '#64748B' }} />
                <Tooltip />
                <Bar dataKey="revenue" name="Verified Revenue ($)" fill="#FF5A00" radius={[6, 6, 0, 0]} />
                <Bar dataKey="subscriptions" name="Subscribers" fill="#14171F" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Recent Applications + Recent Payments + Activity Feed */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="rounded-2xl border border-[#ECEEF2] bg-white p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-heading text-sm font-bold text-[#14171F]">Recent Applications</h2>
            <Link to="/admin/applications" className="text-[11px] font-bold text-[#FF5A00] hover:underline">
              View All
            </Link>
          </div>
          <div className="space-y-2.5">
            {data.recentApplications.map((app) => (
              <Link
                key={app.id}
                to={`/admin/applications/${app.id}`}
                className="block rounded-xl border border-[#ECEEF2] bg-[#FCFCFD] hover:border-[#FF5A00]/50 p-3 space-y-1 transition-colors"
              >
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="font-bold text-[#14171F] truncate">{app.businessInfo.businessName || app.id}</span>
                  <span className="font-bold text-[#FF5A00] shrink-0">{app.status}</span>
                </div>
                <div className="text-[11px] text-slate-500">
                  {app.ownerSnapshot.fullName} · {app.subscriptionSelection.planName}
                </div>
              </Link>
            ))}
          </div>
        </div>

        <div className="rounded-2xl border border-[#ECEEF2] bg-white p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-heading text-sm font-bold text-[#14171F]">Recent Payments</h2>
            <Link to="/admin/payments" className="text-[11px] font-bold text-[#FF5A00] hover:underline">
              Verify Queue
            </Link>
          </div>
          <div className="space-y-2.5">
            {data.recentPayments.map((pay) => (
              <Link
                key={pay.id}
                to={`/admin/payments/${pay.id}`}
                className="block rounded-xl border border-[#ECEEF2] bg-[#FCFCFD] hover:border-[#FF5A00]/50 p-3 space-y-1 transition-colors"
              >
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="font-bold text-[#14171F] truncate">{pay.businessName}</span>
                  <span className="font-bold text-[#14171F] tabular-nums">
                    {pay.currency} {pay.amount}
                  </span>
                </div>
                <div className="flex items-center justify-between text-[11px] text-slate-500">
                  <span>
                    {pay.provider} · {pay.referenceNumber}
                  </span>
                  <span className={pay.status === 'Verified' ? 'text-emerald-600 font-bold' : 'text-[#FF5A00] font-bold'}>
                    {pay.status}
                  </span>
                </div>
              </Link>
            ))}
          </div>
        </div>

        <div className="rounded-2xl border border-[#ECEEF2] bg-white p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-heading text-sm font-bold text-[#14171F]">Immutable Activity Feed</h2>
            <Link to="/admin/audit-logs" className="text-[11px] font-bold text-[#FF5A00] hover:underline">
              Audit Logs
            </Link>
          </div>
          <div className="space-y-2.5 max-h-[340px] overflow-y-auto">
            {data.activityFeed.map((log) => (
              <div key={log.id} className="rounded-xl border border-[#ECEEF2] bg-[#FCFCFD] p-3 space-y-1 text-xs">
                <div className="font-semibold text-[#14171F]">{log.summary}</div>
                <div className="text-[11px] text-slate-400">
                  {log.actorName} ({log.actorRole}) · {new Date(log.timestamp).toLocaleString()}
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
