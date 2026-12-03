"use client";

import React, { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { FileText, Plus, Search, Eye, Copy, ArrowRightLeft, Printer, Trash2, MessageCircle } from "lucide-react";
import { useAppContext } from "@/components/providers/app-providers";
import { PageHeader } from "@/components/ui/page-header";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input, Select, Textarea } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Modal } from "@/components/ui/modal";
import { calculateDocumentTotals, formatMoney } from "@/lib/money";
import { pickI18n } from "@/lib/utils";
import { hasPermission } from "@/types/permissions";

interface QuoteRow {
  id: string;
  number: string;
  customer_id: string | null;
  customer_snapshot: { name: string; phone: string };
  issue_date: string;
  valid_until: string;
  status: string;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  items: any[];
  subtotal: number;
  discount: number;
  vat_percent: number;
  vat_amount: number;
  total: number;
  terms: string;
  notes: string;
  converted_order_id: string | null;
}

export default function QuotesPage() {
  const t = useTranslations();
  const { settings, user, locale } = useAppContext();

  const [quotes, setQuotes] = useState<QuoteRow[]>([]);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [customers, setCustomers] = useState<any[]>([]);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [products, setProducts] = useState<any[]>([]);
  const [q, setQ] = useState("");
  const [statusFilter, setStatusFilter] = useState("");

  const [formOpen, setFormOpen] = useState(false);
  const [viewQuote, setViewQuote] = useState<QuoteRow | null>(null);

  const defaultValidDate = () => {
    const d = new Date();
    d.setDate(d.getDate() + (settings.documents.quoteValidityDays || 14));
    return d.toISOString().slice(0, 10);
  };

  const [form, setForm] = useState({
    customer_id: "",
    customerName: "",
    customerPhone: "",
    saveAsCustomer: false,
    issue_date: new Date().toISOString().slice(0, 10),
    valid_until: defaultValidDate(),
    discount: 0,
    vat_percent: settings.currency.vatPercent,
    terms: pickI18n(settings.documents.quoteDefaultTerms, locale),
    notes: "",
    items: [{ product_id: "", name: "", qty: 1, unit_price: 0, discount: 0 }],
  });

  const canCreate = hasPermission(user, "quotes", "create");
  const canEdit = hasPermission(user, "quotes", "edit");
  const canDelete = hasPermission(user, "quotes", "delete");
  const canDiscount = hasPermission(user, "quotes", "discount");
  const canWa = settings.modules.marketing && hasPermission(user, "marketing", "view");

  const loadData = async () => {
    const params = new URLSearchParams();
    if (q) params.set("q", q);
    if (statusFilter) params.set("status", statusFilter);
    const [qRes, cRes, pRes] = await Promise.all([
      fetch(`/api/quotes?${params.toString()}`),
      fetch("/api/customers"),
      fetch("/api/products"),
    ]);
    if (qRes.ok) {
      const qd = await qRes.json();
      setQuotes(qd.quotes || []);
    }
    if (cRes.ok) setCustomers((await cRes.json()).customers || []);
    if (pRes.ok) setProducts((await pRes.json()).products || []);
  };

  useEffect(() => {
    loadData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [q, statusFilter]);

  const fmt = (n: number) => formatMoney(n, settings.currency, settings.localization, locale);

  const liveTotals = calculateDocumentTotals(
    form.items.map((i) => ({ qty: i.qty, unitPrice: i.unit_price, discount: i.discount })),
    form.discount,
    settings.currency,
    form.vat_percent
  );

  const saveQuote = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch("/api/quotes", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        customer_id: form.customer_id || null,
        customer_snapshot: { name: form.customerName, phone: form.customerPhone },
        saveAsCustomer: form.saveAsCustomer,
        issue_date: form.issue_date,
        valid_until: form.valid_until,
        items: form.items.filter((i) => i.name.trim()),
        discount: form.discount,
        vat_percent: form.vat_percent,
        terms: form.terms,
        notes: form.notes,
      }),
    });

    if (res.ok) {
      toast.success(t("common.savedSuccess"));
      setFormOpen(false);
      await loadData();
    } else {
      toast.error(t("errors.validationError"));
    }
  };

  const convertToOrder = async (qt: QuoteRow) => {
    const res = await fetch("/api/quotes", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: qt.id, action: "convert" }),
    });
    if (res.ok) {
      const data = await res.json();
      toast.success(t("quotes.convertedSuccess", { number: data.order.number }));
      setViewQuote(null);
      await loadData();
    } else {
      toast.error(t("errors.validationError"));
    }
  };

  const updateStatus = async (id: string, status: string) => {
    const res = await fetch("/api/quotes", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, status }),
    });
    if (res.ok) {
      toast.success(t("common.updatedSuccess"));
      await loadData();
    }
  };

  const duplicateQuote = (qt: QuoteRow) => {
    setForm({
      customer_id: qt.customer_id || "",
      customerName: qt.customer_snapshot?.name || "",
      customerPhone: qt.customer_snapshot?.phone || "",
      saveAsCustomer: false,
      issue_date: new Date().toISOString().slice(0, 10),
      valid_until: defaultValidDate(),
      discount: qt.discount || 0,
      vat_percent: qt.vat_percent,
      terms: qt.terms || "",
      notes: qt.notes || "",
      items: qt.items || [],
    });
    setFormOpen(true);
  };

  const deleteQuote = async (id: string) => {
    if (!confirm(t("common.confirmDelete"))) return;
    const res = await fetch(`/api/quotes?id=${id}`, { method: "DELETE" });
    if (res.ok) {
      toast.success(t("common.deletedSuccess"));
      await loadData();
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        icon={<FileText className="h-6 w-6" />}
        title={t("quotes.title")}
        subtitle={t("quotes.subtitle")}
        action={
          canCreate && (
            <Button
              variant="accent"
              onClick={() => {
                setForm({
                  customer_id: "",
                  customerName: "",
                  customerPhone: "",
                  saveAsCustomer: false,
                  issue_date: new Date().toISOString().slice(0, 10),
                  valid_until: defaultValidDate(),
                  discount: 0,
                  vat_percent: settings.currency.vatPercent,
                  terms: pickI18n(settings.documents.quoteDefaultTerms, locale),
                  notes: "",
                  items: [{ product_id: "", name: "", qty: 1, unit_price: 0, discount: 0 }],
                });
                setFormOpen(true);
              }}
            >
              <Plus className="h-4 w-4" />
              {t("quotes.newQuote")}
            </Button>
          )
        }
      />

      <Card className="p-5 space-y-4 no-print">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="relative w-full sm:w-80">
            <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder={t("common.search")} className="ps-9" />
            <Search className="h-4 w-4 text-slate-400 absolute start-3 top-3" />
          </div>
          <div className="flex flex-wrap gap-2">
            {["", "draft", "sent", "accepted", "rejected", "expired", "converted"].map((st) => (
              <Button
                key={st || "all"}
                size="sm"
                variant={statusFilter === st ? "accent" : "outline"}
                onClick={() => setStatusFilter(st)}
              >
                {st === "" ? t("common.all") : t(`quotes.statuses.${st}`)}
              </Button>
            ))}
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500">
                <th className="py-2.5 text-start font-medium">{t("quotes.quoteNumber")}</th>
                <th className="py-2.5 text-start font-medium">{t("orders.customer")}</th>
                <th className="py-2.5 text-start font-medium">{t("quotes.validUntil")}</th>
                <th className="py-2.5 text-start font-medium">{t("common.status")}</th>
                <th className="py-2.5 text-start font-medium">{t("common.total")}</th>
                <th className="py-2.5 text-end font-medium">{t("common.actions")}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {quotes.map((qt) => (
                <tr key={qt.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                  <td className="py-3 font-mono font-semibold">{qt.number}</td>
                  <td className="py-3">{qt.customer_snapshot?.name || "—"}</td>
                  <td className="py-3 text-xs text-slate-500">{qt.valid_until}</td>
                  <td className="py-3">
                    <Badge variant={qt.status === "converted" || qt.status === "accepted" ? "success" : qt.status === "expired" || qt.status === "rejected" ? "danger" : "info"}>
                      {t(`quotes.statuses.${qt.status}`)}
                    </Badge>
                  </td>
                  <td className="py-3 font-semibold">{fmt(qt.total)}</td>
                  <td className="py-3 text-end space-x-1">
                    <Button size="icon" variant="ghost" onClick={() => setViewQuote(qt)} title={t("common.view")}>
                      <Eye className="h-4 w-4" />
                    </Button>
                    {canCreate && (
                      <Button size="icon" variant="ghost" onClick={() => duplicateQuote(qt)} title={t("quotes.duplicate")}>
                        <Copy className="h-4 w-4" />
                      </Button>
                    )}
                    {canEdit && qt.status !== "converted" && (
                      <Button size="icon" variant="ghost" onClick={() => convertToOrder(qt)} title={t("quotes.convertToOrder")}>
                        <ArrowRightLeft className="h-4 w-4 text-emerald-600" />
                      </Button>
                    )}
                    {canDelete && (
                      <Button size="icon" variant="ghost" onClick={() => deleteQuote(qt.id)}>
                        <Trash2 className="h-4 w-4 text-red-500" />
                      </Button>
                    )}
                  </td>
                </tr>
              ))}
              {quotes.length === 0 && (
                <tr>
                  <td colSpan={6} className="py-10 text-center text-slate-500">{t("common.noData")}</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </Card>

      {/* Create Quote Modal */}
      <Modal open={formOpen} onClose={() => setFormOpen(false)} title={t("quotes.newQuote")} size="xl">
        <form onSubmit={saveQuote} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
            <Select
              value={form.customer_id}
              onChange={(e) => {
                const c = customers.find((x) => x.id === e.target.value);
                setForm({
                  ...form,
                  customer_id: e.target.value,
                  customerName: c ? c.name : form.customerName,
                  customerPhone: c ? c.phone : form.customerPhone,
                });
              }}
            >
              <option value="">{t("pos.selectCustomer")}</option>
              {customers.map((c) => (
                <option key={c.id} value={c.id}>{c.name} ({c.phone})</option>
              ))}
            </Select>
            <Input
              placeholder={t("customers.name")}
              value={form.customerName}
              onChange={(e) => setForm({ ...form, customerName: e.target.value })}
              required
            />
            <Input
              placeholder={t("customers.phone")}
              value={form.customerPhone}
              onChange={(e) => setForm({ ...form, customerPhone: e.target.value })}
            />
            <div className="flex items-center">
              {!form.customer_id && (
                <label className="flex items-center gap-2 text-xs cursor-pointer">
                  <input
                    type="checkbox"
                    checked={form.saveAsCustomer}
                    onChange={(e) => setForm({ ...form, saveAsCustomer: e.target.checked })}
                  />
                  <span>{t("quotes.saveAsCustomer")}</span>
                </label>
              )}
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="space-y-1">
              <label className="text-xs">{t("quotes.issueDate")}</label>
              <Input type="date" value={form.issue_date} onChange={(e) => setForm({ ...form, issue_date: e.target.value })} />
            </div>
            <div className="space-y-1">
              <label className="text-xs">{t("quotes.validUntil")}</label>
              <Input type="date" value={form.valid_until} onChange={(e) => setForm({ ...form, valid_until: e.target.value })} />
            </div>
            <div className="space-y-1">
              <label className="text-xs">{t("common.vat")} (%)</label>
              <Input
                type="number"
                step="0.01"
                value={form.vat_percent}
                onChange={(e) => setForm({ ...form, vat_percent: Number(e.target.value) })}
              />
            </div>
            {canDiscount && (
              <div className="space-y-1">
                <label className="text-xs">{t("common.discount")}</label>
                <Input
                  type="number"
                  step="0.01"
                  value={form.discount}
                  onChange={(e) => setForm({ ...form, discount: Number(e.target.value) })}
                />
              </div>
            )}
          </div>

          <div className="space-y-2">
            {form.items.map((item, idx) => (
              <div key={idx} className="grid grid-cols-12 gap-2 items-center">
                <Select
                  className="col-span-4"
                  value={item.product_id}
                  onChange={(e) => {
                    const p = products.find((x) => x.id === e.target.value);
                    const next = [...form.items];
                    next[idx] = {
                      ...next[idx],
                      product_id: e.target.value,
                      name: p ? pickI18n(p.name_i18n, locale) : next[idx].name,
                      unit_price: p ? Number(p.price) : next[idx].unit_price,
                    };
                    setForm({ ...form, items: next });
                  }}
                >
                  <option value="">{t("quotes.freeLine")}</option>
                  {products.map((p) => (
                    <option key={p.id} value={p.id}>{pickI18n(p.name_i18n, locale)}</option>
                  ))}
                </Select>
                <Input
                  className="col-span-4"
                  placeholder={t("requests.itemName")}
                  value={item.name}
                  onChange={(e) => {
                    const next = [...form.items];
                    next[idx].name = e.target.value;
                    setForm({ ...form, items: next });
                  }}
                  required
                />
                <Input
                  className="col-span-2"
                  type="number"
                  min="1"
                  value={item.qty}
                  onChange={(e) => {
                    const next = [...form.items];
                    next[idx].qty = Number(e.target.value) || 1;
                    setForm({ ...form, items: next });
                  }}
                />
                <Input
                  className="col-span-2"
                  type="number"
                  step="0.001"
                  value={item.unit_price}
                  onChange={(e) => {
                    const next = [...form.items];
                    next[idx].unit_price = Number(e.target.value) || 0;
                    setForm({ ...form, items: next });
                  }}
                />
              </div>
            ))}
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() =>
                setForm({
                  ...form,
                  items: [...form.items, { product_id: "", name: "", qty: 1, unit_price: 0, discount: 0 }],
                })
              }
            >
              <Plus className="h-4 w-4" />
              {t("quotes.freeLine")}
            </Button>
          </div>

          <Textarea placeholder={t("quotes.terms")} value={form.terms} onChange={(e) => setForm({ ...form, terms: e.target.value })} />

          <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800 flex flex-wrap justify-between items-center text-sm font-semibold">
            <span>{t("common.subtotal")}: {fmt(liveTotals.subtotal)}</span>
            <span>{t("common.vat")}: {fmt(liveTotals.vatAmount)}</span>
            <span className="text-lg text-[var(--oms-accent)]">{t("common.total")}: {fmt(liveTotals.total)}</span>
          </div>

          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setFormOpen(false)}>{t("common.cancel")}</Button>
            <Button type="submit" variant="accent">{t("common.save")}</Button>
          </div>
        </form>
      </Modal>

      {/* View / Print Quote Modal */}
      <Modal open={Boolean(viewQuote)} onClose={() => setViewQuote(null)} title={viewQuote?.number} size="lg">
        {viewQuote && (
          <div className="space-y-4">
            <div className="p-6 border rounded-xl bg-white text-black space-y-4 text-sm">
              <div className="flex justify-between border-b pb-3">
                <div>
                  <div className="font-bold text-lg">{pickI18n(settings.business.name, locale)}</div>
                  <div className="text-xs text-slate-500">{settings.business.phone}</div>
                </div>
                <div className="text-end">
                  <div className="font-bold">{viewQuote.number}</div>
                  <div className="text-xs">{t("quotes.validUntil")}: {viewQuote.valid_until}</div>
                </div>
              </div>
              <div>
                <strong>{t("orders.customer")}:</strong> {viewQuote.customer_snapshot?.name} ({viewQuote.customer_snapshot?.phone})
              </div>
              <table className="w-full text-xs border-y">
                <thead>
                  <tr className="border-b">
                    <th className="py-2 text-start">{t("requests.itemName")}</th>
                    <th className="py-2 text-center">{t("pos.qty")}</th>
                    <th className="py-2 text-end">{t("common.total")}</th>
                  </tr>
                </thead>
                <tbody>
                  {(viewQuote.items || []).map((it, idx) => (
                    <tr key={idx} className="border-b">
                      <td className="py-2">{it.name}</td>
                      <td className="py-2 text-center">{it.qty}</td>
                      <td className="py-2 text-end">{fmt(it.qty * it.unit_price - (it.discount || 0))}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <div className="text-end space-y-1">
                <div>{t("common.subtotal")}: {fmt(viewQuote.subtotal)}</div>
                <div>{t("common.vat")} ({viewQuote.vat_percent}%): {fmt(viewQuote.vat_amount)}</div>
                <div className="font-bold text-base">{t("common.total")}: {fmt(viewQuote.total)}</div>
              </div>
              {viewQuote.terms && <div className="text-xs text-slate-600 whitespace-pre-line pt-3 border-t">{viewQuote.terms}</div>}
            </div>

            <div className="flex flex-wrap justify-between gap-2 no-print">
              <div className="flex gap-2">
                {canEdit && viewQuote.status === "draft" && (
                  <Button size="sm" variant="outline" onClick={() => updateStatus(viewQuote.id, "sent")}>
                    {t("quotes.markSent")}
                  </Button>
                )}
                {canEdit && viewQuote.status !== "converted" && (
                  <Button size="sm" variant="accent" onClick={() => convertToOrder(viewQuote)}>
                    <ArrowRightLeft className="h-4 w-4" />
                    {t("quotes.convertToOrder")}
                  </Button>
                )}
                {canWa && viewQuote.customer_snapshot?.phone && (
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => {
                      const digits = viewQuote.customer_snapshot.phone.replace(/\D/g, "");
                      const msg = encodeURIComponent(`${viewQuote.number}: ${fmt(viewQuote.total)}`);
                      window.open(`https://wa.me/${digits}?text=${msg}`, "_blank", "noopener,noreferrer");
                    }}
                  >
                    <MessageCircle className="h-4 w-4 text-emerald-600" />
                    WhatsApp
                  </Button>
                )}
              </div>
              <Button size="sm" variant="outline" onClick={() => window.print()}>
                <Printer className="h-4 w-4" />
                {t("quotes.printQuote")}
              </Button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
