"use client";

import React, { useState } from "react";
import { useTranslations } from "next-intl";
import { Search } from "lucide-react";
import { useAppContext } from "@/components/providers/app-providers";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { formatMoney } from "@/lib/money";

export default function TrackPage() {
  const t = useTranslations();
  const { settings, locale } = useAppContext();
  const [number, setNumber] = useState("");
  const [phone, setPhone] = useState("");
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [result, setResult] = useState<any | null>(null);
  const [error, setError] = useState<string | null>(null);

  const checkStatus = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setResult(null);
    const res = await fetch(
      `/api/storefront/track?number=${encodeURIComponent(number)}&phone=${encodeURIComponent(phone)}`
    );
    if (!res.ok) {
      setError(t("errors.notFound"));
      return;
    }
    setResult(await res.json());
  };

  return (
    <div className="max-w-lg mx-auto px-4 py-12 space-y-6">
      <Card className="p-6 space-y-5">
        <h1 className="text-xl font-bold text-center">{t("storefront.trackTitle")}</h1>
        <form onSubmit={checkStatus} className="space-y-3">
          <Input
            placeholder={t("storefront.trackNumber")}
            value={number}
            onChange={(e) => setNumber(e.target.value)}
            required
          />
          <Input
            placeholder={t("storefront.trackPhone")}
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            required
          />
          <Button type="submit" variant="accent" className="w-full">
            <Search className="h-4 w-4" />
            {t("storefront.trackButton")}
          </Button>
        </form>

        {error && <div className="text-sm text-red-600 text-center">{error}</div>}

        {result && (
          <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800 space-y-2 text-sm">
            <div className="flex justify-between items-center">
              <span className="font-mono font-bold">{result.number}</span>
              <Badge variant="info">{result.status}</Badge>
            </div>
            {result.type === "order" && (
              <div>
                {t("common.total")}: {formatMoney(result.total, settings.currency, settings.localization, locale)}
              </div>
            )}
            {result.type === "repair" && (
              <div>
                {t("repairs.deviceType")}: {result.device_type}
              </div>
            )}
          </div>
        )}
      </Card>
    </div>
  );
}
