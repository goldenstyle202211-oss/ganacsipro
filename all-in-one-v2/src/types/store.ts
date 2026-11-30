export type CurrencyCode = 'USD' | 'SOS' | 'SLS';
export type LanguageCode = 'en' | 'so';
export type WorkspaceChannel = 'retail' | 'wholesale';
export type UserRole =
  | 'owner'
  | 'admin'
  | 'manager'
  | 'cashier'
  | 'accountant'
  | 'inventory'
  | 'sales';

export type PaymentMethod = 'cash' | 'zaad' | 'edahab' | 'bank' | 'card' | 'credit';

export interface Session {
  name: string;
  email: string;
  phone: string;
  role: UserRole;
  avatar?: string;
}

export interface BiometricCredential {
  id: string;
  deviceName: string;
  method: 'faceid' | 'fingerprint' | 'passkey';
  enrolledAt: string;
  lastVerifiedAt?: string;
  mode: 'webauthn' | 'device';
}

export interface AppPrefs {
  language: LanguageCode;
  theme: 'light' | 'dark';
  displayCurrency: CurrencyCode;
  onboarded: boolean;
  activeBranchId: string;
  authenticated: boolean;
  workspaceChannel?: WorkspaceChannel;
  dashboardWidgets: {
    hero: boolean;
    kpis: boolean;
    analytics: boolean;
    quickActions: boolean;
    paymentMix: boolean;
    alerts: boolean;
    activity: boolean;
  };
  pinEnabled: boolean;
  biometricEnabled: boolean;
  biometricCredential?: BiometricCredential | null;
  biometricRequireOn?: {
    appUnlock: boolean;
    sensitiveActions: boolean;
    payments: boolean;
  };
  twoFactorEnabled: boolean;
  autoBackup: boolean;
}

export type DocumentTemplateLayout = 'modern' | 'classic' | 'compact';
export type DocumentTemplateFont = 'sans' | 'serif' | 'mono';

export interface DocumentTemplateConfig {
  layout: DocumentTemplateLayout;
  accentColor: string;
  fontStyle: DocumentTemplateFont;
  invoiceTitle: string;
  receiptTitle: string;
  headerNote: string;
  showLogo: boolean;
  showBusinessContact: boolean;
  showTaxId: boolean;
  showCustomerInfo: boolean;
  showCashierAndBranch: boolean;
  showSku: boolean;
  showDiscountColumn: boolean;
  showTaxRow: boolean;
  showPaymentBreakdown: boolean;
  showQrCode: boolean;
  showSignatureLine: boolean;
}

export type BrandSurfaceStyle = 'default' | 'navy' | 'glass' | 'dark';

export interface BrandThemeConfig {
  primaryColor: string;
  secondaryColor: string;
  surfaceAccent: string;
  surfaceStyle: BrandSurfaceStyle;
}

export interface BusinessProfile {
  name: string;
  brandTagline?: string;
  category: string;
  phone: string;
  email: string;
  website: string;
  regNo: string;
  country: string;
  region: string;
  city: string;
  address: string;
  description: string;
  currency: CurrencyCode;
  secondaryCurrency: CurrencyCode;
  taxName: string;
  taxRate: number;
  taxInclusive: boolean;
  dateFormat: string;
  numberFormat: string;
  fyStart: string;
  invoicePrefix: string;
  receiptFooter: string;
  receiptSize: '58mm' | '80mm' | 'A4';
  logo?: string;
  documentTemplate?: DocumentTemplateConfig;
  brandTheme?: BrandThemeConfig;
  allowNegativeStock?: boolean;
  enabledPaymentMethods: {
    cash: boolean;
    zaad: boolean;
    edahab: boolean;
    bank: boolean;
    card: boolean;
    credit: boolean;
  };
}

export interface Branch {
  id: string;
  name: string;
  location: string;
  phone: string;
  manager: string;
  warehouseId: string;
  isMain?: boolean;
}

