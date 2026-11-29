import type {
  AdminRole,
  AuditLogEntry,
  BusinessApplication,
  BusinessRecord,
  BusinessWorkspaceRecord,
  ContactInquiry,
  PaymentRecord,
  PlanRecord,
  PlatformNotification,
  PlatformSettings,
  PublicAdminDto,
  PublicOwnerDto,
  PublicStaffDto,
  SubscriptionRecord,
  SupportTicketRecord,
} from '@/src/lib/platformApi';
import type { PlatformDbState } from '@/src/lib/platformStore';
import { isSupabaseConfigured, supabase } from '@/src/lib/supabaseClient';

let syncInFlight = false;
let pendingDb: PlatformDbState | null = null;
let pendingPrev: PlatformDbState | undefined;

async function fetchTableData<T>(table: string): Promise<T[] | null> {
  if (!supabase) return null;
  const { data, error } = await supabase.from(table).select('data');
  if (error || !data) return null;
  return data.map((row: { data: T }) => row.data).filter(Boolean);
}

export async function hydratePlatformDbFromSupabase(): Promise<Partial<PlatformDbState> | null> {
  if (!isSupabaseConfigured() || !supabase) return null;

  try {
    const [
      plans,
      roles,
      admins,
      applications,
      payments,
      businesses,
      subscriptions,
      tickets,
      notifications,
      auditLogs,
      inquiries,
      settingsRows,
      staffMembers,
    ] = await Promise.all([
      fetchTableData<PlanRecord>('plans'),
      fetchTableData<AdminRole>('admin_roles'),
      fetchTableData<PublicAdminDto>('admin_users'),
      fetchTableData<BusinessApplication>('applications'),
      fetchTableData<PaymentRecord>('payments'),
      fetchTableData<BusinessRecord>('businesses'),
      fetchTableData<SubscriptionRecord>('subscriptions'),
      fetchTableData<SupportTicketRecord>('support_tickets'),
      fetchTableData<PlatformNotification>('notifications'),
      fetchTableData<AuditLogEntry>('audit_logs'),
      fetchTableData<ContactInquiry>('contact_inquiries'),
      fetchTableData<PlatformSettings>('platform_settings'),
      fetchTableData<PublicStaffDto>('staff_accounts'),
    ]);

    const patch: Partial<PlatformDbState> = {};
    if (plans && plans.length > 0) patch.plans = plans;
    if (roles && roles.length > 0) patch.roles = roles;
    if (admins && admins.length > 0) patch.admins = admins;
    if (applications) patch.applications = applications;
    if (payments) patch.payments = payments;
    if (businesses) patch.businesses = businesses;
    if (subscriptions) patch.subscriptions = subscriptions;
    if (tickets) patch.tickets = tickets;
    if (notifications) patch.notifications = notifications;
    if (auditLogs) patch.auditLogs = auditLogs;
    if (inquiries) patch.inquiries = inquiries;
    if (settingsRows && settingsRows[0]) patch.settings = settingsRows[0];
    if (staffMembers) patch.staffMembers = staffMembers;

    return patch;
  } catch {
    return null;
  }
}

async function upsertRows(table: string, rows: Record<string, unknown>[]) {
  if (!supabase || rows.length === 0) return;
  await supabase.from(table).upsert(rows, { onConflict: 'id' });
}

async function deleteRemovedIds(table: string, prevIds: string[], nextIds: Set<string>) {
  if (!supabase) return;
  const removed = prevIds.filter((id) => !nextIds.has(id));
  if (removed.length > 0) {
    await supabase.from(table).delete().in('id', removed);
  }
}

