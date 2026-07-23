import type { Role } from "@/types";

export type Permission =
  | "sale.create"
  | "sale.void"
  | "shift.manage"
  | "product.view"
  | "product.edit"
  | "price.edit"
  | "inventory.manage"
  | "report.view"
  | "report.financial"
  | "user.manage"
  | "settings.manage";

const ROLE_PERMISSIONS: Record<Role, Permission[]> = {
  owner: [
    "sale.create",
    "sale.void",
    "shift.manage",
    "product.view",
    "product.edit",
    "price.edit",
    "inventory.manage",
    "report.view",
    "report.financial",
    "user.manage",
    "settings.manage",
  ],
  crew: [
    "sale.create",
    "shift.manage",
    "product.view",
  ],
  kasir: ["sale.create", "shift.manage", "product.view"],
};

export function can(role: Role, permission: Permission): boolean {
  return ROLE_PERMISSIONS[role]?.includes(permission) ?? false;
}

export const ROLE_LABEL: Record<Role, string> = {
  owner: "Owner",
  crew: "Crew",
  kasir: "Kasir",
};
