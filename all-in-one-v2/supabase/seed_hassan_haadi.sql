-- ============================================================================
-- GanacsiPro — Missing Tables + Complete Sample Seed Data for "Hassan Haadi"
-- Run this script in Supabase Dashboard -> SQL Editor -> New Query.
-- 100% idempotent & safe on existing databases (preserves existing records).
-- ============================================================================

-- ============================================================================
-- PART 1: CREATE ANY MISSING TABLES & COLUMNS
-- ============================================================================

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
ALTER TABLE public.biz_quotations ADD COLUMN IF NOT EXISTS customer_id text NOT NULL DEFAULT '';
ALTER TABLE public.biz_quotations ADD COLUMN IF NOT EXISTS branch_id text NOT NULL DEFAULT '';
ALTER TABLE public.biz_quotations ADD COLUMN IF NOT EXISTS sale_mode text NOT NULL DEFAULT 'retail';
ALTER TABLE public.biz_quotations ADD COLUMN IF NOT EXISTS valid_until text NOT NULL DEFAULT '';
ALTER TABLE public.biz_quotations ADD COLUMN IF NOT EXISTS subtotal numeric NOT NULL DEFAULT 0;
ALTER TABLE public.biz_quotations ADD COLUMN IF NOT EXISTS discount numeric NOT NULL DEFAULT 0;
ALTER TABLE public.biz_quotations ADD COLUMN IF NOT EXISTS tax numeric NOT NULL DEFAULT 0;
ALTER TABLE public.biz_quotations ADD COLUMN IF NOT EXISTS shipping numeric NOT NULL DEFAULT 0;

CREATE INDEX IF NOT EXISTS idx_erp_sale_items_sale ON public.erp_sale_items (owner_id, sale_id);
CREATE INDEX IF NOT EXISTS idx_erp_purchase_items_purchase ON public.erp_purchase_items (owner_id, purchase_id);
CREATE INDEX IF NOT EXISTS idx_biz_quotation_items_quote ON public.biz_quotation_items (owner_id, quotation_id);

ALTER TABLE public.erp_sale_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.erp_purchase_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.biz_quotation_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.erp_role_permissions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.biz_exchange_rates ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.erp_subscriptions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.erp_product_packaging ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.erp_product_images ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.erp_product_variations ENABLE ROW LEVEL SECURITY;

GRANT USAGE ON SCHEMA public TO service_role;
GRANT ALL PRIVILEGES ON ALL TABLES IN SCHEMA public TO service_role;
GRANT ALL PRIVILEGES ON ALL SEQUENCES IN SCHEMA public TO service_role;

-- ============================================================================
-- PART 2: SEED COMPLETE SAMPLE DATA FOR BUSINESS "HASSAN HAADI" (owner@haadi.so)
-- Dynamically resolves your existing Hassan Haadi owner_id & business_id,
-- or creates them cleanly if not yet registered.
-- ============================================================================

