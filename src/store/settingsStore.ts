import { create } from "zustand";
import { persist } from "zustand/middleware";
import type { TenantSettings } from "@/types";
import { defaultSettings } from "@/types";

interface SettingsState {
  byTenant: Record<string, TenantSettings>;
  ensure: (tenantId: string, businessName: string, businessType: string) => void;
  get: (tenantId: string) => TenantSettings | undefined;
  update: (tenantId: string, patch: Partial<TenantSettings>) => void;
}

export const useSettingsStore = create<SettingsState>()(
  persist(
    (set, get) => ({
      byTenant: {},

      ensure: (tenantId, businessName, businessType) => {
        if (get().byTenant[tenantId]) return;
        set((s) => ({
          byTenant: {
            ...s.byTenant,
            [tenantId]: defaultSettings(tenantId, businessName, businessType),
          },
        }));
      },

      get: (tenantId) => get().byTenant[tenantId],

      update: (tenantId, patch) =>
        set((s) => {
          const current = s.byTenant[tenantId];
          if (!current) return s;
          return {
            byTenant: { ...s.byTenant, [tenantId]: { ...current, ...patch } },
          };
        }),
    }),
    { name: "eskita-settings" }
  )
);
