import { useMemo, useState } from "react";
import { useDbStore } from "@/store/dbStore";
import { useAuthStore } from "@/store/authStore";
import { ROLE_LABEL } from "@/lib/permissions";
import { Icon } from "@/components/Icon";
import type { Role, User } from "@/types";
import "./ProductsPage.css";

const emptyForm = { name: "", username: "", pin: "", role: "kasir" as Exclude<Role, "owner"> };

export function UsersPage() {
  const currentUser = useAuthStore((s) => s.user!);
  const tenantId = currentUser.tenantId;
  const allUsers = useDbStore((s) => s.users);
  const addEmployee = useDbStore((s) => s.addEmployee);
  const updateEmployee = useDbStore((s) => s.updateEmployee);
  const deleteEmployee = useDbStore((s) => s.deleteEmployee);

  const users = useMemo(
    () => allUsers.filter((u) => u.tenantId === tenantId),
    [allUsers, tenantId]
  );

  const [showForm, setShowForm] = useState(false);
  const [editing, setEditing] = useState<User | null>(null);
  const [form, setForm] = useState(emptyForm);
  const [error, setError] = useState("");

  const set = (k: keyof typeof form, v: string) =>
    setForm((f) => ({ ...f, [k]: v }));

  const openNew = () => {
    setEditing(null);
    setForm(emptyForm);
    setError("");
    setShowForm(true);
  };

  const openEdit = (u: User) => {
    setEditing(u);
    setForm({ name: u.name, username: u.username, pin: u.pin, role: u.role as Exclude<Role, "owner"> });
    setError("");
    setShowForm(true);
  };

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    if (form.pin.length < 4) {
      setError("PIN minimal 4 digit.");
      return;
    }
    if (editing) {
      await updateEmployee(editing.id, { name: form.name.trim(), pin: form.pin, role: form.role });
      setShowForm(false);
    } else {
      const res = await addEmployee({
        tenantId,
        name: form.name,
        username: form.username,
        pin: form.pin,
        role: form.role,
      });
      if (!res.ok) {
        setError(res.error);
        return;
      }
      setShowForm(false);
    }
  };

  return (
    <div className="page">
      <div className="page-header">
        <h1>Pengguna</h1>
        <button className="btn-primary" onClick={openNew}>
          + Tambah Karyawan
        </button>
      </div>

      <div className="card table-wrap">
        <table className="data-table">
          <thead>
            <tr>
              <th>Nama</th>
              <th>Username</th>
              <th>Role</th>
              <th></th>
            </tr>
          </thead>
          <tbody>
            {users.map((u) => (
              <tr key={u.id}>
                <td className="td-name">
                  {u.name}
                  {u.id === currentUser.id && <span className="you-tag">Anda</span>}
                </td>
                <td className="td-muted">{u.username}</td>
                <td>
                  <span className={"status " + (u.role === "owner" ? "owner" : "active")}>
                    {ROLE_LABEL[u.role]}
                  </span>
                </td>
                <td className="td-actions">
                  {u.role !== "owner" && (
                    <>
                      <button className="btn-ghost" onClick={() => openEdit(u)}>
                        Edit
                      </button>
                      <button
                        className="btn-ghost danger"
                        onClick={() => deleteEmployee(u.id)}
                      >
                        Hapus
                      </button>
                    </>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {showForm && (
        <div className="modal-overlay" onClick={() => setShowForm(false)}>
          <form className="modal card" onClick={(e) => e.stopPropagation()} onSubmit={save}>
            <div className="modal-header">
              <h2>{editing ? "Edit Karyawan" : "Karyawan Baru"}</h2>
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
                Nama
                <input
                  value={form.name}
                  onChange={(e) => set("name", e.target.value)}
                  required
                />
              </label>
              <label>
                Username
                <input
                  value={form.username}
                  onChange={(e) => set("username", e.target.value)}
                  disabled={!!editing}
                  required
                />
              </label>
              <label>
                Role
                <select value={form.role} onChange={(e) => set("role", e.target.value)}>
                  <option value="kasir">Kasir</option>
                  <option value="crew">Crew</option>
                </select>
              </label>
              <label className="full">
                PIN
                <input
                  type="password"
                  value={form.pin}
                  onChange={(e) => set("pin", e.target.value)}
                  inputMode="numeric"
                  placeholder="minimal 4 digit"
                  required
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
    </div>
  );
}
