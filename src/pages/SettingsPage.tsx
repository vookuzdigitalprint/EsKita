import { useMemo, useState } from "react";
import { useAuthStore } from "@/store/authStore";
import { useSettingsStore } from "@/store/settingsStore";
import { useDataStore } from "@/store/dataStore";
import { useDbStore } from "@/store/dbStore";
import { connectPrinter, EscPosBuilder, sendPrintData, isPrinterConnected } from "@/lib/printer";
import { resizeImageFile } from "@/lib/image";
import { applyThemeColor } from "@/lib/color";
import { Icon, type IconName } from "@/components/Icon";
import {
  THEME_PRESETS,
  type PaymentMethod,
} from "@/types";
import "./SettingsPage.css";

type Tab = "profil" | "transaksi" | "struk" | "kategori" | "tampilan" | "pin";

const TABS: { key: Tab; label: string; icon: IconName }[] = [
  { key: "profil", label: "Profil Usaha", icon: "store" },
  { key: "transaksi", label: "Pajak & Pembayaran", icon: "tax" },
  { key: "struk", label: "Struk", icon: "receipt" },
  { key: "kategori", label: "Kategori", icon: "tag" },
  { key: "tampilan", label: "Tampilan", icon: "palette" },
  { key: "pin", label: "Ganti PIN", icon: "lock" },
];

const PAY_LABELS: Record<PaymentMethod, string> = {
  cash: "Tunai",
  qris: "QRIS",
  card: "Kartu",
  ewallet: "E-Wallet",
};

type Settings = NonNullable<
  ReturnType<typeof useSettingsStore.getState>["byTenant"][string]
>;

export function SettingsPage() {
  const user = useAuthStore((s) => s.user)!;
  const tenantId = user.tenantId;
  const settings = useSettingsStore((s) => s.byTenant[tenantId]);
  const update = useSettingsStore((s) => s.update);
  const [tab, setTab] = useState<Tab>("profil");
  const [saved, setSaved] = useState(false);

  if (!settings) return <div className="page">Memuat...</div>;

  const flash = () => {
    setSaved(true);
    setTimeout(() => setSaved(false), 1500);
  };

  // draft lokal agar tidak auto-save
  const [draft, setDraft] = useState<Settings>(() => ({ ...settings }));
  const setField = <K extends keyof Settings>(key: K, value: Settings[K]) =>
    setDraft((d) => ({ ...d, [key]: value }));

  const save = () => {
    update(tenantId, draft);
    flash();
  };

  return (
    <div className="page">
      <div className="page-header">
        <h1>Pengaturan</h1>
        {saved && <span className="saved-badge">✓ Tersimpan</span>}
      </div>

      <div className="settings-layout">
        <nav className="settings-tabs">
          {TABS.map((t) => (
            <button
              key={t.key}
              className={"settings-tab" + (tab === t.key ? " active" : "")}
              onClick={() => {
                setTab(t.key);
                setDraft({ ...settings });
              }}
            >
              <Icon name={t.icon} size={18} />
              {t.label}
            </button>
          ))}
        </nav>

        <div className="settings-panel card">
          {tab === "profil" && (
            <ProfileTab draft={draft} setField={setField} onSave={save} />
          )}
          {tab === "transaksi" && (
            <TransaksiTab draft={draft} setField={setField} onSave={save} />
          )}
          {tab === "struk" && (
            <StrukTab draft={draft} setField={setField} onSave={save} />
          )}
          {tab === "kategori" && <KategoriTab tenantId={tenantId} />}
          {tab === "tampilan" && (
            <TampilanTab draft={draft} setField={setField} onSave={save} />
          )}
          {tab === "pin" && <PinTab userId={user.id} />}
        </div>
      </div>
    </div>
  );
}

type TabProps = {
  draft: Settings;
  setField: <K extends keyof Settings>(key: K, value: Settings[K]) => void;
  onSave: () => void;
};

