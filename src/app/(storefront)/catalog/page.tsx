"use client";

import React, { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { Search, ShoppingBag, MessageSquarePlus } from "lucide-react";
import { toast } from "sonner";
import { useAppContext } from "@/components/providers/app-providers";
import { useStorefrontCart } from "@/components/storefront/cart-context";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input, Textarea } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Modal } from "@/components/ui/modal";
import { formatMoney } from "@/lib/money";
import { pickI18n } from "@/lib/utils";

export default function CatalogPage() {
  const t = useTranslations();
  const { settings, locale } = useAppContext();
  const { addItem } = useStorefrontCart();

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [categories, setCategories] = useState<any[]>([]);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [products, setProducts] = useState<any[]>([]);
  const [q, setQ] = useState("");
  const [categoryId, setCategoryId] = useState("");
  const [inStockOnly, setInStockOnly] = useState(false);

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [requestProd, setRequestProd] = useState<any | null>(null);
  const [reqForm, setReqForm] = useState({ name: "", phone: "", qty: 1, notes: "" });

  useEffect(() => {
    const params = new URLSearchParams();
    if (q) params.set("q", q);
    if (categoryId) params.set("categoryId", categoryId);
    if (inStockOnly) params.set("inStock", "1");

    fetch(`/api/storefront/catalog?${params.toString()}`)
      .then((r) => r.json())
      .then((d) => {
        setCategories(d.categories || []);
        setProducts(d.products || []);
      });
  }, [q, categoryId, inStockOnly]);

  const fmt = (n: number) => formatMoney(n, settings.currency, settings.localization, locale);

  const submitRequest = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!requestProd) return;
    const res = await fetch("/api/storefront/request", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: reqForm.name,
        phone: reqForm.phone,
        itemName: pickI18n(requestProd.name_i18n, locale),
        sku: requestProd.sku,
        qty: Number(reqForm.qty) || 1,
        notes: reqForm.notes,
      }),
    });
    if (res.ok) {
      toast.success(t("common.savedSuccess"));
      setRequestProd(null);
      setReqForm({ name: "", phone: "", qty: 1, notes: "" });
    } else {
      toast.error(t("errors.validationError"));
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="text-2xl font-bold">{t("storefront.catalog")}</h1>
        <div className="flex flex-wrap items-center gap-3">
          <div className="relative w-64">
            <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder={t("common.search")} className="ps-9" />
            <Search className="h-4 w-4 text-slate-400 absolute start-3 top-3" />
          </div>
          <label className="flex items-center gap-2 text-sm cursor-pointer">
            <input type="checkbox" checked={inStockOnly} onChange={(e) => setInStockOnly(e.target.checked)} />
            <span>{t("storefront.inStock")}</span>
          </label>
        </div>
      </div>

      <div className="flex flex-wrap gap-2">
        <Button size="sm" variant={categoryId === "" ? "accent" : "outline"} onClick={() => setCategoryId("")}>
          {t("common.all")}
        </Button>
        {categories.map((c) => (
          <Button
            key={c.id}
            size="sm"
            variant={categoryId === c.id ? "accent" : "outline"}
            onClick={() => setCategoryId(c.id)}
          >
            {pickI18n(c.name_i18n, locale)}
          </Button>
        ))}
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
        {products.map((p) => {
          const name = pickI18n(p.name_i18n, locale);
          const inStock = !p.track_stock || Number(p.stock_qty) > 0;
          return (
            <Card key={p.id} className="p-4 flex flex-col justify-between space-y-3">
              <div className="space-y-2">
                <div className="h-44 rounded-xl bg-slate-100 dark:bg-slate-800 flex items-center justify-center overflow-hidden">
                  {p.images?.[0] ? (
                    <img src={p.images[0]} alt={name} className="h-full w-full object-cover" />
                  ) : (
                    <ShoppingBag className="h-10 w-10 text-slate-300" />
                  )}
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-xs font-mono text-slate-400">{p.sku}</span>
                  <Badge variant={inStock ? "success" : "danger"}>
                    {inStock ? t("storefront.inStock") : t("storefront.outOfStock")}
                  </Badge>
                </div>
                <h3 className="font-semibold text-sm">{name}</h3>
                <p className="text-xs text-slate-500 line-clamp-2">{pickI18n(p.description_i18n, locale)}</p>
              </div>
              <div className="space-y-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-[var(--oms-accent)]">{fmt(p.price)}</span>
                  {settings.storefront.enableOnlineOrdering && inStock && (
                    <Button
                      size="sm"
                      variant="accent"
                      onClick={() => {
                        addItem({ product_id: p.id, name, price: Number(p.price), image: p.images?.[0] });
                        toast.success(t("common.savedSuccess"));
                      }}
                    >
                      {t("storefront.addToCart")}
                    </Button>
                  )}
                </div>
                {settings.storefront.enableRequestProduct && (
                  <Button
                    size="sm"
                    variant="ghost"
                    className="w-full text-xs"
                    onClick={() => setRequestProd(p)}
                  >
                    <MessageSquarePlus className="h-3.5 w-3.5" />
                    {t("storefront.requestProduct")}
                  </Button>
                )}
              </div>
            </Card>
          );
        })}
      </div>

      <Modal
        open={Boolean(requestProd)}
        onClose={() => setRequestProd(null)}
        title={t("storefront.requestProduct")}
        size="sm"
      >
        <form onSubmit={submitRequest} className="space-y-3">
          <div className="text-sm font-semibold">
            {requestProd ? pickI18n(requestProd.name_i18n, locale) : ""}
          </div>
          <Input placeholder={t("customers.name")} value={reqForm.name} onChange={(e) => setReqForm({ ...reqForm, name: e.target.value })} required />
          <Input placeholder={t("customers.phone")} value={reqForm.phone} onChange={(e) => setReqForm({ ...reqForm, phone: e.target.value })} required />
          <Input type="number" min="1" placeholder={t("requests.qty")} value={reqForm.qty} onChange={(e) => setReqForm({ ...reqForm, qty: Number(e.target.value) })} />
          <Textarea placeholder={t("common.notes")} value={reqForm.notes} onChange={(e) => setReqForm({ ...reqForm, notes: e.target.value })} />
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setRequestProd(null)}>{t("common.cancel")}</Button>
            <Button type="submit" variant="accent">{t("common.confirm")}</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
