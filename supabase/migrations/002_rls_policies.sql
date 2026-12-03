-- Helper functions for RLS using JWT claims
CREATE OR REPLACE FUNCTION app_user_id() RETURNS uuid AS $$
  SELECT COALESCE(
    NULLIF(current_setting('request.jwt.claim.sub', true), '')::uuid,
    auth.uid()
  );
$$ LANGUAGE sql STABLE;

CREATE OR REPLACE FUNCTION app_role_name() RETURNS text AS $$
  SELECT COALESCE(
    auth.jwt() ->> 'app_role',
    ''
  );
$$ LANGUAGE sql STABLE;

CREATE OR REPLACE FUNCTION app_has_perm(p_module text, p_action text) RETURNS boolean AS $$
DECLARE
  v_role text := app_role_name();
  v_perms jsonb;
BEGIN
  IF v_role = 'admin' THEN
    RETURN true;
  END IF;
  v_perms := auth.jwt() -> 'permissions';
  IF v_perms IS NULL THEN
    RETURN false;
  END IF;
  RETURN COALESCE((v_perms -> p_module ->> p_action)::boolean, false);
END;
$$ LANGUAGE plpgsql STABLE;

-- Enable RLS on all tables
ALTER TABLE settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE roles ENABLE ROW LEVEL SECURITY;
ALTER TABLE users ENABLE ROW LEVEL SECURITY;
ALTER TABLE login_rate_limits ENABLE ROW LEVEL SECURITY;
ALTER TABLE categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE products ENABLE ROW LEVEL SECURITY;
ALTER TABLE stock_movements ENABLE ROW LEVEL SECURITY;
ALTER TABLE customers ENABLE ROW LEVEL SECURITY;
ALTER TABLE orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE order_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE quotes ENABLE ROW LEVEL SECURITY;
ALTER TABLE incoming_requests ENABLE ROW LEVEL SECURITY;
ALTER TABLE repair_tickets ENABLE ROW LEVEL SECURITY;
ALTER TABLE repair_history ENABLE ROW LEVEL SECURITY;
ALTER TABLE whatsapp_templates ENABLE ROW LEVEL SECURITY;
ALTER TABLE whatsapp_log ENABLE ROW LEVEL SECURITY;
ALTER TABLE loyalty_ledger ENABLE ROW LEVEL SECURITY;
ALTER TABLE notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE audit_log ENABLE ROW LEVEL SECURITY;
ALTER TABLE document_sequences ENABLE ROW LEVEL SECURITY;

-- Settings: public can read non-sensitive settings; only admin/settings.edit can write
CREATE POLICY settings_select_public ON settings FOR SELECT
  USING (deleted_at IS NULL AND key IN ('business', 'theme', 'localization', 'currency', 'documents', 'modules', 'storefront'));

CREATE POLICY settings_all_admin ON settings FOR ALL
  USING (app_has_perm('settings', 'view'))
  WITH CHECK (app_has_perm('settings', 'edit'));

-- Roles & Users: staff can read basic roles/users; only settings/admin can manage
CREATE POLICY roles_select_auth ON roles FOR SELECT
  TO authenticated USING (deleted_at IS NULL);
CREATE POLICY roles_write_admin ON roles FOR ALL
  TO authenticated USING (app_has_perm('settings', 'edit'))
  WITH CHECK (app_has_perm('settings', 'edit'));

CREATE POLICY users_select_auth ON users FOR SELECT
  TO authenticated USING (deleted_at IS NULL AND (id = app_user_id() OR app_has_perm('settings', 'view') OR app_has_perm('repairs', 'view')));
CREATE POLICY users_write_admin ON users FOR ALL
  TO authenticated USING (app_has_perm('settings', 'edit'))
  WITH CHECK (app_has_perm('settings', 'edit'));

-- Categories & Products: storefront + authenticated read; inventory permission writes
CREATE POLICY categories_select_public ON categories FOR SELECT
  USING (deleted_at IS NULL);
