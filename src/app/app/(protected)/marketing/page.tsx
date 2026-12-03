"use client";

import React, { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { MessageSquare, Plus, Send, ExternalLink, ArrowRight } from "lucide-react";
import { useAppContext } from "@/components/providers/app-providers";
import { PageHeader } from "@/components/ui/page-header";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input, Select, Textarea } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Modal } from "@/components/ui/modal";
import { pickI18n } from "@/lib/utils";

interface Template {
  id: string;
  category: string;
  name_i18n: Record<string, string>;
  body_i18n: Record<string, string>;
  tags: string[];
}

interface Recipient {
  id: string;
  name: string;
  phone: string;
}

const VARIABLES = [
  "[Name]",
  "[Store]",
  "[Discount_Code]",
  "[Order_No]",
  "[Quote_No]",
  "[Amount]",
  "[Expiry_Date]",
  "[Phone]",
];

export default function MarketingPage() {
  const t = useTranslations();
  const { settings, locale } = useAppContext();

  const [templates, setTemplates] = useState<Template[]>([]);
  const [recipients, setRecipients] = useState<Recipient[]>([]);
  const [catFilter, setCatFilter] = useState("all");
  const [selectedTplId, setSelectedTplId] = useState("");
  const [messageBody, setMessageBody] = useState("");

  const [globalVals, setGlobalVals] = useState({
    Discount_Code: "SAVE10",
    Order_No: "",
    Quote_No: "",
    Amount: "",
    Expiry_Date: "",
  });

  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [sendQueue, setSendQueue] = useState<Recipient[]>([]);
  const [sendIdx, setSendIdx] = useState(0);

  const [tplModalOpen, setTplModalOpen] = useState(false);
  const [newTpl, setNewTpl] = useState({ category: "mine", nameEn: "", nameAr: "", bodyEn: "", bodyAr: "" });

  const loadData = async () => {
    const res = await fetch("/api/marketing");
    if (res.ok) {
      const data = await res.json();
      setTemplates(data.templates || []);
      setRecipients(data.recipients || []);
      if (data.templates?.[0] && !selectedTplId) {
        setSelectedTplId(data.templates[0].id);
        setMessageBody(pickI18n(data.templates[0].body_i18n, locale));
      }
    }
  };

  useEffect(() => {
    loadData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const maxRecipients = settings.security?.whatsappMaxRecipientsPerRun || 25;

  const renderMessage = (raw: string, recipient?: Recipient) => {
    const storeName = pickI18n(settings.business.name, locale);
    return raw
      .replace(/\[Name\]/g, recipient?.name || "Customer")
      .replace(/\[Store\]/g, storeName)
      .replace(/\[Phone\]/g, settings.business.phone || "")
      .replace(/\[Discount_Code\]/g, globalVals.Discount_Code || "")
      .replace(/\[Order_No\]/g, globalVals.Order_No || "")
      .replace(/\[Quote_No\]/g, globalVals.Quote_No || "")
      .replace(/\[Amount\]/g, globalVals.Amount || "")
      .replace(/\[Expiry_Date\]/g, globalVals.Expiry_Date || "");
  };

  const filteredTemplates = templates.filter((tp) =>
    catFilter === "all" ? true : tp.category === catFilter
  );

  const toggleRecipient = (id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else if (next.size < maxRecipients) next.add(id);
      else toast.info(`Max ${maxRecipients} recipients per run`);
      return next;
    });
  };

  const selectAll = () => {
    setSelectedIds(new Set(recipients.slice(0, maxRecipients).map((r) => r.id)));
  };

  const startQueue = () => {
    const chosen = recipients.filter((r) => selectedIds.has(r.id));
    setSendQueue(chosen);
    setSendIdx(0);
    setConfirmOpen(false);
  };

  const openCurrentInWhatsapp = async () => {
    const curr = sendQueue[sendIdx];
    if (!curr) return;
    const text = renderMessage(messageBody, curr);
    const digits = curr.phone.replace(/\D/g, "");

    await fetch("/api/marketing", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "log_send",
        customer_id: curr.id,
        template_id: selectedTplId || null,
        rendered_body: text,
      }),
    });

    window.open(
      `https://wa.me/${digits}?text=${encodeURIComponent(text)}`,
      "_blank",
      "noopener,noreferrer"
    );
  };

  const createTemplate = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch("/api/marketing", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        category: newTpl.category,
        name_i18n: { en: newTpl.nameEn, ar: newTpl.nameAr || newTpl.nameEn },
        body_i18n: { en: newTpl.bodyEn, ar: newTpl.bodyAr || newTpl.bodyEn },
      }),
    });
    if (res.ok) {
      toast.success(t("common.savedSuccess"));
      setTplModalOpen(false);
      await loadData();
    }
  };

  const firstSelected = recipients.find((r) => selectedIds.has(r.id)) || recipients[0];

  return (
    <div className="space-y-6">
      <PageHeader
        icon={<MessageSquare className="h-6 w-6" />}
        title={t("marketing.title")}
        subtitle={t("marketing.subtitle")}
        action={
          <Button variant="accent" onClick={() => setTplModalOpen(true)}>
            <Plus className="h-4 w-4" />
            {t("marketing.newTemplate")}
          </Button>
        }
      />

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Template Library & Composer */}
        <Card className="lg:col-span-7 p-5 space-y-4">
          <div className="flex flex-wrap gap-2">
            {(["all", "order_updates", "offers", "follow_up", "general", "mine"] as const).map((cat) => (
              <Button
                key={cat}
                size="sm"
                variant={catFilter === cat ? "accent" : "outline"}
                onClick={() => setCatFilter(cat)}
              >
                {t(`marketing.categories.${cat}`)}
              </Button>
            ))}
          </div>

          <Select
            value={selectedTplId}
            onChange={(e) => {
              const tpl = templates.find((x) => x.id === e.target.value);
              setSelectedTplId(e.target.value);
              if (tpl) setMessageBody(pickI18n(tpl.body_i18n, locale));
            }}
          >
            <option value="">{t("marketing.templates")}</option>
            {filteredTemplates.map((tpl) => (
              <option key={tpl.id} value={tpl.id}>
                {pickI18n(tpl.name_i18n, locale)}
              </option>
            ))}
          </Select>

          <div className="flex flex-wrap gap-1.5">
            {VARIABLES.map((v) => (
              <button
                key={v}
                type="button"
                onClick={() => setMessageBody((prev) => `${prev} ${v}`)}
                className="px-2 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 text-xs font-mono hover:bg-[var(--oms-accent)] hover:text-white cursor-pointer"
              >
                {v}
              </button>
            ))}
          </div>

          <Textarea
            rows={5}
            value={messageBody}
            onChange={(e) => setMessageBody(e.target.value)}
          />

          <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
            <Input placeholder="Discount_Code" value={globalVals.Discount_Code} onChange={(e) => setGlobalVals({ ...globalVals, Discount_Code: e.target.value })} />
            <Input placeholder="Order_No" value={globalVals.Order_No} onChange={(e) => setGlobalVals({ ...globalVals, Order_No: e.target.value })} />
            <Input placeholder="Quote_No" value={globalVals.Quote_No} onChange={(e) => setGlobalVals({ ...globalVals, Quote_No: e.target.value })} />
            <Input placeholder="Amount" value={globalVals.Amount} onChange={(e) => setGlobalVals({ ...globalVals, Amount: e.target.value })} />
            <Input placeholder="Expiry_Date" value={globalVals.Expiry_Date} onChange={(e) => setGlobalVals({ ...globalVals, Expiry_Date: e.target.value })} />
          </div>

          <div className="p-4 rounded-xl bg-emerald-50/60 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-900 space-y-1">
            <div className="text-xs font-semibold text-emerald-700 dark:text-emerald-300">
              {t("marketing.preview")}
            </div>
            <div className="text-sm whitespace-pre-wrap">{renderMessage(messageBody, firstSelected)}</div>
          </div>
        </Card>

        {/* Opt-in Recipients */}
        <Card className="lg:col-span-5 p-5 space-y-4 flex flex-col justify-between">
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="font-semibold text-sm">{t("marketing.recipients")}</h3>
              <Badge variant="info">{t("marketing.selectedCount", { count: selectedIds.size })}</Badge>
            </div>
            <div className="flex gap-2">
              <Button size="sm" variant="outline" onClick={selectAll}>{t("marketing.selectAll")}</Button>
              <Button size="sm" variant="ghost" onClick={() => setSelectedIds(new Set())}>{t("marketing.clearSelection")}</Button>
            </div>
            <div className="max-h-80 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800">
              {recipients.map((r) => (
                <label key={r.id} className="flex items-center justify-between py-2.5 cursor-pointer">
                  <div>
                    <div className="text-sm font-medium">{r.name}</div>
                    <div className="text-xs text-slate-500 font-mono">{r.phone}</div>
                  </div>
                  <input
                    type="checkbox"
                    checked={selectedIds.has(r.id)}
                    onChange={() => toggleRecipient(r.id)}
                    className="h-4 w-4 accent-[var(--oms-accent)]"
                  />
                </label>
              ))}
              {recipients.length === 0 && (
                <div className="py-8 text-center text-sm text-slate-500">{t("common.noData")}</div>
              )}
            </div>
          </div>

          <Button
            variant="accent"
            size="lg"
            disabled={selectedIds.size === 0 || !messageBody.trim()}
            onClick={() => setConfirmOpen(true)}
          >
            <Send className="h-4 w-4" />
            {t("marketing.launchCampaign")}
          </Button>
        </Card>
      </div>

      {/* Confirmation Dialog */}
      <Modal open={confirmOpen} onClose={() => setConfirmOpen(false)} title={t("marketing.confirmTitle")}>
        <div className="space-y-4">
          <p className="text-sm text-slate-600 dark:text-slate-300">
            {t("marketing.confirmBody", { count: selectedIds.size })}
          </p>
          <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800 text-sm whitespace-pre-wrap">
            {renderMessage(messageBody, firstSelected)}
          </div>
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setConfirmOpen(false)}>{t("common.cancel")}</Button>
            <Button variant="accent" onClick={startQueue}>{t("common.confirm")}</Button>
          </div>
        </div>
      </Modal>

      {/* One-by-One Manual Send Modal */}
      <Modal
        open={sendQueue.length > 0}
        onClose={() => setSendQueue([])}
        title={`${sendIdx + 1} / ${sendQueue.length}`}
      >
        {sendQueue[sendIdx] && (
          <div className="space-y-4">
            <div className="font-semibold">{sendQueue[sendIdx].name} ({sendQueue[sendIdx].phone})</div>
            <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800 text-sm whitespace-pre-wrap">
              {renderMessage(messageBody, sendQueue[sendIdx])}
            </div>
            <div className="flex justify-between gap-2">
              <Button variant="accent" onClick={openCurrentInWhatsapp}>
                <ExternalLink className="h-4 w-4" />
                {t("marketing.openInWhatsapp")}
              </Button>
              {sendIdx < sendQueue.length - 1 ? (
                <Button variant="outline" onClick={() => setSendIdx((i) => i + 1)}>
                  {t("marketing.nextCustomer")}
                  <ArrowRight className="h-4 w-4" />
                </Button>
              ) : (
                <Button variant="outline" onClick={() => setSendQueue([])}>{t("common.close")}</Button>
              )}
            </div>
          </div>
        )}
      </Modal>

      {/* New Template Modal */}
      <Modal open={tplModalOpen} onClose={() => setTplModalOpen(false)} title={t("marketing.newTemplate")}>
        <form onSubmit={createTemplate} className="space-y-3">
          <Select value={newTpl.category} onChange={(e) => setNewTpl({ ...newTpl, category: e.target.value })}>
            <option value="mine">{t("marketing.categories.mine")}</option>
            <option value="offers">{t("marketing.categories.offers")}</option>
            <option value="order_updates">{t("marketing.categories.order_updates")}</option>
            <option value="follow_up">{t("marketing.categories.follow_up")}</option>
            <option value="general">{t("marketing.categories.general")}</option>
          </Select>
          <Input placeholder="Template Name (EN)" value={newTpl.nameEn} onChange={(e) => setNewTpl({ ...newTpl, nameEn: e.target.value })} required />
          <Input placeholder="اسم القالب (AR)" value={newTpl.nameAr} onChange={(e) => setNewTpl({ ...newTpl, nameAr: e.target.value })} required />
          <Textarea placeholder="Message Body (EN)" value={newTpl.bodyEn} onChange={(e) => setNewTpl({ ...newTpl, bodyEn: e.target.value })} required />
          <Textarea placeholder="نص الرسالة (AR)" value={newTpl.bodyAr} onChange={(e) => setNewTpl({ ...newTpl, bodyAr: e.target.value })} required />
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setTplModalOpen(false)}>{t("common.cancel")}</Button>
            <Button type="submit" variant="accent">{t("common.save")}</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
