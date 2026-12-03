"use client";

import React, { useState } from "react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import {
  Settings as SettingsIcon,
  Building2,
  Palette,
  Globe,
  Coins,
  FileText,
  LayoutGrid,
  Shield,
  Store,
  Bell,
  Database,
  Download,
  RefreshCw,
} from "lucide-react";
import { useAppContext } from "@/components/providers/app-providers";
import { PageHeader } from "@/components/ui/page-header";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input, Select, Textarea } from "@/components/ui/input";
import { RolesUsersTab } from "@/components/settings/roles-users-tab";
import type { AppSettings } from "@/types/settings";

type TabKey =
  | "business"
  | "theme"
  | "localization"
  | "currency"
  | "documents"
  | "modules"
  | "roles"
  | "storefront"
  | "notifications"
  | "data";

export default function SettingsPage() {
  const t = useTranslations();
  const { settings, setSettings } = useAppContext();
  const [activeTab, setActiveTab] = useState<TabKey>("business");
  const [draft, setDraft] = useState<AppSettings>(() => structuredClone(settings));
  const [saving, setSaving] = useState(false);

  const tabs: Array<{ key: TabKey; icon: React.ReactNode }> = [
    { key: "business", icon: <Building2 className="h-4 w-4" /> },
    { key: "theme", icon: <Palette className="h-4 w-4" /> },
    { key: "localization", icon: <Globe className="h-4 w-4" /> },
    { key: "currency", icon: <Coins className="h-4 w-4" /> },
    { key: "documents", icon: <FileText className="h-4 w-4" /> },
    { key: "modules", icon: <LayoutGrid className="h-4 w-4" /> },
    { key: "roles", icon: <Shield className="h-4 w-4" /> },
    { key: "storefront", icon: <Store className="h-4 w-4" /> },
    { key: "notifications", icon: <Bell className="h-4 w-4" /> },
    { key: "data", icon: <Database className="h-4 w-4" /> },
  ];

  const saveSection = async (key: keyof AppSettings) => {
    setSaving(true);
    try {
      const res = await fetch("/api/settings", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ key, value: draft[key] }),
      });
      if (!res.ok) {
        toast.error(t("errors.forbidden"));
        return;
      }
      const data = await res.json();
      setSettings(data.settings);
      setDraft(structuredClone(data.settings));
      toast.success(t("common.savedSuccess"));
    } finally {
      setSaving(false);
    }
  };

  const handleExportCsv = (entity: "products" | "customers") => {
    window.open(`/api/export?entity=${entity}`, "_blank");
  };

  const handleImportCsv = async (entity: "products" | "customers", file: File) => {
    const csv = await file.text();
    const res = await fetch("/api/import", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ entity, csv }),
    });
    if (res.ok) {
      const data = await res.json();
      toast.success(`${t("common.savedSuccess")} (${data.imported})`);
    } else {
      toast.error(t("errors.validationError"));
    }
  };

  const handleResetDemo = async () => {
    if (!confirm("Reset database to neutral demo content?")) return;
    const res = await fetch("/api/seed-reset", { method: "POST" });
    if (res.ok) {
      toast.success(t("common.savedSuccess"));
      window.location.reload();
    } else {
      toast.error(t("errors.forbidden"));
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        icon={<SettingsIcon className="h-6 w-6" />}
        title={t("settings.title")}
        subtitle={t("settings.subtitle")}
      />

      <div className="flex flex-wrap gap-2">
        {tabs.map((tab) => (
          <button
            key={tab.key}
            onClick={() => setActiveTab(tab.key)}
            className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-medium transition-colors cursor-pointer ${
              activeTab === tab.key
                ? "bg-[var(--oms-accent)] text-white shadow-sm"
                : "bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-50"
            }`}
          >
            {tab.icon}
            <span>{t(`settings.tabs.${tab.key}`)}</span>
          </button>
        ))}
      </div>

      {activeTab === "business" && (
        <Card className="p-6 space-y-5">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-1">
              <label className="text-xs font-medium">Business Name (EN)</label>
              <Input
                value={draft.business.name.en || ""}
                onChange={(e) =>
                  setDraft({
                    ...draft,
                    business: {
                      ...draft.business,
                      name: { ...draft.business.name, en: e.target.value },
                    },
                  })
                }
              />
            </div>
            <div className="space-y-1">
              <label className="text-xs font-medium">Business Name (AR)</label>
              <Input
                value={draft.business.name.ar || ""}
                onChange={(e) =>
                  setDraft({
                    ...draft,
                    business: {
                      ...draft.business,
                      name: { ...draft.business.name, ar: e.target.value },
                    },
                  })
                }
              />
            </div>
            <div className="space-y-1">
              <label className="text-xs font-medium">Tagline (EN)</label>
              <Input
                value={draft.business.tagline.en || ""}
                onChange={(e) =>
                  setDraft({
                    ...draft,
                    business: {
                      ...draft.business,
                      tagline: { ...draft.business.tagline, en: e.target.value },
                    },
                  })
                }
              />
            </div>
            <div className="space-y-1">
              <label className="text-xs font-medium">Tagline (AR)</label>
              <Input
                value={draft.business.tagline.ar || ""}
                onChange={(e) =>
                  setDraft({
                    ...draft,
                    business: {
                      ...draft.business,
                      tagline: { ...draft.business.tagline, ar: e.target.value },
                    },
                  })
                }
              />
            </div>
            <div className="space-y-1">
              <label className="text-xs font-medium">Logo Light URL</label>
              <Input
                value={draft.business.logoLight}
                onChange={(e) =>
                  setDraft({ ...draft, business: { ...draft.business, logoLight: e.target.value } })
                }
                placeholder="https://..."
              />
            </div>
            <div className="space-y-1">
              <label className="text-xs font-medium">Logo Dark URL</label>
              <Input
                value={draft.business.logoDark}
                onChange={(e) =>
                  setDraft({ ...draft, business: { ...draft.business, logoDark: e.target.value } })
                }
                placeholder="https://..."
              />
            </div>
            <div className="space-y-1">
              <label className="text-xs font-medium">Phone</label>
              <Input
                value={draft.business.phone}
                onChange={(e) =>
                  setDraft({ ...draft, business: { ...draft.business, phone: e.target.value } })
                }
              />
            </div>
            <div className="space-y-1">
              <label className="text-xs font-medium">WhatsApp Number (international digits)</label>
              <Input
                value={draft.business.whatsappNumber}
                onChange={(e) =>
                  setDraft({
                    ...draft,
                    business: { ...draft.business, whatsappNumber: e.target.value },
                  })
                }
              />
            </div>
            <div className="space-y-1">
              <label className="text-xs font-medium">Email</label>
              <Input
                value={draft.business.email}
                onChange={(e) =>
                  setDraft({ ...draft, business: { ...draft.business, email: e.target.value } })
                }
              />
            </div>
            <div className="space-y-1">
              <label className="text-xs font-medium">VAT / Tax Number</label>
              <Input
                value={draft.business.vatNumber}
                onChange={(e) =>
                  setDraft({ ...draft, business: { ...draft.business, vatNumber: e.target.value } })
                }
              />
            </div>
            <div className="space-y-1">
              <label className="text-xs font-medium">Address (EN)</label>
              <Input
                value={draft.business.address.en || ""}
                onChange={(e) =>
                  setDraft({
                    ...draft,
                    business: {
                      ...draft.business,
                      address: { ...draft.business.address, en: e.target.value },
                    },
                  })
                }
              />
            </div>
            <div className="space-y-1">
              <label className="text-xs font-medium">Address (AR)</label>
              <Input
                value={draft.business.address.ar || ""}
                onChange={(e) =>
                  setDraft({
                    ...draft,
                    business: {
                      ...draft.business,
                      address: { ...draft.business.address, ar: e.target.value },
                    },
                  })
                }
              />
            </div>
          </div>
          <div className="flex justify-end">
            <Button variant="accent" onClick={() => saveSection("business")} disabled={saving}>
              {saving ? t("common.saving") : t("common.save")}
            </Button>
          </div>
        </Card>
      )}

      {activeTab === "theme" && (
        <Card className="p-6 space-y-5">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="space-y-1">
              <label className="text-xs font-medium">Primary Color</label>
              <div className="flex gap-2">
                <input
                  type="color"
                  value={draft.theme.primaryColor}
                  onChange={(e) =>
                    setDraft({ ...draft, theme: { ...draft.theme, primaryColor: e.target.value } })
                  }
                  className="h-10 w-12 rounded-lg border cursor-pointer"
                />
                <Input
                  value={draft.theme.primaryColor}
                  onChange={(e) =>
                    setDraft({ ...draft, theme: { ...draft.theme, primaryColor: e.target.value } })
                  }
                />
              </div>
            </div>
            <div className="space-y-1">
              <label className="text-xs font-medium">Accent Color</label>
              <div className="flex gap-2">
                <input
                  type="color"
                  value={draft.theme.accentColor}
                  onChange={(e) =>
                    setDraft({ ...draft, theme: { ...draft.theme, accentColor: e.target.value } })
                  }
                  className="h-10 w-12 rounded-lg border cursor-pointer"
                />
                <Input
                  value={draft.theme.accentColor}
                  onChange={(e) =>
                    setDraft({ ...draft, theme: { ...draft.theme, accentColor: e.target.value } })
                  }
                />
              </div>
            </div>
            <div className="space-y-1">
              <label className="text-xs font-medium">Sidebar Color</label>
              <div className="flex gap-2">
                <input
                  type="color"
                  value={draft.theme.sidebarColor}
                  onChange={(e) =>
                    setDraft({ ...draft, theme: { ...draft.theme, sidebarColor: e.target.value } })
                  }
                  className="h-10 w-12 rounded-lg border cursor-pointer"
                />
                <Input
                  value={draft.theme.sidebarColor}
                  onChange={(e) =>
                    setDraft({ ...draft, theme: { ...draft.theme, sidebarColor: e.target.value } })
                  }
                />
              </div>
            </div>
            <div className="space-y-1">
              <label className="text-xs font-medium">Default Mode</label>
              <Select
                value={draft.theme.defaultMode}
                onChange={(e) =>
                  setDraft({
                    ...draft,
                    theme: { ...draft.theme, defaultMode: e.target.value as "light" | "dark" },
                  })
                }
              >
                <option value="light">Light</option>
                <option value="dark">Dark</option>
              </Select>
            </div>
          </div>

          {/* Live Preview Strip */}
          <div className="p-4 rounded-2xl border border-slate-200 dark:border-slate-800 flex items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <div
                className="h-10 w-10 rounded-xl"
                style={{ backgroundColor: draft.theme.sidebarColor }}
              />
              <div>
                <div className="text-sm font-semibold">Live Theme Preview</div>
                <div className="text-xs text-slate-500">Sidebar, primary & accent colors</div>
              </div>
            </div>
            <button
              type="button"
              className="px-4 py-2 rounded-xl text-white text-sm font-medium"
              style={{ backgroundColor: draft.theme.accentColor }}
            >
              Accent Button
            </button>
          </div>

          <div className="flex justify-end">
            <Button variant="accent" onClick={() => saveSection("theme")} disabled={saving}>
              {saving ? t("common.saving") : t("common.save")}
            </Button>
          </div>
        </Card>
      )}

      {activeTab === "localization" && (
        <Card className="p-6 space-y-5">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="space-y-1">
              <label className="text-xs font-medium">Default Language</label>
              <Select
                value={draft.localization.defaultLanguage}
                onChange={(e) =>
                  setDraft({
                    ...draft,
                    localization: { ...draft.localization, defaultLanguage: e.target.value },
                  })
                }
              >
                <option value="ar">العربية (ar)</option>
                <option value="en">English (en)</option>
              </Select>
            </div>
            <div className="space-y-1">
              <label className="text-xs font-medium">Timezone</label>
              <Input
                value={draft.localization.timezone}
                onChange={(e) =>
                  setDraft({
                    ...draft,
                    localization: { ...draft.localization, timezone: e.target.value },
                  })
                }
              />
            </div>
            <div className="space-y-1">
              <label className="text-xs font-medium">Number System</label>
              <Select
                value={draft.localization.numberSystem}
                onChange={(e) =>
                  setDraft({
                    ...draft,
                    localization: {
                      ...draft.localization,
                      numberSystem: e.target.value as "latn" | "arab",
                    },
                  })
                }
              >
                <option value="latn">Western (0-9)</option>
                <option value="arab">Arabic-Indic (٠-٩)</option>
              </Select>
            </div>
          </div>
          <div className="flex justify-end">
            <Button variant="accent" onClick={() => saveSection("localization")} disabled={saving}>
              {saving ? t("common.saving") : t("common.save")}
            </Button>
          </div>
        </Card>
      )}

      {activeTab === "currency" && (
        <Card className="p-6 space-y-5">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="space-y-1">
              <label className="text-xs font-medium">Currency Code</label>
              <Input
                value={draft.currency.code}
                onChange={(e) =>
                  setDraft({ ...draft, currency: { ...draft.currency, code: e.target.value } })
                }
              />
            </div>
            <div className="space-y-1">
              <label className="text-xs font-medium">Symbol</label>
              <Input
                value={draft.currency.symbol}
                onChange={(e) =>
                  setDraft({ ...draft, currency: { ...draft.currency, symbol: e.target.value } })
                }
              />
            </div>
            <div className="space-y-1">
              <label className="text-xs font-medium">Decimals</label>
              <Select
                value={String(draft.currency.decimals)}
                onChange={(e) =>
                  setDraft({
                    ...draft,
                    currency: {
                      ...draft.currency,
                      decimals: Number(e.target.value) as 0 | 2 | 3,
                    },
                  })
                }
              >
                <option value="0">0</option>
                <option value="2">2 (USD/EUR/SAR)</option>
                <option value="3">3 (BHD/KWD/OMR)</option>
              </Select>
            </div>
            <div className="space-y-1">
              <label className="text-xs font-medium">Symbol Position</label>
              <Select
                value={draft.currency.symbolPosition}
                onChange={(e) =>
                  setDraft({
                    ...draft,
                    currency: {
                      ...draft.currency,
                      symbolPosition: e.target.value as "before" | "after",
                    },
                  })
                }
              >
                <option value="before">Before ($ 10.00)</option>
                <option value="after">After (10.000 BD)</option>
              </Select>
            </div>
            <div className="space-y-1">
              <label className="text-xs font-medium">Default VAT (%)</label>
              <Input
                type="number"
                step="0.01"
                value={draft.currency.vatPercent}
                onChange={(e) =>
                  setDraft({
                    ...draft,
                    currency: { ...draft.currency, vatPercent: Number(e.target.value) },
                  })
                }
              />
            </div>
            <div className="flex items-center gap-4 pt-6">
              <label className="flex items-center gap-2 text-sm cursor-pointer">
                <input
                  type="checkbox"
                  checked={draft.currency.vatEnabled}
                  onChange={(e) =>
                    setDraft({
                      ...draft,
                      currency: { ...draft.currency, vatEnabled: e.target.checked },
                    })
                  }
                  className="h-4 w-4 accent-[var(--oms-accent)]"
                />
                <span>VAT Enabled</span>
              </label>
              <label className="flex items-center gap-2 text-sm cursor-pointer">
                <input
                  type="checkbox"
                  checked={draft.currency.pricesIncludeVat}
                  onChange={(e) =>
                    setDraft({
                      ...draft,
                      currency: { ...draft.currency, pricesIncludeVat: e.target.checked },
                    })
                  }
                  className="h-4 w-4 accent-[var(--oms-accent)]"
                />
                <span>Prices Include VAT</span>
              </label>
            </div>
          </div>
          <div className="flex justify-end">
            <Button variant="accent" onClick={() => saveSection("currency")} disabled={saving}>
              {saving ? t("common.saving") : t("common.save")}
            </Button>
          </div>
        </Card>
      )}

      {activeTab === "documents" && (
        <Card className="p-6 space-y-5">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="space-y-1">
              <label className="text-xs font-medium">Order Prefix</label>
              <Input
                value={draft.documents.orderPrefix}
                onChange={(e) =>
                  setDraft({
                    ...draft,
                    documents: { ...draft.documents, orderPrefix: e.target.value },
                  })
                }
              />
            </div>
            <div className="space-y-1">
              <label className="text-xs font-medium">Quote Prefix</label>
              <Input
                value={draft.documents.quotePrefix}
                onChange={(e) =>
                  setDraft({
                    ...draft,
                    documents: { ...draft.documents, quotePrefix: e.target.value },
                  })
                }
              />
            </div>
            <div className="space-y-1">
              <label className="text-xs font-medium">Repair Prefix</label>
              <Input
                value={draft.documents.repairPrefix}
                onChange={(e) =>
                  setDraft({
                    ...draft,
                    documents: { ...draft.documents, repairPrefix: e.target.value },
                  })
                }
              />
            </div>
            <div className="space-y-1">
              <label className="text-xs font-medium">Quote Validity (Days)</label>
              <Input
                type="number"
                value={draft.documents.quoteValidityDays}
                onChange={(e) =>
                  setDraft({
                    ...draft,
                    documents: { ...draft.documents, quoteValidityDays: Number(e.target.value) },
                  })
                }
              />
            </div>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-1">
              <label className="text-xs font-medium">Receipt Footer (EN)</label>
              <Textarea
                value={draft.documents.receiptFooter.en || ""}
                onChange={(e) =>
                  setDraft({
                    ...draft,
                    documents: {
                      ...draft.documents,
                      receiptFooter: { ...draft.documents.receiptFooter, en: e.target.value },
                    },
                  })
                }
              />
            </div>
            <div className="space-y-1">
              <label className="text-xs font-medium">Receipt Footer (AR)</label>
              <Textarea
                value={draft.documents.receiptFooter.ar || ""}
                onChange={(e) =>
                  setDraft({
                    ...draft,
                    documents: {
                      ...draft.documents,
                      receiptFooter: { ...draft.documents.receiptFooter, ar: e.target.value },
                    },
                  })
                }
              />
            </div>
          </div>
          <div className="flex justify-end">
            <Button variant="accent" onClick={() => saveSection("documents")} disabled={saving}>
              {saving ? t("common.saving") : t("common.save")}
            </Button>
          </div>
        </Card>
      )}

      {activeTab === "modules" && (
        <Card className="p-6 space-y-5">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            {(Object.keys(draft.modules) as Array<keyof AppSettings["modules"]>).map((modKey) => (
              <label
                key={modKey}
                className="flex items-center justify-between p-4 rounded-xl border border-slate-200 dark:border-slate-800 cursor-pointer"
              >
                <span className="font-medium capitalize">{modKey}</span>
                <input
                  type="checkbox"
                  checked={draft.modules[modKey]}
                  onChange={(e) =>
                    setDraft({
                      ...draft,
                      modules: { ...draft.modules, [modKey]: e.target.checked },
                    })
                  }
                  className="h-4 w-4 accent-[var(--oms-accent)]"
                />
              </label>
            ))}
          </div>
          <div className="flex justify-end">
            <Button variant="accent" onClick={() => saveSection("modules")} disabled={saving}>
              {saving ? t("common.saving") : t("common.save")}
            </Button>
          </div>
        </Card>
      )}

      {activeTab === "roles" && <RolesUsersTab />}

      {activeTab === "storefront" && (
        <Card className="p-6 space-y-5">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-1">
              <label className="text-xs font-medium">Hero Title (EN)</label>
              <Input
                value={draft.storefront.heroTitle.en || ""}
                onChange={(e) =>
                  setDraft({
                    ...draft,
                    storefront: {
                      ...draft.storefront,
                      heroTitle: { ...draft.storefront.heroTitle, en: e.target.value },
                    },
                  })
                }
              />
            </div>
            <div className="space-y-1">
              <label className="text-xs font-medium">Hero Title (AR)</label>
              <Input
                value={draft.storefront.heroTitle.ar || ""}
                onChange={(e) =>
                  setDraft({
                    ...draft,
                    storefront: {
                      ...draft.storefront,
                      heroTitle: { ...draft.storefront.heroTitle, ar: e.target.value },
                    },
                  })
                }
              />
            </div>
            <div className="space-y-1">
              <label className="text-xs font-medium">Hero Subtitle (EN)</label>
              <Input
                value={draft.storefront.heroSubtitle.en || ""}
                onChange={(e) =>
                  setDraft({
                    ...draft,
                    storefront: {
                      ...draft.storefront,
                      heroSubtitle: { ...draft.storefront.heroSubtitle, en: e.target.value },
                    },
                  })
                }
              />
            </div>
            <div className="space-y-1">
              <label className="text-xs font-medium">Hero Subtitle (AR)</label>
              <Input
                value={draft.storefront.heroSubtitle.ar || ""}
                onChange={(e) =>
                  setDraft({
                    ...draft,
                    storefront: {
                      ...draft.storefront,
                      heroSubtitle: { ...draft.storefront.heroSubtitle, ar: e.target.value },
                    },
                  })
                }
              />
            </div>
            <div className="space-y-1 md:col-span-2">
              <label className="text-xs font-medium">Hero Image URL</label>
              <Input
                value={draft.storefront.heroImage || ""}
                onChange={(e) =>
                  setDraft({
                    ...draft,
                    storefront: { ...draft.storefront, heroImage: e.target.value },
                  })
                }
                placeholder="https://..."
              />
            </div>
            <div className="space-y-1">
              <label className="text-xs font-medium">Footer Text (EN)</label>
              <Input
                value={draft.storefront.footerText.en || ""}
                onChange={(e) =>
                  setDraft({
                    ...draft,
                    storefront: {
                      ...draft.storefront,
                      footerText: { ...draft.storefront.footerText, en: e.target.value },
                    },
                  })
                }
              />
            </div>
            <div className="space-y-1">
              <label className="text-xs font-medium">Footer Text (AR)</label>
              <Input
                value={draft.storefront.footerText.ar || ""}
                onChange={(e) =>
                  setDraft({
                    ...draft,
                    storefront: {
                      ...draft.storefront,
                      footerText: { ...draft.storefront.footerText, ar: e.target.value },
                    },
                  })
                }
              />
            </div>
            <div className="space-y-1">
              <label className="text-xs font-medium">About Us (EN)</label>
              <Textarea
                value={draft.storefront.aboutText.en || ""}
                onChange={(e) =>
                  setDraft({
                    ...draft,
                    storefront: {
                      ...draft.storefront,
                      aboutText: { ...draft.storefront.aboutText, en: e.target.value },
                    },
                  })
                }
              />
            </div>
            <div className="space-y-1">
              <label className="text-xs font-medium">About Us (AR)</label>
              <Textarea
                value={draft.storefront.aboutText.ar || ""}
                onChange={(e) =>
                  setDraft({
                    ...draft,
                    storefront: {
                      ...draft.storefront,
                      aboutText: { ...draft.storefront.aboutText, ar: e.target.value },
                    },
                  })
                }
              />
            </div>
          </div>
          <div className="flex items-center gap-6">
            <label className="flex items-center gap-2 text-sm cursor-pointer">
              <input
                type="checkbox"
                checked={draft.storefront.enableOnlineOrdering}
                onChange={(e) =>
                  setDraft({
                    ...draft,
                    storefront: { ...draft.storefront, enableOnlineOrdering: e.target.checked },
                  })
                }
                className="h-4 w-4 accent-[var(--oms-accent)]"
              />
              <span>Enable Online Ordering</span>
            </label>
            <label className="flex items-center gap-2 text-sm cursor-pointer">
              <input
                type="checkbox"
                checked={draft.storefront.enableRequestProduct}
                onChange={(e) =>
                  setDraft({
                    ...draft,
                    storefront: { ...draft.storefront, enableRequestProduct: e.target.checked },
                  })
                }
                className="h-4 w-4 accent-[var(--oms-accent)]"
              />
              <span>Enable Request Product Form</span>
            </label>
          </div>
          <div className="flex justify-end">
            <Button variant="accent" onClick={() => saveSection("storefront")} disabled={saving}>
              {saving ? t("common.saving") : t("common.save")}
            </Button>
          </div>
        </Card>
      )}

      {activeTab === "notifications" && (
        <Card className="p-6 space-y-5">
          <div className="space-y-3">
            {(
              Object.keys(draft.notifications) as Array<keyof AppSettings["notifications"]>
            ).map((ev) => (
              <div
                key={ev}
                className="flex flex-wrap items-center justify-between gap-3 p-3 rounded-xl border border-slate-200 dark:border-slate-800"
              >
                <span className="text-sm font-medium">{ev}</span>
                <div className="flex items-center gap-3">
                  {["admin", "manager", "seller", "technician"].map((r) => {
                    const checked = draft.notifications[ev]?.includes(r);
                    return (
                      <label key={r} className="flex items-center gap-1.5 text-xs cursor-pointer">
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={(e) => {
                            const list = new Set(draft.notifications[ev] || []);
                            if (e.target.checked) list.add(r);
                            else list.delete(r);
                            setDraft({
                              ...draft,
                              notifications: { ...draft.notifications, [ev]: Array.from(list) },
                            });
                          }}
                          className="h-4 w-4 accent-[var(--oms-accent)]"
                        />
                        <span>{r}</span>
                      </label>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
          <div className="flex justify-end">
            <Button variant="accent" onClick={() => saveSection("notifications")} disabled={saving}>
              {saving ? t("common.saving") : t("common.save")}
            </Button>
          </div>
        </Card>
      )}

      {activeTab === "data" && (
        <Card className="p-6 space-y-5">
          <div className="p-4 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-900 text-xs text-amber-800 dark:text-amber-300">
            Backup Reminder: Export your Products and Customers CSVs regularly, and enable automatic backups in Supabase Dashboard.
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Button variant="outline" onClick={() => handleExportCsv("products")}>
              <Download className="h-4 w-4" />
              Export Products CSV
            </Button>
            <Button variant="outline" onClick={() => handleExportCsv("customers")}>
              <Download className="h-4 w-4" />
              Export Customers CSV
            </Button>

            <label className="flex items-center justify-center gap-2 h-10 px-4 rounded-xl border border-dashed border-slate-300 dark:border-slate-700 text-sm font-medium cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800">
              <span>Import Products CSV</span>
              <input
                type="file"
                accept=".csv,text/csv"
                className="hidden"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) handleImportCsv("products", f);
                }}
              />
            </label>

            <label className="flex items-center justify-center gap-2 h-10 px-4 rounded-xl border border-dashed border-slate-300 dark:border-slate-700 text-sm font-medium cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800">
              <span>Import Customers CSV</span>
              <input
                type="file"
                accept=".csv,text/csv"
                className="hidden"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) handleImportCsv("customers", f);
                }}
              />
            </label>
          </div>

          {process.env.NODE_ENV !== "production" && (
            <div className="pt-4 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between">
              <p className="text-xs text-slate-500">
                Development only: reset sample store data
              </p>
              <Button variant="danger" size="sm" onClick={handleResetDemo}>
                <RefreshCw className="h-4 w-4" />
                {t("settings.resetDemo")}
              </Button>
            </div>
          )}
        </Card>
      )}
    </div>
  );
}