DO $$
DECLARE
  v_owner_id text;
  v_business_id text;
  v_ws_id text;
  v_now timestamptz := now();
  v_now_iso text := to_char(now() AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"');
  v_profile jsonb;
  v_app_state jsonb;
  v_biz_data jsonb;
  v_existing_app jsonb;
  v_existing_biz jsonb;
BEGIN
  -- 1) Find existing Hassan Haadi owner/business if present
  SELECT id INTO v_owner_id
  FROM public.owner_accounts
  WHERE lower(email) LIKE '%haadi%'
     OR lower(COALESCE(data->>'name', '')) LIKE '%haadi%'
  ORDER BY created_at ASC
  LIMIT 1;

  IF v_owner_id IS NULL THEN
    SELECT owner_id INTO v_owner_id
    FROM public.erp_business_profiles
    WHERE lower(name) LIKE '%haadi%'
       OR lower(COALESCE(data->>'email', '')) LIKE '%haadi%'
    LIMIT 1;
  END IF;

  IF v_owner_id IS NULL THEN
    v_owner_id := 'own_haadi';
    INSERT INTO public.owner_accounts (id, email, phone, created_at, updated_at, data)
    VALUES (
      v_owner_id,
      'owner@haadi.so',
      '+252 63 4890939',
      v_now,
      v_now,
      jsonb_build_object(
        'id', v_owner_id,
        'name', 'Hassan Haadi',
        'email', 'owner@haadi.so',
        'phone', '+252 63 4890939',
        'emailVerified', true,
        'phoneVerified', true,
        'createdAt', v_now_iso
      )
    )
    ON CONFLICT (id) DO NOTHING;
  END IF;

  SELECT id INTO v_business_id
  FROM public.businesses
  WHERE owner_id = v_owner_id
  ORDER BY created_at ASC
  LIMIT 1;

  IF v_business_id IS NULL THEN
    v_business_id := 'biz_haadi';
    INSERT INTO public.applications (id, owner_id, status, payment_status, business_id, created_at, updated_at, data)
    VALUES (
      'app_haadi',
      v_owner_id,
      'Approved',
      'Verified',
      v_business_id,
      v_now,
      v_now,
      jsonb_build_object(
        'id', 'app_haadi',
        'ownerId', v_owner_id,
        'ownerName', 'Hassan Haadi',
        'ownerEmail', 'owner@haadi.so',
        'ownerPhone', '+252 63 4890939',
        'businessName', 'Hassan Haadi',
        'businessCategory', 'Retail & Wholesale',
        'city', 'Hargeisa',
        'country', 'Somaliland',
        'planId', 'plan_growth',
        'status', 'Approved',
        'paymentStatus', 'Verified',
        'businessId', v_business_id,
        'createdAt', v_now_iso,
        'updatedAt', v_now_iso
      )
    )
    ON CONFLICT (id) DO NOTHING;

    INSERT INTO public.businesses (id, organization_id, application_id, owner_id, status, subscription_id, created_at, updated_at, data)
    VALUES (
      v_business_id,
      'org-haadi',
      'app_haadi',
      v_owner_id,
      'Active',
      'sub_haadi',
      v_now,
      v_now,
      jsonb_build_object(
        'id', v_business_id,
        'organizationId', 'org-haadi',
        'applicationId', 'app_haadi',
        'ownerId', v_owner_id,
        'businessName', 'Hassan Haadi',
        'ownerName', 'Hassan Haadi',
        'ownerEmail', 'owner@haadi.so',
        'ownerPhone', '+252 63 4890939',
        'city', 'Hargeisa',
        'country', 'Somaliland',
        'status', 'Active',
        'subscriptionId', 'sub_haadi',
        'createdAt', v_now_iso,
        'updatedAt', v_now_iso
      )
    )
    ON CONFLICT (id) DO NOTHING;

    INSERT INTO public.subscriptions (id, business_id, application_id, plan_id, status, end_date, created_at, updated_at, data)
    VALUES (
      'sub_haadi',
      v_business_id,
      'app_haadi',
      'plan_growth',
      'Active',
      v_now + interval '365 days',
      v_now,
      v_now,
      jsonb_build_object(
        'id', 'sub_haadi',
        'businessId', v_business_id,
        'applicationId', 'app_haadi',
        'planId', 'plan_growth',
        'status', 'Active',
        'startDate', v_now_iso,
        'endDate', to_char((v_now + interval '365 days') AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"'),
        'createdAt', v_now_iso,
        'updatedAt', v_now_iso
      )
    )
    ON CONFLICT (id) DO NOTHING;
  END IF;

  v_ws_id := 'ws_' || v_business_id;

  -- 2) Business Profile
  v_profile := jsonb_build_object(
    'name', 'Hassan Haadi',
    'brandTagline', 'Retail & Wholesale Supply Center',
    'category', 'Retail & Wholesale',
    'phone', '+252 4890939',
    'email', 'owner@haadi.so',
    'website', 'https://haadi.so',
    'regNo', 'SL-HRG-48921',
    'country', 'Somaliland',
    'region', 'Maroodi Jeex',
    'city', 'Hargeisa',
    'address', 'Market Street, Central Hargeisa',
    'description', 'Full-service retail & wholesale beverage, grocery, and household distribution hub.',
    'currency', 'USD',
    'secondaryCurrency', 'SLS',
    'taxName', 'VAT',
    'taxRate', 1,
    'taxInclusive', false,
    'dateFormat', 'DD MMM YYYY',
    'numberFormat', '1,234.56',
    'fyStart', 'January',
    'invoicePrefix', 'INV',
    'receiptFooter', 'Thank you for your business!',
    'receiptSize', '80mm',
    'brandTheme', jsonb_build_object(
      'primaryColor', '#FF5A00',
      'secondaryColor', '#0891B2',
      'surfaceAccent', '#FFF1E8',
      'surfaceStyle', 'default'
    ),
    'enabledPaymentMethods', jsonb_build_object(
      'cash', true, 'zaad', true, 'edahab', true, 'bank', true, 'card', true, 'credit', true
    )
  );

  INSERT INTO public.erp_business_profiles (owner_id, business_id, name, category, city, country, currency, brand_theme, document_template, updated_at, data)
  VALUES (v_owner_id, v_business_id, 'Hassan Haadi', 'Retail & Wholesale', 'Hargeisa', 'Somaliland', 'USD', v_profile->'brandTheme', '{}'::jsonb, v_now, v_profile)
  ON CONFLICT (owner_id) DO UPDATE SET
    business_id = EXCLUDED.business_id,
    updated_at = EXCLUDED.updated_at;

  -- 3) Branches & Warehouses
  INSERT INTO public.erp_branches (id, owner_id, business_id, name, location, phone, manager, warehouse_id, is_main, updated_at, data)
  VALUES
    ('br-main', v_owner_id, v_business_id, 'Main Branch', 'Market, Hargeisa', '+252 4890939', 'Hassan Haadi', 'wh-main', true, v_now,
     jsonb_build_object('id','br-main','name','Main Branch','location','Market, Hargeisa','phone','+252 4890939','manager','Hassan Haadi','warehouseId','wh-main','isMain',true)),
    ('br-two', v_owner_id, v_business_id, 'Branch 2', 'Jigjiga Yar, Hargeisa', '+252 63 4112233', 'Ahmed Yusuf', 'wh-two', false, v_now,
     jsonb_build_object('id','br-two','name','Branch 2','location','Jigjiga Yar, Hargeisa','phone','+252 63 4112233','manager','Ahmed Yusuf','warehouseId','wh-two','isMain',false))
  ON CONFLICT (owner_id, id) DO UPDATE SET data = EXCLUDED.data, updated_at = EXCLUDED.updated_at;

  INSERT INTO public.erp_warehouses (id, owner_id, business_id, branch_id, name, location, updated_at, data)
  VALUES
    ('wh-main', v_owner_id, v_business_id, 'br-main', 'Main Warehouse', 'Central Market Depot, Hargeisa', v_now,
     jsonb_build_object('id','wh-main','name','Main Warehouse','location','Central Market Depot, Hargeisa','manager','Hassan Haadi','branchId','br-main','phone','+252 4890939','status','active')),
    ('wh-two', v_owner_id, v_business_id, 'br-two', 'Branch 2 Store', 'Jigjiga Yar Store, Hargeisa', v_now,
     jsonb_build_object('id','wh-two','name','Branch 2 Store','location','Jigjiga Yar Store, Hargeisa','manager','Ahmed Yusuf','branchId','br-two','phone','+252 63 4112233','status','active'))
  ON CONFLICT (owner_id, id) DO UPDATE SET data = EXCLUDED.data, updated_at = EXCLUDED.updated_at;

  -- 4) Categories, Brands, Units, Wholesale Pack Units
  INSERT INTO public.erp_categories (id, owner_id, business_id, name, image, parent_id, updated_at, data)
  VALUES
    ('cat-dairy', v_owner_id, v_business_id, 'Dairy & Chilled', '', '', v_now, jsonb_build_object('id','cat-dairy','name','Dairy & Chilled','emoji','','image','','parentId',null)),
    ('cat-beverages', v_owner_id, v_business_id, 'Beverages', '', '', v_now, jsonb_build_object('id','cat-beverages','name','Beverages','emoji','','image','','parentId',null)),
    ('cat-groceries', v_owner_id, v_business_id, 'Groceries', '', '', v_now, jsonb_build_object('id','cat-groceries','name','Groceries','emoji','','image','','parentId',null)),
    ('cat-personal', v_owner_id, v_business_id, 'Personal Care', '', '', v_now, jsonb_build_object('id','cat-personal','name','Personal Care','emoji','','image','','parentId',null)),
    ('cat-household', v_owner_id, v_business_id, 'Household', '', '', v_now, jsonb_build_object('id','cat-household','name','Household','emoji','','image','','parentId',null))
  ON CONFLICT (owner_id, id) DO UPDATE SET data = EXCLUDED.data, updated_at = EXCLUDED.updated_at;

  INSERT INTO public.erp_brands (id, owner_id, business_id, name, country, status, notes, updated_at, data)
  VALUES
    ('br-turky', v_owner_id, v_business_id, 'Turky', 'Turkey', 'active', 'Imported chilled beverages & dairy', v_now, jsonb_build_object('id','br-turky','name','Turky','country','Turkey','status','active')),
    ('br-royal', v_owner_id, v_business_id, 'Royal Pearl', 'UAE', 'active', 'Basmati rice & cooking staples', v_now, jsonb_build_object('id','br-royal','name','Royal Pearl','country','UAE','status','active')),
    ('br-alnoor', v_owner_id, v_business_id, 'Al-Noor', 'Kenya', 'active', 'Tea, sugar & packaged goods', v_now, jsonb_build_object('id','br-alnoor','name','Al-Noor','country','Kenya','status','active')),
    ('br-house', v_owner_id, v_business_id, 'Haadi Choice', 'Somaliland', 'active', 'House private label', v_now, jsonb_build_object('id','br-house','name','Haadi Choice','country','Somaliland','status','active'))
  ON CONFLICT (owner_id, id) DO UPDATE SET data = EXCLUDED.data, updated_at = EXCLUDED.updated_at;

  INSERT INTO public.erp_units (id, owner_id, business_id, name, short, factor, unit_category, status, updated_at, data)
  VALUES
    ('u-pc', v_owner_id, v_business_id, 'Piece', 'pc', 1, 'Count', 'active', v_now, jsonb_build_object('id','u-pc','name','Piece','short','pc','factor',1,'unitCategory','Count','status','active')),
    ('u-ctn', v_owner_id, v_business_id, 'Carton', 'ctn', 24, 'Wholesale Packaging', 'active', v_now, jsonb_build_object('id','u-ctn','name','Carton','short','ctn','factor',24,'unitCategory','Wholesale Packaging','status','active')),
    ('u-kg', v_owner_id, v_business_id, 'Kilogram', 'kg', 1, 'Weight', 'active', v_now, jsonb_build_object('id','u-kg','name','Kilogram','short','kg','factor',1,'unitCategory','Weight','status','active')),
    ('u-ltr', v_owner_id, v_business_id, 'Liter', 'ltr', 1, 'Volume', 'active', v_now, jsonb_build_object('id','u-ltr','name','Liter','short','ltr','factor',1,'unitCategory','Volume','status','active')),
    ('u-bag', v_owner_id, v_business_id, 'Bag', 'bag', 1, 'Bulk', 'active', v_now, jsonb_build_object('id','u-bag','name','Bag','short','bag','factor',1,'unitCategory','Bulk','status','active'))
  ON CONFLICT (owner_id, id) DO UPDATE SET data = EXCLUDED.data, updated_at = EXCLUDED.updated_at;

  INSERT INTO public.erp_wholesale_pack_units (id, owner_id, business_id, name, short, unit_category, base_unit_short, factor, status, updated_at, data)
  VALUES
    ('wp-ctn', v_owner_id, v_business_id, 'Carton', 'ctn', 'Wholesale Packaging', 'pc', 24, 'active', v_now, jsonb_build_object('id','wp-ctn','name','Carton','short','ctn','unitCategory','Wholesale Packaging','baseUnitShort','pc','factor',24,'status','active')),
    ('wp-box', v_owner_id, v_business_id, 'Box', 'box', 'Wholesale Packaging', 'pc', 12, 'active', v_now, jsonb_build_object('id','wp-box','name','Box','short','box','unitCategory','Wholesale Packaging','baseUnitShort','pc','factor',12,'status','active')),
    ('wp-sack', v_owner_id, v_business_id, 'Sack', 'sack', 'Bulk Packaging', 'kg', 50, 'active', v_now, jsonb_build_object('id','wp-sack','name','Sack','short','sack','unitCategory','Bulk Packaging','baseUnitShort','kg','factor',50,'status','active'))
  ON CONFLICT (owner_id, id) DO UPDATE SET data = EXCLUDED.data, updated_at = EXCLUDED.updated_at;

  -- 5) Customer Groups, Customers, Suppliers
  INSERT INTO public.erp_customer_groups (id, owner_id, business_id, name, discount, color, updated_at, data)
  VALUES
    ('cg-walkin', v_owner_id, v_business_id, 'Retail Walk-in', 0, '#FF5A00', v_now, jsonb_build_object('id','cg-walkin','name','Retail Walk-in','discount',0,'color','#FF5A00')),
    ('cg-vip', v_owner_id, v_business_id, 'VIP Regular', 5, '#16A36A', v_now, jsonb_build_object('id','cg-vip','name','VIP Regular','discount',5,'color','#16A36A')),
    ('cg-wholesale', v_owner_id, v_business_id, 'Wholesale & B2B', 10, '#0891B2', v_now, jsonb_build_object('id','cg-wholesale','name','Wholesale & B2B','discount',10,'color','#0891B2'))
  ON CONFLICT (owner_id, id) DO UPDATE SET data = EXCLUDED.data, updated_at = EXCLUDED.updated_at;

  INSERT INTO public.erp_customers (id, owner_id, business_id, branch_id, group_id, name, phone, email, address, credit_limit, balance, updated_at, data)
  VALUES
    ('cust-haadi-saki', v_owner_id, v_business_id, 'br-two', 'cg-wholesale', 'Saki', '+252633079514', 'saki@trade.so', 'Jigjiga Yar, Hargeisa', 1500, 120, v_now,
     jsonb_build_object('id','cust-haadi-saki','name','Saki','phone','+252633079514','email','saki@trade.so','address','Jigjiga Yar, Hargeisa','groupId','cg-wholesale','creditLimit',1500,'balance',120,'totalSpent',840,'branchId','br-two')),
    ('cust-haadi-hodan', v_owner_id, v_business_id, 'br-main', 'cg-vip', 'Hodan Mini Market', '+252634401122', 'orders@hodanmarket.so', '26 June District, Hargeisa', 2500, 340, v_now,
     jsonb_build_object('id','cust-haadi-hodan','name','Hodan Mini Market','phone','+252634401122','email','orders@hodanmarket.so','address','26 June District, Hargeisa','groupId','cg-vip','creditLimit',2500,'balance',340,'totalSpent',1920,'branchId','br-main')),
    ('cust-haadi-amina', v_owner_id, v_business_id, 'br-main', 'cg-walkin', 'Amina Warsame', '+252634889900', 'amina.w@gmail.com', 'Shaab Area, Hargeisa', 300, 0, v_now,
     jsonb_build_object('id','cust-haadi-amina','name','Amina Warsame','phone','+252634889900','email','amina.w@gmail.com','address','Shaab Area, Hargeisa','groupId','cg-walkin','creditLimit',300,'balance',0,'totalSpent',215,'branchId','br-main'))
  ON CONFLICT (owner_id, id) DO UPDATE SET data = EXCLUDED.data, updated_at = EXCLUDED.updated_at;

  INSERT INTO public.erp_suppliers (id, owner_id, business_id, branch_id, name, company, phone, email, address, balance, updated_at, data)
  VALUES
    ('sup-haadi-berbera', v_owner_id, v_business_id, 'br-main', 'Abdirahman Farah', 'Berbera Import & Logistics', '+252 63 4551100', 'supply@berberaimport.so', 'Berbera Port Road', 450, v_now,
     jsonb_build_object('id','sup-haadi-berbera','name','Abdirahman Farah','company','Berbera Import & Logistics','phone','+252 63 4551100','email','supply@berberaimport.so','address','Berbera Port Road','balance',450,'branchId','br-main')),
    ('sup-haadi-redsea', v_owner_id, v_business_id, 'br-two', 'Khadar Ismail', 'Red Sea Beverages Co.', '+252 63 4778899', 'sales@redseabev.so', 'Industrial Zone, Hargeisa', 0, v_now,
     jsonb_build_object('id','sup-haadi-redsea','name','Khadar Ismail','company','Red Sea Beverages Co.','phone','+252 63 4778899','email','sales@redseabev.so','address','Industrial Zone, Hargeisa','balance',0,'branchId','br-two'))
  ON CONFLICT (owner_id, id) DO UPDATE SET data = EXCLUDED.data, updated_at = EXCLUDED.updated_at;

  -- 6) Products (including cocacola + groceries + dairy + household)
  INSERT INTO public.erp_products (
    id, owner_id, business_id, branch_id, warehouse_id, sku, barcode, barcode_symbology, name, category_id, brand,
    unit, unit_category, wholesale_unit, units_per_pack, selling_type, product_type,
    purchase_price, price, wholesale_price, min_price, tax_type, tax_rate, discount_type, discount_value,
    stock, reserved, reorder_level, supplier_id, warehouse, sales_channel, description, image,
    warranty, manufacturer, manufactured_date, expiry_date, expiry, batch, status, updated_at, data
  )
  VALUES
    ('prod-haadi-coca', v_owner_id, v_business_id, 'br-main', 'wh-main', 'SKU-42311', '96755541', 'Code 128', 'cocacola', 'cat-dairy', 'Turky',
     'ctn', 'Wholesale Packaging', 'ctn', 24, 'both', 'single',
     1.00, 1.30, 1.17, 1.15, 'exclusive', 0.25, 'none', 0,
     99, 0, 10, 'sup-haadi-redsea', 'Main Warehouse', 'both',
     'Refreshing Coca-Cola soft drink, perfect for any occasion. Keep chilled for the best taste.', '',
     'None', 'Red Sea Bottlers', '2026-06-01', '2026-11-30', true, true, 'active', v_now,
     jsonb_build_object(
       'id','prod-haadi-coca','name','cocacola','sku','SKU-42311','barcode','96755541','barcodeSymbology','Code 128',
       'categoryId','cat-dairy','brand','Turky','unit','ctn','unitCategory','Wholesale Packaging','wholesaleUnit','ctn','unitsPerPack',24,
       'sellingType','both','productType','single','purchasePrice',1.00,'price',1.30,'wholesalePrice',1.17,'minPrice',1.15,
       'taxType','exclusive','taxRate',0.25,'discountType','none','discountValue',0,'stock',99,'reserved',0,'reorderLevel',10,
       'supplierId','sup-haadi-redsea','warehouseId','wh-main','storeId','br-main','status','active','emoji','','expiry',true,'batch',true,
       'warranty','None','expiryDate','2026-11-30','description','Refreshing Coca-Cola soft drink, perfect for any occasion. Keep chilled for the best taste.',
       'variants',jsonb_build_array()
     )),
    ('prod-haadi-creame', v_owner_id, v_business_id, 'br-main', 'wh-main', 'SKU-42312', '6291041500213', 'EAN-13', 'Creame', 'cat-dairy', 'Turky',
     'pc', 'Count', 'ctn', 12, 'both', 'single',
     6.50, 10.00, 8.75, 8.00, 'none', 0, 'none', 0,
     48, 2, 12, 'sup-haadi-berbera', 'Main Warehouse', 'both',
     'Rich dairy cream packs ideal for tea shops, bakeries, and daily retail counters.', '',
     'None', 'Turky Dairy', '2026-08-15', '2027-02-15', true, true, 'active', v_now,
     jsonb_build_object(
       'id','prod-haadi-creame','name','Creame','sku','SKU-42312','barcode','6291041500213','barcodeSymbology','EAN-13',
       'categoryId','cat-dairy','brand','Turky','unit','pc','unitCategory','Count','wholesaleUnit','ctn','unitsPerPack',12,
       'sellingType','both','productType','single','purchasePrice',6.50,'price',10.00,'wholesalePrice',8.75,'minPrice',8.00,
       'taxType','none','taxRate',0,'discountType','none','discountValue',0,'stock',48,'reserved',2,'reorderLevel',12,
       'supplierId','sup-haadi-berbera','warehouseId','wh-main','storeId','br-main','status','active','emoji','','expiry',true,'batch',true,
       'warranty','None','expiryDate','2027-02-15','description','Rich dairy cream packs ideal for tea shops, bakeries, and daily retail counters.',
       'variants',jsonb_build_array()
     )),
    ('prod-haadi-rice', v_owner_id, v_business_id, 'br-main', 'wh-main', 'SKU-42313', '6291041500305', 'EAN-13', 'Royal Pearl Basmati Rice 25kg', 'cat-groceries', 'Royal Pearl',
     'bag', 'Bulk', 'sack', 2, 'both', 'single',
     21.00, 26.50, 24.50, 23.00, 'none', 0, 'none', 0,
     64, 4, 15, 'sup-haadi-berbera', 'Main Warehouse', 'both',
     'Long-grain fragrant basmati rice packed in 25kg woven sacks for home and HORECA supply.', '',
     'None', 'Royal Pearl Mills', '2026-05-10', '2027-12-31', true, true, 'active', v_now,
     jsonb_build_object(
       'id','prod-haadi-rice','name','Royal Pearl Basmati Rice 25kg','sku','SKU-42313','barcode','6291041500305','barcodeSymbology','EAN-13',
       'categoryId','cat-groceries','brand','Royal Pearl','unit','bag','unitCategory','Bulk','wholesaleUnit','sack','unitsPerPack',2,
       'sellingType','both','productType','single','purchasePrice',21.00,'price',26.50,'wholesalePrice',24.50,'minPrice',23.00,
       'taxType','none','taxRate',0,'discountType','none','discountValue',0,'stock',64,'reserved',4,'reorderLevel',15,
       'supplierId','sup-haadi-berbera','warehouseId','wh-main','storeId','br-main','status','active','emoji','','expiry',true,'batch',true,
       'warranty','None','expiryDate','2027-12-31','description','Long-grain fragrant basmati rice packed in 25kg woven sacks for home and HORECA supply.',
       'variants',jsonb_build_array()
     )),
    ('prod-haadi-oil', v_owner_id, v_business_id, 'br-two', 'wh-two', 'SKU-42314', '6291041500411', 'EAN-13', 'Al-Noor Cooking Oil 5L', 'cat-groceries', 'Al-Noor',
     'pc', 'Count', 'ctn', 4, 'both', 'single',
     6.80, 8.90, 8.10, 7.50, 'exclusive', 1, 'none', 0,
     85, 0, 20, 'sup-haadi-berbera', 'Branch 2 Store', 'both',
     'Refined sunflower cooking oil in 5-liter sealed jerrycans.', '',
     'None', 'Al-Noor Foods', '2026-07-01', '2027-07-01', true, true, 'active', v_now,
     jsonb_build_object(
       'id','prod-haadi-oil','name','Al-Noor Cooking Oil 5L','sku','SKU-42314','barcode','6291041500411','barcodeSymbology','EAN-13',
       'categoryId','cat-groceries','brand','Al-Noor','unit','pc','unitCategory','Count','wholesaleUnit','ctn','unitsPerPack',4,
       'sellingType','both','productType','single','purchasePrice',6.80,'price',8.90,'wholesalePrice',8.10,'minPrice',7.50,
       'taxType','exclusive','taxRate',1,'discountType','none','discountValue',0,'stock',85,'reserved',0,'reorderLevel',20,
       'supplierId','sup-haadi-berbera','warehouseId','wh-two','storeId','br-two','status','active','emoji','','expiry',true,'batch',true,
       'warranty','None','expiryDate','2027-07-01','description','Refined sunflower cooking oil in 5-liter sealed jerrycans.',
       'variants',jsonb_build_array()
     )),
    ('prod-haadi-water', v_owner_id, v_business_id, 'br-two', 'wh-two', 'SKU-42315', '6291041500558', 'Code 128', 'Haadi Mineral Water 500ml', 'cat-beverages', 'Haadi Choice',
     'pc', 'Count', 'ctn', 24, 'both', 'single',
     0.18, 0.35, 0.28, 0.25, 'none', 0, 'none', 0,
     360, 12, 72, 'sup-haadi-redsea', 'Branch 2 Store', 'both',
     'Purified spring mineral water bottled for retail counters and wholesale cartons.', '',
     'None', 'Haadi Bottling', '2026-09-01', '2027-09-01', true, false, 'active', v_now,
     jsonb_build_object(
       'id','prod-haadi-water','name','Haadi Mineral Water 500ml','sku','SKU-42315','barcode','6291041500558','barcodeSymbology','Code 128',
       'categoryId','cat-beverages','brand','Haadi Choice','unit','pc','unitCategory','Count','wholesaleUnit','ctn','unitsPerPack',24,
       'sellingType','both','productType','single','purchasePrice',0.18,'price',0.35,'wholesalePrice',0.28,'minPrice',0.25,
       'taxType','none','taxRate',0,'discountType','none','discountValue',0,'stock',360,'reserved',12,'reorderLevel',72,
       'supplierId','sup-haadi-redsea','warehouseId','wh-two','storeId','br-two','status','active','emoji','','expiry',true,'batch',false,
       'warranty','None','expiryDate','2027-09-01','description','Purified spring mineral water bottled for retail counters and wholesale cartons.',
       'variants',jsonb_build_array()
     ))
  ON CONFLICT (owner_id, id) DO UPDATE SET data = EXCLUDED.data, updated_at = EXCLUDED.updated_at;

  -- Product Packaging & Variations sample rows
  INSERT INTO public.erp_product_packaging (id, owner_id, business_id, product_id, package_name, package_sku, conversion_quantity, package_purchase_cost, package_selling_price, status, updated_at, data)
  VALUES
    ('pkg-haadi-coca-24', v_owner_id, v_business_id, 'prod-haadi-coca', '24-Bottle Case', 'SKU-42311-CASE', 24, 24.00, 28.08, 'active', v_now,
     jsonb_build_object('id','pkg-haadi-coca-24','productId','prod-haadi-coca','packageName','24-Bottle Case','packageSku','SKU-42311-CASE','conversionQuantity',24,'packagePurchaseCost',24.00,'packageSellingPrice',28.08,'status','active')),
    ('pkg-haadi-water-24', v_owner_id, v_business_id, 'prod-haadi-water', '24-Bottle Carton', 'SKU-42315-CTN', 24, 4.32, 6.72, 'active', v_now,
     jsonb_build_object('id','pkg-haadi-water-24','productId','prod-haadi-water','packageName','24-Bottle Carton','packageSku','SKU-42315-CTN','conversionQuantity',24,'packagePurchaseCost',4.32,'packageSellingPrice',6.72,'status','active'))
  ON CONFLICT (owner_id, id) DO UPDATE SET data = EXCLUDED.data, updated_at = EXCLUDED.updated_at;

  -- 7) Sales & Flattened Sale Items
  INSERT INTO public.erp_sales (id, owner_id, business_id, number, customer_id, customer_name, branch_id, sale_mode, subtotal, discount, tax, shipping, total, paid, status, sale_date, updated_at, data)
  VALUES
    ('sale-haadi-1001', v_owner_id, v_business_id, 'INV-1001', '', 'Walk-in customer', 'br-main', 'retail', 20.00, 0, 0, 0, 20.00, 20.00, 'paid', '2026-11-24', v_now,
     jsonb_build_object(
       'id','sale-haadi-1001','number','INV-1001','customerId','','customerName','Walk-in customer','branchId','br-main','saleMode','retail',
       'subtotal',20.00,'discount',0,'tax',0,'shipping',0,'total',20.00,'paid',20.00,'status','paid','orderStatus','completed',
       'date','2026-11-24','cashier','Hassan Haadi',
       'items',jsonb_build_array(jsonb_build_object('productId','prod-haadi-creame','name','Creame','sku','SKU-42312','qty',2,'unitShort','pc','unitFactor',1,'baseQty',2,'price',10.00,'discount',0,'total',20.00)),
       'payments',jsonb_build_array(jsonb_build_object('id','pay-1001','method','zaad','amount',20.00,'date','2026-11-24'))
     )),
    ('sale-haadi-1002', v_owner_id, v_business_id, 'INV-1002', '', 'Walk-in customer', 'br-main', 'retail', 4.00, 0, 0.04, 0, 4.04, 4.04, 'paid', '2026-11-24', v_now,
     jsonb_build_object(
       'id','sale-haadi-1002','number','INV-1002','customerId','','customerName','Walk-in customer','branchId','br-main','saleMode','retail',
       'subtotal',4.00,'discount',0,'tax',0.04,'shipping',0,'total',4.04,'paid',4.04,'status','paid','orderStatus','completed',
       'date','2026-11-24','cashier','Hassan Haadi',
       'items',jsonb_build_array(jsonb_build_object('productId','prod-haadi-coca','name','cocacola','sku','SKU-42311','qty',3,'unitShort','ctn','unitFactor',1,'baseQty',3,'price',1.33,'discount',0,'total',4.00)),
       'payments',jsonb_build_array(jsonb_build_object('id','pay-1002','method','zaad','amount',4.04,'date','2026-11-24'))
     )),
    ('sale-haadi-1003', v_owner_id, v_business_id, 'INV-1003', 'cust-haadi-hodan', 'Hodan Mini Market', 'br-main', 'wholesale', 265.00, 15.00, 0, 0, 250.00, 150.00, 'partial', '2026-11-26', v_now,
     jsonb_build_object(
       'id','sale-haadi-1003','number','INV-1003','customerId','cust-haadi-hodan','customerName','Hodan Mini Market','branchId','br-main','saleMode','wholesale',
       'subtotal',265.00,'discount',15.00,'tax',0,'shipping',0,'total',250.00,'paid',150.00,'status','partial','orderStatus','completed',
       'date','2026-11-26','cashier','Hassan Haadi',
       'items',jsonb_build_array(
         jsonb_build_object('productId','prod-haadi-rice','name','Royal Pearl Basmati Rice 25kg','sku','SKU-42313','qty',10,'unitShort','bag','unitFactor',1,'baseQty',10,'price',24.50,'discount',0,'total',245.00),
         jsonb_build_object('productId','prod-haadi-coca','name','cocacola','sku','SKU-42311','qty',1,'unitShort','ctn','unitFactor',1,'baseQty',1,'price',1.30,'discount',0,'total',1.30)
       ),
       'payments',jsonb_build_array(jsonb_build_object('id','pay-1003','method','bank','amount',150.00,'date','2026-11-26'))
     ))
  ON CONFLICT (owner_id, id) DO UPDATE SET data = EXCLUDED.data, updated_at = EXCLUDED.updated_at;

  INSERT INTO public.erp_sale_items (id, owner_id, business_id, sale_id, branch_id, product_id, product_name, sku, qty, unit, unit_factor, base_qty, price, discount, total, updated_at, data)
  VALUES
    ('sale-haadi-1001-line-0', v_owner_id, v_business_id, 'sale-haadi-1001', 'br-main', 'prod-haadi-creame', 'Creame', 'SKU-42312', 2, 'pc', 1, 2, 10.00, 0, 20.00, v_now,
     jsonb_build_object('id','sale-haadi-1001-line-0','saleId','sale-haadi-1001','productId','prod-haadi-creame','productName','Creame','sku','SKU-42312','qty',2,'unit','pc','price',10.00,'total',20.00)),
    ('sale-haadi-1002-line-0', v_owner_id, v_business_id, 'sale-haadi-1002', 'br-main', 'prod-haadi-coca', 'cocacola', 'SKU-42311', 3, 'ctn', 1, 3, 1.33, 0, 4.00, v_now,
     jsonb_build_object('id','sale-haadi-1002-line-0','saleId','sale-haadi-1002','productId','prod-haadi-coca','productName','cocacola','sku','SKU-42311','qty',3,'unit','ctn','price',1.33,'total',4.00)),
    ('sale-haadi-1003-line-0', v_owner_id, v_business_id, 'sale-haadi-1003', 'br-main', 'prod-haadi-rice', 'Royal Pearl Basmati Rice 25kg', 'SKU-42313', 10, 'bag', 1, 10, 24.50, 0, 245.00, v_now,
     jsonb_build_object('id','sale-haadi-1003-line-0','saleId','sale-haadi-1003','productId','prod-haadi-rice','productName','Royal Pearl Basmati Rice 25kg','sku','SKU-42313','qty',10,'unit','bag','price',24.50,'total',245.00))
  ON CONFLICT (owner_id, id) DO UPDATE SET data = EXCLUDED.data, updated_at = EXCLUDED.updated_at;

  -- 8) Quotations & Flattened Quotation Items
  INSERT INTO public.biz_quotations (id, owner_id, business_id, number, customer, customer_id, branch_id, sale_mode, valid_until, subtotal, discount, tax, shipping, total, status, quote_date, updated_at, data)
  VALUES
    ('qt-haadi-402', v_owner_id, v_business_id, 'QT-402', 'Saki', 'cust-haadi-saki', 'br-two', 'retail', '2026-12-12', 1.30, 0, 0.01, 0, 1.31, 'sent', '2026-11-28', v_now,
     jsonb_build_object(
       'id','qt-haadi-402','number','QT-402','customer','Saki','customerId','cust-haadi-saki','customerPhone','+252633079514',
       'branch','Branch 2','branchId','br-two','salesman','Hassan Haadi','saleMode','retail','date','2026-11-28','validUntil','2026-12-12',
       'subtotal',1.30,'discount',0,'tax',0.01,'shipping',0,'total',1.31,'status','sent',
       'items',jsonb_build_array(jsonb_build_object('productId','prod-haadi-coca','name','cocacola','sku','SKU-42311','qty',1,'unitShort','ctn','unitFactor',1,'baseQty',1,'price',1.30,'discount',0,'total',1.30))
     )),
    ('qt-haadi-403', v_owner_id, v_business_id, 'QT-403', 'Hodan Mini Market', 'cust-haadi-hodan', 'br-main', 'wholesale', '2026-12-18', 245.00, 10.00, 0, 5.00, 240.00, 'accepted', '2026-11-28', v_now,
     jsonb_build_object(
       'id','qt-haadi-403','number','QT-403','customer','Hodan Mini Market','customerId','cust-haadi-hodan','customerPhone','+252634401122',
       'branch','Main Branch','branchId','br-main','salesman','Hassan Haadi','saleMode','wholesale','date','2026-11-28','validUntil','2026-12-18',
       'subtotal',245.00,'discount',10.00,'tax',0,'shipping',5.00,'total',240.00,'status','accepted',
       'items',jsonb_build_array(jsonb_build_object('productId','prod-haadi-rice','name','Royal Pearl Basmati Rice 25kg','sku','SKU-42313','qty',10,'unitShort','bag','unitFactor',1,'baseQty',10,'price',24.50,'discount',0,'total',245.00))
     ))
  ON CONFLICT (owner_id, id) DO UPDATE SET data = EXCLUDED.data, updated_at = EXCLUDED.updated_at;

  INSERT INTO public.biz_quotation_items (id, owner_id, business_id, quotation_id, branch_id, product_id, product_name, sku, qty, unit, unit_factor, base_qty, price, discount, total, updated_at, data)
  VALUES
    ('qt-haadi-402-line-0', v_owner_id, v_business_id, 'qt-haadi-402', 'br-two', 'prod-haadi-coca', 'cocacola', 'SKU-42311', 1, 'ctn', 1, 1, 1.30, 0, 1.30, v_now,
     jsonb_build_object('id','qt-haadi-402-line-0','quotationId','qt-haadi-402','productId','prod-haadi-coca','productName','cocacola','sku','SKU-42311','qty',1,'unit','ctn','price',1.30,'total',1.30)),
    ('qt-haadi-403-line-0', v_owner_id, v_business_id, 'qt-haadi-403', 'br-main', 'prod-haadi-rice', 'Royal Pearl Basmati Rice 25kg', 'SKU-42313', 10, 'bag', 1, 10, 24.50, 0, 245.00, v_now,
     jsonb_build_object('id','qt-haadi-403-line-0','quotationId','qt-haadi-403','productId','prod-haadi-rice','productName','Royal Pearl Basmati Rice 25kg','sku','SKU-42313','qty',10,'unit','bag','price',24.50,'total',245.00))
  ON CONFLICT (owner_id, id) DO UPDATE SET data = EXCLUDED.data, updated_at = EXCLUDED.updated_at;

  -- 9) Purchases & Purchase Items
  INSERT INTO public.erp_purchases (id, owner_id, business_id, number, supplier_id, supplier_name, branch_id, total, paid, status, purchase_date, updated_at, data)
  VALUES
    ('pur-haadi-201', v_owner_id, v_business_id, 'PO-201', 'sup-haadi-redsea', 'Red Sea Beverages Co.', 'br-main', 100.00, 100.00, 'received', '2026-11-20', v_now,
     jsonb_build_object(
       'id','pur-haadi-201','number','PO-201','supplierId','sup-haadi-redsea','supplierName','Red Sea Beverages Co.','branchId','br-main',
       'total',100.00,'paid',100.00,'status','received','date','2026-11-20',
       'items',jsonb_build_array(jsonb_build_object('productId','prod-haadi-coca','name','cocacola','qty',100,'cost',1.00,'total',100.00))
     )),
    ('pur-haadi-202', v_owner_id, v_business_id, 'PO-202', 'sup-haadi-berbera', 'Berbera Import & Logistics', 'br-main', 1470.00, 1020.00, 'partial', '2026-11-22', v_now,
     jsonb_build_object(
       'id','pur-haadi-202','number','PO-202','supplierId','sup-haadi-berbera','supplierName','Berbera Import & Logistics','branchId','br-main',
       'total',1470.00,'paid',1020.00,'status','partial','date','2026-11-22',
       'items',jsonb_build_array(jsonb_build_object('productId','prod-haadi-rice','name','Royal Pearl Basmati Rice 25kg','qty',70,'cost',21.00,'total',1470.00))
     ))
  ON CONFLICT (owner_id, id) DO UPDATE SET data = EXCLUDED.data, updated_at = EXCLUDED.updated_at;

  INSERT INTO public.erp_purchase_items (id, owner_id, business_id, purchase_id, branch_id, product_id, product_name, sku, qty, unit, price, total, updated_at, data)
  VALUES
    ('pur-haadi-201-line-0', v_owner_id, v_business_id, 'pur-haadi-201', 'br-main', 'prod-haadi-coca', 'cocacola', 'SKU-42311', 100, 'ctn', 1.00, 100.00, v_now,
     jsonb_build_object('id','pur-haadi-201-line-0','purchaseId','pur-haadi-201','productId','prod-haadi-coca','productName','cocacola','qty',100,'unit','ctn','price',1.00,'total',100.00)),
    ('pur-haadi-202-line-0', v_owner_id, v_business_id, 'pur-haadi-202', 'br-main', 'prod-haadi-rice', 'Royal Pearl Basmati Rice 25kg', 'SKU-42313', 70, 'bag', 21.00, 1470.00, v_now,
     jsonb_build_object('id','pur-haadi-202-line-0','purchaseId','pur-haadi-202','productId','prod-haadi-rice','productName','Royal Pearl Basmati Rice 25kg','qty',70,'unit','bag','price',21.00,'total',1470.00))
  ON CONFLICT (owner_id, id) DO UPDATE SET data = EXCLUDED.data, updated_at = EXCLUDED.updated_at;

  -- 10) Debts, Accounts, Expense Categories, Expenses, Transactions, Journal
  INSERT INTO public.erp_debts (id, owner_id, business_id, type, party_id, party_name, reference, original, paid, due_date, branch_id, updated_at, data)
  VALUES
    ('debt-haadi-1', v_owner_id, v_business_id, 'receivable', 'cust-haadi-hodan', 'Hodan Mini Market', 'INV-1003', 250.00, 150.00, '2026-12-10', 'br-main', v_now,
     jsonb_build_object('id','debt-haadi-1','type','receivable','partyId','cust-haadi-hodan','partyName','Hodan Mini Market','phone','+252634401122','reference','INV-1003','original',250.00,'paid',150.00,'dueDate','2026-12-10','branchId','br-main','payments',jsonb_build_array())),
    ('debt-haadi-2', v_owner_id, v_business_id, 'payable', 'sup-haadi-berbera', 'Berbera Import & Logistics', 'PO-202', 450.00, 0, '2026-12-15', 'br-main', v_now,
     jsonb_build_object('id','debt-haadi-2','type','payable','partyId','sup-haadi-berbera','partyName','Berbera Import & Logistics','phone','+252 63 4551100','reference','PO-202','original',450.00,'paid',0,'dueDate','2026-12-15','branchId','br-main','payments',jsonb_build_array()))
  ON CONFLICT (owner_id, id) DO UPDATE SET data = EXCLUDED.data, updated_at = EXCLUDED.updated_at;

  INSERT INTO public.erp_accounts (id, owner_id, business_id, name, type, opening_balance, branch_id, updated_at, data)
  VALUES
    ('acc-cash', v_owner_id, v_business_id, 'Main Cash Register', 'cash', 1200, 'br-main', v_now, jsonb_build_object('id','acc-cash','name','Main Cash Register','type','cash','currency','USD','openingBalance',1200,'branchId','br-main')),
    ('acc-zaad', v_owner_id, v_business_id, 'Zaad Merchant Wallet', 'zaad', 2840, 'br-main', v_now, jsonb_build_object('id','acc-zaad','name','Zaad Merchant Wallet','type','zaad','currency','USD','openingBalance',2840,'branchId','br-main')),
    ('acc-edahab', v_owner_id, v_business_id, 'eDahab Merchant', 'edahab', 950, 'br-two', v_now, jsonb_build_object('id','acc-edahab','name','eDahab Merchant','type','edahab','currency','USD','openingBalance',950,'branchId','br-two')),
    ('acc-bank', v_owner_id, v_business_id, 'Dahabshiil Settlement Account', 'bank', 6400, 'br-main', v_now, jsonb_build_object('id','acc-bank','name','Dahabshiil Settlement Account','type','bank','currency','USD','openingBalance',6400,'branchId','br-main'))
  ON CONFLICT (owner_id, id) DO UPDATE SET data = EXCLUDED.data, updated_at = EXCLUDED.updated_at;

  INSERT INTO public.erp_expense_categories (id, owner_id, business_id, name, image, budget, updated_at, data)
  VALUES
    ('ec-rent', v_owner_id, v_business_id, 'Rent & Shop Lease', '', 450, v_now, jsonb_build_object('id','ec-rent','name','Rent & Shop Lease','icon','','image','','budget',450)),
    ('ec-utilities', v_owner_id, v_business_id, 'Electricity & Water', '', 120, v_now, jsonb_build_object('id','ec-utilities','name','Electricity & Water','icon','','image','','budget',120)),
    ('ec-transport', v_owner_id, v_business_id, 'Delivery & Fuel', '', 180, v_now, jsonb_build_object('id','ec-transport','name','Delivery & Fuel','icon','','image','','budget',180))
  ON CONFLICT (owner_id, id) DO UPDATE SET data = EXCLUDED.data, updated_at = EXCLUDED.updated_at;

  INSERT INTO public.erp_expenses (id, owner_id, business_id, category_id, amount, expense_date, branch_id, account_id, updated_at, data)
  VALUES
    ('exp-haadi-1', v_owner_id, v_business_id, 'ec-rent', 350.00, '2026-11-05', 'br-main', 'acc-bank', v_now,
     jsonb_build_object('id','exp-haadi-1','categoryId','ec-rent','categoryName','Rent & Shop Lease','amount',350.00,'date','2026-11-05','method','bank','accountId','acc-bank','branchId','br-main','vendor','Hargeisa Property Group','note','November shop rent','recurring',true)),
    ('exp-haadi-2', v_owner_id, v_business_id, 'ec-utilities', 65.00, '2026-11-18', 'br-main', 'acc-zaad', v_now,
     jsonb_build_object('id','exp-haadi-2','categoryId','ec-utilities','categoryName','Electricity & Water','amount',65.00,'date','2026-11-18','method','zaad','accountId','acc-zaad','branchId','br-main','vendor','Sompower Hargeisa','note','Cold-room electricity bill','recurring',true))
  ON CONFLICT (owner_id, id) DO UPDATE SET data = EXCLUDED.data, updated_at = EXCLUDED.updated_at;

  -- 11) Stock Movements, Employees, Assets, Tasks, Activity
  INSERT INTO public.erp_stock_movements (id, owner_id, business_id, product_id, branch_id, type, qty, reference, move_date, updated_at, data)
  VALUES
    ('mov-haadi-1', v_owner_id, v_business_id, 'prod-haadi-coca', 'br-main', 'sale', -1, 'INV-1003', '2026-11-26', v_now,
     jsonb_build_object('id','mov-haadi-1','productId','prod-haadi-coca','productName','cocacola','type','sale','qty',-1,'reference','INV-1003','warehouse','Main Warehouse','user','Hassan Haadi','date','2026-11-26','branchId','br-main')),
    ('mov-haadi-2', v_owner_id, v_business_id, 'prod-haadi-coca', 'br-main', 'purchase', 100, 'PO-201', '2026-11-20', v_now,
     jsonb_build_object('id','mov-haadi-2','productId','prod-haadi-coca','productName','cocacola','type','purchase','qty',100,'reference','PO-201','warehouse','Main Warehouse','user','Hassan Haadi','date','2026-11-20','branchId','br-main'))
  ON CONFLICT (owner_id, id) DO UPDATE SET data = EXCLUDED.data, updated_at = EXCLUDED.updated_at;

  INSERT INTO public.erp_employees (id, owner_id, business_id, name, job_title, branch_id, phone, email, salary, role, status, updated_at, data)
  VALUES
    ('emp-haadi-1', v_owner_id, v_business_id, 'Hassan Haadi', 'Managing Owner', 'br-main', '+252 4890939', 'owner@haadi.so', 1200, 'owner', 'active', v_now,
     jsonb_build_object('id','emp-haadi-1','name','Hassan Haadi','jobTitle','Managing Owner','branchId','br-main','phone','+252 4890939','email','owner@haadi.so','address','Hargeisa','startDate','2025-01-01','salary',1200,'allowances',150,'employmentType','Full time','status','active','emergencyContact','+252 63 4000001','role','owner')),
    ('emp-haadi-2', v_owner_id, v_business_id, 'Ahmed Yusuf', 'Branch 2 Manager', 'br-two', '+252 63 4112233', 'ahmed@haadi.so', 550, 'manager', 'active', v_now,
     jsonb_build_object('id','emp-haadi-2','name','Ahmed Yusuf','jobTitle','Branch 2 Manager','branchId','br-two','phone','+252 63 4112233','email','ahmed@haadi.so','address','Jigjiga Yar','startDate','2025-06-01','salary',550,'allowances',50,'employmentType','Full time','status','active','emergencyContact','+252 63 4119900','role','manager'))
  ON CONFLICT (owner_id, id) DO UPDATE SET data = EXCLUDED.data, updated_at = EXCLUDED.updated_at;

  INSERT INTO public.biz_orgs (id, owner_id, business_id, name, city, plan, updated_at, data)
  VALUES (
    'org-haadi', v_owner_id, v_business_id, 'Hassan Haadi', 'Hargeisa', 'Growth', v_now,
    jsonb_build_object('id','org-haadi','name','Hassan Haadi','city','Hargeisa','plan','Growth','branchesCount',2,'tagline','Retail & Wholesale Supply Center')
  )
  ON CONFLICT (owner_id, id) DO UPDATE SET data = EXCLUDED.data, updated_at = EXCLUDED.updated_at;

  INSERT INTO public.biz_exchange_rates (id, owner_id, business_id, currency, rate_to_usd, updated_at, data)
  VALUES
    ('rate-USD', v_owner_id, v_business_id, 'USD', 1, v_now, jsonb_build_object('id','rate-USD','currency','USD','rateToUsd',1)),
    ('rate-SOS', v_owner_id, v_business_id, 'SOS', 570, v_now, jsonb_build_object('id','rate-SOS','currency','SOS','rateToUsd',570)),
    ('rate-SLS', v_owner_id, v_business_id, 'SLS', 8500, v_now, jsonb_build_object('id','rate-SLS','currency','SLS','rateToUsd',8500))
  ON CONFLICT (owner_id, id) DO UPDATE SET data = EXCLUDED.data, updated_at = EXCLUDED.updated_at;

  -- 12) Sync merged workspace JSON into public.business_workspaces so /mobile and /business load it immediately!
  SELECT id, app_state, biz_data INTO v_ws_id, v_existing_app, v_existing_biz
  FROM public.business_workspaces
  WHERE owner_id = v_owner_id
  LIMIT 1;

  IF v_ws_id IS NULL THEN
    v_ws_id := 'ws_' || v_business_id;
  END IF;

  v_app_state := jsonb_build_object(
    'session', COALESCE(
      v_existing_app->'session',
      jsonb_build_object('name','Hassan Haadi','email','owner@haadi.so','phone','+252 4890939','role','owner')
    ),
    'business', COALESCE(v_existing_app->'business', v_profile),
    'branches', COALESCE(
      CASE WHEN jsonb_typeof(v_existing_app->'branches') = 'array' AND jsonb_array_length(v_existing_app->'branches') > 0 THEN v_existing_app->'branches' END,
      (SELECT jsonb_agg(data) FROM public.erp_branches WHERE owner_id = v_owner_id),
      '[]'::jsonb
    ),
    'warehouses', COALESCE(
      CASE WHEN jsonb_typeof(v_existing_app->'warehouses') = 'array' AND jsonb_array_length(v_existing_app->'warehouses') > 0 THEN v_existing_app->'warehouses' END,
      (SELECT jsonb_agg(data) FROM public.erp_warehouses WHERE owner_id = v_owner_id),
      '[]'::jsonb
    ),
    'categories', COALESCE(
      CASE WHEN jsonb_typeof(v_existing_app->'categories') = 'array' AND jsonb_array_length(v_existing_app->'categories') > 0 THEN v_existing_app->'categories' END,
      (SELECT jsonb_agg(data) FROM public.erp_categories WHERE owner_id = v_owner_id),
      '[]'::jsonb
    ),
    'brands', COALESCE(
      CASE WHEN jsonb_typeof(v_existing_app->'brands') = 'array' AND jsonb_array_length(v_existing_app->'brands') > 0 THEN v_existing_app->'brands' END,
      (SELECT jsonb_agg(data) FROM public.erp_brands WHERE owner_id = v_owner_id),
      '[]'::jsonb
    ),
    'units', COALESCE(
      CASE WHEN jsonb_typeof(v_existing_app->'units') = 'array' AND jsonb_array_length(v_existing_app->'units') > 0 THEN v_existing_app->'units' END,
      (SELECT jsonb_agg(data) FROM public.erp_units WHERE owner_id = v_owner_id),
      '[]'::jsonb
    ),
    'wholesalePackUnits', COALESCE(
      CASE WHEN jsonb_typeof(v_existing_app->'wholesalePackUnits') = 'array' AND jsonb_array_length(v_existing_app->'wholesalePackUnits') > 0 THEN v_existing_app->'wholesalePackUnits' END,
      (SELECT jsonb_agg(data) FROM public.erp_wholesale_pack_units WHERE owner_id = v_owner_id),
      '[]'::jsonb
    ),
    'products', COALESCE(
      CASE WHEN jsonb_typeof(v_existing_app->'products') = 'array' AND jsonb_array_length(v_existing_app->'products') > 0 THEN v_existing_app->'products' END,
      (SELECT jsonb_agg(data) FROM public.erp_products WHERE owner_id = v_owner_id),
      '[]'::jsonb
    ),
    'customerGroups', COALESCE(
      CASE WHEN jsonb_typeof(v_existing_app->'customerGroups') = 'array' AND jsonb_array_length(v_existing_app->'customerGroups') > 0 THEN v_existing_app->'customerGroups' END,
      (SELECT jsonb_agg(data) FROM public.erp_customer_groups WHERE owner_id = v_owner_id),
      '[]'::jsonb
    ),
    'customers', COALESCE(
      CASE WHEN jsonb_typeof(v_existing_app->'customers') = 'array' AND jsonb_array_length(v_existing_app->'customers') > 0 THEN v_existing_app->'customers' END,
      (SELECT jsonb_agg(data) FROM public.erp_customers WHERE owner_id = v_owner_id),
      '[]'::jsonb
    ),
    'suppliers', COALESCE(
      CASE WHEN jsonb_typeof(v_existing_app->'suppliers') = 'array' AND jsonb_array_length(v_existing_app->'suppliers') > 0 THEN v_existing_app->'suppliers' END,
      (SELECT jsonb_agg(data) FROM public.erp_suppliers WHERE owner_id = v_owner_id),
      '[]'::jsonb
    ),
    'sales', COALESCE(
      CASE WHEN jsonb_typeof(v_existing_app->'sales') = 'array' AND jsonb_array_length(v_existing_app->'sales') > 0 THEN v_existing_app->'sales' END,
      (SELECT jsonb_agg(data) FROM public.erp_sales WHERE owner_id = v_owner_id),
      '[]'::jsonb
    ),
    'purchases', COALESCE(
      CASE WHEN jsonb_typeof(v_existing_app->'purchases') = 'array' AND jsonb_array_length(v_existing_app->'purchases') > 0 THEN v_existing_app->'purchases' END,
      (SELECT jsonb_agg(data) FROM public.erp_purchases WHERE owner_id = v_owner_id),
      '[]'::jsonb
    ),
    'debts', COALESCE(
      CASE WHEN jsonb_typeof(v_existing_app->'debts') = 'array' AND jsonb_array_length(v_existing_app->'debts') > 0 THEN v_existing_app->'debts' END,
      (SELECT jsonb_agg(data) FROM public.erp_debts WHERE owner_id = v_owner_id),
      '[]'::jsonb
    ),
    'accounts', COALESCE(
      CASE WHEN jsonb_typeof(v_existing_app->'accounts') = 'array' AND jsonb_array_length(v_existing_app->'accounts') > 0 THEN v_existing_app->'accounts' END,
      (SELECT jsonb_agg(data) FROM public.erp_accounts WHERE owner_id = v_owner_id),
      '[]'::jsonb
    ),
    'expenseCategories', COALESCE(
      CASE WHEN jsonb_typeof(v_existing_app->'expenseCategories') = 'array' AND jsonb_array_length(v_existing_app->'expenseCategories') > 0 THEN v_existing_app->'expenseCategories' END,
      (SELECT jsonb_agg(data) FROM public.erp_expense_categories WHERE owner_id = v_owner_id),
      '[]'::jsonb
    ),
    'expenses', COALESCE(
      CASE WHEN jsonb_typeof(v_existing_app->'expenses') = 'array' AND jsonb_array_length(v_existing_app->'expenses') > 0 THEN v_existing_app->'expenses' END,
      (SELECT jsonb_agg(data) FROM public.erp_expenses WHERE owner_id = v_owner_id),
      '[]'::jsonb
    ),
    'stockMovements', COALESCE(
      CASE WHEN jsonb_typeof(v_existing_app->'stockMovements') = 'array' AND jsonb_array_length(v_existing_app->'stockMovements') > 0 THEN v_existing_app->'stockMovements' END,
      (SELECT jsonb_agg(data) FROM public.erp_stock_movements WHERE owner_id = v_owner_id),
      '[]'::jsonb
    ),
    'employees', COALESCE(
      CASE WHEN jsonb_typeof(v_existing_app->'employees') = 'array' AND jsonb_array_length(v_existing_app->'employees') > 0 THEN v_existing_app->'employees' END,
      (SELECT jsonb_agg(data) FROM public.erp_employees WHERE owner_id = v_owner_id),
      '[]'::jsonb
    )
  );

  v_biz_data := COALESCE(v_existing_biz, '{}'::jsonb) || jsonb_build_object(
    'orgs', COALESCE(
      CASE WHEN jsonb_typeof(v_existing_biz->'orgs') = 'array' AND jsonb_array_length(v_existing_biz->'orgs') > 0 THEN v_existing_biz->'orgs' END,
      (SELECT jsonb_agg(data) FROM public.biz_orgs WHERE owner_id = v_owner_id),
      '[]'::jsonb
    ),
    'quotations', COALESCE(
      CASE WHEN jsonb_typeof(v_existing_biz->'quotations') = 'array' AND jsonb_array_length(v_existing_biz->'quotations') > 0 THEN v_existing_biz->'quotations' END,
      (SELECT jsonb_agg(data) FROM public.biz_quotations WHERE owner_id = v_owner_id),
      '[]'::jsonb
    ),
    'exchangeRates', COALESCE(v_existing_biz->'exchangeRates', jsonb_build_object('USD', 1, 'SOS', 570, 'SLS', 8500))
  );

  INSERT INTO public.business_workspaces (id, owner_id, business_id, updated_at, app_state, biz_data, data)
  VALUES (
    v_ws_id,
    v_owner_id,
    v_business_id,
    v_now,
    v_app_state,
    v_biz_data,
    jsonb_build_object(
      'id', v_ws_id,
      'ownerId', v_owner_id,
      'businessId', v_business_id,
      'updatedAt', v_now_iso,
      'appState', v_app_state,
      'bizData', v_biz_data
    )
  )
  ON CONFLICT (id) DO UPDATE SET
    updated_at = EXCLUDED.updated_at,
    app_state = COALESCE(public.business_workspaces.app_state, '{}'::jsonb) || EXCLUDED.app_state,
    biz_data = COALESCE(public.business_workspaces.biz_data, '{}'::jsonb) || EXCLUDED.biz_data,
    data = jsonb_build_object(
      'id', EXCLUDED.id,
      'ownerId', EXCLUDED.owner_id,
      'businessId', EXCLUDED.business_id,
      'updatedAt', v_now_iso,
      'appState', COALESCE(public.business_workspaces.app_state, '{}'::jsonb) || EXCLUDED.app_state,
      'bizData', COALESCE(public.business_workspaces.biz_data, '{}'::jsonb) || EXCLUDED.biz_data
    );
END $$;
