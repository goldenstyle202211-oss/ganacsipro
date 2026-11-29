import React from 'react';
import { Navigate, Route, Routes, useLocation, useNavigate, useParams } from 'react-router-dom';
import { BusinessProvider, useBusiness } from '@/src/Business/lib/businessContext';
import { BusinessLayout } from '@/src/Business/components/layout/BusinessLayout';
import { ModulePage } from '@/src/Business/components/portal/ModulePage';
import { resolveModuleConfig } from '@/src/Business/data/modules';
import { EmptyState, BizButton, PermissionGate } from '@/src/Business/components/ui/Primitives';

import { DashboardPage } from '@/src/Business/pages/DashboardPage';
import { PosTerminalPage } from '@/src/Business/pages/PosTerminalPage';
import { CashRegisterPage, InvoiceDetailPage, QuotationDetailPage, QuotationWorkspacePage, SalesListPage, SaleWorkspacePage } from '@/src/Business/pages/SalesWorkspacePages';
import { BarcodeGeneratorPage, ProductDetailPage, ProductFormPage, ProductListPage } from '@/src/Business/pages/CatalogCustomPages';
import { BrandsPage, UnitsPage, WarehousesPage, WholesalePackUnitsPage } from '@/src/Business/pages/CatalogSetupPages';
import { BranchDetailPage, BranchFormPage, ExpenseFormPage, PartyDetailPage, PartyFormPage, PurchaseDetailPage, PurchaseFormPage } from '@/src/Business/pages/TradeFormsAndDetails';
import { CashbookPage, FinancialStatementPage, JournalEntryPage } from '@/src/Business/pages/FinanceStatementsPages';
import { AiAssistantPage, AssetFormPage, AttendanceCheckPage, EmployeeDetailPage, EmployeeFormPage, PermissionMatrixPage, TaskCalendarPage } from '@/src/Business/pages/PeopleToolsCustomPages';
import { AuthSplitPage, NotificationsPage, ProfilePage, SettingsPage, SupportPage } from '@/src/Business/pages/OpsSettingsAuthPages';
import { GeneratedReportsPage } from '@/src/Business/pages/GeneratedReportsPage';

function ModuleRouterPage() {
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const biz = useBusiness();
  const subpath = pathname.replace(/^\/business\/?/, '').replace(/\/+$/, '');
  const config = resolveModuleConfig(subpath, biz, navigate);

  if (!config) {
    return (
      <EmptyState
        title="Module view not found"
        description={`No module configuration registered for "${subpath || 'root'}".`}
        action={<BizButton onClick={() => navigate('/business/dashboard')}>Back to Dashboard</BizButton>}
      />
    );
  }
  return <ModulePage config={config} />;
}

function SettingsRouteWrapper() {
  const { tab } = useParams();
  return <SettingsPage tab={tab || 'business-profile'} />;
}

