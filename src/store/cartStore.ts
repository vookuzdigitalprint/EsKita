import { create } from "zustand";
import type { CartItem, Product } from "@/types";

interface CartState {
  items: CartItem[];
  discount: number;
  addItem: (p: Product) => void;
  incQty: (productId: string) => void;
  decQty: (productId: string) => void;
  removeItem: (productId: string) => void;
  setDiscount: (n: number) => void;
  clear: () => void;
  subtotal: () => number;
  taxAmount: (rate: number, inclusive: boolean) => number;
  total: (rate: number, inclusive: boolean) => number;
}

export const useCartStore = create<CartState>((set, get) => ({
  items: [],
  discount: 0,
  addItem: (p) =>
    set((s) => {
      const existing = s.items.find((i) => i.productId === p.id);
      if (existing) {
        return {
          items: s.items.map((i) =>
            i.productId === p.id ? { ...i, qty: i.qty + 1 } : i
          ),
        };
      }
      return {
        items: [
          ...s.items,
          { productId: p.id, name: p.name, price: p.price, qty: 1 },
        ],
      };
    }),
  incQty: (id) =>
    set((s) => ({
      items: s.items.map((i) =>
        i.productId === id ? { ...i, qty: i.qty + 1 } : i
      ),
    })),
  decQty: (id) =>
    set((s) => ({
      items: s.items
        .map((i) => (i.productId === id ? { ...i, qty: i.qty - 1 } : i))
        .filter((i) => i.qty > 0),
    })),
  removeItem: (id) =>
    set((s) => ({ items: s.items.filter((i) => i.productId !== id) })),
  setDiscount: (n) => set({ discount: Math.max(0, n) }),
  clear: () => set({ items: [], discount: 0 }),
  subtotal: () =>
    get().items.reduce((sum, i) => sum + i.price * i.qty, 0),
  taxAmount: (rate, inclusive) => {
    if (!rate) return 0;
    const afterDisc = Math.max(0, get().subtotal() - get().discount);
    const r = rate / 100;
    return inclusive ? afterDisc - afterDisc / (1 + r) : afterDisc * r;
  },
  total: (rate, inclusive) => {
    const afterDisc = Math.max(0, get().subtotal() - get().discount);
    if (inclusive) return afterDisc;
    return afterDisc + get().taxAmount(rate, inclusive);
  },
}));
