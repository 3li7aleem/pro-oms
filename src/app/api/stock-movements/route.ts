import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getClientIp, requireApiAuth } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/server";
import { createNotification, logAudit } from "@/lib/audit";
import { getAppSettings } from "@/lib/settings";

const moveSchema = z.object({
  product_id: z.string().uuid(),
  qty: z.number(),
  type: z.enum(["purchase", "adjustment", "return"]),
  note: z.string().optional().nullable(),
});

export async function GET(req: NextRequest) {
  const auth = await requireApiAuth("inventory", "view");
  if (!auth.ok) return NextResponse.json({ errorKey: auth.errorKey }, { status: auth.status });

  const productId = req.nextUrl.searchParams.get("productId");
  const supabase = createAdminClient();
  let query = supabase
    .from("stock_movements")
    .select("*, products(sku, name_i18n)")
    .is("deleted_at", null)
    .order("created_at", { ascending: false })
    .limit(100);

  if (productId) query = query.eq("product_id", productId);
  const { data, error } = await query;
  if (error) return NextResponse.json({ errorKey: "errors.serverError" }, { status: 500 });
  return NextResponse.json({ movements: data || [] });
}

export async function POST(req: NextRequest) {
  const auth = await requireApiAuth("inventory", "edit");
  if (!auth.ok) return NextResponse.json({ errorKey: auth.errorKey }, { status: auth.status });

  const body = await req.json();
  const parsed = moveSchema.safeParse(body);
  if (!parsed.success || parsed.data.qty === 0) {
    return NextResponse.json({ errorKey: "errors.validationError" }, { status: 400 });
  }

  const supabase = createAdminClient();
  const { data: prod } = await supabase
    .from("products")
    .select("id, sku, name_i18n, stock_qty, min_stock, track_stock")
    .eq("id", parsed.data.product_id)
    .single();

  if (!prod) return NextResponse.json({ errorKey: "errors.notFound" }, { status: 404 });

  const newQty = Number(prod.stock_qty) + parsed.data.qty;
  await supabase.from("products").update({ stock_qty: newQty }).eq("id", prod.id);

  const { data: movement, error } = await supabase
    .from("stock_movements")
    .insert({
      product_id: prod.id,
      qty: parsed.data.qty,
      type: parsed.data.type,
      note: parsed.data.note || null,
      created_by: auth.user.id,
    })
    .select()
    .single();

  if (error) return NextResponse.json({ errorKey: "errors.serverError" }, { status: 500 });

  if (prod.track_stock && newQty <= Number(prod.min_stock)) {
    const settings = await getAppSettings();
    for (const roleName of settings.notifications.low_stock || ["admin", "manager"]) {
      await createNotification({
        roleName,
        titleKey: "notifications.low_stock_title",
        bodyKey: "notifications.low_stock_body",
        bodyParams: { product: prod.sku, qty: newQty },
        link: "/app/inventory?lowStock=1",
        createdBy: auth.user.id,
      });
    }
  }

  await logAudit({
    userId: auth.user.id,
    action: "stock_adjustment",
    entity: "products",
    entityId: prod.id,
    before: { stock_qty: prod.stock_qty },
    after: { stock_qty: newQty, movement },
    ip: await getClientIp(),
  });

  return NextResponse.json({ movement, stock_qty: newQty }, { status: 201 });
}
