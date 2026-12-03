"use client";

import React, { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { Inbox, Plus, Search, ShoppingBag, Trash2 } from "lucide-react";
import { useAppContext } from "@/components/providers/app-providers";
import { PageHeader } from "@/components/ui/page-header";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input, Select, Textarea } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Modal } from "@/components/ui/modal";
import { pickI18n } from "@/lib/utils";
import { hasPermission } from "@/types/permissions";

interface RequestRow {
  id: string;
  source: "storefront" | "staff";
  name: string;
  phone: string;
  address: string | null;
  type: "out_of_stock" | "special_order" | "catalog_product";
  status: "pending" | "processing" | "completed" | "cancelled";
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  items: any[];
  notes: string | null;
  created_at: string;
}

export default function RequestsPage() {
  const t = useTranslations();
  const { user, locale } = useAppContext();

  const [requests, setRequests] = useState<RequestRow[]>([]);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [customers, setCustomers] = useState<any[]>([]);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [products, setProducts] = useState<any[]>([]);

  const [q, setQ] = useState("");
  const [chip, setChip] = useState<"all" | "out_of_stock" | "pending" | "processing" | "completed">("all");
  const [modalOpen, setModalOpen] = useState(false);

  const [form, setForm] = useState({
    customer_id: "",
    name: "",
    phone: "",
    address: "",
    type: "out_of_stock" as "out_of_stock" | "special_order" | "catalog_product",
    product_id: "",
    itemName: "",
    sku: "",
    qty: 1,
    est_price: 0,
    specs: "",
    notes: "",
  });

  const canCreate = hasPermission(user, "requests", "create");
  const canEdit = hasPermission(user, "requests", "edit");
  const canDelete = hasPermission(user, "requests", "delete");

  const loadData = async () => {
    const params = new URLSearchParams();
    if (q) params.set("q", q);
    if (chip === "out_of_stock") params.set("type", "out_of_stock");
    else if (chip !== "all") params.set("status", chip);

    const [rRes, cRes, pRes] = await Promise.all([
      fetch(`/api/requests?${params.toString()}`),
      fetch("/api/customers"),
      fetch("/api/products"),
    ]);
    if (rRes.ok) setRequests((await rRes.json()).requests || []);
    if (cRes.ok) setCustomers((await cRes.json()).customers || []);
    if (pRes.ok) setProducts((await pRes.json()).products || []);
  };

  useEffect(() => {
    loadData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [q, chip]);

  const saveRequest = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch("/api/requests", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        customer_id: form.customer_id || null,
        name: form.name,
        phone: form.phone,
        address: form.address,
        type: form.type,
        items: [
          {
            product_id: form.product_id || null,
            name: form.itemName,
            sku: form.sku,
            qty: Number(form.qty) || 1,
            est_price: Number(form.est_price) || 0,
            specs: form.specs,
          },
        ],
        notes: form.notes,
      }),
    });
    if (res.ok) {
      toast.success(t("common.savedSuccess"));
      setModalOpen(false);
      await loadData();
    } else {
      toast.error(t("errors.validationError"));
    }
  };

  const updateStatus = async (id: string, status: string) => {
    const res = await fetch("/api/requests", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, status }),
    });
    if (res.ok) {
      toast.success(t("common.updatedSuccess"));
      await loadData();
    }
  };

  const createOrderFromReq = async (id: string) => {
    const res = await fetch("/api/requests", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, action: "create_order" }),
    });
    if (res.ok) {
      const data = await res.json();
      toast.success(data.order?.number || t("common.savedSuccess"));
      await loadData();
    }
  };

  const deleteReq = async (id: string) => {
    if (!confirm(t("common.confirmDelete"))) return;
    const res = await fetch(`/api/requests?id=${id}`, { method: "DELETE" });
    if (res.ok) {
      toast.success(t("common.deletedSuccess"));
      await loadData();
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        icon={<Inbox className="h-6 w-6" />}
        title={t("requests.title")}
        subtitle={t("requests.subtitle")}
        action={
          canCreate && (
            <Button variant="accent" onClick={() => setModalOpen(true)}>
              <Plus className="h-4 w-4" />
              {t("requests.newRequest")}
            </Button>
          )
        }
      />

      <Card className="p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="relative w-full sm:w-80">
            <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder={t("common.search")} className="ps-9" />
            <Search className="h-4 w-4 text-slate-400 absolute start-3 top-3" />
          </div>
          <div className="flex flex-wrap gap-2">
            {(["all", "out_of_stock", "pending", "processing", "completed"] as const).map((c) => (
              <Button
                key={c}
                size="sm"
                variant={chip === c ? "accent" : "outline"}
                onClick={() => setChip(c)}
              >
                {c === "all"
                  ? t("common.all")
                  : c === "out_of_stock"
                    ? t("requests.types.out_of_stock")
                    : t(`requests.statuses.${c}`)}
              </Button>
            ))}
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500">
                <th className="py-2.5 text-start font-medium">{t("customers.name")}</th>
                <th className="py-2.5 text-start font-medium">{t("customers.phone")}</th>
                <th className="py-2.5 text-start font-medium">{t("requests.itemName")}</th>
                <th className="py-2.5 text-start font-medium">{t("requests.source")}</th>
                <th className="py-2.5 text-start font-medium">{t("common.status")}</th>
                <th className="py-2.5 text-end font-medium">{t("common.actions")}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {requests.map((r) => (
                <tr key={r.id}>
                  <td className="py-3 font-medium">{r.name}</td>
                  <td className="py-3 font-mono text-xs">{r.phone}</td>
                  <td className="py-3">
                    {r.items?.[0]?.name || "—"} ({r.items?.[0]?.qty || 1})
                  </td>
                  <td className="py-3">
                    <Badge variant={r.source === "storefront" ? "info" : "default"}>
                      {t(`requests.sources.${r.source}`)}
                    </Badge>
                  </td>
                  <td className="py-3">
                    {canEdit ? (
                      <Select
                        value={r.status}
                        onChange={(e) => updateStatus(r.id, e.target.value)}
                        className="h-8 w-36 text-xs"
                      >
                        <option value="pending">{t("requests.statuses.pending")}</option>
                        <option value="processing">{t("requests.statuses.processing")}</option>
                        <option value="completed">{t("requests.statuses.completed")}</option>
                        <option value="cancelled">{t("requests.statuses.cancelled")}</option>
                      </Select>
                    ) : (
                      <Badge>{t(`requests.statuses.${r.status}`)}</Badge>
                    )}
                  </td>
                  <td className="py-3 text-end space-x-1">
                    {canEdit && r.status !== "completed" && (
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => createOrderFromReq(r.id)}
                        title={t("requests.createOrder")}
                      >
                        <ShoppingBag className="h-3.5 w-3.5" />
                        {t("requests.createOrder")}
                      </Button>
                    )}
                    {canDelete && (
                      <Button size="icon" variant="ghost" onClick={() => deleteReq(r.id)}>
                        <Trash2 className="h-4 w-4 text-red-500" />
                      </Button>
                    )}
                  </td>
                </tr>
              ))}
              {requests.length === 0 && (
                <tr>
                  <td colSpan={6} className="py-10 text-center text-slate-500">{t("common.noData")}</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </Card>

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title={t("requests.newRequest")} size="lg">
        <form onSubmit={saveRequest} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <Select
              value={form.customer_id}
              onChange={(e) => {
                const c = customers.find((x) => x.id === e.target.value);
                setForm({
                  ...form,
                  customer_id: e.target.value,
                  name: c ? c.name : form.name,
                  phone: c ? c.phone : form.phone,
                  address: c ? [c.flat, c.building, c.road, c.area].filter(Boolean).join(", ") : form.address,
                });
              }}
            >
              <option value="">{t("pos.selectCustomer")}</option>
              {customers.map((c) => (
                <option key={c.id} value={c.id}>{c.name} ({c.phone})</option>
              ))}
            </Select>
            <Input placeholder={t("customers.name")} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required />
            <Input placeholder={t("customers.phone")} value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} required />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Select
              value={form.type}
              onChange={(e) => setForm({ ...form, type: e.target.value as "out_of_stock" | "special_order" | "catalog_product" })}
            >
              <option value="out_of_stock">{t("requests.types.out_of_stock")}</option>
              <option value="special_order">{t("requests.types.special_order")}</option>
              <option value="catalog_product">{t("requests.types.catalog_product")}</option>
            </Select>
            {form.type === "catalog_product" && (
              <Select
                value={form.product_id}
                onChange={(e) => {
                  const p = products.find((x) => x.id === e.target.value);
                  setForm({
                    ...form,
                    product_id: e.target.value,
                    itemName: p ? pickI18n(p.name_i18n, locale) : form.itemName,
                    sku: p ? p.sku : form.sku,
                    est_price: p ? Number(p.price) : form.est_price,
                  });
                }}
              >
                <option value="">Select Product</option>
                {products.map((p) => (
                  <option key={p.id} value={p.id}>{pickI18n(p.name_i18n, locale)}</option>
                ))}
              </Select>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
            <Input className="sm:col-span-2" placeholder={t("requests.itemName")} value={form.itemName} onChange={(e) => setForm({ ...form, itemName: e.target.value })} required />
            <Input type="number" min="1" placeholder={t("requests.qty")} value={form.qty} onChange={(e) => setForm({ ...form, qty: Number(e.target.value) })} />
            <Input type="number" step="0.001" placeholder={t("requests.estPrice")} value={form.est_price} onChange={(e) => setForm({ ...form, est_price: Number(e.target.value) })} />
          </div>

          <Textarea placeholder={t("common.notes")} value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} />

          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setModalOpen(false)}>{t("common.cancel")}</Button>
            <Button type="submit" variant="accent">{t("common.save")}</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
