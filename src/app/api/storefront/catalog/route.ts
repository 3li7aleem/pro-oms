import { NextRequest, NextResponse } from "next/server";
import { createAdminClient, isSupabaseConfigured } from "@/lib/supabase/server";

export async function GET(req: NextRequest) {
  if (!isSupabaseConfigured()) {
    return NextResponse.json({ categories: [], products: [] });
  }

  const q = req.nextUrl.searchParams.get("q")?.trim() || "";
  const categoryId = req.nextUrl.searchParams.get("categoryId") || "";
  const inStockOnly = req.nextUrl.searchParams.get("inStock") === "1";

  const supabase = createAdminClient();
  const [catRes, prodRes] = await Promise.all([
    supabase.from("categories").select("*").is("deleted_at", null).order("sort", { ascending: true }),
    (() => {
      // Never select cost on storefront!
      let pq = supabase
        .from("products")
        .select("id, sku, barcode, name_i18n, description_i18n, category_id, brand, unit, images, price, tax_rate, track_stock, stock_qty, specs")
        .is("deleted_at", null)
        .eq("active", true)
        .eq("show_on_storefront", true)
        .order("created_at", { ascending: false });

      if (categoryId) pq = pq.eq("category_id", categoryId);
      if (q) {
        pq = pq.or(
          `sku.ilike.%${q}%,brand.ilike.%${q}%,name_i18n->>en.ilike.%${q}%,name_i18n->>ar.ilike.%${q}%`
        );
      }
      return pq;
    })(),
  ]);

  let products = prodRes.data || [];
  if (inStockOnly) {
    products = products.filter((p) => !p.track_stock || Number(p.stock_qty) > 0);
  }

  return NextResponse.json({
    categories: catRes.data || [],
    products,
  });
}
