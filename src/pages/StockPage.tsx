import { useMemo, useState } from "react";
import { useAuthStore } from "@/store/authStore";
import { useStockStore } from "@/store/stockStore";
import { useSettingsStore } from "@/store/settingsStore";
import { useDataStore } from "@/store/dataStore";
import { Icon } from "@/components/Icon";
import type { Ingredient } from "@/types";
import "./StockPage.css";

export function StockPage() {
  const tenantId = useAuthStore((s) => s.user!.tenantId);
  const settings = useSettingsStore((s) => s.byTenant[tenantId]);
  const currency = settings?.currencySymbol ?? "Rp";
  const fmt = (n: number) => currency + " " + Math.round(n).toLocaleString("id-ID");
  const ingredients = useStockStore((s) => s.byTenant(tenantId));
  const addIngredient = useStockStore((s) => s.addIngredient);
  const updateIngredient = useStockStore((s) => s.updateIngredient);
  const deleteIngredient = useStockStore((s) => s.deleteIngredient);
  const restock = useStockStore((s) => s.restock);
  const products = useDataStore((s) => s.products);
  const updateProduct = useDataStore((s) => s.updateProduct);

  const [showForm, setShowForm] = useState(false);
  const [editing, setEditing] = useState<Ingredient | null>(null);
  const [form, setForm] = useState({
    name: "",
    unit: "",
    stock: 0,
    cost: 0,
    lowStock: 0,
  });
  const [error, setError] = useState("");

  // restock modal
  const [restockId, setRestockId] = useState<string | null>(null);
  const [restockQty, setRestockQty] = useState(0);

  const sorted = useMemo(
    () => [...ingredients].sort((a, b) => a.name.localeCompare(b.name)),
    [ingredients]
  );

  const totalValue = ingredients.reduce((s, x) => s + x.cost * x.stock, 0);
  const lowCount = ingredients.filter((x) => x.stock > 0 && x.stock <= x.lowStock).length;
  const outCount = ingredients.filter((x) => x.stock === 0).length;

  const statusOf = (ing: Ingredient) =>
    ing.stock === 0 ? "out" : ing.stock <= ing.lowStock ? "low" : "ok";
  const statusText = (s: string) =>
    s === "out" ? "Habis" : s === "low" ? "Menipis" : "Tersedia";

  const openNew = () => {
    setEditing(null);
    setForm({ name: "", unit: "", stock: 0, cost: 0, lowStock: 0 });
    setError("");
    setShowForm(true);
  };

  const openEdit = (ing: Ingredient) => {
    setEditing(ing);
    setForm({
      name: ing.name,
      unit: ing.unit,
      stock: ing.stock,
      cost: ing.cost,
      lowStock: ing.lowStock,
    });
    setError("");
    setShowForm(true);
  };

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    if (!form.name.trim()) return setError("Nama wajib diisi.");

    if (editing) {
      await updateIngredient(editing.id, form);
    } else {
      await addIngredient({ ...form, tenantId, stock: 0 });
    }
    setShowForm(false);
  };

  const doRestock = async (e: React.FormEvent) => {
    e.preventDefault();
    if (restockId && restockQty > 0) {
      await restock(restockId, restockQty);
    }
    setRestockId(null);
    setRestockQty(0);
  };

  const removeIngredient = async (ing: Ingredient) => {
    const usedProducts = products.filter(
      (p) => p.tenantId === tenantId && (p.recipe ?? []).some((r) => r.ingredientId === ing.id)
    );
    if (
      usedProducts.length > 0 &&
      !window.confirm(
        `Bahan ini dipakai oleh ${usedProducts.length} produk. Menghapus akan melepas bahan dari resep tersebut. Lanjut?`
      )
    )
      return;
    for (const p of usedProducts) {
      await updateProduct(p.id, {
        recipe: (p.recipe ?? []).filter((r) => r.ingredientId !== ing.id),
      });
    }
    await deleteIngredient(ing.id);
  };

  return (
    <div className="page">
      <div className="page-header">
        <h1>Stok Bahan</h1>
        <button className="btn-primary" onClick={openNew}>
          <Icon name="plus" size={16} /> Tambah Bahan
        </button>
      </div>

      <div className="stat-grid stock-summary">
        <div className="card stat-card">
          <div className="stat-icon"><Icon name="box" size={24} /></div>
          <div>
            <div className="stat-value">{ingredients.length}</div>
            <div className="stat-label">Jenis Bahan</div>
          </div>
        </div>
        <div className="card stat-card">
          <div className="stat-icon"><Icon name="coins" size={24} /></div>
          <div>
            <div className="stat-value">{fmt(totalValue)}</div>
            <div className="stat-label">Nilai Persediaan</div>
          </div>
        </div>
        <div className="card stat-card">
          <div className="stat-icon"><Icon name="warning" size={24} /></div>
          <div>
            <div className="stat-value">{lowCount}</div>
            <div className="stat-label">Stok Menipis</div>
          </div>
        </div>
        <div className="card stat-card">
          <div className="stat-icon"><Icon name="close" size={24} /></div>
          <div>
            <div className="stat-value">{outCount}</div>
            <div className="stat-label">Stok Habis</div>
          </div>
        </div>
      </div>

      <div className="panel">
        <div className="panel-head">
          <h2 className="section-title">Daftar Bahan</h2>
        </div>
        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Nama Bahan</th>
                <th>Satuan</th>
                <th>Stok</th>
                <th>Harga Beli/Unit</th>
                <th>Nilai Total</th>
                <th>Status</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {sorted.map((ing) => {
                const st = statusOf(ing);
                return (
                  <tr key={ing.id}>
                    <td className="td-name">{ing.name}</td>
                    <td className="td-muted">{ing.unit || "-"}</td>
                    <td>
                      <span className={"stock-badge " + st}>
                        {ing.stock} {ing.unit}
                      </span>
                    </td>
                    <td className="td-muted">{fmt(ing.cost)}</td>
                    <td>{fmt(ing.cost * ing.stock)}</td>
                    <td>
                      <span className={"status status-" + st}>{statusText(st)}</span>
                    </td>
                    <td className="td-actions">
                      <button className="btn-ghost" onClick={() => setRestockId(ing.id)}>
                        + Stok
                      </button>
                      <button className="btn-ghost" onClick={() => openEdit(ing)}>
                        Edit
                      </button>
                      <button
                        className="btn-ghost danger"
                      onClick={() => removeIngredient(ing)}
                      >
                        Hapus
                      </button>
                    </td>
                  </tr>
                );
              })}
              {sorted.length === 0 && (
                <tr>
                  <td colSpan={7} className="empty-note">
                    Belum ada bahan dasar. Klik "Tambah Bahan" untuk memulai.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {showForm && (
        <div className="modal-overlay" onClick={() => setShowForm(false)}>
          <form
            className="modal card"
            onClick={(e) => e.stopPropagation()}
            onSubmit={save}
          >
            <div className="modal-header">
              <h2>{editing ? "Edit Bahan" : "Bahan Baru"}</h2>
              <button
                type="button"
                className="btn-ghost icon-btn"
                onClick={() => setShowForm(false)}
              >
                <Icon name="close" />
              </button>
            </div>
            <div className="form-grid">
              <label className="full">
                Nama Bahan
                <input
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  required
                />
              </label>
              <label>
                Satuan
                <input
                  value={form.unit}
                  placeholder="mis. pcs, gr, ml, liter"
                  onChange={(e) => setForm({ ...form, unit: e.target.value })}
                />
              </label>
              <label>
                Stok Awal
                <input
                  type="number"
                  value={form.stock || ""}
                  onChange={(e) =>
                    setForm({ ...form, stock: Number(e.target.value) })
                  }
                />
              </label>
              <label>
                Harga Beli / Unit
                <input
                  type="number"
                  value={form.cost || ""}
                  onChange={(e) =>
                    setForm({ ...form, cost: Number(e.target.value) })
                  }
                />
              </label>
              <label>
                Batas Stok Menipis
                <input
                  type="number"
                  value={form.lowStock || ""}
                  onChange={(e) =>
                    setForm({ ...form, lowStock: Number(e.target.value) })
                  }
                />
              </label>
            </div>
            {error && <div className="login-error">{error}</div>}
            <button className="btn-primary" type="submit">
              Simpan
            </button>
          </form>
        </div>
      )}

      {restockId && (
        <div className="modal-overlay" onClick={() => setRestockId(null)}>
          <div className="modal card" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h2>Tambah Stok Masuk</h2>
              <button
                type="button"
                className="btn-ghost icon-btn"
                onClick={() => setRestockId(null)}
              >
                <Icon name="close" />
              </button>
            </div>
            <p className="restock-name">
              {ingredients.find((x) => x.id === restockId)?.name}
            </p>
            <label>
              Jumlah Stok Masuk
              <input
                type="number"
                min={0}
                value={restockQty || ""}
                onChange={(e) => setRestockQty(Number(e.target.value))}
                autoFocus
              />
            </label>
            <button className="btn-primary" onClick={doRestock}>
              Simpan Stok
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
