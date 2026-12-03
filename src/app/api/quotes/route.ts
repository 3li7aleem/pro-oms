import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getClientIp, requireApiAuth } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/server";
import { getAppSettings } from "@/lib/settings";
import { calculateDocumentTotals, formatDocumentNumber } from "@/lib/money";
import { logAudit } from "@/lib/audit";
import { sanitizeForUser } from "@/lib/utils";
import { hasPermission } from "@/types/permissions";

const quoteItemSchema = z.object({
  product_id: z.string().uuid().nullable().optional(),
  name: z.string().min(1),
  qty: z.number().positive(),
  unit_price: z.number().min(0),
  discount: z.number().min(0).default(0),
});

const quoteSchema = z.object({
  customer_id: z.string().uuid().nullable().optional(),
  customer_snapshot: z.object({
    name: z.string().min(1),
    phone: z.string().optional().default(""),
  }),
  saveAsCustomer: z.boolean().optional(),
  issue_date: z.string(),
  valid_until: z.string(),
  items: z.array(quoteItemSchema).min(1),
  discount: z.number().min(0).default(0),
  vat_percent: z.number().min(0).max(100).optional(),
  terms: z.string().optional().nullable(),
  notes: z.string().optional().nullable(),
});

export async function GET(req: NextRequest) {
  const auth = await requireApiAuth("quotes", "view");
  if (!auth.ok) return NextResponse.json({ errorKey: auth.errorKey }, { status: auth.status });

  const q = req.nextUrl.searchParams.get("q")?.trim() || "";
  const status = req.nextUrl.searchParams.get("status") || "";

  const supabase = createAdminClient();
  const today = new Date().toISOString().slice(0, 10);

  // Auto-expire past valid_until quotes
  await supabase
    .from("quotes")
    .update({ status: "expired" })
    .in("status", ["draft", "sent"])
    .lt("valid_until", today)
    .is("deleted_at", null);

  let query = supabase
    .from("quotes")
    .select("*")
    .is("deleted_at", null)
    .order("created_at", { ascending: false })
    .limit(150);

  if (!hasPermission(auth.user, "quotes", "view_all")) {
    query = query.eq("created_by", auth.user.id);
  }
  if (status) query = query.eq("status", status);
  if (q) query = query.ilike("number", `%${q}%`);

  const { data, error } = await query;
  if (error) return NextResponse.json({ errorKey: "errors.serverError" }, { status: 500 });

  return NextResponse.json({ quotes: sanitizeForUser(data || [], auth.user) });
}

export async function POST(req: NextRequest) {
  const auth = await requireApiAuth("quotes", "create");
  if (!auth.ok) return NextResponse.json({ errorKey: auth.errorKey }, { status: auth.status });

  try {
    const body = await req.json();
    const parsed = quoteSchema.safeParse(body);
    if (!parsed.success) return NextResponse.json({ errorKey: "errors.validationError" }, { status: 400 });

    const settings = await getAppSettings();
    const vatPct =
      parsed.data.vat_percent !== undefined ? parsed.data.vat_percent : settings.currency.vatPercent;

    const totals = calculateDocumentTotals(
      parsed.data.items.map((i) => ({
        qty: i.qty,
        unitPrice: i.unit_price,
        discount: i.discount,
      })),
      parsed.data.discount,
      settings.currency,
      vatPct
    );

    const supabase = createAdminClient();
    let customerId = parsed.data.customer_id || null;

    if (!customerId && parsed.data.saveAsCustomer && parsed.data.customer_snapshot.phone) {
      const { data: newCust } = await supabase
        .from("customers")
        .insert({
          name: parsed.data.customer_snapshot.name,
          phone: parsed.data.customer_snapshot.phone,
          created_by: auth.user.id,
        })
        .select("id")
        .single();
      if (newCust) customerId = newCust.id;
    }

    const { data: seqVal } = await supabase.rpc("next_document_sequence", {
      p_doc_type: "quote",
      p_start: settings.documents.quoteNext || 1001,
    });
    const quoteNumber = formatDocumentNumber(settings.documents.quotePrefix || "QT-{YYYY}-", Number(seqVal));

    const { data, error } = await supabase
      .from("quotes")
      .insert({
        number: quoteNumber,
        customer_id: customerId,
        customer_snapshot: parsed.data.customer_snapshot,
        issue_date: parsed.data.issue_date,
        valid_until: parsed.data.valid_until,
        status: "draft",
        items: parsed.data.items,
        subtotal: totals.subtotal,
        discount: totals.lineDiscountTotal + totals.orderDiscount,
        vat_percent: vatPct,
        vat_amount: totals.vatAmount,
        total: totals.total,
        terms: parsed.data.terms || "",
        notes: parsed.data.notes || "",
        created_by: auth.user.id,
      })
      .select()
      .single();

    if (error) return NextResponse.json({ errorKey: "errors.serverError" }, { status: 500 });

    await logAudit({
      userId: auth.user.id,
      action: "create",
      entity: "quotes",
      entityId: data.id,
      after: data,
      ip: await getClientIp(),
    });

    return NextResponse.json({ quote: sanitizeForUser(data, auth.user) }, { status: 201 });
  } catch {
    return NextResponse.json({ errorKey: "errors.serverError" }, { status: 500 });
  }
}

