-- Safe, idempotent migration for Product Units, Packaging, Pricing, Tax & Inventory
-- Preserves all existing product records; safe to run multiple times in Supabase SQL Editor.

ALTER TABLE public.erp_products ADD COLUMN IF NOT EXISTS purchase_unit text NOT NULL DEFAULT '';
ALTER TABLE public.erp_products ADD COLUMN IF NOT EXISTS purchase_conversion_rate numeric NOT NULL DEFAULT 1;
ALTER TABLE public.erp_products ADD COLUMN IF NOT EXISTS purchase_unit_cost numeric NOT NULL DEFAULT 0;
ALTER TABLE public.erp_products ADD COLUMN IF NOT EXISTS retail_unit text NOT NULL DEFAULT '';
ALTER TABLE public.erp_products ADD COLUMN IF NOT EXISTS retail_conversion_rate numeric NOT NULL DEFAULT 1;
ALTER TABLE public.erp_products ADD COLUMN IF NOT EXISTS wholesale_unit text NOT NULL DEFAULT '';
ALTER TABLE public.erp_products ADD COLUMN IF NOT EXISTS units_per_pack numeric NOT NULL DEFAULT 1;
ALTER TABLE public.erp_products ADD COLUMN IF NOT EXISTS min_price numeric NOT NULL DEFAULT 0;
ALTER TABLE public.erp_products ADD COLUMN IF NOT EXISTS min_wholesale_price numeric NOT NULL DEFAULT 0;
ALTER TABLE public.erp_products ADD COLUMN IF NOT EXISTS min_wholesale_qty integer NOT NULL DEFAULT 1;
ALTER TABLE public.erp_products ADD COLUMN IF NOT EXISTS allow_quantity_pricing boolean NOT NULL DEFAULT false;
ALTER TABLE public.erp_products ADD COLUMN IF NOT EXISTS apply_tax boolean NOT NULL DEFAULT false;
ALTER TABLE public.erp_products ADD COLUMN IF NOT EXISTS tax_type text NOT NULL DEFAULT 'none';
ALTER TABLE public.erp_products ADD COLUMN IF NOT EXISTS tax_rate numeric NOT NULL DEFAULT 0;
ALTER TABLE public.erp_products ADD COLUMN IF NOT EXISTS min_stock numeric NOT NULL DEFAULT 0;
ALTER TABLE public.erp_products ADD COLUMN IF NOT EXISTS reorder_level numeric NOT NULL DEFAULT 0;
ALTER TABLE public.erp_products ADD COLUMN IF NOT EXISTS max_stock numeric NOT NULL DEFAULT 0;
ALTER TABLE public.erp_products ADD COLUMN IF NOT EXISTS stock_location text NOT NULL DEFAULT '';
ALTER TABLE public.erp_products ADD COLUMN IF NOT EXISTS track_inventory boolean NOT NULL DEFAULT true;
ALTER TABLE public.erp_products ADD COLUMN IF NOT EXISTS track_batch boolean NOT NULL DEFAULT false;
ALTER TABLE public.erp_products ADD COLUMN IF NOT EXISTS track_expiry boolean NOT NULL DEFAULT false;

CREATE TABLE IF NOT EXISTS public.erp_product_unit_conversions (
  id text NOT NULL,
  owner_id text NOT NULL,
  business_id text,
  product_id text NOT NULL DEFAULT '',
  unit_name text NOT NULL DEFAULT '',
  unit_short text NOT NULL DEFAULT '',
  conversion_rate numeric NOT NULL DEFAULT 1,
  purpose text NOT NULL DEFAULT 'additional',
  updated_at timestamptz NOT NULL DEFAULT now(),
  data jsonb NOT NULL,
  PRIMARY KEY (owner_id, id)
);

CREATE TABLE IF NOT EXISTS public.erp_wholesale_price_tiers (
  id text NOT NULL,
  owner_id text NOT NULL,
  business_id text,
  product_id text NOT NULL DEFAULT '',
  min_qty integer NOT NULL DEFAULT 1,
  max_qty integer,
  unit_price numeric NOT NULL DEFAULT 0,
  updated_at timestamptz NOT NULL DEFAULT now(),
  data jsonb NOT NULL,
  PRIMARY KEY (owner_id, id)
);

CREATE INDEX IF NOT EXISTS idx_erp_products_sku ON public.erp_products (owner_id, sku);
CREATE INDEX IF NOT EXISTS idx_erp_product_unit_conversions_prod ON public.erp_product_unit_conversions (owner_id, product_id);
CREATE INDEX IF NOT EXISTS idx_erp_wholesale_price_tiers_prod ON public.erp_wholesale_price_tiers (owner_id, product_id);

ALTER TABLE public.erp_product_unit_conversions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.erp_wholesale_price_tiers ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public' AND tablename = 'erp_product_unit_conversions' AND policyname = 'anon_all_erp_product_unit_conversions'
  ) THEN
    CREATE POLICY anon_all_erp_product_unit_conversions ON public.erp_product_unit_conversions FOR ALL TO anon, authenticated USING (true) WITH CHECK (true);
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public' AND tablename = 'erp_wholesale_price_tiers' AND policyname = 'anon_all_erp_wholesale_price_tiers'
  ) THEN
    CREATE POLICY anon_all_erp_wholesale_price_tiers ON public.erp_wholesale_price_tiers FOR ALL TO anon, authenticated USING (true) WITH CHECK (true);
  END IF;
END $$;
