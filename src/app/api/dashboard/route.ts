import { NextResponse } from "next/server";
import { requireApiAuth } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/server";
import { hasPermission } from "@/types/permissions";
import { sanitizeForUser } from "@/lib/utils";

export async function GET() {
  const auth = await requireApiAuth("dashboard", "view");
  if (!auth.ok) {
    return NextResponse.json({ errorKey: auth.errorKey }, { status: auth.status });
  }

  const supabase = createAdminClient();
  const isManager = hasPermission(auth.user, "dashboard", "view_all");
  const canProfit = hasPermission(auth.user, "dashboard", "view_profit");

  const now = new Date();
  const startOfDay = new Date(now.getFullYear(), now.getMonth(), now.getDate()).toISOString();
  const startOfWeek = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 7).toISOString();
  const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1).toISOString();
  const chartStart = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 13).toISOString();

  let ordersQuery = supabase
    .from("orders")
    .select("id, total, status, created_at, cashier_id")
    .is("deleted_at", null)
    .neq("status", "cancelled")
    .gte("created_at", isManager ? startOfMonth : startOfDay);

  if (!isManager) {
    ordersQuery = ordersQuery.eq("cashier_id", auth.user.id);
  }

  const { data: orders } = await ordersQuery;
  const orderList = orders || [];

  const salesToday = orderList
    .filter((o) => o.created_at >= startOfDay)
    .reduce((acc, o) => acc + Number(o.total || 0), 0);

  if (!isManager) {
    // Seller / Technician view: own records only, no revenue/profit dashboards
    const [myQuotes, myRequests, myRepairs] = await Promise.all([
      supabase
        .from("quotes")
        .select("id", { count: "exact", head: true })
        .is("deleted_at", null)
        .eq("created_by", auth.user.id)
        .in("status", ["draft", "sent"]),
      supabase
        .from("incoming_requests")
        .select("id", { count: "exact", head: true })
        .is("deleted_at", null)
        .or(`created_by.eq.${auth.user.id},assigned_to.eq.${auth.user.id}`)
        .in("status", ["pending", "processing"]),
      supabase
        .from("repair_tickets")
        .select("id", { count: "exact", head: true })
        .is("deleted_at", null)
        .or(`created_by.eq.${auth.user.id},technician_id.eq.${auth.user.id}`)
        .in("status", ["pending", "in_progress", "ready"]),
    ]);

    return NextResponse.json({
      mode: "personal",
      mySalesToday: salesToday,
      myOrderCountToday: orderList.length,
      myOpenQuotes: myQuotes.count || 0,
      myOpenRequests: myRequests.count || 0,
      myOpenRepairs: myRepairs.count || 0,
    });
  }

  const salesWeek = orderList
    .filter((o) => o.created_at >= startOfWeek)
    .reduce((acc, o) => acc + Number(o.total || 0), 0);
  const salesMonth = orderList.reduce((acc, o) => acc + Number(o.total || 0), 0);
  const orderCount = orderList.length;
  const avgBasket = orderCount > 0 ? salesMonth / orderCount : 0;

  // 14-day chart
  const chartMap: Record<string, number> = {};
  for (let i = 13; i >= 0; i--) {
    const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() - i);
    chartMap[d.toISOString().slice(0, 10)] = 0;
  }
  for (const o of orderList) {
    if (o.created_at >= chartStart) {
      const key = o.created_at.slice(0, 10);
      if (key in chartMap) chartMap[key] += Number(o.total || 0);
    }
  }
  const salesChart = Object.entries(chartMap).map(([date, total]) => ({ date, total }));

  const [lowStockRes, openRepairsRes, pendingReqRes, waitingQuotesRes, topItemsRes] =
    await Promise.all([
      supabase
        .from("products")
        .select("id, sku, name_i18n, stock_qty, min_stock")
        .is("deleted_at", null)
        .eq("track_stock", true)
        .eq("active", true),
      supabase
        .from("repair_tickets")
        .select("id", { count: "exact", head: true })
        .is("deleted_at", null)
        .in("status", ["pending", "in_progress"]),
      supabase
        .from("incoming_requests")
        .select("id", { count: "exact", head: true })
        .is("deleted_at", null)
        .eq("status", "pending"),
      supabase
        .from("quotes")
        .select("id", { count: "exact", head: true })
        .is("deleted_at", null)
        .eq("status", "sent"),
      supabase
        .from("order_items")
        .select("name, qty, unit_price")
        .is("deleted_at", null)
        .limit(200),
    ]);

  const lowStockProducts = (lowStockRes.data || []).filter(
    (p) => Number(p.stock_qty) <= Number(p.min_stock)
  );

  const productAgg: Record<string, { name: string; qty: number; revenue: number }> = {};
  for (const item of topItemsRes.data || []) {
    if (!productAgg[item.name]) {
      productAgg[item.name] = { name: item.name, qty: 0, revenue: 0 };
    }
    productAgg[item.name].qty += Number(item.qty || 0);
    productAgg[item.name].revenue += Number(item.qty || 0) * Number(item.unit_price || 0);
  }
  const topProducts = Object.values(productAgg)
    .sort((a, b) => b.qty - a.qty)
    .slice(0, 5);

  const payload = {
    mode: "manager",
    salesToday: canProfit ? salesToday : undefined,
    salesWeek: canProfit ? salesWeek : undefined,
    salesMonth: canProfit ? salesMonth : undefined,
    orderCount,
    avgBasket: canProfit ? avgBasket : undefined,
    lowStockCount: lowStockProducts.length,
    lowStockProducts: lowStockProducts.slice(0, 6),
    openRepairs: openRepairsRes.count || 0,
    pendingRequests: pendingReqRes.count || 0,
    waitingQuotes: waitingQuotesRes.count || 0,
    topProducts,
    salesChart: canProfit ? salesChart : [],
  };

  return NextResponse.json(sanitizeForUser(payload, auth.user));
}
