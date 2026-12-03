"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import {
  LayoutDashboard,
  ShoppingCart,
  AlertTriangle,
  Wrench,
  Inbox,
  FileText,
  TrendingUp,
} from "lucide-react";
import { useAppContext } from "@/components/providers/app-providers";
import { PageHeader } from "@/components/ui/page-header";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { formatMoney } from "@/lib/money";
import { pickI18n } from "@/lib/utils";
import { hasPermission } from "@/types/permissions";

interface DashboardData {
  mode: "manager" | "personal";
  salesToday?: number;
  salesWeek?: number;
  salesMonth?: number;
  orderCount?: number;
  avgBasket?: number;
  lowStockCount?: number;
  lowStockProducts?: Array<{ id: string; sku: string; name_i18n: Record<string, string>; stock_qty: number; min_stock: number }>;
  openRepairs?: number;
  pendingRequests?: number;
  waitingQuotes?: number;
  topProducts?: Array<{ name: string; qty: number; revenue: number }>;
  salesChart?: Array<{ date: string; total: number }>;
  mySalesToday?: number;
  myOrderCountToday?: number;
  myOpenQuotes?: number;
  myOpenRequests?: number;
  myOpenRepairs?: number;
}

export default function DashboardPage() {
  const t = useTranslations();
  const { settings, user, locale } = useAppContext();
  const [data, setData] = useState<DashboardData | null>(null);

  useEffect(() => {
    fetch("/api/dashboard")
      .then((r) => r.json())
      .then((d) => setData(d));
  }, []);

  const fmt = (val: number | undefined) =>
    formatMoney(val || 0, settings.currency, settings.localization, locale);

  const canPos = settings.modules.pos && hasPermission(user, "pos", "view");

  return (
    <div className="space-y-6">
      <PageHeader
        icon={<LayoutDashboard className="h-6 w-6" />}
        title={t("dashboard.title")}
        subtitle={t("dashboard.welcome", { name: user?.name || "" })}
        action={
          canPos && (
            <Link href="/app/pos">
              <Button variant="accent">
                <ShoppingCart className="h-4 w-4" />
                {t("dashboard.quickPos")}
              </Button>
            </Link>
          )
        }
      />

      {!data ? (
        <div className="py-12 text-center text-slate-500">{t("common.loading")}</div>
      ) : data.mode === "personal" ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <Card className="p-5">
            <div className="text-xs text-slate-500">{t("dashboard.mySalesToday")}</div>
            <div className="text-2xl font-bold mt-2">{fmt(data.mySalesToday)}</div>
            <div className="text-xs text-slate-400 mt-1">
              {data.myOrderCountToday || 0} {t("nav.orders")}
            </div>
          </Card>
          <Card className="p-5">
            <div className="text-xs text-slate-500">{t("dashboard.myOpenQuotes")}</div>
            <div className="text-2xl font-bold mt-2">{data.myOpenQuotes || 0}</div>
          </Card>
          <Card className="p-5">
            <div className="text-xs text-slate-500">{t("dashboard.myOpenRequests")}</div>
            <div className="text-2xl font-bold mt-2">{data.myOpenRequests || 0}</div>
          </Card>
          <Card className="p-5">
            <div className="text-xs text-slate-500">{t("dashboard.myOpenRepairs")}</div>
            <div className="text-2xl font-bold mt-2">{data.myOpenRepairs || 0}</div>
          </Card>
        </div>
      ) : (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {data.salesToday !== undefined && (
              <Card className="p-5">
                <div className="text-xs text-slate-500">{t("dashboard.salesToday")}</div>
                <div className="text-2xl font-bold mt-2 text-[var(--oms-accent)]">
                  {fmt(data.salesToday)}
                </div>
              </Card>
            )}
            {data.salesWeek !== undefined && (
              <Card className="p-5">
                <div className="text-xs text-slate-500">{t("dashboard.salesWeek")}</div>
                <div className="text-2xl font-bold mt-2">{fmt(data.salesWeek)}</div>
              </Card>
            )}
            {data.salesMonth !== undefined && (
              <Card className="p-5">
                <div className="text-xs text-slate-500">{t("dashboard.salesMonth")}</div>
                <div className="text-2xl font-bold mt-2">{fmt(data.salesMonth)}</div>
              </Card>
            )}
            <Card className="p-5">
              <div className="text-xs text-slate-500">{t("dashboard.orderCount")}</div>
              <div className="text-2xl font-bold mt-2">{data.orderCount || 0}</div>
              {data.avgBasket !== undefined && (
                <div className="text-xs text-slate-400 mt-1">
                  {t("dashboard.avgBasket")}: {fmt(data.avgBasket)}
                </div>
              )}
            </Card>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <Link href="/app/inventory?lowStock=1">
              <Card className="p-4 flex items-center gap-3 hover:border-amber-400 transition-colors">
                <div className="h-10 w-10 rounded-xl bg-amber-100 text-amber-700 flex items-center justify-center">
                  <AlertTriangle className="h-5 w-5" />
                </div>
                <div>
                  <div className="text-xs text-slate-500">{t("dashboard.lowStock")}</div>
                  <div className="text-lg font-bold">{data.lowStockCount || 0}</div>
                </div>
              </Card>
            </Link>
            <Link href="/app/repairs">
              <Card className="p-4 flex items-center gap-3 hover:border-blue-400 transition-colors">
                <div className="h-10 w-10 rounded-xl bg-blue-100 text-blue-700 flex items-center justify-center">
                  <Wrench className="h-5 w-5" />
                </div>
                <div>
                  <div className="text-xs text-slate-500">{t("dashboard.openRepairs")}</div>
                  <div className="text-lg font-bold">{data.openRepairs || 0}</div>
                </div>
              </Card>
            </Link>
            <Link href="/app/requests">
              <Card className="p-4 flex items-center gap-3 hover:border-purple-400 transition-colors">
                <div className="h-10 w-10 rounded-xl bg-purple-100 text-purple-700 flex items-center justify-center">
                  <Inbox className="h-5 w-5" />
                </div>
                <div>
                  <div className="text-xs text-slate-500">{t("dashboard.pendingRequests")}</div>
                  <div className="text-lg font-bold">{data.pendingRequests || 0}</div>
                </div>
              </Card>
            </Link>
            <Link href="/app/quotes">
              <Card className="p-4 flex items-center gap-3 hover:border-emerald-400 transition-colors">
                <div className="h-10 w-10 rounded-xl bg-emerald-100 text-emerald-700 flex items-center justify-center">
                  <FileText className="h-5 w-5" />
                </div>
                <div>
                  <div className="text-xs text-slate-500">{t("dashboard.waitingQuotes")}</div>
                  <div className="text-lg font-bold">{data.waitingQuotes || 0}</div>
                </div>
              </Card>
            </Link>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {data.salesChart && data.salesChart.length > 0 && (
              <Card className="p-5 lg:col-span-2 space-y-4">
                <div className="flex items-center gap-2 font-semibold text-sm">
                  <TrendingUp className="h-4 w-4 text-[var(--oms-accent)]" />
                  <span>{t("dashboard.salesChart")}</span>
                </div>
                <div className="h-48 flex items-end gap-1.5 pt-4">
                  {(() => {
                    const max = Math.max(1, ...data.salesChart.map((c) => c.total));
                    return data.salesChart.map((pt) => (
                      <div key={pt.date} className="flex-1 flex flex-col items-center gap-1 group">
                        <div
                          className="w-full rounded-t-lg bg-[var(--oms-accent)]/80 group-hover:bg-[var(--oms-accent)] transition-all min-h-[4px]"
                          style={{ height: `${Math.max(4, (pt.total / max) * 140)}px` }}
                          title={`${pt.date}: ${fmt(pt.total)}`}
                        />
                        <span className="text-[10px] text-slate-400 rotate-0 truncate w-full text-center">
                          {pt.date.slice(8)}
                        </span>
                      </div>
                    ));
                  })()}
                </div>
              </Card>
            )}

            <Card className="p-5 space-y-4">
              <h3 className="font-semibold text-sm">{t("dashboard.topProducts")}</h3>
              <div className="space-y-3">
                {(data.topProducts || []).map((tp) => (
                  <div key={tp.name} className="flex items-center justify-between text-sm">
                    <span className="truncate max-w-[180px]">{tp.name}</span>
                    <Badge variant="info">{tp.qty}</Badge>
                  </div>
                ))}
                {(!data.topProducts || data.topProducts.length === 0) && (
                  <div className="text-xs text-slate-400">{t("common.noData")}</div>
                )}
              </div>

              {data.lowStockProducts && data.lowStockProducts.length > 0 && (
                <div className="pt-4 border-t border-slate-100 dark:border-slate-800 space-y-2">
                  <h4 className="text-xs font-semibold text-amber-600">{t("dashboard.lowStock")}</h4>
                  {data.lowStockProducts.map((p) => (
                    <div key={p.id} className="flex items-center justify-between text-xs">
                      <span className="truncate">{pickI18n(p.name_i18n, locale)}</span>
                      <Badge variant="warning">{p.stock_qty}</Badge>
                    </div>
                  ))}
                </div>
              )}
            </Card>
          </div>
        </>
      )}
    </div>
  );
}