async function flushPlatformDbToSupabase(db: PlatformDbState, prev?: PlatformDbState): Promise<void> {
  if (!isSupabaseConfigured() || !supabase) return;

  try {
    const tasks: Promise<unknown>[] = [
      upsertRows(
        'plans',
        db.plans.map((p) => ({
          id: p.id,
          slug: p.slug,
          name: p.name,
          active: p.active,
          display_order: p.displayOrder,
          updated_at: new Date().toISOString(),
          data: p,
        }))
      ),
      upsertRows(
        'admin_roles',
        db.roles.map((r) => ({
          id: r.id,
          name: r.name,
          is_system: r.isSystem,
          created_at: r.createdAt,
          data: r,
        }))
      ),
      upsertRows(
        'admin_users',
        db.admins.map((a) => ({
          id: a.id,
          email: a.email,
          role_id: a.roleId,
          status: a.status,
          created_at: a.createdAt,
          data: a,
        }))
      ),
      upsertRows(
        'applications',
        db.applications.map((a) => ({
          id: a.id,
          owner_id: a.ownerId,
          status: a.status,
          payment_status: a.paymentStatus,
          business_id: a.businessId || null,
          created_at: a.createdAt,
          updated_at: a.updatedAt,
          data: a,
        }))
      ),
      upsertRows(
        'payments',
        db.payments.map((p) => ({
          id: p.id,
          invoice_number: p.invoiceNumber,
          application_id: p.applicationId,
          business_id: p.businessId || null,
          status: p.status,
          created_at: p.createdAt,
          updated_at: p.updatedAt,
          data: p,
        }))
      ),
      upsertRows(
        'businesses',
        db.businesses.map((b) => ({
          id: b.id,
          organization_id: b.organizationId,
          application_id: b.applicationId,
          owner_id: b.ownerId,
          status: b.status,
          subscription_id: b.subscriptionId,
          created_at: b.createdAt,
          updated_at: b.updatedAt,
          data: b,
        }))
      ),
      upsertRows(
        'subscriptions',
        db.subscriptions.map((s) => ({
          id: s.id,
          business_id: s.businessId,
          application_id: s.applicationId,
          plan_id: s.planId,
          status: s.status,
          end_date: s.endDate,
          created_at: s.createdAt,
          updated_at: s.updatedAt,
          data: s,
        }))
      ),
      upsertRows(
        'support_tickets',
        db.tickets.map((t) => ({
          id: t.id,
          business_id: t.businessId || null,
          status: t.status,
          priority: t.priority,
          created_at: t.createdAt,
          updated_at: t.updatedAt,
          data: t,
        }))
      ),
      upsertRows(
        'notifications',
        db.notifications.map((n) => ({
          id: n.id,
          audience: n.audience,
          target_owner_id: n.targetOwnerId || null,
          read: n.read,
          created_at: n.createdAt,
          data: n,
        }))
      ),
      upsertRows(
        'audit_logs',
        db.auditLogs.slice(0, 100).map((l) => ({
          id: l.id,
          actor_type: l.actorType,
          entity_type: l.entityType,
          entity_id: l.entityId,
          timestamp: l.timestamp,
          data: l,
        }))
      ),
      upsertRows(
        'contact_inquiries',
        db.inquiries.map((q) => ({
          id: q.id,
          email: q.email,
          created_at: q.createdAt,
          data: q,
        }))
      ),
      upsertRows('platform_settings', [
        {
          id: 'default',
          updated_at: new Date().toISOString(),
          data: db.settings,
        },
      ]),
      upsertRows(
        'staff_accounts',
        db.staffMembers.map((st) => ({
          id: st.id,
          owner_id: st.ownerId,
          business_id: st.businessId || null,
          email: st.email || '',
          phone: st.phone || '',
          role: st.role,
          status: st.status,
          updated_at: st.createdAt || new Date().toISOString(),
          data: st,
        }))
      ),
    ];

    if (db.owner?.id) {
      tasks.push(
        upsertRows('owner_accounts', [
          {
            id: db.owner.id,
            email: db.owner.email,
            phone: db.owner.phone,
            created_at: db.owner.createdAt,
            updated_at: new Date().toISOString(),
            data: db.owner,
          },
        ])
      );
    }

    if (prev) {
      tasks.push(
        deleteRemovedIds('plans', prev.plans.map((x) => x.id), new Set(db.plans.map((x) => x.id))),
        deleteRemovedIds('admin_roles', prev.roles.map((x) => x.id), new Set(db.roles.map((x) => x.id))),
        deleteRemovedIds('admin_users', prev.admins.map((x) => x.id), new Set(db.admins.map((x) => x.id))),
        deleteRemovedIds('businesses', prev.businesses.map((x) => x.id), new Set(db.businesses.map((x) => x.id))),
        deleteRemovedIds('staff_accounts', prev.staffMembers.map((x) => x.id), new Set(db.staffMembers.map((x) => x.id)))
      );
    }

    await Promise.all(tasks);
  } catch {
    // Keep local cache operational if offline or table missing
  }
}

