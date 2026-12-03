import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getClientIp, requireApiAuth } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/server";
import { logAudit } from "@/lib/audit";
import { sanitizeForUser } from "@/lib/utils";
import { hasPermission } from "@/types/permissions";

const customerSchema = z.object({
  id: z.string().uuid().optional(),
  name: z.string().min(2).max(120),
  phone: z.string().min(4).max(40),
  email: z.string().email().optional().or(z.literal("")).nullable(),
  type: z.enum(["individual", "company"]).default("individual"),
  flat: z.string().optional().nullable(),
  building: z.string().optional().nullable(),
  road: z.string().optional().nullable(),
  block: z.string().optional().nullable(),
  area: z.string().optional().nullable(),
  notes: z.string().optional().nullable(),
  whatsapp_opt_in: z.boolean().default(false),
});

export async function GET(req: NextRequest) {
  const auth = await requireApiAuth("customers", "view");
  if (!auth.ok) return NextResponse.json({ errorKey: auth.errorKey }, { status: auth.status });

  const id = req.nextUrl.searchParams.get("id");
  const q = req.nextUrl.searchParams.get("q")?.trim() || "";
  const type = req.nextUrl.searchParams.get("type") || "";
  const optInOnly = req.nextUrl.searchParams.get("optInOnly") === "1";

  const supabase = createAdminClient();

  if (id) {
    const { data: customer } = await supabase
      .from("customers")
      .select("*")
      .eq("id", id)
      .is("deleted_at", null)
      .single();

    if (!customer) return NextResponse.json({ errorKey: "errors.notFound" }, { status: 404 });

    let ordersQ = supabase.from("orders").select("*").eq("customer_id", id).is("deleted_at", null).order("created_at", { ascending: false });
    if (!hasPermission(auth.user, "orders", "view_all")) {
      ordersQ = ordersQ.or(`cashier_id.eq.${auth.user.id},created_by.eq.${auth.user.id}`);
    }
    let quotesQ = supabase.from("quotes").select("*").eq("customer_id", id).is("deleted_at", null).order("created_at", { ascending: false });
    if (!hasPermission(auth.user, "quotes", "view_all")) {
      quotesQ = quotesQ.eq("created_by", auth.user.id);
    }
    let repairsQ = supabase.from("repair_tickets").select("*").eq("customer_id", id).is("deleted_at", null).order("created_at", { ascending: false });
    if (!hasPermission(auth.user, "repairs", "view_all")) {
      repairsQ = repairsQ.or(`created_by.eq.${auth.user.id},technician_id.eq.${auth.user.id}`);
    }
    const loyaltyQ = supabase.from("loyalty_ledger").select("*").eq("customer_id", id).is("deleted_at", null).order("created_at", { ascending: false });

    const [ordersRes, quotesRes, repairsRes, loyaltyRes] = await Promise.all([
      ordersQ,
      quotesQ,
      repairsQ,
      loyaltyQ,
    ]);

    return NextResponse.json(
      sanitizeForUser(
        {
          customer,
          orders: ordersRes.data || [],
          quotes: quotesRes.data || [],
          repairs: repairsRes.data || [],
          loyalty: loyaltyRes.data || [],
        },
        auth.user
      )
    );
  }

  let query = supabase
    .from("customers")
    .select("*")
    .is("deleted_at", null)
    .order("created_at", { ascending: false });

  if (q) query = query.or(`name.ilike.%${q}%,phone.ilike.%${q}%,email.ilike.%${q}%`);
  if (type === "individual" || type === "company") query = query.eq("type", type);
  if (optInOnly) query = query.eq("whatsapp_opt_in", true);

  const { data, error } = await query;
  if (error) return NextResponse.json({ errorKey: "errors.serverError" }, { status: 500 });

  return NextResponse.json({ customers: data || [] });
}

