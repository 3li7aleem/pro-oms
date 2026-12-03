"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { Plus, Minus, CheckCircle2 } from "lucide-react";
import { useAppContext } from "@/components/providers/app-providers";
import { useStorefrontCart } from "@/components/storefront/cart-context";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input, Select, Textarea } from "@/components/ui/input";
import { calculateDocumentTotals, formatMoney } from "@/lib/money";

export default function CartPage() {
  const t = useTranslations();
  const { settings, locale } = useAppContext();
  const { items, updateQty, clearCart } = useStorefrontCart();

  const [form, setForm] = useState({
    name: "",
    phone: "",
    address: "",
    notes: "",
    delivery_type: "delivery" as "delivery" | "pickup",
  });
  const [submitting, setSubmitting] = useState(false);
  const [placedOrderNumber, setPlacedOrderNumber] = useState<string | null>(null);

  const totals = calculateDocumentTotals(
    items.map((i) => ({ qty: i.qty, unitPrice: i.price })),
    0,
    settings.currency
  );
  const fmt = (n: number) => formatMoney(n, settings.currency, settings.localization, locale);

  const placeOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (items.length === 0) return;
    setSubmitting(true);
    try {
      const res = await fetch("/api/storefront/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...form,
          items: items.map((i) => ({ product_id: i.product_id, qty: i.qty })),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(t(data.errorKey || "errors.serverError"));
        return;
      }
      clearCart();
      setPlacedOrderNumber(data.number);
    } finally {
      setSubmitting(false);
    }
  };

  if (placedOrderNumber) {
    return (
      <div className="max-w-xl mx-auto px-4 py-16 text-center space-y-4">
        <CheckCircle2 className="h-14 w-14 text-emerald-600 mx-auto" />
        <h1 className="text-2xl font-bold">{t("storefront.orderPlaced", { number: placedOrderNumber })}</h1>
        <div className="flex justify-center gap-3 pt-4">
          <Link href="/track">
            <Button variant="accent">{t("storefront.trackOrder")}</Button>
          </Link>
          <Link href="/catalog">
            <Button variant="outline">{t("storefront.catalog")}</Button>
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 py-8 space-y-6">
      <h1 className="text-2xl font-bold">{t("storefront.cart")}</h1>

      {items.length === 0 ? (
        <Card className="p-10 text-center space-y-4">
          <p className="text-slate-500">{t("common.noData")}</p>
          <Link href="/catalog">
            <Button variant="accent">{t("storefront.catalog")}</Button>
          </Link>
        </Card>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <Card className="lg:col-span-7 p-5 divide-y divide-slate-100 dark:divide-slate-800">
            {items.map((it) => (
              <div key={it.product_id} className="py-3 flex items-center justify-between gap-3">
                <div>
                  <div className="font-medium text-sm">{it.name}</div>
                  <div className="text-xs text-slate-500">{fmt(it.price)}</div>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => updateQty(it.product_id, it.qty - 1)}
                    className="h-7 w-7 rounded-lg border flex items-center justify-center cursor-pointer"
                  >
                    <Minus className="h-3 w-3" />
                  </button>
                  <span className="w-6 text-center text-sm">{it.qty}</span>
                  <button
                    onClick={() => updateQty(it.product_id, it.qty + 1)}
                    className="h-7 w-7 rounded-lg border flex items-center justify-center cursor-pointer"
                  >
                    <Plus className="h-3 w-3" />
                  </button>
                </div>
                <div className="font-semibold text-sm">{fmt(it.price * it.qty)}</div>
              </div>
            ))}
          </Card>

          <Card className="lg:col-span-5 p-5 space-y-4">
            <h2 className="font-bold">{t("storefront.checkout")}</h2>
            <form onSubmit={placeOrder} className="space-y-3">
              <Input placeholder={t("customers.name")} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required />
              <Input placeholder={t("customers.phone")} value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} required />
              <Select value={form.delivery_type} onChange={(e) => setForm({ ...form, delivery_type: e.target.value as "delivery" | "pickup" })}>
                <option value="delivery">{t("storefront.delivery")}</option>
                <option value="pickup">{t("storefront.pickup")}</option>
              </Select>
              {form.delivery_type === "delivery" && (
                <Input placeholder={t("customers.address")} value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} required />
              )}
              <Textarea placeholder={t("common.notes")} value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} />

              <div className="pt-3 border-t space-y-1 text-sm">
                <div className="flex justify-between"><span>{t("common.subtotal")}</span><span>{fmt(totals.subtotal)}</span></div>
                {settings.currency.vatEnabled && (
                  <div className="flex justify-between"><span>{t("common.vat")}</span><span>{fmt(totals.vatAmount)}</span></div>
                )}
                <div className="flex justify-between font-bold text-base pt-1">
                  <span>{t("common.total")}</span>
                  <span className="text-[var(--oms-accent)]">{fmt(totals.total)}</span>
                </div>
                <div className="text-xs text-slate-500 pt-1">{t("storefront.cod")}</div>
              </div>

              <Button type="submit" variant="accent" size="lg" className="w-full" disabled={submitting}>
                {submitting ? t("common.loading") : t("storefront.placeOrder")}
              </Button>
            </form>
          </Card>
        </div>
      )}
    </div>
  );
}
