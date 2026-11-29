export type BizRole =
  | 'Business Owner'
  | 'Business Admin'
  | 'Manager'
  | 'Accountant'
  | 'Cashier'
  | 'Salesperson'
  | 'Inventory Manager'
  | 'HR Manager'
  | 'Custom Role';

export type ModuleKey =
  | 'overview'
  | 'sales'
  | 'pos'
  | 'products'
  | 'inventory'
  | 'purchases'
  | 'suppliers'
  | 'customers'
  | 'debts'
  | 'finance'
  | 'expenses'
  | 'employees'
  | 'attendance'
  | 'payroll'
  | 'assets'
  | 'services'
  | 'tasks'
  | 'reports'
  | 'ai'
  | 'operations'
  | 'subscription'
  | 'settings'
  | 'account';

export interface NavItem {
  label: string;
  soLabel?: string;
  to: string;
}

export interface NavGroup {
  id: string;
  label: string;
  soLabel: string;
  module: ModuleKey;
  iconName: string;
  items: NavItem[];
}

export const ROLE_MODULES: Record<BizRole, ModuleKey[] | ['*']> = {
  'Business Owner': ['*'],
  'Business Admin': ['*'],
  Manager: [
    'overview', 'sales', 'pos', 'products', 'inventory', 'purchases', 'suppliers',
    'customers', 'debts', 'expenses', 'employees', 'attendance', 'assets', 'services',
    'tasks', 'reports', 'ai', 'operations', 'account',
  ],
  Accountant: [
    'overview', 'sales', 'purchases', 'debts', 'finance', 'expenses',
    'payroll', 'reports', 'ai', 'account',
  ],
  Cashier: ['overview', 'sales', 'pos', 'customers', 'products', 'account'],
  Salesperson: ['overview', 'sales', 'pos', 'customers', 'products', 'debts', 'services', 'tasks', 'account'],
  'Inventory Manager': ['overview', 'products', 'inventory', 'purchases', 'suppliers', 'reports', 'account'],
  'HR Manager': ['overview', 'employees', 'attendance', 'payroll', 'tasks', 'reports', 'account'],
  'Custom Role': ['overview', 'sales', 'products', 'inventory', 'customers', 'tasks', 'reports', 'account'],
};

export function canAccessModule(role: BizRole, mod: ModuleKey): boolean {
  const allowed = ROLE_MODULES[role] || ['overview'];
  if ((allowed as string[]).includes('*')) return true;
  return (allowed as ModuleKey[]).includes(mod);
}

export const PERMISSION_CATALOG = [
  'sales.view', 'sales.create', 'sales.edit', 'sales.cancel', 'sales.return',
  'pos.use', 'pos.register',
  'products.view', 'products.create', 'products.edit', 'products.delete',
  'inventory.view', 'inventory.adjust', 'inventory.transfer', 'inventory.counts',
  'purchases.view', 'purchases.create', 'purchases.receive',
  'customers.view', 'customers.edit', 'suppliers.view', 'suppliers.edit',
  'debts.view', 'debts.collect',
  'finance.view', 'finance.journal', 'finance.approve', 'expenses.view', 'expenses.create', 'expenses.approve',
  'employees.view', 'employees.edit', 'attendance.manage', 'payroll.view', 'payroll.run',
  'assets.view', 'services.view', 'tasks.view', 'reports.view', 'ai.use',
  'branches.manage', 'team.manage', 'settings.manage', 'subscription.manage',
];

