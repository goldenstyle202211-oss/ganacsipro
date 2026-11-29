import type { AppState, Branch, Warehouse } from '@/src/types/store';

export interface ScopedBranchResult {
  scopedState: AppState;
  activeBranch: Branch | null;
  isAllBranches: boolean;
  branchId: string;
  branchLabel: string;
  branchWarehouseIds: Set<string>;
}

export function isAllBranchesSelected(activeBranchId?: string | null): boolean {
  return !activeBranchId || activeBranchId === 'all';
}

export function getMainBranch(branches: Branch[]): Branch | undefined {
  return branches.find((b) => b.isMain) || branches[0];
}

export function resolveTargetBranchId(state: AppState, explicitBranchId?: string | null): string {
  const branches = state.branches || [];
  const mainId = getMainBranch(branches)?.id || 'br-main';
  if (explicitBranchId && explicitBranchId !== 'all') {
    if (branches.length === 0 || branches.some((b) => b.id === explicitBranchId)) {
      return explicitBranchId;
    }
  }
  const activeId = state.prefs?.activeBranchId;
  if (activeId && activeId !== 'all') {
    if (branches.length === 0 || branches.some((b) => b.id === activeId)) {
      return activeId;
    }
  }
  return mainId;
}

export function resolveBranchWarehouse(
  state: AppState,
  explicitBranchId?: string | null,
  explicitWarehouseId?: string | null
): Warehouse | undefined {
  const branchId = resolveTargetBranchId(state, explicitBranchId);
  const branch = state.branches.find((b) => b.id === branchId);
  if (explicitWarehouseId) {
    const exact = state.warehouses.find((w) => w.id === explicitWarehouseId);
    if (exact && (!exact.branchId || exact.branchId === branchId || isAllBranchesSelected(explicitBranchId))) {
      return exact;
    }
  }
  const byBranch = state.warehouses.find((w) => w.branchId === branchId);
  if (byBranch) return byBranch;
  if (branch?.warehouseId) {
    const linked = state.warehouses.find((w) => w.id === branch.warehouseId);
    if (linked) return linked;
  }
  return state.warehouses[0];
}

