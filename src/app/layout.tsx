import type { Metadata } from "next";
import { Cairo, Inter } from "next/font/google";
import "./globals.css";
import { getAppSettings } from "@/lib/settings";
import { getSession } from "@/lib/auth";
import { resolveLocale } from "@/lib/i18n";
import { pickI18n } from "@/lib/utils";
import { AppProviders } from "@/components/providers/app-providers";

const cairo = Cairo({
  subsets: ["arabic", "latin"],
  variable: "--font-cairo",
  display: "swap",
});

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
  display: "swap",
});

export async function generateMetadata(): Promise<Metadata> {
  const settings = await getAppSettings();
  const { locale } = await resolveLocale(settings);
  const title = pickI18n(settings.storefront.seoTitle, locale) || pickI18n(settings.business.name, locale);
  const description = pickI18n(settings.storefront.seoDescription, locale);

  return {
    title,
    description,
    manifest: "/manifest.webmanifest",
    icons: settings.business.favicon ? [{ rel: "icon", url: settings.business.favicon }] : undefined,
  };
}

export default async function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const [settings, session] = await Promise.all([getAppSettings(), getSession()]);
  const { locale, dir, messages } = await resolveLocale(settings, session.user?.language);

  return (
    <html
      lang={locale}
      dir={dir}
      className={`${cairo.variable} ${inter.variable} h-full antialiased`}
      style={
        {
          "--oms-primary": settings.theme.primaryColor,
          "--oms-accent": settings.theme.accentColor,
          "--oms-bg": settings.theme.backgroundColor,
          "--oms-sidebar": settings.theme.sidebarColor,
          "--oms-radius": settings.theme.borderRadius,
        } as React.CSSProperties
      }
    >
      <body className="min-h-full flex flex-col">
        <AppProviders
          initialSettings={settings}
          initialUser={session.user}
          locale={locale}
          dir={dir}
          messages={messages}
        >
          {children}
        </AppProviders>
      </body>
    </html>
  );
}
