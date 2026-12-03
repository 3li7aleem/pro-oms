-- Enable UUID extension
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- Helper function for updated_at trigger
CREATE OR REPLACE FUNCTION set_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- 1. Settings
CREATE TABLE IF NOT EXISTS settings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  key text UNIQUE NOT NULL,
  value jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  created_by uuid,
  deleted_at timestamptz
);

CREATE TRIGGER trg_settings_updated_at BEFORE UPDATE ON settings
FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- 2. Roles & Users
CREATE TABLE IF NOT EXISTS roles (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text UNIQUE NOT NULL,
  label_i18n jsonb NOT NULL DEFAULT '{}'::jsonb,
  permissions jsonb NOT NULL DEFAULT '{}'::jsonb,
  is_system boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  created_by uuid,
  deleted_at timestamptz
);

CREATE TRIGGER trg_roles_updated_at BEFORE UPDATE ON roles
FOR EACH ROW EXECUTE FUNCTION set_updated_at();

CREATE TABLE IF NOT EXISTS users (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  username text UNIQUE NOT NULL,
  phone text UNIQUE,
  role_id uuid NOT NULL REFERENCES roles(id),
  pin_hash text NOT NULL,
  active boolean NOT NULL DEFAULT true,
  avatar text,
  language text NOT NULL DEFAULT 'ar',
  failed_pin_attempts int NOT NULL DEFAULT 0,
  locked_until timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  created_by uuid,
  deleted_at timestamptz
);

CREATE TRIGGER trg_users_updated_at BEFORE UPDATE ON users
FOR EACH ROW EXECUTE FUNCTION set_updated_at();

CREATE TABLE IF NOT EXISTS login_rate_limits (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  rate_key text UNIQUE NOT NULL,
  attempts int NOT NULL DEFAULT 0,
  locked_until timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  created_by uuid,
  deleted_at timestamptz
);

-- 3. Categories & Products
CREATE TABLE IF NOT EXISTS categories (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name_i18n jsonb NOT NULL DEFAULT '{}'::jsonb,
  parent_id uuid REFERENCES categories(id),
  image text,
  sort int NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  created_by uuid,
  deleted_at timestamptz
);

CREATE TRIGGER trg_categories_updated_at BEFORE UPDATE ON categories
FOR EACH ROW EXECUTE FUNCTION set_updated_at();

CREATE TABLE IF NOT EXISTS products (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  sku text UNIQUE NOT NULL,
  barcode text,
  name_i18n jsonb NOT NULL DEFAULT '{}'::jsonb,
  description_i18n jsonb NOT NULL DEFAULT '{}'::jsonb,
  category_id uuid REFERENCES categories(id),
  brand text,
  unit text NOT NULL DEFAULT 'pcs',
  images text[] NOT NULL DEFAULT '{}',
  price numeric(14,3) NOT NULL CHECK (price >= 0),
  cost numeric(14,3) NOT NULL DEFAULT 0 CHECK (cost >= 0),
  tax_rate numeric(5,2),
  track_stock boolean NOT NULL DEFAULT true,
  stock_qty numeric(14,3) NOT NULL DEFAULT 0,
  min_stock numeric(14,3) NOT NULL DEFAULT 0,
  active boolean NOT NULL DEFAULT true,
  show_on_storefront boolean NOT NULL DEFAULT true,
  specs jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  created_by uuid,
  deleted_at timestamptz
);

CREATE TRIGGER trg_products_updated_at BEFORE UPDATE ON products
FOR EACH ROW EXECUTE FUNCTION set_updated_at();

CREATE INDEX IF NOT EXISTS idx_products_sku ON products(sku);
CREATE INDEX IF NOT EXISTS idx_products_barcode ON products(barcode);
CREATE INDEX IF NOT EXISTS idx_products_category ON products(category_id);

CREATE TABLE IF NOT EXISTS stock_movements (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  product_id uuid NOT NULL REFERENCES products(id),
  qty numeric(14,3) NOT NULL,
  type text NOT NULL CHECK (type IN ('sale', 'purchase', 'adjustment', 'return', 'repair_part')),
  ref_type text,
  ref_id uuid,
  note text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  created_by uuid,
  deleted_at timestamptz
);

-- 4. Customers
CREATE TABLE IF NOT EXISTS customers (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  phone text NOT NULL,
  email text,
  type text NOT NULL DEFAULT 'individual' CHECK (type IN ('individual', 'company')),
  flat text,
  building text,
  road text,
  block text,
  area text,
  notes text,
  loyalty_points int NOT NULL DEFAULT 0,
  whatsapp_opt_in boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  created_by uuid,
  deleted_at timestamptz
);

CREATE TRIGGER trg_customers_updated_at BEFORE UPDATE ON customers
FOR EACH ROW EXECUTE FUNCTION set_updated_at();

