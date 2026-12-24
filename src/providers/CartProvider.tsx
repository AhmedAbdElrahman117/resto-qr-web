"use client";

import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { STORAGE_KEYS } from "@/lib/constants/storage-keys";
import { RestoQRAnalytics } from "@/lib/analytics";
import { roundCurrency } from "@/lib/formatters";
import { CART_DEFAULTS } from "@/i18n";
import type { CartItem } from "@/types/cart";

interface AddToCartPayload {
  id: string;
  restaurantId: string;
  restaurantName: string;
  name: string;
  category: string;
  unitPrice: number;
  imageUrl: string;
  imageAlt?: string;
  quantity?: number;
  menuId?: string | null;
  offerId?: number;
}

interface CartContextValue {
  items: CartItem[];
  totalCount: number;
  subtotal: number;
  tax: number;
  total: number;
  getItemQuantity: (itemId: string) => number;
  addItem: (payload: AddToCartPayload) => number;
  setItemQuantity: (itemId: string, nextQuantity: number) => void;
  removeItem: (itemId: string) => void;
  clearCart: () => void;
  clearDialogOpen: boolean;
  setClearDialogOpen: (open: boolean) => void;
  pendingRemoveItem: CartItem | null;
  setPendingRemoveItem: (item: CartItem | null) => void;
}

const CartContext = createContext<CartContextValue | null>(null);

function isValidCartItem(entry: unknown): entry is CartItem {
  if (!entry || typeof entry !== "object") return false;
  const item = entry as Partial<CartItem>;
  return (
    typeof item.id === "string" &&
    typeof item.name === "string" &&
    typeof item.restaurantId === "string" &&
    typeof item.restaurantName === "string" &&
    typeof item.category === "string" &&
    typeof item.imageUrl === "string" &&
    Number.isFinite(item.unitPrice) &&
    (item.unitPrice ?? -1) >= 0 &&
    Number.isInteger(item.quantity) &&
    (item.quantity ?? 0) >= 1
  );
}

function loadCartFromStorage(): CartItem[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(STORAGE_KEYS.cart);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(isValidCartItem).map((entry) => ({
      id: entry.id,
      restaurantId: entry.restaurantId,
      restaurantName: entry.restaurantName,
      name: entry.name,
      category: entry.category,
      unitPrice: entry.unitPrice,
      quantity: entry.quantity,
      imageUrl: entry.imageUrl,
      imageAlt: typeof entry.imageAlt === "string" ? entry.imageAlt : entry.name,
      ...(entry.imagePosition ? { imagePosition: entry.imagePosition } : {})
    }));
  } catch {
    return [];
  }
}

function saveCartToStorage(items: CartItem[]): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(STORAGE_KEYS.cart, JSON.stringify(items));
  } catch {
    // Ignore storage errors
  }
}

export function CartProvider({ children }: { children: React.ReactNode }) {
  const [items, setItems] = useState<CartItem[]>([]);
  const [clearDialogOpen, setClearDialogOpen] = useState(false);
  const [pendingRemoveItem, setPendingRemoveItem] = useState<CartItem | null>(null);

  useEffect(() => {
    setItems(loadCartFromStorage());
    const onStorage = (event: StorageEvent) => {
      if (event.key === STORAGE_KEYS.cart) {
        setItems(loadCartFromStorage());
      }
    };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, []);

  const persist = useCallback((updater: (prev: CartItem[]) => CartItem[]) => {
    setItems((prev) => {
      const next = updater(prev);
      saveCartToStorage(next);
      return next;
    });
  }, []);

  const getItemQuantity = useCallback(
    (itemId: string) => {
      const found = items.find((i) => i.id === itemId);
      return found ? found.quantity : 0;
    },
    [items]
  );

  const addItem = useCallback(
    (payload: AddToCartPayload): number => {
      const addQty = Math.max(1, Math.floor(payload.quantity ?? 1));
      let nextQty = addQty;
      persist((prev) => {
        const existingIndex = prev.findIndex((entry) => entry.id === payload.id);
        if (existingIndex >= 0) {
          const copy = prev.slice();
          const current = copy[existingIndex]!;
          nextQty = current.quantity + addQty;
          copy[existingIndex] = { ...current, unitPrice: payload.unitPrice, quantity: nextQty };
          return copy;
        }
        return [
          ...prev,
          {
            id: payload.id,
            restaurantId: payload.restaurantId,
            restaurantName: payload.restaurantName,
            name: payload.name,
            category: payload.category,
            unitPrice: payload.unitPrice,
            quantity: addQty,
            imageUrl: payload.imageUrl,
            imageAlt: payload.imageAlt || payload.name
          }
        ];
      });

      if (payload.offerId !== undefined) {
        RestoQRAnalytics.trackOfferInteraction(payload.offerId, {
          restaurantId: payload.restaurantId,
          menuId: payload.menuId,
          action: "add_to_cart"
        });
      } else {
        RestoQRAnalytics.trackItemInteraction(payload.id, {
          restaurantId: payload.restaurantId,
          menuId: payload.menuId,
          action: "add_to_cart"
        });
      }
      return nextQty;
    },
    [persist]
  );

  const setItemQuantity = useCallback(
    (itemId: string, nextQuantity: number) => {
      if (nextQuantity <= 0) {
        RestoQRAnalytics.cancelCartRemoval(itemId);
        persist((prev) => prev.filter((i) => i.id !== itemId));
        return;
      }
      persist((prev) =>
        prev.map((i) => (i.id === itemId ? { ...i, quantity: Math.floor(nextQuantity) } : i))
      );
    },
    [persist]
  );

  const removeItem = useCallback(
    (itemId: string) => {
      RestoQRAnalytics.cancelCartRemoval(itemId);
      persist((prev) => prev.filter((i) => i.id !== itemId));
      setPendingRemoveItem(null);
    },
    [persist]
  );

  const clearCart = useCallback(() => {
    items.forEach((item) => RestoQRAnalytics.cancelCartRemoval(item.id));
    persist(() => []);
    setClearDialogOpen(false);
  }, [items, persist]);

  const { totalCount, subtotal, tax, total } = useMemo(() => {
    const count = items.reduce((sum, i) => sum + i.quantity, 0);
    const sub = roundCurrency(items.reduce((sum, i) => sum + i.unitPrice * i.quantity, 0));
    const t = roundCurrency(sub * CART_DEFAULTS.taxRate);
    return {
      totalCount: count,
      subtotal: sub,
      tax: t,
      total: roundCurrency(sub + t)
    };
  }, [items]);

  const value = useMemo<CartContextValue>(
    () => ({
      items,
      totalCount,
      subtotal,
      tax,
      total,
      getItemQuantity,
      addItem,
      setItemQuantity,
      removeItem,
      clearCart,
      clearDialogOpen,
      setClearDialogOpen,
      pendingRemoveItem,
      setPendingRemoveItem
    }),
    [
      items,
      totalCount,
      subtotal,
      tax,
      total,
      getItemQuantity,
      addItem,
      setItemQuantity,
      removeItem,
      clearCart,
      clearDialogOpen,
      pendingRemoveItem
    ]
  );

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export function useCart(): CartContextValue {
  const ctx = useContext(CartContext);
  if (!ctx) throw new Error("useCart must be used within a CartProvider");
  return ctx;
}