export function scopeStateToBranch(state: AppState, explicitBranchId?: string | null): ScopedBranchResult {
  const requestedId = explicitBranchId !== undefined ? explicitBranchId : state.prefs?.activeBranchId;
  const branches = state.branches || [];

  if (!requestedId || requestedId === 'all') {
    return {
      scopedState: state,
      activeBranch: null,
      isAllBranches: true,
      branchId: 'all',
      branchLabel: 'All branches',
      branchWarehouseIds: new Set((state.warehouses || []).map((w) => w.id)),
    };
  }

  const activeBranch = branches.find((b) => b.id === requestedId) || null;
  if (!activeBranch) {
    return {
      scopedState: state,
      activeBranch: null,
      isAllBranches: true,
      branchId: 'all',
      branchLabel: 'All branches',
      branchWarehouseIds: new Set((state.warehouses || []).map((w) => w.id)),
    };
  }

  const branchId = activeBranch.id;
  const mainBranch = getMainBranch(branches);
  const mainBranchId = mainBranch?.id || 'br-main';
  const isMainBranch = branchId === mainBranchId;

  const warehouses = state.warehouses.filter(
    (w) =>
      w.branchId === branchId ||
      (activeBranch.warehouseId === w.id && (!w.branchId || w.branchId === branchId))
  );
  const branchWarehouseIds = new Set(warehouses.map((w) => w.id));
  if (activeBranch.warehouseId && warehouses.some((w) => w.id === activeBranch.warehouseId)) {
    branchWarehouseIds.add(activeBranch.warehouseId);
  }
  const branchWarehouseNames = new Set(warehouses.map((w) => w.name.trim().toLowerCase()));

  const products = state.products.filter((p) => {
    if (p.storeId && p.storeId !== 'all') return p.storeId === branchId;
    if (p.warehouseId) return branchWarehouseIds.has(p.warehouseId);
    return isMainBranch;
  });
  const branchProductIds = new Set(products.map((p) => p.id));

  const accounts = state.accounts.filter((a) =>
    a.branchId && a.branchId !== 'all' ? a.branchId === branchId : isMainBranch
  );
  const branchAccountIds = new Set(accounts.map((a) => a.id));

  const sales = state.sales.filter((s) =>
    s.branchId && s.branchId !== 'all' ? s.branchId === branchId : isMainBranch
  );
  const branchSaleIds = new Set(sales.map((s) => s.id));
  const branchSaleNumbers = new Set(sales.map((s) => s.number));

  const purchases = state.purchases.filter((p) => {
    if (p.branchId && p.branchId !== 'all') return p.branchId === branchId;
    if (p.warehouseId) return branchWarehouseIds.has(p.warehouseId);
    return isMainBranch;
  });

  const debts = state.debts.filter((d) =>
    d.branchId && d.branchId !== 'all' ? d.branchId === branchId : isMainBranch
  );

  const employees = state.employees.filter((e) =>
    e.branchId && e.branchId !== 'all' ? e.branchId === branchId : isMainBranch
  );
  const branchEmployeeIds = new Set(employees.map((e) => e.id));

  const shifts = state.shifts.filter((sh) =>
    sh.branchId && sh.branchId !== 'all'
      ? sh.branchId === branchId
      : sh.employeeId
        ? branchEmployeeIds.has(sh.employeeId)
        : isMainBranch
  );

  const assets = state.assets.filter((a) =>
    a.branchId && a.branchId !== 'all' ? a.branchId === branchId : isMainBranch
  );
  const branchAssetIds = new Set(assets.map((a) => a.id));

  const stockTransfers = state.stockTransfers.filter(
    (t) => branchWarehouseIds.has(t.fromWarehouseId) || branchWarehouseIds.has(t.toWarehouseId)
  );

  const stockMovements = state.stockMovements.filter((m) => {
    if (m.branchId && m.branchId !== 'all') return m.branchId === branchId;
    const whMatch = m.warehouse ? branchWarehouseNames.has(m.warehouse.trim().toLowerCase()) : false;
    return whMatch || branchProductIds.has(m.productId) || (!m.warehouse && isMainBranch);
  });

  const saleReturns = state.saleReturns.filter((r) => {
    if (r.branchId && r.branchId !== 'all') return r.branchId === branchId;
    return (
      branchSaleIds.has(r.saleId) ||
      branchSaleNumbers.has(r.invoiceNumber) ||
      branchProductIds.has(r.productId)
    );
  });

  const expenses = state.expenses.filter((e) => {
    if (e.branchId && e.branchId !== 'all') return e.branchId === branchId;
    if (e.accountId && branchAccountIds.has(e.accountId)) return true;
    return isMainBranch;
  });

  const transactions = state.transactions.filter((t) => {
    if (t.branchId && t.branchId !== 'all') return t.branchId === branchId;
    if (t.accountId && branchAccountIds.has(t.accountId)) return true;
    return isMainBranch;
  });

  const journalEntries = state.journalEntries.filter((j) =>
    j.branchId && j.branchId !== 'all' ? j.branchId === branchId : isMainBranch
  );

  const stockAdjustments = state.stockAdjustments.filter((a) =>
    a.branchId && a.branchId !== 'all' ? a.branchId === branchId : branchProductIds.has(a.productId)
  );

  const batches = state.batches.filter((b) =>
    b.branchId && b.branchId !== 'all' ? b.branchId === branchId : branchProductIds.has(b.productId)
  );

  const attendance = state.attendance.filter((a) => branchEmployeeIds.has(a.employeeId));
  const advances = state.advances.filter((a) => branchEmployeeIds.has(a.employeeId));
  const commissions = state.commissions.filter((c) => branchEmployeeIds.has(c.employeeId));

  const payrollRuns = state.payrollRuns.filter((pr) => {
    if (pr.branchId && pr.branchId !== 'all') return pr.branchId === branchId;
    if (pr.lines.length > 0) return pr.lines.some((l) => branchEmployeeIds.has(l.employeeId));
    return isMainBranch;
  });

  const maintenance = state.maintenance.filter((m) => branchAssetIds.has(m.assetId));

  const services = state.services.filter((sv) =>
    sv.branchId && sv.branchId !== 'all'
      ? sv.branchId === branchId
      : sv.employeeId
        ? branchEmployeeIds.has(sv.employeeId)
        : isMainBranch
  );

  const bookings = state.bookings.filter((bk) =>
    bk.branchId && bk.branchId !== 'all'
      ? bk.branchId === branchId
      : bk.employeeId
        ? branchEmployeeIds.has(bk.employeeId)
        : isMainBranch
  );

  const tasks = state.tasks.filter((t) =>
    t.branchId && t.branchId !== 'all' ? t.branchId === branchId : isMainBranch
  );

  const reminders = state.reminders.filter((r) =>
    r.branchId && r.branchId !== 'all' ? r.branchId === branchId : isMainBranch
  );

  const notifications = state.notifications.filter((n) =>
    n.branchId && n.branchId !== 'all' ? n.branchId === branchId : isMainBranch
  );

  const activity = state.activity.filter((a) =>
    a.branchId && a.branchId !== 'all' ? a.branchId === branchId : isMainBranch
  );

  return {
    scopedState: {
      ...state,
      warehouses,
      products,
      accounts,
      sales,
      saleReturns,
      purchases,
      debts,
      expenses,
      transactions,
      journalEntries,
      stockMovements,
      stockTransfers,
      stockAdjustments,
      batches,
      employees,
      attendance,
      shifts,
      payrollRuns,
      advances,
      commissions,
      assets,
      maintenance,
      services,
      bookings,
      tasks,
      reminders,
      notifications,
      activity,
    },
    activeBranch,
    isAllBranches: false,
    branchId,
    branchLabel: activeBranch.name,
    branchWarehouseIds,
  };
}

export function matchesBizBranch(
  record: { branchId?: string; branch?: string; warehouse?: string },
  state: AppState,
  scopedWarehouseNames?: Set<string>
): boolean {
  const activeId = state.prefs?.activeBranchId;
  if (!activeId || activeId === 'all') return true;
  const activeBranch = state.branches.find((b) => b.id === activeId);
  if (!activeBranch) return true;
  const mainBranchId = getMainBranch(state.branches)?.id || 'br-main';
  const isMain = activeBranch.id === mainBranchId;

  if (record.branchId && record.branchId !== 'all') {
    return record.branchId === activeBranch.id;
  }
  if (record.branch) {
    if (record.branch === 'All branches') return true;
    return record.branch.trim().toLowerCase() === activeBranch.name.trim().toLowerCase();
  }
  if (record.warehouse && scopedWarehouseNames) {
    return scopedWarehouseNames.has(record.warehouse.trim().toLowerCase());
  }
  return isMain;
}
