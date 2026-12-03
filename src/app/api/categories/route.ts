import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getClientIp, requireApiAuth } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/server";
import { logAudit } from "@/lib/audit";

const catSchema = z.object({
  id: z.string().uuid().optional(),
  name_i18n: z.record(z.string(), z.string()),
  parent_id: z.string().uuid().nullable().optional(),
  image: z.string().nullable().optional(),
  sort: z.number().int().default(0),
});

export async function GET() {
  const auth = await requireApiAuth("inventory", "view");
  if (!auth.ok) {
    return NextResponse.json({ errorKey: auth.errorKey }, { status: auth.status });
  }
  const supabase = createAdminClient();
  const { data, error } = await supabase
    .from("categories")
    .select("*")
    .is("deleted_at", null)
    .order("sort", { ascending: true });

  if (error) return NextResponse.json({ errorKey: "errors.serverError" }, { status: 500 });
  return NextResponse.json({ categories: data || [] });
}

export async function POST(req: NextRequest) {
  const auth = await requireApiAuth("inventory", "create");
  if (!auth.ok) return NextResponse.json({ errorKey: auth.errorKey }, { status: auth.status });

  const body = await req.json();
  const parsed = catSchema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ errorKey: "errors.validationError" }, { status: 400 });

  const supabase = createAdminClient();
  const { data, error } = await supabase
    .from("categories")
    .insert({ ...parsed.data, created_by: auth.user.id })
    .select()
    .single();

  if (error) return NextResponse.json({ errorKey: "errors.serverError" }, { status: 500 });
  await logAudit({ userId: auth.user.id, action: "create", entity: "categories", entityId: data.id, after: data, ip: await getClientIp() });
  return NextResponse.json({ category: data }, { status: 201 });
}

export async function PUT(req: NextRequest) {
  const auth = await requireApiAuth("inventory", "edit");
  if (!auth.ok) return NextResponse.json({ errorKey: auth.errorKey }, { status: auth.status });

  const body = await req.json();
  const parsed = catSchema.extend({ id: z.string().uuid() }).safeParse(body);
  if (!parsed.success) return NextResponse.json({ errorKey: "errors.validationError" }, { status: 400 });

  const supabase = createAdminClient();
  const { data, error } = await supabase
    .from("categories")
    .update(parsed.data)
    .eq("id", parsed.data.id)
    .select()
    .single();

  if (error) return NextResponse.json({ errorKey: "errors.serverError" }, { status: 500 });
  return NextResponse.json({ category: data });
}

export async function DELETE(req: NextRequest) {
  const auth = await requireApiAuth("inventory", "delete");
  if (!auth.ok) return NextResponse.json({ errorKey: auth.errorKey }, { status: auth.status });

  const id = req.nextUrl.searchParams.get("id");
  if (!id) return NextResponse.json({ errorKey: "errors.validationError" }, { status: 400 });

  const supabase = createAdminClient();
  await supabase.from("categories").update({ deleted_at: new Date().toISOString() }).eq("id", id);
  await logAudit({ userId: auth.user.id, action: "delete", entity: "categories", entityId: id, ip: await getClientIp() });
  return NextResponse.json({ ok: true });
}
