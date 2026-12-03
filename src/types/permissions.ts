export const PERMISSION_MODULES = [
  "dashboard",
  "pos",
  "orders",
  "quotes",
  "requests",
  "repairs",
  "customers",
  "marketing",
  "inventory",
  "loyalty",
  "reports",
  "settings",
] as const;

export type PermissionModule = (typeof PERMISSION_MODULES)[number];

export const PERMISSION_ACTIONS = [
  "view",
  "view_all",
  "create",
  "edit",
  "delete",
  "export",
  "view_cost",
  "view_profit",
  "discount",
  "refund",
  "approve",
  "whatsapp_campaign",
] as const;

export type PermissionAction = (typeof PERMISSION_ACTIONS)[number];

export type PermissionMatrix = Partial<
  Record<PermissionModule, Partial<Record<PermissionAction, boolean>>>
>;

export interface RoleRecord {
  id: string;
  name: string;
  label_i18n: Record<string, string>;
  permissions: PermissionMatrix;
  is_system: boolean;
}

export interface SessionUser {
  id: string;
  name: string;
  username: string;
  phone: string | null;
  roleId: string;
  roleName: string;
  permissions: PermissionMatrix;
  language: string;
  avatar: string | null;
}

export function hasPermission(
  user: Pick<SessionUser, "roleName" | "permissions"> | null | undefined,
  module: PermissionModule,
  action: PermissionAction
): boolean {
  if (!user) return false;
  if (user.roleName === "admin") return true;
  return Boolean(user.permissions?.[module]?.[action]);
}

export function canViewCost(user: Pick<SessionUser, "roleName" | "permissions"> | null | undefined): boolean {
  return hasPermission(user, "inventory", "view_cost") || hasPermission(user, "repairs", "view_cost");
}

export function canViewProfit(user: Pick<SessionUser, "roleName" | "permissions"> | null | undefined): boolean {
  return hasPermission(user, "orders", "view_profit") || hasPermission(user, "reports", "view_profit");
}

export const DEFAULT_ROLE_PERMISSIONS: Record<string, PermissionMatrix> = {
  admin: Object.fromEntries(
    PERMISSION_MODULES.map((mod) => [
      mod,
      Object.fromEntries(PERMISSION_ACTIONS.map((act) => [act, true])),
    ])
  ) as PermissionMatrix,
  manager: {
    dashboard: { view: true, view_all: true, view_profit: true },
    pos: { view: true, create: true, discount: true },
    orders: { view: true, view_all: true, create: true, edit: true, export: true, view_profit: true, discount: true, refund: true, approve: true },
    quotes: { view: true, view_all: true, create: true, edit: true, export: true, view_profit: true, discount: true, approve: true },
    requests: { view: true, view_all: true, create: true, edit: true, approve: true },
    repairs: { view: true, view_all: true, create: true, edit: true, view_cost: true, approve: true },
    customers: { view: true, create: true, edit: true, export: true },
    marketing: { view: true, create: true, edit: true, whatsapp_campaign: true },
    inventory: { view: true, create: true, edit: true, export: true, view_cost: true },
    loyalty: { view: true, create: true },
    reports: { view: true, export: true, view_cost: true, view_profit: true },
    settings: { view: false },
  },
  seller: {
    dashboard: { view: true },
    pos: { view: true, create: true, discount: true },
    orders: { view: true, create: true, edit: true },
    quotes: { view: true, create: true, edit: true },
    requests: { view: true, create: true, edit: true },
    repairs: { view: true, create: true, edit: true },
    customers: { view: true, create: true, edit: true },
    marketing: { view: false },
    inventory: { view: true },
    loyalty: { view: false },
    reports: { view: false },
    settings: { view: false },
  },
  technician: {
    dashboard: { view: true },
    repairs: { view: true, create: true, edit: true, view_cost: false },
    inventory: { view: true },
    requests: { view: true },
  },
  viewer: {
    dashboard: { view: true, view_all: true },
    orders: { view: true, view_all: true },
    quotes: { view: true, view_all: true },
    requests: { view: true, view_all: true },
    repairs: { view: true, view_all: true },
    customers: { view: true },
    inventory: { view: true },
  },
};