function ProfileTab({ draft, setField, onSave }: TabProps) {
  const user = useAuthStore((s) => s.user)!;
  const logout = useAuthStore((s) => s.logout);
  const [isDeleting, setIsDeleting] = useState(false);

  const onLogo = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const dataUrl = await resizeImageFile(file, { maxSize: 200, quality: 0.85 });
    setField("logo", dataUrl);
  };

  const handleDeleteAccount = async () => {
    const confirm1 = window.confirm("PERINGATAN: Tindakan ini tidak bisa dibatalkan. Seluruh data toko (penjualan, produk, karyawan) akan dihapus permanen. Yakin?");
    if (!confirm1) return;
    
    const confirm2 = window.prompt("Ketik 'HAPUS' (tanpa tanda kutip) untuk melanjutkan penghapusan permanen.");
    if (confirm2 !== "HAPUS") {
      alert("Konfirmasi dibatalkan. Data Anda aman.");
      return;
    }

    try {
      setIsDeleting(true);
      const { deleteTenantAndData } = await import("@/lib/deleteTenant");
      await deleteTenantAndData(user.tenantId);
      alert("Akun dan seluruh data toko berhasil dihapus.");
      logout();
    } catch (e: any) {
      alert("Gagal menghapus data: " + e.message);
      setIsDeleting(false);
    }
  };

  return (
    <div className="settings-form">
      <h2>Profil Usaha</h2>

      <div className="logo-row">
        <div className="logo-preview">
          {draft.logo ? (
            <img src={draft.logo} alt="logo" />
          ) : (
            <Icon name="store" size={32} />
          )}
        </div>
        <div className="logo-actions">
          <label className="btn-primary upload-btn">
            <Icon name="upload" size={16} /> Unggah Logo
            <input type="file" accept="image/*" onChange={onLogo} hidden />
          </label>
          {draft.logo && (
            <button
              className="btn-ghost danger"
              onClick={() => setField("logo", "")}
            >
              <Icon name="trash" size={16} /> Hapus
            </button>
          )}
        </div>
      </div>

      <label>
        Nama Usaha
        <input
          value={draft.businessName}
          onChange={(e) => setField("businessName", e.target.value)}
        />
      </label>
      <label>
        Alamat
        <textarea
          rows={2}
          value={draft.address}
          onChange={(e) => setField("address", e.target.value)}
        />
      </label>
      <div className="grid-2">
        <label>
          No. HP
          <input
            value={draft.phone}
            onChange={(e) => setField("phone", e.target.value)}
          />
        </label>
        <label>
          Email
          <input
            value={draft.email}
            onChange={(e) => setField("email", e.target.value)}
          />
        </label>
      </div>

      <div className="form-actions">
        <button className="btn-primary" onClick={onSave}>
          Simpan Perubahan
        </button>
      </div>

      {user.role === "owner" && (
        <div className="card" style={{ marginTop: "3rem", border: "1px solid var(--danger)", background: "rgba(220,53,69,0.05)" }}>
          <h2 style={{ color: "var(--danger)", fontSize: "1.2rem", marginBottom: "0.5rem" }}>Hapus Akun & Toko</h2>
          <p style={{ marginBottom: "1rem", color: "var(--text)", fontSize: "0.95rem" }}>
            Tindakan ini akan menghapus <strong>seluruh data secara permanen</strong> termasuk profil, produk, stok, riwayat transaksi, dan akun seluruh karyawan.
          </p>
          <button 
            type="button"
            className="btn-primary" 
            style={{ backgroundColor: "var(--danger)", opacity: isDeleting ? 0.7 : 1 }}
            disabled={isDeleting}
            onClick={handleDeleteAccount}
          >
            {isDeleting ? "Menghapus..." : "Hapus Permanen (Berbahaya)"}
          </button>
        </div>
      )}
    </div>
  );
}

