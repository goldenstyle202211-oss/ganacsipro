/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { Toaster } from 'sonner';
import { SpeedInsights } from '@vercel/speed-insights/react';
import { AppProvider } from '@/src/store/AppStore';
import { BusinessPortalRouter } from '@/src/Business/routes/BusinessRoutes';
import { AdminRoutes } from '@/src/Admin/routes/AdminRoutes';
import { LandingWebsitePage } from '@/src/pages/website/LandingWebsitePage';
import { RegisterWizardPage } from '@/src/pages/website/RegisterWizardPage';
import {
  AboutPage,
  ContactPage,
  FaqPage,
  FeaturesCatalogPage,
  HowItWorksPage,
  PricingPage,
  SolutionsCatalogPage,
} from '@/src/pages/website/WebsiteCatalogPages';
import { LegalDocumentPage, WebsiteLoginPage } from '@/src/pages/website/LegalAndLoginPages';
import { LanguageScreen, OnboardingScreen, SplashScreen, WelcomeScreen } from '@/src/pages/entry/EntryScreens';
import {
  ForgotPasswordScreen, LoginScreen, RegisterScreen, ResetPasswordScreen,
} from '@/src/pages/auth/AuthScreens';
import {
  BranchStep, BusinessStep, CategoryStep, CompleteStep, CurrencyStep,
  LocationStep, TeamStep,
} from '@/src/pages/setup/SetupScreens';
import { DashboardScreen } from '@/src/pages/dashboard/DashboardScreen';
import { MoreScreen } from '@/src/pages/dashboard/MoreScreen';
import { HelpScreen, NotificationsScreen } from '@/src/pages/dashboard/NotificationsHelpScreens';
import {
  InvoicesScreen, ReturnsScreen, SaleDetailScreen, SaleFormScreen, SalesListScreen,
} from '@/src/pages/sales/SalesScreens';
import { PaymentScreen, PosScreen, SuccessScreen, ZReportScreen } from '@/src/pages/pos/PosScreens';
import {
  BrandsScreen, CategoriesScreen, ProductDetailScreen, ProductFormScreen, ProductsListScreen,
  UnitsScreen, VariantsScreen, WholesalePackUnitsScreen,
} from '@/src/pages/inventory/ProductsScreens';
import {
  AdjustmentsScreen, BatchesScreen, ExpiryScreen, InventoryDashboard, LowStockScreen,
  MovementsScreen, StockLevelsScreen, TransfersScreen, WarehousesScreen,
} from '@/src/pages/inventory/InventoryScreens';
import {
  PurchaseDetailScreen, PurchaseFormScreen, PurchasesScreen, SupplierDetailScreen,
  SupplierFormScreen, SuppliersScreen,
} from '@/src/pages/purchases/PurchasesScreens';
import {
  CustomerDetailScreen, CustomerFormScreen, CustomerGroupsScreen, CustomersScreen,
  LoyaltyScreen,
} from '@/src/pages/customers/CustomersScreens';
import {
  DebtDetailScreen, DebtLedgerScreen, DebtsScreen, ExpenseCategoriesScreen,
  ExpenseDetailScreen, ExpenseFormScreen, ExpensesScreen, RecordPaymentScreen,
} from '@/src/pages/finance/DebtsExpensesScreens';
import {
  AccountsScreen, BalanceSheetScreen, CashFlowScreen, CashbookScreen, FinanceDashboard,
  FundTransfersScreen, JournalScreen, LedgerScreen, ProfitLossScreen, TransactionsScreen,
  TrialBalanceScreen,
} from '@/src/pages/finance/AccountingScreens';
import {
  AdvancesScreen, AttendanceHistoryScreen, AttendanceScreen, CheckInScreen,
  CommissionsScreen, EmployeeDetailScreen, EmployeeFormScreen, EmployeesListScreen,
  PayrollDetailScreen, PayrollRunsScreen, PayrollScreen, RolesScreen, ShiftsScreen,
} from '@/src/pages/team/TeamScreens';
import { UserFormScreen, UsersListScreen } from '@/src/pages/team/UsersScreens';
import {
  AssetDetailScreen, AssetFormScreen, AssetsScreen, BookingDetailScreen,
  BookingFormScreen, BookingsScreen, MaintenanceScreen, RemindersScreen,
  ServiceFormScreen, ServicesScreen, TaskDetailScreen, TaskFormScreen, TasksScreen,
  WarrantiesScreen,
} from '@/src/pages/tools/ToolsScreens';
import {
  AiChatScreen, AiHubScreen, AiInsightsScreen, AiRecommendationsScreen,
  ReportScreen, ReportsHub,
} from '@/src/pages/tools/ReportsAiScreens';
import {
  BackupSettingsScreen, BranchesSettingsScreen, BrandThemeSettingsScreen, BusinessSettingsScreen,
  CurrencySettingsScreen, InvoiceSettingsScreen, NotificationsSettingsScreen,
  PaymentMethodsSettingsScreen, ReceiptSettingsScreen, SecuritySettingsScreen,
  SettingsHub, TaxSettingsScreen, TemplateCustomizerScreen,
} from '@/src/pages/settings/SettingsScreens';
import {
  NewTicketScreen, ProfileEditScreen, ProfileScreen, ProfileSecurityScreen,
  ProfileSessionsScreen, SubscriptionInvoicesScreen, SubscriptionPaymentScreen,
  SubscriptionPlansScreen, SubscriptionScreen, SupportScreen, TicketDetailScreen,
} from '@/src/pages/settings/AccountScreens';

