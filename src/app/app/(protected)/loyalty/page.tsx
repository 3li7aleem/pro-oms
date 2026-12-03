"use client";

import React, { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { Award } from "lucide-react";
import { PageHeader } from "@/components/ui/page-header";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";

interface LedgerEntry {
  id: string;
  points: number;
  reason: string;
  created_at: string;
  customers?: { name: string; phone: string; loyalty_points: number } | null;
}

export default function LoyaltyPage() {
  const t = useTranslations();
  const [ledger, setLedger] = useState<LedgerEntry[]>([]);

  useEffect(() => {
    fetch("/api/loyalty")
      .then((r) => r.json())
      .then((d) => setLedger(d.ledger || []));
  }, []);

  return (
    <div className="space-y-6">
      <PageHeader
        icon={<Award className="h-6 w-6" />}
        title={t("nav.loyalty")}
      />

      <Card className="p-5">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500">
                <th className="py-2.5 text-start font-medium">{t("common.date")}</th>
                <th className="py-2.5 text-start font-medium">{t("orders.customer")}</th>
                <th className="py-2.5 text-start font-medium">{t("customers.pointsAmount")}</th>
                <th className="py-2.5 text-start font-medium">{t("customers.pointsReason")}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {ledger.map((row) => (
                <tr key={row.id}>
                  <td className="py-3 text-xs text-slate-500">
                    {new Date(row.created_at).toLocaleString()}
                  </td>
                  <td className="py-3 font-medium">
                    {row.customers?.name || "—"} ({row.customers?.phone || ""})
                  </td>
                  <td className="py-3">
                    <Badge variant={row.points >= 0 ? "success" : "warning"}>
                      {row.points > 0 ? `+${row.points}` : row.points}
                    </Badge>
                  </td>
                  <td className="py-3 text-slate-600 dark:text-slate-300">{row.reason}</td>
                </tr>
              ))}
              {ledger.length === 0 && (
                <tr>
                  <td colSpan={4} className="py-8 text-center text-slate-500">{t("common.noData")}</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}