export async function POST(req: NextRequest) {
  const auth = await requireApiAuth("customers", "create");
  if (!auth.ok) return NextResponse.json({ errorKey: auth.errorKey }, { status: auth.status });

  try {
    const body = await req.json();
    const parsed = customerSchema.safeParse(body);
    if (!parsed.success) return NextResponse.json({ errorKey: "errors.validationError" }, { status: 400 });

    const supabase = createAdminClient();
    const cleanPhone = parsed.data.phone.trim();

    // Duplicate phone check
    const { data: existing } = await supabase
      .from("customers")
      .select("id")
      .eq("phone", cleanPhone)
      .is("deleted_at", null)
      .maybeSingle();

    if (existing) {
      return NextResponse.json({ errorKey: "errors.duplicatePhone" }, { status: 409 });
    }

    const { data, error } = await supabase
      .from("customers")
      .insert({
        ...parsed.data,
        phone: cleanPhone,
        email: parsed.data.email || null,
        created_by: auth.user.id,
      })
      .select()
      .single();

    if (error) return NextResponse.json({ errorKey: "errors.serverError" }, { status: 500 });

    await logAudit({
      userId: auth.user.id,
      action: "create",
      entity: "customers",
      entityId: data.id,
      after: data,
      ip: await getClientIp(),
    });

    return NextResponse.json({ customer: data }, { status: 201 });
  } catch {
    return NextResponse.json({ errorKey: "errors.serverError" }, { status: 500 });
  }
}

export async function PUT(req: NextRequest) {
  const auth = await requireApiAuth("customers", "edit");
  if (!auth.ok) return NextResponse.json({ errorKey: auth.errorKey }, { status: auth.status });

  try {
    const body = await req.json();
    const parsed = customerSchema.extend({ id: z.string().uuid() }).safeParse(body);
    if (!parsed.success) return NextResponse.json({ errorKey: "errors.validationError" }, { status: 400 });

    const supabase = createAdminClient();
    const cleanPhone = parsed.data.phone.trim();

    const { data: dup } = await supabase
      .from("customers")
      .select("id")
      .eq("phone", cleanPhone)
      .neq("id", parsed.data.id)
      .is("deleted_at", null)
      .maybeSingle();

    if (dup) {
      return NextResponse.json({ errorKey: "errors.duplicatePhone" }, { status: 409 });
    }

    const { data: before } = await supabase
      .from("customers")
      .select("*")
      .eq("id", parsed.data.id)
      .single();

    // Explicitly preserve address fields if undefined, or update if provided
    const updatePayload = {
      name: parsed.data.name,
      phone: cleanPhone,
      email: parsed.data.email || null,
      type: parsed.data.type,
      flat: parsed.data.flat !== undefined ? parsed.data.flat : before?.flat ?? null,
      building: parsed.data.building !== undefined ? parsed.data.building : before?.building ?? null,
      road: parsed.data.road !== undefined ? parsed.data.road : before?.road ?? null,
      block: parsed.data.block !== undefined ? parsed.data.block : before?.block ?? null,
      area: parsed.data.area !== undefined ? parsed.data.area : before?.area ?? null,
      notes: parsed.data.notes !== undefined ? parsed.data.notes : before?.notes ?? null,
      whatsapp_opt_in: parsed.data.whatsapp_opt_in,
    };

    const { data, error } = await supabase
      .from("customers")
      .update(updatePayload)
      .eq("id", parsed.data.id)
      .select()
      .single();

    if (error) return NextResponse.json({ errorKey: "errors.serverError" }, { status: 500 });

    await logAudit({
      userId: auth.user.id,
      action: "edit",
      entity: "customers",
      entityId: data.id,
      before,
      after: data,
      ip: await getClientIp(),
    });

    return NextResponse.json({ customer: data });
  } catch {
    return NextResponse.json({ errorKey: "errors.serverError" }, { status: 500 });
  }
}

export async function DELETE(req: NextRequest) {
  const auth = await requireApiAuth("customers", "delete");
  if (!auth.ok) return NextResponse.json({ errorKey: auth.errorKey }, { status: auth.status });

  const id = req.nextUrl.searchParams.get("id");
  if (!id) return NextResponse.json({ errorKey: "errors.validationError" }, { status: 400 });

  const supabase = createAdminClient();
  await supabase.from("customers").update({ deleted_at: new Date().toISOString() }).eq("id", id);
  await logAudit({ userId: auth.user.id, action: "delete", entity: "customers", entityId: id, ip: await getClientIp() });
  return NextResponse.json({ ok: true });
}
