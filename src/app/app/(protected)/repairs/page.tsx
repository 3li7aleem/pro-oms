"use client";

import React, { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import QRCode from "qrcode";
import { Wrench, Plus, Search, LayoutGrid, Table as TableIcon, Eye, Printer, Trash2, ShieldCheck } from "lucide-react";
import { useAppContext } from "@/components/providers/app-providers";
import { PageHeader } from "@/components/ui/page-header";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input, Select, Textarea } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Modal } from "@/components/ui/modal";
import { formatMoney } from "@/lib/money";
import { pickI18n } from "@/lib/utils";
import { canViewCost, hasPermission } from "@/types/permissions";

interface RepairTicket {
  id: string;
  number: string;
  customer_id: string | null;
  customer_name_text: string | null;
  customer_phone_text: string | null;
  received_date: string;
  expected_date: string | null;
  device_type: string;
  brand_model: string | null;
  serial: string | null;
  issue_description: string;
  warranty_status: "in_warranty" | "out_of_warranty";
  priority: "normal" | "high" | "urgent";
  technician_id: string | null;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  line_items: Array<{ description: string; cost?: number }>;
  advance_paid: number;
  payment_status: "unpaid" | "partial" | "paid";
  status: "pending" | "in_progress" | "ready" | "delivered" | "cancelled";
  notes: string | null;
  customers?: { name: string; phone: string } | null;
  technician?: { id: string; name: string } | null;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  repair_history?: any[];
}

