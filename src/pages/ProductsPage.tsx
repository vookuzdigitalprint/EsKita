import { useMemo, useState } from "react";
import { useDataStore } from "@/store/dataStore";
import { useAuthStore } from "@/store/authStore";
import { useStockStore } from "@/store/stockStore";
import { computeProductStats } from "@/lib/product";
import { can } from "@/lib/permissions";
import { formatRupiah } from "@/lib/mockData";
import { resizeImageFile } from "@/lib/image";
import { Icon } from "@/components/Icon";
import type { Product, RecipeItem } from "@/types";
import "./ProductsPage.css";

const emptyForm = {
  name: "",
  categoryId: "",
  price: 0,
  cost: 0,
  stock: 0,
  sku: "",
  image: "",
  recipe: [] as RecipeItem[],
};

export function ProductsPage() {
  const tenantId = useAuthStore((s) => s.user!.tenantId);
  const allProducts = useDataStore((s) => s.products);
  const allCategories = useDataStore((s) => s.categories);
  const addProduct = useDataStore((s) => s.addProduct);
  const updateProduct = useDataStore((s) => s.updateProduct);
  const deleteProduct = useDataStore((s) => s.deleteProduct);
  const ingredients = useStockStore((s) => s.byTenant(tenantId));
  const role = useAuthStore((s) => s.user!.role);

  const products = useMemo(
    () => allProducts.filter((p) => p.tenantId === tenantId),
    [allProducts, tenantId]
  );
  const categories = useMemo(
    () => allCategories.filter((c) => c.tenantId === tenantId),
    [allCategories, tenantId]
  );

  const canEdit = can(role, "product.edit");
  const [editing, setEditing] = useState<Product | null>(null);
  const [form, setForm] = useState<typeof emptyForm>(emptyForm);
  const [error, setError] = useState("");
  const [showForm, setShowForm] = useState(false);

  const openNew = () => {
    setEditing(null);
    setForm({ ...emptyForm, categoryId: categories[0]?.id ?? "" });
    setError("");
    setShowForm(true);
  };

  const openEdit = (p: Product) => {
    setEditing(p);
    setForm({
      name: p.name,
      categoryId: p.categoryId,
      price: p.price,
      cost: p.cost,
      stock: p.stock,
      sku: p.sku ?? "",
      image: p.image ?? "",
      recipe: (p.recipe ?? []).map((r) => ({ ...r })),
    });
    setError("");
    setShowForm(true);
  };

  const onImage = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const dataUrl = await resizeImageFile(file, { maxSize: 400, quality: 0.8 });
    setForm((f) => ({ ...f, image: dataUrl }));
  };

  const setRecipe = (recipe: RecipeItem[]) => setForm((f) => ({ ...f, recipe }));

  const addRecipeRow = () => {
    const first = ingredients[0];
    if (!first) return;
    setRecipe([...form.recipe, { ingredientId: first.id, qty: 1 }]);
  };

  const updateRecipeRow = (idx: number, patch: Partial<RecipeItem>) => {
    setRecipe(form.recipe.map((r, i) => (i === idx ? { ...r, ...patch } : r)));
  };

  const removeRecipeRow = (idx: number) => {
    setRecipe(form.recipe.filter((_, i) => i !== idx));
  };

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    if (form.recipe.length === 0) {
      setError("Resep bahan wajib diisi (minimal 1 bahan).");
      return;
    }
    const valid = form.recipe.every((r) => r.ingredientId && r.qty > 0);
    if (!valid) {
      setError("Setiap bahan harus punya jumlah yang valid (> 0).");
      return;
    }
    if (editing) {
      await updateProduct(editing.id, form);
    } else {
      await addProduct({ ...form, tenantId, active: true });
    }
    setShowForm(false);
  };

  const catName = (id: string) =>
    categories.find((c) => c.id === id)?.name ?? "-";
  const ingName = (id: string) =>
    ingredients.find((x) => x.id === id)?.name ?? "-";

  return (
    <div className="page">
      <div className="page-header">
        <h1>Produk</h1>
        {canEdit && (
          <button className="btn-primary" onClick={openNew}>
            + Tambah Produk
          </button>
        )}
      </div>

      {canEdit && ingredients.length === 0 && (
        <div className="login-error" style={{ marginBottom: 14 }}>
          Belum ada bahan dasar. Tambahkan dulu di menu <b>Stok</b> sebelum membuat
          produk dengan resep.
        </div>
      )}

      <div className="card table-wrap">
        <table className="data-table">
          <thead>
            <tr>
              <th className="th-photo"></th>
              <th>Nama</th>
              <th>Kategori</th>
              <th>Harga Jual</th>
              <th>Modal</th>
              <th>Stok</th>
              <th>Resep</th>
              <th>Status</th>
              {canEdit && <th></th>}
            </tr>
          </thead>
          <tbody>
            {products.map((p) => {
              const stats = computeProductStats(p, ingredients);
              return (
              <tr key={p.id}>
                <td className="td-photo">
                  {p.image ? (
                    <img src={p.image} alt={p.name} className="product-photo" />
                  ) : (
                    <div className="product-photo placeholder">
                      <Icon name="cup" size={18} />
                    </div>
                  )}
                </td>
                <td className="td-name">{p.name}</td>
                <td>{catName(p.categoryId)}</td>
                <td>{formatRupiah(p.price)}</td>
                <td className="td-muted">{formatRupiah(stats.cost)}</td>
                <td>
                  <span className={"stock-badge" + (stats.stock <= 10 || stats.isLowStock ? " low" : "")}>
                    {stats.stock}
                  </span>
                  {stats.isLowStock && <div style={{fontSize: "0.7rem", color: "var(--danger)"}}>Stok Bahan Menipis</div>}
                </td>
                  <td className="recipe-cell">
                  {(p.recipe ?? []).length === 0 ? (
                    <span className="recipe-empty">—</span>
                  ) : (
                    <ul className="recipe-mini">
                      {(p.recipe ?? []).map((r) => (
                        <li key={r.ingredientId}>
                          {ingName(r.ingredientId)} {r.qty}
                        </li>
                      ))}
                    </ul>
                  )}
                </td>
                <td>
                  <span className={"status " + (p.active ? "active" : "inactive")}>
                    {p.active ? "Aktif" : "Nonaktif"}
                  </span>
                </td>
                {canEdit && (
                  <td className="td-actions">
                    <button className="btn-ghost" onClick={() => openEdit(p)}>
                      Edit
                    </button>
                    <button
                      className="btn-ghost danger"
                      onClick={() => deleteProduct(p.id)}
                    >
                      Hapus
                    </button>
                  </td>
                )}
              </tr>
            )})}
          </tbody>
        </table>
      </div>

      {showForm && canEdit && (
        <div className="modal-overlay" onClick={() => setShowForm(false)}>
          <form
            className="modal card"
            onClick={(e) => e.stopPropagation()}
            onSubmit={save}
          >
            <div className="modal-header">
              <h2>{editing ? "Edit Produk" : "Produk Baru"}</h2>
              <button
                type="button"
                className="btn-ghost icon-btn"
                onClick={() => setShowForm(false)}
              >
                <Icon name="close" />
              </button>
            </div>
            <div className="form-grid">
              <div className="full product-image-field">
                <div className="product-image-preview">
                  {form.image ? (
                    <img src={form.image} alt="produk" />
                  ) : (
                    <Icon name="cup" size={28} />
                  )}
                </div>
                <div className="product-image-actions">
                  <label className="btn-primary upload-btn">
                    <Icon name="upload" size={16} /> Unggah Foto
                    <input type="file" accept="image/*" onChange={onImage} hidden />
                  </label>
                  {form.image && (
                    <button
                      type="button"
                      className="btn-ghost danger"
                      onClick={() => setForm({ ...form, image: "" })}
                    >
                      <Icon name="trash" size={16} /> Hapus
                    </button>
                  )}
                </div>
              </div>
              <label className="full">
                Nama Produk
                <input
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  required
                />
              </label>
              <label>
                Kategori
                <select
                  value={form.categoryId}
                  onChange={(e) =>
                    setForm({ ...form, categoryId: e.target.value })
                  }
                >
                  {categories.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                SKU
                <input
                  value={form.sku}
                  onChange={(e) => setForm({ ...form, sku: e.target.value })}
                />
              </label>
              <label>
                Harga Jual
                <input
                  type="number"
                  value={form.price || ""}
                  onChange={(e) =>
                    setForm({ ...form, price: Number(e.target.value) })
                  }
                  required
                />
              </label>
              <label>
                Harga Modal (Opsional)
                <input
                  type="number"
                  value={form.cost || ""}
                  onChange={(e) =>
                    setForm({ ...form, cost: Number(e.target.value) })
                  }
                  placeholder={form.recipe.length > 0 ? computeProductStats(form as Product, ingredients).cost.toString() : ""}
                />
              </label>
              <label>
                Stok
                <input
                  type="number"
                  value={form.recipe.length > 0 ? computeProductStats(form as Product, ingredients).stock : (form.stock || "")}
                  onChange={(e) =>
                    setForm({ ...form, stock: Number(e.target.value) })
                  }
                  disabled={form.recipe.length > 0}
                />
              </label>
            </div>
            {form.recipe.length > 0 && (
              <div style={{fontSize: "0.85rem", color: "var(--text-light)", marginBottom: "1rem"}}>
                <em>* Stok otomatis dikunci dan dihitung dari resep. Modal bisa Anda isi manual atau kosongkan/0 agar dihitung otomatis.</em>
              </div>
            )}

            <div className="recipe-editor">
              <div className="recipe-editor-head">
                <h3>Resep Bahan</h3>
                <button
                  type="button"
                  className="btn-ghost"
                  onClick={addRecipeRow}
                  disabled={ingredients.length === 0}
                >
                  <Icon name="plus" size={14} /> Tambah Bahan
                </button>
              </div>
              {form.recipe.length === 0 && (
                <div className="recipe-hint">
                  Pilih bahan dasar dan jumlah kebutuhan per 1 porsi. Wajib diisi.
                </div>
              )}
              {form.recipe.map((r, idx) => (
                <div className="recipe-row" key={idx}>
                  <select
                    value={r.ingredientId}
                    onChange={(e) =>
                      updateRecipeRow(idx, { ingredientId: e.target.value })
                    }
                  >
                    {ingredients.map((ing) => (
                      <option key={ing.id} value={ing.id}>
                        {ing.name} ({ing.unit})
                      </option>
                    ))}
                  </select>
                  <input
                    type="number"
                    min={0}
                    step="0.01"
                    value={r.qty || ""}
                    placeholder="jumlah"
                    onChange={(e) =>
                      updateRecipeRow(idx, { qty: Number(e.target.value) })
                    }
                  />
                  <span className="recipe-unit">
                    {ingredients.find((x) => x.id === r.ingredientId)?.unit ?? ""}
                  </span>
                  <button
                    type="button"
                    className="btn-ghost danger icon-btn"
                    onClick={() => removeRecipeRow(idx)}
                  >
                    <Icon name="trash" size={15} />
                  </button>
                </div>
              ))}
            </div>

            {error && <div className="login-error">{error}</div>}
            <button className="btn-primary" type="submit">
              Simpan
            </button>
          </form>
        </div>
      )}
    </div>
  );
}