CREATE INDEX IF NOT EXISTS idx_customers_phone ON customers(phone);

-- 5. Orders & Order Items
CREATE TABLE IF NOT EXISTS orders (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  number text UNIQUE NOT NULL,
  customer_id uuid REFERENCES customers(id),
  customer_name_text text,
  cashier_id uuid REFERENCES users(id),
  status text NOT NULL DEFAULT 'completed' CHECK (status IN ('pending', 'processing', 'completed', 'cancelled', 'refunded')),
  payment_method text NOT NULL DEFAULT 'cash' CHECK (payment_method IN ('cash', 'card', 'bank', 'benefit', 'split', 'cod')),
  payments jsonb NOT NULL DEFAULT '[]'::jsonb,
  subtotal numeric(14,3) NOT NULL DEFAULT 0,
  discount numeric(14,3) NOT NULL DEFAULT 0,
  tax numeric(14,3) NOT NULL DEFAULT 0,
  total numeric(14,3) NOT NULL DEFAULT 0,
  paid numeric(14,3) NOT NULL DEFAULT 0,
  balance numeric(14,3) NOT NULL DEFAULT 0,
  notes text,
  source text NOT NULL DEFAULT 'pos' CHECK (source IN ('pos', 'storefront', 'quote')),
  delivery_type text DEFAULT 'pickup' CHECK (delivery_type IN ('pickup', 'delivery')),
  delivery_address text,
  customer_phone text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  created_by uuid,
  deleted_at timestamptz
);

CREATE TRIGGER trg_orders_updated_at BEFORE UPDATE ON orders
FOR EACH ROW EXECUTE FUNCTION set_updated_at();

CREATE INDEX IF NOT EXISTS idx_orders_number ON orders(number);
CREATE INDEX IF NOT EXISTS idx_orders_cashier ON orders(cashier_id);
CREATE INDEX IF NOT EXISTS idx_orders_customer ON orders(customer_id);

CREATE TABLE IF NOT EXISTS order_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id uuid NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  product_id uuid REFERENCES products(id),
  name text NOT NULL,
  qty numeric(14,3) NOT NULL,
  unit_price numeric(14,3) NOT NULL,
  cost_snapshot numeric(14,3) NOT NULL DEFAULT 0,
  discount numeric(14,3) NOT NULL DEFAULT 0,
  tax_rate numeric(5,2) NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  created_by uuid,
  deleted_at timestamptz
);

-- 6. Quotes
CREATE TABLE IF NOT EXISTS quotes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  number text UNIQUE NOT NULL,
  customer_id uuid REFERENCES customers(id),
  customer_snapshot jsonb NOT NULL DEFAULT '{}'::jsonb,
  issue_date date NOT NULL DEFAULT CURRENT_DATE,
  valid_until date NOT NULL,
  status text NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'sent', 'accepted', 'rejected', 'expired', 'converted')),
  items jsonb NOT NULL DEFAULT '[]'::jsonb,
  subtotal numeric(14,3) NOT NULL DEFAULT 0,
  discount numeric(14,3) NOT NULL DEFAULT 0,
  vat_percent numeric(5,2) NOT NULL DEFAULT 0,
  vat_amount numeric(14,3) NOT NULL DEFAULT 0,
  total numeric(14,3) NOT NULL DEFAULT 0,
  terms text,
  notes text,
  converted_order_id uuid REFERENCES orders(id),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  created_by uuid,
  deleted_at timestamptz
);

CREATE TRIGGER trg_quotes_updated_at BEFORE UPDATE ON quotes
FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- 7. Incoming & Special Requests
CREATE TABLE IF NOT EXISTS incoming_requests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  source text NOT NULL DEFAULT 'staff' CHECK (source IN ('storefront', 'staff')),
  customer_id uuid REFERENCES customers(id),
  name text NOT NULL,
  phone text NOT NULL,
  address text,
  type text NOT NULL DEFAULT 'out_of_stock' CHECK (type IN ('out_of_stock', 'special_order', 'catalog_product')),
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'processing', 'completed', 'cancelled')),
  items jsonb NOT NULL DEFAULT '[]'::jsonb,
  notes text,
  assigned_to uuid REFERENCES users(id),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  created_by uuid,
  deleted_at timestamptz
);