export default function RepairsPage() {
  const t = useTranslations();
  const { settings, user, locale } = useAppContext();

  const [tickets, setTickets] = useState<RepairTicket[]>([]);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [customers, setCustomers] = useState<any[]>([]);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [techs, setTechs] = useState<any[]>([]);
  const [viewMode, setViewMode] = useState<"table" | "kanban">("table");

  const [q, setQ] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [priorityFilter, setPriorityFilter] = useState("");

  const [formOpen, setFormOpen] = useState(false);
  const [selected, setSelected] = useState<RepairTicket | null>(null);
  const [qrDataUrl, setQrDataUrl] = useState("");

  const [form, setForm] = useState({
    customer_id: "",
    customer_name_text: "",
    customer_phone_text: "",
    received_date: new Date().toISOString().slice(0, 10),
    expected_date: "",
    device_type: "",
    brand_model: "",
    serial: "",
    issue_description: "",
    warranty_status: "out_of_warranty" as "in_warranty" | "out_of_warranty",
    priority: "normal" as "normal" | "high" | "urgent",
    technician_id: "", // Always default empty!
    line_items: [{ description: "", cost: 0 }],
    advance_paid: 0,
    notes: "",
  });

  const showCost = canViewCost(user);
  const canCreate = hasPermission(user, "repairs", "create");
  const canEdit = hasPermission(user, "repairs", "edit");
  const canDelete = hasPermission(user, "repairs", "delete");

  const loadData = async () => {
    const params = new URLSearchParams();
    if (q) params.set("q", q);
    if (statusFilter) params.set("status", statusFilter);
    if (priorityFilter) params.set("priority", priorityFilter);

    const [tRes, cRes, uRes] = await Promise.all([
      fetch(`/api/repairs?${params.toString()}`),
      fetch("/api/customers"),
      fetch("/api/users"),
    ]);
    if (tRes.ok) setTickets((await tRes.json()).tickets || []);
    if (cRes.ok) setCustomers((await cRes.json()).customers || []);
    if (uRes.ok) setTechs((await uRes.json()).users || []);
  };

  useEffect(() => {
    loadData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [q, statusFilter, priorityFilter]);

  useEffect(() => {
    if (!selected) return;
    const trackUrl = `${window.location.origin}/track?number=${encodeURIComponent(selected.number)}`;
    QRCode.toDataURL(trackUrl, { width: 120 }).then(setQrDataUrl).catch(() => {});
  }, [selected]);

  const checkWarranty = async () => {
    if (!form.serial.trim()) return;
    const res = await fetch(`/api/repairs?checkWarrantySerial=${encodeURIComponent(form.serial.trim())}`);
    if (res.ok) {
      const data = await res.json();
      if (data.found) {
        setForm((f) => ({ ...f, warranty_status: "in_warranty" }));
        toast.success(t("repairs.warrantyFound", { number: data.orderNumber, date: data.orderDate }));
      } else {
        toast.info(t("repairs.warrantyNotFound"));
      }
    }
  };

  const saveTicket = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch("/api/repairs", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        ...form,
        customer_id: form.customer_id || null,
        technician_id: form.technician_id || null,
        line_items: form.line_items.filter((l) => l.description.trim()),
        advance_paid: Number(form.advance_paid) || 0,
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

  const updateStage = async (id: string, status: string) => {
    const res = await fetch("/api/repairs", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, status }),
    });
    if (res.ok) {
      toast.success(t("common.updatedSuccess"));
      await loadData();
    }
  };

  const deleteTicket = async (id: string) => {
    if (!confirm(t("common.confirmDelete"))) return;
    const res = await fetch(`/api/repairs?id=${id}`, { method: "DELETE" });
    if (res.ok) {
      toast.success(t("common.deletedSuccess"));
      await loadData();
    }
  };

  const fmt = (n: number) => formatMoney(n, settings.currency, settings.localization, locale);

  const stages = ["pending", "in_progress", "ready", "delivered", "cancelled"] as const;

  return (
    <div className="space-y-6">
      <PageHeader
        icon={<Wrench className="h-6 w-6" />}
        title={t("repairs.title")}
        subtitle={t("repairs.subtitle")}
        action={
          <div className="flex items-center gap-2">
            <Button variant={viewMode === "table" ? "accent" : "outline"} size="sm" onClick={() => setViewMode("table")}>
              <TableIcon className="h-4 w-4" />
              {t("repairs.tableView")}
            </Button>
            <Button variant={viewMode === "kanban" ? "accent" : "outline"} size="sm" onClick={() => setViewMode("kanban")}>
              <LayoutGrid className="h-4 w-4" />
              {t("repairs.kanbanView")}
            </Button>
            {canCreate && (
              <Button variant="accent" onClick={() => setFormOpen(true)}>
                <Plus className="h-4 w-4" />
                {t("repairs.newTicket")}
              </Button>
            )}
          </div>
        }
      />

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 no-print">
        <Card className="p-4">
          <div className="text-xs text-slate-500">{t("common.all")}</div>
          <div className="text-xl font-bold mt-1">{tickets.length}</div>
        </Card>
        <Card className="p-4">
          <div className="text-xs text-slate-500">{t("repairs.statuses.pending")}</div>
          <div className="text-xl font-bold mt-1 text-amber-600">
            {tickets.filter((tk) => tk.status === "pending").length}
          </div>
        </Card>
        <Card className="p-4">
          <div className="text-xs text-slate-500">{t("repairs.statuses.in_progress")}</div>
          <div className="text-xl font-bold mt-1 text-blue-600">
            {tickets.filter((tk) => tk.status === "in_progress").length}
          </div>
        </Card>
        <Card className="p-4">
          <div className="text-xs text-slate-500">{t("repairs.statuses.ready")}</div>
          <div className="text-xl font-bold mt-1 text-emerald-600">
            {tickets.filter((tk) => tk.status === "ready").length}
          </div>
        </Card>
      </div>

      <Card className="p-5 space-y-4 no-print">
        <div className="flex flex-wrap items-center gap-3">
          <div className="relative flex-1 min-w-[220px]">
            <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder={t("common.search")} className="ps-9" />
            <Search className="h-4 w-4 text-slate-400 absolute start-3 top-3" />
          </div>
          <Select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="w-40">
            <option value="">{t("common.all")}</option>
            {stages.map((s) => (
              <option key={s} value={s}>{t(`repairs.statuses.${s}`)}</option>
            ))}
          </Select>
          <Select value={priorityFilter} onChange={(e) => setPriorityFilter(e.target.value)} className="w-36">
            <option value="">{t("repairs.priority")}</option>
            <option value="normal">{t("repairs.priorities.normal")}</option>
            <option value="high">{t("repairs.priorities.high")}</option>
            <option value="urgent">{t("repairs.priorities.urgent")}</option>
          </Select>
        </div>

        {viewMode === "table" ? (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500">
                  <th className="py-2.5 text-start font-medium">{t("repairs.ticketNumber")}</th>
                  <th className="py-2.5 text-start font-medium">{t("orders.customer")}</th>
                  <th className="py-2.5 text-start font-medium">{t("repairs.deviceType")}</th>
                  <th className="py-2.5 text-start font-medium">{t("repairs.priority")}</th>
                  <th className="py-2.5 text-start font-medium">{t("repairs.technician")}</th>
                  <th className="py-2.5 text-start font-medium">{t("common.status")}</th>
                  <th className="py-2.5 text-end font-medium">{t("common.actions")}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {tickets.map((tk) => (
                  <tr key={tk.id}>
                    <td className="py-3 font-mono font-semibold">{tk.number}</td>
                    <td className="py-3">{tk.customers?.name || tk.customer_name_text || "—"}</td>
                    <td className="py-3">{tk.device_type} {tk.brand_model ? `(${tk.brand_model})` : ""}</td>
                    <td className="py-3">
                      <Badge variant={tk.priority === "urgent" ? "danger" : tk.priority === "high" ? "warning" : "default"}>
                        {t(`repairs.priorities.${tk.priority}`)}
                      </Badge>
                    </td>
                    <td className="py-3 text-xs text-slate-500">{tk.technician?.name || t("repairs.unassigned")}</td>
                    <td className="py-3">
                      {canEdit ? (
                        <Select
                          value={tk.status}
                          onChange={(e) => updateStage(tk.id, e.target.value)}
                          className="h-8 w-36 text-xs"
                        >
                          {stages.map((s) => (
                            <option key={s} value={s}>{t(`repairs.statuses.${s}`)}</option>
                          ))}
                        </Select>
                      ) : (
                        <Badge>{t(`repairs.statuses.${tk.status}`)}</Badge>
                      )}
                    </td>
                    <td className="py-3 text-end space-x-1">
                      <Button size="icon" variant="ghost" onClick={() => setSelected(tk)}>
                        <Eye className="h-4 w-4" />
                      </Button>
                      {canDelete && (
                        <Button size="icon" variant="ghost" onClick={() => deleteTicket(tk.id)}>
                          <Trash2 className="h-4 w-4 text-red-500" />
                        </Button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-5 gap-3">
            {stages.map((st) => (
              <div
                key={st}
                className="rounded-xl bg-slate-50 dark:bg-slate-950 p-3 space-y-2 min-h-[260px]"
                onDragOver={(e) => e.preventDefault()}
                onDrop={(e) => {
                  const id = e.dataTransfer.getData("ticketId");
                  if (id && canEdit) updateStage(id, st);
                }}
              >
                <div className="text-xs font-semibold uppercase text-slate-500 pb-1 border-b">
                  {t(`repairs.statuses.${st}`)} ({tickets.filter((x) => x.status === st).length})
                </div>
                {tickets
                  .filter((x) => x.status === st)
                  .map((tk) => (
                    <div
                      key={tk.id}
                      draggable={canEdit}
                      onDragStart={(e) => e.dataTransfer.setData("ticketId", tk.id)}
                      onClick={() => setSelected(tk)}
                      className="p-3 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xs cursor-pointer space-y-1"
                    >
                      <div className="font-mono text-xs font-bold">{tk.number}</div>
                      <div className="text-sm font-medium truncate">{tk.device_type}</div>
                      <div className="text-xs text-slate-500 truncate">
                        {tk.customers?.name || tk.customer_name_text}
                      </div>
                    </div>
                  ))}
              </div>
            ))}
          </div>
        )}
      </Card>

      {/* New Ticket Modal */}
      <Modal open={formOpen} onClose={() => setFormOpen(false)} title={t("repairs.newTicket")} size="xl">
        <form onSubmit={saveTicket} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <Select
              value={form.customer_id}
              onChange={(e) => {
                const c = customers.find((x) => x.id === e.target.value);
                setForm({
                  ...form,
                  customer_id: e.target.value,
                  customer_name_text: c ? c.name : form.customer_name_text,
                  customer_phone_text: c ? c.phone : form.customer_phone_text,
                });
              }}
            >
              <option value="">{t("pos.selectCustomer")}</option>
              {customers.map((c) => (
                <option key={c.id} value={c.id}>{c.name} ({c.phone})</option>
              ))}
            </Select>
            <Input placeholder={t("customers.name")} value={form.customer_name_text} onChange={(e) => setForm({ ...form, customer_name_text: e.target.value })} />
            <Input placeholder={t("customers.phone")} value={form.customer_phone_text} onChange={(e) => setForm({ ...form, customer_phone_text: e.target.value })} />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <Input placeholder={t("repairs.deviceType")} value={form.device_type} onChange={(e) => setForm({ ...form, device_type: e.target.value })} required />
            <Input placeholder={t("repairs.brandModel")} value={form.brand_model} onChange={(e) => setForm({ ...form, brand_model: e.target.value })} />
            <div className="flex gap-2">
              <Input placeholder={t("repairs.serial")} value={form.serial} onChange={(e) => setForm({ ...form, serial: e.target.value })} />
              <Button type="button" variant="outline" size="sm" onClick={checkWarranty} title={t("repairs.checkWarranty")}>
                <ShieldCheck className="h-4 w-4" />
              </Button>
            </div>
          </div>

          <Textarea placeholder={t("repairs.issueDescription")} value={form.issue_description} onChange={(e) => setForm({ ...form, issue_description: e.target.value })} required />

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="space-y-1">
              <label className="text-xs">{t("repairs.receivedDate")}</label>
              <Input type="date" value={form.received_date} onChange={(e) => setForm({ ...form, received_date: e.target.value })} />
            </div>
            <div className="space-y-1">
              <label className="text-xs">{t("repairs.expectedDate")}</label>
              <Input type="date" value={form.expected_date} onChange={(e) => setForm({ ...form, expected_date: e.target.value })} />
            </div>
            <div className="space-y-1">
              <label className="text-xs">{t("repairs.priority")}</label>
              <Select value={form.priority} onChange={(e) => setForm({ ...form, priority: e.target.value as "normal" | "high" | "urgent" })}>
                <option value="normal">{t("repairs.priorities.normal")}</option>
                <option value="high">{t("repairs.priorities.high")}</option>
                <option value="urgent">{t("repairs.priorities.urgent")}</option>
              </Select>
            </div>
            <div className="space-y-1">
              <label className="text-xs">{t("repairs.technician")}</label>
              <Select value={form.technician_id} onChange={(e) => setForm({ ...form, technician_id: e.target.value })}>
                <option value="">{t("repairs.unassigned")}</option>
                {techs.map((u) => (
                  <option key={u.id} value={u.id}>{u.name}</option>
                ))}
              </Select>
            </div>
          </div>

          <div className="space-y-2">
            <label className="text-xs font-semibold">{t("repairs.lineItems")}</label>
            {form.line_items.map((li, idx) => (
              <div key={idx} className="grid grid-cols-12 gap-2">
                <Input
                  className={showCost ? "col-span-8" : "col-span-12"}
                  placeholder="Description"
                  value={li.description}
                  onChange={(e) => {
                    const next = [...form.line_items];
                    next[idx].description = e.target.value;
                    setForm({ ...form, line_items: next });
                  }}
                />
                {showCost && (
                  <Input
                    className="col-span-4"
                    type="number"
                    step="0.001"
                    placeholder="Cost"
                    value={li.cost || ""}
                    onChange={(e) => {
                      const next = [...form.line_items];
                      next[idx].cost = Number(e.target.value) || 0;
                      setForm({ ...form, line_items: next });
                    }}
                  />
                )}
              </div>
            ))}
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() => setForm({ ...form, line_items: [...form.line_items, { description: "", cost: 0 }] })}
            >
              <Plus className="h-4 w-4" />
              {t("repairs.addLineItem")}
            </Button>
          </div>

          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setFormOpen(false)}>{t("common.cancel")}</Button>
            <Button type="submit" variant="accent">{t("common.save")}</Button>
          </div>
        </form>
      </Modal>

      {/* Ticket Detail & Printable Claim Slip Modal */}
      <Modal open={Boolean(selected)} onClose={() => setSelected(null)} title={selected?.number} size="lg">
        {selected && (
          <div className="space-y-4">
            <div className="p-5 border rounded-xl bg-white text-black space-y-3 text-sm">
              <div className="flex justify-between items-start border-b pb-3">
                <div>
                  <div className="font-bold text-base">{pickI18n(settings.business.name, locale)}</div>
                  <div className="text-xs text-slate-500">{settings.business.phone}</div>
                  <div className="font-mono font-bold mt-2">{selected.number}</div>
                </div>
                {qrDataUrl && <img src={qrDataUrl} alt="QR" className="h-20 w-20" />}
              </div>
              <div className="grid grid-cols-2 gap-2 text-xs">
                <div><strong>{t("orders.customer")}:</strong> {selected.customers?.name || selected.customer_name_text}</div>
                <div><strong>{t("repairs.deviceType")}:</strong> {selected.device_type}</div>
                <div><strong>{t("repairs.serial")}:</strong> {selected.serial || "—"}</div>
                <div><strong>{t("common.status")}:</strong> {t(`repairs.statuses.${selected.status}`)}</div>
              </div>
              <div className="text-xs">
                <strong>{t("repairs.issueDescription")}:</strong> {selected.issue_description}
              </div>
              {showCost && selected.line_items?.length > 0 && (
                <div className="pt-2 border-t text-xs">
                  <strong>{t("repairs.totalCostCard")}:</strong>{" "}
                  {fmt(selected.line_items.reduce((s, l) => s + Number(l.cost || 0), 0))}
                </div>
              )}
            </div>

            {selected.repair_history && selected.repair_history.length > 0 && (
              <div className="space-y-1 text-xs no-print">
                <div className="font-semibold">{t("repairs.history")}</div>
                {selected.repair_history.map((h) => (
                  <div key={h.id} className="flex justify-between text-slate-500">
                    <span>{h.status} — {h.by_name || ""}</span>
                    <span>{new Date(h.at).toLocaleString()}</span>
                  </div>
                ))}
              </div>
            )}

            <div className="flex justify-end no-print">
              <Button variant="accent" size="sm" onClick={() => window.print()}>
                <Printer className="h-4 w-4" />
                {t("repairs.printSlip")}
              </Button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
