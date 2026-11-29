-- ============================================================================
-- GanacsiPro — Frontend Supabase RLS Policies (Idempotent)
-- Run this in Supabase Dashboard -> SQL Editor AFTER running schema.sql
-- Enables direct browser client reads/writes using VITE_SUPABASE_ANON_KEY.
-- ============================================================================

DO $$
DECLARE
  tbl text;
  tables text[] := ARRAY[
    'plans',
    'admin_roles',
    'admin_users',
    'owner_accounts',
    'otp_challenges',
    'applications',
    'payments',
    'businesses',
    'subscriptions',
    'support_tickets',
    'notifications',
    'audit_logs',
    'contact_inquiries',
    'platform_settings',
    'business_workspaces',
    'staff_accounts',
    'cash_register_shifts'
  ];
BEGIN
  FOREACH tbl IN ARRAY tables LOOP
    EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY;', tbl);
    EXECUTE format('DROP POLICY IF EXISTS "ganacsipro_anon_all_%s" ON public.%I;', tbl, tbl);
    EXECUTE format(
      'CREATE POLICY "ganacsipro_anon_all_%s" ON public.%I FOR ALL TO anon, authenticated USING (true) WITH CHECK (true);',
      tbl,
      tbl
    );
  END LOOP;
END $$;
