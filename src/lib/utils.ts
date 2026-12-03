import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";
import type { I18nText } from "@/types/settings";
import type { SessionUser } from "@/types/permissions";
import { canViewCost, canViewProfit } from "@/types/permissions";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function pickI18n(
  text: I18nText | string | null | undefined,
  locale: string,
  fallbackLocale = "en"
): string {
  if (!text) return "";
  if (typeof text === "string") return text;
  if (text[locale] && text[locale].trim()) return text[locale];
  if (text[fallbackLocale] && text[fallbackLocale].trim()) return text[fallbackLocale];
  const firstNonEmpty = Object.values(text).find((v) => typeof v === "string" && v.trim());
  return firstNonEmpty || "";
}

const COST_KEYS = new Set(["cost", "cost_snapshot", "total_cost", "unit_cost"]);
const PROFIT_KEYS = new Set(["profit", "net_profit", "margin", "margin_percent", "gross_profit"]);

/**
 * Recursively strips cost and/or profit fields from any object or array
 * when the current user lacks view_cost or view_profit permissions.
 */
export function sanitizeForUser<T>(data: T, user: Pick<SessionUser, "roleName" | "permissions"> | null): T {
  const allowCost = canViewCost(user);
  const allowProfit = canViewProfit(user);
  if (allowCost && allowProfit) return data;

  const walk = (val: unknown): unknown => {
    if (Array.isArray(val)) return val.map(walk);
    if (val && typeof val === "object" && !(val instanceof Date)) {
      const out: Record<string, unknown> = {};
      for (const [k, v] of Object.entries(val as Record<string, unknown>)) {
        if (!allowCost && COST_KEYS.has(k)) continue;
        if (!allowProfit && PROFIT_KEYS.has(k)) continue;
        out[k] = walk(v);
      }
      return out;
    }
    return val;
  };

  return walk(data) as T;
}
