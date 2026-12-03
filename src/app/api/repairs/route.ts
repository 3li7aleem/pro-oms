import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getClientIp, requireApiAuth } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/server";
import { getAppSettings } from "@/lib/settings";
import { formatDocumentNumber } from "@/lib/money";
import { createNotification, logAudit } from "@/lib/audit";
import { sanitizeForUser } from "@/lib/utils";
import { hasPermission } from "@/types/permissions";

const ticketSchema = z.object({
  customer_id: z.string().uuid().nullable().optional(),
  customer_name_text: z.string().optional().nullable(),
  customer_phone_text: z.string().optional().nullable(),
  received_date: z.string(),
  expected_date: z.string().optional().nullable(),
  device_type: z.string().min(1),
  brand_model: z.string().optional().nullable(),
  serial: z.string().optional().nullable(),
  issue_description: z.string().min(1),
  warranty_status: z.enum(["in_warranty", "out_of_warranty"]).default("out_of_warranty"),
  priority: z.enum(["normal", "high", "urgent"]).default("normal"),
  technician_id: z.string().uuid().nullable().optional(),
  line_items: z
    .array(z.object({ description: z.string().min(1), cost: z.number().min(0).default(0) }))
    .default([]),
  advance_paid: z.number().min(0).default(0),
  payment_status: z.enum(["unpaid", "partial", "paid"]).default("unpaid"),
  status: z.enum(["pending", "in_progress", "ready", "delivered", "cancelled"]).default("pending"),
  notes: z.string().optional().nullable(),
  photos: z.array(z.string()).default([]),
});

export async function GET(req: NextRequest) {
  const auth = await requireApiAuth("repairs", "view");
  if (!auth.ok) return NextResponse.json({ errorKey: auth.errorKey }, { status: auth.status });

  const checkSerial = req.nextUrl.searchParams.get("checkWarrantySerial")?.trim();
  const supabase = createAdminClient();

  if (checkSerial) {
    // Look up serial in orders notes or order_items
    const { data: orders } = await supabase
      .from("orders")
      .select("id, number, created_at, notes")
      .is("deleted_at", null)
      .ilike("notes", `%${checkSerial}%`)
      .limit(1);

    if (orders && orders.length > 0) {
      return NextResponse.json({
        found: true,
        orderNumber: orders[0].number,
        orderDate: orders[0].created_at.slice(0, 10),
      });
    }
    return NextResponse.json({ found: false });
  }

  const status = req.nextUrl.searchParams.get("status") || "";
  const priority = req.nextUrl.searchParams.get("priority") || "";
  const warranty = req.nextUrl.searchParams.get("warranty") || "";
  const q = req.nextUrl.searchParams.get("q")?.trim() || "";

  let query = supabase
    .from("repair_tickets")
    .select("*, customers(id, name, phone), technician:users!repair_tickets_technician_id_fkey(id, name), repair_history(*)")
    .is("deleted_at", null)
    .order("created_at", { ascending: false })
    .limit(150);

  if (!hasPermission(auth.user, "repairs", "view_all")) {
    query = query.or(`created_by.eq.${auth.user.id},technician_id.eq.${auth.user.id}`);
  }
  if (status) query = query.eq("status", status);
  if (priority) query = query.eq("priority", priority);
  if (warranty) query = query.eq("warranty_status", warranty);
  if (q) {
    query = query.or(
      `number.ilike.%${q}%,device_type.ilike.%${q}%,serial.ilike.%${q}%,customer_name_text.ilike.%${q}%,customer_phone_text.ilike.%${q}%`
    );
  }

  const { data, error } = await query;
  if (error) return NextResponse.json({ errorKey: "errors.serverError" }, { status: 500 });

  return NextResponse.json({ tickets: sanitizeForUser(data || [], auth.user) });
}

