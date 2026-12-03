"use client";

import React, { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { Search, Package, Users, ClipboardList, FileText, Wrench } from "lucide-react";
import { Modal } from "@/components/ui/modal";
import { Input } from "@/components/ui/input";

interface SearchResult {
  type: "product" | "customer" | "order" | "quote" | "repair";
  id: string;
  title: string;
  subtitle?: string;
  href: string;
}

export function GlobalSearchModal({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  const t = useTranslations();
  const router = useRouter();
  const [q, setQ] = useState("");
  const [results, setResults] = useState<SearchResult[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!open) {
      setQ("");
      setResults([]);
      return;
    }
  }, [open]);

  useEffect(() => {
    const trimmed = q.trim();
    if (trimmed.length < 2) {
      setResults([]);
      return;
    }
    const timer = setTimeout(async () => {
      setLoading(true);
      try {
        const res = await fetch(`/api/search?q=${encodeURIComponent(trimmed)}`);
        if (res.ok) {
          const data = await res.json();
          setResults(data.results || []);
        }
      } finally {
        setLoading(false);
      }
    }, 220);
    return () => clearTimeout(timer);
  }, [q]);

  const iconFor = (type: SearchResult["type"]) => {
    switch (type) {
      case "product":
        return <Package className="h-4 w-4 text-blue-500" />;
      case "customer":
        return <Users className="h-4 w-4 text-emerald-500" />;
      case "order":
        return <ClipboardList className="h-4 w-4 text-purple-500" />;
      case "quote":
        return <FileText className="h-4 w-4 text-amber-500" />;
      case "repair":
        return <Wrench className="h-4 w-4 text-rose-500" />;
    }
  };

  return (
    <Modal open={open} onClose={onClose} title={t("common.search")} size="md">
      <div className="space-y-4">
        <div className="relative">
          <Input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder={t("common.quickSearch")}
            className="ps-10"
            autoFocus
          />
          <Search className="h-4 w-4 text-slate-400 absolute start-3 top-3" />
        </div>

        {loading && (
          <div className="text-sm text-slate-500 text-center py-6">{t("common.loading")}</div>
        )}

        {!loading && q.trim().length >= 2 && results.length === 0 && (
          <div className="text-sm text-slate-500 text-center py-6">{t("common.noData")}</div>
        )}

        <div className="space-y-1 max-h-80 overflow-y-auto">
          {results.map((r) => (
            <button
              key={`${r.type}-${r.id}`}
              onClick={() => {
                onClose();
                router.push(r.href);
              }}
              className="w-full flex items-center gap-3 p-3 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800 text-start transition-colors cursor-pointer"
            >
              <div className="h-8 w-8 rounded-lg bg-slate-100 dark:bg-slate-800 flex items-center justify-center shrink-0">
                {iconFor(r.type)}
              </div>
              <div className="min-w-0 flex-1">
                <div className="text-sm font-medium truncate">{r.title}</div>
                {r.subtitle && (
                  <div className="text-xs text-slate-500 truncate">{r.subtitle}</div>
                )}
              </div>
            </button>
          ))}
        </div>
      </div>
    </Modal>
  );
}