export const NAV_GROUPS: NavGroup[] = [
  {
    id: 'overview',
    label: 'Overview',
    soLabel: 'Guudmar',
    module: 'overview',
    iconName: 'LayoutGrid',
    items: [{ label: 'Dashboard', soLabel: 'Miiska Guud', to: '/business/dashboard' }],
  },
  {
    id: 'sales',
    label: 'Sales',
    soLabel: 'Iibka',
    module: 'sales',
    iconName: 'ShoppingCart',
    items: [
      { label: 'All Sales', soLabel: 'Dhammaan Iibka', to: '/business/sales/all' },
      { label: 'New Sale', soLabel: 'Iib Cusub', to: '/business/sales/new' },
      { label: 'Invoices', soLabel: 'Qaansheegyada', to: '/business/sales/invoices' },
      { label: 'Quotations', soLabel: 'Qiime-sheeg', to: '/business/sales/quotations' },
      { label: 'Returns', soLabel: 'Celinta', to: '/business/sales/returns' },
      { label: 'Payments', soLabel: 'Lacag-bixinta', to: '/business/sales/payments' },
      { label: 'Cash Register', soLabel: 'Sanduuqa Lacagta', to: '/business/sales/cash-register' },
    ],
  },
  {
    id: 'pos',
    label: 'Point of Sale',
    soLabel: 'Miiska Iibka (POS)',
    module: 'pos',
    iconName: 'Store',
    items: [
      { label: 'Terminal', soLabel: 'POS Terminal', to: '/business/pos/terminal' },
      { label: 'Sessions', soLabel: 'Kalfadhiyada', to: '/business/pos/sessions' },
    ],
  },
  {
    id: 'products',
    label: 'Products',
    soLabel: 'Alaabta',
    module: 'products',
    iconName: 'Box',
    items: [
      { label: 'All Products', soLabel: 'Dhammaan Alaabta', to: '/business/products/all' },
      { label: 'Add Product', soLabel: 'Ku dar Alaab', to: '/business/products/add' },
      { label: 'Categories', soLabel: 'Qaybaha', to: '/business/products/categories' },
      { label: 'Brands', soLabel: 'Shirkadaha', to: '/business/products/brands' },
      { label: 'Variants', soLabel: 'Noocyada', to: '/business/products/variants' },
      { label: 'Units', soLabel: 'Halbeegyada', to: '/business/products/units' },
      { label: 'Wholesale Pack Units', soLabel: 'Xirmooyinka Jumlada', to: '/business/products/pack-units' },
      { label: 'Price Lists', soLabel: 'Liiska Qiimaha', to: '/business/products/price-lists' },
      { label: 'Barcode Generator', soLabel: 'Sameeye Barcode', to: '/business/products/barcode-generator' },
    ],
  },
  {
    id: 'inventory',
    label: 'Inventory',
    soLabel: 'Kaydka',
    module: 'inventory',
    iconName: 'Boxes',
    items: [
      { label: 'Overview', soLabel: 'Guudmar Kayd', to: '/business/inventory/overview' },
      { label: 'Stock', soLabel: 'Heerka Kaydka', to: '/business/inventory/stock' },
      { label: 'Movements', soLabel: 'Dhaqdhaqaaqa', to: '/business/inventory/movements' },
      { label: 'Adjustments', soLabel: 'Sixitaanka', to: '/business/inventory/adjustments' },
      { label: 'Transfers', soLabel: 'Wareejinta', to: '/business/inventory/transfers' },
      { label: 'Warehouses', soLabel: 'Bakhaarada', to: '/business/inventory/warehouses' },
      { label: 'Stock Counts', soLabel: 'Tirinta Kaydka', to: '/business/inventory/stock-counts' },
      { label: 'Low Stock', soLabel: 'Kayd Yar', to: '/business/inventory/low-stock' },
      { label: 'Out of Stock', soLabel: 'Dhamaaday', to: '/business/inventory/out-of-stock' },
      { label: 'Batches', soLabel: 'Dufcadaha', to: '/business/inventory/batches' },
      { label: 'Expiry', soLabel: 'Dhacaaya', to: '/business/inventory/expiry' },
      { label: 'Valuation', soLabel: 'Qiimeynta', to: '/business/inventory/valuation' },
    ],
  },
  {
    id: 'purchases',
    label: 'Purchases',
    soLabel: 'Iibsiga',
    module: 'purchases',
    iconName: 'ShoppingBag',
    items: [
      { label: 'All Purchases', soLabel: 'Dhammaan Iibsiga', to: '/business/purchases/all' },
      { label: 'New Purchase', soLabel: 'Iibsi Cusub', to: '/business/purchases/new' },
      { label: 'Orders', soLabel: 'Dalabaadka', to: '/business/purchases/orders' },
      { label: 'Receiving', soLabel: 'Qaadashada', to: '/business/purchases/receiving' },
      { label: 'Returns', soLabel: 'Celinta', to: '/business/purchases/returns' },
      { label: 'Payments', soLabel: 'Lacag-bixinta', to: '/business/purchases/payments' },
    ],
  },
  {
    id: 'suppliers',
    label: 'Suppliers',
    soLabel: 'Alaab-qeybiyeyaasha',
    module: 'suppliers',
    iconName: 'Truck',
    items: [
      { label: 'All', soLabel: 'Dhammaan', to: '/business/suppliers/all' },
      { label: 'Add', soLabel: 'Ku dar', to: '/business/suppliers/add' },
      { label: 'Groups', soLabel: 'Kooxaha', to: '/business/suppliers/groups' },
      { label: 'Statements', soLabel: 'Bayaannada', to: '/business/suppliers/statements' },
    ],
  },
  {
    id: 'customers',
    label: 'Customers',
    soLabel: 'Macaamiisha',
    module: 'customers',
    iconName: 'Users',
    items: [
      { label: 'All', soLabel: 'Dhammaan', to: '/business/customers/all' },
      { label: 'Add', soLabel: 'Ku dar', to: '/business/customers/add' },
      { label: 'Groups', soLabel: 'Kooxaha', to: '/business/customers/groups' },
      { label: 'Loyalty', soLabel: 'Dhibcaha', to: '/business/customers/loyalty' },
      { label: 'Statements', soLabel: 'Bayaannada', to: '/business/customers/statements' },
    ],
  },
  {
    id: 'debts',
    label: 'Debts',
    soLabel: 'Deymaha',
    module: 'debts',
    iconName: 'Wallet',
    items: [
      { label: 'Overview', soLabel: 'Guudmar', to: '/business/debts/overview' },
      { label: 'Receivables', soLabel: 'Naga Maqan', to: '/business/debts/receivables' },
      { label: 'Payables', soLabel: 'Nagu Leh', to: '/business/debts/payables' },
      { label: 'Payments', soLabel: 'Bixinnada', to: '/business/debts/payments' },
      { label: 'Ledger', soLabel: 'Diiwaanka', to: '/business/debts/ledger' },
      { label: 'Overdue', soLabel: 'Dhaafay', to: '/business/debts/overdue' },
    ],
  },
  {
    id: 'finance',
    label: 'Finance',
    soLabel: 'Maaliyadda',
    module: 'finance',
    iconName: 'Landmark',
    items: [
      { label: 'Overview', soLabel: 'Guudmar', to: '/business/finance/overview' },
      { label: 'Accounts', soLabel: 'Xisaabaadka', to: '/business/finance/accounts' },
      { label: 'Transactions', soLabel: 'Dhaqdhaqaaqyada', to: '/business/finance/transactions' },
      { label: 'Transfers', soLabel: 'Wareejinta', to: '/business/finance/transfers' },
      { label: 'Cashbook', soLabel: 'Buugga Lacagta', to: '/business/finance/cashbook' },
      { label: 'Journal Entries', soLabel: 'Joornaalka', to: '/business/finance/journal-entries' },
      { label: 'General Ledger', soLabel: 'Diiwaanka Guud', to: '/business/finance/general-ledger' },
      { label: 'Trial Balance', soLabel: 'Isku-dheelitirka', to: '/business/finance/trial-balance' },
      { label: 'Profit & Loss', soLabel: 'Faa’iido & Khasaare', to: '/business/finance/profit-loss' },
      { label: 'Balance Sheet', soLabel: 'Xaashida Xisaabta', to: '/business/finance/balance-sheet' },
      { label: 'Cash Flow', soLabel: 'Socodka Lacagta', to: '/business/finance/cash-flow' },
      { label: 'Financial Periods', soLabel: 'Xilliyada Maaliyadda', to: '/business/finance/financial-periods' },
    ],
  },
  {
    id: 'expenses',
    label: 'Expenses',
    soLabel: 'Kharashaadka',
    module: 'expenses',
    iconName: 'Receipt',
    items: [
      { label: 'All', soLabel: 'Dhammaan', to: '/business/expenses/all' },
      { label: 'Add', soLabel: 'Ku dar', to: '/business/expenses/add' },
      { label: 'Categories', soLabel: 'Qaybaha', to: '/business/expenses/categories' },
      { label: 'Approvals', soLabel: 'Ansixinta', to: '/business/expenses/approvals' },
    ],
  },
  {
    id: 'employees',
    label: 'Employees',
    soLabel: 'Shaqaalaha',
    module: 'employees',
    iconName: 'UserCheck',
    items: [
      { label: 'All', soLabel: 'Dhammaan', to: '/business/employees/all' },
      { label: 'Add', soLabel: 'Ku dar', to: '/business/employees/add' },
      { label: 'Departments', soLabel: 'Waaxaha', to: '/business/employees/departments' },
      { label: 'Roles', soLabel: 'Doorarka', to: '/business/employees/roles' },
      { label: 'Permissions', soLabel: 'Ogolaanshaha', to: '/business/employees/permissions' },
    ],
  },
  {
    id: 'attendance',
    label: 'Attendance',
    soLabel: 'Imaanshaha',
    module: 'attendance',
    iconName: 'Clock',
    items: [
      { label: 'Overview', soLabel: 'Guudmar', to: '/business/attendance/overview' },
      { label: 'Records', soLabel: 'Diiwaanka', to: '/business/attendance/records' },
      { label: 'Check In/Out', soLabel: 'Soo gal / Bax', to: '/business/attendance/check-in-out' },
      { label: 'Shifts', soLabel: 'Gadoodka', to: '/business/attendance/shifts' },
      { label: 'Leave Requests', soLabel: 'Codsiyada Fasaxa', to: '/business/attendance/leave-requests' },
      { label: 'Reports', soLabel: 'Warbixinnada', to: '/business/attendance/reports' },
    ],
  },
  {
    id: 'payroll',
    label: 'Payroll',
    soLabel: 'Mushaharka',
    module: 'payroll',
    iconName: 'CreditCard',
    items: [
      { label: 'Overview', soLabel: 'Guudmar', to: '/business/payroll/overview' },
      { label: 'Salary Structures', soLabel: 'Qaabka Mushaharka', to: '/business/payroll/salary-structures' },
      { label: 'Runs', soLabel: 'Bixinnada', to: '/business/payroll/runs' },
      { label: 'Payslips', soLabel: 'Rasiidyada', to: '/business/payroll/payslips' },
      { label: 'Advances', soLabel: 'Hordhaca', to: '/business/payroll/advances' },
      { label: 'Commissions', soLabel: 'Koomishanka', to: '/business/payroll/commissions' },
      { label: 'Payments', soLabel: 'Lacag-bixinta', to: '/business/payroll/payments' },
    ],
  },
  {
    id: 'assets',
    label: 'Assets',
    soLabel: 'Hantida',
    module: 'assets',
    iconName: 'Briefcase',
    items: [
      { label: 'All', soLabel: 'Dhammaan', to: '/business/assets/all' },
      { label: 'Add', soLabel: 'Ku dar', to: '/business/assets/add' },
      { label: 'Categories', soLabel: 'Qaybaha', to: '/business/assets/categories' },
      { label: 'Assignments', soLabel: 'U-xilsaarista', to: '/business/assets/assignments' },
      { label: 'Maintenance', soLabel: 'Dayactirka', to: '/business/assets/maintenance' },
      { label: 'Warranties', soLabel: 'Damaanadda', to: '/business/assets/warranties' },
      { label: 'Depreciation', soLabel: 'Qiimo-dhaca', to: '/business/assets/depreciation' },
    ],
  },
  {
    id: 'services',
    label: 'Services',
    soLabel: 'Adeegyada',
    module: 'services',
    iconName: 'Wrench',
    items: [
      { label: 'All', soLabel: 'Dhammaan', to: '/business/services/all' },
      { label: 'Categories', soLabel: 'Qaybaha', to: '/business/services/categories' },
      { label: 'Bookings', soLabel: 'Ballamaha', to: '/business/services/bookings' },
      { label: 'Orders', soLabel: 'Dalabaadka', to: '/business/services/orders' },
      { label: 'Assignments', soLabel: 'Xilsaarista', to: '/business/services/assignments' },
      { label: 'Reviews', soLabel: 'Qiimeynta', to: '/business/services/reviews' },
    ],
  },
  {
    id: 'tasks',
    label: 'Tasks',
    soLabel: 'Hawlaha',
    module: 'tasks',
    iconName: 'CheckSquare',
    items: [
      { label: 'All', soLabel: 'Dhammaan', to: '/business/tasks/all' },
      { label: 'My Tasks', soLabel: 'Hawlahaaga', to: '/business/tasks/my-tasks' },
      { label: 'Assigned', soLabel: 'La xilsaaray', to: '/business/tasks/assigned' },
      { label: 'Calendar', soLabel: 'Kalandarka', to: '/business/tasks/calendar' },
      { label: 'Reminders', soLabel: 'Xasuusinta', to: '/business/tasks/reminders' },
    ],
  },
  {
    id: 'reports',
    label: 'Reports',
    soLabel: 'Warbixinnada',
    module: 'reports',
    iconName: 'BarChart3',
    items: [
      { label: 'Overview', soLabel: 'Guudmar', to: '/business/reports/overview' },
      { label: 'Generated Report', soLabel: 'Warbixin Dhammaystiran', to: '/business/reports/generated' },
      { label: 'Sales', soLabel: 'Iibka', to: '/business/reports/sales' },
      { label: 'Profitability', soLabel: 'Faa’iidada', to: '/business/reports/profitability' },
      { label: 'Inventory', soLabel: 'Kaydka', to: '/business/reports/inventory' },
      { label: 'Purchases', soLabel: 'Iibsiga', to: '/business/reports/purchases' },
      { label: 'Customers', soLabel: 'Macaamiisha', to: '/business/reports/customers' },
      { label: 'Suppliers', soLabel: 'Qeybiyeyaasha', to: '/business/reports/suppliers' },
      { label: 'Expenses', soLabel: 'Kharashaadka', to: '/business/reports/expenses' },
      { label: 'Finance', soLabel: 'Maaliyadda', to: '/business/reports/finance' },
      { label: 'Debts', soLabel: 'Deymaha', to: '/business/reports/debts' },
      { label: 'Employees', soLabel: 'Shaqaalaha', to: '/business/reports/employees' },
      { label: 'Payroll', soLabel: 'Mushaharka', to: '/business/reports/payroll' },
      { label: 'Branches', soLabel: 'Laamaha', to: '/business/reports/branches' },
      { label: 'Tax', soLabel: 'Canshuurta', to: '/business/reports/tax' },
    ],
  },
  {
    id: 'ai',
    label: 'AI Assistant',
    soLabel: 'Kaaliyaha AI',
    module: 'ai',
    iconName: 'Sparkles',
    items: [
      { label: 'Chat', soLabel: 'Sheekeysi', to: '/business/ai-assistant/chat' },
      { label: 'Insights', soLabel: 'Falanqeyn', to: '/business/ai-assistant/insights' },
      { label: 'Recommendations', soLabel: 'Talooyin', to: '/business/ai-assistant/recommendations' },
      { label: 'History', soLabel: 'Taariikhda', to: '/business/ai-assistant/history' },
    ],
  },
  {
    id: 'operations',
    label: 'Operations',
    soLabel: 'Hawl-galinta',
    module: 'operations',
    iconName: 'Building2',
    items: [
      { label: 'Notifications', soLabel: 'Ogeysiisyada', to: '/business/notifications' },
      { label: 'Activity Log', soLabel: 'Dhaqdhaqaaqa', to: '/business/activity-log' },
      { label: 'Branches', soLabel: 'Laamaha', to: '/business/branches/all' },
      { label: 'Add Branch', soLabel: 'Ku dar Laan', to: '/business/branches/add' },
      { label: 'Team Members', soLabel: 'Xubnaha Kooxda', to: '/business/team/members' },
      { label: 'Invitations', soLabel: 'Martiqaadyada', to: '/business/team/invitations' },
      { label: 'Access Control', soLabel: 'Xakamaynta Gelitaanka', to: '/business/team/access-control' },
    ],
  },
  {
    id: 'subscription',
    label: 'Subscription',
    soLabel: 'Isdiiwaangelinta',
    module: 'subscription',
    iconName: 'CreditCard',
    items: [
      { label: 'Overview', soLabel: 'Guudmar', to: '/business/subscription/overview' },
      { label: 'Plans', soLabel: 'Qorshooyinka', to: '/business/subscription/plans' },
      { label: 'Invoices', soLabel: 'Qaansheegyada', to: '/business/subscription/invoices' },
      { label: 'Payments', soLabel: 'Lacag-bixinta', to: '/business/subscription/payments' },
      { label: 'Usage', soLabel: 'Isticmaalka', to: '/business/subscription/usage' },
    ],
  },
  {
    id: 'settings',
    label: 'Settings',
    soLabel: 'Dejinta',
    module: 'settings',
    iconName: 'Settings',
    items: [
      { label: 'Business Profile', soLabel: 'Xogta Ganacsiga', to: '/business/settings/business-profile' },
      { label: 'General', soLabel: 'Guud', to: '/business/settings/general' },
      { label: 'Branches', soLabel: 'Laamaha', to: '/business/settings/branches' },
      { label: 'Currency', soLabel: 'Lacagta', to: '/business/settings/currency' },
      { label: 'Exchange Rates', soLabel: 'Qiimaha Sarifka', to: '/business/settings/exchange-rates' },
      { label: 'Tax', soLabel: 'Canshuurta', to: '/business/settings/tax' },
      { label: 'Invoice', soLabel: 'Qaansheegta', to: '/business/settings/invoice' },
      { label: 'Receipt', soLabel: 'Rasiidka', to: '/business/settings/receipt' },
      { label: 'Templates', soLabel: 'Qaabka Rasiidka', to: '/business/settings/templates' },
      { label: 'Payment Methods', soLabel: 'Hababka Lacagta', to: '/business/settings/payment-methods' },
      { label: 'Notifications', soLabel: 'Ogeysiisyada', to: '/business/settings/notifications' },
      { label: 'Security', soLabel: 'Amniga', to: '/business/settings/security' },
      { label: 'Integrations', soLabel: 'Isku-xirka', to: '/business/settings/integrations' },
      { label: 'Backup', soLabel: 'Kaydinta', to: '/business/settings/backup' },
      { label: 'Preferences', soLabel: 'Doorbidyada', to: '/business/settings/preferences' },
    ],
  },
  {
    id: 'account',
    label: 'Account',
    soLabel: 'Akoonka',
    module: 'account',
    iconName: 'User',
    items: [
      { label: 'Profile', soLabel: 'Xogtaada', to: '/business/profile' },
      { label: 'Support', soLabel: 'Taageero', to: '/business/support' },
    ],
  },
];

