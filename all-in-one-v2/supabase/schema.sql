-- ============================================================================
-- GanacsiPro Platform — Complete Idempotent Supabase PostgreSQL Schema
-- Run this script in Supabase Dashboard -> SQL Editor -> New Query.
-- Safe to run on BOTH fresh databases and existing GanacsiPro databases.
-- ============================================================================

-- ============================================================================
-- 1. PLATFORM, AUTHENTICATION, BILLING & WORKSPACE TABLES
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.plans (
  id text PRIMARY KEY,
  slug text NOT NULL,
  name text NOT NULL,
  active boolean NOT NULL DEFAULT true,
  display_order integer NOT NULL DEFAULT 0,
  updated_at timestamptz NOT NULL DEFAULT now(),
  data jsonb NOT NULL
);

CREATE TABLE IF NOT EXISTS public.admin_roles (
  id text PRIMARY KEY,
  name text NOT NULL,
  is_system boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  data jsonb NOT NULL
);

CREATE TABLE IF NOT EXISTS public.admin_users (
  id text PRIMARY KEY,
  email text NOT NULL UNIQUE,
  role_id text NOT NULL,
  status text NOT NULL DEFAULT 'Active',
  created_at timestamptz NOT NULL DEFAULT now(),
  data jsonb NOT NULL
);

CREATE TABLE IF NOT EXISTS public.owner_accounts (
  id text PRIMARY KEY,
  email text NOT NULL UNIQUE,
  phone text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  data jsonb NOT NULL
);

CREATE TABLE IF NOT EXISTS public.otp_challenges (
  id text PRIMARY KEY,
  owner_id text NOT NULL,
  channel text NOT NULL,
  target text NOT NULL,
  expires_at timestamptz NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  data jsonb NOT NULL
);

CREATE TABLE IF NOT EXISTS public.applications (
  id text PRIMARY KEY,
  owner_id text NOT NULL,
  status text NOT NULL,
  payment_status text NOT NULL,
  business_id text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  data jsonb NOT NULL
);

CREATE TABLE IF NOT EXISTS public.payments (
  id text PRIMARY KEY,
  invoice_number text NOT NULL,
  application_id text NOT NULL,
  business_id text,
  status text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  data jsonb NOT NULL
);

CREATE TABLE IF NOT EXISTS public.businesses (
  id text PRIMARY KEY,
  organization_id text NOT NULL,
  application_id text NOT NULL,
  owner_id text NOT NULL,
  status text NOT NULL,
  subscription_id text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  data jsonb NOT NULL
);

CREATE TABLE IF NOT EXISTS public.subscriptions (
  id text PRIMARY KEY,
  business_id text NOT NULL,
  application_id text NOT NULL,
  plan_id text NOT NULL,
  status text NOT NULL,
  end_date timestamptz NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  data jsonb NOT NULL
);

CREATE TABLE IF NOT EXISTS public.support_tickets (
  id text PRIMARY KEY,
  business_id text,
  status text NOT NULL,
  priority text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  data jsonb NOT NULL
);

CREATE TABLE IF NOT EXISTS public.notifications (
  id text PRIMARY KEY,
  audience text NOT NULL,
  target_owner_id text,
  read boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  data jsonb NOT NULL
);

CREATE TABLE IF NOT EXISTS public.audit_logs (
  id text PRIMARY KEY,
  actor_type text NOT NULL,
  entity_type text NOT NULL,
  entity_id text NOT NULL,
  timestamp timestamptz NOT NULL DEFAULT now(),
  data jsonb NOT NULL
);

CREATE TABLE IF NOT EXISTS public.contact_inquiries (
  id text PRIMARY KEY,
  email text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  data jsonb NOT NULL
);

CREATE TABLE IF NOT EXISTS public.platform_settings (
  id text PRIMARY KEY,
  updated_at timestamptz NOT NULL DEFAULT now(),
  data jsonb NOT NULL
);

CREATE TABLE IF NOT EXISTS public.business_workspaces (
  id text PRIMARY KEY,
  owner_id text NOT NULL,
  business_id text,
  updated_at timestamptz NOT NULL DEFAULT now(),
  app_state jsonb NOT NULL DEFAULT '{}'::jsonb,
  biz_data jsonb NOT NULL DEFAULT '{}'::jsonb,
  data jsonb NOT NULL
);

CREATE TABLE IF NOT EXISTS public.staff_accounts (
  id text PRIMARY KEY,
  owner_id text NOT NULL,
  business_id text,
  email text NOT NULL DEFAULT '',
  phone text NOT NULL DEFAULT '',
  role text NOT NULL DEFAULT 'cashier',
  status text NOT NULL DEFAULT 'active',
  updated_at timestamptz NOT NULL DEFAULT now(),
  data jsonb NOT NULL
);

CREATE TABLE IF NOT EXISTS public.cash_register_shifts (
  id text PRIMARY KEY,
  owner_id text NOT NULL,
  business_id text,
  code text NOT NULL DEFAULT '',
  status text NOT NULL DEFAULT 'open',
  opened_at timestamptz NOT NULL DEFAULT now(),
  closed_at timestamptz,
  data jsonb NOT NULL
);

-- ============================================================================
-- 2. CORE ERP TABLES (Shared across /mobile and /business)
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.erp_business_profiles (
  owner_id text PRIMARY KEY,
  business_id text,
  name text NOT NULL DEFAULT '',
  category text NOT NULL DEFAULT '',
  city text NOT NULL DEFAULT '',
  country text NOT NULL DEFAULT '',
  currency text NOT NULL DEFAULT 'USD',
  brand_theme jsonb NOT NULL DEFAULT '{}'::jsonb,
  document_template jsonb NOT NULL DEFAULT '{}'::jsonb,
  updated_at timestamptz NOT NULL DEFAULT now(),
  data jsonb NOT NULL
);

CREATE TABLE IF NOT EXISTS public.erp_branches (
  id text NOT NULL,
  owner_id text NOT NULL,
  business_id text,
  name text NOT NULL DEFAULT '',
  location text NOT NULL DEFAULT '',
  phone text NOT NULL DEFAULT '',
  manager text NOT NULL DEFAULT '',
  warehouse_id text NOT NULL DEFAULT '',
  is_main boolean NOT NULL DEFAULT false,
  updated_at timestamptz NOT NULL DEFAULT now(),
  data jsonb NOT NULL,
  PRIMARY KEY (owner_id, id)
);

CREATE TABLE IF NOT EXISTS public.erp_warehouses (
  id text NOT NULL,
  owner_id text NOT NULL,
  business_id text,
  branch_id text NOT NULL DEFAULT '',
  name text NOT NULL DEFAULT '',
  location text NOT NULL DEFAULT '',
  updated_at timestamptz NOT NULL DEFAULT now(),
  data jsonb NOT NULL,
  PRIMARY KEY (owner_id, id)
);

CREATE TABLE IF NOT EXISTS public.erp_categories (
  id text NOT NULL,
  owner_id text NOT NULL,
  business_id text,
  name text NOT NULL DEFAULT '',
  image text NOT NULL DEFAULT '',
  parent_id text NOT NULL DEFAULT '',
  updated_at timestamptz NOT NULL DEFAULT now(),
  data jsonb NOT NULL,
  PRIMARY KEY (owner_id, id)
);

CREATE TABLE IF NOT EXISTS public.erp_brands (
  id text NOT NULL,
  owner_id text NOT NULL,
  business_id text,
  name text NOT NULL DEFAULT '',
  country text NOT NULL DEFAULT '',
  status text NOT NULL DEFAULT 'active',
  notes text NOT NULL DEFAULT '',
  updated_at timestamptz NOT NULL DEFAULT now(),
  data jsonb NOT NULL,
  PRIMARY KEY (owner_id, id)
);

CREATE TABLE IF NOT EXISTS public.erp_units (
  id text NOT NULL,
  owner_id text NOT NULL,
  business_id text,
  name text NOT NULL DEFAULT '',
  short text NOT NULL DEFAULT '',
  factor numeric NOT NULL DEFAULT 1,
  unit_category text NOT NULL DEFAULT 'Count',
  status text NOT NULL DEFAULT 'active',
  updated_at timestamptz NOT NULL DEFAULT now(),
  data jsonb NOT NULL,
  PRIMARY KEY (owner_id, id)
);

CREATE TABLE IF NOT EXISTS public.erp_wholesale_pack_units (
  id text NOT NULL,
  owner_id text NOT NULL,
  business_id text,
  name text NOT NULL DEFAULT '',
  short text NOT NULL DEFAULT '',
  unit_category text NOT NULL DEFAULT 'Wholesale Packaging',
  base_unit_short text NOT NULL DEFAULT 'pc',
  factor numeric NOT NULL DEFAULT 1,
  status text NOT NULL DEFAULT 'active',
  updated_at timestamptz NOT NULL DEFAULT now(),
  data jsonb NOT NULL,
  PRIMARY KEY (owner_id, id)
);

CREATE TABLE IF NOT EXISTS public.erp_products (
  id text NOT NULL,
  owner_id text NOT NULL,
  business_id text,
  branch_id text NOT NULL DEFAULT '',
  warehouse_id text NOT NULL DEFAULT '',
  sku text NOT NULL DEFAULT '',
  barcode text NOT NULL DEFAULT '',
  barcode_symbology text NOT NULL DEFAULT 'Code 128',
  name text NOT NULL DEFAULT '',
  category_id text NOT NULL DEFAULT '',
  brand text NOT NULL DEFAULT '',
  unit text NOT NULL DEFAULT 'pc',
  unit_category text NOT NULL DEFAULT 'Count',
  wholesale_unit text NOT NULL DEFAULT '',
  units_per_pack numeric NOT NULL DEFAULT 1,
  selling_type text NOT NULL DEFAULT 'both',
  product_type text NOT NULL DEFAULT 'single',
  purchase_price numeric NOT NULL DEFAULT 0,
  price numeric NOT NULL DEFAULT 0,
  wholesale_price numeric NOT NULL DEFAULT 0,
  min_price numeric NOT NULL DEFAULT 0,
  tax_type text NOT NULL DEFAULT 'exclusive',
  tax_rate numeric NOT NULL DEFAULT 0,
  discount_type text NOT NULL DEFAULT 'none',
  discount_value numeric NOT NULL DEFAULT 0,
  stock numeric NOT NULL DEFAULT 0,
  reserved numeric NOT NULL DEFAULT 0,
  reorder_level numeric NOT NULL DEFAULT 0,
  supplier_id text NOT NULL DEFAULT '',
  warehouse text NOT NULL DEFAULT '',
  sales_channel text NOT NULL DEFAULT 'both',
  description text NOT NULL DEFAULT '',
  image text NOT NULL DEFAULT '',
  warranty text NOT NULL DEFAULT '',
  manufacturer text NOT NULL DEFAULT '',
  manufactured_date text NOT NULL DEFAULT '',
  expiry_date text NOT NULL DEFAULT '',
  expiry boolean NOT NULL DEFAULT false,
  batch boolean NOT NULL DEFAULT false,
  status text NOT NULL DEFAULT 'active',
  updated_at timestamptz NOT NULL DEFAULT now(),
  data jsonb NOT NULL,
  PRIMARY KEY (owner_id, id)
);

