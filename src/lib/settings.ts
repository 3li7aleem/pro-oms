import { createAdminClient, isSupabaseConfigured } from "@/lib/supabase/server";
import { DEFAULT_SETTINGS, type AppSettings } from "@/types/settings";

let cachedSettings: AppSettings | null = null;
let cacheExpiresAt = 0;
const CACHE_TTL_MS = 30_000;

export function invalidateSettingsCache() {
  cachedSettings = null;
  cacheExpiresAt = 0;
}

export async function getAppSettings(): Promise<AppSettings> {
  if (cachedSettings && Date.now() < cacheExpiresAt) {
    return cachedSettings;
  }

  if (!isSupabaseConfigured()) {
    return DEFAULT_SETTINGS;
  }

  try {
    const supabase = createAdminClient();
    const { data, error } = await supabase
      .from("settings")
      .select("key, value")
      .is("deleted_at", null);

    if (error || !data) {
      return DEFAULT_SETTINGS;
    }

    const merged: AppSettings = structuredClone(DEFAULT_SETTINGS);
    for (const row of data) {
      const k = row.key as keyof AppSettings;
      if (k in merged && row.value && typeof row.value === "object") {
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        (merged as any)[k] = {
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          ...(merged as any)[k],
          ...(row.value as Record<string, unknown>),
        };
      }
    }

    cachedSettings = merged;
    cacheExpiresAt = Date.now() + CACHE_TTL_MS;
    return merged;
  } catch {
    return DEFAULT_SETTINGS;
  }
}

export async function updateSettingsSection<K extends keyof AppSettings>(
  key: K,
  value: AppSettings[K],
  userId?: string | null
): Promise<AppSettings> {
  const supabase = createAdminClient();
  const { error } = await supabase
    .from("settings")
    .upsert(
      {
        key,
        value,
        created_by: userId ?? null,
        updated_at: new Date().toISOString(),
      },
      { onConflict: "key" }
    );

  if (error) {
    throw new Error(`Failed to update settings (${key}): ${error.message}`);
  }

  invalidateSettingsCache();
  return getAppSettings();
}
