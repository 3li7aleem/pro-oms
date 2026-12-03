"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import {
  LayoutDashboard,
  ShoppingCart,
  ClipboardList,
  FileText,
  Inbox,
  Wrench,
  Users,
  MessageSquare,
  Package,
  Award,
  BarChart3,
  Settings,
  ShieldCheck,
  Store,
  Search,
  Bell,
  Moon,
  Sun,
  Globe,
  Lock,
  LogOut,
  Menu,
  X,
  ChevronLeft,
  ChevronRight,
} from "lucide-react";
import { toast } from "sonner";
import { useAppContext } from "@/components/providers/app-providers";
import { hasPermission, type PermissionModule } from "@/types/permissions";
import { cn, pickI18n } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { LockScreen } from "@/components/layout/lock-screen";
import { GlobalSearchModal } from "@/components/layout/global-search-modal";
import { NotificationsMenu } from "@/components/layout/notifications-menu";

interface NavItem {
  href: string;
  labelKey: string;
  icon: React.ReactNode;
  module: PermissionModule;
  moduleToggle?: keyof ReturnType<typeof useAppContext>["settings"]["modules"];
}

export function AppShell({
  children,
  initialLocked,
}: {
  children: React.ReactNode;
  initialLocked: boolean;
}) {
  const t = useTranslations();
  const pathname = usePathname();
  const router = useRouter();
  const {
    settings,
    user,
    locale,
    dir,
    themeMode,
    toggleThemeMode,
    switchLanguage,
  } = useAppContext();

  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [locked, setLocked] = useState(initialLocked);
  const [searchOpen, setSearchOpen] = useState(false);

  const brandName = pickI18n(settings.business.name, locale) || t("common.appName");

  // Keyboard shortcut Ctrl+K / Cmd+K
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setSearchOpen((prev) => !prev);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  // Auto-lock after idle minutes
  useEffect(() => {
    const mins = settings.security?.autoLockMinutes || 0;
    if (!mins || locked) return;
    let timer: ReturnType<typeof setTimeout>;
    const resetTimer = () => {
      clearTimeout(timer);
      timer = setTimeout(async () => {
        await fetch("/api/auth/lock", { method: "POST" });
        setLocked(true);
      }, mins * 60_000);
    };
    resetTimer();
    const events = ["mousedown", "keydown", "touchstart"];
    events.forEach((ev) => window.addEventListener(ev, resetTimer, { passive: true }));
    return () => {
      clearTimeout(timer);
      events.forEach((ev) => window.removeEventListener(ev, resetTimer));
    };
  }, [settings.security?.autoLockMinutes, locked]);

  const handleLock = async () => {
    await fetch("/api/auth/lock", { method: "POST" });
    setLocked(true);
    toast.info(t("auth.sessionLockedToast"));
  };

  const handleLogout = async () => {
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/app/login");
    router.refresh();
  };

  const navGroups: Array<{ titleKey: string; items: NavItem[] }> = [
    {
      titleKey: "nav.salesOps",
      items: [
        { href: "/app", labelKey: "nav.dashboard", icon: <LayoutDashboard className="h-4 w-4" />, module: "dashboard" },
        { href: "/app/pos", labelKey: "nav.pos", icon: <ShoppingCart className="h-4 w-4" />, module: "pos", moduleToggle: "pos" },
        { href: "/app/orders", labelKey: "nav.orders", icon: <ClipboardList className="h-4 w-4" />, module: "orders", moduleToggle: "orders" },
        { href: "/app/quotes", labelKey: "nav.quotes", icon: <FileText className="h-4 w-4" />, module: "quotes", moduleToggle: "quotes" },
      ],
    },
    {
      titleKey: "nav.services",
      items: [
        { href: "/app/requests", labelKey: "nav.requests", icon: <Inbox className="h-4 w-4" />, module: "requests", moduleToggle: "requests" },
        { href: "/app/repairs", labelKey: "nav.repairs", icon: <Wrench className="h-4 w-4" />, module: "repairs", moduleToggle: "repairs" },
      ],
    },
    {
      titleKey: "nav.customersBiz",
      items: [
        { href: "/app/customers", labelKey: "nav.customers", icon: <Users className="h-4 w-4" />, module: "customers" },
        { href: "/app/marketing", labelKey: "nav.marketing", icon: <MessageSquare className="h-4 w-4" />, module: "marketing", moduleToggle: "marketing" },
        { href: "/app/inventory", labelKey: "nav.inventory", icon: <Package className="h-4 w-4" />, module: "inventory", moduleToggle: "inventory" },
        { href: "/app/loyalty", labelKey: "nav.loyalty", icon: <Award className="h-4 w-4" />, module: "loyalty", moduleToggle: "loyalty" },
        { href: "/app/reports", labelKey: "nav.reports", icon: <BarChart3 className="h-4 w-4" />, module: "reports" },
        { href: "/app/audit", labelKey: "nav.auditLog", icon: <ShieldCheck className="h-4 w-4" />, module: "settings" },
        { href: "/app/settings", labelKey: "nav.settings", icon: <Settings className="h-4 w-4" />, module: "settings" },
      ],
    },
  ];

  const isVisible = (item: NavItem) => {
    if (item.moduleToggle && !settings.modules[item.moduleToggle]) return false;
    return hasPermission(user, item.module, "view");
  };

  const SidebarContent = (
    <div className="flex flex-col h-full bg-[var(--oms-sidebar)] text-slate-100 select-none">
      <div className="h-16 px-4 flex items-center justify-between border-b border-white/10 shrink-0">
        {!collapsed && (
          <Link href="/app" className="font-bold text-base truncate flex items-center gap-2.5">
            {settings.business.logoDark || settings.business.logoLight ? (
              <img
                src={settings.business.logoDark || settings.business.logoLight}
                alt={brandName}
                className="h-8 w-8 rounded-lg object-contain bg-white/10 p-0.5"
              />
            ) : (
              <span className="h-8 w-8 rounded-lg bg-[var(--oms-accent)] flex items-center justify-center text-white text-sm font-bold shrink-0">
                {brandName.slice(0, 2).toUpperCase()}
              </span>
            )}
            <span className="truncate">{brandName}</span>
          </Link>
        )}
        <button
          onClick={() => setCollapsed((c) => !c)}
          className="hidden lg:flex h-8 w-8 items-center justify-center rounded-lg hover:bg-white/10 text-slate-300 cursor-pointer"
          aria-label="Toggle sidebar"
        >
          {dir === "rtl" ? (
            collapsed ? <ChevronLeft className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" />
          ) : collapsed ? (
            <ChevronRight className="h-4 w-4" />
          ) : (
            <ChevronLeft className="h-4 w-4" />
          )}
        </button>
        <button
          onClick={() => setMobileOpen(false)}
          className="lg:hidden h-8 w-8 flex items-center justify-center rounded-lg hover:bg-white/10 text-slate-300"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      <nav className="flex-1 overflow-y-auto p-3 space-y-5">
        {navGroups.map((group) => {
          const visibleItems = group.items.filter(isVisible);
          if (visibleItems.length === 0) return null;
          return (
            <div key={group.titleKey} className="space-y-1">
              {!collapsed && (
                <div className="px-3 pb-1 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                  {t(group.titleKey)}
                </div>
              )}
              {visibleItems.map((item) => {
                const active =
                  item.href === "/app"
                    ? pathname === "/app"
                    : pathname.startsWith(item.href);
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={() => setMobileOpen(false)}
                    title={collapsed ? t(item.labelKey) : undefined}
                    className={cn(
                      "flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-colors",
                      active
                        ? "bg-[var(--oms-accent)] text-white shadow-sm"
                        : "text-slate-300 hover:bg-white/10 hover:text-white",
                      collapsed && "justify-center px-2"
                    )}
                  >
                    <span className="shrink-0">{item.icon}</span>
                    {!collapsed && <span className="truncate">{t(item.labelKey)}</span>}
                  </Link>
                );
              })}
            </div>
          );
        })}
      </nav>

      <div className="p-3 border-t border-white/10 space-y-1">
        {settings.modules.storefront && (
          <Link
            href="/"
            className={cn(
              "flex items-center gap-3 px-3 py-2 rounded-xl text-sm text-slate-300 hover:bg-white/10 hover:text-white",
              collapsed && "justify-center px-2"
            )}
          >
            <Store className="h-4 w-4 shrink-0" />
            {!collapsed && <span>{t("nav.storefront")}</span>}
          </Link>
        )}
      </div>
    </div>
  );

  return (
    <div className="min-h-screen flex bg-[var(--background)]">
      {locked && <LockScreen onUnlocked={() => setLocked(false)} />}
      <GlobalSearchModal open={searchOpen} onClose={() => setSearchOpen(false)} />

      {/* Desktop Sidebar */}
      <aside
        className={cn(
          "hidden lg:block shrink-0 transition-all duration-200 no-print",
          collapsed ? "w-[72px]" : "w-64"
        )}
      >
        <div className="sticky top-0 h-screen">{SidebarContent}</div>
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div
          className="fixed inset-0 z-50 lg:hidden flex bg-slate-950/60 no-print"
          onClick={() => setMobileOpen(false)}
        >
          <div className="w-64 h-full" onClick={(e) => e.stopPropagation()}>
            {SidebarContent}
          </div>
        </div>
      )}

      {/* Main Column */}
      <div className="flex-1 flex flex-col min-w-0">
        <header className="h-16 sm:h-[72px] px-4 sm:px-6 border-b border-slate-200/80 dark:border-slate-800 glass-header sticky top-0 z-30 flex items-center justify-between gap-3 no-print">
          <div className="flex items-center gap-3">
            <button
              onClick={() => setMobileOpen(true)}
              className="lg:hidden p-2 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800"
              aria-label="Menu"
            >
              <Menu className="h-5 w-5" />
            </button>
            <button
              onClick={() => setSearchOpen(true)}
              className="flex items-center gap-2 h-9 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-xs sm:text-sm text-slate-500 hover:border-slate-300 cursor-pointer"
            >
              <Search className="h-4 w-4" />
              <span className="hidden sm:inline">{t("common.quickSearch")}</span>
            </button>
          </div>

          <div className="flex items-center gap-2">
            <Button
              variant="ghost"
              size="sm"
              onClick={() => switchLanguage(locale === "ar" ? "en" : "ar")}
              title={t("common.language")}
            >
              <Globe className="h-4 w-4" />
              <span className="hidden sm:inline">{locale === "ar" ? "EN" : "عربي"}</span>
            </Button>

            <Button
              variant="ghost"
              size="icon"
              onClick={toggleThemeMode}
              title={themeMode === "dark" ? t("common.lightMode") : t("common.darkMode")}
            >
              {themeMode === "dark" ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </Button>

            <NotificationsMenu />

            <div className="flex items-center gap-2 ps-2 border-s border-slate-200 dark:border-slate-800">
              <div className="hidden md:block text-end">
                <div className="text-xs font-semibold text-slate-800 dark:text-slate-100">
                  {user?.name}
                </div>
                <div className="text-[11px] text-slate-500 uppercase">{user?.roleName}</div>
              </div>
              <Button
                variant="ghost"
                size="icon"
                onClick={handleLock}
                title={t("nav.lockSession")}
              >
                <Lock className="h-4 w-4" />
              </Button>
              <Button
                variant="ghost"
                size="icon"
                onClick={handleLogout}
                title={t("nav.logout")}
              >
                <LogOut className="h-4 w-4 text-red-500" />
              </Button>
            </div>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 pb-24 lg:pb-6 max-w-[1600px] w-full mx-auto">
          {children}
        </main>
      </div>

      {/* Mobile Bottom Navigation Bar */}
      <nav className="lg:hidden fixed bottom-0 inset-x-0 z-30 bg-white/95 dark:bg-slate-900/95 backdrop-blur-md border-t border-slate-200 dark:border-slate-800 px-2 py-1.5 flex items-center justify-around text-[10px] font-bold no-print">
        {[
          { href: "/app", labelKey: "nav.dashboard", icon: <LayoutDashboard className="h-4 w-4" />, module: "dashboard" as PermissionModule },
          { href: "/app/pos", labelKey: "nav.pos", icon: <ShoppingCart className="h-4 w-4" />, module: "pos" as PermissionModule },
          { href: "/app/orders", labelKey: "nav.orders", icon: <ClipboardList className="h-4 w-4" />, module: "orders" as PermissionModule },
          { href: "/app/inventory", labelKey: "nav.inventory", icon: <Package className="h-4 w-4" />, module: "inventory" as PermissionModule },
        ]
          .filter((item) => hasPermission(user, item.module, "view"))
          .map((item) => {
            const active = item.href === "/app" ? pathname === "/app" : pathname.startsWith(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={cn(
                  "flex flex-col items-center gap-0.5 py-1 px-2",
                  active ? "text-[var(--oms-accent)]" : "text-slate-500"
                )}
              >
                {item.icon}
                <span className="truncate max-w-[64px]">{t(item.labelKey)}</span>
              </Link>
            );
          })}
        <button
          type="button"
          onClick={() => setMobileOpen(true)}
          className="flex flex-col items-center gap-0.5 py-1 px-2 text-slate-500 cursor-pointer"
        >
          <Menu className="h-4 w-4" />
          <span>{t("common.all")}</span>
        </button>
      </nav>
    </div>
  );
}
