import { useState, useMemo } from "react";
import { useAuthStore } from "@/store/authStore";
import { useCashStore } from "@/store/cashStore";
import { useOrderStore } from "@/store/orderStore";
import { useDbStore } from "@/store/dbStore";
import { Icon } from "@/components/Icon";
import type { CashTransactionType } from "@/types";
import "./CashPage.css";

function isToday(dateStr: string) {
  const d = new Date(dateStr);
  const today = new Date();
  return (
    d.getDate() === today.getDate() &&
    d.getMonth() === today.getMonth() &&
    d.getFullYear() === today.getFullYear()
  );
}

export function CashPage() {
  const user = useAuthStore((s) => s.user)!;
  const users = useDbStore((s) => s.users);
  const transactions = useCashStore((s) => s.transactionsByTenant(user.tenantId));
  const addTransaction = useCashStore((s) => s.addTransaction);
  const orders = useOrderStore((s) => s.ordersByTenant(user.tenantId));

  const [modalType, setModalType] = useState<CashTransactionType | null>(null);
  const [amount, setAmount] = useState("");
  const [description, setDescription] = useState("");
  
  // Ambil transaksi kas hari ini saja
  const todaysTransactions = useMemo(() => {
    return transactions.filter(t => isToday(t.createdAt));
  }, [transactions]);

  // Hitung total penjualan tunai hari ini
  const cashSalesToday = useMemo(() => {
    const todaysOrders = orders.filter(o => isToday(o.createdAt) && o.status === "paid");
    let totalCash = 0;
    todaysOrders.forEach(o => {
      const cashPay = o.payments.find(p => p.method === "cash");
      if (cashPay) totalCash += cashPay.amount;
    });
    return totalCash;
  }, [orders]);

  const summary = useMemo(() => {
    let initialCash = 0;
    let income = 0;
    let expense = 0;

    todaysTransactions.forEach(t => {
      if (t.type === "kas_awal") initialCash += t.amount;
      else if (t.type === "pemasukan") income += t.amount;
      else if (t.type === "pengeluaran") expense += t.amount;
    });

    const expectedCash = initialCash + income + cashSalesToday - expense;
    return { initialCash, income, expense, expectedCash };
  }, [todaysTransactions, cashSalesToday]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!modalType || !amount || isNaN(Number(amount))) return;

    await addTransaction({
      tenantId: user.tenantId,
      type: modalType,
      amount: Number(amount),
      description: description.trim(),
      userId: user.id,
      createdAt: new Date().toISOString(),
    });

    setModalType(null);
    setAmount("");
    setDescription("");
  };

  const getUserName = (id: string) => users.find((u) => u.id === id)?.name || id;

  const TYPE_LABEL: Record<CashTransactionType, string> = {
    kas_awal: "Set Modal / Kas Awal",
    pemasukan: "Pemasukan Lain",
    pengeluaran: "Pengeluaran",
  };

  return (
    <div className="page">
      <div className="page-header">
        <h1>Kelola Kas (Hari Ini)</h1>
        <div className="cash-actions">
          <button className="btn-primary" onClick={() => setModalType("kas_awal")}>
            <Icon name="wallet" size={16} /> Kas Awal
          </button>
          <button className="btn-outline" style={{ borderColor: 'var(--primary)', color: 'var(--primary)' }} onClick={() => setModalType("pemasukan")}>
            <Icon name="plus" size={16} /> Pemasukan
          </button>
          <button className="btn-outline danger" onClick={() => setModalType("pengeluaran")}>
            <Icon name="trash" size={16} /> Pengeluaran
          </button>
        </div>
      </div>

      <div className="cash-dashboard">
        <div className="cash-card">
          <div className="cash-title">Kas Awal</div>
          <div className="cash-val">Rp {summary.initialCash.toLocaleString("id-ID")}</div>
        </div>
        <div className="cash-card">
          <div className="cash-title">Pemasukan Penjualan Tunai</div>
          <div className="cash-val">Rp {cashSalesToday.toLocaleString("id-ID")}</div>
        </div>
        <div className="cash-card">
          <div className="cash-title">Pemasukan Lainnya</div>
          <div className="cash-val">Rp {summary.income.toLocaleString("id-ID")}</div>
        </div>
        <div className="cash-card danger">
          <div className="cash-title">Total Pengeluaran</div>
          <div className="cash-val">Rp {summary.expense.toLocaleString("id-ID")}</div>
        </div>
        <div className="cash-card highlight">
          <div className="cash-title">Saldo Akhir di Laci</div>
          <div className="cash-val">Rp {summary.expectedCash.toLocaleString("id-ID")}</div>
        </div>
      </div>

      <div className="card" style={{ marginTop: '2rem' }}>
        <h2>Riwayat Mutasi Kas Hari Ini</h2>
        {todaysTransactions.length === 0 ? (
          <div className="empty-note">Belum ada mutasi kas hari ini.</div>
        ) : (
          <div className="table-responsive">
            <table className="table">
              <thead>
                <tr>
                  <th>Waktu</th>
                  <th>Jenis</th>
                  <th>Keterangan</th>
                  <th>Nominal</th>
                  <th>Oleh</th>
                </tr>
              </thead>
              <tbody>
                {todaysTransactions.map(t => (
                  <tr key={t.id}>
                    <td>
                      {new Date(t.createdAt).toLocaleTimeString("id-ID", {
                        hour: "2-digit",
                        minute: "2-digit",
                      })}
                    </td>
                    <td>
                      <span className={`badge ${t.type === 'pengeluaran' ? 'danger' : 'primary'}`}>
                        {TYPE_LABEL[t.type]}
                      </span>
                    </td>
                    <td>{t.description || "-"}</td>
                    <td style={{ color: t.type === 'pengeluaran' ? 'var(--danger)' : 'inherit' }}>
                      {t.type === 'pengeluaran' ? "-" : "+"} Rp {t.amount.toLocaleString("id-ID")}
                    </td>
                    <td>{getUserName(t.userId)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {modalType && (
        <div className="modal-backdrop">
          <div className="modal cash-modal">
            <h2>{TYPE_LABEL[modalType]}</h2>
            <form onSubmit={handleSubmit} className="cash-form">
              <label>
                Nominal (Rp)
                <input
                  type="number"
                  min="0"
                  step="100"
                  required
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                  placeholder="Contoh: 50000"
                  autoFocus
                />
              </label>
              
              <label>
                Keterangan
                <input
                  type="text"
                  required={modalType === 'pengeluaran'}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder={modalType === 'pengeluaran' ? "Mis. Beli es batu" : "Mis. Modal pagi"}
                />
              </label>

              <div className="modal-actions">
                <button
                  type="button"
                  className="btn-ghost"
                  onClick={() => setModalType(null)}
                >
                  Batal
                </button>
                <button type="submit" className={modalType === 'pengeluaran' ? "btn-danger" : "btn-primary"}>
                  Simpan
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
