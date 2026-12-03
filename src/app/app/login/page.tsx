"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { KeyRound, Lock, Moon, Sun, Globe, Store } from "lucide-react";
import { toast } from "sonner";
import { useAppContext } from "@/components/providers/app-providers";
import { pickI18n } from "@/lib/utils";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import Link from "next/link";

export default function StaffLoginPage() {
  const t = useTranslations();
  const router = useRouter();
  const { settings, locale, themeMode, toggleThemeMode, switchLanguage, setUser } =
    useAppContext();

  const [identifier, setIdentifier] = useState("");
  const [pin, setPin] = useState("");
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const brandName = pickI18n(settings.business.name, locale) || t("common.appName");
  const logo = themeMode === "dark" ? settings.business.logoDark || settings.business.logoLight : settings.business.logoLight;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    if (!/^\d{6}$/.test(pin.trim())) {
      setErrorMsg(t("auth.invalidPinFormat"));
      return;
    }

    setLoading(true);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ identifier, pin: pin.trim() }),
      });
      const data = await res.json();

      if (!res.ok || !data.ok) {
        if (data.code === "locked") {
          setErrorMsg(t("auth.lockedMessage"));
        } else if (data.code === "inactive") {
          setErrorMsg(t("auth.inactiveAccount"));
        } else if (data.code === "invalid_pin_format") {
          setErrorMsg(t("auth.invalidPinFormat"));
        } else {
          const msg =
            data.remainingAttempts !== undefined
              ? `${t("auth.invalidCredentials")} — ${t("auth.remainingAttempts", {
                  count: data.remainingAttempts,
                })}`
              : t("auth.invalidCredentials");
          setErrorMsg(msg);
        }
        return;
      }

      setUser(data.user);
      toast.success(t("dashboard.welcome", { name: data.user.name }));
      router.push("/app");
      router.refresh();
    } catch {
      setErrorMsg(t("errors.serverError"));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col items-center justify-center p-4 bg-slate-50 dark:bg-slate-950">
      <div className="w-full max-w-md space-y-4">
        <div className="flex items-center justify-between">
          <Link
            href="/"
            className="inline-flex items-center gap-2 text-sm text-slate-500 hover:text-slate-800 dark:hover:text-slate-200"
          >
            <Store className="h-4 w-4" />
            <span>{t("nav.storefront")}</span>
          </Link>
          <div className="flex items-center gap-2">
            <Button
              type="button"
              variant="ghost"
              size="icon"
              onClick={toggleThemeMode}
              title={themeMode === "dark" ? t("common.lightMode") : t("common.darkMode")}
            >
              {themeMode === "dark" ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => switchLanguage(locale === "ar" ? "en" : "ar")}
            >
              <Globe className="h-3.5 w-3.5" />
              <span>{locale === "ar" ? "English" : "العربية"}</span>
            </Button>
          </div>
        </div>

        <Card className="p-7 space-y-6">
          <div className="text-center space-y-2">
            {logo ? (
              <img src={logo} alt={brandName} className="h-14 mx-auto object-contain" />
            ) : (
              <div className="h-14 w-14 mx-auto rounded-2xl bg-[var(--oms-accent)]/10 text-[var(--oms-accent)] flex items-center justify-center">
                <Lock className="h-7 w-7" />
              </div>
            )}
            <h1 className="text-xl font-bold text-slate-900 dark:text-slate-100">
              {brandName}
            </h1>
            <p className="text-sm text-slate-500 dark:text-slate-400">
              {t("auth.loginSubtitle")}
            </p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-1.5">
              <label className="text-sm font-medium text-slate-700 dark:text-slate-300">
                {t("auth.usernameOrPhone")}
              </label>
              <Input
                value={identifier}
                onChange={(e) => setIdentifier(e.target.value)}
                placeholder="admin"
                autoComplete="username"
                required
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-sm font-medium text-slate-700 dark:text-slate-300">
                {t("auth.pin")}
              </label>
              <div className="relative">
                <Input
                  type="password"
                  inputMode="numeric"
                  maxLength={6}
                  pattern="\d{6}"
                  value={pin}
                  onChange={(e) => setPin(e.target.value.replace(/\D/g, "").slice(0, 6))}
                  placeholder="••••••"
                  className="ps-10 tracking-[0.4em] font-mono"
                  required
                />
                <KeyRound className="h-4 w-4 text-slate-400 absolute start-3 top-3" />
              </div>
            </div>

            {errorMsg && (
              <div className="rounded-xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 px-3.5 py-2.5 text-sm text-red-700 dark:text-red-300">
                {errorMsg}
              </div>
            )}

            <Button type="submit" variant="accent" className="w-full" size="lg" disabled={loading}>
              {loading ? t("common.loading") : t("auth.signIn")}
            </Button>
          </form>
        </Card>
      </div>
    </div>
  );
}
