import { useMemo, useState } from "react";
import { useDataStore } from "@/store/dataStore";
import { useAuthStore } from "@/store/authStore";
import { useDbStore } from "@/store/dbStore";
import { useSettingsStore } from "@/store/settingsStore";
import { useOrderStore } from "@/store/orderStore";
import { printReceipt } from "@/lib/printer";
import { can } from "@/lib/permissions";
import { Icon, type IconName } from "@/components/Icon";
import type { Order, Product, User } from "@/types";
import "./ReportsPage.css";

type RangeKey = "today" | "yesterday" | "7d" | "30d" | "month" | "custom";

function startOfDay(d: Date) {
  const x = new Date(d);
  x.setHours(0, 0, 0, 0);
  return x;
}
function ymd(d: Date) {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

export function ReportsPage() {
  const tenantId = useAuthStore((s) => s.user!.tenantId);
  const role = useAuthStore((s) => s.user!.role);
  const showFinancial = can(role, "report.financial");
  const products = useDataStore((s) => s.products).filter(
    (p) => p.tenantId === tenantId
  );
  const categories = useDataStore((s) => s.categories).filter(
    (c) => c.tenantId === tenantId
  );
  const users: User[] = useDbStore((s) => s.usersOfTenant(tenantId));
  const settings = useSettingsStore((s) => s.byTenant[tenantId]);
  const allOrders = useOrderStore((s) => s.ordersByTenant(tenantId));

  const currency = settings?.currencySymbol ?? "Rp";
  const fmt = (n: number) => currency + " " + Math.round(n).toLocaleString("id-ID");
  const fmtDate = (iso: string) =>
    new Date(iso).toLocaleString("id-ID", {
      day: "2-digit",
      month: "short",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });

  const [range, setRange] = useState<RangeKey>("today");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [methodFilter, setMethodFilter] = useState<"all" | string>("all");

  const { fromD, toD } = useMemo(() => {
    const now = new Date();
    let f = startOfDay(now);
    let t = new Date(now);
    t.setHours(23, 59, 59, 999);
    switch (range) {
      case "today":
        break;
      case "yesterday":
        f = startOfDay(new Date(now.getTime() - 86400000));
        t = new Date(f);
        t.setHours(23, 59, 59, 999);
        break;
      case "7d":
        f = startOfDay(new Date(now.getTime() - 6 * 86400000));
        break;
      case "30d":
        f = startOfDay(new Date(now.getTime() - 29 * 86400000));
        break;
      case "month": {
        const m = now.getMonth();
        const y = now.getFullYear();
        f = new Date(y, m, 1, 0, 0, 0, 0);
        t = new Date(y, m + 1, 0, 23, 59, 59, 999);
        break;
      }
      case "custom": {
        if (from) f = startOfDay(new Date(from));
        if (to) {
          t = new Date(to);
          t.setHours(23, 59, 59, 999);
        }
        break;
      }
    }
    return { fromD: f, toD: t };
  }, [range, from, to]);

  const orders = useMemo(
    () =>
      allOrders.filter((o) => {
        const d = new Date(o.createdAt);
        if (d < fromD || d > toD) return false;
        if (methodFilter !== "all" && o.payments[0]?.method !== methodFilter)
          return false;
        return true;
      }),
    [allOrders, fromD, toD, methodFilter]
  );

  const productMap = useMemo(() => {
    const m = new Map<string, Product>();
    products.forEach((p) => m.set(p.id, p));
    return m;
  }, [products]);

  // Ringkasan
  const summary = useMemo(() => {
    const gross = orders.reduce((s, o) => s + o.subtotal, 0);
    const discount = orders.reduce((s, o) => s + o.discount, 0);
    const tax = orders.reduce((s, o) => s + o.tax, 0);
    const net = orders.reduce((s, o) => s + o.total, 0);
    const cost = orders.reduce((s, o) => {
      return (
        s +
        o.items.reduce((cs, i) => {
          const p = productMap.get(i.productId);
          return cs + (p ? p.cost : 0) * i.qty;
        }, 0)
      );
    }, 0);
    const profit = showFinancial ? net - cost : 0;
    const itemsSold = orders.reduce(
      (s, o) => s + o.items.reduce((a, i) => a + i.qty, 0),
      0
    );
    const avg = orders.length ? net / orders.length : 0;
    return { gross, discount, tax, net, cost, profit, itemsSold, avg };
  }, [orders, productMap, showFinancial]);

  // Per hari
  const byDay = useMemo(() => {
    const m = new Map<string, { net: number; orders: number; items: number; profit: number }>();
    orders.forEach((o) => {
      const key = ymd(new Date(o.createdAt));
      const cur = m.get(key) || { net: 0, orders: 0, items: 0, profit: 0 };
      cur.net += o.total;
      cur.orders += 1;
      cur.items += o.items.reduce((a, i) => a + i.qty, 0);
      if (showFinancial) {
        const cost = o.items.reduce((cs, i) => {
          const p = productMap.get(i.productId);
          return cs + (p ? p.cost : 0) * i.qty;
        }, 0);
        cur.profit += o.total - cost;
      }
      m.set(key, cur);
    });
    return Array.from(m.entries())
      .map(([day, v]) => ({ day, ...v }))
      .sort((a, b) => a.day.localeCompare(b.day));
  }, [orders, productMap, showFinancial]);

  // Produk terlaris
  const topProducts = useMemo(() => {
    const m = new Map<string, { qty: number; revenue: number }>();
    orders.forEach((o) =>
      o.items.forEach((i) => {
        const cur = m.get(i.productId) || { qty: 0, revenue: 0 };
        cur.qty += i.qty;
        cur.revenue += i.price * i.qty;
        m.set(i.productId, cur);
      })
    );
    return Array.from(m.entries())
      .map(([id, v]) => ({
        id,
        name: productMap.get(id)?.name ?? "—",
        qty: v.qty,
        revenue: v.revenue,
      }))
      .sort((a, b) => b.qty - a.qty);
  }, [orders, productMap]);

  // Hapus Data Lama
  const deleteOldOrders = useOrderStore((s) => s.deleteOldOrders);
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [deleteBefore, setDeleteBefore] = useState("");
  const [isDeleting, setIsDeleting] = useState(false);

  const handleDeleteOldData = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!deleteBefore) return;
    if (!window.confirm(`Yakin ingin menghapus semua transaksi sebelum ${deleteBefore}? Data yang dihapus tidak bisa dikembalikan.`)) return;

    setIsDeleting(true);
    try {
      // Set to 00:00:00 of the selected date
      const date = new Date(deleteBefore);
      date.setHours(0, 0, 0, 0);
      await deleteOldOrders(tenantId, date);
      setShowDeleteModal(false);
      setDeleteBefore("");
      alert("Data lama berhasil dihapus.");
    } catch (err: any) {
      alert("Gagal menghapus data: " + err.message);
    } finally {
      setIsDeleting(false);
    }
  };

  // Detail Order Modal
  const [selectedOrder, setSelectedOrder] = useState<Order | null>(null);
  const handlePrintSelected = async () => {
    if (!selectedOrder) return;
    try {
      await printReceipt(selectedOrder, settings);
    } catch (e: any) {
      alert(e.message || "Gagal mencetak struk.");
    }
  };

  // Per kasir
  const byCashier = useMemo(() => {
    const m = new Map<string, { net: number; orders: number }>();
    orders.forEach((o) => {
      const cur = m.get(o.cashierId) || { net: 0, orders: 0 };
      cur.net += o.total;
      cur.orders += 1;
      m.set(o.cashierId, cur);
    });
    return Array.from(m.entries()).map(([id, v]) => ({
      name: users.find((u) => u.id === id)?.name ?? "—",
      ...v,
    }));
  }, [orders, users]);

  // Per metode bayar
  const byMethod = useMemo(() => {
    const m = new Map<string, { net: number; orders: number }>();
    orders.forEach((o) => {
      const key = o.payments[0]?.method ?? "cash";
      const cur = m.get(key) || { net: 0, orders: 0 };
      cur.net += o.total;
      cur.orders += 1;
      m.set(key, cur);
    });
    const labels: Record<string, string> = {
      cash: "Tunai",
      qris: "QRIS",
      card: "Kartu",
      ewallet: "E-Wallet",
    };
    return Array.from(m.entries()).map(([k, v]) => ({
      method: k,
      label: labels[k] ?? k,
      ...v,
    }));
  }, [orders]);

  // Per kategori
  const byCategory = useMemo(() => {
    const m = new Map<string, { qty: number; revenue: number }>();
    orders.forEach((o) =>
      o.items.forEach((i) => {
        const p = productMap.get(i.productId);
        const catId = p?.categoryId ?? "";
        const cur = m.get(catId) || { qty: 0, revenue: 0 };
        cur.qty += i.qty;
        cur.revenue += i.price * i.qty;
        m.set(catId, cur);
      })
    );
    return Array.from(m.entries()).map(([id, v]) => ({
      name: categories.find((c) => c.id === id)?.name ?? "Tanpa Kategori",
      ...v,
    }));
  }, [orders, productMap, categories]);

  // Ekspor CSV
  const exportCsv = () => {
    const headers = [
      "No Invoice",
      "Tanggal",
      "Kasir",
      "Metode",
      "Item",
      "Qty",
      "Subtotal",
      "Diskon",
      "Pajak",
      "Total",
      ...(showFinancial ? ["Modal", "Laba"] : []),
    ];
    const rows = orders.map((o) => {
      const qty = o.items.reduce((a, i) => a + i.qty, 0);
      const items = o.items.map((i) => `${i.name}(${i.qty})`).join("; ");
      const cashier = users.find((u) => u.id === o.cashierId)?.name ?? "—";
      const cost = o.items.reduce((cs, i) => {
        const p = productMap.get(i.productId);
        return cs + (p ? p.cost : 0) * i.qty;
      }, 0);
      const profit = o.total - cost;
      return [
        o.number,
        o.createdAt,
        cashier,
        byMethodLabel(o.payments[0]?.method),
        items,
        qty,
        o.subtotal,
        o.discount,
        o.tax,
        o.total,
        ...(showFinancial ? [cost, profit] : []),
      ];
    });
    const csv =
      headers.join(",") +
      "\n" +
      rows
        .map((r) => r.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(","))
        .join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `laporan-${ymd(fromD)}_${ymd(toD)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const byMethodLabel = (k?: string) => {
    const labels: Record<string, string> = {
      cash: "Tunai",
      qris: "QRIS",
      card: "Kartu",
      ewallet: "E-Wallet",
    };
    return k ? labels[k] ?? k : "—";
  };

  const RANGES: { key: RangeKey; label: string }[] = [
    { key: "today", label: "Hari Ini" },
    { key: "yesterday", label: "Kemarin" },
    { key: "7d", label: "7 Hari" },
    { key: "30d", label: "30 Hari" },
    { key: "month", label: "Bulan Ini" },
    { key: "custom", label: "Kustom" },
  ];

  const maxDay = Math.max(1, ...byDay.map((d) => d.net));

  const summaryCards: {
    icon: IconName;
    value: string;
    label: string;
    hint: string;
    accent?: boolean;
  }[] = [
    { icon: "receipt", value: fmt(summary.net), label: "Total Penjualan", hint: "Total uang dari semua transaksi (setelah diskon + pajak) pada periode ini." },
    { icon: "trending", value: String(orders.length), label: "Jumlah Transaksi", hint: "Banyaknya struk/transaksi yang berhasil dibayar." },
    { icon: "box", value: String(summary.itemsSold), label: "Item Terjual", hint: "Total jumlah barang yang terjual (qty seluruh item)." },
    { icon: "coins", value: fmt(summary.avg), label: "Rata-rata/Transaksi", hint: "Total penjualan dibagi jumlah transaksi (nilai rata-rata per struk)." },
    { icon: "tag", value: fmt(summary.discount), label: "Total Diskon", hint: "Akumulasi potongan harga yang diberikan." },
    { icon: "tax", value: fmt(summary.tax), label: "Total Pajak", hint: "Akumulasi pajak (PPN) dari transaksi." },
  ];
  if (showFinancial) {
    summaryCards.push(
      { icon: "cash", value: fmt(summary.cost), label: "Total Modal", hint: "Total biaya pokok (harga beli × qty) dari barang terjual." },
      { icon: "trending", value: fmt(summary.profit), label: "Laba Kotor", hint: "Total penjualan dikurangi total modal. Belum dipotong operasional.", accent: true }
    );
  }

  const periodLabel =
    range === "custom"
      ? `${from || "?"} s.d. ${to || "?"}`
      : RANGES.find((r) => r.key === range)?.label;

  return (
    <div className="page reports">
      <div className="page-header reports-header">
        <div>
          <h1>Dashboard</h1>
          <p className="period-label">
            Periode: {periodLabel} ·{" "}
            {fromD.toLocaleDateString("id-ID")} – {toD.toLocaleDateString("id-ID")}
            {methodFilter !== "all" && ` · Metode: ${byMethodLabel(methodFilter)}`}
          </p>
        </div>
        <div className="reports-actions no-print">
          <button className="btn-ghost danger" onClick={() => setShowDeleteModal(true)}>
            <Icon name="trash" size={16} /> Hapus Data Lama
          </button>
          <button className="btn-ghost" onClick={exportCsv} disabled={!orders.length}>
            <Icon name="upload" size={16} /> CSV
          </button>
          <button className="btn-ghost" onClick={() => window.print()}>
            <Icon name="print" size={16} /> Cetak
          </button>
        </div>
      </div>

      <div className="filters no-print">
        <div className="range-tabs">
          {RANGES.map((r) => (
            <button
              key={r.key}
              className={"range-tab" + (range === r.key ? " active" : "")}
              onClick={() => setRange(r.key)}
            >
              {r.label}
            </button>
          ))}
        </div>
        {range === "custom" && (
          <div className="custom-range">
            <label>
              Dari
              <input
                type="date"
                value={from}
                onChange={(e) => setFrom(e.target.value)}
              />
            </label>
            <label>
              Sampai
              <input
                type="date"
                value={to}
                onChange={(e) => setTo(e.target.value)}
              />
            </label>
          </div>
        )}
        <label className="method-filter">
          Metode
          <select
            value={methodFilter}
            onChange={(e) => setMethodFilter(e.target.value)}
          >
            <option value="all">Semua</option>
            <option value="cash">Tunai</option>
            <option value="qris">QRIS</option>
            <option value="card">Kartu</option>
            <option value="ewallet">E-Wallet</option>
          </select>
        </label>
      </div>

      <>
      {!orders.length && (
        <div className="empty-state card">Tidak ada transaksi pada periode ini.</div>
      )}

      {orders.length > 0 && (
        <>
          {/* RINGKASAN */}
          <section className="report-section">
            <h2 className="section-title">Ringkasan</h2>
            <div className="stat-grid">
              {summaryCards.map((c) => (
                <div
                  key={c.label}
                  className={"card stat-card" + (c.accent ? " accent" : "")}
                  title={c.hint}
                >
                  <div className="stat-icon"><Icon name={c.icon} size={24} /></div>
                  <div>
                    <div className="stat-value">{c.value}</div>
                    <div className="stat-label">
                      {c.label}
                      <span className="stat-hint"><Icon name="info" size={13} /></span>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </section>

          {/* TREN HARIAN */}
          <section className="report-section">
            <div className="panel">
              <div className="panel-head">
                <h2 className="section-title">Tren Penjualan Harian</h2>
              </div>
              <div className="chart">
                {byDay.map((d) => (
                  <div key={d.day} className="chart-bar-wrap">
                    <div className="chart-bar" style={{ height: `${(d.net / maxDay) * 100}%` }}>
                      <span className="chart-bar-val">{fmt(d.net)}</span>
                    </div>
                    <span className="chart-bar-label">{d.day.slice(5)}</span>
                  </div>
                ))}
              </div>
              <div className="table-wrap">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>Tanggal</th>
                      <th>Transaksi</th>
                      <th>Item</th>
                      <th>Penjualan</th>
                      {showFinancial && <th>Laba</th>}
                    </tr>
                  </thead>
                  <tbody>
                    {byDay.map((d) => (
                      <tr key={d.day}>
                        <td>{d.day}</td>
                        <td>{d.orders}</td>
                        <td>{d.items}</td>
                        <td>{fmt(d.net)}</td>
                        {showFinancial && <td>{fmt(d.profit)}</td>}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </section>

          {/* LAPORAN PENJUALAN PER PRODUK */}
          <section className="report-section">
            <div className="panel">
              <div className="panel-head">
                <h2 className="section-title">Penjualan per Produk</h2>
              </div>
              <div className="table-wrap">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>Produk</th>
                      <th>Qty Terjual</th>
                      <th>Pendapatan</th>
                    </tr>
                  </thead>
                  <tbody>
                    {topProducts.map((p, i) => (
                      <tr key={p.id}>
                        <td>
                          <span className="rank">{i + 1}</span> {p.name}
                        </td>
                        <td>{p.qty}</td>
                        <td>{fmt(p.revenue)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </section>

          {/* PER KASIR & METODE & KATEGORI */}
          <div className="report-cols">
            <section className="report-section">
              <div className="panel">
                <div className="panel-head">
                  <h2 className="section-title">per Kasir</h2>
                </div>
                <div className="table-wrap">
                  <table className="data-table">
                    <thead>
                      <tr><th>Kasir</th><th>Trx</th><th>Total</th></tr>
                    </thead>
                    <tbody>
                      {byCashier.map((c) => (
                        <tr key={c.name}>
                          <td>{c.name}</td>
                          <td>{c.orders}</td>
                          <td>{fmt(c.net)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </section>

            <section className="report-section">
              <div className="panel">
                <div className="panel-head">
                  <h2 className="section-title">per Metode Bayar</h2>
                </div>
                <div className="table-wrap">
                  <table className="data-table">
                    <thead>
                      <tr><th>Metode</th><th>Trx</th><th>Total</th></tr>
                    </thead>
                    <tbody>
                      {byMethod.map((m) => (
                        <tr key={m.method}>
                          <td>{m.label}</td>
                          <td>{m.orders}</td>
                          <td>{fmt(m.net)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </section>

            <section className="report-section">
              <div className="panel">
                <div className="panel-head">
                  <h2 className="section-title">per Kategori</h2>
                </div>
                <div className="table-wrap">
                  <table className="data-table">
                    <thead>
                      <tr><th>Kategori</th><th>Qty</th><th>Pendapatan</th></tr>
                    </thead>
                    <tbody>
                      {byCategory.map((c) => (
                        <tr key={c.name}>
                          <td>{c.name}</td>
                          <td>{c.qty}</td>
                          <td>{fmt(c.revenue)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </section>
          </div>

          {/* RIWAYAT TRANSAKSI */}
          <section className="report-section">
            <div className="panel">
              <div className="panel-head">
                <h2 className="section-title">Riwayat Transaksi</h2>
              </div>
              <div className="table-wrap">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>Invoice</th>
                      <th>Waktu</th>
                      <th>Kasir</th>
                      <th>Metode</th>
                      <th>Item</th>
                      <th>Subtotal</th>
                      <th>Diskon</th>
                      <th>Pajak</th>
                      <th>Total</th>
                      {showFinancial && <th>Modal</th>}
                      {showFinancial && <th>Laba</th>}
                    </tr>
                  </thead>
                  <tbody>
                    {orders.map((o: Order) => {
                      const cost = o.items.reduce((cs, i) => {
                        const p = productMap.get(i.productId);
                        return cs + (p ? p.cost : 0) * i.qty;
                      }, 0);
                      const qty = o.items.reduce((a, i) => a + i.qty, 0);
                      return (
                        <tr key={o.id}>
                          <td>
                            <a 
                              href="#" 
                              onClick={(e) => { e.preventDefault(); setSelectedOrder(o); }}
                              style={{ color: "var(--primary)", textDecoration: "underline", cursor: "pointer" }}
                            >
                              {o.number}
                            </a>
                          </td>
                          <td>{fmtDate(o.createdAt)}</td>
                          <td>{users.find((u) => u.id === o.cashierId)?.name ?? "—"}</td>
                          <td>{byMethodLabel(o.payments[0]?.method)}</td>
                          <td>{qty}</td>
                          <td>{fmt(o.subtotal)}</td>
                          <td>{fmt(o.discount)}</td>
                          <td>{fmt(o.tax)}</td>
                          <td>{fmt(o.total)}</td>
                          {showFinancial && <td>{fmt(cost)}</td>}
                          {showFinancial && <td>{fmt(o.total - cost)}</td>}
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          </section>
        </>
      )}
      </>

      {/* Modal Hapus Data Lama */}
      {showDeleteModal && (
        <div className="modal-overlay" onClick={() => !isDeleting && setShowDeleteModal(false)}>
          <form className="modal card" onClick={(e) => e.stopPropagation()} onSubmit={handleDeleteOldData}>
            <div className="modal-header">
              <h2>Hapus Data Lama</h2>
              <button
                type="button"
                className="btn-ghost icon-btn"
                onClick={() => !isDeleting && setShowDeleteModal(false)}
              >
                <Icon name="close" />
              </button>
            </div>
            <div style={{ padding: '0.5rem 0', color: 'var(--text-light)', fontSize: '0.9rem' }}>
              Semua data riwayat transaksi penjualan yang terjadi <b>sebelum</b> tanggal yang Anda pilih akan dihapus permanen.
            </div>
            <div className="form-grid" style={{ marginTop: '1rem' }}>
              <label className="full">
                Hapus sebelum tanggal:
                <input
                  type="date"
                  required
                  value={deleteBefore}
                  onChange={(e) => setDeleteBefore(e.target.value)}
                  disabled={isDeleting}
                />
              </label>
            </div>
            <div className="modal-actions" style={{ marginTop: '2rem' }}>
              <button
                type="button"
                className="btn-ghost"
                onClick={() => setShowDeleteModal(false)}
                disabled={isDeleting}
              >
                Batal
              </button>
              <button type="submit" className="btn-primary danger" disabled={isDeleting}>
                {isDeleting ? "Menghapus..." : "Hapus Permanen"}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Modal Detail Nota */}
      {selectedOrder && (
        <div className="modal-overlay" onClick={() => setSelectedOrder(null)}>
          <div className="modal card" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h2>Detail Transaksi {selectedOrder.number}</h2>
              <button className="btn-ghost icon-btn" type="button" onClick={() => setSelectedOrder(null)}>
                <Icon name="close" />
              </button>
            </div>
            
            <div style={{ margin: "1rem 0", lineHeight: "1.6" }}>
              <div><strong>Waktu:</strong> {fmtDate(selectedOrder.createdAt)}</div>
              <div><strong>Kasir:</strong> {users.find(u => u.id === selectedOrder.cashierId)?.name || "—"}</div>
              <div><strong>Metode:</strong> {byMethodLabel(selectedOrder.payments[0]?.method)}</div>
              
              <table style={{ width: "100%", marginTop: "1rem", borderCollapse: "collapse" }}>
                <thead>
                  <tr style={{ borderBottom: "1px solid var(--border)" }}>
                    <th style={{ textAlign: "left", padding: "0.5rem 0" }}>Item</th>
                    <th style={{ textAlign: "right", padding: "0.5rem 0" }}>Qty</th>
                    <th style={{ textAlign: "right", padding: "0.5rem 0" }}>Harga</th>
                    <th style={{ textAlign: "right", padding: "0.5rem 0" }}>Total</th>
                  </tr>
                </thead>
                <tbody>
                  {selectedOrder.items.map((i: any, idx: number) => (
                    <tr key={idx}>
                      <td style={{ padding: "0.5rem 0" }}>{i.name}</td>
                      <td style={{ textAlign: "right", padding: "0.5rem 0" }}>{i.qty}</td>
                      <td style={{ textAlign: "right", padding: "0.5rem 0" }}>{fmt(i.price)}</td>
                      <td style={{ textAlign: "right", padding: "0.5rem 0" }}>{fmt(i.qty * i.price)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <div style={{ marginTop: "1rem", textAlign: "right" }}>
                <div>Subtotal: {fmt(selectedOrder.subtotal)}</div>
                {selectedOrder.discount > 0 && <div>Diskon: -{fmt(selectedOrder.discount)}</div>}
                {selectedOrder.tax > 0 && <div>Pajak: {fmt(selectedOrder.tax)}</div>}
                <div style={{ fontWeight: "bold", fontSize: "1.1rem", marginTop: "0.5rem" }}>
                  Total: {fmt(selectedOrder.total)}
                </div>
              </div>
            </div>

            <div className="modal-actions">
              <button className="btn-primary" type="button" onClick={handlePrintSelected}>
                <Icon name="print" size={16} /> Cetak Struk
              </button>
            </div>
          </div>
        </div>
      )}

    </div>
  );
}
