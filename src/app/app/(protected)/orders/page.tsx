"use client";

import React, { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { ClipboardList, Search, Eye, Trash2, Printer, CreditCard } from "lucide-react";
import { useAppContext } from "@/components/providers/app-providers";
import { PageHeader } from "@/components/ui/page-header";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input, Select } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Modal } from "@/components/ui/modal";
import { formatMoney } from "@/lib/money";
import { pickI18n } from "@/lib/utils";
import { canViewProfit, hasPermission } from "@/types/permissions";

interface OrderRow {
  id: string;
  number: string;
  customer_name_text: string | null;
  status: string;
  payment_method: string;
  subtotal: number;
  discount: number;
  tax: number;
  total: number;
  paid: number;
  balance: number;
  source: string;
  notes: string | null;
  created_at: string;
  customers?: { name: string; phone: string } | null;
  users?: { name: string } | null;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  order_items?: any[];
}

export default function OrdersPage() {
  const t = useTranslations();
  const { settings, user, locale } = useAppContext();

  const [orders, setOrders] = useState<OrderRow[]>([]);
  const [q, setQ] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [selected, setSelected] = useState<OrderRow | null>(null);
  const [payAmount, setPayAmount] = useState("");
  const [payMethod, setPayMethod] = useState("cash");

  const showProfit = canViewProfit(user);
  const canEdit = hasPermission(user, "orders", "edit");
  const canDelete = hasPermission(user, "orders", "delete");
  const canRefund = hasPermission(user, "orders", "refund");

  const loadOrders = async () => {
    const params = new URLSearchParams();
    if (q) params.set("q", q);
    if (statusFilter) params.set("status", statusFilter);
    const res = await fetch(`/api/orders?${params.toString()}`);
    if (res.ok) {
      const data = await res.json();
      setOrders(data.orders || []);
    }
  };

  useEffect(() => {
    loadOrders();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [q, statusFilter]);

  const fmt = (n: number) => formatMoney(n, settings.currency, settings.localization, locale);

  const totalRevenue = orders
    .filter((o) => o.status !== "cancelled")
    .reduce((s, o) => s + Number(o.total || 0), 0);

  const updateOrder = async (id: string, payload: Record<string, unknown>) => {
    const res = await fetch("/api/orders", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, ...payload }),
    });
    if (res.ok) {
      const data = await res.json();
      setSelected(data.order);
      toast.success(t("common.updatedSuccess"));
      await loadOrders();
    } else {
      toast.error(t("errors.forbidden"));
    }
  };

  const deleteOrder = async (id: string) => {
    if (!confirm(t("common.confirmDelete"))) return;
    const res = await fetch(`/api/orders?id=${id}`, { method: "DELETE" });
    if (res.ok) {
      toast.success(t("common.deletedSuccess"));
      setSelected(null);
      await loadOrders();
    }
  };

  const badgeForStatus = (st: string) => {
    if (st === "completed") return "success";
    if (st === "pending" || st === "processing") return "warning";
    if (st === "cancelled" || st === "refunded") return "danger";
    return "default";
  };

  return (
    <div className="space-y-6">
      <PageHeader
        icon={<ClipboardList className="h-6 w-6" />}
        title={t("orders.title")}
        subtitle={t("orders.subtitle")}
      />

      {showProfit && (
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 no-print">
          <Card className="p-4">
            <div className="text-xs text-slate-500">{t("orders.totalRevenue")}</div>
            <div className="text-xl font-bold mt-1 text-[var(--oms-accent)]">{fmt(totalRevenue)}</div>
          </Card>
          <Card className="p-4">
            <div className="text-xs text-slate-500">{t("dashboard.orderCount")}</div>
            <div className="text-xl font-bold mt-1">{orders.length}</div>
          </Card>
        </div>
      )}

      <Card className="p-5 space-y-4 no-print">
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
          <div className="flex flex-wrap gap-2">
            {["", "pending", "processing", "completed", "cancelled", "refunded"].map((st) => (
              <Button
                key={st || "all"}
                size="sm"
                variant={statusFilter === st ? "accent" : "outline"}
                onClick={() => setStatusFilter(st)}
              >
                {st === "" ? t("common.all") : t(`orders.statuses.${st}`)}
              </Button>
            ))}
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500">
                <th className="py-2.5 text-start font-medium">{t("orders.orderNumber")}</th>
                <th className="py-2.5 text-start font-medium">{t("common.date")}</th>
                <th className="py-2.5 text-start font-medium">{t("orders.customer")}</th>
                <th className="py-2.5 text-start font-medium">{t("orders.source")}</th>
                <th className="py-2.5 text-start font-medium">{t("common.status")}</th>
                <th className="py-2.5 text-start font-medium">{t("common.total")}</th>
                <th className="py-2.5 text-end font-medium">{t("common.actions")}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {orders.map((o) => (
                <tr key={o.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                  <td className="py-3 font-mono font-semibold">{o.number}</td>
                  <td className="py-3 text-xs text-slate-500">{new Date(o.created_at).toLocaleDateString()}</td>
                  <td className="py-3">{o.customers?.name || o.customer_name_text || t("pos.walkInCustomer")}</td>
                  <td className="py-3"><Badge>{o.source}</Badge></td>
                  <td className="py-3">
                    <Badge variant={badgeForStatus(o.status)}>{t(`orders.statuses.${o.status}`)}</Badge>
                  </td>
                  <td className="py-3 font-semibold">{fmt(o.total)}</td>
                  <td className="py-3 text-end space-x-1">
                    <Button size="icon" variant="ghost" onClick={() => setSelected(o)}>
                      <Eye className="h-4 w-4" />
                    </Button>
                    {canDelete && (
                      <Button size="icon" variant="ghost" onClick={() => deleteOrder(o.id)}>
                        <Trash2 className="h-4 w-4 text-red-500" />
                      </Button>
                    )}
                  </td>
                </tr>
              ))}
              {orders.length === 0 && (
                <tr>
                  <td colSpan={7} className="py-10 text-center text-slate-500">{t("common.noData")}</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </Card>

      {/* Order Detail & Print Modal */}
      <Modal open={Boolean(selected)} onClose={() => setSelected(null)} title={selected?.number} size="lg">
        {selected && (
          <div className="space-y-4 text-sm">
            <div className="p-4 border rounded-xl bg-white text-black space-y-3">
              <div className="flex justify-between items-start border-b pb-3">
                <div>
                  <div className="font-bold text-base">{pickI18n(settings.business.name, locale)}</div>
                  <div className="text-xs text-slate-500">{settings.business.phone}</div>
                </div>
                <div className="text-end text-xs">
                  <div className="font-bold text-sm">{selected.number}</div>
                  <div>{new Date(selected.created_at).toLocaleString()}</div>
                </div>
              </div>

              <table className="w-full text-xs">
                <thead>
                  <tr className="border-b">
                    <th className="py-1.5 text-start">{t("inventory.products")}</th>
                    <th className="py-1.5 text-center">{t("pos.qty")}</th>
                    <th className="py-1.5 text-end">{t("common.total")}</th>
                  </tr>
                </thead>
                <tbody>
                  {(selected.order_items || []).map((it) => (
                    <tr key={it.id} className="border-b">
                      <td className="py-1.5">{it.name}</td>
                      <td className="py-1.5 text-center">{it.qty}</td>
                      <td className="py-1.5 text-end">{fmt(it.qty * it.unit_price - (it.discount || 0))}</td>
                    </tr>
                  ))}
                </tbody>
              </table>

              <div className="flex justify-between font-bold text-sm pt-2">
                <span>{t("common.total")}</span>
                <span>{fmt(selected.total)}</span>
              </div>
              <div className="flex justify-between text-xs text-slate-600">
                <span>{t("orders.paid")}: {fmt(selected.paid)}</span>
                <span>{t("orders.balance")}: {fmt(selected.balance)}</span>
              </div>
            </div>

            {canEdit && (
              <div className="flex flex-wrap items-center justify-between gap-3 pt-2 no-print">
                <div className="flex items-center gap-2">
                  <Select
                    value={selected.status}
                    onChange={(e) => updateOrder(selected.id, { status: e.target.value })}
                    className="w-40"
                  >
                    <option value="pending">{t("orders.statuses.pending")}</option>
                    <option value="processing">{t("orders.statuses.processing")}</option>
                    <option value="completed">{t("orders.statuses.completed")}</option>
                    <option value="cancelled">{t("orders.statuses.cancelled")}</option>
                    {canRefund && <option value="refunded">{t("orders.statuses.refunded")}</option>}
                  </Select>
                </div>

                {Number(selected.balance) > 0 && (
                  <div className="flex items-center gap-2">
                    <Input
                      type="number"
                      step="0.001"
                      placeholder={t("orders.addPayment")}
                      value={payAmount}
                      onChange={(e) => setPayAmount(e.target.value)}
                      className="w-32"
                    />
                    <Select value={payMethod} onChange={(e) => setPayMethod(e.target.value)} className="w-28">
                      <option value="cash">{t("pos.cash")}</option>
                      <option value="card">{t("pos.card")}</option>
                      <option value="bank">{t("pos.bank")}</option>
                    </Select>
                    <Button
                      size="sm"
                      variant="accent"
                      onClick={() => {
                        if (Number(payAmount) > 0) {
                          updateOrder(selected.id, {
                            addPayment: { method: payMethod, amount: Number(payAmount) },
                          });
                          setPayAmount("");
                        }
                      }}
                    >
                      <CreditCard className="h-4 w-4" />
                      {t("orders.addPayment")}
                    </Button>
                  </div>
                )}

                <Button variant="outline" size="sm" onClick={() => window.print()}>
                  <Printer className="h-4 w-4" />
                  {t("orders.printInvoice")}
                </Button>
              </div>
            )}
          </div>
        )}
      </Modal>
    </div>
  );
}
