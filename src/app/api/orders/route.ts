import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getClientIp, requireApiAuth } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/server";
import { getAppSettings } from "@/lib/settings";
import { calculateDocumentTotals, formatDocumentNumber } from "@/lib/money";
import { createNotification, logAudit } from "@/lib/audit";
import { sanitizeForUser } from "@/lib/utils";
import { hasPermission } from "@/types/permissions";

const orderItemSchema = z.object({
  product_id: z.string().uuid().nullable().optional(),
  name: z.string().min(1),
  qty: z.number().positive(),
  unit_price: z.number().min(0),
  discount: z.number().min(0).default(0),
  tax_rate: z.number().min(0).default(0),
});

const createOrderSchema = z.object({
  customer_id: z.string().uuid().nullable().optional(),
  customer_name_text: z.string().optional().nullable(),
  customer_phone: z.string().optional().nullable(),
  payment_method: z.enum(["cash", "card", "bank", "benefit", "split", "cod"]).default("cash"),
  payments: z
    .array(z.object({ method: z.string(), amount: z.number().min(0) }))
    .default([]),
  discount: z.number().min(0).default(0),
  paid: z.number().min(0).optional(),
  notes: z.string().optional().nullable(),
  source: z.enum(["pos", "storefront", "quote"]).default("pos"),
  items: z.array(orderItemSchema).min(1),
});

export async function GET(req: NextRequest) {
  const auth = await requireApiAuth("orders", "view");
  if (!auth.ok) return NextResponse.json({ errorKey: auth.errorKey }, { status: auth.status });

  const q = req.nextUrl.searchParams.get("q")?.trim() || "";
  const status = req.nextUrl.searchParams.get("status") || "";

  const supabase = createAdminClient();
  let query = supabase
    .from("orders")
    .select("*, order_items(*), customers(id, name, phone), users!orders_cashier_id_fkey(id, name)")
    .is("deleted_at", null)
    .order("created_at", { ascending: false })
    .limit(150);

  if (!hasPermission(auth.user, "orders", "view_all")) {
    query = query.or(`cashier_id.eq.${auth.user.id},created_by.eq.${auth.user.id}`);
  }
  if (status) query = query.eq("status", status);
  if (q) query = query.or(`number.ilike.%${q}%,customer_name_text.ilike.%${q}%`);

  const { data, error } = await query;
  if (error) return NextResponse.json({ errorKey: "errors.serverError" }, { status: 500 });

  return NextResponse.json({ orders: sanitizeForUser(data || [], auth.user) });
}

export async function POST(req: NextRequest) {
  const auth = await requireApiAuth("pos", "create");
  if (!auth.ok) {
    const fallbackAuth = await requireApiAuth("orders", "create");
    if (!fallbackAuth.ok) {
      return NextResponse.json({ errorKey: fallbackAuth.errorKey }, { status: fallbackAuth.status });
    }
  }
  const activeAuth = auth.ok ? auth : await requireApiAuth("orders", "create");
  if (!activeAuth.ok) {
    return NextResponse.json({ errorKey: activeAuth.errorKey }, { status: activeAuth.status });
  }

  try {
    const body = await req.json();
    const parsed = createOrderSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ errorKey: "errors.validationError" }, { status: 400 });
    }

    const canDiscount = hasPermission(activeAuth.user, "pos", "discount") || hasPermission(activeAuth.user, "orders", "discount");
    const orderDiscount = canDiscount ? parsed.data.discount : 0;

    const settings = await getAppSettings();
    const totals = calculateDocumentTotals(
      parsed.data.items.map((i) => ({
        qty: i.qty,
        unitPrice: i.unit_price,
        discount: canDiscount ? i.discount : 0,
      })),
      orderDiscount,
      settings.currency
    );

    const supabase = createAdminClient();

    // Atomic sequence number
    const { data: seqVal, error: seqErr } = await supabase.rpc("next_document_sequence", {
      p_doc_type: "order",
      p_start: settings.documents.orderNext || 1001,
    });
    if (seqErr) return NextResponse.json({ errorKey: "errors.serverError" }, { status: 500 });

    const orderNumber = formatDocumentNumber(settings.documents.orderPrefix || "ORD-", Number(seqVal));
    const paidAmount =
      parsed.data.paid !== undefined
        ? parsed.data.paid
        : parsed.data.payments.length > 0
          ? parsed.data.payments.reduce((s, p) => s + p.amount, 0)
          : totals.total;
    const balance = Math.max(0, totals.total - paidAmount);

    const { data: order, error: orderErr } = await supabase
      .from("orders")
      .insert({
        number: orderNumber,
        customer_id: parsed.data.customer_id || null,
        customer_name_text: parsed.data.customer_name_text || null,
        customer_phone: parsed.data.customer_phone || null,
        cashier_id: activeAuth.user.id,
        status: "completed",
        payment_method: parsed.data.payment_method,
        payments: parsed.data.payments,
        subtotal: totals.subtotal,
        discount: totals.lineDiscountTotal + totals.orderDiscount,
        tax: totals.vatAmount,
        total: totals.total,
        paid: paidAmount,
        balance,
        notes: parsed.data.notes || null,
        source: parsed.data.source,
        created_by: activeAuth.user.id,
      })
      .select()
      .single();

    if (orderErr || !order) {
      return NextResponse.json({ errorKey: "errors.serverError" }, { status: 500 });
    }

    // Fetch cost snapshots & decrement stock
    const productIds = parsed.data.items
      .map((i) => i.product_id)
      .filter((id): id is string => Boolean(id));

    const prodMap = new Map<string, { id: string; sku: string; cost: number; stock_qty: number; min_stock: number; track_stock: boolean }>();
    if (productIds.length > 0) {
      const { data: prods } = await supabase
        .from("products")
        .select("id, sku, cost, stock_qty, min_stock, track_stock")
        .in("id", productIds);
      for (const p of prods || []) prodMap.set(p.id, p);
    }

    const itemsPayload = parsed.data.items.map((item) => {
      const p = item.product_id ? prodMap.get(item.product_id) : undefined;
      return {
        order_id: order.id,
        product_id: item.product_id || null,
        name: item.name,
        qty: item.qty,
        unit_price: item.unit_price,
        cost_snapshot: p ? Number(p.cost || 0) : 0,
        discount: canDiscount ? item.discount : 0,
        tax_rate: item.tax_rate || settings.currency.vatPercent,
        created_by: activeAuth.user.id,
      };
    });

    await supabase.from("order_items").insert(itemsPayload);

    // Stock decrement + movement
    for (const item of parsed.data.items) {
      if (!item.product_id) continue;
      const p = prodMap.get(item.product_id);
      if (!p || !p.track_stock) continue;
      const newQty = Number(p.stock_qty) - Number(item.qty);
      await supabase.from("products").update({ stock_qty: newQty }).eq("id", p.id);
      await supabase.from("stock_movements").insert({
        product_id: p.id,
        qty: -Number(item.qty),
        type: "sale",
        ref_type: "order",
        ref_id: order.id,
        note: orderNumber,
        created_by: activeAuth.user.id,
      });

      if (newQty <= Number(p.min_stock)) {
        for (const roleName of settings.notifications.low_stock || ["admin", "manager"]) {
          await createNotification({
            roleName,
            titleKey: "notifications.low_stock_title",
            bodyKey: "notifications.low_stock_body",
            bodyParams: { product: p.sku, qty: newQty },
            link: "/app/inventory?lowStock=1",
            createdBy: activeAuth.user.id,
          });
        }
      }
    }

    await logAudit({
      userId: activeAuth.user.id,
      action: "create",
      entity: "orders",
      entityId: order.id,
      after: { number: order.number, total: order.total },
      ip: await getClientIp(),
    });

    const { data: fullOrder } = await supabase
      .from("orders")
      .select("*, order_items(*), customers(id, name, phone)")
      .eq("id", order.id)
      .single();

    return NextResponse.json(
      { order: sanitizeForUser(fullOrder, activeAuth.user) },
      { status: 201 }
    );
  } catch (err) {
    console.error("Order create error:", err);
    return NextResponse.json({ errorKey: "errors.serverError" }, { status: 500 });
  }
}

