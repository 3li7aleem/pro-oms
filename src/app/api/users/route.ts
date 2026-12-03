import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getClientIp, hashPin, requireApiAuth } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/server";
import { logAudit } from "@/lib/audit";

const createUserSchema = z.object({
  name: z.string().min(2).max(100),
  username: z.string().min(2).max(50),
  phone: z.string().optional().nullable(),
  role_id: z.string().uuid(),
  pin: z.string().regex(/^\d{6}$/),
  active: z.boolean().default(true),
  language: z.string().default("ar"),
});

const updateUserSchema = z.object({
  id: z.string().uuid(),
  name: z.string().min(2).max(100),
  username: z.string().min(2).max(50),
  phone: z.string().optional().nullable(),
  role_id: z.string().uuid(),
  pin: z.string().regex(/^\d{6}$/).optional().or(z.literal("")),
  active: z.boolean(),
  language: z.string(),
  unlock: z.boolean().optional(),
});

export async function GET() {
  const auth = await requireApiAuth("settings", "view");
  if (!auth.ok) {
    return NextResponse.json({ errorKey: auth.errorKey }, { status: auth.status });
  }

  const supabase = createAdminClient();
  // Never select pin_hash!
  const { data, error } = await supabase
    .from("users")
    .select("id, name, username, phone, role_id, active, avatar, language, failed_pin_attempts, locked_until, created_at, roles(id, name, label_i18n)")
    .is("deleted_at", null)
    .order("created_at", { ascending: true });

  if (error) {
    return NextResponse.json({ errorKey: "errors.serverError" }, { status: 500 });
  }
  return NextResponse.json({ users: data });
}

export async function POST(req: NextRequest) {
  const auth = await requireApiAuth("settings", "edit");
  if (!auth.ok) {
    return NextResponse.json({ errorKey: auth.errorKey }, { status: auth.status });
  }

  try {
    const body = await req.json();
    const parsed = createUserSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ errorKey: "errors.validationError" }, { status: 400 });
    }

    const supabase = createAdminClient();
    const pin_hash = await hashPin(parsed.data.pin);
    const { data, error } = await supabase
      .from("users")
      .insert({
        name: parsed.data.name,
        username: parsed.data.username.trim().toLowerCase(),
        phone: parsed.data.phone?.trim() || null,
        role_id: parsed.data.role_id,
        pin_hash,
        active: parsed.data.active,
        language: parsed.data.language,
        created_by: auth.user.id,
      })
      .select("id, name, username, phone, role_id, active, language")
      .single();

    if (error) {
      return NextResponse.json({ errorKey: "errors.serverError" }, { status: 500 });
    }

    await logAudit({
      userId: auth.user.id,
      action: "create",
      entity: "users",
      entityId: data.id,
      after: data,
      ip: await getClientIp(),
    });

    return NextResponse.json({ user: data }, { status: 201 });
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
    const parsed = updateUserSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ errorKey: "errors.validationError" }, { status: 400 });
    }

    const supabase = createAdminClient();
    const updatePayload: Record<string, unknown> = {
      name: parsed.data.name,
      username: parsed.data.username.trim().toLowerCase(),
      phone: parsed.data.phone?.trim() || null,
      role_id: parsed.data.role_id,
      active: parsed.data.active,
      language: parsed.data.language,
    };

    if (parsed.data.pin && parsed.data.pin.length === 6) {
      updatePayload.pin_hash = await hashPin(parsed.data.pin);
    }

    if (parsed.data.unlock) {
      updatePayload.failed_pin_attempts = 0;
      updatePayload.locked_until = null;
    }

    const { data, error } = await supabase
      .from("users")
      .update(updatePayload)
      .eq("id", parsed.data.id)
      .select("id, name, username, phone, role_id, active, language, failed_pin_attempts, locked_until")
      .single();

    if (error) {
      return NextResponse.json({ errorKey: "errors.serverError" }, { status: 500 });
    }

    await logAudit({
      userId: auth.user.id,
      action: "edit",
      entity: "users",
      entityId: data.id,
      after: data,
      ip: await getClientIp(),
    });

    return NextResponse.json({ user: data });
  } catch {
    return NextResponse.json({ errorKey: "errors.serverError" }, { status: 500 });
  }
}

export async function DELETE(req: NextRequest) {
  const auth = await requireApiAuth("settings", "delete");
  if (!auth.ok) {
    return NextResponse.json({ errorKey: auth.errorKey }, { status: auth.status });
  }

  const id = req.nextUrl.searchParams.get("id");
  if (!id) {
    return NextResponse.json({ errorKey: "errors.validationError" }, { status: 400 });
  }

  const supabase = createAdminClient();
  const { error } = await supabase
    .from("users")
    .update({ deleted_at: new Date().toISOString(), active: false })
    .eq("id", id);

  if (error) {
    return NextResponse.json({ errorKey: "errors.serverError" }, { status: 500 });
  }

  await logAudit({
    userId: auth.user.id,
    action: "delete",
    entity: "users",
    entityId: id,
    ip: await getClientIp(),
  });

  return NextResponse.json({ ok: true });
}
