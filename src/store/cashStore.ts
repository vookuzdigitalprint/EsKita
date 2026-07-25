import { create } from "zustand";
import type { CashTransaction } from "@/types";
import { db } from "@/lib/firebase";
import { collection, doc, setDoc, onSnapshot } from "firebase/firestore";

interface CashState {
  transactions: CashTransaction[];
  addTransaction: (tx: Omit<CashTransaction, "id">) => Promise<void>;
  transactionsByTenant: (tenantId: string) => CashTransaction[];
}

function uid(prefix: string): string {
  return prefix + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
}

export const useCashStore = create<CashState>()((set, get) => {
  onSnapshot(collection(db, "cash_transactions"), (snap) => {
    const transactions = snap.docs.map(d => d.data() as CashTransaction);
    set({ transactions });
  });

  return {
    transactions: [],

    addTransaction: async (tx) => {
      const id = uid("cash_");
      await setDoc(doc(db, "cash_transactions", id), { ...tx, id });
    },

    transactionsByTenant: (tenantId) =>
      get().transactions.filter((t) => t.tenantId === tenantId).sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()),
  };
});
