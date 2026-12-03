import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getClientIp, requireApiAuth } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/server";
import { logAudit } from "@/lib/audit";

const schema = z.object({
  customer_id: z.string().uuid(),
  points: z.number().int().refine((n) => n !== 0),
  reason: z.string().min(2).max(200),
  ref: z.string().optional().nullable(),
});

export async function GET() {
  const auth = await requireApiAuth("loyalty", "view");
  if (!auth.ok) return NextResponse.json({ errorKey: auth.errorKey }, { status: auth.status });

  const supabase = createAdminClient();
  const { data } = await supabase
    .from("loyalty_ledger")
    .select("*, customers(name, phone, loyalty_points)")
    .is("deleted_at", null)
    .order("created_at", { ascending: false })
    .limit(100);

  return NextResponse.json({ ledger: data || [] });
}

export async function POST(req: NextRequest) {
  const auth = await requireApiAuth("loyalty", "create");
  if (!auth.ok) return NextResponse.json({ errorKey: auth.errorKey }, { status: auth.status });

  const body = await req.json();
  const parsed = schema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ errorKey: "errors.validationError" }, { status: 400 });

  const supabase = createAdminClient();
  const { data: cust } = await supabase
    .from("customers")
    .select("id, loyalty_points")
    .eq("id", parsed.data.customer_id)
    .single();

  if (!cust) return NextResponse.json({ errorKey: "errors.notFound" }, { status: 404 });

  const nextPoints = Math.max(0, Number(cust.loyalty_points || 0) + parsed.data.points);
  await supabase.from("customers").update({ loyalty_points: nextPoints }).eq("id", cust.id);

  const { data, error } = await supabase
    .from("loyalty_ledger")
    .insert({
      customer_id: cust.id,
      points: parsed.data.points,
      reason: parsed.data.reason,
      ref: parsed.data.ref || null,
      created_by: auth.user.id,
    })
    .select()
    .single();

  if (error) return NextResponse.json({ errorKey: "errors.serverError" }, { status: 500 });

  await logAudit({
    userId: auth.user.id,
    action: "loyalty_grant",
    entity: "loyalty_ledger",
    entityId: data.id,
    after: data,
    ip: await getClientIp(),
  });

  return NextResponse.json({ entry: data, loyalty_points: nextPoints }, { status: 201 });
}