CREATE TABLE IF NOT EXISTS public.erp_customer_groups (
  id text NOT NULL,
  owner_id text NOT NULL,
  business_id text,
  name text NOT NULL DEFAULT '',
  discount numeric NOT NULL DEFAULT 0,
  color text NOT NULL DEFAULT '',
  updated_at timestamptz NOT NULL DEFAULT now(),
  data jsonb NOT NULL,
  PRIMARY KEY (owner_id, id)
);

CREATE TABLE IF NOT EXISTS public.erp_customers (
  id text NOT NULL,
  owner_id text NOT NULL,
  business_id text,
  branch_id text NOT NULL DEFAULT '',
  group_id text NOT NULL DEFAULT '',
  name text NOT NULL DEFAULT '',
  phone text NOT NULL DEFAULT '',
  email text NOT NULL DEFAULT '',
  address text NOT NULL DEFAULT '',
  credit_limit numeric NOT NULL DEFAULT 0,
  balance numeric NOT NULL DEFAULT 0,
  updated_at timestamptz NOT NULL DEFAULT now(),
  data jsonb NOT NULL,
  PRIMARY KEY (owner_id, id)
);

CREATE TABLE IF NOT EXISTS public.erp_suppliers (
  id text NOT NULL,
  owner_id text NOT NULL,
  business_id text,
  branch_id text NOT NULL DEFAULT '',
  name text NOT NULL DEFAULT '',
  company text NOT NULL DEFAULT '',
  phone text NOT NULL DEFAULT '',
  email text NOT NULL DEFAULT '',
  address text NOT NULL DEFAULT '',
  balance numeric NOT NULL DEFAULT 0,
  updated_at timestamptz NOT NULL DEFAULT now(),
  data jsonb NOT NULL,
  PRIMARY KEY (owner_id, id)
);

CREATE TABLE IF NOT EXISTS public.erp_sales (
  id text NOT NULL,
  owner_id text NOT NULL,
  business_id text,
  number text NOT NULL DEFAULT '',
  customer_id text NOT NULL DEFAULT '',
  customer_name text NOT NULL DEFAULT '',
  branch_id text NOT NULL DEFAULT '',
  sale_mode text NOT NULL DEFAULT 'retail',
  subtotal numeric NOT NULL DEFAULT 0,
  discount numeric NOT NULL DEFAULT 0,
  tax numeric NOT NULL DEFAULT 0,
  shipping numeric NOT NULL DEFAULT 0,
  total numeric NOT NULL DEFAULT 0,
  paid numeric NOT NULL DEFAULT 0,
  status text NOT NULL DEFAULT 'paid',
  sale_date text NOT NULL DEFAULT '',
  updated_at timestamptz NOT NULL DEFAULT now(),
  data jsonb NOT NULL,
  PRIMARY KEY (owner_id, id)
);

CREATE TABLE IF NOT EXISTS public.erp_sale_returns (
  id text NOT NULL,
  owner_id text NOT NULL,
  business_id text,
  sale_id text NOT NULL DEFAULT '',
  invoice_number text NOT NULL DEFAULT '',
  product_id text NOT NULL DEFAULT '',
  branch_id text NOT NULL DEFAULT '',
  amount numeric NOT NULL DEFAULT 0,
  return_date text NOT NULL DEFAULT '',
  updated_at timestamptz NOT NULL DEFAULT now(),
  data jsonb NOT NULL,
  PRIMARY KEY (owner_id, id)
);

CREATE TABLE IF NOT EXISTS public.erp_purchases (
  id text NOT NULL,
  owner_id text NOT NULL,
  business_id text,
  number text NOT NULL DEFAULT '',
  supplier_id text NOT NULL DEFAULT '',
  supplier_name text NOT NULL DEFAULT '',
  branch_id text NOT NULL DEFAULT '',
  total numeric NOT NULL DEFAULT 0,
  paid numeric NOT NULL DEFAULT 0,
  status text NOT NULL DEFAULT 'received',
  purchase_date text NOT NULL DEFAULT '',
  updated_at timestamptz NOT NULL DEFAULT now(),
  data jsonb NOT NULL,
  PRIMARY KEY (owner_id, id)
);

CREATE TABLE IF NOT EXISTS public.erp_debts (
  id text NOT NULL,
  owner_id text NOT NULL,
  business_id text,
  type text NOT NULL DEFAULT 'receivable',
  party_id text NOT NULL DEFAULT '',
  party_name text NOT NULL DEFAULT '',
  reference text NOT NULL DEFAULT '',
  original numeric NOT NULL DEFAULT 0,
  paid numeric NOT NULL DEFAULT 0,
  due_date text NOT NULL DEFAULT '',
  branch_id text NOT NULL DEFAULT '',
  updated_at timestamptz NOT NULL DEFAULT now(),
  data jsonb NOT NULL,
  PRIMARY KEY (owner_id, id)
);

CREATE TABLE IF NOT EXISTS public.erp_expense_categories (
  id text NOT NULL,
  owner_id text NOT NULL,
  business_id text,
  name text NOT NULL DEFAULT '',
  image text NOT NULL DEFAULT '',
  budget numeric NOT NULL DEFAULT 0,
  updated_at timestamptz NOT NULL DEFAULT now(),
  data jsonb NOT NULL,
  PRIMARY KEY (owner_id, id)
);

CREATE TABLE IF NOT EXISTS public.erp_expenses (
  id text NOT NULL,
  owner_id text NOT NULL,
  business_id text,
  category_id text NOT NULL DEFAULT '',
  amount numeric NOT NULL DEFAULT 0,
  expense_date text NOT NULL DEFAULT '',
  branch_id text NOT NULL DEFAULT '',
  account_id text NOT NULL DEFAULT '',
  updated_at timestamptz NOT NULL DEFAULT now(),
  data jsonb NOT NULL,
  PRIMARY KEY (owner_id, id)
);

CREATE TABLE IF NOT EXISTS public.erp_accounts (
  id text NOT NULL,
  owner_id text NOT NULL,
  business_id text,
  name text NOT NULL DEFAULT '',
  type text NOT NULL DEFAULT '',
  opening_balance numeric NOT NULL DEFAULT 0,
  branch_id text NOT NULL DEFAULT '',
  updated_at timestamptz NOT NULL DEFAULT now(),
  data jsonb NOT NULL,
  PRIMARY KEY (owner_id, id)
);

CREATE TABLE IF NOT EXISTS public.erp_transactions (
  id text NOT NULL,
  owner_id text NOT NULL,
  business_id text,
  account_id text NOT NULL DEFAULT '',
  branch_id text NOT NULL DEFAULT '',
  type text NOT NULL DEFAULT '',
  amount numeric NOT NULL DEFAULT 0,
  reference text NOT NULL DEFAULT '',
  tx_date text NOT NULL DEFAULT '',
  updated_at timestamptz NOT NULL DEFAULT now(),
  data jsonb NOT NULL,
  PRIMARY KEY (owner_id, id)
);

CREATE TABLE IF NOT EXISTS public.erp_journal_entries (
  id text NOT NULL,
  owner_id text NOT NULL,
  business_id text,
  branch_id text NOT NULL DEFAULT '',
  reference text NOT NULL DEFAULT '',
  entry_date text NOT NULL DEFAULT '',
  updated_at timestamptz NOT NULL DEFAULT now(),
  data jsonb NOT NULL,
  PRIMARY KEY (owner_id, id)
);

CREATE TABLE IF NOT EXISTS public.erp_stock_movements (
  id text NOT NULL,
  owner_id text NOT NULL,
  business_id text,
  product_id text NOT NULL DEFAULT '',
  branch_id text NOT NULL DEFAULT '',
  type text NOT NULL DEFAULT '',
  qty numeric NOT NULL DEFAULT 0,
  reference text NOT NULL DEFAULT '',
  move_date text NOT NULL DEFAULT '',
  updated_at timestamptz NOT NULL DEFAULT now(),
  data jsonb NOT NULL,
  PRIMARY KEY (owner_id, id)
);

CREATE TABLE IF NOT EXISTS public.erp_stock_transfers (
  id text NOT NULL,
  owner_id text NOT NULL,
  business_id text,
  branch_id text NOT NULL DEFAULT '',
  reference text NOT NULL DEFAULT '',
  product_id text NOT NULL DEFAULT '',
  qty numeric NOT NULL DEFAULT 0,
  status text NOT NULL DEFAULT '',
  transfer_date text NOT NULL DEFAULT '',
  updated_at timestamptz NOT NULL DEFAULT now(),
  data jsonb NOT NULL,
  PRIMARY KEY (owner_id, id)
);

CREATE TABLE IF NOT EXISTS public.erp_stock_adjustments (
  id text NOT NULL,
  owner_id text NOT NULL,
  business_id text,
  branch_id text NOT NULL DEFAULT '',
  reference text NOT NULL DEFAULT '',
  product_id text NOT NULL DEFAULT '',
  type text NOT NULL DEFAULT '',
  qty numeric NOT NULL DEFAULT 0,
  adj_date text NOT NULL DEFAULT '',
  updated_at timestamptz NOT NULL DEFAULT now(),
  data jsonb NOT NULL,
  PRIMARY KEY (owner_id, id)
);

