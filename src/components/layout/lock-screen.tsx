"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { Lock, KeyRound } from "lucide-react";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { useAppContext } from "@/components/providers/app-providers";

export function LockScreen({ onUnlocked }: { onUnlocked: () => void }) {
  const t = useTranslations();
  const router = useRouter();
  const { user } = useAppContext();
  const [pin, setPin] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const handleUnlock = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!/^\d{6}$/.test(pin)) {
      setError(t("auth.invalidPinFormat"));
      return;
    }
    setLoading(true);
    try {
      const res = await fetch("/api/auth/unlock", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ pin }),
      });
      if (!res.ok) {
        setError(t("auth.invalidCredentials"));
        return;
      }
      setPin("");
      onUnlocked();
      router.refresh();
    } catch {
      setError(t("errors.serverError"));
    } finally {
      setLoading(false);
    }
  };

  const handleSwitchUser = async () => {
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/app/login");
    router.refresh();
  };

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-950/80 backdrop-blur-md p-4">
      <Card className="w-full max-w-sm p-6 space-y-5">
        <div className="text-center space-y-2">
          <div className="h-12 w-12 mx-auto rounded-2xl bg-[var(--oms-accent)]/10 text-[var(--oms-accent)] flex items-center justify-center">
            <Lock className="h-6 w-6" />
          </div>
          <h2 className="text-lg font-bold">{t("auth.lockTitle")}</h2>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            {user?.name} — {t("auth.lockSubtitle")}
          </p>
        </div>

        <form onSubmit={handleUnlock} className="space-y-4">
          <div className="relative">
            <Input
              type="password"
              inputMode="numeric"
              maxLength={6}
              value={pin}
              onChange={(e) => setPin(e.target.value.replace(/\D/g, "").slice(0, 6))}
              placeholder="••••••"
              className="ps-10 tracking-[0.4em] font-mono text-center"
              autoFocus
            />
            <KeyRound className="h-4 w-4 text-slate-400 absolute start-3 top-3" />
          </div>

          {error && (
            <p className="text-xs text-red-600 dark:text-red-400 text-center">{error}</p>
          )}

          <div className="flex flex-col gap-2">
            <Button type="submit" variant="accent" disabled={loading}>
              {loading ? t("common.loading") : t("auth.unlock")}
            </Button>
            <Button type="button" variant="ghost" size="sm" onClick={handleSwitchUser}>
              {t("auth.switchUser")}
            </Button>
          </div>
        </form>
      </Card>
    </div>
  );
}
