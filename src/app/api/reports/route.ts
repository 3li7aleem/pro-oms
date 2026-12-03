import { NextRequest, NextResponse } from "next/server";
import { requireApiAuth } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/server";
import { sanitizeForUser } from "@/lib/utils";
import { canViewCost, canViewProfit } from "@/types/permissions";

export async function GET(req: NextRequest) {
  const auth = await requireApiAuth("reports", "view");
  if (!auth.ok) return NextResponse.json({ errorKey: auth.errorKey }, { status: auth.status });

  const from = req.nextUrl.searchParams.get("from") || "";
  const to = req.nextUrl.searchParams.get("to") || "";

  const supabase = createAdminClient();
  let ordersQ = supabase
    .from("orders")
    .select("id, number, total, subtotal, tax, discount, payment_method, status, cashier_id, created_at, users!orders_cashier_id_fkey(name), order_items(name, qty, unit_price, cost_snapshot)")
    .is("deleted_at", null)
    .neq("status", "cancelled");

  if (from) ordersQ = ordersQ.gte("created_at", `${from}T00:00:00Z`);
  if (to) ordersQ = ordersQ.lte("created_at", `${to}T23:59:59Z`);

  const [ordersRes, productsRes, repairsRes] = await Promise.all([
    ordersQ,
    supabase.from("products").select("id, sku, name_i18n, price, cost, stock_qty").is("deleted_at", null).eq("active", true),
    supabase.from("repair_tickets").select("id, status, priority").is("deleted_at", null),
  ]);

  const orders = ordersRes.data || [];
  const allowCost = canViewCost(auth.user);
  const allowProfit = canViewProfit(auth.user);

  const totalSales = orders.reduce((s, o) => s + Number(o.total || 0), 0);
  const totalTax = orders.reduce((s, o) => s + Number(o.tax || 0), 0);

  let totalCost = 0;
  const byProduct: Record<string, { name: string; qty: number; revenue: number }> = {};
  const byPayment: Record<string, number> = {};
  const byCashier: Record<string, { name: string; count: number; total: number }> = {};

  for (const o of orders) {
    byPayment[o.payment_method] = (byPayment[o.payment_method] || 0) + Number(o.total || 0);
    const cashierObj = Array.isArray(o.users) ? o.users[0] : o.users;
    const cName = cashierObj?.name || "Storefront";
    if (!byCashier[cName]) byCashier[cName] = { name: cName, count: 0, total: 0 };
    byCashier[cName].count += 1;
    byCashier[cName].total += Number(o.total || 0);

    for (const it of o.order_items || []) {
      if (!byProduct[it.name]) byProduct[it.name] = { name: it.name, qty: 0, revenue: 0 };
      byProduct[it.name].qty += Number(it.qty || 0);
      byProduct[it.name].revenue += Number(it.qty || 0) * Number(it.unit_price || 0);
      totalCost += Number(it.qty || 0) * Number(it.cost_snapshot || 0);
    }
  }

  const stockRetailValue = (productsRes.data || []).reduce(
    (s, p) => s + Number(p.stock_qty || 0) * Number(p.price || 0),
    0
  );
  const stockCostValue = (productsRes.data || []).reduce(
    (s, p) => s + Number(p.stock_qty || 0) * Number(p.cost || 0),
    0
  );

  const repairCounts: Record<string, number> = {};
  for (const r of repairsRes.data || []) {
    repairCounts[r.status] = (repairCounts[r.status] || 0) + 1;
  }

  const payload = {
    totalSales,
    totalTax,
    orderCount: orders.length,
    ...(allowProfit ? { grossProfit: totalSales - totalTax - totalCost } : {}),
    byProduct: Object.values(byProduct).sort((a, b) => b.revenue - a.revenue),
    byPayment: Object.entries(byPayment).map(([method, total]) => ({ method, total })),
    byCashier: Object.values(byCashier),
    stockValuation: {
      retailValue: stockRetailValue,
      ...(allowCost ? { costValue: stockCostValue } : {}),
    },
    repairSummary: repairCounts,
  };

  return NextResponse.json(sanitizeForUser(payload, auth.user));
}
