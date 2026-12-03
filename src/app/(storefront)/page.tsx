"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { ArrowRight, ShieldCheck, Truck, Wrench, ShoppingBag } from "lucide-react";
import { useAppContext } from "@/components/providers/app-providers";
import { useStorefrontCart } from "@/components/storefront/cart-context";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { formatMoney } from "@/lib/money";
import { pickI18n } from "@/lib/utils";
import { toast } from "sonner";

export default function StorefrontHomePage() {
  const t = useTranslations();
  const { settings, locale } = useAppContext();
  const { addItem } = useStorefrontCart();
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [categories, setCategories] = useState<any[]>([]);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [products, setProducts] = useState<any[]>([]);

  useEffect(() => {
    fetch("/api/storefront/catalog")
      .then((r) => r.json())
      .then((d) => {
        setCategories(d.categories || []);
        setProducts((d.products || []).slice(0, 8));
      });
  }, []);

  const fmt = (n: number) => formatMoney(n, settings.currency, settings.localization, locale);

  return (
    <div className="space-y-14 pb-12">
      {/* Hero */}
      <section className="bg-gradient-to-br from-[#0B132B] via-[var(--oms-primary)] to-slate-900 text-white py-16 sm:py-20 px-4 sm:px-6">
        <div className="max-w-7xl mx-auto grid grid-cols-1 lg:grid-cols-2 gap-8 items-center">
          <div className="space-y-5">
            <h1 className="text-3xl sm:text-5xl font-bold leading-tight">
              {pickI18n(settings.storefront.heroTitle, locale)}
            </h1>
            <p className="text-base sm:text-lg text-slate-200 max-w-xl">
              {pickI18n(settings.storefront.heroSubtitle, locale)}
            </p>
            <div className="flex flex-wrap gap-3">
              <Link href="/catalog">
                <Button variant="accent" size="lg">
                  {pickI18n(settings.storefront.heroCta, locale) || t("storefront.catalog")}
                  <ArrowRight className="h-4 w-4" />
                </Button>
              </Link>
              <Link href="/track">
                <Button variant="outline" size="lg" className="bg-white/10 border-white/20 text-white hover:bg-white/20">
                  {t("storefront.trackOrder")}
                </Button>
              </Link>
            </div>
          </div>
          {settings.storefront.heroImage && (
            <img
              src={settings.storefront.heroImage}
              alt={pickI18n(settings.business.name, locale)}
              className="rounded-2xl shadow-2xl max-h-80 w-full object-cover"
            />
          )}
        </div>
      </section>

      {/* Why Us Strip */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 grid grid-cols-1 md:grid-cols-3 gap-4">
        <Card className="p-5 flex items-center gap-4">
          <div className="h-11 w-11 rounded-2xl bg-[var(--oms-accent)]/10 text-[var(--oms-accent)] flex items-center justify-center shrink-0">
            <ShieldCheck className="h-6 w-6" />
          </div>
          <div>
            <div className="font-semibold text-sm">{pickI18n(settings.business.name, locale)}</div>
            <div className="text-xs text-slate-500">{pickI18n(settings.business.tagline, locale)}</div>
          </div>
        </Card>
        <Card className="p-5 flex items-center gap-4">
          <div className="h-11 w-11 rounded-2xl bg-emerald-500/10 text-emerald-600 flex items-center justify-center shrink-0">
            <Truck className="h-6 w-6" />
          </div>
          <div>
            <div className="font-semibold text-sm">{t("storefront.delivery")} / {t("storefront.pickup")}</div>
            <div className="text-xs text-slate-500">{t("storefront.cod")}</div>
          </div>
        </Card>
        <Card className="p-5 flex items-center gap-4">
          <div className="h-11 w-11 rounded-2xl bg-amber-500/10 text-amber-600 flex items-center justify-center shrink-0">
            <Wrench className="h-6 w-6" />
          </div>
          <div>
            <div className="font-semibold text-sm">{t("storefront.trackOrder")}</div>
            <div className="text-xs text-slate-500">{settings.business.phone}</div>
          </div>
        </Card>
      </section>

      {/* Featured Categories */}
      {categories.length > 0 && (
        <section className="max-w-7xl mx-auto px-4 sm:px-6 space-y-5">
          <h2 className="text-xl font-bold">{t("storefront.featuredCategories")}</h2>
          <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-6 gap-3">
            {categories.map((c) => (
              <Link key={c.id} href={`/catalog?categoryId=${c.id}`}>
                <Card className="p-4 text-center hover:border-[var(--oms-accent)] transition-colors">
                  <div className="font-semibold text-sm">{pickI18n(c.name_i18n, locale)}</div>
                </Card>
              </Link>
            ))}
          </div>
        </section>
      )}

      {/* Featured Products */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 space-y-5">
        <div className="flex items-center justify-between">
          <h2 className="text-xl font-bold">{t("storefront.featuredProducts")}</h2>
          <Link href="/catalog" className="text-sm text-[var(--oms-accent)] hover:underline">
            {t("storefront.catalog")}
          </Link>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
          {products.map((p) => {
            const name = pickI18n(p.name_i18n, locale);
            const inStock = !p.track_stock || Number(p.stock_qty) > 0;
            return (
              <Card key={p.id} className="p-4 flex flex-col justify-between space-y-3">
                <div className="space-y-2">
                  <div className="h-40 rounded-xl bg-slate-100 dark:bg-slate-800 flex items-center justify-center overflow-hidden">
                    {p.images?.[0] ? (
                      <img src={p.images[0]} alt={name} className="h-full w-full object-cover" />
                    ) : (
                      <ShoppingBag className="h-10 w-10 text-slate-300" />
                    )}
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-mono text-slate-400">{p.sku}</span>
                    <Badge variant={inStock ? "success" : "danger"}>
                      {inStock ? t("storefront.inStock") : t("storefront.outOfStock")}
                    </Badge>
                  </div>
                  <h3 className="font-semibold text-sm line-clamp-2">{name}</h3>
                </div>
                <div className="flex items-center justify-between pt-2 border-t border-slate-100 dark:border-slate-800">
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
              </Card>
            );
          })}
        </div>
      </section>
    </div>
  );
}
