import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAuthStore } from "@/store/authStore";
import "./LoginPage.css";

export function LoginPage() {
  const login = useAuthStore((s) => s.login);
  const navigate = useNavigate();
  const [username, setUsername] = useState("");
  const [pin, setPin] = useState("");
  const [error, setError] = useState("");

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    if (login(username, pin)) {
      navigate("/pos");
    } else {
      setError("Username atau PIN salah.");
    }
  };

  return (
    <div className="login-wrap">
      <form className="login-card card" onSubmit={handleSubmit}>
        <div className="login-brand">
          <img src="/eskita.svg" alt="EsKita" />
          <h1>EsKita</h1>
          <p>Aplikasi Kasir</p>
        </div>

        <label>
          Username
          <input
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            placeholder="username"
            autoFocus
          />
        </label>

        <label>
          PIN
          <input
            type="password"
            value={pin}
            onChange={(e) => setPin(e.target.value)}
            placeholder="••••"
            inputMode="numeric"
          />
        </label>

        {error && <div className="login-error">{error}</div>}

        <button className="btn-primary" type="submit">
          Masuk
        </button>

        <div className="login-hint">
          Belum punya usaha? <Link to="/register">Daftar Owner baru</Link>
        </div>
      </form>
    </div>
  );
}