export interface Warehouse {
  id: string;
  name: string;
  location: string;
  manager: string;
  branchId: string;
  phone: string;
  status?: 'active' | 'inactive';
  notes?: string;
}

export interface Category {
  id: string;
  name: string;
  emoji: string;
  image?: string;
  parentId?: string | null;
}

export interface Brand {
  id: string;
  name: string;
  country: string;
  status: 'active' | 'inactive';
  notes?: string;
}

export interface Unit {
  id: string;
  name: string;
  short: string;
  factor: number;
  unitCategory: string;
  aliases?: string[];
  status?: 'active' | 'inactive';
}

export interface WholesalePackUnit {
  id: string;
  name: string;
  short: string;
  unitCategory: string;
  baseUnitShort: string;
  factor: number;
  aliases?: string[];
  status: 'active' | 'inactive';
}

export interface ProductVariant {
  id: string;
  name: string;
  price: number;
  wholesalePrice?: number;
  purchasePrice?: number;
  stock?: number;
  sku?: string;
}

export interface WholesalePriceTier {
  id: string;
  minQty: number;
  maxQty: number | null;
  unitPrice: number;
}

export interface ProductUnitConversion {
  id: string;
  unitShort: string;
  unitName: string;
  conversionRate: number;
  purpose: 'purchase' | 'retail' | 'wholesale' | 'additional';
}

export interface Product {
  id: string;
  name: string;
  slug?: string;
  sku: string;
  barcode: string;
  barcodeSymbology?: string;
  categoryId: string;
  subCategory?: string;
  brand: string;
  description?: string;
  image?: string;
  images?: string[];
  storeId?: string;
  sellingType?: 'retail' | 'wholesale' | 'both';
  productType?: 'single' | 'variable';
  purchasePrice: number;
  purchaseUnitCost?: number;
  price: number;
  wholesalePrice: number;
  minPrice: number;
  minWholesalePrice?: number;
  minWholesaleQty?: number;
  allowQuantityPricing?: boolean;
  wholesaleTiers?: WholesalePriceTier[];
  applyTax?: boolean;
  taxType?: 'exclusive' | 'inclusive' | 'none';
  taxRate: number;
  discountType?: 'none' | 'fixed' | 'percent';
  discountValue?: number;
  unit: string;
  unitCategory?: string;
  purchaseUnit?: string;
  purchaseConversionRate?: number;
  retailUnit?: string;
  retailConversionRate?: number;
  wholesaleUnit?: string;
  unitsPerPack?: number;
  unitConversions?: ProductUnitConversion[];
  stock: number;
  openingStock?: number;
  openingStockUnit?: string;
  minStock?: number;
  maxStock?: number;
  stockLocation?: string;
  trackInventory?: boolean;
  reserved: number;
  reorderLevel: number;
  supplierId: string;
  warehouseId: string;
  status: 'active' | 'inactive';
  emoji: string;
  expiry: boolean;
  batch: boolean;
  warranty?: string;
  manufacturer?: string;
  manufacturedDate?: string;
  expiryDate?: string;
  weight?: string;
  dimensions?: string;
  batchNo?: string;
  batchInfo?: string;
  createdBy?: string;
  createdAt?: string;
  variants: ProductVariant[];
}

export interface CustomerGroup {
  id: string;
  name: string;
  discount: number;
  color: string;
}

export interface Customer {
  id: string;
  name: string;
  phone: string;
  email: string;
  address: string;
  groupId: string;
  openingBalance: number;
  creditLimit: number;
  notes: string;
  loyaltyPoints: number;
}

export interface Supplier {
  id: string;
  code?: string;
  name: string;
  company: string;
  phone: string;
  email: string;
  address: string;
  taxNo: string;
  openingBalance: number;
  paymentTerms?: string;
  currency?: CurrencyCode;
  notes: string;
}

