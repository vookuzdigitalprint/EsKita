import type { Product, Ingredient } from "@/types";

export interface ComputedProductStats {
  cost: number;
  stock: number;
  isLowStock: boolean;
}

export function computeProductStats(
  product: Product,
  ingredients: Ingredient[]
): ComputedProductStats {
  // Jika tidak punya resep, kembalikan nilai manual produk
  if (!product.recipe || product.recipe.length === 0) {
    return {
      cost: product.cost,
      stock: product.stock,
      isLowStock: false,
    };
  }

  let cost = 0;
  let stock = Infinity;
  let isLowStock = false;

  for (const r of product.recipe) {
    const ing = ingredients.find((i) => i.id === r.ingredientId);
    if (!ing) {
      // Jika bahan tidak ditemukan, produk tidak bisa dibuat (stok 0)
      return { cost: 0, stock: 0, isLowStock: true };
    }

    cost += ing.cost * r.qty;

    const maxPortions = Math.floor(ing.stock / r.qty);
    if (maxPortions < stock) {
      stock = maxPortions;
    }

    // Jika bahan ini sedang menipis
    if (ing.stock <= ing.lowStock) {
      isLowStock = true;
    }
  }

  // Gunakan cost manual jika diisi > 0, jika 0 gunakan cost dari resep
  if (product.cost && product.cost > 0) {
    cost = product.cost;
  }

  return {
    cost,
    stock: stock === Infinity ? 0 : stock,
    isLowStock,
  };
}