CREATE TABLE IF NOT EXISTS public.erp_batches (
  id text NOT NULL,
  owner_id text NOT NULL,
  business_id text,
  branch_id text NOT NULL DEFAULT '',
  batch_no text NOT NULL DEFAULT '',
  product_id text NOT NULL DEFAULT '',
  qty numeric NOT NULL DEFAULT 0,
  expiry text NOT NULL DEFAULT '',
  updated_at timestamptz NOT NULL DEFAULT now(),
  data jsonb NOT NULL,
  PRIMARY KEY (owner_id, id)
);

CREATE TABLE IF NOT EXISTS public.erp_employees (
  id text NOT NULL,
  owner_id text NOT NULL,
  business_id text,
  name text NOT NULL DEFAULT '',
  job_title text NOT NULL DEFAULT '',
  branch_id text NOT NULL DEFAULT '',
  phone text NOT NULL DEFAULT '',
  email text NOT NULL DEFAULT '',
  salary numeric NOT NULL DEFAULT 0,
  role text NOT NULL DEFAULT 'cashier',
  status text NOT NULL DEFAULT 'active',
  updated_at timestamptz NOT NULL DEFAULT now(),
  data jsonb NOT NULL,
  PRIMARY KEY (owner_id, id)
);

CREATE TABLE IF NOT EXISTS public.erp_attendance (
  id text NOT NULL,
  owner_id text NOT NULL,
  business_id text,
  employee_id text NOT NULL DEFAULT '',
  attendance_date text NOT NULL DEFAULT '',
  status text NOT NULL DEFAULT '',
  updated_at timestamptz NOT NULL DEFAULT now(),
  data jsonb NOT NULL,
  PRIMARY KEY (owner_id, id)
);

CREATE TABLE IF NOT EXISTS public.erp_shifts (
  id text NOT NULL,
  owner_id text NOT NULL,
  business_id text,
  employee_id text NOT NULL DEFAULT '',
  day text NOT NULL DEFAULT '',
  branch_id text NOT NULL DEFAULT '',
  updated_at timestamptz NOT NULL DEFAULT now(),
  data jsonb NOT NULL,
  PRIMARY KEY (owner_id, id)
);

CREATE TABLE IF NOT EXISTS public.erp_payroll_runs (
  id text NOT NULL,
  owner_id text NOT NULL,
  business_id text,
  branch_id text NOT NULL DEFAULT '',
  period text NOT NULL DEFAULT '',
  net numeric NOT NULL DEFAULT 0,
  status text NOT NULL DEFAULT '',
  run_date text NOT NULL DEFAULT '',
  updated_at timestamptz NOT NULL DEFAULT now(),
  data jsonb NOT NULL,
  PRIMARY KEY (owner_id, id)
);

CREATE TABLE IF NOT EXISTS public.erp_advances (
  id text NOT NULL,
  owner_id text NOT NULL,
  business_id text,
  branch_id text NOT NULL DEFAULT '',
  employee_id text NOT NULL DEFAULT '',
  amount numeric NOT NULL DEFAULT 0,
  advance_date text NOT NULL DEFAULT '',
  status text NOT NULL DEFAULT '',
  updated_at timestamptz NOT NULL DEFAULT now(),
  data jsonb NOT NULL,
  PRIMARY KEY (owner_id, id)
);

CREATE TABLE IF NOT EXISTS public.erp_commissions (
  id text NOT NULL,
  owner_id text NOT NULL,
  business_id text,
  branch_id text NOT NULL DEFAULT '',
  period text NOT NULL DEFAULT '',
  employee_id text NOT NULL DEFAULT '',
  amount numeric NOT NULL DEFAULT 0,
  status text NOT NULL DEFAULT '',
  updated_at timestamptz NOT NULL DEFAULT now(),
  data jsonb NOT NULL,
  PRIMARY KEY (owner_id, id)
);

CREATE TABLE IF NOT EXISTS public.erp_assets (
  id text NOT NULL,
  owner_id text NOT NULL,
  business_id text,
  code text NOT NULL DEFAULT '',
  name text NOT NULL DEFAULT '',
  category text NOT NULL DEFAULT '',
  branch_id text NOT NULL DEFAULT '',
  condition text NOT NULL DEFAULT '',
  updated_at timestamptz NOT NULL DEFAULT now(),
  data jsonb NOT NULL,
  PRIMARY KEY (owner_id, id)
);

CREATE TABLE IF NOT EXISTS public.erp_maintenance (
  id text NOT NULL,
  owner_id text NOT NULL,
  business_id text,
  branch_id text NOT NULL DEFAULT '',
  asset_id text NOT NULL DEFAULT '',
  type text NOT NULL DEFAULT '',
  cost numeric NOT NULL DEFAULT 0,
  maintenance_date text NOT NULL DEFAULT '',
  updated_at timestamptz NOT NULL DEFAULT now(),
  data jsonb NOT NULL,
  PRIMARY KEY (owner_id, id)
);

CREATE TABLE IF NOT EXISTS public.erp_services (
  id text NOT NULL,
  owner_id text NOT NULL,
  business_id text,
  branch_id text NOT NULL DEFAULT '',
  name text NOT NULL DEFAULT '',
  category text NOT NULL DEFAULT '',
  price numeric NOT NULL DEFAULT 0,
  employee_id text NOT NULL DEFAULT '',
  updated_at timestamptz NOT NULL DEFAULT now(),
  data jsonb NOT NULL,
  PRIMARY KEY (owner_id, id)
);

CREATE TABLE IF NOT EXISTS public.erp_bookings (
  id text NOT NULL,
  owner_id text NOT NULL,
  business_id text,
  branch_id text NOT NULL DEFAULT '',
  customer_id text NOT NULL DEFAULT '',
  service_id text NOT NULL DEFAULT '',
  booking_date text NOT NULL DEFAULT '',
  status text NOT NULL DEFAULT '',
  updated_at timestamptz NOT NULL DEFAULT now(),
  data jsonb NOT NULL,
  PRIMARY KEY (owner_id, id)
);

CREATE TABLE IF NOT EXISTS public.erp_tasks (
  id text NOT NULL,
  owner_id text NOT NULL,
  business_id text,
  branch_id text NOT NULL DEFAULT '',
  title text NOT NULL DEFAULT '',
  assignee text NOT NULL DEFAULT '',
  priority text NOT NULL DEFAULT '',
  due_date text NOT NULL DEFAULT '',
  status text NOT NULL DEFAULT '',
  updated_at timestamptz NOT NULL DEFAULT now(),
  data jsonb NOT NULL,
  PRIMARY KEY (owner_id, id)
);

CREATE TABLE IF NOT EXISTS public.erp_reminders (
  id text NOT NULL,
  owner_id text NOT NULL,
  business_id text,
  branch_id text NOT NULL DEFAULT '',
  title text NOT NULL DEFAULT '',
  completed boolean NOT NULL DEFAULT false,
  updated_at timestamptz NOT NULL DEFAULT now(),
  data jsonb NOT NULL,
  PRIMARY KEY (owner_id, id)
);

CREATE TABLE IF NOT EXISTS public.erp_notifications (
  id text NOT NULL,
  owner_id text NOT NULL,
  business_id text,
  branch_id text NOT NULL DEFAULT '',
  type text NOT NULL DEFAULT '',
  title text NOT NULL DEFAULT '',
  read boolean NOT NULL DEFAULT false,
  notif_date text NOT NULL DEFAULT '',
  updated_at timestamptz NOT NULL DEFAULT now(),
  data jsonb NOT NULL,
  PRIMARY KEY (owner_id, id)
);

CREATE TABLE IF NOT EXISTS public.erp_support_tickets (
  id text NOT NULL,
  owner_id text NOT NULL,
  business_id text,
  subject text NOT NULL DEFAULT '',
  status text NOT NULL DEFAULT '',
  ticket_date text NOT NULL DEFAULT '',
  updated_at timestamptz NOT NULL DEFAULT now(),
  data jsonb NOT NULL,
  PRIMARY KEY (owner_id, id)
);

CREATE TABLE IF NOT EXISTS public.erp_activity (
  id text NOT NULL,
  owner_id text NOT NULL,
  business_id text,
  branch_id text NOT NULL DEFAULT '',
  actor text NOT NULL DEFAULT '',
  action text NOT NULL DEFAULT '',
  type text NOT NULL DEFAULT '',
  activity_date text NOT NULL DEFAULT '',
  updated_at timestamptz NOT NULL DEFAULT now(),
  data jsonb NOT NULL,
  PRIMARY KEY (owner_id, id)
);

CREATE TABLE IF NOT EXISTS public.erp_ai_messages (
  id text NOT NULL,
  owner_id text NOT NULL,
  business_id text,
  role text NOT NULL DEFAULT 'user',
  msg_date text NOT NULL DEFAULT '',
  updated_at timestamptz NOT NULL DEFAULT now(),
  data jsonb NOT NULL,
  PRIMARY KEY (owner_id, id)
);

-- ============================================================================
-- 3. BUSINESS PORTAL OPERATIONAL TABLES (/business)
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.biz_orgs (
  id text NOT NULL,
  owner_id text NOT NULL,
  business_id text,
  name text NOT NULL DEFAULT '',
  city text NOT NULL DEFAULT '',
  plan text NOT NULL DEFAULT '',
  updated_at timestamptz NOT NULL DEFAULT now(),
  data jsonb NOT NULL,
  PRIMARY KEY (owner_id, id)
);

CREATE TABLE IF NOT EXISTS public.biz_users (
  id text NOT NULL,
  owner_id text NOT NULL,
  business_id text,
  branch_id text NOT NULL DEFAULT '',
  name text NOT NULL DEFAULT '',
  email text NOT NULL DEFAULT '',
  phone text NOT NULL DEFAULT '',
  role text NOT NULL DEFAULT '',
  status text NOT NULL DEFAULT 'active',
  updated_at timestamptz NOT NULL DEFAULT now(),
  data jsonb NOT NULL,
  PRIMARY KEY (owner_id, id)
);

