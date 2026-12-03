"use client";

import React from "react";
import { notFound, useParams } from "next/navigation";
import { useTranslations } from "next-intl";
import { useAppContext } from "@/components/providers/app-providers";
import { Card } from "@/components/ui/card";
import { pickI18n } from "@/lib/utils";

export default function StorefrontStaticPage() {
  const { slug } = useParams<{ slug: string }>();
  const t = useTranslations();
  const { settings, locale } = useAppContext();

  const pages: Record<string, { title: string; body: string }> = {
    about: {
      title: t("storefront.about"),
      body: pickI18n(settings.storefront.aboutText, locale),
    },
    contact: {
      title: t("storefront.contact"),
      body: `${pickI18n(settings.storefront.contactText, locale)}\n\n${settings.business.phone}\n${settings.business.email}\n${pickI18n(settings.business.address, locale)}`,
    },
    terms: {
      title: t("storefront.terms"),
      body: pickI18n(settings.storefront.termsText, locale),
    },
    privacy: {
      title: t("storefront.privacy"),
      body: pickI18n(settings.storefront.privacyText, locale),
    },
  };

  const page = pages[slug];
  if (!page) return notFound();

  return (
    <div className="max-w-3xl mx-auto px-4 py-12">
      <Card className="p-8 space-y-4">
        <h1 className="text-2xl font-bold">{page.title}</h1>
        <div className="text-sm text-slate-600 dark:text-slate-300 whitespace-pre-line leading-relaxed">
          {page.body}
        </div>
      </Card>
    </div>
  );
}
