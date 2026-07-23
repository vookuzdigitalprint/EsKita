import { create } from "zustand";
import type { CartItem, Order, Payment } from "@/types";
import { db } from "@/lib/firebase";
import { collection, doc, setDoc, deleteDoc, onSnapshot } from "firebase/firestore";

interface OrderState {
  orders: Order[];
  addOrder: (o: Omit<Order, "id" | "number">) => Promise<Order>;
  deleteOldOrders: (tenantId: string, beforeDate: Date) => Promise<void>;
  ordersByTenant: (tenantId: string) => Order[];
}

function uid(prefix: string): string {
  return prefix + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
}

export const useOrderStore = create<OrderState>()((set, get) => {
  onSnapshot(collection(db, "orders"), (snap) => {
    const orders = snap.docs.map(d => d.data() as Order);
    set({ orders });
  });

  return {
    orders: [],

    addOrder: async (o) => {
      const tenantOrders = get().orders.filter(
        (x) => x.tenantId === o.tenantId && x.status === "paid"
      );
      const number = "INV-" + (tenantOrders.length + 1).toString().padStart(5, "0");
      const order: Order = { ...o, id: uid("o_"), number };
      
      await setDoc(doc(db, "orders", order.id), order);
      return order;
    },

    deleteOldOrders: async (tenantId, beforeDate) => {
      const toDelete = get().orders.filter(
        (o) => o.tenantId === tenantId && new Date(o.createdAt) < beforeDate
      );
      for (const o of toDelete) {
        await deleteDoc(doc(db, "orders", o.id));
      }
    },

    ordersByTenant: (tenantId) =>
      get()
        .orders.filter((o) => o.tenantId === tenantId && o.status === "paid")
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
  };
});

export type { CartItem, Payment };
