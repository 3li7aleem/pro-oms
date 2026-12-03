import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getClientIp, requireApiAuth } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/server";
import { getAppSettings } from "@/lib/settings";
import { formatDocumentNumber, calculateDocumentTotals } from "@/lib/money";
import { createNotification, logAudit } from "@/lib/audit";
import { hasPermission } from "@/types/permissions";

const requestSchema = z.object({
  customer_id: z.string().uuid().nullable().optional(),
  name: z.string().min(1),
  phone: z.string().min(4),
  address: z.string().optional().nullable(),
  type: z.enum(["out_of_stock", "special_order", "catalog_product"]).default("out_of_stock"),
  items: z
    .array(
      z.object({
        product_id: z.string().uuid().nullable().optional(),
        name: z.string().min(1),
        sku: z.string().optional().default(""),
        qty: z.number().positive().default(1),
        est_price: z.number().min(0).default(0),
        specs: z.string().optional().default(""),
      })
    )
    .min(1),
  notes: z.string().optional().nullable(),
});

export async function GET(req: NextRequest) {
  const auth = await requireApiAuth("requests", "view");
  if (!auth.ok) return NextResponse.json({ errorKey: auth.errorKey }, { status: auth.status });

  const status = req.nextUrl.searchParams.get("status") || "";
  const type = req.nextUrl.searchParams.get("type") || "";
  const q = req.nextUrl.searchParams.get("q")?.trim() || "";

  const supabase = createAdminClient();
  let query = supabase
    .from("incoming_requests")
    .select("*")
    .is("deleted_at", null)
    .order("created_at", { ascending: false })
    .limit(150);

  if (!hasPermission(auth.user, "requests", "view_all")) {
    query = query.or(`created_by.eq.${auth.user.id},assigned_to.eq.${auth.user.id}`);
  }
  if (status) query = query.eq("status", status);
  if (type) query = query.eq("type", type);
  if (q) query = query.or(`name.ilike.%${q}%,phone.ilike.%${q}%`);

  const { data, error } = await query;
  if (error) return NextResponse.json({ errorKey: "errors.serverError" }, { status: 500 });
  return NextResponse.json({ requests: data || [] });
}

export async function POST(req: NextRequest) {
  const auth = await requireApiAuth("requests", "create");
  if (!auth.ok) return NextResponse.json({ errorKey: auth.errorKey }, { status: auth.status });

  const body = await req.json();
  const parsed = requestSchema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ errorKey: "errors.validationError" }, { status: 400 });

  const supabase = createAdminClient();
  const { data, error } = await supabase
    .from("incoming_requests")
    .insert({
      ...parsed.data,
      source: "staff",
      status: "pending",
      created_by: auth.user.id,
    })
    .select()
    .single();

  if (error) return NextResponse.json({ errorKey: "errors.serverError" }, { status: 500 });

  await logAudit({
    userId: auth.user.id,
    action: "create",
    entity: "incoming_requests",
    entityId: data.id,
    after: data,
    ip: await getClientIp(),
  });

  return NextResponse.json({ request: data }, { status: 201 });
}

export async function PUT(req: NextRequest) {
  const auth = await requireApiAuth("requests", "edit");
  if (!auth.ok) return NextResponse.json({ errorKey: auth.errorKey }, { status: auth.status });

  const body = await req.json();
  const id = body.id as string;
  if (!id) return NextResponse.json({ errorKey: "errors.validationError" }, { status: 400 });

  const supabase = createAdminClient();
  const { data: existing } = await supabase.from("incoming_requests").select("*").eq("id", id).single();
  if (!existing) return NextResponse.json({ errorKey: "errors.notFound" }, { status: 404 });

  if (
    !hasPermission(auth.user, "requests", "view_all") &&
    existing.created_by !== auth.user.id &&
    existing.assigned_to !== auth.user.id
  ) {
    return NextResponse.json({ errorKey: "errors.forbidden" }, { status: 403 });
  }

  if (body.action === "create_order") {
    const settings = await getAppSettings();
    const { data: seqVal } = await supabase.rpc("next_document_sequence", {
      p_doc_type: "order",
      p_start: settings.documents.orderNext || 1001,
    });
    const orderNumber = formatDocumentNumber(settings.documents.orderPrefix || "ORD-", Number(seqVal));
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const items = (existing.items || []).map((i: any) => ({
      product_id: i.product_id || null,
      name: i.name,
      qty: Number(i.qty) || 1,
      unitPrice: Number(i.est_price) || 0,
      discount: 0,
    }));
    const totals = calculateDocumentTotals(items, 0, settings.currency);

    const { data: order } = await supabase
      .from("orders")
      .insert({
        number: orderNumber,
        customer_id: existing.customer_id,
        customer_name_text: existing.name,
        customer_phone: existing.phone,
        cashier_id: auth.user.id,
        status: "pending",
        payment_method: "cash",
        subtotal: totals.subtotal,
        tax: totals.vatAmount,
        total: totals.total,
        paid: 0,
        balance: totals.total,
        notes: existing.notes,
        source: "pos",
        created_by: auth.user.id,
      })
      .select()
      .single();

    if (order) {
      await supabase.from("order_items").insert(
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        items.map((it: any) => ({
          order_id: order.id,
          product_id: it.product_id,
          name: it.name,
          qty: it.qty,
          unit_price: it.unitPrice,
          created_by: auth.user.id,
        }))
      );
      await supabase.from("incoming_requests").update({ status: "completed" }).eq("id", id);
    }

    return NextResponse.json({ order });
  }

  const updatePayload: Record<string, unknown> = {};
  if (body.status) updatePayload.status = body.status;
  if (body.notes !== undefined) updatePayload.notes = body.notes;
  if (body.assigned_to !== undefined) updatePayload.assigned_to = body.assigned_to || null;

  const { data } = await supabase
    .from("incoming_requests")
    .update(updatePayload)
    .eq("id", id)
    .select()
    .single();

  if (data && body.status === "pending") {
    const settings = await getAppSettings();
    for (const roleName of settings.notifications.new_request || ["admin", "manager"]) {
      await createNotification({
        roleName,
        titleKey: "notifications.new_request_title",
        bodyKey: "notifications.new_request_body",
        bodyParams: { name: data.name, phone: data.phone },
        link: "/app/requests",
      });
    }
  }

  return NextResponse.json({ request: data });
}

export async function DELETE(req: NextRequest) {
  const auth = await requireApiAuth("requests", "delete");
  if (!auth.ok) return NextResponse.json({ errorKey: auth.errorKey }, { status: auth.status });

  const id = req.nextUrl.searchParams.get("id");
  if (!id) return NextResponse.json({ errorKey: "errors.validationError" }, { status: 400 });

  const supabase = createAdminClient();
  await supabase.from("incoming_requests").update({ deleted_at: new Date().toISOString() }).eq("id", id);
  await logAudit({ userId: auth.user.id, action: "delete", entity: "incoming_requests", entityId: id, ip: await getClientIp() });
  return NextResponse.json({ ok: true });
}