CREATE POLICY categories_write_inv ON categories FOR ALL
  TO authenticated USING (app_has_perm('inventory', 'edit'))
  WITH CHECK (app_has_perm('inventory', 'create'));

CREATE POLICY products_select_public ON products FOR SELECT
  USING (deleted_at IS NULL AND (active = true OR app_has_perm('inventory', 'view')));
CREATE POLICY products_insert_inv ON products FOR INSERT
  TO authenticated WITH CHECK (app_has_perm('inventory', 'create'));
CREATE POLICY products_update_inv ON products FOR UPDATE
  TO authenticated USING (app_has_perm('inventory', 'edit'));
CREATE POLICY products_delete_inv ON products FOR DELETE
  TO authenticated USING (app_has_perm('inventory', 'delete'));

CREATE POLICY stock_movements_select ON stock_movements FOR SELECT
  TO authenticated USING (deleted_at IS NULL AND app_has_perm('inventory', 'view'));
CREATE POLICY stock_movements_insert ON stock_movements FOR INSERT
  TO authenticated WITH CHECK (app_has_perm('inventory', 'edit') OR app_has_perm('pos', 'create'));

-- Customers
CREATE POLICY customers_select ON customers FOR SELECT
  TO authenticated USING (deleted_at IS NULL AND app_has_perm('customers', 'view'));
CREATE POLICY customers_insert ON customers FOR INSERT
  TO authenticated WITH CHECK (app_has_perm('customers', 'create'));
CREATE POLICY customers_update ON customers FOR UPDATE
  TO authenticated USING (app_has_perm('customers', 'edit'));
CREATE POLICY customers_delete ON customers FOR DELETE
  TO authenticated USING (app_has_perm('customers', 'delete'));

-- Orders: Sellers see own orders unless view_all
CREATE POLICY orders_select ON orders FOR SELECT
  TO authenticated USING (
    deleted_at IS NULL AND app_has_perm('orders', 'view') AND (
      app_has_perm('orders', 'view_all') OR cashier_id = app_user_id() OR created_by = app_user_id()
    )
  );
CREATE POLICY orders_insert ON orders FOR INSERT
  TO authenticated WITH CHECK (app_has_perm('orders', 'create') OR app_has_perm('pos', 'create'));
CREATE POLICY orders_update ON orders FOR UPDATE
  TO authenticated USING (
    app_has_perm('orders', 'edit') AND (
      app_has_perm('orders', 'view_all') OR cashier_id = app_user_id() OR created_by = app_user_id()
    )
  );
CREATE POLICY orders_delete ON orders FOR DELETE
  TO authenticated USING (app_has_perm('orders', 'delete'));

CREATE POLICY order_items_select ON order_items FOR SELECT
  TO authenticated USING (deleted_at IS NULL AND EXISTS (
    SELECT 1 FROM orders o WHERE o.id = order_items.order_id AND o.deleted_at IS NULL
  ));
CREATE POLICY order_items_insert ON order_items FOR INSERT
  TO authenticated WITH CHECK (app_has_perm('orders', 'create') OR app_has_perm('pos', 'create'));

-- Quotes: Sellers see own quotes unless view_all
CREATE POLICY quotes_select ON quotes FOR SELECT
  TO authenticated USING (
    deleted_at IS NULL AND app_has_perm('quotes', 'view') AND (
      app_has_perm('quotes', 'view_all') OR created_by = app_user_id()
    )
  );
CREATE POLICY quotes_insert ON quotes FOR INSERT
  TO authenticated WITH CHECK (app_has_perm('quotes', 'create'));
CREATE POLICY quotes_update ON quotes FOR UPDATE
  TO authenticated USING (
    app_has_perm('quotes', 'edit') AND (
      app_has_perm('quotes', 'view_all') OR created_by = app_user_id()
    )
  );
CREATE POLICY quotes_delete ON quotes FOR DELETE
  TO authenticated USING (app_has_perm('quotes', 'delete'));

