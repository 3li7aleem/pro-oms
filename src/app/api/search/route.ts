import { NextRequest, NextResponse } from "next/server";
import { requireApiAuth } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/server";
import { hasPermission } from "@/types/permissions";
import { pickI18n } from "@/lib/utils";

export async function GET(req: NextRequest) {
  const auth = await requireApiAuth();
  if (!auth.ok) {
    return NextResponse.json({ errorKey: auth.errorKey }, { status: auth.status });
  }

  const q = req.nextUrl.searchParams.get("q")?.trim() || "";
  if (q.length < 2) {
    return NextResponse.json({ results: [] });
  }

  const supabase = createAdminClient();
  const locale = auth.user.language || "ar";
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const results: any[] = [];

  if (hasPermission(auth.user, "inventory", "view")) {
    const { data } = await supabase
      .from("products")
      .select("id, sku, name_i18n, price")
      .is("deleted_at", null)
      .or(`sku.ilike.%${q}%,barcode.ilike.%${q}%,name_i18n->>en.ilike.%${q}%,name_i18n->>ar.ilike.%${q}%`)
      .limit(5);
    for (const p of data || []) {
      results.push({
        type: "product",
        id: p.id,
        title: pickI18n(p.name_i18n, locale),
        subtitle: `SKU: ${p.sku}`,
        href: `/app/inventory?q=${encodeURIComponent(p.sku)}`,
      });
    }
  }

  if (hasPermission(auth.user, "customers", "view")) {
    const { data } = await supabase
      .from("customers")
      .select("id, name, phone")
      .is("deleted_at", null)
      .or(`name.ilike.%${q}%,phone.ilike.%${q}%`)
      .limit(5);
    for (const c of data || []) {
      results.push({
        type: "customer",
        id: c.id,
        title: c.name,
        subtitle: c.phone,
        href: `/app/customers?q=${encodeURIComponent(c.phone)}`,
      });
    }
  }

  if (hasPermission(auth.user, "orders", "view")) {
    let query = supabase
      .from("orders")
      .select("id, number, customer_name_text, status")
      .is("deleted_at", null)
      .or(`number.ilike.%${q}%,customer_name_text.ilike.%${q}%`)
      .limit(5);
    if (!hasPermission(auth.user, "orders", "view_all")) {
      query = query.or(`cashier_id.eq.${auth.user.id},created_by.eq.${auth.user.id}`);
    }
    const { data } = await query;
    for (const o of data || []) {
      results.push({
        type: "order",
        id: o.id,
        title: o.number,
        subtitle: o.customer_name_text || o.status,
        href: `/app/orders?q=${encodeURIComponent(o.number)}`,
      });
    }
  }

  if (hasPermission(auth.user, "quotes", "view")) {
    let query = supabase
      .from("quotes")
      .select("id, number, status")
      .is("deleted_at", null)
      .ilike("number", `%${q}%`)
      .limit(5);
    if (!hasPermission(auth.user, "quotes", "view_all")) {
      query = query.eq("created_by", auth.user.id);
    }
    const { data } = await query;
    for (const qt of data || []) {
      results.push({
        type: "quote",
        id: qt.id,
        title: qt.number,
        subtitle: qt.status,
        href: `/app/quotes?q=${encodeURIComponent(qt.number)}`,
      });
    }
  }

  if (hasPermission(auth.user, "repairs", "view")) {
    let query = supabase
      .from("repair_tickets")
      .select("id, number, device_type, serial")
      .is("deleted_at", null)
      .or(`number.ilike.%${q}%,serial.ilike.%${q}%,device_type.ilike.%${q}%`)
      .limit(5);
    if (!hasPermission(auth.user, "repairs", "view_all")) {
      query = query.or(`created_by.eq.${auth.user.id},technician_id.eq.${auth.user.id}`);
    }
    const { data } = await query;
    for (const r of data || []) {
      results.push({
        type: "repair",
        id: r.id,
        title: r.number,
        subtitle: r.device_type,
        href: `/app/repairs?q=${encodeURIComponent(r.number)}`,
      });
    }
  }

  return NextResponse.json({ results });
}
