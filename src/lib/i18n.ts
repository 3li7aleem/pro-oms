import { cookies } from "next/headers";
import type { AppSettings } from "@/types/settings";
import enMessages from "@/messages/en.json";
import arMessages from "@/messages/ar.json";

export const LOCALE_COOKIE_NAME = "oms_locale";

const BUILTIN_MESSAGES: Record<string, typeof enMessages> = {
  en: enMessages,
  ar: arMessages,
};

export async function getMessagesForLocale(locale: string): Promise<typeof enMessages> {
  if (BUILTIN_MESSAGES[locale]) {
    return BUILTIN_MESSAGES[locale];
  }
  try {
    const mod = await import(`@/messages/${locale}.json`);
    return mod.default || enMessages;
  } catch {
    return enMessages;
  }
}

export async function resolveLocale(settings: AppSettings, userLanguage?: string | null): Promise<{
  locale: string;
  dir: "rtl" | "ltr";
  messages: typeof enMessages;
}> {
  const cookieStore = await cookies();
  const cookieLocale = cookieStore.get(LOCALE_COOKIE_NAME)?.value;
  const enabled = settings.localization.enabledLanguages || ["ar", "en"];

  let locale = cookieLocale || userLanguage || settings.localization.defaultLanguage || "ar";
  if (!enabled.includes(locale)) {
    locale = settings.localization.defaultLanguage || enabled[0] || "ar";
  }

  const isRtl = (settings.localization.rtlLanguages || ["ar"]).includes(locale);
  const messages = await getMessagesForLocale(locale);

  return {
    locale,
    dir: isRtl ? "rtl" : "ltr",
    messages,
  };
}
