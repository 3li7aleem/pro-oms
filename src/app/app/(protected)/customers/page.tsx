"use client";

import React, { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { Users, Plus, Search, Edit, Trash2, Eye, Award, MessageCircle } from "lucide-react";
import { useAppContext } from "@/components/providers/app-providers";
import { PageHeader } from "@/components/ui/page-header";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input, Select, Textarea } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Modal } from "@/components/ui/modal";
import { hasPermission } from "@/types/permissions";
import { formatMoney } from "@/lib/money";

interface Customer {
  id: string;
  name: string;
  phone: string;
  email: string | null;
  type: "individual" | "company";
  flat: string | null;
  building: string | null;
  road: string | null;
  block: string | null;
  area: string | null;
  notes: string | null;
  loyalty_points: number;
  whatsapp_opt_in: boolean;
}

export default function CustomersPage() {
  const t = useTranslations();
  const { settings, user, locale } = useAppContext();

  const [customers, setCustomers] = useState<Customer[]>([]);
  const [q, setQ] = useState("");
  const [typeFilter, setTypeFilter] = useState<"" | "individual" | "company">("");

  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Customer | null>(null);
  const [form, setForm] = useState({
    name: "",
    phone: "",
    email: "",
    type: "individual" as "individual" | "company",
    flat: "",
    building: "",
    road: "",
    block: "",
    area: "",
    notes: "",
    whatsapp_opt_in: false,
  });

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [profile, setProfile] = useState<any | null>(null);
  const [pointsModalCust, setPointsModalCust] = useState<Customer | null>(null);
  const [pointsForm, setPointsForm] = useState({ points: "", reason: "" });

  const canCreate = hasPermission(user, "customers", "create");
  const canEdit = hasPermission(user, "customers", "edit");
  const canDelete = hasPermission(user, "customers", "delete");
  const canGrantPoints = settings.modules.loyalty && hasPermission(user, "loyalty", "create");
  const canWhatsApp = settings.modules.marketing && hasPermission(user, "marketing", "view");

  const loadCustomers = async () => {
    const params = new URLSearchParams();
    if (q) params.set("q", q);
    if (typeFilter) params.set("type", typeFilter);
    const res = await fetch(`/api/customers?${params.toString()}`);
    if (res.ok) {
      const data = await res.json();
      setCustomers(data.customers || []);
    }
  };

  useEffect(() => {
    loadCustomers();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [q, typeFilter]);

  const openCreate = () => {
    setEditing(null);
    setForm({
      name: "",
      phone: "",
      email: "",
      type: "individual",
      flat: "",
      building: "",
      road: "",
      block: "",
      area: "",
      notes: "",
      whatsapp_opt_in: false,
    });
    setFormOpen(true);
  };

  const openEdit = (c: Customer) => {
    setEditing(c);
    setForm({
      name: c.name || "",
      phone: c.phone || "",
      email: c.email || "",
      type: c.type || "individual",
      flat: c.flat || "",
      building: c.building || "",
      road: c.road || "",
      block: c.block || "",
      area: c.area || "",
      notes: c.notes || "",
      whatsapp_opt_in: Boolean(c.whatsapp_opt_in),
    });
    setFormOpen(true);
  };

  const saveCustomer = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch("/api/customers", {
      method: editing ? "PUT" : "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(editing ? { id: editing.id, ...form } : form),
    });

    if (res.ok) {
      toast.success(t("common.savedSuccess"));
      setFormOpen(false);
      await loadCustomers();
    } else {
      const err = await res.json();
      toast.error(t(err.errorKey || "errors.serverError"));
    }
  };

  const deleteCustomer = async (id: string) => {
    if (!confirm(t("common.confirmDelete"))) return;
    const res = await fetch(`/api/customers?id=${id}`, { method: "DELETE" });
    if (res.ok) {
      toast.success(t("common.deletedSuccess"));
      await loadCustomers();
    }
  };

  const openProfile = async (id: string) => {
    const res = await fetch(`/api/customers?id=${id}`);
    if (res.ok) {
      const data = await res.json();
      setProfile(data);
    }
  };

  const grantPoints = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!pointsModalCust) return;
    const res = await fetch("/api/loyalty", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        customer_id: pointsModalCust.id,
        points: Number(pointsForm.points),
        reason: pointsForm.reason,
      }),
    });
    if (res.ok) {
      toast.success(t("common.savedSuccess"));
      setPointsModalCust(null);
      setPointsForm({ points: "", reason: "" });
      await loadCustomers();
    } else {
      toast.error(t("errors.forbidden"));
    }
  };

  const openWa = (c: Customer) => {
    const digits = c.phone.replace(/\D/g, "");
    window.open(`https://wa.me/${digits}`, "_blank", "noopener,noreferrer");
  };

  return (
    <div className="space-y-6">
      <PageHeader
        icon={<Users className="h-6 w-6" />}
        title={t("customers.title")}
        subtitle={t("customers.subtitle")}
        action={
          canCreate && (
            <Button variant="accent" onClick={openCreate}>
              <Plus className="h-4 w-4" />
              {t("customers.addCustomer")}
            </Button>
          )
        }
      />

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        <Card className="p-4">
          <div className="text-xs text-slate-500">{t("common.all")}</div>
          <div className="text-xl font-bold mt-1">{customers.length}</div>
        </Card>
        <Card className="p-4">
          <div className="text-xs text-slate-500">{t("customers.individual")}</div>
          <div className="text-xl font-bold mt-1">
            {customers.filter((c) => c.type === "individual").length}
          </div>
        </Card>
        <Card className="p-4">
          <div className="text-xs text-slate-500">{t("customers.company")}</div>
          <div className="text-xl font-bold mt-1">
            {customers.filter((c) => c.type === "company").length}
          </div>
        </Card>
        <Card className="p-4">
          <div className="text-xs text-slate-500">{t("customers.whatsappOptIn")}</div>
          <div className="text-xl font-bold mt-1 text-emerald-600">
            {customers.filter((c) => c.whatsapp_opt_in).length}
          </div>
        </Card>
      </div>

      <Card className="p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="relative w-full sm:w-80">
            <Input
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder={t("common.search")}
              className="ps-9"
            />
            <Search className="h-4 w-4 text-slate-400 absolute start-3 top-3" />
          </div>
          <div className="flex items-center gap-2">
            {(["", "individual", "company"] as const).map((tp) => (
              <Button
                key={tp || "all"}
                size="sm"
                variant={typeFilter === tp ? "accent" : "outline"}
                onClick={() => setTypeFilter(tp)}
              >
                {tp === "" ? t("common.all") : t(`customers.${tp}`)}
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
                <th className="py-2.5 text-start font-medium">{t("customers.type")}</th>
                <th className="py-2.5 text-start font-medium">{t("customers.address")}</th>
                <th className="py-2.5 text-start font-medium">{t("customers.loyaltyPoints")}</th>
                <th className="py-2.5 text-end font-medium">{t("common.actions")}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {customers.map((c) => {
                const addr = [c.flat, c.building, c.road, c.block, c.area].filter(Boolean).join(", ");
                return (
                  <tr key={c.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                    <td className="py-3 font-medium">{c.name}</td>
                    <td className="py-3 font-mono text-xs">{c.phone}</td>
                    <td className="py-3">
                      <Badge variant={c.type === "company" ? "info" : "default"}>
                        {t(`customers.${c.type}`)}
                      </Badge>
                    </td>
                    <td className="py-3 text-slate-500 text-xs max-w-[200px] truncate">{addr || "—"}</td>
                    <td className="py-3">
                      <Badge variant="success">{c.loyalty_points}</Badge>
                    </td>
                    <td className="py-3 text-end space-x-1">
                      <Button size="icon" variant="ghost" onClick={() => openProfile(c.id)} title={t("common.view")}>
                        <Eye className="h-4 w-4" />
                      </Button>
                      {canGrantPoints && (
                        <Button size="icon" variant="ghost" onClick={() => setPointsModalCust(c)} title={t("customers.grantPoints")}>
                          <Award className="h-4 w-4 text-amber-500" />
                        </Button>
                      )}
                      {canWhatsApp && c.whatsapp_opt_in && (
                        <Button size="icon" variant="ghost" onClick={() => openWa(c)} title={t("customers.openWhatsapp")}>
                          <MessageCircle className="h-4 w-4 text-emerald-600" />
                        </Button>
                      )}
                      {canEdit && (
                        <Button size="icon" variant="ghost" onClick={() => openEdit(c)} title={t("common.edit")}>
                          <Edit className="h-4 w-4" />
                        </Button>
                      )}
                      {canDelete && (
                        <Button size="icon" variant="ghost" onClick={() => deleteCustomer(c.id)} title={t("common.delete")}>
                          <Trash2 className="h-4 w-4 text-red-500" />
                        </Button>
                      )}
                    </td>
                  </tr>
                );
              })}
              {customers.length === 0 && (
                <tr>
                  <td colSpan={6} className="py-10 text-center text-slate-500">{t("common.noData")}</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </Card>

      {/* Add/Edit Customer Modal */}
      <Modal
        open={formOpen}
        onClose={() => setFormOpen(false)}
        title={editing ? t("customers.editCustomer") : t("customers.addCustomer")}
        size="lg"
      >
        <form onSubmit={saveCustomer} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1">
              <label className="text-xs font-medium">{t("customers.name")} *</label>
              <Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required />
            </div>
            <div className="space-y-1">
              <label className="text-xs font-medium">{t("customers.phone")} *</label>
              <Input value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} required />
            </div>
            <div className="space-y-1">
              <label className="text-xs font-medium">{t("customers.email")}</label>
              <Input type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
            </div>
            <div className="space-y-1">
              <label className="text-xs font-medium">{t("customers.type")}</label>
              <Select value={form.type} onChange={(e) => setForm({ ...form, type: e.target.value as "individual" | "company" })}>
                <option value="individual">{t("customers.individual")}</option>
                <option value="company">{t("customers.company")}</option>
              </Select>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
            <div className="space-y-1">
              <label className="text-xs font-medium">{t("customers.flat")}</label>
              <Input value={form.flat} onChange={(e) => setForm({ ...form, flat: e.target.value })} />
            </div>
            <div className="space-y-1">
              <label className="text-xs font-medium">{t("customers.building")}</label>
              <Input value={form.building} onChange={(e) => setForm({ ...form, building: e.target.value })} />
            </div>
            <div className="space-y-1">
              <label className="text-xs font-medium">{t("customers.road")}</label>
              <Input value={form.road} onChange={(e) => setForm({ ...form, road: e.target.value })} />
            </div>
            <div className="space-y-1">
              <label className="text-xs font-medium">{t("customers.block")}</label>
              <Input value={form.block} onChange={(e) => setForm({ ...form, block: e.target.value })} />
            </div>
            <div className="space-y-1">
              <label className="text-xs font-medium">{t("customers.area")}</label>
              <Input value={form.area} onChange={(e) => setForm({ ...form, area: e.target.value })} />
            </div>
          </div>

          <Textarea placeholder={t("common.notes")} value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} />

          <label className="flex items-center gap-2 text-sm cursor-pointer">
            <input type="checkbox" checked={form.whatsapp_opt_in} onChange={(e) => setForm({ ...form, whatsapp_opt_in: e.target.checked })} className="h-4 w-4 accent-[var(--oms-accent)]" />
            <span>{t("customers.whatsappOptIn")}</span>
          </label>

          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setFormOpen(false)}>{t("common.cancel")}</Button>
            <Button type="submit" variant="accent">{t("common.save")}</Button>
          </div>
        </form>
      </Modal>

      {/* Customer Profile Modal */}
      <Modal open={Boolean(profile)} onClose={() => setProfile(null)} title={profile?.customer?.name} size="lg">
        {profile && (
          <div className="space-y-4 text-sm">
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 p-4 rounded-xl bg-slate-50 dark:bg-slate-800/60">
              <div><span className="text-xs text-slate-500 block">{t("customers.phone")}</span>{profile.customer.phone}</div>
              <div><span className="text-xs text-slate-500 block">{t("customers.loyaltyPoints")}</span>{profile.customer.loyalty_points}</div>
              <div><span className="text-xs text-slate-500 block">{t("customers.area")}</span>{profile.customer.area || "—"}</div>
            </div>
            <div>
              <h4 className="font-semibold mb-2">{t("customers.ordersTab")} ({profile.orders?.length || 0})</h4>
              <div className="space-y-1 max-h-40 overflow-y-auto">
                {/* eslint-disable-next-line @typescript-eslint/no-explicit-any */}
                {(profile.orders || []).map((o: any) => (
                  <div key={o.id} className="flex justify-between p-2 rounded-lg border border-slate-100 dark:border-slate-800">
                    <span className="font-mono">{o.number}</span>
                    <span>{formatMoney(o.total, settings.currency, settings.localization, locale)}</span>
                  </div>
                ))}
              </div>
            </div>
            <div>
              <h4 className="font-semibold mb-2">{t("customers.repairsTab")} ({profile.repairs?.length || 0})</h4>
              <div className="space-y-1 max-h-32 overflow-y-auto">
                {/* eslint-disable-next-line @typescript-eslint/no-explicit-any */}
                {(profile.repairs || []).map((r: any) => (
                  <div key={r.id} className="flex justify-between p-2 rounded-lg border border-slate-100 dark:border-slate-800">
                    <span className="font-mono">{r.number} — {r.device_type}</span>
                    <Badge>{r.status}</Badge>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </Modal>

      {/* Grant Points Modal */}
      <Modal open={Boolean(pointsModalCust)} onClose={() => setPointsModalCust(null)} title={t("customers.grantPoints")} size="sm">
        <form onSubmit={grantPoints} className="space-y-4">
          <Input
            type="number"
            placeholder={t("customers.pointsAmount")}
            value={pointsForm.points}
            onChange={(e) => setPointsForm({ ...pointsForm, points: e.target.value })}
            required
          />
          <Input
            placeholder={t("customers.pointsReason")}
            value={pointsForm.reason}
            onChange={(e) => setPointsForm({ ...pointsForm, reason: e.target.value })}
            required
          />
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setPointsModalCust(null)}>{t("common.cancel")}</Button>
            <Button type="submit" variant="accent">{t("common.save")}</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
