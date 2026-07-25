import { useEffect } from "react";
import { NavLink, Outlet, useNavigate } from "react-router-dom";
import { useAuthStore } from "@/store/authStore";
import { useDbStore } from "@/store/dbStore";
import { useSettingsStore } from "@/store/settingsStore";
import { useThemeStore, applyThemeMode } from "@/store/themeStore";
import { applyThemeColor } from "@/lib/color";
import { can, ROLE_LABEL, type Permission } from "@/lib/permissions";
import { Icon, type IconName } from "@/components/Icon";
import "./AppLayout.css";

interface NavItem {
  to: string;
  label: string;
  icon: IconName;
  permission: Permission;
}

const NAV: NavItem[] = [
  { to: "/pos", label: "Kasir", icon: "receipt", permission: "sale.create" },
  { to: "/cash", label: "Kelola Kas", icon: "wallet", permission: "shift.manage" },
  { to: "/dashboard", label: "Dashboard", icon: "chart", permission: "report.view" },
  { to: "/stock", label: "Stok", icon: "box", permission: "product.view" },
  { to: "/products", label: "Produk", icon: "tag", permission: "product.view" },
  { to: "/users", label: "Pengguna", icon: "users", permission: "user.manage" },
  { to: "/settings", label: "Pengaturan", icon: "settings", permission: "settings.manage" },
];

export function AppLayout() {
  const user = useAuthStore((s) => s.user)!;
  const logout = useAuthStore((s) => s.logout);
  const tenant = useDbStore((s) => s.tenant(user.tenantId));
  const settings = useSettingsStore((s) => s.byTenant[user.tenantId]);
  const ensure = useSettingsStore((s) => s.ensure);
  const themeMode = useThemeStore((s) => s.mode);
  const toggleTheme = useThemeStore((s) => s.toggle);
  const navigate = useNavigate();

  useEffect(() => {
    if (tenant) ensure(tenant.id, tenant.businessName, tenant.businessType);
  }, [tenant, ensure]);

  useEffect(() => {
    if (settings?.themeColor) applyThemeColor(settings.themeColor);
  }, [settings?.themeColor]);

  useEffect(() => {
    applyThemeMode(themeMode);
  }, [themeMode]);

  const items = NAV.filter((n) => can(user.role, n.permission));

  const handleLogout = () => {
    logout();
    navigate("/login");
  };

  return (
    <div className="layout">
      <aside className="sidebar">
        <div className="brand">
          <img
            src={settings?.logo || "/eskita.svg"}
            alt="EsKita"
            className="brand-logo"
          />
          <div className="brand-text">
            <span className="brand-name">EsKita</span>
            {tenant && <span className="brand-business">{tenant.businessName}</span>}
          </div>
        </div>
        <nav className="nav">
          {items.map((n) => (
            <NavLink
              key={n.to}
              to={n.to}
              className={({ isActive }) => "nav-item" + (isActive ? " active" : "")}
            >
              <span className="nav-icon">
                <Icon name={n.icon} />
              </span>
              <span>{n.label}</span>
            </NavLink>
          ))}
        </nav>
        <div className="user-box">
          <div className="user-info">
            <div>
              <div className="user-name">{user.name}</div>
              <div className="user-role">{ROLE_LABEL[user.role]}</div>
            </div>
            <button
              className="theme-toggle"
              onClick={toggleTheme}
              title={themeMode === "light" ? "Mode gelap" : "Mode terang"}
              aria-label="Ganti tema"
            >
              <Icon name={themeMode === "light" ? "moon" : "sun"} size={18} />
            </button>
          </div>
          <button className="btn-ghost" onClick={handleLogout}>
            Keluar
          </button>
        </div>
      </aside>
      <main className="content">
        <Outlet />
      </main>
    </div>
  );
}
