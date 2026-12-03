import { NextResponse } from "next/server";
import { requireApiAuth } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/server";

export async function GET() {
  const auth = await requireApiAuth();
  if (!auth.ok) {
    return NextResponse.json({ errorKey: auth.errorKey }, { status: auth.status });
  }

  const supabase = createAdminClient();
  const { data } = await supabase
    .from("notifications")
    .select("*")
    .is("deleted_at", null)
    .or(`user_id.eq.${auth.user.id},role_name.eq.${auth.user.roleName},and(user_id.is.null,role_name.is.null)`)
    .order("created_at", { ascending: false })
    .limit(25);

  return NextResponse.json({ notifications: data || [] });
}

export async function PUT() {
  const auth = await requireApiAuth();
  if (!auth.ok) {
    return NextResponse.json({ errorKey: auth.errorKey }, { status: auth.status });
  }

  const supabase = createAdminClient();
  await supabase
    .from("notifications")
    .update({ read_at: new Date().toISOString() })
    .is("read_at", null)
    .or(`user_id.eq.${auth.user.id},role_name.eq.${auth.user.roleName},and(user_id.is.null,role_name.is.null)`);

  return NextResponse.json({ ok: true });
}
