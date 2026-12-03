import { NextRequest, NextResponse } from "next/server";
import { requireApiAuth } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/server";

export async function GET(req: NextRequest) {
  const auth = await requireApiAuth("settings", "view");
  if (!auth.ok) {
    return NextResponse.json({ errorKey: auth.errorKey }, { status: auth.status });
  }

  const entity = req.nextUrl.searchParams.get("entity");
  const action = req.nextUrl.searchParams.get("action");

  const supabase = createAdminClient();
  let query = supabase
    .from("audit_log")
    .select("*, users(name, username)")
    .order("at", { ascending: false })
    .limit(150);

  if (entity) query = query.eq("entity", entity);
  if (action) query = query.eq("action", action);

  const { data, error } = await query;
  if (error) {
    return NextResponse.json({ errorKey: "errors.serverError" }, { status: 500 });
  }
  return NextResponse.json({ logs: data || [] });
}
