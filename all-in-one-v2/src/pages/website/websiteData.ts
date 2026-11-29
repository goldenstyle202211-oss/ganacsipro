export interface FeatureCatalogItem {
  slug: string;
  title: string;
  tagline: string;
  summary: string;
  highlights: string[];
  metricsLabel: string;
}

export interface SolutionCatalogItem {
  slug: string;
  title: string;
  tagline: string;
  summary: string;
  workflows: string[];
  recommendedModules: string[];
}

export const WEBSITE_FEATURES: FeatureCatalogItem[] = [
  {
    slug: 'inventory',
    title: 'Inventory',
    tagline: 'Real-time multi-warehouse stock control',
    summary: 'Track stock levels across branches and warehouses with low-stock alerts, cost vs retail valuation, batches, and transfers.',
    highlights: ['Multi-warehouse balances', 'Stock adjustments & physical counts', 'Batch & expiry monitoring', 'Inter-branch transfer logs'],
    metricsLabel: 'Stock accuracy across branches',
  },
  {
    slug: 'pos',
    title: 'POS',
    tagline: 'Fast barcode counter & thermal receipts',
    summary: 'Process walk-in and wholesale counter sales in seconds with Cash, Zaad, eDahab, and split-tender support.',
    highlights: ['Barcode & visual product grid', 'Split Cash + Zaad / eDahab tender', '58mm, 80mm & A4 logo receipts', 'Shift register open & close Z-report'],
    metricsLabel: 'Counter checkout speed',
  },
  {
    slug: 'sales',
    title: 'Sales',
    tagline: 'Invoices, quotes, returns & credit sales',
    summary: 'Issue branded PDF invoices, manage partial payments, handle sales returns, and track cashier performance.',
    highlights: ['Branded A4 PDF invoices', 'Partial payment & balance tracking', 'Sales returns & restock notes', 'Branch & cashier filtering'],
    metricsLabel: 'Invoice collection control',
  },
  {
    slug: 'purchases',
    title: 'Purchases',
    tagline: 'Purchase orders & supplier receiving',
    summary: 'Create supplier POs with product images, receive partial or full stock shipments, and reconcile supplier balances.',
    highlights: ['Visual PO creation', 'Warehouse receiving & cost updates', 'Purchase returns & debit notes', 'Payable tracking per supplier'],
    metricsLabel: 'Replenishment visibility',
  },
  {
    slug: 'finance',
    title: 'Finance',
    tagline: 'Cashbooks, bank, Zaad & eDahab accounts',
    summary: 'Monitor every dollar, SOS, and SLS moving across cash drawers, mobile wallets, and bank accounts.',
    highlights: ['Unified cash, Zaad, eDahab & bank accounts', 'Inter-account fund transfers', 'Expense category budgets', 'Multi-currency display conversion'],
    metricsLabel: 'Real-time cash visibility',
  },
  {
    slug: 'accounting',
    title: 'Accounting',
    tagline: 'Double-entry ledger & financial statements',
    summary: 'Automated journal entries feed directly into General Ledger, Trial Balance, Profit & Loss, and Balance Sheet.',
    highlights: ['Automated & manual journal entries', 'Profit & Loss statement', 'Balance Sheet & Trial Balance', 'Cash Flow statement PDF exports'],
    metricsLabel: 'Audit-ready bookkeeping',
  },
  {
    slug: 'crm',
    title: 'CRM',
    tagline: 'Loyalty tiers, follow-ups & buyer retention',
    summary: 'Segment repeat buyers, run loyalty points programs, and maintain purchase histories for wholesale accounts.',
    highlights: ['Customer groups & discounts', 'Loyalty point accrual & redemption', 'Purchase frequency tracking', 'Credit limit controls'],
    metricsLabel: 'Repeat buyer retention',
  },
  {
    slug: 'customers',
    title: 'Customers',
    tagline: 'Customer directory & receivable ledger',
    summary: 'Know exactly who owes you, record partial repayments, and print clear customer account statements.',
    highlights: ['Opening balances & credit limits', 'Receivable aging & reminders', 'Instant repayment receipts', 'Statement PDF sharing'],
    metricsLabel: 'Receivables recovery',
  },
  {
    slug: 'suppliers',
    title: 'Suppliers',
    tagline: 'Vendor profiles & payable schedules',
    summary: 'Track vendor contacts, purchase histories, payable balances, and settlement timelines cleanly.',
    highlights: ['Vendor directory & tax IDs', 'Payable ledger & installments', 'Product cost comparison', 'Purchase history per supplier'],
    metricsLabel: 'Vendor transparency',
  },
  {
    slug: 'employees',
    title: 'Employees',
    tagline: 'Staff profiles, attendance & access roles',
    summary: 'Manage branch staff, track daily shift attendance, and assign scoped logins for Mobile App and Business Portal.',
    highlights: ['Role-based permission matrix', 'Daily check-in / check-out logs', 'Shift scheduling per branch', 'Dedicated cashier & manager accounts'],
    metricsLabel: 'Team accountability',
  },
  {
    slug: 'payroll',
    title: 'Payroll',
    tagline: 'Salaries, advances, commissions & runs',
    summary: 'Calculate monthly payroll automatically factoring basic pay, allowances, staff advances, and sales commissions.',
    highlights: ['Salary advances tracking', 'Sales commission payouts', 'One-click monthly payroll runs', 'Printable payslip summaries'],
    metricsLabel: 'Payroll accuracy',
  },
  {
    slug: 'reports',
    title: 'Reports',
    tagline: 'Instant management & tax PDF reports',
    summary: 'Generate daily, weekly, and monthly executive reports on profit, top SKUs, expenses, debts, and stock valuation.',
    highlights: ['Sales, margin & tax summaries', 'Inventory valuation reports', 'Debt aging & expense breakdown', 'Printable PDF exports'],
    metricsLabel: 'Decision clarity',
  },
  {
    slug: 'ai-assistant',
    title: 'AI Assistant',
    tagline: 'Actionable profit & restock insights',
    summary: 'Ask natural questions about your store data to spot fast-moving items, slow stock, and cash leaks immediately.',
    highlights: ['Plain-language metric queries', 'Reorder & low-stock alerts', 'Margin anomaly highlights', 'Daily executive brief'],
    metricsLabel: 'Faster owner decisions',
  },
  {
    slug: 'offline-mobile',
    title: 'Offline Mobile',
    tagline: 'Keep selling even when connectivity drops',
    summary: 'Built for real store floors across Somalia and Somaliland with Android & iOS mobile workflows that sync seamlessly.',
    highlights: ['Responsive mobile counter POS', 'Local draft & queue resilience', 'Synced portal & mobile records', 'Lightweight bandwidth footprint'],
    metricsLabel: 'Always-on store floor',
  },
];

