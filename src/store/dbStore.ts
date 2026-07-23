import { create } from "zustand";
import type { Tenant, User, Role } from "@/types";
import { db } from "@/lib/firebase";
import { collection, doc, setDoc, updateDoc, deleteDoc, onSnapshot } from "firebase/firestore";

interface RegisterOwnerInput {
  businessName: string;
  businessType: string;
  ownerName: string;
  email: string;
  phone: string;
  username: string;
  pin: string;
}

interface AddEmployeeInput {
  tenantId: string;
  name: string;
  username: string;
  pin: string;
  role: Exclude<Role, "owner">;
}

interface DbState {
  tenants: Tenant[];
  users: User[];

  registerOwner: (
    input: RegisterOwnerInput
  ) => Promise<{ ok: true; user: User } | { ok: false; error: string }>;

  addEmployee: (
    input: AddEmployeeInput
  ) => Promise<{ ok: true } | { ok: false; error: string }>;

  updateEmployee: (id: string, patch: Partial<Pick<User, "name" | "pin" | "role">>) => Promise<void>;
  deleteEmployee: (id: string) => Promise<void>;

  authenticate: (username: string, pin: string) => User | null;
  usersOfTenant: (tenantId: string) => User[];
  tenant: (tenantId: string) => Tenant | undefined;
}

function uid(prefix: string): string {
  return prefix + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
}

export const useDbStore = create<DbState>()((set, get) => {
  // Listeners
  onSnapshot(collection(db, "tenants"), (snap) => {
    const tenants = snap.docs.map(d => d.data() as Tenant);
    set({ tenants });
  });
  
  onSnapshot(collection(db, "users"), (snap) => {
    const users = snap.docs.map(d => d.data() as User);
    set({ users });
  });

  return {
    tenants: [],
    users: [],

    registerOwner: async (input) => {
      const uname = input.username.trim().toLowerCase();
      if (get().users.some((u) => u.username === uname)) {
        return { ok: false, error: "Username sudah dipakai." };
      }
      const tenant: Tenant = {
        id: uid("t_"),
        businessName: input.businessName.trim(),
        businessType: input.businessType,
        createdAt: new Date().toISOString(),
      };
      const owner: User = {
        id: uid("u_"),
        tenantId: tenant.id,
        name: input.ownerName.trim(),
        username: uname,
        role: "owner",
        pin: input.pin,
        email: input.email.trim(),
        phone: input.phone.trim(),
      };

      await setDoc(doc(db, "tenants", tenant.id), tenant);
      await setDoc(doc(db, "users", owner.id), owner);
      
      return { ok: true, user: owner };
    },

    addEmployee: async (input) => {
      const uname = input.username.trim().toLowerCase();
      if (get().users.some((u) => u.username === uname)) {
        return { ok: false, error: "Username sudah dipakai." };
      }
      const emp: User = {
        id: uid("u_"),
        tenantId: input.tenantId,
        name: input.name.trim(),
        username: uname,
        role: input.role,
        pin: input.pin,
      };

      await setDoc(doc(db, "users", emp.id), emp);
      return { ok: true };
    },

    updateEmployee: async (id, patch) => {
      await updateDoc(doc(db, "users", id), patch);
    },

    deleteEmployee: async (id) => {
      await deleteDoc(doc(db, "users", id));
    },

    authenticate: (username, pin) => {
      const uname = username.trim().toLowerCase();
      return (
        get().users.find((u) => u.username === uname && u.pin === pin) ?? null
      );
    },

    usersOfTenant: (tenantId) =>
      get().users.filter((u) => u.tenantId === tenantId),

    tenant: (tenantId) => get().tenants.find((t) => t.id === tenantId),
  };
});
