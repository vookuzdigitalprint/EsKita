import { useMemo, useState } from "react";
import { useDataStore } from "@/store/dataStore";
import { useCartStore } from "@/store/cartStore";
import { useAuthStore } from "@/store/authStore";
import { useSettingsStore } from "@/store/settingsStore";
import { useStockStore } from "@/store/stockStore";
import { computeProductStats } from "@/lib/product";
import { PaymentModal } from "@/components/PaymentModal";
import { Icon } from "@/components/Icon";
import "./PosPage.css";

export function PosPage() {
  const tenantId = useAuthStore((s) => s.user!.tenantId);
  const settings = useSettingsStore((s) => s.byTenant[tenantId]);
  const allProducts = useDataStore((s) => s.products);
  const allCategories = useDataStore((s) => s.categories);
  const ingredients = useStockStore((s) => s.ingredients);
  const cart = useCartStore();

  const taxRate = settings?.taxEnabled ? settings.taxRate : 0;
  const taxInclusive = settings?.taxInclusive ?? false;
  const currency = settings?.currencySymbol ?? "Rp";
  const formatRupiah = (n: number) => currency + " " + n.toLocaleString("id-ID");

  const [activeCat, setActiveCat] = useState<string>("all");
  const [search, setSearch] = useState("");
  const [payOpen, setPayOpen] = useState(false);

  const categories = useMemo(
    () => allCategories.filter((c) => c.tenantId === tenantId),
    [allCategories, tenantId]
  );

  const filtered = useMemo(() => {
    return allProducts.filter((p) => {
      if (p.tenantId !== tenantId) return false;
      if (!p.active) return false;
      if (activeCat !== "all" && p.categoryId !== activeCat) return false;
      if (search && !p.name.toLowerCase().includes(search.toLowerCase()))
        return false;
      return true;
    });
  }, [allProducts, tenantId, activeCat, search]);

  const subtotal = cart.subtotal();
  const taxAmount = cart.taxAmount(taxRate, taxInclusive);
  const total = cart.total(taxRate, taxInclusive);

  return (
    <div className="pos">
      <div className="pos-catalog">
        <div className="pos-toolbar">
          <div className="pos-search-wrap">
            <Icon name="search" size={18} className="pos-search-icon" />
            <input
              className="pos-search"
              placeholder="Cari produk..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
        </div>
        <div className="pos-cats">
          <button
            className={"cat-chip" + (activeCat === "all" ? " active" : "")}
            onClick={() => setActiveCat("all")}
          >
            Semua
          </button>
          {categories.map((c) => (
            <button
              key={c.id}
              className={"cat-chip" + (activeCat === c.id ? " active" : "")}
              onClick={() => setActiveCat(c.id)}
            >
              {c.name}
            </button>
          ))}
        </div>
        <div className="pos-grid">
          {filtered.map((p) => {
            const stats = computeProductStats(p, ingredients);
            return (
            <button
              key={p.id}
              className="product-card"
              onClick={() => cart.addItem(p)}
            >
              <div className="product-thumb">
                {p.image ? (
                  <img src={p.image} alt={p.name} className="product-thumb-img" />
                ) : (
                  <Icon name="cup" size={32} />
                )}
                {stats.isLowStock && (
                  <div className="product-low-stock-label" style={{
                    position: 'absolute', top: 0, left: 0, right: 0, 
                    backgroundColor: 'var(--danger)', color: 'white', 
                    fontSize: '0.7rem', padding: '2px 0', textAlign: 'center',
                    fontWeight: 'bold', zIndex: 2
                  }}>
                    Bahan Menipis
                  </div>
                )}
                {stats.stock <= 0 && (
                   <div className="product-low-stock-label" style={{
                    position: 'absolute', bottom: 0, left: 0, right: 0, 
                    backgroundColor: 'rgba(0,0,0,0.7)', color: 'white', 
                    fontSize: '0.7rem', padding: '2px 0', textAlign: 'center',
                    fontWeight: 'bold', zIndex: 2
                  }}>
                    Stok Habis
                  </div>
                )}
              </div>
              <div className="product-name">{p.name}</div>
              <div className="product-price">{formatRupiah(p.price)}</div>
            </button>
          )})}
          {filtered.length === 0 && (
            <div className="pos-empty">Tidak ada produk.</div>
          )}
        </div>
      </div>

      <aside className="pos-cart card">
        <div className="cart-header">
          <h2>Pesanan</h2>
          {cart.items.length > 0 && (
            <button className="btn-ghost cart-clear" onClick={cart.clear}>
              Kosongkan
            </button>
          )}
        </div>

        <div className="cart-items">
          {cart.items.length === 0 && (
            <div className="cart-empty">Belum ada item.</div>
          )}
          {cart.items.map((i) => (
            <div key={i.productId} className="cart-item">
              <div className="cart-item-info">
                <div className="cart-item-name">{i.name}</div>
                <div className="cart-item-price">{formatRupiah(i.price)}</div>
              </div>
              <div className="qty-control">
                <button onClick={() => cart.decQty(i.productId)}>−</button>
                <span>{i.qty}</span>
                <button onClick={() => cart.incQty(i.productId)}>+</button>
              </div>
              <div className="cart-item-total">
                {formatRupiah(i.price * i.qty)}
              </div>
            </div>
          ))}
        </div>

        <div className="cart-summary">
          <div className="summary-row">
            <span>Subtotal</span>
            <span>{formatRupiah(subtotal)}</span>
          </div>
          <div className="summary-row">
            <span>Diskon</span>
            <input
              className="discount-input"
              type="number"
              min={0}
              value={cart.discount || ""}
              onChange={(e) => cart.setDiscount(Number(e.target.value))}
              placeholder="0"
            />
          </div>
          {taxRate > 0 && (
            <div className="summary-row">
              <span>
                Pajak ({settings?.taxRate}%){taxInclusive ? " termasuk" : ""}
              </span>
              <span>{formatRupiah(taxAmount)}</span>
            </div>
          )}
          <div className="summary-row total">
            <span>Total</span>
            <span>{formatRupiah(total)}</span>
          </div>
          <button
            className="btn-primary pay-btn"
            disabled={cart.items.length === 0}
            onClick={() => setPayOpen(true)}
          >
            Bayar {formatRupiah(total)}
          </button>
        </div>
      </aside>

      {payOpen && (
        <PaymentModal
          total={total}
          subtotal={subtotal}
          discount={cart.discount}
          tax={taxAmount}
          onClose={() => setPayOpen(false)}
        />
      )}
    </div>
  );
}
