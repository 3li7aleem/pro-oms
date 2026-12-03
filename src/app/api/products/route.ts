import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getClientIp, requireApiAuth } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/server";
import { logAudit } from "@/lib/audit";
import { sanitizeForUser } from "@/lib/utils";
import { canViewCost } from "@/types/permissions";

const productSchema = z.object({
  id: z.string().uuid().optional(),
  sku: z.string().min(1).max(80),
  barcode: z.string().optional().nullable(),
  name_i18n: z.record(z.string(), z.string()),
  description_i18n: z.record(z.string(), z.string()).optional(),
  category_id: z.string().uuid().nullable().optional(),
  brand: z.string().optional().nullable(),
  unit: z.string().default("pcs"),
  images: z.array(z.string()).default([]),
  price: z.number().positive(), // Real price required (> 0)
  cost: z.number().min(0).optional(),
  tax_rate: z.number().min(0).max(100).nullable().optional(),
  track_stock: z.boolean().default(true),
  stock_qty: z.number().default(0),
  min_stock: z.number().min(0).default(0),
  active: z.boolean().default(true),
  show_on_storefront: z.boolean().default(true),
  specs: z.record(z.string(), z.string()).optional(),
});

export async function GET(req: NextRequest) {
  const auth = await requireApiAuth("inventory", "view");
  if (!auth.ok) return NextResponse.json({ errorKey: auth.errorKey }, { status: auth.status });

  const q = req.nextUrl.searchParams.get("q")?.trim() || "";
  const categoryId = req.nextUrl.searchParams.get("categoryId") || "";
  const lowStock = req.nextUrl.searchParams.get("lowStock") === "1";

  const supabase = createAdminClient();
  let query = supabase
    .from("products")
    .select("*, categories(id, name_i18n)")
    .is("deleted_at", null)
    .order("created_at", { ascending: false });

  if (q) {
    query = query.or(
      `sku.ilike.%${q}%,barcode.ilike.%${q}%,name_i18n->>en.ilike.%${q}%,name_i18n->>ar.ilike.%${q}%`
    );
  }
  if (categoryId) query = query.eq("category_id", categoryId);

  const { data, error } = await query;
  if (error) return NextResponse.json({ errorKey: "errors.serverError" }, { status: 500 });

  let list = data || [];
  if (lowStock) {
    list = list.filter((p) => p.track_stock && Number(p.stock_qty) <= Number(p.min_stock));
  }

  return NextResponse.json({ products: sanitizeForUser(list, auth.user) });
}

export async function POST(req: NextRequest) {
  const auth = await requireApiAuth("inventory", "create");
  if (!auth.ok) return NextResponse.json({ errorKey: auth.errorKey }, { status: auth.status });

  try {
    const body = await req.json();
    const parsed = productSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ errorKey: "errors.validationError" }, { status: 400 });
    }

    const supabase = createAdminClient();
    const payload = { ...parsed.data, created_by: auth.user.id };
    if (!canViewCost(auth.user)) {
      delete payload.cost;
    }

    const { data, error } = await supabase.from("products").insert(payload).select().single();
    if (error) {
      if (error.code === "23505") {
        return NextResponse.json({ errorKey: "errors.duplicateSku" }, { status: 409 });
      }
      return NextResponse.json({ errorKey: "errors.serverError" }, { status: 500 });
    }

    await logAudit({
      userId: auth.user.id,
      action: "create",
      entity: "products",
      entityId: data.id,
      after: data,
      ip: await getClientIp(),
    });

    return NextResponse.json({ product: sanitizeForUser(data, auth.user) }, { status: 201 });
  } catch {
    return NextResponse.json({ errorKey: "errors.serverError" }, { status: 500 });
  }
}

export async function PUT(req: NextRequest) {
  const auth = await requireApiAuth("inventory", "edit");
  if (!auth.ok) return NextResponse.json({ errorKey: auth.errorKey }, { status: auth.status });

  try {
    const body = await req.json();
    const parsed = productSchema.extend({ id: z.string().uuid() }).safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ errorKey: "errors.validationError" }, { status: 400 });
    }

    const supabase = createAdminClient();
    const { data: before } = await supabase
      .from("products")
      .select("*")
      .eq("id", parsed.data.id)
      .single();

    const updateData = { ...parsed.data };
    if (!canViewCost(auth.user)) {
      delete updateData.cost;
    }

    const { data, error } = await supabase
      .from("products")
      .update(updateData)
      .eq("id", parsed.data.id)
      .select()
      .single();

    if (error) return NextResponse.json({ errorKey: "errors.serverError" }, { status: 500 });

    const action = before && Number(before.price) !== Number(data.price) ? "price_change" : "edit";
    await logAudit({
      userId: auth.user.id,
      action,
      entity: "products",
      entityId: data.id,
      before,
      after: data,
      ip: await getClientIp(),
    });

    return NextResponse.json({ product: sanitizeForUser(data, auth.user) });
  } catch {
    return NextResponse.json({ errorKey: "errors.serverError" }, { status: 500 });
  }
}

export async function DELETE(req: NextRequest) {
  const auth = await requireApiAuth("inventory", "delete");
  if (!auth.ok) return NextResponse.json({ errorKey: auth.errorKey }, { status: auth.status });

  const id = req.nextUrl.searchParams.get("id");
  if (!id) return NextResponse.json({ errorKey: "errors.validationError" }, { status: 400 });

  const supabase = createAdminClient();
  const { error } = await supabase
    .from("products")
    .update({ deleted_at: new Date().toISOString(), active: false })
    .eq("id", id);

  if (error) return NextResponse.json({ errorKey: "errors.serverError" }, { status: 500 });
  await logAudit({ userId: auth.user.id, action: "delete", entity: "products", entityId: id, ip: await getClientIp() });
  return NextResponse.json({ ok: true });
}
