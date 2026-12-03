import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireApiAuth } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/server";
import { hasPermission } from "@/types/permissions";

const templateSchema = z.object({
  category: z.enum(["order_updates", "offers", "follow_up", "general", "mine"]),
  name_i18n: z.record(z.string(), z.string()),
  body_i18n: z.record(z.string(), z.string()),
  tags: z.array(z.string()).default([]),
});

export async function GET() {
  const auth = await requireApiAuth("marketing", "view");
  if (!auth.ok) return NextResponse.json({ errorKey: auth.errorKey }, { status: auth.status });

  const supabase = createAdminClient();
  const canCampaign = hasPermission(auth.user, "marketing", "whatsapp_campaign");

  let custQuery = supabase
    .from("customers")
    .select("id, name, phone, whatsapp_opt_in, created_by")
    .eq("whatsapp_opt_in", true)
    .is("deleted_at", null)
    .order("name", { ascending: true });

  if (!canCampaign) {
    custQuery = custQuery.eq("created_by", auth.user.id);
  }

  const [tplRes, custRes, logRes] = await Promise.all([
    supabase
      .from("whatsapp_templates")
      .select("*")
      .is("deleted_at", null)
      .eq("active", true)
      .order("created_at", { ascending: false }),
    custQuery,
    supabase
      .from("whatsapp_log")
      .select("*, customers(name, phone)")
      .is("deleted_at", null)
      .order("sent_at", { ascending: false })
      .limit(50),
  ]);

  return NextResponse.json({
    templates: tplRes.data || [],
    recipients: custRes.data || [],
    logs: logRes.data || [],
  });
}

export async function POST(req: NextRequest) {
  const auth = await requireApiAuth("marketing", "create");
  if (!auth.ok) return NextResponse.json({ errorKey: auth.errorKey }, { status: auth.status });

  const body = await req.json();

  if (body.action === "log_send") {
    const supabase = createAdminClient();
    const { data, error } = await supabase
      .from("whatsapp_log")
      .insert({
        customer_id: body.customer_id || null,
        template_id: body.template_id || null,
        rendered_body: String(body.rendered_body || ""),
        sent_by: auth.user.id,
        status: "opened",
        created_by: auth.user.id,
      })
      .select()
      .single();

    if (error) return NextResponse.json({ errorKey: "errors.serverError" }, { status: 500 });
    return NextResponse.json({ log: data }, { status: 201 });
  }

  const parsed = templateSchema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ errorKey: "errors.validationError" }, { status: 400 });

  const supabase = createAdminClient();
  const { data, error } = await supabase
    .from("whatsapp_templates")
    .insert({
      ...parsed.data,
      created_by: auth.user.id,
    })
    .select()
    .single();

  if (error) return NextResponse.json({ errorKey: "errors.serverError" }, { status: 500 });
  return NextResponse.json({ template: data }, { status: 201 });
}
