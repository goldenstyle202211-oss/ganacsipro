/**
 * adminApi.ts – Unified Frontend Admin API backed by platformStore (localStorage)
 * Directly connected with Website, /admin, /business, and /mobile.
 */

import type {
  AdminPermission,
  AdminRole,
  AuditLogEntry,
  BusinessApplication,
  BusinessRecord,
  ContactInquiry,
  PaymentRecord,
  PaymentStatus,
  PlanRecord,
  PlatformNotification,
  PlatformSettings,
  PublicAdminDto,
  SubscriptionRecord,
  SupportTicketRecord,
} from '@/src/lib/platformApi';
import { setAdminToken } from '@/src/lib/platformApi';
import {
  ALL_ADMIN_PERMISSIONS,
  appendAudit,
  loadPlatformDb,
  updatePlatformDb,
} from '@/src/lib/platformStore';

export { getAdminToken, setAdminToken } from '@/src/lib/platformApi';
export type { AdminPermission, PublicAdminDto } from '@/src/lib/platformApi';

function nowIso() {
  return new Date().toISOString();
}

function addDaysIso(days: number) {
  return new Date(Date.now() + days * 86400000).toISOString();
}

export const adminApi = {
  bootstrapStatus: async () => ({ needsBootstrap: false }),

  bootstrap: async (payload: { name: string; email: string; phone: string; password: string }) => {
    const token = `admin-token-${Date.now()}`;
    setAdminToken(token);
    const admin = updatePlatformDb((db) => {
      const updated: PublicAdminDto = {
        ...db.admins[0],
        name: payload.name,
        email: payload.email,
        phone: payload.phone,
      };
      db.admins[0] = updated;
      appendAudit(db, {
        actorType: 'admin',
        actorId: updated.id,
        actorName: updated.name,
        action: 'ADMIN_BOOTSTRAPPED',
        targetType: 'admin',
        targetId: updated.id,
        details: `Super Admin ${updated.name} initialized`,
      });
      return updated;
    });
    return { token, admin };
  },

  login: async (payload: { email: string; password: string }) => {
    const token = `admin-token-${Date.now()}`;
    setAdminToken(token);
    const db = loadPlatformDb();
    const matched =
      db.admins.find((a) => a.email.toLowerCase() === (payload.email || '').trim().toLowerCase()) ||
      db.admins[0];
    return { token, admin: matched };
  },

  me: async () => {
    const db = loadPlatformDb();
    const admin = db.admins[0];
    return {
      admin,
      permissions: admin?.permissions || ALL_ADMIN_PERMISSIONS,
    };
  },

  dashboard: async () => {
    const db = loadPlatformDb();
    const activeBusinesses = db.businesses.filter((b) => b.status === 'Active').length;
    const suspendedBusinesses = db.businesses.filter((b) => b.status === 'Suspended').length;
    const pendingApplications = db.applications.filter(
      (a) => a.status === 'Submitted' || a.status === 'Under Review' || a.status === 'Draft'
    ).length;
    const pendingPayments = db.payments.filter(
      (p) => p.status === 'Submitted' || p.status === 'Pending'
    ).length;
    const activeSubscriptions = db.subscriptions.filter(
      (s) => s.status === 'Active' || s.status === 'Trialing'
    ).length;
    const monthlyRevenue = db.payments
      .filter((p) => p.status === 'Verified')
      .reduce((sum, p) => sum + p.amount, 0);

    const planDistribution = db.plans.map((pl) => {
      const subs = db.subscriptions.filter((s) => s.planId === pl.id);
      return {
        planName: pl.name,
        subscriptions: subs.length,
        revenue: subs.reduce((sum, s) => sum + s.amount, 0),
      };
    });

    const timeline = [
      {
        label: 'This Month',
        registrations: db.applications.length,
        revenue: monthlyRevenue,
        activeBusinesses,
      },
    ];

    return {
      kpis: {
        totalBusinesses: db.businesses.length,
        activeBusinesses,
        pendingApplications,
        pendingPayments,
        activeSubscriptions,
        monthlyRevenue,
        expiringSubscriptions: db.subscriptions.filter((s) => s.status === 'Trialing').length,
        suspendedBusinesses,
      },
      charts: { timeline, planDistribution },
      recentApplications: db.applications.slice(0, 6),
      recentPayments: db.payments.slice(0, 6),
      activityFeed: db.auditLogs.slice(0, 12),
    };
  },

  listApplications: async (query?: Record<string, string>) => {
    const db = loadPlatformDb();
    let apps = [...db.applications];
    if (query?.status && query.status !== 'all') {
      apps = apps.filter((a) => a.status.toLowerCase() === query.status.toLowerCase());
    }
    if (query?.search) {
      const q = query.search.toLowerCase();
      apps = apps.filter((a) =>
        `${a.businessInfo.businessName} ${a.ownerSnapshot.fullName} ${a.ownerSnapshot.email}`
          .toLowerCase()
          .includes(q)
      );
    }
    return { applications: apps, plans: db.plans };
  },

  getApplication: async (id: string) => {
    const db = loadPlatformDb();
    const application = db.applications.find((a) => a.id === id) || db.applications[0];
    if (!application) {
      throw new Error('Application not found');
    }
    const payment = db.payments.find((p) => p.applicationId === application.id) || null;
    const business = db.businesses.find((b) => b.applicationId === application.id) || null;
    const subscription = business
      ? db.subscriptions.find((s) => s.businessId === business.id) || null
      : null;
    const auditHistory = db.auditLogs.filter((l) => l.entityId === application.id);
    return { application, payment, business, subscription, auditHistory, plans: db.plans };
  },

  approveApplication: async (id: string, payload: Record<string, unknown>) => {
    return updatePlatformDb((db) => {
      const app = db.applications.find((a) => a.id === id);
      if (!app) throw new Error('Application not found');
      const now = nowIso();
      const prevStatus = app.status;
      app.status = 'Approved';
      app.paymentStatus = 'Verified';
      app.approvedAt = now;
      app.updatedAt = now;
      app.reviewHistory.unshift({
        id: `rev-${Date.now()}`,
        timestamp: now,
        actorId: db.admins[0]?.id || 'admin-local',
        actorName: db.admins[0]?.name || 'Super Admin',
        actorRole: db.admins[0]?.roleName || 'Super Admin',
        action: 'Approved',
        fromStatus: prevStatus,
        toStatus: 'Approved',
        notes: String(payload.notes || 'Approved via Super Admin'),
      });

      let business = db.businesses.find((b) => b.applicationId === app.id);
      if (!business) {
        const subId = `sub-${Date.now()}`;
        business = {
          id: `biz-${Date.now()}`,
          organizationId: `org-${Date.now()}`,
          applicationId: app.id,
          ownerId: app.ownerId,
          ownerName: app.ownerSnapshot.fullName,
          ownerEmail: app.ownerSnapshot.email,
          ownerPhone: app.ownerSnapshot.phone,
          name: app.businessInfo.businessName,
          legalName: app.businessInfo.legalName,
          logo: app.businessInfo.logo,
          category: app.businessInfo.category,
          organizationType: app.organizationType,
          country: app.businessInfo.country,
          city: app.businessInfo.city,
          address: app.businessInfo.address || '',
          phone: app.businessInfo.phone,
          email: app.businessInfo.email,
          currency: app.operationalSetup.defaultCurrency,
          timezone: app.operationalSetup.timezone,
          language: app.operationalSetup.language,
          branches: app.branches || [],
          usersCount: 1,
          status: 'Active',
          subscriptionId: subId,
          createdAt: now,
          updatedAt: now,
        };
        db.businesses.unshift(business);
      } else {
        business.status = 'Active';
        business.updatedAt = now;
      }

      const plan =
        db.plans.find((p) => p.id === app.subscriptionSelection.planId) || db.plans[0];
      const subscription: SubscriptionRecord = {
        id: business.subscriptionId || `sub-${Date.now()}`,
        businessId: business.id,
        businessName: business.name,
        applicationId: app.id,
        planId: plan.id,
        planName: plan.name,
        billingCycle: app.subscriptionSelection.billingCycle,
        amount: app.subscriptionSelection.totalPayable,
        currency: app.subscriptionSelection.currency || 'USD',
        status: 'Active',
        startDate: now,
        endDate: addDaysIso(
          app.subscriptionSelection.billingCycle === 'annual' ? 365 : 30
        ),
        autoRenew: true,
        createdAt: now,
        updatedAt: now,
      };
      db.subscriptions.unshift(subscription);

      db.notifications.unshift({
        id: `notif-${Date.now()}`,
        audience: 'owner',
        targetOwnerId: app.ownerId,
        channel: 'in_app',
        title: 'Business Approved',
        message: `${business.name} has been approved and activated on ${plan.name} plan.`,
        read: false,
        createdBy: db.admins[0]?.name || 'Super Admin',
        createdAt: now,
      });

      appendAudit(db, {
        actorType: 'admin',
        actorId: db.admins[0]?.id || 'admin-local',
        actorName: db.admins[0]?.name || 'Super Admin',
        action: 'APPLICATION_APPROVED',
        targetType: 'application',
        targetId: app.id,
        details: `Approved ${business.name} (${plan.name})`,
      });

      return { application: app, subscription };
    });
  },

  requestChanges: async (id: string, payload: Record<string, unknown>) => {
    return updatePlatformDb((db) => {
      const app = db.applications.find((a) => a.id === id);
      if (!app) throw new Error('Application not found');
      const now = nowIso();
      const prevStatus = app.status;
      const note = String(payload.message || payload.notes || payload.description || 'Please review application details.');
      app.status = 'Needs Changes';
      app.requestedChanges = {
        requiredCorrections: Array.isArray(payload.requiredCorrections) ? payload.requiredCorrections.map(String) : [],
        description: note,
        documentsRequested: Array.isArray(payload.documentsRequested) ? payload.documentsRequested.map(String) : [],
        requestedAt: now,
        requestedBy: db.admins[0]?.name || 'Super Admin',
      };
      app.updatedAt = now;
      app.reviewHistory.unshift({
        id: `rev-${Date.now()}`,
        timestamp: now,
        actorId: db.admins[0]?.id || 'admin-local',
        actorName: db.admins[0]?.name || 'Super Admin',
        actorRole: db.admins[0]?.roleName || 'Super Admin',
        action: 'Needs Changes',
        fromStatus: prevStatus,
        toStatus: 'Needs Changes',
        notes: note,
      });
      appendAudit(db, {
        actorType: 'admin',
        actorId: db.admins[0]?.id || 'admin-local',
        actorName: db.admins[0]?.name || 'Super Admin',
        action: 'APPLICATION_CHANGES_REQUESTED',
        targetType: 'application',
        targetId: app.id,
        details: note,
      });
      return { application: app };
    });
  },

  rejectApplication: async (id: string, payload: Record<string, unknown>) => {
    return updatePlatformDb((db) => {
      const app = db.applications.find((a) => a.id === id);
      if (!app) throw new Error('Application not found');
      const now = nowIso();
      const prevStatus = app.status;
      const reason = String(payload.reason || payload.notes || 'Application rejected');
      app.status = 'Rejected';
      app.rejectionReason = reason;
      app.updatedAt = now;
      app.reviewHistory.unshift({
        id: `rev-${Date.now()}`,
        timestamp: now,
        actorId: db.admins[0]?.id || 'admin-local',
        actorName: db.admins[0]?.name || 'Super Admin',
        actorRole: db.admins[0]?.roleName || 'Super Admin',
        action: 'Rejected',
        fromStatus: prevStatus,
        toStatus: 'Rejected',
        notes: reason,
      });
      appendAudit(db, {
        actorType: 'admin',
        actorId: db.admins[0]?.id || 'admin-local',
        actorName: db.admins[0]?.name || 'Super Admin',
        action: 'APPLICATION_REJECTED',
        targetType: 'application',
        targetId: app.id,
        details: reason,
      });
      return { application: app };
    });
  },

  listPayments: async (query?: Record<string, string>) => {
    const db = loadPlatformDb();
    let payments = [...db.payments];
    if (query?.status && query.status !== 'all') {
      payments = payments.filter((p) => p.status.toLowerCase() === query.status.toLowerCase());
    }
    return { payments };
  },

  getPayment: async (id: string) => {
    const db = loadPlatformDb();
    const payment = db.payments.find((p) => p.id === id) || db.payments[0];
    if (!payment) throw new Error('Payment not found');
    const application = db.applications.find((a) => a.id === payment.applicationId) || null;
    const auditHistory = db.auditLogs.filter((l) => l.entityId === payment.id);
    return { payment, application, auditHistory };
  },

  verifyPayment: async (id: string, payload: { decision: PaymentStatus; adminNotes?: string }) => {
    return updatePlatformDb((db) => {
      const payment = db.payments.find((p) => p.id === id);
      if (!payment) throw new Error('Payment not found');
      const now = nowIso();
      payment.status = payload.decision;
      payment.adminNotes = payload.adminNotes;
      payment.verifiedAt = now;
      payment.verifiedBy = db.admins[0]?.name || 'Super Admin';
      payment.updatedAt = now;

      const application = db.applications.find((a) => a.id === payment.applicationId) || null;
      if (application) {
        application.paymentStatus = payload.decision;
        application.updatedAt = now;
      }

      appendAudit(db, {
        actorType: 'admin',
        actorId: db.admins[0]?.id || 'admin-local',
        actorName: db.admins[0]?.name || 'Super Admin',
        action: `PAYMENT_${payload.decision.toUpperCase()}`,
        targetType: 'payment',
        targetId: payment.id,
        details: `Payment ${payment.invoiceNumber} marked ${payload.decision}`,
      });

      return { payment, application };
    });
  },

  listBusinesses: async () => {
    const db = loadPlatformDb();
    const businesses = db.businesses.map((b) => ({
      ...b,
      subscription: db.subscriptions.find((s) => s.businessId === b.id) || null,
    }));
    return { businesses };
  },

  getBusiness: async (id: string) => {
    const db = loadPlatformDb();
    const business = db.businesses.find((b) => b.id === id) || db.businesses[0];
    if (!business) throw new Error('Business not found');
    const subscription = db.subscriptions.find((s) => s.businessId === business.id) || null;
    const payments = db.payments.filter((p) => p.businessId === business.id);
    const tickets = db.tickets.filter((t) => t.businessId === business.id);
    const logs = db.auditLogs.filter((l) => l.entityId === business.id);
    return { business, subscription, payments, tickets, logs, plans: db.plans };
  },

  updateBusiness: async (id: string, payload: Record<string, unknown>) => {
    return updatePlatformDb((db) => {
      const idx = db.businesses.findIndex((b) => b.id === id);
      if (idx < 0) throw new Error('Business not found');
      const updated: BusinessRecord = {
        ...db.businesses[idx],
        ...(payload as Partial<BusinessRecord>),
        updatedAt: nowIso(),
      };
      db.businesses[idx] = updated;
      appendAudit(db, {
        actorType: 'admin',
        actorId: db.admins[0]?.id || 'admin-local',
        actorName: db.admins[0]?.name || 'Super Admin',
        action: 'BUSINESS_UPDATED',
        targetType: 'business',
        targetId: updated.id,
        details: `Updated ${updated.name} (${updated.status})`,
      });
      return { business: updated };
    });
  },

  manageBusinessSubscription: async (id: string, payload: Record<string, unknown>) => {
    return updatePlatformDb((db) => {
      const business = db.businesses.find((b) => b.id === id);
      if (!business) throw new Error('Business not found');
      const now = nowIso();
      let sub = db.subscriptions.find((s) => s.businessId === business.id);
      const nextPlan = db.plans.find((p) => p.id === payload.planId) || db.plans[0];
      if (!sub) {
        sub = {
          id: `sub-${Date.now()}`,
          businessId: business.id,
          businessName: business.name,
          applicationId: business.applicationId,
          planId: nextPlan.id,
          planName: nextPlan.name,
          billingCycle: (payload.billingCycle as SubscriptionRecord['billingCycle']) || 'monthly',
          amount: Number(payload.amount ?? nextPlan.monthlyPrice),
          currency: 'USD',
          status: (payload.status as SubscriptionRecord['status']) || 'Active',
          startDate: now,
          endDate: addDaysIso(30),
          autoRenew: true,
          createdAt: now,
          updatedAt: now,
        };
        db.subscriptions.unshift(sub);
      } else {
        Object.assign(sub, {
          ...(payload.planId ? { planId: nextPlan.id, planName: nextPlan.name } : {}),
          ...(payload.status ? { status: payload.status } : {}),
          ...(payload.billingCycle ? { billingCycle: payload.billingCycle } : {}),
          updatedAt: now,
        });
      }
      appendAudit(db, {
        actorType: 'admin',
        actorId: db.admins[0]?.id || 'admin-local',
        actorName: db.admins[0]?.name || 'Super Admin',
        action: 'SUBSCRIPTION_UPDATED',
        targetType: 'business',
        targetId: business.id,
        details: `${business.name} subscription -> ${sub.planName} (${sub.status})`,
      });
      return { business, subscription: sub };
    });
  },

  listSubscriptions: async () => {
    const db = loadPlatformDb();
    return { subscriptions: db.subscriptions, plans: db.plans };
  },

  listPlans: async () => {
    const db = loadPlatformDb();
    return { plans: db.plans };
  },

  getPlan: async (id: string) => {
    const db = loadPlatformDb();
    return { plan: db.plans.find((p) => p.id === id) || db.plans[0] };
  },

  createPlan: async (payload: Record<string, unknown>) => {
    return updatePlatformDb((db) => {
      const plan: PlanRecord = {
        ...db.plans[0],
        ...(payload as Partial<PlanRecord>),
        id: `plan-${Date.now()}`,
        name: String(payload.name || 'New Plan'),
        slug: String(payload.slug || `plan-${Date.now()}`),
        updatedAt: nowIso(),
      };
      db.plans.push(plan);
      return { plan };
    });
  },

  updatePlan: async (id: string, payload: Record<string, unknown>) => {
    return updatePlatformDb((db) => {
      const idx = db.plans.findIndex((p) => p.id === id);
      const base = idx >= 0 ? db.plans[idx] : db.plans[0];
      const updated: PlanRecord = {
        ...base,
        ...(payload as Partial<PlanRecord>),
        id,
        updatedAt: nowIso(),
      };
      if (idx >= 0) db.plans[idx] = updated;
      return { plan: updated };
    });
  },

  listUsers: async () => {
    const db = loadPlatformDb();
    return { users: db.admins, roles: db.roles };
  },

  createUser: async (payload: Record<string, unknown>) => {
    return updatePlatformDb((db) => {
      const role = db.roles.find((r) => r.id === payload.roleId) || db.roles[0];
      const user: PublicAdminDto = {
        id: `admin-${Date.now()}`,
        name: String(payload.name || 'Admin User'),
        email: String(payload.email || ''),
        phone: String(payload.phone || ''),
        roleId: role.id,
        roleName: role.name,
        status: 'Active',
        permissions: role.permissions,
        createdAt: nowIso(),
      };
      db.admins.push(user);
      return { user };
    });
  },

  updateUser: async (id: string, payload: Record<string, unknown>) => {
    return updatePlatformDb((db) => {
      const idx = db.admins.findIndex((u) => u.id === id);
      const base = idx >= 0 ? db.admins[idx] : db.admins[0];
      const updated: PublicAdminDto = {
        ...base,
        id,
        ...(payload as Partial<PublicAdminDto>),
      };
      if (idx >= 0) db.admins[idx] = updated;
      return { user: updated };
    });
  },

  listRoles: async () => {
    const db = loadPlatformDb();
    return { roles: db.roles, allPermissions: ALL_ADMIN_PERMISSIONS };
  },

  createRole: async (payload: Record<string, unknown>) => {
    return updatePlatformDb((db) => {
      const role: AdminRole = {
        id: `role-${Date.now()}`,
        name: String(payload.name || 'Custom Role'),
        description: String(payload.description || ''),
        permissions: (payload.permissions as AdminPermission[]) || [],
        isSystem: false,
        createdAt: nowIso(),
      };
      db.roles.push(role);
      return { role };
    });
  },

  updateRole: async (id: string, payload: Record<string, unknown>) => {
    return updatePlatformDb((db) => {
      const idx = db.roles.findIndex((r) => r.id === id);
      const base = idx >= 0 ? db.roles[idx] : db.roles[0];
      const updated: AdminRole = {
        ...base,
        id,
        ...(payload as Partial<AdminRole>),
      };
      if (idx >= 0) db.roles[idx] = updated;
      return { role: updated };
    });
  },

  listSupport: async () => {
    const db = loadPlatformDb();
    return {
      tickets: db.tickets,
      inquiries: db.inquiries,
      admins: db.admins.map((a) => ({ id: a.id, name: a.name, roleName: a.roleName })),
    };
  },

  replyTicket: async (id: string, payload: { message: string; status?: string }) => {
    return updatePlatformDb((db) => {
      const ticket = db.tickets.find((t) => t.id === id);
      if (!ticket) throw new Error(`Ticket ${id} not found`);
      const now = nowIso();
      ticket.replies.push({
        id: `rep-${Date.now()}`,
        senderType: 'admin',
        senderName: db.admins[0]?.name || 'Super Admin',
        message: payload.message,
        createdAt: now,
      });
      if (payload.status) {
        ticket.status = payload.status as SupportTicketRecord['status'];
      }
      ticket.updatedAt = now;
      return { ticket };
    });
  },

  updateTicket: async (id: string, payload: { status?: string; assignedToId?: string }) => {
    return updatePlatformDb((db) => {
      const ticket = db.tickets.find((t) => t.id === id);
      if (!ticket) throw new Error(`Ticket ${id} not found`);
      if (payload.status) ticket.status = payload.status as SupportTicketRecord['status'];
      if (payload.assignedToId) {
        ticket.assignedToId = payload.assignedToId;
        ticket.assignedToName = db.admins.find((a) => a.id === payload.assignedToId)?.name;
      }
      ticket.updatedAt = nowIso();
      return { ticket };
    });
  },

  listNotifications: async () => {
    const db = loadPlatformDb();
    return { notifications: db.notifications };
  },

  sendNotification: async (payload: { title: string; message: string; channel: string; audience: string }) => {
    return updatePlatformDb((db) => {
      const notification: PlatformNotification = {
        id: `notif-${Date.now()}`,
        audience: (payload.audience as PlatformNotification['audience']) || 'broadcast',
        channel: (payload.channel as PlatformNotification['channel']) || 'in_app',
        title: payload.title,
        message: payload.message,
        read: false,
        createdBy: db.admins[0]?.name || 'Super Admin',
        createdAt: nowIso(),
      };
      db.notifications.unshift(notification);
      return { notification };
    });
  },

  getReports: async () => {
    const db = loadPlatformDb();
    const verifiedRevenue = db.payments
      .filter((p) => p.status === 'Verified')
      .reduce((sum, p) => sum + p.amount, 0);
    const activeSubscriptions = db.subscriptions.filter(
      (s) => s.status === 'Active' || s.status === 'Trialing'
    ).length;
    const planBreakdown = db.plans.map((pl) => {
      const subs = db.subscriptions.filter((s) => s.planId === pl.id);
      return {
        planName: pl.name,
        subscribers: subs.length,
        revenue: subs.reduce((sum, s) => sum + s.amount, 0),
      };
    });

    const countBy = (arr: string[]) => {
      const map = new Map<string, number>();
      arr.forEach((x) => {
        const key = x || 'Other';
        map.set(key, (map.get(key) || 0) + 1);
      });
      return Array.from(map.entries()).map(([name, count]) => ({ name, count }));
    };

    return {
      summary: {
        totalApplications: db.applications.length,
        activatedBusinesses: db.businesses.filter((b) => b.status === 'Active').length,
        verifiedRevenue,
        failedOrRejectedPayments: db.payments.filter((p) => p.status === 'Rejected').length,
        cancelledOrExpiredSubscriptions: db.subscriptions.filter(
          (s) => s.status === 'Cancelled' || s.status === 'Expired'
        ).length,
        activeSubscriptions,
      },
      planBreakdown,
      byCountry: countBy(db.businesses.map((b) => b.country)),
      byCategory: countBy(db.businesses.map((b) => b.category)),
      byCity: countBy(db.businesses.map((b) => b.city)),
      expiringSoon: db.subscriptions.filter((s) => s.status === 'Trialing'),
    };
  },

  listAuditLogs: async (_query?: Record<string, string>) => {
    const db = loadPlatformDb();
    return { auditLogs: db.auditLogs };
  },

  getSettings: async () => {
    const db = loadPlatformDb();
    return { settings: db.settings };
  },

  updateSettings: async (patch: Partial<PlatformSettings>) => {
    return updatePlatformDb((db) => {
      db.settings = { ...db.settings, ...patch };
      appendAudit(db, {
        actorType: 'admin',
        actorId: db.admins[0]?.id || 'admin-local',
        actorName: db.admins[0]?.name || 'Super Admin',
        action: 'SETTINGS_UPDATED',
        targetType: 'settings',
        targetId: 'platform',
        details: 'Platform settings updated from Super Admin',
      });
      return { settings: db.settings };
    });
  },
};
