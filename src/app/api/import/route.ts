import { NextRequest, NextResponse } from "next/server";
import { getClientIp, requireApiAuth } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/server";
import { logAudit } from "@/lib/audit";

function parseCsvLines(text: string): string[][] {
  const lines = text
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  return lines.map((line) => {
    const cols: string[] = [];
    let current = "";
    let inQuotes = false;
    for (let i = 0; i < line.length; i++) {
      const ch = line[i];
      if (ch === '"') {
        if (inQuotes && line[i + 1] === '"') {
          current += '"';
          i++;
        } else {
          inQuotes = !inQuotes;
        }
      } else if (ch === "," && !inQuotes) {
        cols.push(current.trim());
        current = "";
      } else {
        current += ch;
      }
    }
    cols.push(current.trim());
    return cols;
  });
}

export async function POST(req: NextRequest) {
  const auth = await requireApiAuth("settings", "edit");
  if (!auth.ok) {
    return NextResponse.json({ errorKey: auth.errorKey }, { status: auth.status });
  }

  try {
    const body = await req.json();
    const entity = body.entity as "products" | "customers";
    const csvText = String(body.csv || "");

    if ((entity !== "products" && entity !== "customers") || !csvText.trim()) {
      return NextResponse.json({ errorKey: "errors.validationError" }, { status: 400 });
    }

    const rows = parseCsvLines(csvText);
    if (rows.length < 2) {
      return NextResponse.json({ errorKey: "errors.validationError" }, { status: 400 });
    }

    const headers = rows[0].map((h) => h.toLowerCase());
    const dataRows = rows.slice(1);
    const supabase = createAdminClient();
    let imported = 0;

    if (entity === "products") {
      for (const cols of dataRows) {
        const row = Object.fromEntries(headers.map((h, i) => [h, cols[i] ?? ""]));
        const sku = row.sku;
        const price = Number(row.price);
        if (!sku || !price || price <= 0) continue;

        const { error } = await supabase.from("products").upsert(
          {
            sku,
            barcode: row.barcode || null,
            name_i18n: { en: row.name_en || sku, ar: row.name_ar || row.name_en || sku },
            price,
            cost: Number(row.cost) || 0,
            stock_qty: Number(row.stock) || 0,
            min_stock: Number(row.minstock) || 0,
            active: row.active !== "false",
            created_by: auth.user.id,
          },
          { onConflict: "sku" }
        );
        if (!error) imported++;
      }
    } else {
      for (const cols of dataRows) {
        const row = Object.fromEntries(headers.map((h, i) => [h, cols[i] ?? ""]));
        if (!row.name || !row.phone) continue;

        const { data: existing } = await supabase
          .from("customers")
          .select("id")
          .eq("phone", row.phone)
          .is("deleted_at", null)
          .maybeSingle();

        if (!existing) {
          const { error } = await supabase.from("customers").insert({
            name: row.name,
            phone: row.phone,
            email: row.email || null,
            type: row.type === "company" ? "company" : "individual",
            flat: row.flat || null,
            building: row.building || null,
            road: row.road || null,
            block: row.block || null,
            area: row.area || null,
            loyalty_points: Number(row.loyaltypoints) || 0,
            whatsapp_opt_in: row.whatsappoptin === "true",
            created_by: auth.user.id,
          });
          if (!error) imported++;
        }
      }
    }

    await logAudit({
      userId: auth.user.id,
      action: "import",
      entity,
      after: { imported },
      ip: await getClientIp(),
    });

    return NextResponse.json({ ok: true, imported });
  } catch {
    return NextResponse.json({ errorKey: "errors.serverError" }, { status: 500 });
  }
}
