"use client";

import React, { createContext, useContext, useEffect, useState } from "react";
import { NextIntlClientProvider } from "next-intl";
import { Toaster } from "sonner";
import type { AppSettings } from "@/types/settings";
import type { SessionUser } from "@/types/permissions";

interface AppContextValue {
  settings: AppSettings;
  setSettings: React.Dispatch<React.SetStateAction<AppSettings>>;
  user: SessionUser | null;
  setUser: React.Dispatch<React.SetStateAction<SessionUser | null>>;
  locale: string;
  dir: "rtl" | "ltr";
  themeMode: "light" | "dark";
  toggleThemeMode: () => void;
  switchLanguage: (newLocale: string) => Promise<void>;
}

const AppContext = createContext<AppContextValue | null>(null);

export function useAppContext() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error("useAppContext must be used inside AppProviders");
  return ctx;
}

export function AppProviders({
  children,
  initialSettings,
  initialUser,
  locale,
  dir,
  messages,
}: {
  children: React.ReactNode;
  initialSettings: AppSettings;
  initialUser: SessionUser | null;
  locale: string;
  dir: "rtl" | "ltr";
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  messages: Record<string, any>;
}) {
  const [settings, setSettings] = useState<AppSettings>(initialSettings);
  const [user, setUser] = useState<SessionUser | null>(initialUser);
  const [themeMode, setThemeMode] = useState<"light" | "dark">(
    initialSettings.theme.defaultMode || "light"
  );

  useEffect(() => {
    const stored = typeof window !== "undefined" ? localStorage.getItem("oms_theme_mode") : null;
    if (stored === "dark" || stored === "light") {
      setThemeMode(stored);
    }
  }, []);

  useEffect(() => {
    const root = document.documentElement;
    if (themeMode === "dark") {
      root.classList.add("dark");
    } else {
      root.classList.remove("dark");
    }
    root.style.setProperty("--oms-primary", settings.theme.primaryColor);
    root.style.setProperty("--oms-accent", settings.theme.accentColor);
    root.style.setProperty("--oms-bg", settings.theme.backgroundColor);
    root.style.setProperty("--oms-sidebar", settings.theme.sidebarColor);
    root.style.setProperty("--oms-radius", settings.theme.borderRadius);
  }, [themeMode, settings.theme]);

  const toggleThemeMode = () => {
    const next = themeMode === "light" ? "dark" : "light";
    setThemeMode(next);
    if (typeof window !== "undefined") {
      localStorage.setItem("oms_theme_mode", next);
    }
  };

  const switchLanguage = async (newLocale: string) => {
    await fetch("/api/locale", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ locale: newLocale }),
    });
    window.location.reload();
  };

  return (
    <NextIntlClientProvider locale={locale} messages={messages} timeZone={settings.localization.timezone || "UTC"}>
      <AppContext.Provider
        value={{
          settings,
          setSettings,
          user,
          setUser,
          locale,
          dir,
          themeMode,
          toggleThemeMode,
          switchLanguage,
        }}
      >
        {children}
        <Toaster position={dir === "rtl" ? "top-left" : "top-right"} richColors closeButton />
      </AppContext.Provider>
    </NextIntlClientProvider>
  );
}
