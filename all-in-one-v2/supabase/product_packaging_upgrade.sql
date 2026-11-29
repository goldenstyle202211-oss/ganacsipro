-- Incremental upgrade SQL for Product Packaging, Images, and Variations
-- Safe to run on an existing Supabase project that already ran erp_business_tables.sql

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

CREATE INDEX IF NOT EXISTS idx_erp_product_packaging_product ON public.erp_product_packaging (owner_id, product_id);
CREATE INDEX IF NOT EXISTS idx_erp_product_images_product ON public.erp_product_images (owner_id, product_id);
CREATE INDEX IF NOT EXISTS idx_erp_product_variations_product ON public.erp_product_variations (owner_id, product_id);

ALTER TABLE public.erp_product_packaging ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.erp_product_images ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.erp_product_variations ENABLE ROW LEVEL SECURITY;

GRANT USAGE ON SCHEMA public TO service_role;
GRANT ALL PRIVILEGES ON ALL TABLES IN SCHEMA public TO service_role;
GRANT ALL PRIVILEGES ON ALL SEQUENCES IN SCHEMA public TO service_role;