export default function App() {
  return (
    <AppProvider>
      <BrowserRouter>
        <Routes>
          {/* Public Marketing & Legal Website */}
          <Route path="/" element={<LandingWebsitePage />} />
          <Route path="/features" element={<FeaturesCatalogPage />} />
          <Route path="/features/:slug" element={<FeaturesCatalogPage />} />
          <Route path="/solutions" element={<SolutionsCatalogPage />} />
          <Route path="/solutions/:slug" element={<SolutionsCatalogPage />} />
          <Route path="/pricing" element={<PricingPage />} />
          <Route path="/how-it-works" element={<HowItWorksPage />} />
          <Route path="/about" element={<AboutPage />} />
          <Route path="/contact" element={<ContactPage />} />
          <Route path="/faq" element={<FaqPage />} />
          <Route path="/login" element={<WebsiteLoginPage />} />
          <Route path="/terms" element={<LegalDocumentPage type="terms" />} />
          <Route path="/privacy" element={<LegalDocumentPage type="privacy" />} />
          <Route path="/subscription-terms" element={<LegalDocumentPage type="subscription-terms" />} />
          <Route path="/refund-policy" element={<LegalDocumentPage type="refund-policy" />} />

          {/* 10-Step Business Registration Wizard */}
          <Route path="/register" element={<RegisterWizardPage />} />
          <Route path="/create-business" element={<Navigate to="/register" replace />} />
          <Route path="/create-business/step/:step" element={<Navigate to="/register" replace />} />

          {/* Super Admin Platform (/admin/*) */}
          <Route path="/admin/*" element={<AdminRoutes />} />

          {/* Entry & Onboarding */}
          <Route path="/mobile" element={<SplashScreen />} />
          <Route path="/mobile/splash" element={<SplashScreen />} />
          <Route path="/mobile/welcome" element={<WelcomeScreen />} />
          <Route path="/mobile/language" element={<LanguageScreen />} />
          <Route path="/mobile/onboarding" element={<OnboardingScreen />} />

          {/* Auth */}
          <Route path="/mobile/login" element={<LoginScreen />} />
          <Route path="/mobile/auth/login" element={<LoginScreen />} />
          <Route path="/mobile/register" element={<RegisterScreen />} />
          <Route path="/mobile/auth/register" element={<RegisterScreen />} />
          <Route path="/mobile/forgot-password" element={<ForgotPasswordScreen />} />
          <Route path="/mobile/auth/forgot-password" element={<ForgotPasswordScreen />} />
          <Route path="/mobile/reset-password" element={<ResetPasswordScreen />} />
          <Route path="/mobile/auth/reset-password" element={<ResetPasswordScreen />} />
          <Route path="/mobile/verify-email" element={<Navigate to="/mobile/setup/business" replace />} />
          <Route path="/mobile/auth/verify-email" element={<Navigate to="/mobile/setup/business" replace />} />
          <Route path="/mobile/verify-phone" element={<Navigate to="/mobile/setup/business" replace />} />
          <Route path="/mobile/auth/verify-phone" element={<Navigate to="/mobile/setup/business" replace />} />

          {/* Workspace Setup Wizard */}
          <Route path="/mobile/setup" element={<Navigate to="/mobile/setup/business" replace />} />
          <Route path="/mobile/setup/business" element={<BusinessStep />} />
          <Route path="/mobile/setup/category" element={<CategoryStep />} />
          <Route path="/mobile/setup/location" element={<LocationStep />} />
          <Route path="/mobile/setup/currency" element={<CurrencyStep />} />
          <Route path="/mobile/setup/branch" element={<BranchStep />} />
          <Route path="/mobile/setup/team" element={<TeamStep />} />
          <Route path="/mobile/setup/complete" element={<CompleteStep />} />

          {/* Core App Hub */}
          <Route path="/mobile/app" element={<Navigate to="/mobile/app/dashboard" replace />} />
          <Route path="/mobile/app/dashboard" element={<DashboardScreen />} />
          <Route path="/mobile/app/more" element={<MoreScreen />} />
          <Route path="/mobile/app/notifications" element={<NotificationsScreen />} />
          <Route path="/mobile/app/help" element={<HelpScreen />} />

          {/* Sales & POS */}
          <Route path="/mobile/app/sales" element={<SalesListScreen />} />
          <Route path="/mobile/app/sales/new" element={<SaleFormScreen />} />
          <Route path="/mobile/app/sales/edit/:id" element={<SaleFormScreen />} />
          <Route path="/mobile/app/sales/detail/:id" element={<SaleDetailScreen />} />
          <Route path="/mobile/app/sales/invoices" element={<InvoicesScreen />} />
          <Route path="/mobile/app/sales/returns" element={<ReturnsScreen />} />

          <Route path="/mobile/app/pos" element={<PosScreen />} />
          <Route path="/mobile/app/pos/payment" element={<PaymentScreen />} />
          <Route path="/mobile/app/pos/success" element={<SuccessScreen />} />
          <Route path="/mobile/app/pos/z-report" element={<ZReportScreen />} />

          {/* Products & Categories */}
          <Route path="/mobile/app/products" element={<ProductsListScreen />} />
          <Route path="/mobile/app/products/add" element={<ProductFormScreen />} />
          <Route path="/mobile/app/products/edit/:id" element={<ProductFormScreen />} />
          <Route path="/mobile/app/products/detail/:id" element={<ProductDetailScreen />} />
          <Route path="/mobile/app/products/variants" element={<VariantsScreen />} />
          <Route path="/mobile/app/products/categories" element={<CategoriesScreen />} />
          <Route path="/mobile/app/categories" element={<CategoriesScreen />} />
          <Route path="/mobile/app/products/brands" element={<BrandsScreen />} />
          <Route path="/mobile/app/products/units" element={<UnitsScreen />} />
          <Route path="/mobile/app/products/pack-units" element={<WholesalePackUnitsScreen />} />

          {/* Inventory */}
          <Route path="/mobile/app/inventory" element={<InventoryDashboard />} />
          <Route path="/mobile/app/inventory/stock" element={<StockLevelsScreen />} />
          <Route path="/mobile/app/inventory/low-stock" element={<LowStockScreen />} />
          <Route path="/mobile/app/inventory/expiry" element={<ExpiryScreen />} />
          <Route path="/mobile/app/inventory/movements" element={<MovementsScreen />} />
          <Route path="/mobile/app/inventory/adjustments" element={<AdjustmentsScreen />} />
          <Route path="/mobile/app/inventory/transfers" element={<TransfersScreen />} />
          <Route path="/mobile/app/inventory/warehouses" element={<WarehousesScreen />} />
          <Route path="/mobile/app/inventory/batches" element={<BatchesScreen />} />

          {/* Purchases & Suppliers */}
          <Route path="/mobile/app/purchases" element={<PurchasesScreen initialTab="all" />} />
          <Route path="/mobile/app/purchases/new" element={<PurchaseFormScreen />} />
          <Route path="/mobile/app/purchases/edit/:id" element={<PurchaseFormScreen />} />
          <Route path="/mobile/app/purchases/detail/:id" element={<PurchaseDetailScreen />} />
          <Route path="/mobile/app/purchases/orders" element={<PurchasesScreen initialTab="orders" />} />
          <Route path="/mobile/app/purchases/returns" element={<PurchasesScreen initialTab="returns" />} />
          <Route path="/mobile/app/suppliers" element={<SuppliersScreen />} />
          <Route path="/mobile/app/suppliers/add" element={<SupplierFormScreen />} />
          <Route path="/mobile/app/suppliers/detail/:id" element={<SupplierDetailScreen />} />

          {/* Customers & Loyalty */}
          <Route path="/mobile/app/customers" element={<CustomersScreen />} />
          <Route path="/mobile/app/customers/add" element={<CustomerFormScreen />} />
          <Route path="/mobile/app/customers/edit/:id" element={<CustomerFormScreen />} />
          <Route path="/mobile/app/customers/detail/:id" element={<CustomerDetailScreen />} />
          <Route path="/mobile/app/customers/groups" element={<CustomerGroupsScreen />} />
          <Route path="/mobile/app/customers/loyalty" element={<LoyaltyScreen />} />

          {/* Debts & Expenses */}
          <Route path="/mobile/app/debts" element={<DebtsScreen filterType="all" />} />
          <Route path="/mobile/app/debts/receivables" element={<DebtsScreen filterType="receivable" />} />
          <Route path="/mobile/app/debts/payables" element={<DebtsScreen filterType="payable" />} />
          <Route path="/mobile/app/debts/detail/:id" element={<DebtDetailScreen />} />
          <Route path="/mobile/app/debts/record-payment" element={<RecordPaymentScreen />} />
          <Route path="/mobile/app/debts/ledger" element={<DebtLedgerScreen />} />

          <Route path="/mobile/app/expenses" element={<ExpensesScreen />} />
          <Route path="/mobile/app/expenses/add" element={<ExpenseFormScreen />} />
          <Route path="/mobile/app/expenses/categories" element={<ExpenseCategoriesScreen />} />
          <Route path="/mobile/app/expenses/detail/:id" element={<ExpenseDetailScreen />} />

          {/* Accounting & Finance */}
          <Route path="/mobile/app/finance" element={<FinanceDashboard />} />
          <Route path="/mobile/app/finance/accounts" element={<AccountsScreen />} />
          <Route path="/mobile/app/finance/transactions" element={<TransactionsScreen />} />
          <Route path="/mobile/app/finance/transfers" element={<FundTransfersScreen />} />
          <Route path="/mobile/app/finance/cashbook" element={<CashbookScreen />} />
          <Route path="/mobile/app/finance/journal" element={<JournalScreen />} />
          <Route path="/mobile/app/finance/ledger" element={<LedgerScreen />} />
          <Route path="/mobile/app/finance/trial-balance" element={<TrialBalanceScreen />} />
          <Route path="/mobile/app/finance/profit-loss" element={<ProfitLossScreen />} />
          <Route path="/mobile/app/finance/balance-sheet" element={<BalanceSheetScreen />} />
          <Route path="/mobile/app/finance/cash-flow" element={<CashFlowScreen />} />

          {/* Team, Attendance, Shifts, Roles & Payroll */}
          <Route path="/mobile/app/employees" element={<EmployeesListScreen />} />
          <Route path="/mobile/app/employees/add" element={<EmployeeFormScreen />} />
          <Route path="/mobile/app/employees/edit/:id" element={<EmployeeFormScreen />} />
          <Route path="/mobile/app/employees/detail/:id" element={<EmployeeDetailScreen />} />
          <Route path="/mobile/app/employees/attendance" element={<AttendanceScreen />} />
          <Route path="/mobile/app/employees/shifts" element={<ShiftsScreen />} />
          <Route path="/mobile/app/employees/roles" element={<RolesScreen />} />
          <Route path="/mobile/app/attendance" element={<AttendanceScreen />} />
          <Route path="/mobile/app/attendance/check-in" element={<CheckInScreen />} />
          <Route path="/mobile/app/attendance/history" element={<AttendanceHistoryScreen />} />
          <Route path="/mobile/app/shifts" element={<ShiftsScreen />} />
          <Route path="/mobile/app/payroll" element={<PayrollScreen />} />
          <Route path="/mobile/app/payroll/runs" element={<PayrollRunsScreen />} />
          <Route path="/mobile/app/payroll/detail/:id" element={<PayrollDetailScreen />} />
          <Route path="/mobile/app/payroll/advances" element={<AdvancesScreen />} />
          <Route path="/mobile/app/payroll/commissions" element={<CommissionsScreen />} />
          <Route path="/mobile/app/users" element={<UsersListScreen />} />
          <Route path="/mobile/app/users/add" element={<UserFormScreen />} />
          <Route path="/mobile/app/users/edit/:id" element={<UserFormScreen />} />

          {/* Assets, Services, Bookings, Tasks, Reminders */}
          <Route path="/mobile/app/assets" element={<AssetsScreen />} />
          <Route path="/mobile/app/assets/add" element={<AssetFormScreen />} />
          <Route path="/mobile/app/assets/edit/:id" element={<AssetFormScreen />} />
          <Route path="/mobile/app/assets/detail/:id" element={<AssetDetailScreen />} />
          <Route path="/mobile/app/assets/maintenance" element={<MaintenanceScreen />} />
          <Route path="/mobile/app/assets/warranties" element={<WarrantiesScreen />} />

          <Route path="/mobile/app/services" element={<ServicesScreen />} />
          <Route path="/mobile/app/services/add" element={<ServiceFormScreen />} />
          <Route path="/mobile/app/services/edit/:id" element={<ServiceFormScreen />} />
          <Route path="/mobile/app/bookings" element={<BookingsScreen />} />
          <Route path="/mobile/app/bookings/add" element={<BookingFormScreen />} />
          <Route path="/mobile/app/bookings/edit/:id" element={<BookingFormScreen />} />
          <Route path="/mobile/app/bookings/detail/:id" element={<BookingDetailScreen />} />

          <Route path="/mobile/app/tasks" element={<TasksScreen />} />
          <Route path="/mobile/app/tasks/add" element={<TaskFormScreen />} />
          <Route path="/mobile/app/tasks/edit/:id" element={<TaskFormScreen />} />
          <Route path="/mobile/app/tasks/detail/:id" element={<TaskDetailScreen />} />
          <Route path="/mobile/app/reminders" element={<RemindersScreen />} />

          {/* Reports & AI */}
          <Route path="/mobile/app/reports" element={<ReportsHub />} />
          <Route path="/mobile/app/reports/:type" element={<ReportScreen />} />
          <Route path="/mobile/app/ai" element={<AiHubScreen />} />
          <Route path="/mobile/app/ai/chat" element={<AiChatScreen />} />
          <Route path="/mobile/app/ai/insights" element={<AiInsightsScreen />} />
          <Route path="/mobile/app/ai/recommendations" element={<AiRecommendationsScreen />} />

          {/* Settings */}
          <Route path="/mobile/app/settings" element={<SettingsHub />} />
          <Route path="/mobile/app/settings/business" element={<BusinessSettingsScreen />} />
          <Route path="/mobile/app/settings/brand-theme" element={<BrandThemeSettingsScreen />} />
          <Route path="/mobile/app/settings/branches" element={<BranchesSettingsScreen />} />
          <Route path="/mobile/app/settings/currency" element={<CurrencySettingsScreen />} />
          <Route path="/mobile/app/settings/tax" element={<TaxSettingsScreen />} />
          <Route path="/mobile/app/settings/invoice" element={<InvoiceSettingsScreen />} />
          <Route path="/mobile/app/settings/receipt" element={<ReceiptSettingsScreen />} />
          <Route path="/mobile/app/settings/templates" element={<TemplateCustomizerScreen />} />
          <Route path="/mobile/app/settings/payment-methods" element={<PaymentMethodsSettingsScreen />} />
          <Route path="/mobile/app/settings/notifications" element={<NotificationsSettingsScreen />} />
          <Route path="/mobile/app/settings/security" element={<SecuritySettingsScreen />} />
          <Route path="/mobile/app/settings/backup" element={<BackupSettingsScreen />} />

          {/* Subscription, Support & Profile */}
          <Route path="/mobile/app/subscription" element={<SubscriptionScreen />} />
          <Route path="/mobile/app/subscription/plans" element={<SubscriptionPlansScreen />} />
          <Route path="/mobile/app/subscription/payment" element={<SubscriptionPaymentScreen />} />
          <Route path="/mobile/app/subscription/invoices" element={<SubscriptionInvoicesScreen />} />

          <Route path="/mobile/app/support" element={<SupportScreen />} />
          <Route path="/mobile/app/support/new" element={<NewTicketScreen />} />
          <Route path="/mobile/app/support/detail/:id" element={<TicketDetailScreen />} />

          <Route path="/mobile/app/profile" element={<ProfileScreen />} />
          <Route path="/mobile/app/profile/edit" element={<ProfileEditScreen />} />
          <Route path="/mobile/app/profile/security" element={<ProfileSecurityScreen />} />
          <Route path="/mobile/app/profile/sessions" element={<ProfileSessionsScreen />} />

          {/* Business Portal (isolated under /business/*) */}
          <Route path="/business/*" element={<BusinessPortalRouter />} />

          {/* Fallback */}
          <Route path="*" element={<Navigate to="/mobile/app/dashboard" replace />} />
        </Routes>
      </BrowserRouter>
      <Toaster position="top-center" richColors />
      <SpeedInsights />
    </AppProvider>
  );
}