export function findRouteContext(pathname: string): { group: NavGroup; item?: NavItem } {
  for (const g of NAV_GROUPS) {
    const hit = g.items.find((it) => pathname === it.to || pathname.startsWith(it.to + '/'));
    if (hit) return { group: g, item: hit };
  }
  if (pathname.startsWith('/business/sales/quotations/detail')) {
    return { group: NAV_GROUPS[1], item: { label: 'Quotation Detail', to: pathname } };
  }
  if (pathname.startsWith('/business/sales/detail')) {
    return { group: NAV_GROUPS[1], item: { label: 'Invoice Detail', to: pathname } };
  }
  if (pathname.startsWith('/business/products/detail')) {
    return { group: NAV_GROUPS[3], item: { label: 'Product Detail', to: pathname } };
  }
  if (pathname.startsWith('/business/customers/detail')) {
    return { group: NAV_GROUPS[7], item: { label: 'Customer Detail', to: pathname } };
  }
  if (pathname.startsWith('/business/suppliers/detail')) {
    return { group: NAV_GROUPS[6], item: { label: 'Supplier Detail', to: pathname } };
  }
  if (pathname.startsWith('/business/employees/detail')) {
    return { group: NAV_GROUPS[11], item: { label: 'Employee Detail', to: pathname } };
  }
  if (pathname.startsWith('/business/branches/detail')) {
    return { group: NAV_GROUPS[19], item: { label: 'Branch Detail', to: pathname } };
  }
  return { group: NAV_GROUPS[0], item: NAV_GROUPS[0].items[0] };
}