export interface SaleLineItem {
  productId: string;
  name: string;
  sku?: string;
  qty: number;
  saleMode?: 'retail' | 'wholesale';
  unitCategory?: string;
  unitShort?: string;
  unitFactor?: number;
  baseQty?: number;
  price: number;
  purchaseCost?: number;
  retailCost?: number;
  discountType?: 'amount' | 'percent';
  discountValue?: number;
  unitDiscount?: number;
  unitCost?: number;
  discount: number;
  total: number;
}

export interface SalePayment {
  method: PaymentMethod;
  amount: number;
  accountId: string;
  date: string;
}

export interface Sale {
  id: string;
  number: string;
  customerId: string;
  customerName: string;
  customerPhone?: string;
  supplierId?: string;
  supplierName?: string;
  date: string;
  branchId: string;
  employee: string;
  createdBy?: string;
  saleMode?: 'retail' | 'wholesale' | 'mixed';
  items: SaleLineItem[];
  grossSubtotal?: number;
  itemDiscountTotal?: number;
  subtotal: number;
  discount: number;
  tax: number;
  shipping?: number;
  total: number;
  totalPurchaseCost?: number;
  expectedProfit?: number;
  paid: number;
  payments: SalePayment[];
  status: 'paid' | 'partial' | 'unpaid' | 'cancelled';
  orderStatus?: 'completed' | 'confirmed' | 'pending' | 'draft' | 'cancelled';
  notes: string;
}

export interface SaleReturn {
  id: string;
  saleId: string;
  invoiceNumber: string;
  productId: string;
  productName: string;
  qty: number;
  amount: number;
  reason: string;
  refundMethod: PaymentMethod;
  date: string;
  branchId?: string;
}

export type PurchaseOrderStatus =
  | 'draft'
  | 'pending_approval'
  | 'approved'
  | 'ordered'
  | 'partially_received'
  | 'fully_received'
  | 'closed'
  | 'cancelled';

export type StockReceivingStatus =
  | 'pending_delivery'
  | 'receiving'
  | 'partially_received'
  | 'received'
  | 'inspected'
  | 'stock_posted';

export type PurchasePaymentStatus = 'unpaid' | 'partial' | 'paid';

export type LandedCostAllocationMethod = 'by_quantity' | 'by_value' | 'equal';

export type InspectionStatus = 'pending' | 'passed' | 'partial_damage' | 'failed';

export interface PurchaseDocumentAttachment {
  id: string;
  type: 'supplier_invoice' | 'purchase_order_pdf' | 'delivery_note' | 'grn' | 'other';
  name: string;
  mimeType: string;
  size: number;
  dataUrl?: string;
  uploadedAt: string;
}

export interface PurchasePaymentEntry {
  id: string;
  date: string;
  amount: number;
  method: PaymentMethod;
  accountId: string;
  reference?: string;
  note?: string;
  recordedBy?: string;
}

export interface PurchaseLineItem {
  id?: string;
  productId: string;
  name: string;
  sku?: string;
  barcode?: string;
  brand?: string;
  /** Ordered quantity in Purchase Unit */
  qty: number;
  orderedQty?: number;
  receivedQty?: number;
  remainingQty?: number;
  bonusQty?: number;
  damagedQty?: number;
  shortageQty?: number;
  unitCategory?: string;
  purchaseUnit?: string;
  unitShort?: string;
  baseUnit?: string;
  unitFactor?: number;
  conversionFactor?: number;
  baseQty?: number;
  receivedBaseQty?: number;
  cost: number;
  catalogCost?: number;
  discount?: number;
  discountType?: 'amount' | 'percent';
  discountValue?: number;
  tax?: number;
  taxType?: 'amount' | 'percent';
  taxValue?: number;
  netUnitCost?: number;
  allocatedLandedCost?: number;
  finalCostPerBaseUnit?: number;
  total?: number;
  batchNumber?: string;
  manufacturingDate?: string;
  expiryDate?: string;
}