-- Incoming Requests: Sellers see own unless view_all
CREATE POLICY requests_select ON incoming_requests FOR SELECT
  TO authenticated USING (
    deleted_at IS NULL AND app_has_perm('requests', 'view') AND (
      app_has_perm('requests', 'view_all') OR created_by = app_user_id() OR assigned_to = app_user_id()
    )
  );
CREATE POLICY requests_insert ON incoming_requests FOR INSERT
  TO authenticated WITH CHECK (app_has_perm('requests', 'create'));
CREATE POLICY requests_update ON incoming_requests FOR UPDATE
  TO authenticated USING (
    app_has_perm('requests', 'edit') AND (
      app_has_perm('requests', 'view_all') OR created_by = app_user_id() OR assigned_to = app_user_id()
    )
  );
CREATE POLICY requests_delete ON incoming_requests FOR DELETE
  TO authenticated USING (app_has_perm('requests', 'delete'));

-- Repair Tickets: Sellers/techs see own/assigned unless view_all
CREATE POLICY repairs_select ON repair_tickets FOR SELECT
  TO authenticated USING (
    deleted_at IS NULL AND app_has_perm('repairs', 'view') AND (
      app_has_perm('repairs', 'view_all') OR created_by = app_user_id() OR technician_id = app_user_id()
    )
  );
CREATE POLICY repairs_insert ON repair_tickets FOR INSERT
  TO authenticated WITH CHECK (app_has_perm('repairs', 'create'));
CREATE POLICY repairs_update ON repair_tickets FOR UPDATE
  TO authenticated USING (
    app_has_perm('repairs', 'edit') AND (
      app_has_perm('repairs', 'view_all') OR created_by = app_user_id() OR technician_id = app_user_id()
    )
  );
CREATE POLICY repairs_delete ON repair_tickets FOR DELETE
  TO authenticated USING (app_has_perm('repairs', 'delete'));

CREATE POLICY repair_history_select ON repair_history FOR SELECT
  TO authenticated USING (deleted_at IS NULL AND app_has_perm('repairs', 'view'));
CREATE POLICY repair_history_insert ON repair_history FOR INSERT
  TO authenticated WITH CHECK (app_has_perm('repairs', 'create') OR app_has_perm('repairs', 'edit'));

-- WhatsApp Templates & Log
CREATE POLICY wa_templates_select ON whatsapp_templates FOR SELECT
  TO authenticated USING (deleted_at IS NULL AND app_has_perm('marketing', 'view'));
CREATE POLICY wa_templates_write ON whatsapp_templates FOR ALL
  TO authenticated USING (app_has_perm('marketing', 'edit'))
  WITH CHECK (app_has_perm('marketing', 'create'));

CREATE POLICY wa_log_select ON whatsapp_log FOR SELECT
  TO authenticated USING (deleted_at IS NULL AND (app_has_perm('marketing', 'view') OR sent_by = app_user_id()));
CREATE POLICY wa_log_insert ON whatsapp_log FOR INSERT
  TO authenticated WITH CHECK (app_has_perm('marketing', 'create') OR app_has_perm('customers', 'view'));

-- Loyalty Ledger
CREATE POLICY loyalty_select ON loyalty_ledger FOR SELECT
  TO authenticated USING (deleted_at IS NULL AND app_has_perm('loyalty', 'view'));
CREATE POLICY loyalty_insert ON loyalty_ledger FOR INSERT
  TO authenticated WITH CHECK (app_has_perm('loyalty', 'create'));

-- Notifications
CREATE POLICY notifications_select ON notifications FOR SELECT
  TO authenticated USING (deleted_at IS NULL AND (user_id = app_user_id() OR role_name = app_role_name() OR role_name IS NULL));
CREATE POLICY notifications_update ON notifications FOR UPDATE
  TO authenticated USING (user_id = app_user_id() OR role_name = app_role_name() OR role_name IS NULL);

-- Audit Log
CREATE POLICY audit_select ON audit_log FOR SELECT
  TO authenticated USING (app_has_perm('settings', 'view'));
CREATE POLICY audit_insert ON audit_log FOR INSERT
  TO authenticated WITH CHECK (true);
