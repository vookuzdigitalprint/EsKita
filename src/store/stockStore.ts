import { create } from "zustand";
import type { Ingredient, RecipeItem } from "@/types";
import { db } from "@/lib/firebase";
import { collection, doc, setDoc, updateDoc, deleteDoc, onSnapshot, writeBatch } from "firebase/firestore";

interface StockState {
  ingredients: Ingredient[];
  addIngredient: (i: Omit<Ingredient, "id">) => Promise<void>;
  updateIngredient: (id: string, patch: Partial<Ingredient>) => Promise<void>;
  deleteIngredient: (id: string) => Promise<void>;
  restock: (id: string, qty: number) => Promise<void>;
  consume: (recipe: RecipeItem[], qty: number) => Promise<boolean>;
  byTenant: (tenantId: string) => Ingredient[];
  get: (id: string) => Ingredient | undefined;
}

function uid(prefix: string): string {
  return prefix + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
}

export const useStockStore = create<StockState>()((set, get) => {
  onSnapshot(collection(db, "ingredients"), (snap) => {
    const ingredients = snap.docs.map(d => d.data() as Ingredient);
    set({ ingredients });
  });

  return {
    ingredients: [],

    addIngredient: async (i) => {
      const id = uid("ing_");
      await setDoc(doc(db, "ingredients", id), { ...i, id });
    },

    updateIngredient: async (id, patch) => {
      await updateDoc(doc(db, "ingredients", id), patch);
    },

    deleteIngredient: async (id) => {
      await deleteDoc(doc(db, "ingredients", id));
    },

    restock: async (id, qty) => {
      const ing = get().ingredients.find(x => x.id === id);
      if (ing) {
        await updateDoc(doc(db, "ingredients", id), { stock: ing.stock + qty });
      }
    },

    consume: async (recipe, qty) => {
      const list = get().ingredients;
      for (const r of recipe) {
        const ing = list.find((x) => x.id === r.ingredientId);
        if (!ing || ing.stock < r.qty * qty) return false;
      }
      
      const used = new Map<string, number>();
      recipe.forEach((r) => used.set(r.ingredientId, (used.get(r.ingredientId) ?? 0) + r.qty * qty));
      
      const batch = writeBatch(db);
      for (const [ingId, usedQty] of used.entries()) {
        const ing = list.find(x => x.id === ingId);
        if (ing) {
          batch.update(doc(db, "ingredients", ingId), { stock: ing.stock - usedQty });
        }
      }
      await batch.commit();
      
      return true;
    },

    byTenant: (tenantId) =>
      get().ingredients.filter((x) => x.tenantId === tenantId),

    get: (id) => get().ingredients.find((x) => x.id === id),
  };
});
