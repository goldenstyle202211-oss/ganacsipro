import React, { useEffect, useState } from 'react';
import { Download, Send } from 'lucide-react';
import { toast } from 'sonner';
import {
  adminApi,
  AuditLogEntry,
  ContactInquiry,
  PlatformNotification,
  PlatformSettings,
  SubscriptionRecord,
  SupportTicketRecord,
} from '@/src/lib/platformApi';

export function AdminSupportPage() {
  const [tickets, setTickets] = useState<SupportTicketRecord[]>([]);
  const [inquiries, setInquiries] = useState<ContactInquiry[]>([]);
  const [admins, setAdmins] = useState<{ id: string; name: string; roleName: string }[]>([]);
  const [selected, setSelected] = useState<SupportTicketRecord | null>(null);
  const [replyText, setReplyText] = useState('');

  const load = () => {
    adminApi
      .listSupport()
      .then((res) => {
        setTickets(res.tickets);
        setInquiries(res.inquiries);
        setAdmins(res.admins);
        if (!selected && res.tickets[0]) setSelected(res.tickets[0]);
      })
      .catch((err) => toast.error(err instanceof Error ? err.message : 'Failed to load support desk'));
  };

  useEffect(() => {
    load();
  }, []);

  const sendReply = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selected) return;
    try {
      const res = await adminApi.replyTicket(selected.id, { message: replyText });
      setSelected(res.ticket);
      setTickets((prev) => prev.map((t) => (t.id === res.ticket.id ? res.ticket : t)));
      setReplyText('');
      toast.success('Reply sent');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Reply failed');
    }
  };

  const updateStatus = async (status: string) => {
    if (!selected) return;
    try {
      const res = await adminApi.updateTicket(selected.id, { status });
      setSelected(res.ticket);
      setTickets((prev) => prev.map((t) => (t.id === res.ticket.id ? res.ticket : t)));
      toast.success(`Ticket marked ${status}`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Update failed');
    }
  };

  const assignAdmin = async (assignedToId: string) => {
    if (!selected || !assignedToId) return;
    try {
      const res = await adminApi.updateTicket(selected.id, { assignedToId });
      setSelected(res.ticket);
      setTickets((prev) => prev.map((t) => (t.id === res.ticket.id ? res.ticket : t)));
      toast.success('Ticket assigned');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Assign failed');
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-heading text-2xl font-extrabold text-[#14171F]">Support &amp; Tickets</h1>
        <p className="text-xs text-slate-500 mt-0.5">
          Respond to merchant tickets and public contact inquiries.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-[340px_1fr] gap-6 items-start">
        <div className="space-y-3">
          {tickets.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setSelected(t)}
              className={`w-full text-left rounded-2xl border p-4 space-y-1 cursor-pointer ${
                selected?.id === t.id ? 'border-[#FF5A00] bg-[#FFF8F4]' : 'border-[#ECEEF2] bg-white'
              }`}
            >
              <div className="flex justify-between text-xs font-bold">
                <span>{t.id}</span>
                <span className="text-[#FF5A00]">{t.status}</span>
              </div>
              <div className="font-heading text-sm font-bold text-[#14171F]">{t.subject}</div>
              <div className="text-[11px] text-slate-500">{t.businessName} · {t.priority}</div>
            </button>
          ))}
        </div>

        {selected && (
          <div className="rounded-2xl border border-[#ECEEF2] bg-white p-6 space-y-4 text-xs">
            <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-[#ECEEF2]">
              <div>
                <h2 className="font-heading text-lg font-extrabold text-[#14171F]">{selected.subject}</h2>
                <div className="text-slate-500">{selected.requesterName} ({selected.requesterEmail})</div>
              </div>
              <div className="flex flex-wrap gap-2">
                <select
                  value={selected.assignedToId || ''}
                  onChange={(e) => assignAdmin(e.target.value)}
                  className="px-3 py-1.5 rounded-full border border-[#ECEEF2] bg-[#FCFCFD]"
                >
                  <option value="">Assign admin...</option>
                  {admins.map((a) => (
                    <option key={a.id} value={a.id}>{a.name}</option>
                  ))}
                </select>
                {(['Open', 'In Progress', 'Waiting', 'Resolved', 'Closed'] as const).map((st) => (
                  <button
                    key={st}
                    type="button"
                    onClick={() => updateStatus(st)}
                    className={`px-3 py-1.5 rounded-full font-bold cursor-pointer ${
                      selected.status === st ? 'bg-[#FF5A00] text-white' : 'border border-[#ECEEF2]'
                    }`}
                  >
                    {st}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-2.5 max-h-72 overflow-y-auto">
              {selected.replies.map((r) => (
                <div
                  key={r.id}
                  className={`rounded-xl p-3.5 ${
                    r.senderType === 'admin' ? 'bg-[#FFF5EE] border border-[#FFD6BF]' : 'bg-[#FCFCFD] border border-[#ECEEF2]'
                  }`}
                >
                  <div className="flex justify-between font-bold">
                    <span>{r.senderName}</span>
                    <span className="text-slate-400">{new Date(r.createdAt).toLocaleString()}</span>
                  </div>
                  <p className="mt-1 text-slate-700">{r.message}</p>
                </div>
              ))}
            </div>

            <form onSubmit={sendReply} className="flex gap-2 pt-2">
              <input
                required
                value={replyText}
                onChange={(e) => setReplyText(e.target.value)}
                placeholder="Write support reply..."
                className="flex-1 px-3.5 py-2.5 rounded-xl border border-[#ECEEF2] bg-[#FCFCFD]"
              />
              <button type="submit" className="px-5 py-2.5 rounded-full bg-[#FF5A00] text-white font-bold inline-flex items-center gap-1.5 cursor-pointer">
                <Send className="w-3.5 h-3.5" /> Reply
              </button>
            </form>
          </div>
        )}
      </div>

      {inquiries.length > 0 && (
        <div className="rounded-2xl border border-[#ECEEF2] bg-white p-6 space-y-3">
          <h2 className="font-heading text-sm font-bold text-[#14171F]">Website Contact Inquiries</h2>
          <div className="space-y-2 text-xs">
            {inquiries.map((inq) => (
              <div key={inq.id} className="rounded-xl border border-[#ECEEF2] bg-[#FCFCFD] p-3.5">
                <div className="flex justify-between font-bold">
                  <span>{inq.name} ({inq.email}) · {inq.topic}</span>
                  <span className="text-slate-400">{new Date(inq.createdAt).toLocaleString()}</span>
                </div>
                <p className="text-slate-600 mt-1">{inq.message}</p>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

export function AdminNotificationsPage() {
  const [notifications, setNotifications] = useState<PlatformNotification[]>([]);
  const [title, setTitle] = useState('');
  const [message, setMessage] = useState('');
  const [channel, setChannel] = useState('in_app');
  const [audience, setAudience] = useState('broadcast');

  const load = () => {
    adminApi
      .listNotifications()
      .then((res) => setNotifications(res.notifications))
      .catch((err) => toast.error(err instanceof Error ? err.message : 'Failed to load notifications'));
  };

  useEffect(() => {
    load();
  }, []);

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await adminApi.sendNotification({ title, message, channel, audience });
      toast.success('Notification dispatched');
      setTitle('');
      setMessage('');
      load();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Dispatch failed');
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-heading text-2xl font-extrabold text-[#14171F]">Notifications</h1>
        <p className="text-xs text-slate-500 mt-0.5">Dispatch platform announcements and monitor system alerts.</p>
      </div>

      <form onSubmit={handleSend} className="rounded-2xl border border-[#ECEEF2] bg-white p-6 grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
        <input required value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Notification Title *" className="px-3.5 py-2.5 rounded-xl border border-[#ECEEF2] bg-[#FCFCFD]" />
        <div className="grid grid-cols-2 gap-2">
          <select value={channel} onChange={(e) => setChannel(e.target.value)} className="px-3 py-2.5 rounded-xl border border-[#ECEEF2] bg-[#FCFCFD]">
            <option value="in_app">In-App</option>
            <option value="email">Email</option>
            <option value="sms">SMS</option>
          </select>
          <select value={audience} onChange={(e) => setAudience(e.target.value)} className="px-3 py-2.5 rounded-xl border border-[#ECEEF2] bg-[#FCFCFD]">
            <option value="broadcast">All Owners</option>
            <option value="admin">Admin Team</option>
          </select>
        </div>
        <textarea required rows={2} value={message} onChange={(e) => setMessage(e.target.value)} placeholder="Announcement message..." className="sm:col-span-2 px-3.5 py-2.5 rounded-xl border border-[#ECEEF2] bg-[#FCFCFD]" />
        <div>
          <button type="submit" className="px-5 py-2.5 rounded-full bg-[#FF5A00] text-white font-bold cursor-pointer">
            Send Notification
          </button>
        </div>
      </form>

      <div className="space-y-2.5">
        {notifications.map((n) => (
          <div key={n.id} className="rounded-2xl border border-[#ECEEF2] bg-white p-4 text-xs flex justify-between gap-4">
            <div>
              <div className="font-bold text-[#14171F]">{n.title}</div>
              <div className="text-slate-600 mt-0.5">{n.message}</div>
              <div className="text-[11px] text-slate-400 mt-1">{n.audience} · {n.channel} · By {n.createdBy}</div>
            </div>
            <span className="text-[11px] text-slate-400 shrink-0">{new Date(n.createdAt).toLocaleString()}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

export function AdminReportsPage() {
  const [reports, setReports] = useState<{
    summary: {
      totalApplications: number;
      activatedBusinesses: number;
      verifiedRevenue: number;
      failedOrRejectedPayments: number;
      cancelledOrExpiredSubscriptions: number;
      activeSubscriptions: number;
    };
    planBreakdown: { planName: string; subscribers: number; revenue: number }[];
    byCountry: { name: string; count: number }[];
    byCategory: { name: string; count: number }[];
    byCity: { name: string; count: number }[];
    expiringSoon: SubscriptionRecord[];
  } | null>(null);

  useEffect(() => {
    adminApi
      .getReports()
      .then(setReports)
      .catch((err) => toast.error(err instanceof Error ? err.message : 'Failed to load reports'));
  }, []);

  const exportCsv = () => {
    if (!reports) return;
    const rows = [
      ['Metric', 'Value'],
      ['Total Applications', String(reports.summary.totalApplications)],
      ['Activated Businesses', String(reports.summary.activatedBusinesses)],
      ['Verified Revenue (USD)', String(reports.summary.verifiedRevenue)],
      ['Active Subscriptions', String(reports.summary.activeSubscriptions)],
      ['Failed/Rejected Payments', String(reports.summary.failedOrRejectedPayments)],
      ['Cancelled/Expired Subs', String(reports.summary.cancelledOrExpiredSubscriptions)],
      ...reports.planBreakdown.map((p) => [`Plan: ${p.planName}`, `${p.subscribers} subs / $${p.revenue}`]),
    ];
    const csv = rows.map((r) => r.map((v) => `"${v.replace(/"/g, '""')}"`).join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `ganacsipro-platform-report-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    toast.success('CSV report exported');
  };

  if (!reports) return <div className="py-12 text-center text-xs text-slate-400">Loading analytics...</div>;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-heading text-2xl font-extrabold text-[#14171F]">Reports &amp; Analytics</h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Live platform conversion, revenue, plan distribution, regional geography, and renewal risk.
          </p>
        </div>
        <button
          type="button"
          onClick={exportCsv}
          className="px-4 py-2 rounded-full bg-[#14171F] text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
        >
          <Download className="w-3.5 h-3.5" /> Export CSV
        </button>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-3 gap-4 text-xs">
        {[
          ['Total Registrations', reports.summary.totalApplications],
          ['Activated Businesses', reports.summary.activatedBusinesses],
          ['Verified Revenue', `$${reports.summary.verifiedRevenue.toLocaleString()}`],
          ['Active Subscriptions', reports.summary.activeSubscriptions],
          ['Failed / Rejected Payments', reports.summary.failedOrRejectedPayments],
          ['Churn / Expired Subs', reports.summary.cancelledOrExpiredSubscriptions],
        ].map(([label, val]) => (
          <div key={String(label)} className="rounded-2xl border border-[#ECEEF2] bg-white p-5">
            <div className="text-slate-500">{label}</div>
            <div className="font-heading text-2xl font-extrabold text-[#14171F] tabular-nums mt-1">{val}</div>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-5 text-xs">
        <div className="rounded-2xl border border-[#ECEEF2] bg-white p-5 space-y-2.5">
          <div className="font-heading text-sm font-bold">By Plan</div>
          {reports.planBreakdown.map((p) => (
            <div key={p.planName} className="flex justify-between py-1 border-b border-[#F4F5F7]">
              <span className="font-semibold">{p.planName}</span>
              <span className="tabular-nums">{p.subscribers} subs · ${p.revenue}</span>
            </div>
          ))}
        </div>
        <div className="rounded-2xl border border-[#ECEEF2] bg-white p-5 space-y-2.5">
          <div className="font-heading text-sm font-bold">By Country &amp; City</div>
          {reports.byCountry.map((c) => (
            <div key={c.name} className="flex justify-between py-1 border-b border-[#F4F5F7]">
              <span>{c.name}</span>
              <span className="font-bold tabular-nums">{c.count}</span>
            </div>
          ))}
          {reports.byCity.map((c) => (
            <div key={c.name} className="flex justify-between py-1 text-slate-500">
              <span>City: {c.name}</span>
              <span className="tabular-nums">{c.count}</span>
            </div>
          ))}
        </div>
        <div className="rounded-2xl border border-[#ECEEF2] bg-white p-5 space-y-2.5">
          <div className="font-heading text-sm font-bold">By Category</div>
          {reports.byCategory.map((c) => (
            <div key={c.name} className="flex justify-between py-1 border-b border-[#F4F5F7]">
              <span>{c.name}</span>
              <span className="font-bold tabular-nums">{c.count}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

export function AdminAuditLogsPage() {
  const [logs, setLogs] = useState<AuditLogEntry[]>([]);
  const [entityType, setEntityType] = useState('all');
  const [search, setSearch] = useState('');

  useEffect(() => {
    adminApi
      .listAuditLogs({ entityType, search })
      .then((res) => setLogs(res.auditLogs))
      .catch((err) => toast.error(err instanceof Error ? err.message : 'Failed to load audit logs'));
  }, [entityType, search]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-heading text-2xl font-extrabold text-[#14171F]">Immutable Audit Logs</h1>
        <p className="text-xs text-slate-500 mt-0.5">
          Tamper-protected administrative, approval, verification, and security logs (read-only).
        </p>
      </div>

      <div className="rounded-2xl border border-[#ECEEF2] bg-white p-4 grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
        <input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search actor, action, entity ID, summary..."
          className="sm:col-span-2 px-3.5 py-2 rounded-xl border border-[#ECEEF2] bg-[#FCFCFD]"
        />
        <select
          value={entityType}
          onChange={(e) => setEntityType(e.target.value)}
          className="px-3 py-2 rounded-xl border border-[#ECEEF2] bg-[#FCFCFD]"
        >
          <option value="all">All Entities</option>
          {['application', 'payment', 'business', 'subscription', 'plan', 'admin_user', 'role', 'support', 'settings', 'auth'].map((e) => (
            <option key={e} value={e}>{e}</option>
          ))}
        </select>
      </div>

      <div className="rounded-2xl border border-[#ECEEF2] bg-white overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead className="bg-[#FCFCFD] border-b border-[#ECEEF2] text-slate-500">
            <tr>
              <th className="px-4 py-3 font-semibold">Timestamp</th>
              <th className="px-4 py-3 font-semibold">Actor</th>
              <th className="px-4 py-3 font-semibold">Action</th>
              <th className="px-4 py-3 font-semibold">Entity</th>
              <th className="px-4 py-3 font-semibold">Summary</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#F2F4F7]">
            {logs.map((l) => (
              <tr key={l.id}>
                <td className="px-4 py-3 tabular-nums text-slate-500 whitespace-nowrap">{new Date(l.timestamp).toLocaleString()}</td>
                <td className="px-4 py-3 font-semibold">{l.actorName} <span className="text-slate-400">({l.actorRole})</span></td>
                <td className="px-4 py-3 font-mono font-bold text-[#FF5A00]">{l.action}</td>
                <td className="px-4 py-3 font-mono">{l.entityType}:{l.entityId}</td>
                <td className="px-4 py-3">{l.summary}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

const SETTINGS_SECTIONS = [
  'Platform Settings',
  'Registration Settings',
  'Payment Provider Settings',
  'Subscription Rules',
  'Notification Rules',
  'Email Templates',
  'SMS Settings',
  'Security Settings',
  'Roles and Permissions',
  'Languages',
  'Currencies',
  'Localization',
  'System Configuration',
] as const;

export function AdminSettingsPage() {
  const [settings, setSettings] = useState<PlatformSettings | null>(null);
  const [section, setSection] = useState<(typeof SETTINGS_SECTIONS)[number]>('Platform Settings');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    adminApi
      .getSettings()
      .then((res) => setSettings(res.settings))
      .catch((err) => toast.error(err instanceof Error ? err.message : 'Failed to load settings'));
  }, []);

  const savePatch = async (patch: Partial<PlatformSettings>) => {
    setSaving(true);
    try {
      const res = await adminApi.updateSettings(patch);
      setSettings(res.settings);
      toast.success('Platform settings saved');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to save settings');
    } finally {
      setSaving(false);
    }
  };

  if (!settings) return <div className="py-12 text-center text-xs text-slate-400">Loading settings...</div>;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-heading text-2xl font-extrabold text-[#14171F]">Super Admin Settings</h1>
        <p className="text-xs text-slate-500 mt-0.5">
          Configure platform localization (Somali/English, USD/SOS/SLS, Africa/Mogadishu), payment providers, security, and rules.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-[260px_1fr] gap-6 items-start">
        <div className="rounded-2xl border border-[#ECEEF2] bg-white p-2 space-y-1">
          {SETTINGS_SECTIONS.map((s) => (
            <button
              key={s}
              type="button"
              onClick={() => setSection(s)}
              className={`w-full text-left px-3.5 py-2.5 rounded-xl text-xs font-semibold cursor-pointer ${
                section === s ? 'bg-[#FF5A00] text-white' : 'text-slate-600 hover:bg-[#FFF5EE]'
              }`}
            >
              {s}
            </button>
          ))}
        </div>

        <div className="rounded-2xl border border-[#ECEEF2] bg-white p-6 text-xs space-y-4">
          <h2 className="font-heading text-lg font-extrabold text-[#14171F]">{section}</h2>

          {section === 'Platform Settings' && (
            <div className="space-y-3">
              <label className="block space-y-1 font-semibold">
                <span>Brand Name</span>
                <input
                  value={settings.platform.brandName}
                  onChange={(e) => setSettings({ ...settings, platform: { ...settings.platform, brandName: e.target.value } })}
                  className="w-full px-3 py-2 rounded-xl border border-[#ECEEF2] bg-[#FCFCFD]"
                />
              </label>
              <label className="block space-y-1 font-semibold">
                <span>Support Email</span>
                <input
                  value={settings.platform.supportEmail}
                  onChange={(e) => setSettings({ ...settings, platform: { ...settings.platform, supportEmail: e.target.value } })}
                  className="w-full px-3 py-2 rounded-xl border border-[#ECEEF2] bg-[#FCFCFD]"
                />
              </label>
              <label className="block space-y-1 font-semibold">
                <span>Support Phone</span>
                <input
                  value={settings.platform.supportPhone}
                  onChange={(e) => setSettings({ ...settings, platform: { ...settings.platform, supportPhone: e.target.value } })}
                  className="w-full px-3 py-2 rounded-xl border border-[#ECEEF2] bg-[#FCFCFD]"
                />
              </label>
              <button type="button" disabled={saving} onClick={() => savePatch({ platform: settings.platform })} className="px-5 py-2.5 rounded-full bg-[#FF5A00] text-white font-bold cursor-pointer">
                Save Platform Settings
              </button>
            </div>
          )}

          {section === 'Registration Settings' && (
            <div className="space-y-3">
              <label className="flex items-center gap-2 font-semibold">
                <input type="checkbox" checked={settings.registration.allowDraftSave} onChange={(e) => setSettings({ ...settings, registration: { ...settings.registration, allowDraftSave: e.target.checked } })} className="accent-[#FF5A00]" />
                <span>Allow Owners to Save Draft &amp; Continue Later</span>
              </label>
              <button type="button" disabled={saving} onClick={() => savePatch({ registration: settings.registration })} className="px-5 py-2.5 rounded-full bg-[#FF5A00] text-white font-bold cursor-pointer">
                Save Registration Settings
              </button>
            </div>
          )}

          {section === 'Payment Provider Settings' && (
            <div className="space-y-4">
              <label className="block space-y-1 font-semibold">
                <span>ZAAD Merchant USSD / Instructions</span>
                <input
                  value={settings.payments.zaad.merchantNumber}
                  onChange={(e) =>
                    setSettings({
                      ...settings,
                      payments: { ...settings.payments, zaad: { ...settings.payments.zaad, merchantNumber: e.target.value } },
                    })
                  }
                  className="w-full px-3 py-2 rounded-xl border border-[#ECEEF2] bg-[#FCFCFD]"
                />
              </label>
              <label className="block space-y-1 font-semibold">
                <span>eDahab Merchant USSD / Instructions</span>
                <input
                  value={settings.payments.edahab.merchantNumber}
                  onChange={(e) =>
                    setSettings({
                      ...settings,
                      payments: { ...settings.payments, edahab: { ...settings.payments.edahab, merchantNumber: e.target.value } },
                    })
                  }
                  className="w-full px-3 py-2 rounded-xl border border-[#ECEEF2] bg-[#FCFCFD]"
                />
              </label>
              <label className="block space-y-1 font-semibold">
                <span>Bank Transfer Account Number</span>
                <input
                  value={settings.payments.bankTransfer.accountNumber}
                  onChange={(e) =>
                    setSettings({
                      ...settings,
                      payments: {
                        ...settings.payments,
                        bankTransfer: { ...settings.payments.bankTransfer, accountNumber: e.target.value },
                      },
                    })
                  }
                  className="w-full px-3 py-2 rounded-xl border border-[#ECEEF2] bg-[#FCFCFD]"
                />
              </label>
              <button type="button" disabled={saving} onClick={() => savePatch({ payments: settings.payments })} className="px-5 py-2.5 rounded-full bg-[#FF5A00] text-white font-bold cursor-pointer">
                Save Payment Providers
              </button>
            </div>
          )}

          {section === 'Subscription Rules' && (
            <div className="space-y-3">
              <label className="block space-y-1 font-semibold">
                <span>Grace Period Days</span>
                <input type="number" value={settings.subscriptions.gracePeriodDays} onChange={(e) => setSettings({ ...settings, subscriptions: { ...settings.subscriptions, gracePeriodDays: Number(e.target.value) } })} className="w-full px-3 py-2 rounded-xl border border-[#ECEEF2] bg-[#FCFCFD]" />
              </label>
              <label className="block space-y-1 font-semibold">
                <span>Expiry Reminder Days Before Renewal</span>
                <input type="number" value={settings.subscriptions.expiryReminderDaysBefore} onChange={(e) => setSettings({ ...settings, subscriptions: { ...settings.subscriptions, expiryReminderDaysBefore: Number(e.target.value) } })} className="w-full px-3 py-2 rounded-xl border border-[#ECEEF2] bg-[#FCFCFD]" />
              </label>
              <button type="button" disabled={saving} onClick={() => savePatch({ subscriptions: settings.subscriptions })} className="px-5 py-2.5 rounded-full bg-[#FF5A00] text-white font-bold cursor-pointer">
                Save Subscription Rules
              </button>
            </div>
          )}

          {section === 'Notification Rules' && (
            <div className="space-y-3">
              <label className="flex items-center gap-2 font-semibold">
                <input type="checkbox" checked={settings.notifications.notifyOnNewApplication} onChange={(e) => setSettings({ ...settings, notifications: { ...settings.notifications, notifyOnNewApplication: e.target.checked } })} className="accent-[#FF5A00]" />
                <span>Notify Admins on New Business Application</span>
              </label>
              <label className="flex items-center gap-2 font-semibold">
                <input type="checkbox" checked={settings.notifications.notifyOnPaymentSubmitted} onChange={(e) => setSettings({ ...settings, notifications: { ...settings.notifications, notifyOnPaymentSubmitted: e.target.checked } })} className="accent-[#FF5A00]" />
                <span>Notify Finance on Payment Proof Submission</span>
              </label>
              <button type="button" disabled={saving} onClick={() => savePatch({ notifications: settings.notifications })} className="px-5 py-2.5 rounded-full bg-[#FF5A00] text-white font-bold cursor-pointer">
                Save Notification Rules
              </button>
            </div>
          )}

          {section === 'Email Templates' && (
            <div className="space-y-3">
              <label className="block space-y-1 font-semibold">
                <span>Verification Subject</span>
                <input value={settings.emailTemplates.verificationSubject} onChange={(e) => setSettings({ ...settings, emailTemplates: { ...settings.emailTemplates, verificationSubject: e.target.value } })} className="w-full px-3 py-2 rounded-xl border border-[#ECEEF2] bg-[#FCFCFD]" />
              </label>
              <label className="block space-y-1 font-semibold">
                <span>Approval Subject</span>
                <input value={settings.emailTemplates.approvalSubject} onChange={(e) => setSettings({ ...settings, emailTemplates: { ...settings.emailTemplates, approvalSubject: e.target.value } })} className="w-full px-3 py-2 rounded-xl border border-[#ECEEF2] bg-[#FCFCFD]" />
              </label>
              <button type="button" disabled={saving} onClick={() => savePatch({ emailTemplates: settings.emailTemplates })} className="px-5 py-2.5 rounded-full bg-[#FF5A00] text-white font-bold cursor-pointer">
                Save Email Templates
              </button>
            </div>
          )}

          {section === 'SMS Settings' && (
            <div className="space-y-3">
              <label className="block space-y-1 font-semibold">
                <span>SMS Sender ID</span>
                <input value={settings.smsSettings.senderId} onChange={(e) => setSettings({ ...settings, smsSettings: { ...settings.smsSettings, senderId: e.target.value } })} className="w-full px-3 py-2 rounded-xl border border-[#ECEEF2] bg-[#FCFCFD]" />
              </label>
              <label className="block space-y-1 font-semibold">
                <span>OTP SMS Template</span>
                <input value={settings.smsSettings.otpTemplate} onChange={(e) => setSettings({ ...settings, smsSettings: { ...settings.smsSettings, otpTemplate: e.target.value } })} className="w-full px-3 py-2 rounded-xl border border-[#ECEEF2] bg-[#FCFCFD]" />
              </label>
              <button type="button" disabled={saving} onClick={() => savePatch({ smsSettings: settings.smsSettings })} className="px-5 py-2.5 rounded-full bg-[#FF5A00] text-white font-bold cursor-pointer">
                Save SMS Settings
              </button>
            </div>
          )}

          {section === 'Security Settings' && (
            <div className="space-y-3">
              <label className="block space-y-1 font-semibold">
                <span>OTP Expiry (Minutes)</span>
                <input type="number" value={settings.securitySettings.otpExpiryMinutes} onChange={(e) => setSettings({ ...settings, securitySettings: { ...settings.securitySettings, otpExpiryMinutes: Number(e.target.value) } })} className="w-full px-3 py-2 rounded-xl border border-[#ECEEF2] bg-[#FCFCFD]" />
              </label>
              <label className="block space-y-1 font-semibold">
                <span>Max OTP Attempts</span>
                <input type="number" value={settings.securitySettings.otpMaxAttempts} onChange={(e) => setSettings({ ...settings, securitySettings: { ...settings.securitySettings, otpMaxAttempts: Number(e.target.value) } })} className="w-full px-3 py-2 rounded-xl border border-[#ECEEF2] bg-[#FCFCFD]" />
              </label>
              <button type="button" disabled={saving} onClick={() => savePatch({ securitySettings: settings.securitySettings })} className="px-5 py-2.5 rounded-full bg-[#FF5A00] text-white font-bold cursor-pointer">
                Save Security Settings
              </button>
            </div>
          )}

          {section === 'Roles and Permissions' && (
            <div className="space-y-3">
              <p className="text-slate-600">{settings.rolesAndPermissionsNote}</p>
              <a href="/admin/roles" className="inline-block px-4 py-2 rounded-full bg-[#FF5A00] text-white font-bold">
                Open Roles &amp; Permissions Matrix →
              </a>
            </div>
          )}

          {section === 'Languages' && (
            <div className="space-y-3">
              <label className="block space-y-1 font-semibold">
                <span>Default Platform Language</span>
                <select
                  value={settings.languages.defaultLanguage}
                  onChange={(e) =>
                    setSettings({ ...settings, languages: { ...settings.languages, defaultLanguage: e.target.value as 'so' | 'en' } })
                  }
                  className="w-full px-3 py-2 rounded-xl border border-[#ECEEF2] bg-[#FCFCFD]"
                >
                  <option value="so">Somali (so)</option>
                  <option value="en">English (en)</option>
                </select>
              </label>
              <button type="button" disabled={saving} onClick={() => savePatch({ languages: settings.languages })} className="px-5 py-2.5 rounded-full bg-[#FF5A00] text-white font-bold cursor-pointer">
                Save Languages
              </button>
            </div>
          )}

          {section === 'Currencies' && (
            <div className="space-y-3">
              {settings.currencies.items.map((cur, idx) => (
                <div key={cur.code} className="grid grid-cols-3 gap-2 items-center rounded-xl border border-[#ECEEF2] p-3">
                  <div className="font-bold">{cur.code} — {cur.name}</div>
                  <input
                    type="number"
                    value={cur.rateToUsd}
                    onChange={(e) => {
                      const next = [...settings.currencies.items];
                      next[idx] = { ...cur, rateToUsd: Number(e.target.value) };
                      setSettings({ ...settings, currencies: { ...settings.currencies, items: next } });
                    }}
                    className="px-2.5 py-1.5 rounded-lg border border-[#ECEEF2]"
                  />
                  <label className="flex items-center gap-2 justify-end font-semibold">
                    <input
                      type="checkbox"
                      checked={cur.enabled}
                      onChange={(e) => {
                        const next = [...settings.currencies.items];
                        next[idx] = { ...cur, enabled: e.target.checked };
                        setSettings({ ...settings, currencies: { ...settings.currencies, items: next } });
                      }}
                      className="accent-[#FF5A00]"
                    />
                    <span>Enabled</span>
                  </label>
                </div>
              ))}
              <button type="button" disabled={saving} onClick={() => savePatch({ currencies: settings.currencies })} className="px-5 py-2.5 rounded-full bg-[#FF5A00] text-white font-bold cursor-pointer">
                Save Currencies (USD / SOS / SLS)
              </button>
            </div>
          )}

          {section === 'Localization' && (
            <div className="space-y-3">
              <label className="block space-y-1 font-semibold">
                <span>Default Timezone</span>
                <input
                  value={settings.localization.defaultTimezone}
                  onChange={(e) => setSettings({ ...settings, localization: { ...settings.localization, defaultTimezone: e.target.value } })}
                  className="w-full px-3 py-2 rounded-xl border border-[#ECEEF2] bg-[#FCFCFD]"
                />
              </label>
              <label className="block space-y-1 font-semibold">
                <span>Default Country</span>
                <input
                  value={settings.localization.defaultCountry}
                  onChange={(e) => setSettings({ ...settings, localization: { ...settings.localization, defaultCountry: e.target.value } })}
                  className="w-full px-3 py-2 rounded-xl border border-[#ECEEF2] bg-[#FCFCFD]"
                />
              </label>
              <button type="button" disabled={saving} onClick={() => savePatch({ localization: settings.localization })} className="px-5 py-2.5 rounded-full bg-[#FF5A00] text-white font-bold cursor-pointer">
                Save Localization
              </button>
            </div>
          )}

          {section === 'System Configuration' && (
            <div className="space-y-3">
              <label className="block space-y-1 font-semibold">
                <span>Max Upload Size (MB)</span>
                <input type="number" value={settings.systemConfig.maxUploadSizeMb} onChange={(e) => setSettings({ ...settings, systemConfig: { ...settings.systemConfig, maxUploadSizeMb: Number(e.target.value) } })} className="w-full px-3 py-2 rounded-xl border border-[#ECEEF2] bg-[#FCFCFD]" />
              </label>
              <label className="block space-y-1 font-semibold">
                <span>Audit Retention Days</span>
                <input type="number" value={settings.systemConfig.auditRetentionDays} onChange={(e) => setSettings({ ...settings, systemConfig: { ...settings.systemConfig, auditRetentionDays: Number(e.target.value) } })} className="w-full px-3 py-2 rounded-xl border border-[#ECEEF2] bg-[#FCFCFD]" />
              </label>
              <button type="button" disabled={saving} onClick={() => savePatch({ systemConfig: settings.systemConfig })} className="px-5 py-2.5 rounded-full bg-[#FF5A00] text-white font-bold cursor-pointer">
                Save System Config
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
