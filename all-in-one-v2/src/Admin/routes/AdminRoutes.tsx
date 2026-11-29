import React from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import { AdminProvider } from '../lib/adminContext';
import { AdminLayout } from '../components/AdminLayout';
import { AdminLoginPage } from '../pages/AdminLoginPage';
import { AdminDashboardPage } from '../pages/AdminDashboardPage';
import { AdminApplicationDetailPage, AdminApplicationsListPage } from '../pages/AdminApplicationsPages';
import {
  AdminPaymentDetailPage,
  AdminPaymentsListPage,
  AdminPlanEditorPage,
  AdminPlansListPage,
  AdminSubscriptionsPage,
} from '../pages/AdminFinancePages';
import {
  AdminBusinessDetailPage,
  AdminBusinessesListPage,
  AdminRolesPage,
  AdminUsersPage,
} from '../pages/AdminDirectoryPages';
import {
  AdminAuditLogsPage,
  AdminNotificationsPage,
  AdminReportsPage,
  AdminSettingsPage,
  AdminSupportPage,
} from '../pages/AdminOpsPages';

export function AdminRoutes() {
  return (
    <AdminProvider>
      <Routes>
        <Route path="login" element={<AdminLoginPage />} />
        <Route
          path="*"
          element={
            <AdminLayout>
              <Routes>
                <Route index element={<Navigate to="/admin/dashboard" replace />} />
                <Route path="dashboard" element={<AdminDashboardPage />} />
                <Route path="applications" element={<AdminApplicationsListPage />} />
                <Route path="applications/:id" element={<AdminApplicationDetailPage />} />
                <Route path="payments" element={<AdminPaymentsListPage />} />
                <Route path="payments/:id" element={<AdminPaymentDetailPage />} />
                <Route path="businesses" element={<AdminBusinessesListPage />} />
                <Route path="businesses/:id" element={<AdminBusinessDetailPage />} />
                <Route path="subscriptions" element={<AdminSubscriptionsPage />} />
                <Route path="plans" element={<AdminPlansListPage />} />
                <Route path="plans/create" element={<AdminPlanEditorPage mode="create" />} />
                <Route path="plans/:id" element={<AdminPlanEditorPage mode="edit" />} />
                <Route path="users" element={<AdminUsersPage />} />
                <Route path="roles" element={<AdminRolesPage />} />
                <Route path="support" element={<AdminSupportPage />} />
                <Route path="notifications" element={<AdminNotificationsPage />} />
                <Route path="reports" element={<AdminReportsPage />} />
                <Route path="audit-logs" element={<AdminAuditLogsPage />} />
                <Route path="settings" element={<AdminSettingsPage />} />
                <Route path="*" element={<Navigate to="/admin/dashboard" replace />} />
              </Routes>
            </AdminLayout>
          }
        />
      </Routes>
    </AdminProvider>
  );
}