export function BusinessPortalRouter() {
  return (
    <BusinessProvider>
      <Routes>
        {/* Public Auth & Org Switcher Routes */}
        <Route path="login" element={<AuthSplitPage mode="login" />} />
        <Route path="verify" element={<Navigate to="/business/login" replace />} />
        <Route path="forgot-password" element={<AuthSplitPage mode="forgot" />} />
        <Route path="reset-password" element={<AuthSplitPage mode="reset" />} />
        <Route path="select-organization" element={<AuthSplitPage mode="select-org" />} />

        {/* Protected Business Portal Shell */}
        <Route
          path="*"
          element={
            <BusinessLayout>
              <Routes>
                <Route index element={<Navigate to="/business/dashboard" replace />} />
                <Route path="dashboard" element={<DashboardPage />} />

                {/* Sales & POS */}
                <Route path="sales" element={<Navigate to="/business/sales/all" replace />} />
                <Route path="sales/all" element={<PermissionGate module="sales"><SalesListPage /></PermissionGate>} />
                <Route path="sales/invoices" element={<PermissionGate module="sales"><SalesListPage mode="invoices" /></PermissionGate>} />
                <Route path="sales/new" element={<PermissionGate module="sales"><SaleWorkspacePage /></PermissionGate>} />
                <Route path="sales/edit/:id" element={<PermissionGate module="sales"><SaleWorkspacePage /></PermissionGate>} />
                <Route path="sales/details" element={<PermissionGate module="sales"><InvoiceDetailPage /></PermissionGate>} />
                <Route path="sales/details/:id" element={<PermissionGate module="sales"><InvoiceDetailPage /></PermissionGate>} />
                <Route path="sales/detail/:id" element={<PermissionGate module="sales"><InvoiceDetailPage /></PermissionGate>} />
                <Route path="sales/quotations/new" element={<PermissionGate module="sales"><QuotationWorkspacePage /></PermissionGate>} />
                <Route path="sales/quotations/edit/:id" element={<PermissionGate module="sales"><QuotationWorkspacePage /></PermissionGate>} />
                <Route path="sales/quotations/detail/:id" element={<PermissionGate module="sales"><QuotationDetailPage /></PermissionGate>} />
                <Route path="sales/cash-register" element={<PermissionGate module="sales"><CashRegisterPage /></PermissionGate>} />
                <Route path="pos" element={<Navigate to="/business/pos/terminal" replace />} />
                <Route path="pos/terminal" element={<PermissionGate module="pos"><PosTerminalPage /></PermissionGate>} />

                {/* Products */}
                <Route path="products" element={<Navigate to="/business/products/all" replace />} />
                <Route path="products/all" element={<PermissionGate module="products"><ProductListPage /></PermissionGate>} />
                <Route path="products/add" element={<PermissionGate module="products"><ProductFormPage /></PermissionGate>} />
                <Route path="products/edit/:id" element={<PermissionGate module="products"><ProductFormPage /></PermissionGate>} />
                <Route path="products/detail/:id" element={<PermissionGate module="products"><ProductDetailPage /></PermissionGate>} />
                <Route path="products/brands" element={<PermissionGate module="products"><BrandsPage /></PermissionGate>} />
                <Route path="products/units" element={<PermissionGate module="products"><UnitsPage /></PermissionGate>} />
                <Route path="products/pack-units" element={<PermissionGate module="products"><WholesalePackUnitsPage /></PermissionGate>} />
                <Route path="products/barcode-generator" element={<PermissionGate module="products"><BarcodeGeneratorPage /></PermissionGate>} />

                {/* Inventory */}
                <Route path="inventory" element={<Navigate to="/business/inventory/overview" replace />} />
                <Route path="inventory/warehouses" element={<PermissionGate module="inventory"><WarehousesPage /></PermissionGate>} />

                {/* Purchases, Suppliers, Customers, Expenses, Branches */}
                <Route path="purchases" element={<Navigate to="/business/purchases/all" replace />} />
                <Route path="purchases/new" element={<PurchaseFormPage />} />
                <Route path="purchases/edit/:id" element={<PurchaseFormPage />} />
                <Route path="purchases/detail/:id" element={<PurchaseDetailPage />} />
                <Route path="suppliers" element={<Navigate to="/business/suppliers/all" replace />} />
                <Route path="suppliers/add" element={<PartyFormPage kind="supplier" />} />
                <Route path="suppliers/edit/:id" element={<PartyFormPage kind="supplier" />} />
                <Route path="suppliers/detail/:id" element={<PartyDetailPage kind="supplier" />} />
                <Route path="customers" element={<Navigate to="/business/customers/all" replace />} />
                <Route path="customers/add" element={<PartyFormPage kind="customer" />} />
                <Route path="customers/edit/:id" element={<PartyFormPage kind="customer" />} />
                <Route path="customers/detail/:id" element={<PartyDetailPage kind="customer" />} />
                <Route path="expenses" element={<Navigate to="/business/expenses/all" replace />} />
                <Route path="expenses/add" element={<ExpenseFormPage />} />
                <Route path="expenses/edit/:id" element={<ExpenseFormPage />} />
                <Route path="branches" element={<Navigate to="/business/branches/all" replace />} />
                <Route path="branches/add" element={<BranchFormPage />} />
                <Route path="branches/edit/:id" element={<BranchFormPage />} />
                <Route path="branches/detail/:id" element={<BranchDetailPage />} />

                {/* Debts & Finance */}
                <Route path="debts" element={<Navigate to="/business/debts/overview" replace />} />
                <Route path="finance" element={<Navigate to="/business/finance/overview" replace />} />
                <Route path="finance/cashbook" element={<CashbookPage />} />
                <Route path="finance/journal-entries" element={<JournalEntryPage />} />
                <Route path="finance/general-ledger" element={<FinancialStatementPage type="general-ledger" />} />
                <Route path="finance/trial-balance" element={<FinancialStatementPage type="trial-balance" />} />
                <Route path="finance/profit-loss" element={<FinancialStatementPage type="profit-loss" />} />
                <Route path="finance/balance-sheet" element={<FinancialStatementPage type="balance-sheet" />} />
                <Route path="finance/cash-flow" element={<FinancialStatementPage type="cash-flow" />} />

                {/* Employees, Attendance, Payroll, Assets, Services, Tasks */}
                <Route path="employees" element={<Navigate to="/business/employees/all" replace />} />
                <Route path="employees/add" element={<EmployeeFormPage />} />
                <Route path="employees/edit/:id" element={<EmployeeFormPage />} />
                <Route path="employees/detail/:id" element={<EmployeeDetailPage />} />
                <Route path="employees/permissions" element={<PermissionMatrixPage />} />
                <Route path="team/access-control" element={<PermissionMatrixPage />} />
                <Route path="attendance" element={<Navigate to="/business/attendance/overview" replace />} />
                <Route path="attendance/check-in-out" element={<AttendanceCheckPage />} />
                <Route path="payroll" element={<Navigate to="/business/payroll/overview" replace />} />
                <Route path="assets" element={<Navigate to="/business/assets/all" replace />} />
                <Route path="assets/add" element={<AssetFormPage />} />
                <Route path="assets/edit/:id" element={<AssetFormPage />} />
                <Route path="services" element={<Navigate to="/business/services/all" replace />} />
                <Route path="tasks" element={<Navigate to="/business/tasks/all" replace />} />
                <Route path="tasks/calendar" element={<TaskCalendarPage />} />

                {/* Reports & AI */}
                <Route path="reports" element={<Navigate to="/business/reports/overview" replace />} />
                <Route path="reports/generated" element={<PermissionGate module="reports"><GeneratedReportsPage /></PermissionGate>} />
                <Route path="ai-assistant" element={<Navigate to="/business/ai-assistant/chat" replace />} />
                <Route path="ai-assistant/chat" element={<AiAssistantPage mode="chat" />} />
                <Route path="ai-assistant/insights" element={<AiAssistantPage mode="insights" />} />
                <Route path="ai-assistant/recommendations" element={<AiAssistantPage mode="recommendations" />} />
                <Route path="ai-assistant/history" element={<AiAssistantPage mode="history" />} />

                {/* Operations, Subscription, Settings, Account */}
                <Route path="notifications" element={<NotificationsPage />} />
                <Route path="subscription" element={<Navigate to="/business/subscription/overview" replace />} />
                <Route path="settings" element={<Navigate to="/business/settings/business-profile" replace />} />
                <Route path="settings/:tab" element={<SettingsRouteWrapper />} />
                <Route path="profile" element={<ProfilePage />} />
                <Route path="support" element={<SupportPage />} />

                {/* Dynamic Module Fallback */}
                <Route path="*" element={<ModuleRouterPage />} />
              </Routes>
            </BusinessLayout>
          }
        />
      </Routes>
    </BusinessProvider>
  );
}