CREATE TABLE IF NOT EXISTS public.biz_brands (
  id text NOT NULL,
  owner_id text NOT NULL,
  business_id text,
  name text NOT NULL DEFAULT '',
  country text NOT NULL DEFAULT '',
  status text NOT NULL DEFAULT 'active',
  updated_at timestamptz NOT NULL DEFAULT now(),
  data jsonb NOT NULL,
  PRIMARY KEY (owner_id, id)
);

CREATE TABLE IF NOT EXISTS public.biz_quotations (
  id text NOT NULL,
  owner_id text NOT NULL,
  business_id text,
  number text NOT NULL DEFAULT '',
  customer text NOT NULL DEFAULT '',
  customer_id text NOT NULL DEFAULT '',
  branch_id text NOT NULL DEFAULT '',
  sale_mode text NOT NULL DEFAULT 'retail',
  valid_until text NOT NULL DEFAULT '',
  subtotal numeric NOT NULL DEFAULT 0,
  discount numeric NOT NULL DEFAULT 0,
  tax numeric NOT NULL DEFAULT 0,
  shipping numeric NOT NULL DEFAULT 0,
  total numeric NOT NULL DEFAULT 0,
  status text NOT NULL DEFAULT '',
  quote_date text NOT NULL DEFAULT '',
  updated_at timestamptz NOT NULL DEFAULT now(),
  data jsonb NOT NULL,
  PRIMARY KEY (owner_id, id)
);

CREATE TABLE IF NOT EXISTS public.biz_price_lists (
  id text NOT NULL,
  owner_id text NOT NULL,
  business_id text,
  name text NOT NULL DEFAULT '',
  channel text NOT NULL DEFAULT '',
  status text NOT NULL DEFAULT 'active',
  updated_at timestamptz NOT NULL DEFAULT now(),
  data jsonb NOT NULL,
  PRIMARY KEY (owner_id, id)
);

CREATE TABLE IF NOT EXISTS public.biz_stock_counts (
  id text NOT NULL,
  owner_id text NOT NULL,
  business_id text,
  branch_id text NOT NULL DEFAULT '',
  reference text NOT NULL DEFAULT '',
  warehouse text NOT NULL DEFAULT '',
  status text NOT NULL DEFAULT '',
  count_date text NOT NULL DEFAULT '',
  updated_at timestamptz NOT NULL DEFAULT now(),
  data jsonb NOT NULL,
  PRIMARY KEY (owner_id, id)
);

CREATE TABLE IF NOT EXISTS public.biz_cash_sessions (
  id text NOT NULL,
  owner_id text NOT NULL,
  business_id text,
  branch_id text NOT NULL DEFAULT '',
  code text NOT NULL DEFAULT '',
  branch text NOT NULL DEFAULT '',
  cashier text NOT NULL DEFAULT '',
  expected_cash numeric NOT NULL DEFAULT 0,
  counted_cash numeric NOT NULL DEFAULT 0,
  status text NOT NULL DEFAULT '',
  updated_at timestamptz NOT NULL DEFAULT now(),
  data jsonb NOT NULL,
  PRIMARY KEY (owner_id, id)
);

CREATE TABLE IF NOT EXISTS public.biz_leave_requests (
  id text NOT NULL,
  owner_id text NOT NULL,
  business_id text,
  branch_id text NOT NULL DEFAULT '',
  employee text NOT NULL DEFAULT '',
  type text NOT NULL DEFAULT '',
  status text NOT NULL DEFAULT '',
  updated_at timestamptz NOT NULL DEFAULT now(),
  data jsonb NOT NULL,
  PRIMARY KEY (owner_id, id)
);

CREATE TABLE IF NOT EXISTS public.biz_financial_periods (
  id text NOT NULL,
  owner_id text NOT NULL,
  business_id text,
  name text NOT NULL DEFAULT '',
  status text NOT NULL DEFAULT '',
  updated_at timestamptz NOT NULL DEFAULT now(),
  data jsonb NOT NULL,
  PRIMARY KEY (owner_id, id)
);

CREATE TABLE IF NOT EXISTS public.biz_expense_approvals (
  id text NOT NULL,
  owner_id text NOT NULL,
  business_id text,
  branch_id text NOT NULL DEFAULT '',
  reference text NOT NULL DEFAULT '',
  payee text NOT NULL DEFAULT '',
  amount numeric NOT NULL DEFAULT 0,
  status text NOT NULL DEFAULT '',
  updated_at timestamptz NOT NULL DEFAULT now(),
  data jsonb NOT NULL,
  PRIMARY KEY (owner_id, id)
);

CREATE TABLE IF NOT EXISTS public.biz_service_orders (
  id text NOT NULL,
  owner_id text NOT NULL,
  business_id text,
  branch_id text NOT NULL DEFAULT '',
  number text NOT NULL DEFAULT '',
  customer text NOT NULL DEFAULT '',
  amount numeric NOT NULL DEFAULT 0,
  status text NOT NULL DEFAULT '',
  updated_at timestamptz NOT NULL DEFAULT now(),
  data jsonb NOT NULL,
  PRIMARY KEY (owner_id, id)
);

CREATE TABLE IF NOT EXISTS public.biz_invitations (
  id text NOT NULL,
  owner_id text NOT NULL,
  business_id text,
  branch_id text NOT NULL DEFAULT '',
  email text NOT NULL DEFAULT '',
  role text NOT NULL DEFAULT '',
  status text NOT NULL DEFAULT '',
  updated_at timestamptz NOT NULL DEFAULT now(),
  data jsonb NOT NULL,
  PRIMARY KEY (owner_id, id)
);

CREATE TABLE IF NOT EXISTS public.biz_departments (
  id text NOT NULL,
  owner_id text NOT NULL,
  business_id text,
  branch_id text NOT NULL DEFAULT '',
  name text NOT NULL DEFAULT '',
  head text NOT NULL DEFAULT '',
  updated_at timestamptz NOT NULL DEFAULT now(),
  data jsonb NOT NULL,
  PRIMARY KEY (owner_id, id)
);

CREATE TABLE IF NOT EXISTS public.biz_audit_logs (
  id text NOT NULL,
  owner_id text NOT NULL,
  business_id text,
  branch_id text NOT NULL DEFAULT '',
  actor text NOT NULL DEFAULT '',
  action text NOT NULL DEFAULT '',
  module text NOT NULL DEFAULT '',
  updated_at timestamptz NOT NULL DEFAULT now(),
  data jsonb NOT NULL,
  PRIMARY KEY (owner_id, id)
);

CREATE TABLE IF NOT EXISTS public.biz_purchase_returns (
  id text NOT NULL,
  owner_id text NOT NULL,
  business_id text,
  branch_id text NOT NULL DEFAULT '',
  number text NOT NULL DEFAULT '',
  supplier text NOT NULL DEFAULT '',
  amount numeric NOT NULL DEFAULT 0,
  status text NOT NULL DEFAULT '',
  updated_at timestamptz NOT NULL DEFAULT now(),
  data jsonb NOT NULL,
  PRIMARY KEY (owner_id, id)
);

CREATE TABLE IF NOT EXISTS public.biz_supplier_groups (
  id text NOT NULL,
  owner_id text NOT NULL,
  business_id text,
  name text NOT NULL DEFAULT '',
  updated_at timestamptz NOT NULL DEFAULT now(),
  data jsonb NOT NULL,
  PRIMARY KEY (owner_id, id)
);

CREATE TABLE IF NOT EXISTS public.biz_role_definitions (
  id text NOT NULL,
  owner_id text NOT NULL,
  business_id text,
  name text NOT NULL DEFAULT '',
  updated_at timestamptz NOT NULL DEFAULT now(),
  data jsonb NOT NULL,
  PRIMARY KEY (owner_id, id)
);

CREATE TABLE IF NOT EXISTS public.erp_product_packaging (
  id text NOT NULL,
  owner_id text NOT NULL,
  business_id text,
  product_id text NOT NULL DEFAULT '',
  package_name text NOT NULL DEFAULT '',
  package_sku text NOT NULL DEFAULT '',
  conversion_quantity numeric NOT NULL DEFAULT 1,
  package_purchase_cost numeric NOT NULL DEFAULT 0,
  package_selling_price numeric NOT NULL DEFAULT 0,
  status text NOT NULL DEFAULT 'active',
  updated_at timestamptz NOT NULL DEFAULT now(),
  data jsonb NOT NULL,
  PRIMARY KEY (owner_id, id)
);

CREATE TABLE IF NOT EXISTS public.erp_product_images (
  id text NOT NULL,
  owner_id text NOT NULL,
  business_id text,
  product_id text NOT NULL DEFAULT '',
  is_primary boolean NOT NULL DEFAULT false,
  sort_order integer NOT NULL DEFAULT 0,
  updated_at timestamptz NOT NULL DEFAULT now(),
  data jsonb NOT NULL,
  PRIMARY KEY (owner_id, id)
);

CREATE TABLE IF NOT EXISTS public.erp_product_variations (
  id text NOT NULL,
  owner_id text NOT NULL,
  business_id text,
  product_id text NOT NULL DEFAULT '',
  name text NOT NULL DEFAULT '',
  sku text NOT NULL DEFAULT '',
  price numeric NOT NULL DEFAULT 0,
  updated_at timestamptz NOT NULL DEFAULT now(),
  data jsonb NOT NULL,
  PRIMARY KEY (owner_id, id)
);

CREATE TABLE IF NOT EXISTS public.erp_sale_items (
  id text NOT NULL,
  owner_id text NOT NULL,
  business_id text,
  sale_id text NOT NULL DEFAULT '',
  branch_id text NOT NULL DEFAULT '',
  product_id text NOT NULL DEFAULT '',
  product_name text NOT NULL DEFAULT '',
  sku text NOT NULL DEFAULT '',
  qty numeric NOT NULL DEFAULT 0,
  unit text NOT NULL DEFAULT 'pc',
  unit_factor numeric NOT NULL DEFAULT 1,
  base_qty numeric NOT NULL DEFAULT 0,
  price numeric NOT NULL DEFAULT 0,
  discount numeric NOT NULL DEFAULT 0,
  total numeric NOT NULL DEFAULT 0,
  updated_at timestamptz NOT NULL DEFAULT now(),
  data jsonb NOT NULL,
  PRIMARY KEY (owner_id, id)
);