function TransaksiTab({ draft, setField, onSave }: TabProps) {
  return (
    <div className="settings-form">
      <h2>Pajak & Pembayaran</h2>

      <label>
        Simbol Mata Uang
        <input
          value={draft.currencySymbol}
          onChange={(e) => setField("currencySymbol", e.target.value)}
        />
      </label>

      <div className="toggle-row">
        <div>
          <div className="toggle-title">Aktifkan Pajak (PPN)</div>
          <div className="toggle-desc">Tambahkan pajak pada setiap transaksi</div>
        </div>
        <Toggle
          checked={draft.taxEnabled}
          onChange={(v) => setField("taxEnabled", v)}
        />
      </div>

      {draft.taxEnabled && (
        <>
          <label>
            Tarif Pajak (%)
            <input
              type="number"
              value={draft.taxRate || ""}
              onChange={(e) => setField("taxRate", Number(e.target.value))}
            />
          </label>
          <div className="toggle-row">
            <div>
              <div className="toggle-title">Harga Sudah Termasuk Pajak</div>
              <div className="toggle-desc">
                Jika aktif, pajak dihitung inklusif dari harga
              </div>
            </div>
            <Toggle
              checked={draft.taxInclusive}
              onChange={(v) => setField("taxInclusive", v)}
            />
          </div>
        </>
      )}

      <h3>Metode Pembayaran Aktif</h3>
      <div className="pay-toggles">
        {(Object.keys(PAY_LABELS) as PaymentMethod[]).map((m) => (
          <div className="toggle-row" key={m}>
            <div className="toggle-title">{PAY_LABELS[m]}</div>
            <Toggle
              checked={draft.paymentMethods[m]}
              onChange={(v) =>
                setField("paymentMethods", {
                  ...draft.paymentMethods,
                  [m]: v,
                })
              }
            />
          </div>
        ))}
      </div>

      <div className="form-actions">
        <button className="btn-primary" onClick={onSave}>
          Simpan Perubahan
        </button>
      </div>
    </div>
  );
}