export const WEBSITE_SOLUTIONS: SolutionCatalogItem[] = [
  {
    slug: 'retail',
    title: 'Retail',
    tagline: 'General retail shops & mini-marts',
    summary: 'Speed up counter billing, prevent stockouts, and control daily cash and Zaad/eDahab drawers across one or more shops.',
    workflows: ['Fast barcode POS counter', 'Daily shift cash reconciliation', 'Low-stock alerts & quick POs'],
    recommendedModules: ['POS', 'Inventory', 'Finance', 'Customers'],
  },
  {
    slug: 'wholesale',
    title: 'Wholesale',
    tagline: 'Bulk distribution & credit terms',
    summary: 'Manage tiered wholesale pricing, credit limits for trade buyers, partial invoice settlements, and bulk warehouse dispatches.',
    workflows: ['Wholesale price tiers & minimum prices', 'Customer credit & receivable ledger', 'A4 tax invoices & delivery statements'],
    recommendedModules: ['Sales', 'Customers', 'Inventory', 'Accounting'],
  },
  {
    slug: 'restaurants',
    title: 'Restaurants',
    tagline: 'Dining rooms, kitchens & takeaway counters',
    summary: 'Ring up orders quickly, track daily ingredient purchases, control staff shifts, and close daily registers with zero confusion.',
    workflows: ['Fast visual menu POS', 'Ingredient cost & expense logging', 'Shift & staff attendance tracking'],
    recommendedModules: ['POS', 'Purchases', 'Employees', 'Finance'],
  },
  {
    slug: 'cafes',
    title: 'Cafés',
    tagline: 'Coffee shops, bakeries & quick service',
    summary: 'Keep queues moving with one-tap item tiles, split mobile money payments, and automatic daily profit summaries.',
    workflows: ['One-tap beverage & pastry POS', 'Zaad & eDahab split payments', 'Daily cashbook reconciliation'],
    recommendedModules: ['POS', 'Sales', 'Finance', 'Reports'],
  },
  {
    slug: 'pharmacies',
    title: 'Pharmacies',
    tagline: 'Batch numbers, expiry dates & medicine stock',
    summary: 'Protect patient safety and prevent expired stock losses with batch tracking, expiry alerts, and regulated supplier logs.',
    workflows: ['Batch & expiry date warnings', 'Supplier purchase order tracking', 'Detailed sales & margin reports'],
    recommendedModules: ['Inventory', 'Purchases', 'POS', 'Reports'],
  },
  {
    slug: 'supermarkets',
    title: 'Supermarkets',
    tagline: 'High-SKU aisles & multi-lane checkouts',
    summary: 'Synchronize thousands of SKUs, multiple POS lanes, warehouse back-stock, and multi-currency USD/SOS/SLS pricing.',
    workflows: ['Multi-lane barcode POS', 'Multi-warehouse stock transfers', 'Role-scoped cashier permissions'],
    recommendedModules: ['POS', 'Inventory', 'Employees', 'Accounting'],
  },
  {
    slug: 'electronics',
    title: 'Electronics',
    tagline: 'Phones, laptops, accessories & warranties',
    summary: 'Track unit costs, serial items, customer warranty records, and installment payment balances per invoice.',
    workflows: ['High-value item & serial tracking', 'Installment & receivable ledger', 'Supplier warranty & return notes'],
    recommendedModules: ['Sales', 'Customers', 'Inventory', 'CRM'],
  },
  {
    slug: 'clothing',
    title: 'Clothing',
    tagline: 'Apparel sizes, colors & seasonal stock',
    summary: 'Organize size and color variants cleanly, track seasonal collections across branches, and run loyalty discounts.',
    workflows: ['Size & color product variants', 'Inter-branch stock balancing', 'VIP loyalty & seasonal promos'],
    recommendedModules: ['Inventory', 'POS', 'CRM', 'Reports'],
  },
  {
    slug: 'hardware',
    title: 'Hardware',
    tagline: 'Building materials, cement & tools',
    summary: 'Handle unit conversions (bags, tons, pieces), contractor credit accounts, and yard dispatch records accurately.',
    workflows: ['Multi-unit packaging conversion', 'Contractor credit & debt statements', 'Supplier bulk PO management'],
    recommendedModules: ['Purchases', 'Customers', 'Inventory', 'Finance'],
  },
  {
    slug: 'distribution',
    title: 'Distribution',
    tagline: 'Regional depots, fleet reps & route sales',
    summary: 'Coordinate central warehouses, field sales teams, commission payouts, and multi-city branch settlements.',
    workflows: ['Warehouse-to-depot transfers', 'Sales rep commissions & payroll', 'Consolidated regional P&L'],
    recommendedModules: ['Inventory', 'Payroll', 'Sales', 'Accounting'],
  },
  {
    slug: 'service-businesses',
    title: 'Service businesses',
    tagline: 'Repairs, clinics, salons & bookings',
    summary: 'Schedule customer bookings, bill labor alongside spare parts, manage technicians, and track recurring expenses.',
    workflows: ['Service catalog & booking queue', 'Parts + labor invoicing', 'Staff commissions & attendance'],
    recommendedModules: ['Sales', 'CRM', 'Employees', 'Finance'],
  },
];