export async function PUT(req: NextRequest) {
  const auth = await requireApiAuth("orders", "edit");
  if (!auth.ok) return NextResponse.json({ errorKey: auth.errorKey }, { status: auth.status });

  const body = await req.json();
  const id = body.id as string;
  if (!id) return NextResponse.json({ errorKey: "errors.validationError" }, { status: 400 });

  const supabase = createAdminClient();
  const { data: existing } = await supabase.from("orders").select("*").eq("id", id).single();
  if (!existing) return NextResponse.json({ errorKey: "errors.notFound" }, { status: 404 });

  if (
    !hasPermission(auth.user, "orders", "view_all") &&
    existing.cashier_id !== auth.user.id &&
    existing.created_by !== auth.user.id
  ) {
    return NextResponse.json({ errorKey: "errors.forbidden" }, { status: 403 });
  }

  if (body.status === "refunded" && !hasPermission(auth.user, "orders", "refund")) {
    return NextResponse.json({ errorKey: "errors.forbidden" }, { status: 403 });
  }

  const updatePayload: Record<string, unknown> = {};
  if (body.status) updatePayload.status = body.status;
  if (body.notes !== undefined) updatePayload.notes = body.notes;
  if (body.addPayment && Number(body.addPayment.amount) > 0) {
    const payments = Array.isArray(existing.payments) ? [...existing.payments] : [];
    payments.push({ method: body.addPayment.method || "cash", amount: Number(body.addPayment.amount) });
    const newPaid = Number(existing.paid) + Number(body.addPayment.amount);
    updatePayload.payments = payments;
    updatePayload.paid = newPaid;
    updatePayload.balance = Math.max(0, Number(existing.total) - newPaid);
  }

  const { data, error } = await supabase
    .from("orders")
    .update(updatePayload)
    .eq("id", id)
    .select("*, order_items(*), customers(id, name, phone)")
    .single();

  if (error) return NextResponse.json({ errorKey: "errors.serverError" }, { status: 500 });

  await logAudit({
    userId: auth.user.id,
    action: "edit",
    entity: "orders",
    entityId: id,
    before: existing,
    after: data,
    ip: await getClientIp(),
  });

  return NextResponse.json({ order: sanitizeForUser(data, auth.user) });
}

export async function DELETE(req: NextRequest) {
  const auth = await requireApiAuth("orders", "delete");
  if (!auth.ok) return NextResponse.json({ errorKey: auth.errorKey }, { status: auth.status });

  const id = req.nextUrl.searchParams.get("id");
  if (!id) return NextResponse.json({ errorKey: "errors.validationError" }, { status: 400 });

  const supabase = createAdminClient();
  await supabase.from("orders").update({ deleted_at: new Date().toISOString() }).eq("id", id);
  await logAudit({ userId: auth.user.id, action: "delete", entity: "orders", entityId: id, ip: await getClientIp() });
  return NextResponse.json({ ok: true });
}