CREATE TABLE IF NOT EXISTS public.erp_purchase_items (
  id text NOT NULL,
  owner_id text NOT NULL,
  business_id text,
  purchase_id text NOT NULL DEFAULT '',
  branch_id text NOT NULL DEFAULT '',
  product_id text NOT NULL DEFAULT '',
  product_name text NOT NULL DEFAULT '',
  sku text NOT NULL DEFAULT '',
  qty numeric NOT NULL DEFAULT 0,
  unit text NOT NULL DEFAULT 'pc',
  price numeric NOT NULL DEFAULT 0,
  total numeric NOT NULL DEFAULT 0,
  updated_at timestamptz NOT NULL DEFAULT now(),
  data jsonb NOT NULL,
  PRIMARY KEY (owner_id, id)
);

CREATE TABLE IF NOT EXISTS public.biz_quotation_items (
  id text NOT NULL,
  owner_id text NOT NULL,
  business_id text,
  quotation_id text NOT NULL DEFAULT '',
  branch_id text NOT NULL DEFAULT '',
  product_id text NOT NULL DEFAULT '',
  product_name text NOT NULL DEFAULT '',
  sku text NOT NULL DEFAULT '',
  qty numeric NOT NULL DEFAULT 0,
  unit text NOT NULL DEFAULT 'pc',
  unit_factor numeric NOT NULL DEFAULT 1,
  base_qty numeric NOT NULL DEFAULT 0,
  price numeric NOT NULL DEFAULT 0,
  discount numeric NOT NULL DEFAULT 0,
  total numeric NOT NULL DEFAULT 0,
  updated_at timestamptz NOT NULL DEFAULT now(),
  data jsonb NOT NULL,
  PRIMARY KEY (owner_id, id)
);

CREATE TABLE IF NOT EXISTS public.erp_role_permissions (
  id text NOT NULL,
  owner_id text NOT NULL,
  business_id text,
  role text NOT NULL DEFAULT '',
  updated_at timestamptz NOT NULL DEFAULT now(),
  data jsonb NOT NULL,
  PRIMARY KEY (owner_id, id)
);

CREATE TABLE IF NOT EXISTS public.biz_exchange_rates (
  id text NOT NULL,
  owner_id text NOT NULL,
  business_id text,
  currency text NOT NULL DEFAULT 'USD',
  rate_to_usd numeric NOT NULL DEFAULT 1,
  updated_at timestamptz NOT NULL DEFAULT now(),
  data jsonb NOT NULL,
  PRIMARY KEY (owner_id, id)
);

CREATE TABLE IF NOT EXISTS public.erp_subscriptions (
  id text NOT NULL,
  owner_id text NOT NULL,
  business_id text,
  plan text NOT NULL DEFAULT 'Growth',
  status text NOT NULL DEFAULT 'active',
  renewal_date text NOT NULL DEFAULT '',
  updated_at timestamptz NOT NULL DEFAULT now(),
  data jsonb NOT NULL,
  PRIMARY KEY (owner_id, id)
);

-- ============================================================================
-- 4. IDEMPOTENT COLUMN UPGRADES FOR EXISTING DATABASES
-- ============================================================================

ALTER TABLE public.erp_business_profiles ADD COLUMN IF NOT EXISTS brand_theme jsonb NOT NULL DEFAULT '{}'::jsonb;
ALTER TABLE public.erp_business_profiles ADD COLUMN IF NOT EXISTS document_template jsonb NOT NULL DEFAULT '{}'::jsonb;

ALTER TABLE public.erp_branches ADD COLUMN IF NOT EXISTS phone text NOT NULL DEFAULT '';
ALTER TABLE public.erp_branches ADD COLUMN IF NOT EXISTS manager text NOT NULL DEFAULT '';
ALTER TABLE public.erp_branches ADD COLUMN IF NOT EXISTS warehouse_id text NOT NULL DEFAULT '';
ALTER TABLE public.erp_branches ADD COLUMN IF NOT EXISTS is_main boolean NOT NULL DEFAULT false;

ALTER TABLE public.erp_warehouses ADD COLUMN IF NOT EXISTS branch_id text NOT NULL DEFAULT '';
ALTER TABLE public.erp_categories ADD COLUMN IF NOT EXISTS image text NOT NULL DEFAULT '';
ALTER TABLE public.erp_categories ADD COLUMN IF NOT EXISTS parent_id text NOT NULL DEFAULT '';
ALTER TABLE public.erp_brands ADD COLUMN IF NOT EXISTS notes text NOT NULL DEFAULT '';
ALTER TABLE public.erp_units ADD COLUMN IF NOT EXISTS factor numeric NOT NULL DEFAULT 1;
ALTER TABLE public.erp_units ADD COLUMN IF NOT EXISTS unit_category text NOT NULL DEFAULT 'Count';
ALTER TABLE public.erp_units ADD COLUMN IF NOT EXISTS status text NOT NULL DEFAULT 'active';
ALTER TABLE public.erp_wholesale_pack_units ADD COLUMN IF NOT EXISTS unit_category text NOT NULL DEFAULT 'Wholesale Packaging';
ALTER TABLE public.erp_wholesale_pack_units ADD COLUMN IF NOT EXISTS base_unit_short text NOT NULL DEFAULT 'pc';
ALTER TABLE public.erp_expense_categories ADD COLUMN IF NOT EXISTS image text NOT NULL DEFAULT '';
ALTER TABLE public.erp_expense_categories ADD COLUMN IF NOT EXISTS budget numeric NOT NULL DEFAULT 0;

ALTER TABLE public.erp_products ADD COLUMN IF NOT EXISTS branch_id text NOT NULL DEFAULT '';
ALTER TABLE public.erp_products ADD COLUMN IF NOT EXISTS warehouse_id text NOT NULL DEFAULT '';
ALTER TABLE public.erp_products ADD COLUMN IF NOT EXISTS barcode text NOT NULL DEFAULT '';
ALTER TABLE public.erp_products ADD COLUMN IF NOT EXISTS barcode_symbology text NOT NULL DEFAULT 'Code 128';
ALTER TABLE public.erp_products ADD COLUMN IF NOT EXISTS brand text NOT NULL DEFAULT '';
ALTER TABLE public.erp_products ADD COLUMN IF NOT EXISTS unit text NOT NULL DEFAULT 'pc';
ALTER TABLE public.erp_products ADD COLUMN IF NOT EXISTS unit_category text NOT NULL DEFAULT 'Count';
ALTER TABLE public.erp_products ADD COLUMN IF NOT EXISTS wholesale_unit text NOT NULL DEFAULT '';
ALTER TABLE public.erp_products ADD COLUMN IF NOT EXISTS units_per_pack numeric NOT NULL DEFAULT 1;
ALTER TABLE public.erp_products ADD COLUMN IF NOT EXISTS selling_type text NOT NULL DEFAULT 'both';
ALTER TABLE public.erp_products ADD COLUMN IF NOT EXISTS product_type text NOT NULL DEFAULT 'single';
ALTER TABLE public.erp_products ADD COLUMN IF NOT EXISTS purchase_price numeric NOT NULL DEFAULT 0;
ALTER TABLE public.erp_products ADD COLUMN IF NOT EXISTS wholesale_price numeric NOT NULL DEFAULT 0;
ALTER TABLE public.erp_products ADD COLUMN IF NOT EXISTS min_price numeric NOT NULL DEFAULT 0;
ALTER TABLE public.erp_products ADD COLUMN IF NOT EXISTS tax_type text NOT NULL DEFAULT 'exclusive';
ALTER TABLE public.erp_products ADD COLUMN IF NOT EXISTS tax_rate numeric NOT NULL DEFAULT 0;
ALTER TABLE public.erp_products ADD COLUMN IF NOT EXISTS discount_type text NOT NULL DEFAULT 'none';
ALTER TABLE public.erp_products ADD COLUMN IF NOT EXISTS discount_value numeric NOT NULL DEFAULT 0;
ALTER TABLE public.erp_products ADD COLUMN IF NOT EXISTS reserved numeric NOT NULL DEFAULT 0;
ALTER TABLE public.erp_products ADD COLUMN IF NOT EXISTS reorder_level numeric NOT NULL DEFAULT 0;
ALTER TABLE public.erp_products ADD COLUMN IF NOT EXISTS supplier_id text NOT NULL DEFAULT '';
ALTER TABLE public.erp_products ADD COLUMN IF NOT EXISTS warehouse text NOT NULL DEFAULT '';
ALTER TABLE public.erp_products ADD COLUMN IF NOT EXISTS sales_channel text NOT NULL DEFAULT 'both';
ALTER TABLE public.erp_products ADD COLUMN IF NOT EXISTS description text NOT NULL DEFAULT '';
ALTER TABLE public.erp_products ADD COLUMN IF NOT EXISTS image text NOT NULL DEFAULT '';
ALTER TABLE public.erp_products ADD COLUMN IF NOT EXISTS warranty text NOT NULL DEFAULT '';
ALTER TABLE public.erp_products ADD COLUMN IF NOT EXISTS manufacturer text NOT NULL DEFAULT '';
ALTER TABLE public.erp_products ADD COLUMN IF NOT EXISTS manufactured_date text NOT NULL DEFAULT '';
ALTER TABLE public.erp_products ADD COLUMN IF NOT EXISTS expiry_date text NOT NULL DEFAULT '';
ALTER TABLE public.erp_products ADD COLUMN IF NOT EXISTS expiry boolean NOT NULL DEFAULT false;
ALTER TABLE public.erp_products ADD COLUMN IF NOT EXISTS batch boolean NOT NULL DEFAULT false;

ALTER TABLE public.erp_customer_groups ADD COLUMN IF NOT EXISTS color text NOT NULL DEFAULT '';
ALTER TABLE public.erp_customers ADD COLUMN IF NOT EXISTS branch_id text NOT NULL DEFAULT '';
ALTER TABLE public.erp_customers ADD COLUMN IF NOT EXISTS group_id text NOT NULL DEFAULT '';
ALTER TABLE public.erp_customers ADD COLUMN IF NOT EXISTS address text NOT NULL DEFAULT '';
ALTER TABLE public.erp_customers ADD COLUMN IF NOT EXISTS balance numeric NOT NULL DEFAULT 0;
ALTER TABLE public.erp_suppliers ADD COLUMN IF NOT EXISTS branch_id text NOT NULL DEFAULT '';
ALTER TABLE public.erp_suppliers ADD COLUMN IF NOT EXISTS email text NOT NULL DEFAULT '';
ALTER TABLE public.erp_suppliers ADD COLUMN IF NOT EXISTS address text NOT NULL DEFAULT '';
ALTER TABLE public.erp_suppliers ADD COLUMN IF NOT EXISTS balance numeric NOT NULL DEFAULT 0;