export interface GoodsReceivedItem {
  productId: string;
  productName: string;
  sku?: string;
  purchaseUnit: string;
  baseUnit: string;
  conversionFactor: number;
  orderedQty: number;
  receivedQty: number;
  bonusQty: number;
  damagedQty: number;
  shortageQty: number;
  remainingQty: number;
  postedBaseQty: number;
  finalCostPerBaseUnit?: number;
  batchNumber?: string;
  manufacturingDate?: string;
  expiryDate?: string;
}

export interface GoodsReceivedNote {
  id: string;
  grnNumber: string;
  purchaseId: string;
  poNumber: string;
  supplierId: string;
  supplierName: string;
  warehouseId: string;
  warehouseName: string;
  branchId?: string;
  receivedDate: string;
  receivedBy: string;
  receivingStatus: StockReceivingStatus;
  inspectionStatus: InspectionStatus;
  stockPosted: boolean;
  notes?: string;
  items: GoodsReceivedItem[];
  createdAt: string;
}

export interface SupplierLedgerEntry {
  id: string;
  supplierId: string;
  supplierName: string;
  date: string;
  type: 'purchase_bill' | 'payment' | 'purchase_return' | 'opening_balance' | 'adjustment';
  reference: string;
  purchaseId?: string;
  description: string;
  debit: number;
  credit: number;
  balanceAfter?: number;
  branchId?: string;
}

export interface Purchase {
  id: string;
  number: string;
  reference?: string;
  purchaseReference?: string;
  supplierId: string;
  supplierName: string;
  supplierCode?: string;
  supplierContact?: string;
  supplierAddress?: string;
  supplierPaymentTerms?: string;
  currency?: CurrencyCode;
  exchangeRate?: number;
  warehouseId: string;
  branchId?: string;
  createdBy?: string;
  receivedBy?: string;
  purchaser?: string;
  date: string;
  expectedDeliveryDate?: string;
  receivedDate?: string;
  dueDate?: string;
  items: PurchaseLineItem[];
  grossSubtotal?: number;
  itemDiscountTotal?: number;
  subtotal: number;
  discount: number;
  orderDiscountType?: 'amount' | 'percent';
  orderDiscountValue?: number;
  tax: number;
  orderTaxType?: 'amount' | 'percent';
  orderTaxValue?: number;
  shipping?: number;
  customsDuty?: number;
  handlingCharges?: number;
  otherExpenses?: number;
  landedCostMethod?: LandedCostAllocationMethod;
  totalLandedCost?: number;
  total: number;
  paid: number;
  paymentMethod?: PaymentMethod;
  paymentAccountId?: string;
  transactionReference?: string;
  paymentDate?: string;
  payments?: PurchasePaymentEntry[];
  orderedBaseUnits?: number;
  receivedBaseUnits?: number;
  remainingBaseUnits?: number;
  poStatus?: PurchaseOrderStatus;
  receivingStatus?: StockReceivingStatus;
  paymentStatus?: PurchasePaymentStatus;
  inspectionStatus?: InspectionStatus;
  batchNumber?: string;
  manufacturingDate?: string;
  expiryDate?: string;
  receivingNotes?: string;
  attachments?: PurchaseDocumentAttachment[];
  stockPosted?: boolean;
  accountingPosted?: boolean;
  /** Legacy derived status for backward compatibility across mobile/reports */
  status: 'received' | 'ordered' | 'draft' | 'partial' | 'unpaid';
  notes?: string;
}

export interface DebtPayment {
  id: string;
  date: string;
  amount: number;
  method: PaymentMethod;
  accountId: string;
  note?: string;
}

export interface Debt {
  id: string;
  type: 'receivable' | 'payable';
  partyId: string;
  partyName: string;
  reference: string;
  original: number;
  paid: number;
  dueDate: string;
  branchId: string;
  notes: string;
  payments?: DebtPayment[];
}

export interface ExpenseCategory {
  id: string;
  name: string;
  icon: string;
  image?: string;
  budget: number;
}

