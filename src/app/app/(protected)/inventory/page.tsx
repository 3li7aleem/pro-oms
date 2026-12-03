"use client";

import React, { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import {
  Package,
  Plus,
  Search,
  Edit,
  Trash2,
  ArrowUpDown,
  Barcode,
  Download,
  FolderTree,
} from "lucide-react";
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

interface Category {
  id: string;
  name_i18n: Record<string, string>;
  sort: number;
}

interface Product {
  id: string;
  sku: string;
  barcode: string | null;
  name_i18n: Record<string, string>;
  description_i18n: Record<string, string>;
  category_id: string | null;
  brand: string | null;
  unit: string;
  images: string[];
  price: number;
  cost?: number;
  tax_rate: number | null;
  track_stock: boolean;
  stock_qty: number;
  min_stock: number;
  active: boolean;
  show_on_storefront: boolean;
  categories?: { id: string; name_i18n: Record<string, string> } | null;
}

interface Movement {
  id: string;
  qty: number;
  type: string;
  note: string | null;
  created_at: string;
  products?: { sku: string; name_i18n: Record<string, string> };
}

export default function InventoryPage() {
  const t = useTranslations();
  const { settings, user, locale } = useAppContext();

  const [tab, setTab] = useState<"products" | "categories" | "movements">("products");
  const [products, setProducts] = useState<Product[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [movements, setMovements] = useState<Movement[]>([]);
  const [q, setQ] = useState("");
  const [lowStockOnly, setLowStockOnly] = useState(false);

  const [prodModalOpen, setProdModalOpen] = useState(false);
  const [editingProd, setEditingProd] = useState<Product | null>(null);
  const [prodForm, setProdForm] = useState({
    sku: "",
    barcode: "",
    nameEn: "",
    nameAr: "",
    descEn: "",
    descAr: "",
    category_id: "",
    brand: "",
    unit: "pcs",
    imageUrl: "",
    price: "",
    cost: "",
    stock_qty: "0",
    min_stock: "5",
    track_stock: true,
    active: true,
    show_on_storefront: true,
  });

  const [catModalOpen, setCatModalOpen] = useState(false);
  const [catForm, setCatForm] = useState({ nameEn: "", nameAr: "", sort: "0" });

  const [stockModalProd, setStockModalProd] = useState<Product | null>(null);
  const [stockForm, setStockForm] = useState({ qty: "", type: "purchase" as "purchase" | "adjustment" | "return", note: "" });

  const [barcodeProd, setBarcodeProd] = useState<Product | null>(null);

  const showCost = canViewCost(user);
  const canCreate = hasPermission(user, "inventory", "create");
  const canEdit = hasPermission(user, "inventory", "edit");
  const canDelete = hasPermission(user, "inventory", "delete");
  const canExport = hasPermission(user, "inventory", "export");

  const loadAll = async () => {
    const params = new URLSearchParams();
    if (q) params.set("q", q);
    if (lowStockOnly) params.set("lowStock", "1");

    const [pRes, cRes, mRes] = await Promise.all([
      fetch(`/api/products?${params.toString()}`),
      fetch("/api/categories"),
      fetch("/api/stock-movements"),
    ]);
    if (pRes.ok) {
      const pd = await pRes.json();
      setProducts(pd.products || []);
    }
    if (cRes.ok) {
      const cd = await cRes.json();
      setCategories(cd.categories || []);
    }
    if (mRes.ok) {
      const md = await mRes.json();
      setMovements(md.movements || []);
    }
  };

  useEffect(() => {
    loadAll();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [q, lowStockOnly]);

  const openCreateProd = () => {
    setEditingProd(null);
    setProdForm({
      sku: "",
      barcode: "",
      nameEn: "",
      nameAr: "",
      descEn: "",
      descAr: "",
      category_id: categories[0]?.id || "",
      brand: "",
      unit: "pcs",
      imageUrl: "",
      price: "",
      cost: "",
      stock_qty: "0",
      min_stock: "5",
      track_stock: true,
      active: true,
      show_on_storefront: true,
    });
    setProdModalOpen(true);
  };

  const openEditProd = (p: Product) => {
    setEditingProd(p);
    setProdForm({
      sku: p.sku,
      barcode: p.barcode || "",
      nameEn: p.name_i18n?.en || "",
      nameAr: p.name_i18n?.ar || "",
      descEn: p.description_i18n?.en || "",
      descAr: p.description_i18n?.ar || "",
      category_id: p.category_id || "",
      brand: p.brand || "",
      unit: p.unit || "pcs",
      imageUrl: p.images?.[0] || "",
      price: String(p.price),
      cost: p.cost !== undefined ? String(p.cost) : "",
      stock_qty: String(p.stock_qty),
      min_stock: String(p.min_stock),
      track_stock: p.track_stock,
      active: p.active,
      show_on_storefront: p.show_on_storefront,
    });
    setProdModalOpen(true);
  };

  const saveProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    const priceNum = Number(prodForm.price);
    if (!priceNum || priceNum <= 0) {
      toast.error(t("errors.validationError"));
      return;
    }

    const payload = {
      ...(editingProd ? { id: editingProd.id } : {}),
      sku: prodForm.sku.trim(),
      barcode: prodForm.barcode.trim() || null,
      name_i18n: { en: prodForm.nameEn, ar: prodForm.nameAr || prodForm.nameEn },
      description_i18n: { en: prodForm.descEn, ar: prodForm.descAr },
      category_id: prodForm.category_id || null,
      brand: prodForm.brand.trim() || null,
      unit: prodForm.unit || "pcs",
      images: prodForm.imageUrl.trim() ? [prodForm.imageUrl.trim()] : [],
      price: priceNum,
      ...(showCost && prodForm.cost !== "" ? { cost: Number(prodForm.cost) } : {}),
      stock_qty: Number(prodForm.stock_qty) || 0,
      min_stock: Number(prodForm.min_stock) || 0,
      track_stock: prodForm.track_stock,
      active: prodForm.active,
      show_on_storefront: prodForm.show_on_storefront,
    };

    const res = await fetch("/api/products", {
      method: editingProd ? "PUT" : "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });

    if (res.ok) {
      toast.success(t("common.savedSuccess"));
      setProdModalOpen(false);
      await loadAll();
    } else {
      const err = await res.json();
      toast.error(t(err.errorKey || "errors.serverError"));
    }
  };

  const deleteProduct = async (id: string) => {
    if (!confirm(t("common.confirmDelete"))) return;
    const res = await fetch(`/api/products?id=${id}`, { method: "DELETE" });
    if (res.ok) {
      toast.success(t("common.deletedSuccess"));
      await loadAll();
    } else {
      toast.error(t("errors.forbidden"));
    }
  };

  const saveCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch("/api/categories", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name_i18n: { en: catForm.nameEn, ar: catForm.nameAr || catForm.nameEn },
        sort: Number(catForm.sort) || 0,
      }),
    });
    if (res.ok) {
      toast.success(t("common.savedSuccess"));
      setCatModalOpen(false);
      setCatForm({ nameEn: "", nameAr: "", sort: "0" });
      await loadAll();
    }
  };

  const saveStockAdjustment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!stockModalProd) return;
    const qtyNum = Number(stockForm.qty);
    if (!qtyNum) return;

    const res = await fetch("/api/stock-movements", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        product_id: stockModalProd.id,
        qty: qtyNum,
        type: stockForm.type,
        note: stockForm.note,
      }),
    });

    if (res.ok) {
      toast.success(t("common.updatedSuccess"));
      setStockModalProd(null);
      setStockForm({ qty: "", type: "purchase", note: "" });
      await loadAll();
    }
  };

  const fmt = (n: number) => formatMoney(n, settings.currency, settings.localization, locale);

  return (
    <div className="space-y-6">
      <PageHeader
        icon={<Package className="h-6 w-6" />}
        title={t("inventory.title")}
        subtitle={t("inventory.subtitle")}
        action={
          <div className="flex items-center gap-2">
            {canExport && (
              <Button variant="outline" size="sm" onClick={() => window.open("/api/export?entity=products", "_blank")}>
                <Download className="h-4 w-4" />
                {t("inventory.exportCsv")}
              </Button>
            )}
            {canCreate && (
              <Button variant="accent" onClick={openCreateProd}>
                <Plus className="h-4 w-4" />
                {t("inventory.addProduct")}
              </Button>
            )}
          </div>
        }
      />

      <div className="flex flex-wrap gap-2">
        <Button variant={tab === "products" ? "accent" : "outline"} size="sm" onClick={() => setTab("products")}>
          {t("inventory.products")} ({products.length})
        </Button>
        <Button variant={tab === "categories" ? "accent" : "outline"} size="sm" onClick={() => setTab("categories")}>
          <FolderTree className="h-4 w-4" />
          {t("inventory.categories")} ({categories.length})
        </Button>
        <Button variant={tab === "movements" ? "accent" : "outline"} size="sm" onClick={() => setTab("movements")}>
          <ArrowUpDown className="h-4 w-4" />
          {t("inventory.movements")}
        </Button>
      </div>

      {tab === "products" && (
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
            <label className="flex items-center gap-2 text-sm cursor-pointer">
              <input
                type="checkbox"
                checked={lowStockOnly}
                onChange={(e) => setLowStockOnly(e.target.checked)}
                className="h-4 w-4 accent-[var(--oms-accent)]"
              />
              <span>{t("inventory.lowStockAlerts")}</span>
            </label>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500">
                  <th className="py-2.5 text-start font-medium">{t("inventory.sku")}</th>
                  <th className="py-2.5 text-start font-medium">{t("customers.name")}</th>
                  <th className="py-2.5 text-start font-medium">{t("inventory.categories")}</th>
                  <th className="py-2.5 text-start font-medium">{t("inventory.price")}</th>
                  {showCost && <th className="py-2.5 text-start font-medium">{t("inventory.cost")}</th>}
                  <th className="py-2.5 text-start font-medium">{t("inventory.stockQty")}</th>
                  <th className="py-2.5 text-end font-medium">{t("common.actions")}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {products.map((p) => {
                  const isLow = p.track_stock && Number(p.stock_qty) <= Number(p.min_stock);
                  return (
                    <tr key={p.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                      <td className="py-3 font-mono text-xs">{p.sku}</td>
                      <td className="py-3 font-medium">{pickI18n(p.name_i18n, locale)}</td>
                      <td className="py-3 text-slate-500">
                        {p.categories ? pickI18n(p.categories.name_i18n, locale) : "—"}
                      </td>
                      <td className="py-3 font-semibold">{fmt(p.price)}</td>
                      {showCost && <td className="py-3 text-slate-500">{fmt(p.cost || 0)}</td>}
                      <td className="py-3">
                        <Badge variant={isLow ? "warning" : "success"}>
                          {p.stock_qty} {p.unit}
                        </Badge>
                      </td>
                      <td className="py-3 text-end space-x-1">
                        {canEdit && (
                          <>
                            <Button
                              size="icon"
                              variant="ghost"
                              title={t("inventory.adjustStock")}
                              onClick={() => setStockModalProd(p)}
                            >
                              <ArrowUpDown className="h-4 w-4" />
                            </Button>
                            <Button
                              size="icon"
                              variant="ghost"
                              title={t("inventory.printBarcode")}
                              onClick={() => setBarcodeProd(p)}
                            >
                              <Barcode className="h-4 w-4" />
                            </Button>
                            <Button
                              size="icon"
                              variant="ghost"
                              title={t("common.edit")}
                              onClick={() => openEditProd(p)}
                            >
                              <Edit className="h-4 w-4" />
                            </Button>
                          </>
                        )}
                        {canDelete && (
                          <Button
                            size="icon"
                            variant="ghost"
                            title={t("common.delete")}
                            onClick={() => deleteProduct(p.id)}
                          >
                            <Trash2 className="h-4 w-4 text-red-500" />
                          </Button>
                        )}
                      </td>
                    </tr>
                  );
                })}
                {products.length === 0 && (
                  <tr>
                    <td colSpan={showCost ? 7 : 6} className="py-10 text-center text-slate-500">
                      {t("common.noData")}
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      {tab === "categories" && (
        <Card className="p-5 space-y-4">
          <div className="flex justify-end">
            {canCreate && (
              <Button size="sm" variant="accent" onClick={() => setCatModalOpen(true)}>
                <Plus className="h-4 w-4" />
                {t("inventory.addCategory")}
              </Button>
            )}
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {categories.map((c) => (
              <div key={c.id} className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 flex items-center justify-between">
                <div>
                  <div className="font-medium">{pickI18n(c.name_i18n, locale)}</div>
                  <div className="text-xs text-slate-400">Sort: {c.sort}</div>
                </div>
              </div>
            ))}
          </div>
        </Card>
      )}

      {tab === "movements" && (
        <Card className="p-5">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500">
                  <th className="py-2.5 text-start font-medium">{t("common.date")}</th>
                  <th className="py-2.5 text-start font-medium">{t("inventory.products")}</th>
                  <th className="py-2.5 text-start font-medium">Type</th>
                  <th className="py-2.5 text-start font-medium">Qty</th>
                  <th className="py-2.5 text-start font-medium">{t("common.notes")}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {movements.map((m) => (
                  <tr key={m.id}>
                    <td className="py-2.5 text-xs text-slate-500">
                      {new Date(m.created_at).toLocaleString()}
                    </td>
                    <td className="py-2.5 font-medium">
                      {m.products ? pickI18n(m.products.name_i18n, locale) : "—"}
                    </td>
                    <td className="py-2.5">
                      <Badge>{m.type}</Badge>
                    </td>
                    <td className={`py-2.5 font-mono font-semibold ${m.qty >= 0 ? "text-emerald-600" : "text-red-600"}`}>
                      {m.qty > 0 ? `+${m.qty}` : m.qty}
                    </td>
                    <td className="py-2.5 text-slate-500">{m.note || "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      {/* Product Modal */}
      <Modal
        open={prodModalOpen}
        onClose={() => setProdModalOpen(false)}
        title={editingProd ? t("inventory.editProduct") : t("inventory.addProduct")}
        size="lg"
      >
        <form onSubmit={saveProduct} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1">
              <label className="text-xs font-medium">{t("inventory.sku")} *</label>
              <Input value={prodForm.sku} onChange={(e) => setProdForm({ ...prodForm, sku: e.target.value })} required />
            </div>
            <div className="space-y-1">
              <label className="text-xs font-medium">{t("inventory.barcode")}</label>
              <Input value={prodForm.barcode} onChange={(e) => setProdForm({ ...prodForm, barcode: e.target.value })} />
            </div>
            <div className="space-y-1">
              <label className="text-xs font-medium">Name (EN) *</label>
              <Input value={prodForm.nameEn} onChange={(e) => setProdForm({ ...prodForm, nameEn: e.target.value })} required />
            </div>
            <div className="space-y-1">
              <label className="text-xs font-medium">Name (AR) *</label>
              <Input value={prodForm.nameAr} onChange={(e) => setProdForm({ ...prodForm, nameAr: e.target.value })} required />
            </div>
            <div className="space-y-1">
              <label className="text-xs font-medium">{t("inventory.categories")}</label>
              <Select value={prodForm.category_id} onChange={(e) => setProdForm({ ...prodForm, category_id: e.target.value })}>
                <option value="">—</option>
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {pickI18n(c.name_i18n, locale)}
                  </option>
                ))}
              </Select>
            </div>
            <div className="space-y-1">
              <label className="text-xs font-medium">{t("inventory.brand")}</label>
              <Input value={prodForm.brand} onChange={(e) => setProdForm({ ...prodForm, brand: e.target.value })} />
            </div>
            <div className="space-y-1">
              <label className="text-xs font-medium">{t("inventory.price")} *</label>
              <Input
                type="number"
                step="0.001"
                min="0.001"
                value={prodForm.price}
                onChange={(e) => setProdForm({ ...prodForm, price: e.target.value })}
                required
              />
            </div>
            {showCost && (
              <div className="space-y-1">
                <label className="text-xs font-medium">{t("inventory.cost")}</label>
                <Input
                  type="number"
                  step="0.001"
                  min="0"
                  value={prodForm.cost}
                  onChange={(e) => setProdForm({ ...prodForm, cost: e.target.value })}
                />
              </div>
            )}
            <div className="space-y-1">
              <label className="text-xs font-medium">{t("inventory.stockQty")}</label>
              <Input
                type="number"
                step="1"
                value={prodForm.stock_qty}
                onChange={(e) => setProdForm({ ...prodForm, stock_qty: e.target.value })}
              />
            </div>
            <div className="space-y-1">
              <label className="text-xs font-medium">{t("inventory.minStock")}</label>
              <Input
                type="number"
                step="1"
                value={prodForm.min_stock}
                onChange={(e) => setProdForm({ ...prodForm, min_stock: e.target.value })}
              />
            </div>
          </div>

          <div className="space-y-1">
            <label className="text-xs font-medium">Image URL</label>
            <Input value={prodForm.imageUrl} onChange={(e) => setProdForm({ ...prodForm, imageUrl: e.target.value })} placeholder="https://..." />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Textarea placeholder="Description (EN)" value={prodForm.descEn} onChange={(e) => setProdForm({ ...prodForm, descEn: e.target.value })} />
            <Textarea placeholder="الوصف (AR)" value={prodForm.descAr} onChange={(e) => setProdForm({ ...prodForm, descAr: e.target.value })} />
          </div>

          <div className="flex flex-wrap items-center gap-6">
            <label className="flex items-center gap-2 text-sm cursor-pointer">
              <input type="checkbox" checked={prodForm.track_stock} onChange={(e) => setProdForm({ ...prodForm, track_stock: e.target.checked })} className="h-4 w-4 accent-[var(--oms-accent)]" />
              <span>{t("inventory.trackStock")}</span>
            </label>
            <label className="flex items-center gap-2 text-sm cursor-pointer">
              <input type="checkbox" checked={prodForm.active} onChange={(e) => setProdForm({ ...prodForm, active: e.target.checked })} className="h-4 w-4 accent-[var(--oms-accent)]" />
              <span>{t("inventory.active")}</span>
            </label>
            <label className="flex items-center gap-2 text-sm cursor-pointer">
              <input type="checkbox" checked={prodForm.show_on_storefront} onChange={(e) => setProdForm({ ...prodForm, show_on_storefront: e.target.checked })} className="h-4 w-4 accent-[var(--oms-accent)]" />
              <span>{t("inventory.showOnStorefront")}</span>
            </label>
          </div>

          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setProdModalOpen(false)}>{t("common.cancel")}</Button>
            <Button type="submit" variant="accent">{t("common.save")}</Button>
          </div>
        </form>
      </Modal>

      {/* Category Modal */}
      <Modal open={catModalOpen} onClose={() => setCatModalOpen(false)} title={t("inventory.addCategory")} size="sm">
        <form onSubmit={saveCategory} className="space-y-4">
          <Input placeholder="Name (EN)" value={catForm.nameEn} onChange={(e) => setCatForm({ ...catForm, nameEn: e.target.value })} required />
          <Input placeholder="الاسم (AR)" value={catForm.nameAr} onChange={(e) => setCatForm({ ...catForm, nameAr: e.target.value })} required />
          <Input type="number" placeholder="Sort order" value={catForm.sort} onChange={(e) => setCatForm({ ...catForm, sort: e.target.value })} />
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setCatModalOpen(false)}>{t("common.cancel")}</Button>
            <Button type="submit" variant="accent">{t("common.save")}</Button>
          </div>
        </form>
      </Modal>

      {/* Stock Adjustment Modal */}
      <Modal open={Boolean(stockModalProd)} onClose={() => setStockModalProd(null)} title={t("inventory.adjustStock")} size="sm">
        <form onSubmit={saveStockAdjustment} className="space-y-4">
          <div className="text-sm font-medium">
            {stockModalProd ? pickI18n(stockModalProd.name_i18n, locale) : ""}
          </div>
          <Select value={stockForm.type} onChange={(e) => setStockForm({ ...stockForm, type: e.target.value as "purchase" | "adjustment" | "return" })}>
            <option value="purchase">{t("inventory.receivePurchase")}</option>
            <option value="adjustment">{t("inventory.adjustStock")}</option>
            <option value="return">Return</option>
          </Select>
          <Input
            type="number"
            step="1"
            placeholder="Qty (+10 or -2)"
            value={stockForm.qty}
            onChange={(e) => setStockForm({ ...stockForm, qty: e.target.value })}
            required
          />
          <Input
            placeholder={t("common.notes")}
            value={stockForm.note}
            onChange={(e) => setStockForm({ ...stockForm, note: e.target.value })}
          />
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setStockModalProd(null)}>{t("common.cancel")}</Button>
            <Button type="submit" variant="accent">{t("common.save")}</Button>
          </div>
        </form>
      </Modal>

      {/* Barcode Print Modal */}
      <Modal open={Boolean(barcodeProd)} onClose={() => setBarcodeProd(null)} title={t("inventory.printBarcode")} size="sm">
        {barcodeProd && (
          <div className="space-y-4 text-center">
            <div className="p-6 border rounded-xl bg-white text-black inline-block mx-auto">
              <div className="text-xs font-bold">{pickI18n(settings.business.name, locale)}</div>
              <div className="text-sm font-semibold mt-1">{pickI18n(barcodeProd.name_i18n, locale)}</div>
              <div className="font-mono text-lg tracking-widest my-2 border-y py-1">
                *{barcodeProd.barcode || barcodeProd.sku}*
              </div>
              <div className="text-base font-bold">{fmt(barcodeProd.price)}</div>
            </div>
            <div>
              <Button variant="accent" onClick={() => window.print()}>
                {t("common.print")}
              </Button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
