import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getClientIp, requireApiAuth } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/server";
import { logAudit } from "@/lib/audit";

const roleSchema = z.object({
  id: z.string().uuid().optional(),
  name: z.string().min(2).max(50).regex(/^[a-z0-9_]+$/),
  label_i18n: z.record(z.string(), z.string()),
  permissions: z.record(z.string(), z.record(z.string(), z.boolean())),
});

export async function GET() {
  const auth = await requireApiAuth("settings", "view");
  if (!auth.ok) {
    return NextResponse.json({ errorKey: auth.errorKey }, { status: auth.status });
  }
  const supabase = createAdminClient();
  const { data, error } = await supabase
    .from("roles")
    .select("*")
    .is("deleted_at", null)
    .order("created_at", { ascending: true });

  if (error) {
    return NextResponse.json({ errorKey: "errors.serverError" }, { status: 500 });
  }
  return NextResponse.json({ roles: data });
}

export async function POST(req: NextRequest) {
  const auth = await requireApiAuth("settings", "edit");
  if (!auth.ok) {
    return NextResponse.json({ errorKey: auth.errorKey }, { status: auth.status });
  }
  try {
    const body = await req.json();
    const parsed = roleSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ errorKey: "errors.validationError" }, { status: 400 });
    }
    const supabase = createAdminClient();
    const { data, error } = await supabase
      .from("roles")
      .insert({
        name: parsed.data.name,
        label_i18n: parsed.data.label_i18n,
        permissions: parsed.data.permissions,
        created_by: auth.user.id,
      })
      .select()
      .single();

    if (error) {
      return NextResponse.json({ errorKey: "errors.serverError" }, { status: 500 });
    }

    await logAudit({
      userId: auth.user.id,
      action: "create",
      entity: "roles",
      entityId: data.id,
      after: data,
      ip: await getClientIp(),
    });

    return NextResponse.json({ role: data }, { status: 201 });
  } catch {
    return NextResponse.json({ errorKey: "errors.serverError" }, { status: 500 });
  }
}

export async function PUT(req: NextRequest) {
  const auth = await requireApiAuth("settings", "edit");
  if (!auth.ok) {
    return NextResponse.json({ errorKey: auth.errorKey }, { status: auth.status });
  }
  try {
    const body = await req.json();
    const parsed = roleSchema.extend({ id: z.string().uuid() }).safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ errorKey: "errors.validationError" }, { status: 400 });
    }
    const supabase = createAdminClient();
    const { data: before } = await supabase
      .from("roles")
      .select("*")
      .eq("id", parsed.data.id)
      .single();

    const { data, error } = await supabase
      .from("roles")
      .update({
        label_i18n: parsed.data.label_i18n,
        permissions: parsed.data.permissions,
      })
      .eq("id", parsed.data.id)
      .select()
      .single();

    if (error) {
      return NextResponse.json({ errorKey: "errors.serverError" }, { status: 500 });
    }

    await logAudit({
      userId: auth.user.id,
      action: "edit",
      entity: "roles",
      entityId: data.id,
      before,
      after: data,
      ip: await getClientIp(),
    });

    return NextResponse.json({ role: data });
  } catch {
    return NextResponse.json({ errorKey: "errors.serverError" }, { status: 500 });
  }
}
