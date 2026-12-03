import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { createAdminClient } from "@/lib/supabase/server";
import { getAppSettings } from "@/lib/settings";
import { createNotification } from "@/lib/audit";

const schema = z.object({
  name: z.string().min(2).max(120),
  phone: z.string().min(4).max(40),
  itemName: z.string().min(1),
  sku: z.string().optional().default(""),
  qty: z.number().positive().default(1),
  notes: z.string().optional().default(""),
});

export async function POST(req: NextRequest) {
  try {
    const settings = await getAppSettings();
    if (!settings.modules.storefront || !settings.storefront.enableRequestProduct) {
      return NextResponse.json({ errorKey: "errors.moduleDisabled" }, { status: 403 });
    }

    const body = await req.json();
    const parsed = schema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ errorKey: "errors.validationError" }, { status: 400 });
    }

    const supabase = createAdminClient();
    const { data, error } = await supabase
      .from("incoming_requests")
      .insert({
        source: "storefront",
        name: parsed.data.name.trim(),
        phone: parsed.data.phone.trim(),
        type: "catalog_product",
        status: "pending",
        items: [
          {
            name: parsed.data.itemName,
            sku: parsed.data.sku,
            qty: parsed.data.qty,
          },
        ],
        notes: parsed.data.notes,
      })
      .select()
      .single();

    if (error) return NextResponse.json({ errorKey: "errors.serverError" }, { status: 500 });

    for (const roleName of settings.notifications.new_request || ["admin", "manager", "seller"]) {
      await createNotification({
        roleName,
        titleKey: "notifications.new_request_title",
        bodyKey: "notifications.new_request_body",
        bodyParams: { name: data.name, phone: data.phone },
        link: "/app/requests",
      });
    }

    return NextResponse.json({ ok: true, id: data.id }, { status: 201 });
  } catch {
    return NextResponse.json({ errorKey: "errors.serverError" }, { status: 500 });
  }
}
