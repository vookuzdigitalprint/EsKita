import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useDbStore } from "@/store/dbStore";
import { useAuthStore } from "@/store/authStore";
import { useDataStore } from "@/store/dataStore";
import { BUSINESS_TYPES } from "@/types";
import "./LoginPage.css";

export function RegisterPage() {
  const registerOwner = useDbStore((s) => s.registerOwner);
  const setUser = useAuthStore((s) => s.setUser);
  const seedTenant = useDataStore((s) => s.seedTenant);
  const navigate = useNavigate();

  const [form, setForm] = useState({
    businessName: "",
    businessType: BUSINESS_TYPES[0],
    ownerName: "",
    email: "",
    phone: "",
    username: "",
    pin: "",
    pinConfirm: "",
  });
  const [error, setError] = useState("");

  const set = (k: keyof typeof form, v: string) =>
    setForm((f) => ({ ...f, [k]: v }));

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    if (form.pin.length < 4) {
      setError("PIN minimal 4 digit.");
      return;
    }
    if (form.pin !== form.pinConfirm) {
      setError("Konfirmasi PIN tidak cocok.");
      return;
    }
    const res = await registerOwner(form);
    if (!res.ok) {
      setError(res.error);
      return;
    }
    await seedTenant(res.user.tenantId);
    setUser(res.user);
    navigate("/pos");
  };

  return (
    <div className="login-wrap">
      <form className="login-card card register-card" onSubmit={handleSubmit}>
        <div className="login-brand">
          <img src="/eskita.svg" alt="EsKita" />
          <h1>Daftar Usaha Baru</h1>
          <p>Buat akun Owner untuk memulai EsKita</p>
        </div>

        <div className="reg-section">Data Usaha</div>
        <label>
          Nama Usaha
          <input
            value={form.businessName}
            onChange={(e) => set("businessName", e.target.value)}
            placeholder="mis. Es Kita Safitri"
            required
          />
        </label>
        <label>
          Jenis Usaha
          <select
            value={form.businessType}
            onChange={(e) => set("businessType", e.target.value)}
          >
            {BUSINESS_TYPES.map((t) => (
              <option key={t} value={t}>
                {t}
              </option>
            ))}
          </select>
        </label>

        <div className="reg-section">Data Owner</div>
        <label>
          Nama Owner
          <input
            value={form.ownerName}
            onChange={(e) => set("ownerName", e.target.value)}
            placeholder="Nama lengkap"
            required
          />
        </label>
        <label>
          Email
          <input
            type="email"
            value={form.email}
            onChange={(e) => set("email", e.target.value)}
            placeholder="email@contoh.com"
            required
          />
        </label>
        <label>
          No. HP
          <input
            value={form.phone}
            onChange={(e) => set("phone", e.target.value)}
            placeholder="08xxxxxxxxxx"
            inputMode="tel"
            required
          />
        </label>

        <div className="reg-section">Akun Login</div>
        <label>
          Username
          <input
            value={form.username}
            onChange={(e) => set("username", e.target.value)}
            placeholder="username untuk login"
            required
          />
        </label>
        <div className="reg-row">
          <label>
            PIN
            <input
              type="password"
              value={form.pin}
              onChange={(e) => set("pin", e.target.value)}
              placeholder="••••"
              inputMode="numeric"
              required
            />
          </label>
          <label>
            Ulangi PIN
            <input
              type="password"
              value={form.pinConfirm}
              onChange={(e) => set("pinConfirm", e.target.value)}
              placeholder="••••"
              inputMode="numeric"
              required
            />
          </label>
        </div>

        {error && <div className="login-error">{error}</div>}

        <button className="btn-primary" type="submit">
          Daftar & Mulai
        </button>

        <div className="login-hint">
          Sudah punya akun? <Link to="/login">Masuk di sini</Link>
        </div>
      </form>
    </div>
  );
}