function StrukTab({ draft, setField, onSave }: TabProps) {
  const [printerName, setPrinterName] = useState<string>("");
  const [printError, setPrintError] = useState<string>("");

  const handleConnect = async () => {
    try {
      setPrintError("");
      const name = await connectPrinter();
      setPrinterName(name);
    } catch (e: any) {
      setPrintError(e.message || "Gagal menghubungkan printer");
    }
  };

  const handleTestPrint = async () => {
    try {
      setPrintError("");
      if (!isPrinterConnected()) {
        await handleConnect();
      }
      
      const builder = new EscPosBuilder();
      builder.init().alignCenter();
      
      if (draft.showLogoOnReceipt && draft.logo) {
        await builder.image(draft.logo);
      }
      
      if (draft.receiptHeader) {
        draft.receiptHeader.split("\n").forEach(line => builder.textLine(line));
      }
      if (draft.address) draft.address.split("\n").forEach(line => builder.textLine(line));
      if (draft.phone) builder.textLine(draft.phone);
      
      builder.separator().alignLeft();
      builder.textLine(`1x Contoh Produk    ${draft.currencySymbol} 10.000`);
      builder.separator().alignCenter();
      
      if (draft.receiptFooter) {
        draft.receiptFooter.split("\n").forEach(line => builder.textLine(line));
      }
      builder.newline(3).cut();
      
      await sendPrintData(builder.build());
    } catch (e: any) {
      setPrintError(e.message || "Gagal mencetak struk tes");
    }
  };

  return (
    <div className="settings-form">
      <h2>Pengaturan Struk</h2>
      <label>
        Header Struk
        <textarea
          rows={3}
          value={draft.receiptHeader}
          onChange={(e) => setField("receiptHeader", e.target.value)}
        />
      </label>
      <label>
        Footer Struk
        <textarea
          rows={2}
          value={draft.receiptFooter}
          onChange={(e) => setField("receiptFooter", e.target.value)}
        />
      </label>
      <div className="toggle-row">
        <div className="toggle-title">Tampilkan Logo di Struk</div>
        <Toggle
          checked={draft.showLogoOnReceipt}
          onChange={(v) => setField("showLogoOnReceipt", v)}
        />
      </div>

      <div className="receipt-preview">
        <div className="receipt-preview-title">Pratinjau</div>
        <div className="receipt-paper">
          {draft.showLogoOnReceipt && draft.logo && (
            <img src={draft.logo} alt="" className="receipt-logo" />
          )}
          <div className="receipt-header" style={{ whiteSpace: "pre-wrap" }}>{draft.receiptHeader}</div>
          {draft.address && <div className="receipt-line" style={{ whiteSpace: "pre-wrap" }}>{draft.address}</div>}
          {draft.phone && <div className="receipt-line">{draft.phone}</div>}
          <div className="receipt-sep" />
          <div className="receipt-line">
            1x Contoh Produk .... {draft.currencySymbol} 10.000
          </div>
          <div className="receipt-sep" />
          <div className="receipt-footer" style={{ whiteSpace: "pre-wrap" }}>{draft.receiptFooter}</div>
        </div>
      </div>

      <div className="printer-section" style={{ marginTop: 20, padding: 15, border: '1px solid var(--border)', borderRadius: 8 }}>
        <h3>Koneksi Printer Bluetooth</h3>
        <p style={{ fontSize: '0.9rem', color: 'var(--text-light)', marginBottom: 15 }}>
          Pastikan Bluetooth menyala. Printer thermal (ESC/POS) umumnya berukuran 58mm. 
          Gunakan Chrome pada Android, Windows, atau Mac.
        </p>
        
        {printError && <div className="alert err">{printError}</div>}
        
        <div style={{ display: 'flex', gap: 10, alignItems: 'center' }}>
          <button type="button" className="btn-outline" onClick={handleConnect}>
            {printerName ? `Terhubung: ${printerName}` : "Hubungkan Printer"}
          </button>
          
          <button type="button" className="btn-secondary" onClick={handleTestPrint}>
            Tes Print
          </button>
        </div>
      </div>

      <div className="form-actions">
        <button className="btn-primary" onClick={onSave}>
          Simpan Perubahan
        </button>
      </div>
    </div>
  );
}

function KategoriTab({ tenantId }: { tenantId: string }) {
  const allCategories = useDataStore((s) => s.categories);
  const allProducts = useDataStore((s) => s.products);
  const addCategory = useDataStore((s) => s.addCategory);
  const deleteCategory = useDataStore((s) => s.deleteCategory);
  const [name, setName] = useState("");

  const categories = useMemo(
    () => allCategories.filter((c) => c.tenantId === tenantId),
    [allCategories, tenantId]
  );

  const add = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    await addCategory(tenantId, name.trim());
    setName("");
  };

  const remove = async (id: string) => {
    const used = allProducts.some(
      (p) => p.tenantId === tenantId && p.categoryId === id
    );
    if (
      used &&
      !window.confirm(
        "Kategori dipakai oleh produk. Menghapus akan melepas kategori dari produk tersebut. Lanjut?"
      )
    )
      return;
    await deleteCategory(id);
  };

  return (
    <div className="settings-form">
      <h2>Kategori Produk</h2>
      <form className="cat-add" onSubmit={add}>
        <input
          placeholder="Nama kategori baru"
          value={name}
          onChange={(e) => setName(e.target.value)}
        />
        <button className="btn-primary" type="submit">
          Tambah
        </button>
      </form>
      <div className="cat-list">
        {categories.map((c) => (
          <div key={c.id} className="cat-item">
            <Icon name="tag" size={16} />
            <span className="cat-name">{c.name}</span>
            <button
              className="cat-del"
              onClick={() => remove(c.id)}
              title="Hapus kategori"
            >
              <Icon name="trash" size={15} />
            </button>
          </div>
        ))}
        {categories.length === 0 && (
          <div className="empty-note">Belum ada kategori.</div>
        )}
      </div>
    </div>
  );
}

