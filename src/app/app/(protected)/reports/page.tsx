"use client";

import React, { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { BarChart3 } from "lucide-react";
import { useAppContext } from "@/components/providers/app-providers";
import { PageHeader } from "@/components/ui/page-header";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { formatMoney } from "@/lib/money";

export default function ReportsPage() {
  const t = useTranslations();
  const { settings, locale } = useAppContext();
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [data, setData] = useState<any | null>(null);

  useEffect(() => {
    const params = new URLSearchParams();
    if (from) params.set("from", from);
    if (to) params.set("to", to);
    fetch(`/api/reports?${params.toString()}`)
      .then((r) => r.json())
      .then((d) => setData(d));
  }, [from, to]);

  const fmt = (n: number) => formatMoney(n, settings.currency, settings.localization, locale);

  return (
    <div className="space-y-6">
      <PageHeader
        icon={<BarChart3 className="h-6 w-6" />}
        title={t("reports.title")}
        subtitle={t("reports.subtitle")}
        action={
          <div className="flex items-center gap-2">
            <Input type="date" value={from} onChange={(e) => setFrom(e.target.value)} className="w-40" />
            <Input type="date" value={to} onChange={(e) => setTo(e.target.value)} className="w-40" />
          </div>
        }
      />

      {!data ? (
        <div className="py-12 text-center text-slate-500">{t("common.loading")}</div>
      ) : (
        <div className="space-y-6">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <Card className="p-5">
              <div className="text-xs text-slate-500">{t("reports.salesReport")}</div>
              <div className="text-2xl font-bold mt-1 text-[var(--oms-accent)]">{fmt(data.totalSales || 0)}</div>
            </Card>
            <Card className="p-5">
              <div className="text-xs text-slate-500">{t("reports.taxSummary")}</div>
              <div className="text-2xl font-bold mt-1">{fmt(data.totalTax || 0)}</div>
            </Card>
            {data.grossProfit !== undefined && (
              <Card className="p-5">
                <div className="text-xs text-slate-500">{t("orders.grossProfit")}</div>
                <div className="text-2xl font-bold mt-1 text-emerald-600">{fmt(data.grossProfit)}</div>
              </Card>
            )}
            <Card className="p-5">
              <div className="text-xs text-slate-500">{t("reports.stockValuation")}</div>
              <div className="text-2xl font-bold mt-1">{fmt(data.stockValuation?.retailValue || 0)}</div>
              {data.stockValuation?.costValue !== undefined && (
                <div className="text-xs text-slate-400 mt-1">
                  {t("inventory.cost")}: {fmt(data.stockValuation.costValue)}
                </div>
              )}
            </Card>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <Card className="p-5 space-y-3">
              <h3 className="font-semibold text-sm">{t("reports.byProduct")}</h3>
              <div className="space-y-2 max-h-64 overflow-y-auto">
                {/* eslint-disable-next-line @typescript-eslint/no-explicit-any */}
                {(data.byProduct || []).map((p: any) => (
                  <div key={p.name} className="flex justify-between text-sm py-1 border-b border-slate-100 dark:border-slate-800">
                    <span>{p.name} (x{p.qty})</span>
                    <span className="font-semibold">{fmt(p.revenue)}</span>
                  </div>
                ))}
              </div>
            </Card>

            <Card className="p-5 space-y-3">
              <h3 className="font-semibold text-sm">{t("reports.byPayment")}</h3>
              <div className="space-y-2">
                {/* eslint-disable-next-line @typescript-eslint/no-explicit-any */}
                {(data.byPayment || []).map((pm: any) => (
                  <div key={pm.method} className="flex justify-between text-sm py-1 border-b border-slate-100 dark:border-slate-800">
                    <Badge>{pm.method}</Badge>
                    <span className="font-semibold">{fmt(pm.total)}</span>
                  </div>
                ))}
              </div>

              <h3 className="font-semibold text-sm pt-4">{t("reports.byCashier")}</h3>
              <div className="space-y-2">
                {/* eslint-disable-next-line @typescript-eslint/no-explicit-any */}
                {(data.byCashier || []).map((c: any) => (
                  <div key={c.name} className="flex justify-between text-sm py-1 border-b border-slate-100 dark:border-slate-800">
                    <span>{c.name} ({c.count})</span>
                    <span className="font-semibold">{fmt(c.total)}</span>
                  </div>
                ))}
              </div>
            </Card>
          </div>
        </div>
      )}
    </div>
  );
}