export const FAQ_ITEMS: { question: string; answer: string }[] = [
  {
    question: 'Does GanacsiPro support USD, SOS, and configurable SLS currencies?',
    answer:
      'Yes. During business registration and inside Workspace Settings, you can select USD, SOS, or configurable SLS as your default reporting currency alongside secondary currency conversion.',
  },
  {
    question: 'How do ZAAD, eDahab, and Bank Transfer subscription payments work?',
    answer:
      'After selecting your subscription plan in Step 6, Step 7 displays the active payment instructions and invoice total. Submit your ZAAD, eDahab, or Bank Transfer reference number and upload proof for manual verification by our Finance team before workspace activation.',
  },
  {
    question: 'Can I save my business registration application and continue later?',
    answer:
      'Yes. You can save your progress at any step during the 10-step registration wizard and return later using your registered owner login without losing uploaded details or branch configurations.',
  },
  {
    question: 'How long does business application review take?',
    answer:
      'Once your application dossier and payment proof are submitted, our Application Reviewers verify your business details and documents. If corrections are needed, you receive an instant notification and can edit and resubmit directly.',
  },
  {
    question: 'Do my staff get separate logins for POS and the Business Portal?',
    answer:
      'Yes. Owners can provision cashiers, inventory managers, accountants, and branch managers with role-based permissions tailored to your active subscription plan limits.',
  },
];