function TampilanTab({ draft, setField, onSave }: TabProps) {
  const applyTheme = (color: string) => {
    setField("themeColor", color);
    // preview langsung tanpa simpan
    applyThemeColor(color);
  };

  return (
    <div className="settings-form">
      <h2>Tampilan Aplikasi</h2>
      <p className="field-desc">
        Pilih warna utama. Pratinjau langsung, klik Simpan untuk memastikan.
      </p>
      <div className="color-grid">
        {THEME_PRESETS.map((p) => (
          <button
            key={p.color}
            className={"color-swatch" + (draft.themeColor === p.color ? " active" : "")}
            style={{ background: p.color }}
            onClick={() => applyTheme(p.color)}
            title={p.name}
          >
            {draft.themeColor === p.color && <Icon name="check" size={18} />}
          </button>
        ))}
      </div>
      <label className="custom-color">
        Warna Kustom
        <input
          type="color"
          value={draft.themeColor}
          onChange={(e) => applyTheme(e.target.value)}
        />
      </label>

      <div className="form-actions">
        <button className="btn-primary" onClick={onSave}>
          Simpan Perubahan
        </button>
      </div>
    </div>
  );
}

function PinTab({ userId }: { userId: string }) {
  const users = useDbStore((s) => s.users);
  const updateEmployee = useDbStore((s) => s.updateEmployee);
  const setUser = useAuthStore((s) => s.setUser);
  const currentUser = useAuthStore((s) => s.user)!;
  const me = users.find((u) => u.id === userId);
  const [oldPin, setOldPin] = useState("");
  const [newPin, setNewPin] = useState("");
  const [confirm, setConfirm] = useState("");
  const [msg, setMsg] = useState<{ type: "err" | "ok"; text: string } | null>(null);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setMsg(null);
    if (!me) return;
    if (oldPin !== me.pin) {
      setMsg({ type: "err", text: "PIN lama salah." });
      return;
    }
    if (newPin.length < 4) {
      setMsg({ type: "err", text: "PIN baru minimal 4 digit." });
      return;
    }
    if (newPin !== confirm) {
      setMsg({ type: "err", text: "Konfirmasi PIN tidak cocok." });
      return;
    }
    await updateEmployee(userId, { pin: newPin });
    setUser({ ...currentUser, pin: newPin });
    setOldPin("");
    setNewPin("");
    setConfirm("");
    setMsg({ type: "ok", text: "PIN berhasil diubah." });
  };

  return (
    <form className="settings-form" onSubmit={submit}>
      <h2>Ganti PIN</h2>
      <label>
        PIN Lama
        <input
          type="password"
          inputMode="numeric"
          value={oldPin}
          onChange={(e) => setOldPin(e.target.value)}
        />
      </label>
      <label>
        PIN Baru
        <input
          type="password"
          inputMode="numeric"
          value={newPin}
          onChange={(e) => setNewPin(e.target.value)}
        />
      </label>
      <label>
        Ulangi PIN Baru
        <input
          type="password"
          inputMode="numeric"
          value={confirm}
          onChange={(e) => setConfirm(e.target.value)}
        />
      </label>
      {msg && (
        <div className={msg.type === "err" ? "login-error" : "ok-note"}>
          {msg.text}
        </div>
      )}
      <button className="btn-primary" type="submit">
        Simpan PIN Baru
      </button>
    </form>
  );
}

function Toggle({
  checked,
  onChange,
}: {
  checked: boolean;
  onChange: (v: boolean) => void;
}) {
  return (
    <button
      type="button"
      className={"toggle" + (checked ? " on" : "")}
      onClick={() => onChange(!checked)}
      aria-pressed={checked}
    >
      <span className="toggle-knob" />
    </button>
  );
}