ALTER TABLE public.erp_sales ADD COLUMN IF NOT EXISTS sale_mode text NOT NULL DEFAULT 'retail';
ALTER TABLE public.erp_sales ADD COLUMN IF NOT EXISTS subtotal numeric NOT NULL DEFAULT 0;
ALTER TABLE public.erp_sales ADD COLUMN IF NOT EXISTS discount numeric NOT NULL DEFAULT 0;
ALTER TABLE public.erp_sales ADD COLUMN IF NOT EXISTS tax numeric NOT NULL DEFAULT 0;
ALTER TABLE public.erp_sales ADD COLUMN IF NOT EXISTS shipping numeric NOT NULL DEFAULT 0;

ALTER TABLE public.erp_sale_returns ADD COLUMN IF NOT EXISTS branch_id text NOT NULL DEFAULT '';
ALTER TABLE public.erp_purchases ADD COLUMN IF NOT EXISTS branch_id text NOT NULL DEFAULT '';
ALTER TABLE public.erp_transactions ADD COLUMN IF NOT EXISTS branch_id text NOT NULL DEFAULT '';
ALTER TABLE public.erp_journal_entries ADD COLUMN IF NOT EXISTS branch_id text NOT NULL DEFAULT '';
ALTER TABLE public.erp_stock_movements ADD COLUMN IF NOT EXISTS branch_id text NOT NULL DEFAULT '';
ALTER TABLE public.erp_stock_transfers ADD COLUMN IF NOT EXISTS branch_id text NOT NULL DEFAULT '';
ALTER TABLE public.erp_stock_adjustments ADD COLUMN IF NOT EXISTS branch_id text NOT NULL DEFAULT '';
ALTER TABLE public.erp_batches ADD COLUMN IF NOT EXISTS branch_id text NOT NULL DEFAULT '';
ALTER TABLE public.erp_payroll_runs ADD COLUMN IF NOT EXISTS branch_id text NOT NULL DEFAULT '';
ALTER TABLE public.erp_advances ADD COLUMN IF NOT EXISTS branch_id text NOT NULL DEFAULT '';
ALTER TABLE public.erp_commissions ADD COLUMN IF NOT EXISTS branch_id text NOT NULL DEFAULT '';
ALTER TABLE public.erp_maintenance ADD COLUMN IF NOT EXISTS branch_id text NOT NULL DEFAULT '';
ALTER TABLE public.erp_services ADD COLUMN IF NOT EXISTS branch_id text NOT NULL DEFAULT '';
ALTER TABLE public.erp_bookings ADD COLUMN IF NOT EXISTS branch_id text NOT NULL DEFAULT '';
ALTER TABLE public.erp_tasks ADD COLUMN IF NOT EXISTS branch_id text NOT NULL DEFAULT '';
ALTER TABLE public.erp_reminders ADD COLUMN IF NOT EXISTS branch_id text NOT NULL DEFAULT '';
ALTER TABLE public.erp_notifications ADD COLUMN IF NOT EXISTS branch_id text NOT NULL DEFAULT '';
ALTER TABLE public.erp_activity ADD COLUMN IF NOT EXISTS branch_id text NOT NULL DEFAULT '';

ALTER TABLE public.biz_users ADD COLUMN IF NOT EXISTS branch_id text NOT NULL DEFAULT '';
ALTER TABLE public.biz_quotations ADD COLUMN IF NOT EXISTS customer_id text NOT NULL DEFAULT '';
ALTER TABLE public.biz_quotations ADD COLUMN IF NOT EXISTS branch_id text NOT NULL DEFAULT '';
ALTER TABLE public.biz_quotations ADD COLUMN IF NOT EXISTS sale_mode text NOT NULL DEFAULT 'retail';
ALTER TABLE public.biz_quotations ADD COLUMN IF NOT EXISTS valid_until text NOT NULL DEFAULT '';
ALTER TABLE public.biz_quotations ADD COLUMN IF NOT EXISTS subtotal numeric NOT NULL DEFAULT 0;
ALTER TABLE public.biz_quotations ADD COLUMN IF NOT EXISTS discount numeric NOT NULL DEFAULT 0;
ALTER TABLE public.biz_quotations ADD COLUMN IF NOT EXISTS tax numeric NOT NULL DEFAULT 0;
ALTER TABLE public.biz_quotations ADD COLUMN IF NOT EXISTS shipping numeric NOT NULL DEFAULT 0;
ALTER TABLE public.biz_stock_counts ADD COLUMN IF NOT EXISTS branch_id text NOT NULL DEFAULT '';
ALTER TABLE public.biz_cash_sessions ADD COLUMN IF NOT EXISTS branch_id text NOT NULL DEFAULT '';
ALTER TABLE public.biz_leave_requests ADD COLUMN IF NOT EXISTS branch_id text NOT NULL DEFAULT '';
ALTER TABLE public.biz_expense_approvals ADD COLUMN IF NOT EXISTS branch_id text NOT NULL DEFAULT '';
ALTER TABLE public.biz_service_orders ADD COLUMN IF NOT EXISTS branch_id text NOT NULL DEFAULT '';
ALTER TABLE public.biz_invitations ADD COLUMN IF NOT EXISTS branch_id text NOT NULL DEFAULT '';
ALTER TABLE public.biz_departments ADD COLUMN IF NOT EXISTS branch_id text NOT NULL DEFAULT '';
ALTER TABLE public.biz_audit_logs ADD COLUMN IF NOT EXISTS branch_id text NOT NULL DEFAULT '';
ALTER TABLE public.biz_purchase_returns ADD COLUMN IF NOT EXISTS branch_id text NOT NULL DEFAULT '';

-- ============================================================================
-- 5. INDEXES FOR FILTERING, BRANCH SCOPING & SORTING
-- ============================================================================

CREATE INDEX IF NOT EXISTS idx_applications_owner_id ON public.applications (owner_id);
CREATE INDEX IF NOT EXISTS idx_applications_status ON public.applications (status);
CREATE INDEX IF NOT EXISTS idx_payments_application_id ON public.payments (application_id);
CREATE INDEX IF NOT EXISTS idx_payments_status ON public.payments (status);
CREATE INDEX IF NOT EXISTS idx_businesses_owner_id ON public.businesses (owner_id);
CREATE INDEX IF NOT EXISTS idx_subscriptions_business_id ON public.subscriptions (business_id);
CREATE INDEX IF NOT EXISTS idx_notifications_target_owner ON public.notifications (target_owner_id);
CREATE INDEX IF NOT EXISTS idx_audit_logs_timestamp ON public.audit_logs (timestamp DESC);
CREATE INDEX IF NOT EXISTS idx_business_workspaces_owner_id ON public.business_workspaces (owner_id);
CREATE INDEX IF NOT EXISTS idx_business_workspaces_business_id ON public.business_workspaces (business_id);
CREATE INDEX IF NOT EXISTS idx_staff_accounts_owner_id ON public.staff_accounts (owner_id);
CREATE INDEX IF NOT EXISTS idx_staff_accounts_email ON public.staff_accounts (email);
CREATE INDEX IF NOT EXISTS idx_cash_register_shifts_owner_id ON public.cash_register_shifts (owner_id, opened_at DESC);

CREATE INDEX IF NOT EXISTS idx_erp_sales_owner ON public.erp_sales (owner_id, sale_date DESC);
CREATE INDEX IF NOT EXISTS idx_erp_sales_branch ON public.erp_sales (owner_id, branch_id);
CREATE INDEX IF NOT EXISTS idx_erp_purchases_branch ON public.erp_purchases (owner_id, branch_id);
CREATE INDEX IF NOT EXISTS idx_erp_products_owner ON public.erp_products (owner_id, name);
CREATE INDEX IF NOT EXISTS idx_erp_products_barcode ON public.erp_products (owner_id, barcode);
CREATE INDEX IF NOT EXISTS idx_erp_customers_owner ON public.erp_customers (owner_id, name);
CREATE INDEX IF NOT EXISTS idx_erp_debts_owner ON public.erp_debts (owner_id, type);
CREATE INDEX IF NOT EXISTS idx_erp_expenses_owner ON public.erp_expenses (owner_id, expense_date DESC);
CREATE INDEX IF NOT EXISTS idx_erp_transactions_owner ON public.erp_transactions (owner_id, tx_date DESC);
CREATE INDEX IF NOT EXISTS idx_erp_employees_owner ON public.erp_employees (owner_id, name);
CREATE INDEX IF NOT EXISTS idx_biz_quotations_owner ON public.biz_quotations (owner_id, quote_date DESC);
CREATE INDEX IF NOT EXISTS idx_biz_audit_logs_owner ON public.biz_audit_logs (owner_id, updated_at DESC);
CREATE INDEX IF NOT EXISTS idx_erp_product_packaging_product ON public.erp_product_packaging (owner_id, product_id);
CREATE INDEX IF NOT EXISTS idx_erp_product_images_product ON public.erp_product_images (owner_id, product_id);
CREATE INDEX IF NOT EXISTS idx_erp_product_variations_product ON public.erp_product_variations (owner_id, product_id);
CREATE INDEX IF NOT EXISTS idx_erp_sale_items_sale ON public.erp_sale_items (owner_id, sale_id);
CREATE INDEX IF NOT EXISTS idx_erp_purchase_items_purchase ON public.erp_purchase_items (owner_id, purchase_id);
CREATE INDEX IF NOT EXISTS idx_biz_quotation_items_quote ON public.biz_quotation_items (owner_id, quotation_id);

-- ============================================================================
-- 6. ROW LEVEL SECURITY & SERVICE_ROLE GRANTS
-- ============================================================================

