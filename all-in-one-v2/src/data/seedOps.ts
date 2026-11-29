import {
  Account, ActivityItem, Advance, Asset, AttendanceRecord, Batch, Booking,
  Commission, Employee, Expense, ExpenseCategory, JournalEntry, MaintenanceRecord,
  NotificationItem, PayrollRun, ReminderItem, ServiceItem, Shift, StockAdjustment,
  StockMovement, StockTransfer, SupportTicket, TaskItem, Transaction,
} from '@/src/types/store';

export const SEED_EXPENSE_CATEGORIES: ExpenseCategory[] = [
  { id: 'ec-rent', name: 'Rent & Shop Lease', icon: '🏪', budget: 0 },
  { id: 'ec-salaries', name: 'Staff Salaries', icon: '👥', budget: 0 },
  { id: 'ec-utilities', name: 'Electricity & Water', icon: '⚡', budget: 0 },
  { id: 'ec-transport', name: 'Delivery & Fuel', icon: '🚚', budget: 0 },
  { id: 'ec-other', name: 'Supplies & Maintenance', icon: '🛠️', budget: 0 },
];

export const SEED_EXPENSES: Expense[] = [];

export const SEED_ACCOUNTS: Account[] = [
  { id: 'acc-cash', name: 'Main Cash Register', type: 'cash', currency: 'USD', openingBalance: 0, branchId: 'br-main' },
  { id: 'acc-zaad', name: 'Zaad Merchant Wallet', type: 'zaad', currency: 'USD', openingBalance: 0, branchId: 'br-main' },
  { id: 'acc-edahab', name: 'eDahab Merchant', type: 'edahab', currency: 'USD', openingBalance: 0, branchId: 'br-main' },
  { id: 'acc-bank', name: 'Bank Settlement Account', type: 'bank', currency: 'USD', openingBalance: 0, branchId: 'br-main' },
];

export const SEED_TRANSACTIONS: Transaction[] = [];
export const SEED_JOURNAL: JournalEntry[] = [];
export const SEED_MOVEMENTS: StockMovement[] = [];
export const SEED_TRANSFERS: StockTransfer[] = [];
export const SEED_ADJUSTMENTS: StockAdjustment[] = [];
export const SEED_BATCHES: Batch[] = [];
export const SEED_EMPLOYEES: Employee[] = [];
export const SEED_ATTENDANCE: AttendanceRecord[] = [];
export const SEED_SHIFTS: Shift[] = [];
export const SEED_PAYROLL: PayrollRun[] = [];
export const SEED_ADVANCES: Advance[] = [];
export const SEED_COMMISSIONS: Commission[] = [];
export const SEED_ASSETS: Asset[] = [];
export const SEED_MAINTENANCE: MaintenanceRecord[] = [];
export const SEED_SERVICES: ServiceItem[] = [];
export const SEED_BOOKINGS: Booking[] = [];
export const SEED_TASKS: TaskItem[] = [];
export const SEED_REMINDERS: ReminderItem[] = [];
export const SEED_NOTIFICATIONS: NotificationItem[] = [];
export const SEED_TICKETS: SupportTicket[] = [];
export const SEED_ACTIVITY: ActivityItem[] = [];