export async function POST(req: NextRequest) {
  const auth = await requireApiAuth("repairs", "create");
  if (!auth.ok) return NextResponse.json({ errorKey: auth.errorKey }, { status: auth.status });

  const body = await req.json();
  const parsed = ticketSchema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ errorKey: "errors.validationError" }, { status: 400 });

  const settings = await getAppSettings();
  const supabase = createAdminClient();
  const { data: seqVal } = await supabase.rpc("next_document_sequence", {
    p_doc_type: "repair",
    p_start: settings.documents.repairNext || 1001,
  });
  const ticketNumber = formatDocumentNumber(settings.documents.repairPrefix || "REP-", Number(seqVal));

  // Never auto-fill technician_id!
  const { data, error } = await supabase
    .from("repair_tickets")
    .insert({
      ...parsed.data,
      number: ticketNumber,
      technician_id: parsed.data.technician_id || null,
      expected_date: parsed.data.expected_date || null,
      created_by: auth.user.id,
    })
    .select()
    .single();

  if (error) return NextResponse.json({ errorKey: "errors.serverError" }, { status: 500 });

  await supabase.from("repair_history").insert({
    ticket_id: data.id,
    status: data.status,
    by_user_id: auth.user.id,
    by_name: auth.user.name,
    created_by: auth.user.id,
  });

  await logAudit({
    userId: auth.user.id,
    action: "create",
    entity: "repair_tickets",
    entityId: data.id,
    after: data,
    ip: await getClientIp(),
  });

  return NextResponse.json({ ticket: sanitizeForUser(data, auth.user) }, { status: 201 });
}

export async function PUT(req: NextRequest) {
  const auth = await requireApiAuth("repairs", "edit");
  if (!auth.ok) return NextResponse.json({ errorKey: auth.errorKey }, { status: auth.status });

  const body = await req.json();
  const id = body.id as string;
  if (!id) return NextResponse.json({ errorKey: "errors.validationError" }, { status: 400 });

  const supabase = createAdminClient();
  const { data: existing } = await supabase.from("repair_tickets").select("*").eq("id", id).single();
  if (!existing) return NextResponse.json({ errorKey: "errors.notFound" }, { status: 404 });

  if (
    !hasPermission(auth.user, "repairs", "view_all") &&
    existing.created_by !== auth.user.id &&
    existing.technician_id !== auth.user.id
  ) {
    return NextResponse.json({ errorKey: "errors.forbidden" }, { status: 403 });
  }

  const updatePayload: Record<string, unknown> = {};
  const allowedFields = [
    "expected_date",
    "device_type",
    "brand_model",
    "serial",
    "issue_description",
    "warranty_status",
    "priority",
    "technician_id",
    "line_items",
    "advance_paid",
    "payment_status",
    "status",
    "notes",
  ];
  for (const f of allowedFields) {
    if (body[f] !== undefined) updatePayload[f] = body[f] === "" ? null : body[f];
  }

  const { data, error } = await supabase
    .from("repair_tickets")
    .update(updatePayload)
    .eq("id", id)
    .select()
    .single();

  if (error) return NextResponse.json({ errorKey: "errors.serverError" }, { status: 500 });

  if (body.status && body.status !== existing.status) {
    await supabase.from("repair_history").insert({
      ticket_id: id,
      status: body.status,
      by_user_id: auth.user.id,
      by_name: auth.user.name,
      created_by: auth.user.id,
    });

    if (body.status === "ready") {
      const settings = await getAppSettings();
      for (const roleName of settings.notifications.repair_ready || ["admin", "manager", "seller"]) {
        await createNotification({
          roleName,
          titleKey: "notifications.repair_ready_title",
          bodyKey: "notifications.repair_ready_body",
          bodyParams: { number: data.number },
          link: "/app/repairs",
        });
      }
    }
  }

  return NextResponse.json({ ticket: sanitizeForUser(data, auth.user) });
}

export async function DELETE(req: NextRequest) {
  const auth = await requireApiAuth("repairs", "delete");
  if (!auth.ok) return NextResponse.json({ errorKey: auth.errorKey }, { status: auth.status });

  const id = req.nextUrl.searchParams.get("id");
  if (!id) return NextResponse.json({ errorKey: "errors.validationError" }, { status: 400 });

  const supabase = createAdminClient();
  await supabase.from("repair_tickets").update({ deleted_at: new Date().toISOString() }).eq("id", id);
  await logAudit({ userId: auth.user.id, action: "delete", entity: "repair_tickets", entityId: id, ip: await getClientIp() });
  return NextResponse.json({ ok: true });
}
