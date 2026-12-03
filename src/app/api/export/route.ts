import { NextRequest, NextResponse } from "next/server";
import { getClientIp, requireApiAuth } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/server";
import { logAudit } from "@/lib/audit";
import { canViewCost } from "@/types/permissions";

export async function GET(req: NextRequest) {
  const entity = req.nextUrl.searchParams.get("entity");
  if (entity !== "products" && entity !== "customers") {
    return NextResponse.json({ error: "Invalid entity" }, { status: 400 });
  }

  const permModule = entity === "products" ? "inventory" : "customers";
  const auth = await requireApiAuth(permModule, "export");
  if (!auth.ok) {
    return NextResponse.json({ errorKey: auth.errorKey }, { status: auth.status });
  }

  const supabase = createAdminClient();
  let csv = "";

  if (entity === "products") {
    const allowCost = canViewCost(auth.user);
    const { data } = await supabase
      .from("products")
      .select("sku, barcode, name_i18n, price, cost, stock_qty, min_stock, active")
      .is("deleted_at", null);

    const headers = allowCost
      ? ["SKU", "Barcode", "Name_EN", "Name_AR", "Price", "Cost", "Stock", "MinStock", "Active"]
      : ["SKU", "Barcode", "Name_EN", "Name_AR", "Price", "Stock", "MinStock", "Active"];

    const rows = (data || []).map((p) =>
      (allowCost
        ? [p.sku, p.barcode || "", p.name_i18n?.en || "", p.name_i18n?.ar || "", p.price, p.cost, p.stock_qty, p.min_stock, p.active]
        : [p.sku, p.barcode || "", p.name_i18n?.en || "", p.name_i18n?.ar || "", p.price, p.stock_qty, p.min_stock, p.active]
      )
        .map((v) => `"${String(v ?? "").replace(/"/g, '""')}"`)
        .join(",")
    );
    csv = [headers.join(","), ...rows].join("\n");
  } else {
    const { data } = await supabase
      .from("customers")
      .select("name, phone, email, type, flat, building, road, block, area, loyalty_points, whatsapp_opt_in")
      .is("deleted_at", null);

    const headers = ["Name", "Phone", "Email", "Type", "Flat", "Building", "Road", "Block", "Area", "LoyaltyPoints", "WhatsAppOptIn"];
    const rows = (data || []).map((c) =>
      [c.name, c.phone, c.email || "", c.type, c.flat || "", c.building || "", c.road || "", c.block || "", c.area || "", c.loyalty_points, c.whatsapp_opt_in]
        .map((v) => `"${String(v ?? "").replace(/"/g, '""')}"`)
        .join(",")
    );
    csv = [headers.join(","), ...rows].join("\n");
  }

  await logAudit({
    userId: auth.user.id,
    action: "export",
    entity,
    ip: await getClientIp(),
  });

  return new NextResponse(csv, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="${entity}.csv"`,
    },
  });
}
