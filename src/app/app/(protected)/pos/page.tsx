"use client";

import React, { useEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import {
  ShoppingCart,
  Search,
  PauseCircle,
  PlayCircle,
  Trash2,
  Plus,
  Minus,
  Printer,
  CheckCircle2,
} from "lucide-react";
import { useAppContext } from "@/components/providers/app-providers";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input, Select } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Modal } from "@/components/ui/modal";
import { calculateDocumentTotals, formatMoney } from "@/lib/money";
import { pickI18n } from "@/lib/utils";
import { hasPermission } from "@/types/permissions";

interface Product {
  id: string;
  sku: string;
  barcode: string | null;
  name_i18n: Record<string, string>;
  category_id: string | null;
  price: number;
  stock_qty: number;
  track_stock: boolean;
  images: string[];
}

interface Category {
  id: string;
  name_i18n: Record<string, string>;
}

interface Customer {
  id: string;
  name: string;
  phone: string;
}

interface CartItem {
  product_id: string | null;
  name: string;
  qty: number;
  unit_price: number;
  discount: number;
}

interface HeldCart {
  id: string;
  label: string;
  items: CartItem[];
  customerId: string;
  customerNameText: string;
  orderDiscount: number;
  createdAt: string;
}

export default function PosPage() {
  const t = useTranslations();
  const { settings, user, locale } = useAppContext();

  const [products, setProducts] = useState<Product[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [customers, setCustomers] = useState<Customer[]>([]);

  const [q, setQ] = useState("");
  const [catId, setCatId] = useState("");

  const [cart, setCart] = useState<CartItem[]>([]);
  const [customerId, setCustomerId] = useState("");
  const [customerNameText, setCustomerNameText] = useState("");
  const [orderDiscount, setOrderDiscount] = useState(0);

  const [heldCarts, setHeldCarts] = useState<HeldCart[]>([]);
  const [heldModalOpen, setHeldModalOpen] = useState(false);

  const [checkoutOpen, setCheckoutOpen] = useState(false);
  const [payMethod, setPayMethod] = useState<"cash" | "card" | "bank" | "benefit" | "split">("cash");
  const [cashReceived, setCashReceived] = useState("");
  const [splitCash, setSplitCash] = useState("");
  const [splitCard, setSplitCard] = useState("");
  const [submitting, setSubmitting] = useState(false);

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [completedOrder, setCompletedOrder] = useState<any | null>(null);
  const [printMode, setPrintMode] = useState<"80mm" | "a4">("80mm");

  const searchRef = useRef<HTMLInputElement>(null);
  const canDiscount = hasPermission(user, "pos", "discount");

  useEffect(() => {
    Promise.all([
      fetch("/api/products").then((r) => r.json()),
      fetch("/api/categories").then((r) => r.json()),
      fetch("/api/customers").then((r) => r.json()),
    ]).then(([p, c, cu]) => {
      setProducts((p.products || []).filter((x: Product) => x));
      setCategories(c.categories || []);
      setCustomers(cu.customers || []);
    });
  }, []);

  const filteredProducts = products.filter((p) => {
    if (catId && p.category_id !== catId) return false;
    if (!q.trim()) return true;
    const term = q.trim().toLowerCase();
    return (
      p.sku.toLowerCase().includes(term) ||
      (p.barcode && p.barcode.toLowerCase().includes(term)) ||
      pickI18n(p.name_i18n, locale).toLowerCase().includes(term)
    );
  });

  const addToCart = (p: Product) => {
    const name = pickI18n(p.name_i18n, locale);
    setCart((prev) => {
      const idx = prev.findIndex((i) => i.product_id === p.id);
      if (idx >= 0) {
        const next = [...prev];
        next[idx] = { ...next[idx], qty: next[idx].qty + 1 };
        return next;
      }
      return [...prev, { product_id: p.id, name, qty: 1, unit_price: Number(p.price), discount: 0 }];
    });
  };

  // Barcode wedge Enter key support
  const handleSearchKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Enter" && q.trim()) {
      const term = q.trim().toLowerCase();
      const exact = products.find(
        (p) => p.barcode?.toLowerCase() === term || p.sku.toLowerCase() === term
      );
      if (exact) {
        e.preventDefault();
        addToCart(exact);
        setQ("");
      }
    }
  };

  const totals = calculateDocumentTotals(
    cart.map((c) => ({ qty: c.qty, unitPrice: c.unit_price, discount: c.discount })),
    canDiscount ? orderDiscount : 0,
    settings.currency
  );

  const fmt = (n: number) => formatMoney(n, settings.currency, settings.localization, locale);

  const holdCurrentCart = () => {
    if (cart.length === 0) return;
    setHeldCarts((prev) => [
      ...prev,
      {
        id: crypto.randomUUID(),
        label: customerNameText || `${t("pos.walkInCustomer")} #${prev.length + 1}`,
        items: cart,
        customerId,
        customerNameText,
        orderDiscount,
        createdAt: new Date().toLocaleTimeString(),
      },
    ]);
    setCart([]);
    setCustomerId("");
    setCustomerNameText("");
    setOrderDiscount(0);
  };

  const resumeHeldCart = (held: HeldCart) => {
    setCart(held.items);
    setCustomerId(held.customerId);
    setCustomerNameText(held.customerNameText);
    setOrderDiscount(held.orderDiscount);
    setHeldCarts((prev) => prev.filter((h) => h.id !== held.id));
    setHeldModalOpen(false);
  };

  const completeSale = async () => {
    if (cart.length === 0) return;
    setSubmitting(true);
    try {
      const payments =
        payMethod === "split"
          ? [
              { method: "cash", amount: Number(splitCash) || 0 },
              { method: "card", amount: Number(splitCard) || 0 },
            ]
          : [{ method: payMethod, amount: totals.total }];

      const res = await fetch("/api/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          customer_id: customerId || null,
          customer_name_text: customerNameText.trim() || null,
          payment_method: payMethod,
          payments,
          discount: canDiscount ? orderDiscount : 0,
          paid: totals.total,
          source: "pos",
          items: cart,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        toast.error(t(data.errorKey || "errors.serverError"));
        return;
      }

      toast.success(t("pos.saleCompleted"));
      setCompletedOrder(data.order);
      setCheckoutOpen(false);
      setCart([]);
      setCustomerId("");
      setCustomerNameText("");
      setOrderDiscount(0);
      setCashReceived("");
    } finally {
      setSubmitting(false);
    }
  };

  const changeDue =
    payMethod === "cash" && Number(cashReceived) > totals.total
      ? Number(cashReceived) - totals.total
      : 0;

  const brandName = pickI18n(settings.business.name, locale);
  const logo = settings.business.logoLight;

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 no-print">
        {/* Left/Start: Product Grid */}
        <div className="lg:col-span-7 xl:col-span-8 space-y-4">
          <Card className="p-4 space-y-3">
            <div className="flex flex-wrap items-center gap-3">
              <div className="relative flex-1 min-w-[220px]">
                <Input
                  ref={searchRef}
                  value={q}
                  onChange={(e) => setQ(e.target.value)}
                  onKeyDown={handleSearchKeyDown}
                  placeholder={t("pos.searchPlaceholder")}
                  className="ps-9"
                  autoFocus
                />
                <Search className="h-4 w-4 text-slate-400 absolute start-3 top-3" />
              </div>
              <Button
                variant="outline"
                size="sm"
                onClick={() => setHeldModalOpen(true)}
                disabled={heldCarts.length === 0}
              >
                <PlayCircle className="h-4 w-4" />
                {t("pos.heldOrders", { count: heldCarts.length })}
              </Button>
            </div>

            <div className="flex items-center gap-2 overflow-x-auto pb-1">
              <Button
                size="sm"
                variant={catId === "" ? "accent" : "outline"}
                onClick={() => setCatId("")}
              >
                {t("pos.allCategories")}
              </Button>
              {categories.map((c) => (
                <Button
                  key={c.id}
                  size="sm"
                  variant={catId === c.id ? "accent" : "outline"}
                  onClick={() => setCatId(c.id)}
                >
                  {pickI18n(c.name_i18n, locale)}
                </Button>
              ))}
            </div>
          </Card>

          <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-4 gap-3">
            {filteredProducts.map((p) => (
              <button
                key={p.id}
                onClick={() => addToCart(p)}
                className="text-start rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-3 hover:border-[var(--oms-accent)] transition-all shadow-xs flex flex-col justify-between gap-2 cursor-pointer"
              >
                <div className="space-y-1.5">
                  {p.images?.[0] && (
                    <div className="h-24 w-full rounded-xl bg-slate-100 dark:bg-slate-800 overflow-hidden">
                      <img
                        src={p.images[0]}
                        alt={pickI18n(p.name_i18n, locale)}
                        className="h-full w-full object-cover"
                      />
                    </div>
                  )}
                  <div className="text-[11px] font-mono text-slate-400">{p.sku}</div>
                  <div className="text-sm font-semibold line-clamp-2">
                    {pickI18n(p.name_i18n, locale)}
                  </div>
                </div>
                <div className="flex items-center justify-between pt-2 border-t border-slate-100 dark:border-slate-800">
                  <span className="font-bold text-sm text-[var(--oms-accent)]">
                    {fmt(p.price)}
                  </span>
                  {p.track_stock && (
                    <Badge variant={p.stock_qty <= 0 ? "danger" : "default"}>
                      {p.stock_qty}
                    </Badge>
                  )}
                </div>
              </button>
            ))}
          </div>
        </div>

        {/* Right/End: Cart Panel */}
        <Card className="lg:col-span-5 xl:col-span-4 p-4 flex flex-col justify-between h-fit lg:sticky lg:top-20 space-y-4">
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="font-bold flex items-center gap-2">
                <ShoppingCart className="h-5 w-5 text-[var(--oms-accent)]" />
                {t("pos.cart")}
              </h2>
              <div className="flex items-center gap-1">
                <Button size="sm" variant="ghost" onClick={holdCurrentCart} disabled={cart.length === 0}>
                  <PauseCircle className="h-4 w-4" />
                  {t("pos.holdOrder")}
                </Button>
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() => setCart([])}
                  disabled={cart.length === 0}
                >
                  <Trash2 className="h-4 w-4 text-red-500" />
                </Button>
              </div>
            </div>

            {/* Optional Customer Picker — never auto-fills phone */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <Select
                value={customerId}
                onChange={(e) => {
                  const id = e.target.value;
                  setCustomerId(id);
                  const found = customers.find((c) => c.id === id);
                  if (found) setCustomerNameText(found.name);
                }}
              >
                <option value="">{t("pos.walkInCustomer")}</option>
                {customers.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name} ({c.phone})
                  </option>
                ))}
              </Select>
              <Input
                value={customerNameText}
                onChange={(e) => setCustomerNameText(e.target.value)}
                placeholder={t("pos.customerNameOptional")}
              />
            </div>

            {/* Cart Items */}
            <div className="divide-y divide-slate-100 dark:divide-slate-800 max-h-[340px] overflow-y-auto">
              {cart.length === 0 ? (
                <div className="py-10 text-center text-sm text-slate-400">
                  {t("pos.emptyCart")}
                </div>
              ) : (
                cart.map((item, idx) => (
                  <div key={`${item.product_id}-${idx}`} className="py-2.5 space-y-1.5">
                    <div className="flex items-start justify-between gap-2">
                      <span className="text-sm font-medium">{item.name}</span>
                      <span className="text-sm font-semibold shrink-0">
                        {fmt(item.qty * item.unit_price - item.discount)}
                      </span>
                    </div>
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-1">
                        <button
                          onClick={() =>
                            setCart((prev) =>
                              prev
                                .map((c, i) => (i === idx ? { ...c, qty: c.qty - 1 } : c))
                                .filter((c) => c.qty > 0)
                            )
                          }
                          className="h-7 w-7 rounded-lg border flex items-center justify-center hover:bg-slate-100 cursor-pointer"
                        >
                          <Minus className="h-3 w-3" />
                        </button>
                        <span className="w-8 text-center text-xs font-mono">{item.qty}</span>
                        <button
                          onClick={() =>
                            setCart((prev) =>
                              prev.map((c, i) => (i === idx ? { ...c, qty: c.qty + 1 } : c))
                            )
                          }
                          className="h-7 w-7 rounded-lg border flex items-center justify-center hover:bg-slate-100 cursor-pointer"
                        >
                          <Plus className="h-3 w-3" />
                        </button>
                      </div>
                      {canDiscount && (
                        <Input
                          type="number"
                          step="0.01"
                          min="0"
                          placeholder={t("pos.lineDiscount")}
                          value={item.discount || ""}
                          onChange={(e) => {
                            const val = Math.max(0, Number(e.target.value) || 0);
                            setCart((prev) =>
                              prev.map((c, i) => (i === idx ? { ...c, discount: val } : c))
                            );
                          }}
                          className="h-7 w-24 text-xs"
                        />
                      )}
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>

          <div className="pt-3 border-t border-slate-200 dark:border-slate-800 space-y-2 text-sm">
            <div className="flex justify-between text-slate-500">
              <span>{t("common.subtotal")}</span>
              <span>{fmt(totals.subtotal)}</span>
            </div>
            {canDiscount && (
              <div className="flex items-center justify-between gap-2 text-slate-500">
                <span>{t("pos.orderDiscount")}</span>
                <Input
                  type="number"
                  step="0.01"
                  min="0"
                  value={orderDiscount || ""}
                  onChange={(e) => setOrderDiscount(Math.max(0, Number(e.target.value) || 0))}
                  className="h-8 w-28 text-end"
                />
              </div>
            )}
            {settings.currency.vatEnabled && (
              <div className="flex justify-between text-slate-500">
                <span>{t("common.vat")} ({settings.currency.vatPercent}%)</span>
                <span>{fmt(totals.vatAmount)}</span>
              </div>
            )}
            <div className="flex justify-between text-lg font-bold pt-1">
              <span>{t("common.total")}</span>
              <span className="text-[var(--oms-accent)]">{fmt(totals.total)}</span>
            </div>

            <Button
              variant="accent"
              size="lg"
              className="w-full mt-2"
              disabled={cart.length === 0}
              onClick={() => setCheckoutOpen(true)}
            >
              {t("pos.checkout")}
            </Button>
          </div>
        </Card>
      </div>

      {/* Checkout Modal */}
      <Modal open={checkoutOpen} onClose={() => setCheckoutOpen(false)} title={t("pos.checkout")}>
        <div className="space-y-4">
          <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800 flex justify-between items-center">
            <span className="font-medium">{t("common.total")}</span>
            <span className="text-2xl font-bold text-[var(--oms-accent)]">{fmt(totals.total)}</span>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
            {(["cash", "card", "bank", "benefit", "split"] as const).map((m) => (
              <Button
                key={m}
                type="button"
                variant={payMethod === m ? "accent" : "outline"}
                size="sm"
                onClick={() => setPayMethod(m)}
              >
                {t(`pos.${m}`)}
              </Button>
            ))}
          </div>

          {payMethod === "cash" && (
            <div className="space-y-2">
              <label className="text-xs font-medium">{t("pos.cashReceived")}</label>
              <Input
                type="number"
                step="0.001"
                value={cashReceived}
                onChange={(e) => setCashReceived(e.target.value)}
                placeholder={String(totals.total)}
              />
              {changeDue > 0 && (
                <div className="p-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 flex justify-between font-semibold">
                  <span>{t("pos.changeDue")}</span>
                  <span>{fmt(changeDue)}</span>
                </div>
              )}
            </div>
          )}

          {payMethod === "split" && (
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <label className="text-xs font-medium">{t("pos.cash")}</label>
                <Input type="number" step="0.001" value={splitCash} onChange={(e) => setSplitCash(e.target.value)} />
              </div>
              <div className="space-y-1">
                <label className="text-xs font-medium">{t("pos.card")}</label>
                <Input type="number" step="0.001" value={splitCard} onChange={(e) => setSplitCard(e.target.value)} />
              </div>
            </div>
          )}

          <div className="flex justify-end gap-2 pt-2">
            <Button variant="outline" onClick={() => setCheckoutOpen(false)}>
              {t("common.cancel")}
            </Button>
            <Button variant="accent" onClick={completeSale} disabled={submitting}>
              {submitting ? t("common.loading") : t("pos.completeSale")}
            </Button>
          </div>
        </div>
      </Modal>

      {/* Held Carts Modal */}
      <Modal open={heldModalOpen} onClose={() => setHeldModalOpen(false)} title={t("pos.heldOrders", { count: heldCarts.length })}>
        <div className="space-y-2">
          {heldCarts.map((h) => (
            <div key={h.id} className="p-3 rounded-xl border flex items-center justify-between">
              <div>
                <div className="font-medium text-sm">{h.label}</div>
                <div className="text-xs text-slate-500">
                  {h.items.length} items · {h.createdAt}
                </div>
              </div>
              <Button size="sm" variant="accent" onClick={() => resumeHeldCart(h)}>
                {t("pos.resumeOrder")}
              </Button>
            </div>
          ))}
        </div>
      </Modal>

      {/* Completed Sale & Printable Receipt (80mm / A4) */}
      {completedOrder && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 flex items-center justify-center p-4">
          <Card className="w-full max-w-lg p-6 space-y-4 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between no-print">
              <div className="flex items-center gap-2 text-emerald-600 font-semibold">
                <CheckCircle2 className="h-5 w-5" />
                <span>{t("pos.saleCompleted")}</span>
              </div>
              <div className="flex items-center gap-2">
                <Button size="sm" variant={printMode === "80mm" ? "accent" : "outline"} onClick={() => setPrintMode("80mm")}>
                  80mm
                </Button>
                <Button size="sm" variant={printMode === "a4" ? "accent" : "outline"} onClick={() => setPrintMode("a4")}>
                  A4
                </Button>
              </div>
            </div>

            {/* Printable Receipt Content (single-language consistent labels, full item names) */}
            <div className={printMode === "80mm" ? "print-80mm p-4 border rounded-xl bg-white text-black space-y-3" : "p-6 border rounded-xl bg-white text-black space-y-4"}>
              <div className="text-center space-y-1 border-b pb-3">
                {logo && <img src={logo} alt={brandName} className="h-10 mx-auto object-contain" />}
                <div className="font-bold text-base">{brandName}</div>
                <div className="text-xs text-slate-600">{pickI18n(settings.business.address, locale)}</div>
                <div className="text-xs text-slate-600">{settings.business.phone}</div>
                {settings.business.vatNumber && (
                  <div className="text-xs">{t("common.vat")}: {settings.business.vatNumber}</div>
                )}
              </div>

              <div className="flex justify-between text-xs">
                <span>{t("orders.orderNumber")}: <strong>{completedOrder.number}</strong></span>
                <span>{new Date(completedOrder.created_at).toLocaleString()}</span>
              </div>
              <div className="flex justify-between text-xs">
                <span>{t("orders.cashier")}: {user?.name}</span>
                <span>{t("orders.customer")}: {completedOrder.customer_name_text || t("pos.walkInCustomer")}</span>
              </div>

              <table className="w-full text-xs border-y py-2">
                <thead>
                  <tr className="border-b">
                    <th className="py-1 text-start">{t("inventory.products")}</th>
                    <th className="py-1 text-center">{t("pos.qty")}</th>
                    <th className="py-1 text-end">{t("common.total")}</th>
                  </tr>
                </thead>
                <tbody>
                  {/* eslint-disable-next-line @typescript-eslint/no-explicit-any */}
                  {(completedOrder.order_items || []).map((it: any) => (
                    <tr key={it.id} className="border-b border-dashed">
                      <td className="py-1.5">{it.name}</td>
                      <td className="py-1.5 text-center">{it.qty}</td>
                      <td className="py-1.5 text-end">{fmt(it.qty * it.unit_price - (it.discount || 0))}</td>
                    </tr>
                  ))}
                </tbody>
              </table>

              <div className="space-y-1 text-xs">
                <div className="flex justify-between">
                  <span>{t("common.subtotal")}</span>
                  <span>{fmt(completedOrder.subtotal)}</span>
                </div>
                {Number(completedOrder.discount) > 0 && (
                  <div className="flex justify-between">
                    <span>{t("common.discount")}</span>
                    <span>-{fmt(completedOrder.discount)}</span>
                  </div>
                )}
                {Number(completedOrder.tax) > 0 && (
                  <div className="flex justify-between">
                    <span>{t("common.vat")}</span>
                    <span>{fmt(completedOrder.tax)}</span>
                  </div>
                )}
                <div className="flex justify-between font-bold text-sm pt-1 border-t">
                  <span>{t("common.total")}</span>
                  <span>{fmt(completedOrder.total)}</span>
                </div>
                <div className="flex justify-between text-slate-600">
                  <span>{t("orders.paymentMethod")}</span>
                  <span>{t(`pos.${completedOrder.payment_method}`)}</span>
                </div>
              </div>

              <div className="text-center text-[11px] text-slate-600 pt-3 border-t">
                {pickI18n(settings.documents.receiptFooter, locale)}
              </div>
            </div>

            <div className="flex justify-end gap-2 no-print">
              <Button variant="outline" onClick={() => setCompletedOrder(null)}>
                {t("pos.newSale")}
              </Button>
              <Button variant="accent" onClick={() => window.print()}>
                <Printer className="h-4 w-4" />
                {t("common.print")}
              </Button>
            </div>
          </Card>
        </div>
      )}
    </div>
  );
}
