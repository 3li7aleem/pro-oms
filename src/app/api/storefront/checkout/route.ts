import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { createAdminClient } from "@/lib/supabase/server";
import { getAppSettings } from "@/lib/settings";
import { calculateDocumentTotals, formatDocumentNumber } from "@/lib/money";
import { createNotification } from "@/lib/audit";

const checkoutSchema = z.object({
  name: z.string().min(2).max(120),
  phone: z.string().min(4).max(40),
  address: z.string().optional().default(""),
  notes: z.string().optional().default(""),
  delivery_type: z.enum(["delivery", "pickup"]).default("delivery"),
  items: z
    .array(
      z.object({
        product_id: z.string().uuid(),
        qty: z.number().positive(),
      })
    )
    .min(1),
});

export async function POST(req: NextRequest) {
  try {
    const settings = await getAppSettings();
    if (!settings.modules.storefront || !settings.storefront.enableOnlineOrdering) {
      return NextResponse.json({ errorKey: "errors.moduleDisabled" }, { status: 403 });
    }

    const body = await req.json();
    const parsed = checkoutSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ errorKey: "errors.validationError" }, { status: 400 });
    }

    const supabase = createAdminClient();
    const prodIds = parsed.data.items.map((i) => i.product_id);
    const { data: prods } = await supabase
      .from("products")
      .select("id, name_i18n, price, cost, tax_rate")
      .in("id", prodIds)
      .is("deleted_at", null)
      .eq("active", true);

    if (!prods || prods.length === 0) {
      return NextResponse.json({ errorKey: "errors.validationError" }, { status: 400 });
    }

    const prodMap = new Map(prods.map((p) => [p.id, p]));
    const resolvedItems = parsed.data.items
      .map((i) => {
        const p = prodMap.get(i.product_id);
        if (!p) return null;
        const name = p.name_i18n?.ar || p.name_i18n?.en || "Product";
        return {
          product_id: p.id,
          name,
          qty: i.qty,
          unit_price: Number(p.price),
          cost_snapshot: Number(p.cost || 0),
          tax_rate: p.tax_rate ?? settings.currency.vatPercent,
        };
      })
      .filter((x): x is NonNullable<typeof x> => Boolean(x));

    if (resolvedItems.length === 0) {
      return NextResponse.json({ errorKey: "errors.validationError" }, { status: 400 });
    }

    const totals = calculateDocumentTotals(
      resolvedItems.map((i) => ({ qty: i.qty, unitPrice: i.unit_price })),
      0,
      settings.currency
    );

    const { data: seqVal } = await supabase.rpc("next_document_sequence", {
      p_doc_type: "order",
      p_start: settings.documents.orderNext || 1001,
    });
    const orderNumber = formatDocumentNumber(settings.documents.orderPrefix || "ORD-", Number(seqVal));

    const { data: order, error } = await supabase
      .from("orders")
      .insert({
        number: orderNumber,
        customer_name_text: parsed.data.name.trim(),
        customer_phone: parsed.data.phone.trim(),
        delivery_type: parsed.data.delivery_type,
        delivery_address: parsed.data.address.trim(),
        status: "pending",
        payment_method: "cod",
        subtotal: totals.subtotal,
        discount: 0,
        tax: totals.vatAmount,
        total: totals.total,
        paid: 0,
        balance: totals.total,
        notes: parsed.data.notes || null,
        source: "storefront",
      })
      .select()
      .single();

    if (error || !order) {
      return NextResponse.json({ errorKey: "errors.serverError" }, { status: 500 });
    }

    await supabase.from("order_items").insert(
      resolvedItems.map((it) => ({
        order_id: order.id,
        product_id: it.product_id,
        name: it.name,
        qty: it.qty,
        unit_price: it.unit_price,
        cost_snapshot: it.cost_snapshot,
        tax_rate: it.tax_rate,
      }))
    );

    for (const roleName of settings.notifications.new_storefront_order || ["admin", "manager", "seller"]) {
      await createNotification({
        roleName,
        titleKey: "notifications.new_storefront_order_title",
        bodyKey: "notifications.new_storefront_order_body",
        bodyParams: { number: order.number, name: parsed.data.name.trim() },
        link: "/app/orders",
      });
    }

    return NextResponse.json({ ok: true, number: order.number }, { status: 201 });
  } catch {
    return NextResponse.json({ errorKey: "errors.serverError" }, { status: 500 });
  }
}
