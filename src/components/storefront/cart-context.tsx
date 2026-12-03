"use client";

import React, { createContext, useContext, useEffect, useState } from "react";

export interface StorefrontCartItem {
  product_id: string;
  name: string;
  price: number;
  qty: number;
  image?: string;
}

interface CartContextValue {
  items: StorefrontCartItem[];
  addItem: (item: Omit<StorefrontCartItem, "qty">) => void;
  updateQty: (productId: string, qty: number) => void;
  clearCart: () => void;
  totalItems: number;
}

const CartContext = createContext<CartContextValue | null>(null);

export function useStorefrontCart() {
  const ctx = useContext(CartContext);
  if (!ctx) throw new Error("useStorefrontCart must be used inside StorefrontCartProvider");
  return ctx;
}

export function StorefrontCartProvider({ children }: { children: React.ReactNode }) {
  const [items, setItems] = useState<StorefrontCartItem[]>([]);

  useEffect(() => {
    try {
      const raw = localStorage.getItem("oms_storefront_cart");
      if (raw) setItems(JSON.parse(raw));
    } catch {
      // ignore
    }
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem("oms_storefront_cart", JSON.stringify(items));
    } catch {
      // ignore
    }
  }, [items]);

  const addItem = (item: Omit<StorefrontCartItem, "qty">) => {
    setItems((prev) => {
      const idx = prev.findIndex((x) => x.product_id === item.product_id);
      if (idx >= 0) {
        const next = [...prev];
        next[idx] = { ...next[idx], qty: next[idx].qty + 1 };
        return next;
      }
      return [...prev, { ...item, qty: 1 }];
    });
  };

  const updateQty = (productId: string, qty: number) => {
    setItems((prev) =>
      qty <= 0
        ? prev.filter((x) => x.product_id !== productId)
        : prev.map((x) => (x.product_id === productId ? { ...x, qty } : x))
    );
  };

  const clearCart = () => setItems([]);
  const totalItems = items.reduce((s, i) => s + i.qty, 0);

  return (
    <CartContext.Provider value={{ items, addItem, updateQty, clearCart, totalItems }}>
      {children}
    </CartContext.Provider>
  );
}