export interface Expense {
  id: string;
  amount: number;
  categoryId: string;
  accountId: string;
  date: string;
  payee: string;
  note: string;
  receipt?: string;
  branchId?: string;
}

export interface Account {
  id: string;
  name: string;
  type: 'cash' | 'bank' | 'zaad' | 'edahab';
  currency: CurrencyCode;
  openingBalance: number;
  branchId: string;
}

export interface Transaction {
  id: string;
  date: string;
  description: string;
  accountId: string;
  type: 'income' | 'expense' | 'transfer';
  amount: number;
  reference: string;
  category: string;
  branchId?: string;
}

export interface JournalLine {
  account: string;
  debit: number;
  credit: number;
}

export interface JournalEntry {
  id: string;
  date: string;
  reference: string;
  memo: string;
  lines: JournalLine[];
  posted: boolean;
  branchId?: string;
}

export interface StockMovement {
  id: string;
  productId: string;
  productName: string;
  date: string;
  type: 'purchase' | 'sale' | 'damage' | 'transfer' | 'count' | 'opening';
  qty: number;
  warehouse: string;
  reference: string;
  user: string;
  branchId?: string;
}

export interface StockTransfer {
  id: string;
  reference: string;
  fromWarehouseId: string;
  toWarehouseId: string;
  productId: string;
  productName: string;
  qty: number;
  date: string;
  status: 'completed' | 'in_transit';
}

export interface StockAdjustment {
  id: string;
  reference: string;
  productId: string;
  productName: string;
  type: 'damage' | 'count' | 'correction';
  qty: number;
  reason: string;
  date: string;
  user: string;
  branchId?: string;
}

export interface Batch {
  id: string;
  batchNo: string;
  productId: string;
  productName: string;
  qty: number;
  expiry: string;
  supplier: string;
  branchId?: string;
}

export interface Employee {
  id: string;
  name: string;
  jobTitle: string;
  branchId: string;
  phone: string;
  email: string;
  address: string;
  startDate: string;
  salary: number;
  allowances: number;
  employmentType: 'Full time' | 'Part time' | 'Contract' | 'Casual';
  status: 'active' | 'onleave' | 'inactive';
  emergencyContact: string;
  role: UserRole;
}

export interface AttendanceRecord {
  id: string;
  employeeId: string;
  date: string;
  checkIn: string;
  checkOut: string;
  status: 'present' | 'late' | 'absent';
}

export interface Shift {
  id: string;
  name: string;
  employeeId: string;
  day: string;
  start: string;
  end: string;
  branchId: string;
}

export interface PayrollLine {
  employeeId: string;
  employeeName: string;
  basic: number;
  allowances: number;
  advances: number;
  commission: number;
  deductions: number;
  net: number;
}

export interface PayrollRun {
  id: string;
  period: string;
  employees: number;
  gross: number;
  deductions: number;
  net: number;
  status: 'paid' | 'pending';
  date: string;
  lines: PayrollLine[];
  branchId?: string;
}

export interface Advance {
  id: string;
  employeeId: string;
  amount: number;
  date: string;
  reason: string;
  status: 'paid' | 'pending';
}

export interface Commission {
  id: string;
  period: string;
  employeeId: string;
  amount: number;
  status: 'paid' | 'pending';
}

export interface Asset {
  id: string;
  name: string;
  code: string;
  category: 'Vehicles' | 'Equipment' | 'IT Equipment' | 'Fixtures' | 'Furniture';
  purchaseDate: string;
  cost: number;
  currentValue: number;
  assignedTo: string;
  branchId: string;
  condition: 'Excellent' | 'Good' | 'Needs service' | 'Poor';
  maintenanceSchedule: string;
  warrantyExpiry: string;
  notes: string;
}

export interface MaintenanceRecord {
  id: string;
  assetId: string;
  assetName: string;
  date: string;
  type: 'Service' | 'Repair' | 'Oil change' | 'Inspection';
  cost: number;
  technician: string;
  notes: string;
}