CREATE TRIGGER trg_incoming_requests_updated_at BEFORE UPDATE ON incoming_requests
FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- 8. Repair & Maintenance Tickets
CREATE TABLE IF NOT EXISTS repair_tickets (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  number text UNIQUE NOT NULL,
  customer_id uuid REFERENCES customers(id),
  customer_name_text text,
  customer_phone_text text,
  received_date date NOT NULL DEFAULT CURRENT_DATE,
  expected_date date,
  device_type text NOT NULL,
  brand_model text,
  serial text,
  issue_description text NOT NULL,
  warranty_status text NOT NULL DEFAULT 'out_of_warranty' CHECK (warranty_status IN ('in_warranty', 'out_of_warranty')),
  priority text NOT NULL DEFAULT 'normal' CHECK (priority IN ('normal', 'high', 'urgent')),
  technician_id uuid REFERENCES users(id),
  line_items jsonb NOT NULL DEFAULT '[]'::jsonb,
  advance_paid numeric(14,3) NOT NULL DEFAULT 0,
  payment_status text NOT NULL DEFAULT 'unpaid' CHECK (payment_status IN ('unpaid', 'partial', 'paid')),
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'in_progress', 'ready', 'delivered', 'cancelled')),
  notes text,
  photos text[] NOT NULL DEFAULT '{}',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  created_by uuid,
  deleted_at timestamptz
);

CREATE TRIGGER trg_repair_tickets_updated_at BEFORE UPDATE ON repair_tickets
FOR EACH ROW EXECUTE FUNCTION set_updated_at();

CREATE TABLE IF NOT EXISTS repair_history (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  ticket_id uuid NOT NULL REFERENCES repair_tickets(id) ON DELETE CASCADE,
  status text NOT NULL,
  by_user_id uuid REFERENCES users(id),
  by_name text,
  at timestamptz NOT NULL DEFAULT now(),
  note text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  created_by uuid,
  deleted_at timestamptz
);

-- 9. WhatsApp Templates & Log
CREATE TABLE IF NOT EXISTS whatsapp_templates (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  category text NOT NULL DEFAULT 'general' CHECK (category IN ('order_updates', 'offers', 'follow_up', 'general', 'mine')),
  name_i18n jsonb NOT NULL DEFAULT '{}'::jsonb,
  body_i18n jsonb NOT NULL DEFAULT '{}'::jsonb,
  variables text[] NOT NULL DEFAULT '{}',
  tags text[] NOT NULL DEFAULT '{}',
  active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  created_by uuid,
  deleted_at timestamptz
);

CREATE TRIGGER trg_whatsapp_templates_updated_at BEFORE UPDATE ON whatsapp_templates
FOR EACH ROW EXECUTE FUNCTION set_updated_at();

CREATE TABLE IF NOT EXISTS whatsapp_log (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  customer_id uuid REFERENCES customers(id),
  template_id uuid REFERENCES whatsapp_templates(id),
  rendered_body text NOT NULL,
  sent_by uuid REFERENCES users(id),
  sent_at timestamptz NOT NULL DEFAULT now(),
  status text NOT NULL DEFAULT 'opened',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  created_by uuid,
  deleted_at timestamptz
);

-- 10. Loyalty Ledger
CREATE TABLE IF NOT EXISTS loyalty_ledger (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  customer_id uuid NOT NULL REFERENCES customers(id),
  points int NOT NULL,
  reason text NOT NULL,
  ref text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  created_by uuid,
  deleted_at timestamptz
);

-- 11. Notifications
CREATE TABLE IF NOT EXISTS notifications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid REFERENCES users(id),
  role_name text,
  title_key text NOT NULL,
  title_params jsonb NOT NULL DEFAULT '{}'::jsonb,
  body_key text NOT NULL,
  body_params jsonb NOT NULL DEFAULT '{}'::jsonb,
  link text,
  read_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  created_by uuid,
  deleted_at timestamptz
);

-- 12. Audit Log
CREATE TABLE IF NOT EXISTS audit_log (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid REFERENCES users(id),
  action text NOT NULL,
  entity text NOT NULL,
  entity_id uuid,
  before jsonb,
  after jsonb,
  ip text,
  at timestamptz NOT NULL DEFAULT now(),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  created_by uuid,
  deleted_at timestamptz
);

CREATE INDEX IF NOT EXISTS idx_audit_log_entity ON audit_log(entity, at DESC);

-- 13. Document Sequences (atomic numbering)
CREATE TABLE IF NOT EXISTS document_sequences (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  doc_type text UNIQUE NOT NULL,
  next_val bigint NOT NULL DEFAULT 1,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  created_by uuid,
  deleted_at timestamptz
);

CREATE OR REPLACE FUNCTION next_document_sequence(p_doc_type text, p_start bigint DEFAULT 1)
RETURNS bigint AS $$
DECLARE
  v_val bigint;
BEGIN
  INSERT INTO document_sequences(doc_type, next_val)
  VALUES (p_doc_type, p_start)
  ON CONFLICT (doc_type) DO NOTHING;

  UPDATE document_sequences
  SET next_val = next_val + 1, updated_at = now()
  WHERE doc_type = p_doc_type
  RETURNING next_val - 1 INTO v_val;

  RETURN v_val;
END;
$$ LANGUAGE plpgsql;
