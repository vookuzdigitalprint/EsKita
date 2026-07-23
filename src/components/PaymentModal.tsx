import { useMemo, useState } from "react";
import { useCartStore } from "@/store/cartStore";
import { useAuthStore } from "@/store/authStore";
import { useSettingsStore } from "@/store/settingsStore";
import { useDataStore } from "@/store/dataStore";
import { useOrderStore } from "@/store/orderStore";
import { useStockStore } from "@/store/stockStore";
import { Icon, type IconName } from "@/components/Icon";
import type { PaymentMethod } from "@/types";
import "./PaymentModal.css";

const METHODS: { key: PaymentMethod; label: string; icon: IconName }[] = [
  { key: "cash", label: "Tunai", icon: "cash" },
  { key: "qris", label: "QRIS", icon: "qris" },
  { key: "card", label: "Kartu", icon: "card" },
  { key: "ewallet", label: "E-Wallet", icon: "wallet" },
];

const QUICK_CASH = [50000, 100000, 150000, 200000];

export function PaymentModal({
  total,
  subtotal,
  discount,
  tax,
  onClose,
}: {
  total: number;
  subtotal: number;
  discount: number;
  tax: number;
  onClose: () => void;
}) {
  const clear = useCartStore((s) => s.clear);
  const items = useCartStore((s) => s.items);
  const tenantId = useAuthStore((s) => s.user!.tenantId);
  const cashierId = useAuthStore((s) => s.user!.id);
  const settings = useSettingsStore((s) => s.byTenant[tenantId]);
  const updateProduct = useDataStore((s) => s.updateProduct);
  const consume = useStockStore((s) => s.consume);
  const allProducts = useDataStore((s) => s.products);
  const addOrder = useOrderStore((s) => s.addOrder);
  const currency = settings?.currencySymbol ?? "Rp";
  const formatRupiah = (n: number) => currency + " " + n.toLocaleString("id-ID");

  const methods = useMemo(
    () => METHODS.filter((m) => settings?.paymentMethods[m.key] ?? true),
    [settings]
  );

  const [method, setMethod] = useState<PaymentMethod>(
    methods[0]?.key ?? "cash"
  );
  const [cash, setCash] = useState<number>(0);
  const [done, setDone] = useState(false);
  const [saved, setSaved] = useState(false);
  const [stockError, setStockError] = useState("");

  const change = cash - total;
  const canPay = method !== "cash" || cash >= total;

  const handlePay = async () => {
    if (stockError) return;
    if (!saved) {
      // validasi & kurangi stok bahan sesuai resep dulu
      for (const i of items) {
        const prod = useDataStore.getState().products.find((p) => p.id === i.productId);
        if (prod && prod.recipe.length > 0) {
          const ok = await consume(prod.recipe, i.qty);
          if (!ok) {
            setStockError(
              `Stok bahan untuk "${prod.name}" tidak cukup. Hubungi penanggung jawab stok.`
            );
            return;
          }
        }
      }
      // simpan transaksi + kurangi stok produk sekali saja
      await addOrder({
        tenantId,
        items: items.map((i) => ({ ...i })),
        subtotal,
        discount,
        tax,
        total,
        payments: [{ method, amount: total }],
        createdAt: new Date().toISOString(),
        cashierId,
        status: "paid",
      });
      items.forEach((i) => {
        const prod = allProducts.find((p) => p.id === i.productId);
        if (prod && (!prod.recipe || prod.recipe.length === 0)) {
          updateProduct(prod.id, { stock: Math.max(0, prod.stock - i.qty) });
        }
      });
      setSaved(true);
    }
    setDone(true);
  };

  const handleClose = () => {
    setStockError("");
    if (done) clear();
    onClose();
  };

  const handlePrintReceipt = async () => {
    try {
      // order object mockup since we don't have the full Order object here
      const orderData = {
        items,
        subtotal,
        discount,
        tax,
        total,
        payments: [{ method, amount: total }]
      };
      await import("@/lib/printer").then(m => m.printReceipt(orderData, settings, cash));
    } catch (e: any) {
      alert(e.message || "Gagal mencetak struk.");
    }
  };

  if (done) {
    return (
      <div className="modal-overlay" onClick={handleClose}>
        <div className="modal card success" onClick={(e) => e.stopPropagation()}>
          <div className="success-icon">
            <Icon name="check" size={40} />
          </div>
          <h2>Pembayaran Berhasil</h2>
          <p className="success-total">{formatRupiah(total)}</p>
          {method === "cash" && change > 0 && (
            <p className="success-change">
              Kembalian: <strong>{formatRupiah(change)}</strong>
            </p>
          )}
          <button className="btn-primary" onClick={handleClose}>
            Transaksi Baru
          </button>
          <button className="btn-outline" onClick={handlePrintReceipt} style={{ marginTop: 10 }}>
            <Icon name="print" /> Cetak Struk
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal card" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <h2>Pembayaran</h2>
          <button className="btn-ghost icon-btn" onClick={onClose}>
            <Icon name="close" />
          </button>
        </div>

        <div className="pay-total-box">
          <span>Total Tagihan</span>
          <strong>{formatRupiah(total)}</strong>
        </div>

        <div className="pay-methods">
          {methods.map((m) => (
            <button
              key={m.key}
              className={"pay-method" + (method === m.key ? " active" : "")}
              onClick={() => setMethod(m.key)}
            >
              <span className="pay-method-icon">
                <Icon name={m.icon} size={24} />
              </span>
              {m.label}
            </button>
          ))}
        </div>

        {method === "cash" && (
          <div className="cash-section">
            <label>
              Uang Diterima
              <input
                type="number"
                value={cash || ""}
                onChange={(e) => setCash(Number(e.target.value))}
                placeholder="0"
                autoFocus
              />
            </label>
            <div className="quick-cash">
              {QUICK_CASH.map((c) => (
                <button key={c} onClick={() => setCash(c)}>
                  {formatRupiah(c)}
                </button>
              ))}
              <button onClick={() => setCash(total)}>Uang Pas</button>
            </div>
            {cash > 0 && (
              <div className={"change-row" + (change < 0 ? " neg" : "")}>
                <span>Kembalian</span>
                <strong>{formatRupiah(Math.max(0, change))}</strong>
              </div>
            )}
          </div>
        )}

        {stockError && (
          <div className="pay-stock-error">
            <div className="login-error">{stockError}</div>
            <button className="btn-ghost" onClick={handleClose}>
              Tutup
            </button>
          </div>
        )}

        <button
          className="btn-primary pay-confirm"
          disabled={!canPay || !!stockError}
          onClick={handlePay}
        >
          Konfirmasi Pembayaran
        </button>
      </div>
    </div>
  );
}