ALTER TABLE public.plans ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.admin_roles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.admin_users ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.owner_accounts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.otp_challenges ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.applications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.payments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.businesses ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.subscriptions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.support_tickets ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.audit_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.contact_inquiries ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.platform_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.business_workspaces ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.staff_accounts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.cash_register_shifts ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.erp_business_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.erp_branches ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.erp_warehouses ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.erp_categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.erp_brands ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.erp_units ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.erp_wholesale_pack_units ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.erp_products ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.erp_customer_groups ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.erp_customers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.erp_suppliers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.erp_sales ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.erp_sale_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.erp_sale_returns ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.erp_purchases ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.erp_purchase_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.erp_debts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.erp_expense_categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.erp_expenses ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.erp_accounts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.erp_transactions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.erp_journal_entries ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.erp_stock_movements ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.erp_stock_transfers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.erp_stock_adjustments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.erp_batches ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.erp_employees ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.erp_attendance ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.erp_shifts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.erp_payroll_runs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.erp_advances ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.erp_commissions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.erp_assets ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.erp_maintenance ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.erp_services ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.erp_bookings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.erp_tasks ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.erp_reminders ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.erp_notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.erp_support_tickets ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.erp_activity ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.erp_ai_messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.erp_role_permissions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.erp_subscriptions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.biz_orgs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.biz_users ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.biz_brands ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.biz_quotations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.biz_quotation_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.biz_price_lists ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.biz_stock_counts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.biz_cash_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.biz_leave_requests ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.biz_financial_periods ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.biz_expense_approvals ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.biz_service_orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.biz_invitations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.biz_departments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.biz_audit_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.biz_purchase_returns ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.biz_supplier_groups ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.biz_role_definitions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.biz_exchange_rates ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.erp_product_packaging ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.erp_product_images ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.erp_product_variations ENABLE ROW LEVEL SECURITY;

-- ============================================================================
-- 7. PRODUCT PRICING TIERS, MULTI-UNIT CONVERSIONS, STOCK & TAX TABLES
-- ============================================================================

ALTER TABLE public.erp_products ADD COLUMN IF NOT EXISTS purchase_unit text NOT NULL DEFAULT 'pc';
ALTER TABLE public.erp_products ADD COLUMN IF NOT EXISTS purchase_unit_cost numeric NOT NULL DEFAULT 0;
ALTER TABLE public.erp_products ADD COLUMN IF NOT EXISTS purchase_conversion_rate numeric NOT NULL DEFAULT 1;
ALTER TABLE public.erp_products ADD COLUMN IF NOT EXISTS retail_unit text NOT NULL DEFAULT 'pc';
ALTER TABLE public.erp_products ADD COLUMN IF NOT EXISTS retail_conversion_rate numeric NOT NULL DEFAULT 1;
ALTER TABLE public.erp_products ADD COLUMN IF NOT EXISTS min_wholesale_price numeric NOT NULL DEFAULT 0;
ALTER TABLE public.erp_products ADD COLUMN IF NOT EXISTS min_wholesale_qty numeric NOT NULL DEFAULT 1;
ALTER TABLE public.erp_products ADD COLUMN IF NOT EXISTS allow_quantity_pricing boolean NOT NULL DEFAULT false;
ALTER TABLE public.erp_products ADD COLUMN IF NOT EXISTS apply_tax boolean NOT NULL DEFAULT false;
ALTER TABLE public.erp_products ADD COLUMN IF NOT EXISTS opening_stock numeric NOT NULL DEFAULT 0;
ALTER TABLE public.erp_products ADD COLUMN IF NOT EXISTS opening_stock_unit text NOT NULL DEFAULT 'pc';
ALTER TABLE public.erp_products ADD COLUMN IF NOT EXISTS min_stock numeric NOT NULL DEFAULT 0;
ALTER TABLE public.erp_products ADD COLUMN IF NOT EXISTS max_stock numeric NOT NULL DEFAULT 0;
ALTER TABLE public.erp_products ADD COLUMN IF NOT EXISTS stock_location text NOT NULL DEFAULT '';
ALTER TABLE public.erp_products ADD COLUMN IF NOT EXISTS track_inventory boolean NOT NULL DEFAULT true;
ALTER TABLE public.erp_products ADD COLUMN IF NOT EXISTS weight text NOT NULL DEFAULT '';
ALTER TABLE public.erp_products ADD COLUMN IF NOT EXISTS dimensions text NOT NULL DEFAULT '';
ALTER TABLE public.erp_products ADD COLUMN IF NOT EXISTS batch_no text NOT NULL DEFAULT '';
ALTER TABLE public.erp_products ADD COLUMN IF NOT EXISTS batch_info text NOT NULL DEFAULT '';

CREATE TABLE IF NOT EXISTS public.erp_product_prices (
  id text NOT NULL,
  owner_id text NOT NULL,
  business_id text,
  product_id text NOT NULL DEFAULT '',
  selling_type text NOT NULL DEFAULT 'both',
  purchase_price numeric NOT NULL DEFAULT 0,
  retail_price numeric NOT NULL DEFAULT 0,
  min_retail_price numeric NOT NULL DEFAULT 0,
  wholesale_price numeric NOT NULL DEFAULT 0,
  min_wholesale_price numeric NOT NULL DEFAULT 0,
  min_wholesale_qty numeric NOT NULL DEFAULT 1,
  allow_quantity_pricing boolean NOT NULL DEFAULT false,
  tax_type text NOT NULL DEFAULT 'exclusive',
  tax_rate numeric NOT NULL DEFAULT 0,
  updated_at timestamptz NOT NULL DEFAULT now(),
  data jsonb NOT NULL,
  PRIMARY KEY (owner_id, id)
);

CREATE TABLE IF NOT EXISTS public.erp_product_price_tiers (
  id text NOT NULL,
  owner_id text NOT NULL,
  business_id text,
  product_id text NOT NULL DEFAULT '',
  min_qty numeric NOT NULL DEFAULT 1,
  max_qty numeric,
  unit_price numeric NOT NULL DEFAULT 0,
  sort_order integer NOT NULL DEFAULT 0,
  updated_at timestamptz NOT NULL DEFAULT now(),
  data jsonb NOT NULL,
  PRIMARY KEY (owner_id, id)
);

CREATE TABLE IF NOT EXISTS public.erp_product_stocks (
  id text NOT NULL,
  owner_id text NOT NULL,
  business_id text,
  product_id text NOT NULL DEFAULT '',
  branch_id text NOT NULL DEFAULT '',
  warehouse_id text NOT NULL DEFAULT '',
  stock numeric NOT NULL DEFAULT 0,
  opening_stock numeric NOT NULL DEFAULT 0,
  min_stock numeric NOT NULL DEFAULT 0,
  reorder_level numeric NOT NULL DEFAULT 0,
  max_stock numeric NOT NULL DEFAULT 0,
  stock_location text NOT NULL DEFAULT '',
  track_inventory boolean NOT NULL DEFAULT true,
  updated_at timestamptz NOT NULL DEFAULT now(),
  data jsonb NOT NULL,
  PRIMARY KEY (owner_id, id)
);

CREATE TABLE IF NOT EXISTS public.erp_tax_rates (
  id text NOT NULL,
  owner_id text NOT NULL,
  business_id text,
  name text NOT NULL DEFAULT '',
  tax_type text NOT NULL DEFAULT 'exclusive',
  rate numeric NOT NULL DEFAULT 0,
  is_active boolean NOT NULL DEFAULT true,
  updated_at timestamptz NOT NULL DEFAULT now(),
  data jsonb NOT NULL,
  PRIMARY KEY (owner_id, id)
);

CREATE INDEX IF NOT EXISTS idx_erp_product_prices_product ON public.erp_product_prices (owner_id, product_id);
CREATE INDEX IF NOT EXISTS idx_erp_product_price_tiers_product ON public.erp_product_price_tiers (owner_id, product_id, min_qty);
CREATE INDEX IF NOT EXISTS idx_erp_product_stocks_product ON public.erp_product_stocks (owner_id, product_id);
CREATE INDEX IF NOT EXISTS idx_erp_tax_rates_owner ON public.erp_tax_rates (owner_id, rate);

ALTER TABLE public.erp_product_prices ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.erp_product_price_tiers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.erp_product_stocks ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.erp_tax_rates ENABLE ROW LEVEL SECURITY;

-- ============================================================================
-- 8. PURCHASE ORDERS, GOODS RECEIVING (GRN), LANDED COSTS, MULTI-PAYMENTS & SUPPLIER LEDGER
-- ============================================================================

ALTER TABLE public.erp_suppliers ADD COLUMN IF NOT EXISTS code text NOT NULL DEFAULT '';
ALTER TABLE public.erp_suppliers ADD COLUMN IF NOT EXISTS payment_terms text NOT NULL DEFAULT '';
ALTER TABLE public.erp_suppliers ADD COLUMN IF NOT EXISTS currency text NOT NULL DEFAULT 'USD';