export function syncPlatformDbToSupabase(db: PlatformDbState, prev?: PlatformDbState): void {
  if (!isSupabaseConfigured()) return;
  pendingDb = db;
  pendingPrev = prev;
  if (syncInFlight) return;

  syncInFlight = true;
  void (async () => {
    while (pendingDb) {
      const next = pendingDb;
      const nextPrev = pendingPrev;
      pendingDb = null;
      pendingPrev = undefined;
      await flushPlatformDbToSupabase(next, nextPrev);
    }
    syncInFlight = false;
  })();
}

export async function upsertOwnerAccountToSupabase(owner: PublicOwnerDto): Promise<void> {
  if (!isSupabaseConfigured() || !supabase || !owner.id) return;
  try {
    await supabase.from('owner_accounts').upsert(
      {
        id: owner.id,
        email: owner.email,
        phone: owner.phone,
        created_at: owner.createdAt,
        updated_at: new Date().toISOString(),
        data: owner,
      },
      { onConflict: 'id' }
    );
  } catch {
    // ignore
  }
}

export async function fetchWorkspaceFromSupabase(ownerId: string): Promise<BusinessWorkspaceRecord | null> {
  if (!isSupabaseConfigured() || !supabase || !ownerId) return null;
  try {
    const { data, error } = await supabase
      .from('business_workspaces')
      .select('id, owner_id, business_id, updated_at, app_state, biz_data, data')
      .eq('owner_id', ownerId)
      .maybeSingle();

    if (error || !data) return null;
    if (data.data && typeof data.data === 'object') {
      return {
        ...(data.data as BusinessWorkspaceRecord),
        appState: (data.app_state as Record<string, unknown>) || (data.data as BusinessWorkspaceRecord).appState || {},
        bizData: (data.biz_data as Record<string, unknown>) || (data.data as BusinessWorkspaceRecord).bizData || {},
        updatedAt: data.updated_at || (data.data as BusinessWorkspaceRecord).updatedAt,
      };
    }
    return {
      id: data.id,
      ownerId: data.owner_id,
      businessId: data.business_id || undefined,
      appState: (data.app_state as Record<string, unknown>) || {},
      bizData: (data.biz_data as Record<string, unknown>) || {},
      updatedAt: data.updated_at,
    };
  } catch {
    return null;
  }
}

export async function saveWorkspaceToSupabase(workspace: BusinessWorkspaceRecord): Promise<void> {
  if (!isSupabaseConfigured() || !supabase || !workspace.ownerId) return;
  try {
    await supabase.from('business_workspaces').upsert(
      {
        id: workspace.id || `ws-${workspace.ownerId}`,
        owner_id: workspace.ownerId,
        business_id: workspace.businessId || null,
        updated_at: workspace.updatedAt || new Date().toISOString(),
        app_state: workspace.appState || {},
        biz_data: workspace.bizData || {},
        data: workspace,
      },
      { onConflict: 'id' }
    );
  } catch {
    // ignore
  }
}

export function subscribeSupabaseRealtime(onChange: (table: string) => void): () => void {
  if (!isSupabaseConfigured() || !supabase) return () => {};

  const tables = [
    'plans',
    'applications',
    'payments',
    'businesses',
    'subscriptions',
    'support_tickets',
    'notifications',
    'business_workspaces',
    'staff_accounts',
  ];

  const channel = supabase.channel('ganacsipro-realtime-sync');
  tables.forEach((table) => {
    channel.on(
      'postgres_changes',
      { event: '*', schema: 'public', table },
      () => onChange(table)
    );
  });

  channel.subscribe();

  return () => {
    void supabase?.removeChannel(channel);
  };
}
