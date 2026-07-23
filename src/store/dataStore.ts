import { create } from "zustand";
import type { Category, Product } from "@/types";
import { db } from "@/lib/firebase";
import { collection, doc, setDoc, updateDoc, deleteDoc, onSnapshot, writeBatch } from "firebase/firestore";

interface DataState {
  categories: Category[];
  products: Product[];
  seedTenant: (tenantId: string) => Promise<void>;
  addProduct: (p: Omit<Product, "id">) => Promise<void>;
  updateProduct: (id: string, patch: Partial<Product>) => Promise<void>;
  deleteProduct: (id: string) => Promise<void>;
  addCategory: (tenantId: string, name: string) => Promise<void>;
  deleteCategory: (id: string) => Promise<void>;
}

function uid(prefix: string): string {
  return prefix + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
}

const DEFAULT_CATEGORIES = ["Es & Minuman", "Kopi", "Makanan", "Snack"];

export const useDataStore = create<DataState>()((set, get) => {
  // Listeners
  onSnapshot(collection(db, "categories"), (snap) => {
    const categories = snap.docs.map(d => d.data() as Category);
    set({ categories });
  });

  onSnapshot(collection(db, "products"), (snap) => {
    const products = snap.docs.map(d => d.data() as Product);
    set({ products });
  });

  return {
    categories: [],
    products: [],

    seedTenant: async (tenantId) => {
      const has = get().categories.some((c) => c.tenantId === tenantId);
      if (has) return;
      
      const batch = writeBatch(db);
      for (const name of DEFAULT_CATEGORIES) {
        const id = uid("c_");
        const ref = doc(db, "categories", id);
        batch.set(ref, { id, tenantId, name });
      }
      await batch.commit();
    },

    addProduct: async (p) => {
      const id = uid("p_");
      const prod = { ...p, id };
      await setDoc(doc(db, "products", id), prod);
    },

    updateProduct: async (id, patch) => {
      await updateDoc(doc(db, "products", id), patch);
    },

    deleteProduct: async (id) => {
      await deleteDoc(doc(db, "products", id));
    },

    addCategory: async (tenantId, name) => {
      const id = uid("c_");
      await setDoc(doc(db, "categories", id), { id, tenantId, name });
    },

    deleteCategory: async (id) => {
      const batch = writeBatch(db);
      batch.delete(doc(db, "categories", id));
      
      // Remove category from products
      const toUpdate = get().products.filter(p => p.categoryId === id);
      toUpdate.forEach(p => {
        batch.update(doc(db, "products", p.id), { categoryId: "" });
      });
      
      await batch.commit();
    },
  };
});
