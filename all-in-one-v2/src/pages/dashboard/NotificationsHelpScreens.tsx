import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Bell, Calendar, CheckCheck, ChevronDown, ChevronRight, HelpCircle, MessageCircle, Package, Phone, ReceiptText, Settings, Wallet } from 'lucide-react';
import { toast } from 'sonner';
import { AppShell } from '@/src/components/layout/AppShell';
import { Card, EmptyState, IconBubble, PageHeader, Segmented } from '@/src/components/ui-kit';
import { useAppStore } from '@/src/store/AppStore';
import { timeAgo } from '@/src/lib/format';
import { scopeStateToBranch } from '@/src/lib/branchFilter';

export function NotificationsScreen() {
  const navigate = useNavigate();
  const { state, markNotificationRead, markAllNotificationsRead } = useAppStore();
  const { scopedState } = scopeStateToBranch(state);
  const [tab, setTab] = useState<'all' | 'unread'>('all');

  const items = scopedState.notifications.filter((n) => (tab === 'unread' ? !n.read : true));

  return (
    <AppShell>
      <div className="px-4 pt-3 space-y-4">
        <PageHeader
          title="Notifications"
          subtitle={`${scopedState.notifications.filter((n) => !n.read).length} unread`}
          backTo={-1}
          right={
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => {
                  markAllNotificationsRead();
                  toast.success('All notifications marked read');
                }}
                className="w-9 h-9 rounded-full border border-border bg-card flex items-center justify-center text-primary press"
                aria-label="Mark all read"
              >
                <CheckCheck className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => navigate('/mobile/app/settings/notifications')}
                className="w-9 h-9 rounded-full border border-border bg-card flex items-center justify-center text-foreground press"
                aria-label="Notification settings"
              >
                <Settings className="w-4 h-4" />
              </button>
            </div>
          }
        />

        <Segmented
          value={tab}
          onChange={(v) => setTab(v as 'all' | 'unread')}
          options={[
            { id: 'all', label: `All (${scopedState.notifications.length})` },
            { id: 'unread', label: `Unread (${scopedState.notifications.filter((n) => !n.read).length})` },
          ]}
        />

        {items.length === 0 ? (
          <EmptyState
            icon={<Bell className="w-5 h-5" />}
            title="You are all caught up"
            description="No unread notifications right now."
          />
        ) : (
          <div className="space-y-2.5">
            {items.map((n) => (
              <Card
                key={n.id}
                onClick={() => {
                  markNotificationRead(n.id);
                  navigate(n.link);
                }}
                className={`p-3.5 flex items-start justify-between gap-3 ${!n.read ? 'border-primary/30 bg-primary/[0.02]' : ''}`}
              >
                <div className="flex items-start gap-3 min-w-0">
                  <IconBubble
                    icon={
                      n.type === 'stock' ? (
                        <Package className="w-4 h-4" />
                      ) : n.type === 'debt' ? (
                        <Wallet className="w-4 h-4" />
                      ) : n.type === 'expiry' ? (
                        <Calendar className="w-4 h-4" />
                      ) : (
                        <ReceiptText className="w-4 h-4" />
                      )
                    }
                    tone={n.type === 'stock' || n.type === 'debt' ? 'danger' : n.type === 'expiry' ? 'warning' : 'primary'}
                  />
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="text-[13px] font-bold text-foreground truncate">{n.title}</span>
                      {!n.read && <span className="w-2 h-2 rounded-full bg-primary shrink-0" />}
                    </div>
                    <p className="text-[11.5px] text-muted-foreground mt-0.5 leading-snug">{n.body}</p>
                    <div className="text-[10.5px] text-muted-foreground mt-1">{timeAgo(n.date)}</div>
                  </div>
                </div>
                <ChevronRight className="w-4 h-4 text-muted-foreground shrink-0 mt-1" />
              </Card>
            ))}
          </div>
        )}
      </div>
    </AppShell>
  );
}

const FAQS = [
  {
    q: 'How do I accept split payments (Cash + Zaad)?',
    a: 'On the Checkout screen, choose your first method, enable the Split payment toggle, select the second method (e.g. Zaad), and tap Balance first method automatically.',
  },
  {
    q: 'How does currency conversion (USD / SOS / SLS) work?',
    a: 'All records store base USD values. Switching currency in Business Settings → Currency converts display totals instantly using your configured rates.',
  },
  {
    q: 'How do unpaid invoices become customer debts?',
    a: 'When a sale is saved with a balance due (Partial or Credit), GanacsiPro automatically creates a receivable debt record and tracks every repayment.',
  },
  {
    q: 'Can I share PDF receipts over WhatsApp?',
    a: 'Yes! Open any completed sale or invoice detail page and tap Download PDF or Share invoice.',
  },
];

export function HelpScreen() {
  const navigate = useNavigate();
  const [openIdx, setOpenIdx] = useState<number | null>(0);

  return (
    <AppShell>
      <div className="px-4 pt-3 space-y-4">
        <PageHeader title="Help & Guides" subtitle="Quick answers for your store team" backTo={-1} />

        <div className="space-y-2.5">
          {FAQS.map((f, i) => {
            const isOpen = openIdx === i;
            return (
              <Card key={f.q} className="p-3.5" onClick={() => setOpenIdx(isOpen ? null : i)}>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[13px] font-bold text-foreground">{f.q}</span>
                  <ChevronDown className={`w-4 h-4 text-muted-foreground transition-transform ${isOpen ? 'rotate-180' : ''}`} />
                </div>
                {isOpen && <p className="text-[12px] text-muted-foreground mt-2 leading-relaxed">{f.a}</p>}
              </Card>
            );
          })}
        </div>

        <Card className="space-y-3">
          <div className="flex items-center gap-3">
            <IconBubble icon={<HelpCircle className="w-4 h-4" />} tone="primary" />
            <div>
              <div className="text-[13.5px] font-bold text-foreground">Need direct support?</div>
              <div className="text-[11.5px] text-muted-foreground">Workspace support desk · Sat–Thu 8am–8pm</div>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={() => navigate('/mobile/app/support')}
              className="py-2.5 rounded-xl bg-success/12 text-success text-[12px] font-bold flex items-center justify-center gap-1.5 press"
            >
              <MessageCircle className="w-4 h-4" />
              Support Center
            </button>
            <button
              type="button"
              onClick={() => navigate('/mobile/app/support/new')}
              className="py-2.5 rounded-xl bg-primary text-primary-foreground text-[12px] font-bold flex items-center justify-center gap-1.5 press"
            >
              <Phone className="w-4 h-4" />
              Open Ticket
            </button>
          </div>
        </Card>
      </div>
    </AppShell>
  );
}