export interface ServiceItem {
  id: string;
  name: string;
  category: string;
  price: number;
  duration: number;
  employeeId: string;
  description: string;
  branchId?: string;
}

export interface Booking {
  id: string;
  customerId: string;
  serviceId: string;
  date: string;
  time: string;
  employeeId: string;
  price: number;
  notes: string;
  status: 'scheduled' | 'completed' | 'cancelled';
  branchId?: string;
}

export interface TaskItem {
  id: string;
  title: string;
  assignee: string;
  priority: 'high' | 'medium' | 'low';
  dueDate: string;
  description: string;
  status: 'todo' | 'in_progress' | 'done';
  branchId?: string;
}

export interface ReminderItem {
  id: string;
  title: string;
  time: string;
  repeat: 'Daily' | 'Weekly' | 'Monthly';
  completed: boolean;
  branchId?: string;
}

export interface NotificationItem {
  id: string;
  type: 'sale' | 'stock' | 'debt' | 'system' | 'expiry';
  title: string;
  body: string;
  date: string;
  read: boolean;
  link: string;
  branchId?: string;
}

export interface SupportTicket {
  id: string;
  subject: string;
  category: string;
  message: string;
  status: 'open' | 'resolved';
  date: string;
  thread: { id: string; sender: 'user' | 'support'; text: string; date: string }[];
}

export interface ActivityItem {
  id: string;
  actor: string;
  action: string;
  target: string;
  subtitle: string;
  type: 'sale' | 'payment' | 'purchase' | 'expense' | 'transfer';
  date: string;
  branchId?: string;
}

export interface CartItem {
  productId: string;
  name: string;
  price: number;
  qty: number;
  discount: number;
  emoji: string;
  unit: string;
  saleMode?: 'retail' | 'wholesale';
  unitFactor?: number;
}

export interface AiMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  date: string;
}

export interface SubscriptionState {
  plan: string;
  status: 'active' | 'trial' | 'pending' | 'expired' | 'suspended';
  renewalDate: string;
  invoices: {
    id: string;
    number: string;
    plan: string;
    amount: number;
    date: string;
    method: string;
    status: 'paid' | 'pending' | 'submitted' | 'failed';
  }[];
}

export interface AppState {
  session: Session;
  prefs: AppPrefs;
  business: BusinessProfile;
  branches: Branch[];
  warehouses: Warehouse[];
  categories: Category[];
  brands: Brand[];
  units: Unit[];
  wholesalePackUnits: WholesalePackUnit[];
  products: Product[];
  customers: Customer[];
  customerGroups: CustomerGroup[];
  suppliers: Supplier[];
  sales: Sale[];
  saleReturns: SaleReturn[];
  purchases: Purchase[];
  goodsReceivedNotes?: GoodsReceivedNote[];
  supplierLedger?: SupplierLedgerEntry[];
  debts: Debt[];
  expenseCategories: ExpenseCategory[];
  expenses: Expense[];
  accounts: Account[];
  transactions: Transaction[];
  journalEntries: JournalEntry[];
  stockMovements: StockMovement[];
  stockTransfers: StockTransfer[];
  stockAdjustments: StockAdjustment[];
  batches: Batch[];
  employees: Employee[];
  attendance: AttendanceRecord[];
  shifts: Shift[];
  payrollRuns: PayrollRun[];
  advances: Advance[];
  commissions: Commission[];
  assets: Asset[];
  maintenance: MaintenanceRecord[];
  services: ServiceItem[];
  bookings: Booking[];
  tasks: TaskItem[];
  reminders: ReminderItem[];
  notifications: NotificationItem[];
  tickets: SupportTicket[];
  activity: ActivityItem[];
  rolePermissions: Record<UserRole, string[]>;
  cart: CartItem[];
  cartCustomerId: string;
  cartDiscount: number;
  lastSaleId: string | null;
  aiMessages: AiMessage[];
  subscription: SubscriptionState;
  sessions: { id: string; device: string; location: string; lastActive: string; current: boolean }[];
}