ALTER TABLE public.erp_purchases ADD COLUMN IF NOT EXISTS reference text NOT NULL DEFAULT '';
ALTER TABLE public.erp_purchases ADD COLUMN IF NOT EXISTS purchase_reference text NOT NULL DEFAULT '';
ALTER TABLE public.erp_purchases ADD COLUMN IF NOT EXISTS warehouse_id text NOT NULL DEFAULT '';
ALTER TABLE public.erp_purchases ADD COLUMN IF NOT EXISTS created_by text NOT NULL DEFAULT '';
ALTER TABLE public.erp_purchases ADD COLUMN IF NOT EXISTS received_by text NOT NULL DEFAULT '';
ALTER TABLE public.erp_purchases ADD COLUMN IF NOT EXISTS currency text NOT NULL DEFAULT 'USD';
ALTER TABLE public.erp_purchases ADD COLUMN IF NOT EXISTS exchange_rate numeric NOT NULL DEFAULT 1;
ALTER TABLE public.erp_purchases ADD COLUMN IF NOT EXISTS subtotal numeric NOT NULL DEFAULT 0;
ALTER TABLE public.erp_purchases ADD COLUMN IF NOT EXISTS discount numeric NOT NULL DEFAULT 0;
ALTER TABLE public.erp_purchases ADD COLUMN IF NOT EXISTS tax numeric NOT NULL DEFAULT 0;
ALTER TABLE public.erp_purchases ADD COLUMN IF NOT EXISTS shipping numeric NOT NULL DEFAULT 0;
ALTER TABLE public.erp_purchases ADD COLUMN IF NOT EXISTS customs_duty numeric NOT NULL DEFAULT 0;
ALTER TABLE public.erp_purchases ADD COLUMN IF NOT EXISTS handling_charges numeric NOT NULL DEFAULT 0;
ALTER TABLE public.erp_purchases ADD COLUMN IF NOT EXISTS other_expenses numeric NOT NULL DEFAULT 0;
ALTER TABLE public.erp_purchases ADD COLUMN IF NOT EXISTS landed_cost_method text NOT NULL DEFAULT 'by_value';
ALTER TABLE public.erp_purchases ADD COLUMN IF NOT EXISTS po_status text NOT NULL DEFAULT 'ordered';
ALTER TABLE public.erp_purchases ADD COLUMN IF NOT EXISTS receiving_status text NOT NULL DEFAULT 'pending_delivery';
ALTER TABLE public.erp_purchases ADD COLUMN IF NOT EXISTS payment_status text NOT NULL DEFAULT 'unpaid';
ALTER TABLE public.erp_purchases ADD COLUMN IF NOT EXISTS inspection_status text NOT NULL DEFAULT 'pending';
ALTER TABLE public.erp_purchases ADD COLUMN IF NOT EXISTS stock_posted boolean NOT NULL DEFAULT false;
ALTER TABLE public.erp_purchases ADD COLUMN IF NOT EXISTS expected_delivery_date text NOT NULL DEFAULT '';
ALTER TABLE public.erp_purchases ADD COLUMN IF NOT EXISTS received_date text NOT NULL DEFAULT '';
ALTER TABLE public.erp_purchases ADD COLUMN IF NOT EXISTS due_date text NOT NULL DEFAULT '';

ALTER TABLE public.erp_purchase_items ADD COLUMN IF NOT EXISTS ordered_qty numeric NOT NULL DEFAULT 0;
ALTER TABLE public.erp_purchase_items ADD COLUMN IF NOT EXISTS received_qty numeric NOT NULL DEFAULT 0;
ALTER TABLE public.erp_purchase_items ADD COLUMN IF NOT EXISTS remaining_qty numeric NOT NULL DEFAULT 0;
ALTER TABLE public.erp_purchase_items ADD COLUMN IF NOT EXISTS bonus_qty numeric NOT NULL DEFAULT 0;
ALTER TABLE public.erp_purchase_items ADD COLUMN IF NOT EXISTS damaged_qty numeric NOT NULL DEFAULT 0;
ALTER TABLE public.erp_purchase_items ADD COLUMN IF NOT EXISTS shortage_qty numeric NOT NULL DEFAULT 0;
ALTER TABLE public.erp_purchase_items ADD COLUMN IF NOT EXISTS base_unit text NOT NULL DEFAULT 'pc';
ALTER TABLE public.erp_purchase_items ADD COLUMN IF NOT EXISTS unit_factor numeric NOT NULL DEFAULT 1;
ALTER TABLE public.erp_purchase_items ADD COLUMN IF NOT EXISTS base_qty numeric NOT NULL DEFAULT 0;
ALTER TABLE public.erp_purchase_items ADD COLUMN IF NOT EXISTS catalog_cost numeric NOT NULL DEFAULT 0;
ALTER TABLE public.erp_purchase_items ADD COLUMN IF NOT EXISTS discount numeric NOT NULL DEFAULT 0;
ALTER TABLE public.erp_purchase_items ADD COLUMN IF NOT EXISTS tax numeric NOT NULL DEFAULT 0;
ALTER TABLE public.erp_purchase_items ADD COLUMN IF NOT EXISTS allocated_landed_cost numeric NOT NULL DEFAULT 0;
ALTER TABLE public.erp_purchase_items ADD COLUMN IF NOT EXISTS final_cost_per_base_unit numeric NOT NULL DEFAULT 0;

CREATE TABLE IF NOT EXISTS public.erp_purchase_payments (
  id text NOT NULL,
  owner_id text NOT NULL,
  business_id text,
  purchase_id text NOT NULL DEFAULT '',
  supplier_id text NOT NULL DEFAULT '',
  branch_id text NOT NULL DEFAULT '',
  payment_date text NOT NULL DEFAULT '',
  amount numeric NOT NULL DEFAULT 0,
  method text NOT NULL DEFAULT 'cash',
  account_id text NOT NULL DEFAULT '',
  reference text NOT NULL DEFAULT '',
  updated_at timestamptz NOT NULL DEFAULT now(),
  data jsonb NOT NULL,
  PRIMARY KEY (owner_id, id)
);

CREATE TABLE IF NOT EXISTS public.erp_goods_received_notes (
  id text NOT NULL,
  owner_id text NOT NULL,
  business_id text,
  grn_number text NOT NULL DEFAULT '',
  purchase_id text NOT NULL DEFAULT '',
  po_number text NOT NULL DEFAULT '',
  supplier_id text NOT NULL DEFAULT '',
  warehouse_id text NOT NULL DEFAULT '',
  branch_id text NOT NULL DEFAULT '',
  received_date text NOT NULL DEFAULT '',
  received_by text NOT NULL DEFAULT '',
  receiving_status text NOT NULL DEFAULT 'received',
  inspection_status text NOT NULL DEFAULT 'passed',
  stock_posted boolean NOT NULL DEFAULT false,
  updated_at timestamptz NOT NULL DEFAULT now(),
  data jsonb NOT NULL,
  PRIMARY KEY (owner_id, id)
);

CREATE TABLE IF NOT EXISTS public.erp_goods_received_items (
  id text NOT NULL,
  owner_id text NOT NULL,
  business_id text,
  grn_id text NOT NULL DEFAULT '',
  purchase_id text NOT NULL DEFAULT '',
  branch_id text NOT NULL DEFAULT '',
  product_id text NOT NULL DEFAULT '',
  product_name text NOT NULL DEFAULT '',
  ordered_qty numeric NOT NULL DEFAULT 0,
  received_qty numeric NOT NULL DEFAULT 0,
  bonus_qty numeric NOT NULL DEFAULT 0,
  damaged_qty numeric NOT NULL DEFAULT 0,
  shortage_qty numeric NOT NULL DEFAULT 0,
  posted_base_qty numeric NOT NULL DEFAULT 0,
  batch_number text NOT NULL DEFAULT '',
  expiry_date text NOT NULL DEFAULT '',
  updated_at timestamptz NOT NULL DEFAULT now(),
  data jsonb NOT NULL,
  PRIMARY KEY (owner_id, id)
);

CREATE TABLE IF NOT EXISTS public.erp_purchase_expenses (
  id text NOT NULL,
  owner_id text NOT NULL,
  business_id text,
  purchase_id text NOT NULL DEFAULT '',
  branch_id text NOT NULL DEFAULT '',
  expense_type text NOT NULL DEFAULT '',
  amount numeric NOT NULL DEFAULT 0,
  allocation_method text NOT NULL DEFAULT 'by_value',
  updated_at timestamptz NOT NULL DEFAULT now(),
  data jsonb NOT NULL,
  PRIMARY KEY (owner_id, id)
);

CREATE TABLE IF NOT EXISTS public.erp_purchase_return_items (
  id text NOT NULL,
  owner_id text NOT NULL,
  business_id text,
  return_id text NOT NULL DEFAULT '',
  purchase_id text NOT NULL DEFAULT '',
  branch_id text NOT NULL DEFAULT '',
  product_id text NOT NULL DEFAULT '',
  product_name text NOT NULL DEFAULT '',
  qty numeric NOT NULL DEFAULT 0,
  base_qty numeric NOT NULL DEFAULT 0,
  amount numeric NOT NULL DEFAULT 0,
  updated_at timestamptz NOT NULL DEFAULT now(),
  data jsonb NOT NULL,
  PRIMARY KEY (owner_id, id)
);

CREATE TABLE IF NOT EXISTS public.erp_supplier_ledger (
  id text NOT NULL,
  owner_id text NOT NULL,
  business_id text,
  supplier_id text NOT NULL DEFAULT '',
  purchase_id text NOT NULL DEFAULT '',
  branch_id text NOT NULL DEFAULT '',
  entry_date text NOT NULL DEFAULT '',
  entry_type text NOT NULL DEFAULT '',
  reference text NOT NULL DEFAULT '',
  debit numeric NOT NULL DEFAULT 0,
  credit numeric NOT NULL DEFAULT 0,
  updated_at timestamptz NOT NULL DEFAULT now(),
  data jsonb NOT NULL,
  PRIMARY KEY (owner_id, id)
);

CREATE INDEX IF NOT EXISTS idx_erp_purchase_payments_purchase ON public.erp_purchase_payments (owner_id, purchase_id);
CREATE INDEX IF NOT EXISTS idx_erp_goods_received_notes_purchase ON public.erp_goods_received_notes (owner_id, purchase_id);
CREATE INDEX IF NOT EXISTS idx_erp_goods_received_items_grn ON public.erp_goods_received_items (owner_id, grn_id);
CREATE INDEX IF NOT EXISTS idx_erp_purchase_expenses_purchase ON public.erp_purchase_expenses (owner_id, purchase_id);
CREATE INDEX IF NOT EXISTS idx_erp_purchase_return_items_return ON public.erp_purchase_return_items (owner_id, return_id);
CREATE INDEX IF NOT EXISTS idx_erp_supplier_ledger_supplier ON public.erp_supplier_ledger (owner_id, supplier_id, entry_date DESC);

ALTER TABLE public.erp_purchase_payments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.erp_goods_received_notes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.erp_goods_received_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.erp_purchase_expenses ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.erp_purchase_return_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.erp_supplier_ledger ENABLE ROW LEVEL SECURITY;

GRANT USAGE ON SCHEMA public TO service_role;
GRANT ALL PRIVILEGES ON ALL TABLES IN SCHEMA public TO service_role;
GRANT ALL PRIVILEGES ON ALL SEQUENCES IN SCHEMA public TO service_role;