export async function PUT(req: NextRequest) {
  const auth = await requireApiAuth("quotes", "edit");
  if (!auth.ok) return NextResponse.json({ errorKey: auth.errorKey }, { status: auth.status });

  const body = await req.json();
  const id = body.id as string;
  if (!id) return NextResponse.json({ errorKey: "errors.validationError" }, { status: 400 });

  const supabase = createAdminClient();
  const { data: existing } = await supabase.from("quotes").select("*").eq("id", id).single();
  if (!existing) return NextResponse.json({ errorKey: "errors.notFound" }, { status: 404 });

  if (!hasPermission(auth.user, "quotes", "view_all") && existing.created_by !== auth.user.id) {
    return NextResponse.json({ errorKey: "errors.forbidden" }, { status: 403 });
  }

  // Convert quote to order (idempotent: only once!)
  if (body.action === "convert") {
    if (existing.status === "converted" || existing.converted_order_id) {
      return NextResponse.json({ errorKey: "errors.validationError" }, { status: 409 });
    }

    const settings = await getAppSettings();
    const { data: seqVal } = await supabase.rpc("next_document_sequence", {
      p_doc_type: "order",
      p_start: settings.documents.orderNext || 1001,
    });
    const orderNumber = formatDocumentNumber(settings.documents.orderPrefix || "ORD-", Number(seqVal));

    const { data: order, error: ordErr } = await supabase
      .from("orders")
      .insert({
        number: orderNumber,
        customer_id: existing.customer_id,
        customer_name_text: existing.customer_snapshot?.name || null,
        customer_phone: existing.customer_snapshot?.phone || null,
        cashier_id: auth.user.id,
        status: "pending",
        payment_method: "cash",
        subtotal: existing.subtotal,
        discount: existing.discount,
        tax: existing.vat_amount,
        total: existing.total,
        paid: 0,
        balance: existing.total,
        notes: existing.notes,
        source: "quote",
        created_by: auth.user.id,
      })
      .select()
      .single();

    if (ordErr || !order) {
      return NextResponse.json({ errorKey: "errors.serverError" }, { status: 500 });
    }

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const orderItems = (existing.items || []).map((item: any) => ({
      order_id: order.id,
      product_id: item.product_id || null,
      name: item.name,
      qty: item.qty,
      unit_price: item.unit_price,
      discount: item.discount || 0,
      tax_rate: existing.vat_percent,
      created_by: auth.user.id,
    }));
    if (orderItems.length > 0) {
      await supabase.from("order_items").insert(orderItems);
    }

    const { data: updatedQuote } = await supabase
      .from("quotes")
      .update({ status: "converted", converted_order_id: order.id })
      .eq("id", id)
      .select()
      .single();

    await logAudit({
      userId: auth.user.id,
      action: "convert_quote",
      entity: "quotes",
      entityId: id,
      after: { order_id: order.id, order_number: order.number },
      ip: await getClientIp(),
    });

    return NextResponse.json({ quote: updatedQuote, order });
  }

  // Status update or draft edit
  if (body.status && ["draft", "sent", "accepted", "rejected"].includes(body.status)) {
    const { data } = await supabase
      .from("quotes")
      .update({ status: body.status })
      .eq("id", id)
      .select()
      .single();
    return NextResponse.json({ quote: data });
  }

  if (existing.status !== "draft") {
    return NextResponse.json({ errorKey: "errors.validationError" }, { status: 400 });
  }

  const settings = await getAppSettings();
  const parsed = quoteSchema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ errorKey: "errors.validationError" }, { status: 400 });

  const vatPct =
    parsed.data.vat_percent !== undefined ? parsed.data.vat_percent : settings.currency.vatPercent;
  const totals = calculateDocumentTotals(
    parsed.data.items.map((i) => ({ qty: i.qty, unitPrice: i.unit_price, discount: i.discount })),
    parsed.data.discount,
    settings.currency,
    vatPct
  );

  const { data } = await supabase
    .from("quotes")
    .update({
      customer_id: parsed.data.customer_id || null,
      customer_snapshot: parsed.data.customer_snapshot,
      issue_date: parsed.data.issue_date,
      valid_until: parsed.data.valid_until,
      items: parsed.data.items,
      subtotal: totals.subtotal,
      discount: totals.lineDiscountTotal + totals.orderDiscount,
      vat_percent: vatPct,
      vat_amount: totals.vatAmount,
      total: totals.total,
      terms: parsed.data.terms || "",
      notes: parsed.data.notes || "",
    })
    .eq("id", id)
    .select()
    .single();

  return NextResponse.json({ quote: sanitizeForUser(data, auth.user) });
}

export async function DELETE(req: NextRequest) {
  const auth = await requireApiAuth("quotes", "delete");
  if (!auth.ok) return NextResponse.json({ errorKey: auth.errorKey }, { status: auth.status });

  const id = req.nextUrl.searchParams.get("id");
  if (!id) return NextResponse.json({ errorKey: "errors.validationError" }, { status: 400 });

  const supabase = createAdminClient();
  await supabase.from("quotes").update({ deleted_at: new Date().toISOString() }).eq("id", id);
  await logAudit({ userId: auth.user.id, action: "delete", entity: "quotes", entityId: id, ip: await getClientIp() });
  return NextResponse.json({ ok: true });
}
