"use client";

import React from "react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { ShoppingBag, Globe, Moon, Sun, Lock } from "lucide-react";
import { useAppContext } from "@/components/providers/app-providers";
import { useStorefrontCart } from "@/components/storefront/cart-context";
import { pickI18n } from "@/lib/utils";
import { Button } from "@/components/ui/button";

export function StorefrontShell({ children }: { children: React.ReactNode }) {
  const t = useTranslations();
  const { settings, locale, themeMode, toggleThemeMode, switchLanguage } = useAppContext();
  const { totalItems } = useStorefrontCart();

  const brandName = pickI18n(settings.business.name, locale);
  const logo = themeMode === "dark" ? settings.business.logoDark || settings.business.logoLight : settings.business.logoLight;

  return (
    <div className="min-h-screen flex flex-col bg-[var(--background)]">
      <header className="sticky top-0 z-40 border-b border-slate-200/80 dark:border-slate-800 bg-white/90 dark:bg-slate-900/90 backdrop-blur-md">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          <Link href="/" className="flex items-center gap-2.5 font-bold text-lg">
            {logo ? (
              <img src={logo} alt={brandName} className="h-9 w-9 rounded-xl object-contain" />
            ) : (
              <span className="h-9 w-9 rounded-xl bg-[var(--oms-accent)] text-white flex items-center justify-center text-sm font-bold">
                {brandName.slice(0, 2).toUpperCase()}
              </span>
            )}
            <span className="truncate">{brandName}</span>
          </Link>

          <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-600 dark:text-slate-300">
            <Link href="/" className="hover:text-[var(--oms-accent)]">{t("storefront.home")}</Link>
            <Link href="/catalog" className="hover:text-[var(--oms-accent)]">{t("storefront.catalog")}</Link>
            <Link href="/track" className="hover:text-[var(--oms-accent)]">{t("storefront.trackOrder")}</Link>
            <Link href="/about" className="hover:text-[var(--oms-accent)]">{t("storefront.about")}</Link>
            <Link href="/contact" className="hover:text-[var(--oms-accent)]">{t("storefront.contact")}</Link>
          </nav>

          <div className="flex items-center gap-2">
            <Button
              variant="ghost"
              size="sm"
              onClick={() => switchLanguage(locale === "ar" ? "en" : "ar")}
            >
              <Globe className="h-4 w-4" />
              <span className="hidden sm:inline">{locale === "ar" ? "EN" : "عربي"}</span>
            </Button>

            <Button variant="ghost" size="icon" onClick={toggleThemeMode}>
              {themeMode === "dark" ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </Button>

            <Link href="/cart">
              <Button variant="accent" size="sm" className="relative">
                <ShoppingBag className="h-4 w-4" />
                <span>{t("storefront.cart")}</span>
                {totalItems > 0 && (
                  <span className="px-1.5 py-0.5 rounded-full bg-white text-[var(--oms-accent)] text-xs font-bold">
                    {totalItems}
                  </span>
                )}
              </Button>
            </Link>

            <Link href="/app" title={t("storefront.staffPortal")}>
              <Button variant="ghost" size="icon">
                <Lock className="h-4 w-4" />
              </Button>
            </Link>
          </div>
        </div>
      </header>

      <main className="flex-1">{children}</main>

      <footer className="border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 mt-16">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-10 grid grid-cols-1 md:grid-cols-3 gap-8 text-sm">
          <div className="space-y-2">
            <div className="font-bold text-base">{brandName}</div>
            <p className="text-slate-500">{pickI18n(settings.business.tagline, locale)}</p>
            <p className="text-xs text-slate-400">{pickI18n(settings.business.address, locale)}</p>
          </div>
          <div className="space-y-2">
            <div className="font-semibold">{t("storefront.contact")}</div>
            <div className="text-slate-500">{settings.business.phone}</div>
            <div className="text-slate-500">{settings.business.email}</div>
            <div className="text-xs text-slate-400">{pickI18n(settings.business.workingHours, locale)}</div>
          </div>
          <div className="flex flex-col gap-2 text-slate-500">
            <Link href="/about" className="hover:underline">{t("storefront.about")}</Link>
            <Link href="/terms" className="hover:underline">{t("storefront.terms")}</Link>
            <Link href="/privacy" className="hover:underline">{t("storefront.privacy")}</Link>
            <Link href="/track" className="hover:underline">{t("storefront.trackOrder")}</Link>
          </div>
        </div>
        <div className="border-t border-slate-100 dark:border-slate-800 py-4 text-center text-xs text-slate-400">
          © {new Date().getFullYear()} {brandName} — {pickI18n(settings.storefront.footerText, locale)}
        </div>
      </footer>
    </div>
  );
}
