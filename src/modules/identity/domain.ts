import { AppError } from "@/shared/lib/app-error";
import type { EmployeeRole } from "./contract";

export const MAX_FAILED_ATTEMPTS = 5;
export const LOCK_MINUTES = 5;
export const PENDING_SESSION_MINUTES = 10;
export const SESSION_HOURS = 12;

const PERMISSIONS = {
  "orders:read": ["owner", "cashier", "operator"],
  "orders:advance": ["owner", "cashier", "operator"],
  "orders:create": ["owner", "cashier"],
  "orders:cancel": ["owner"],
  "customers:manage": ["owner", "cashier"],
  "payments:receive": ["owner", "cashier"],
  "payments:void": ["owner"],
  "reports:read": ["owner"],
  "catalog:manage": ["owner"],
  "promotions:manage": ["owner"],
  "expenses:manage": ["owner"],
  "supplies:manage": ["owner"],
  "feedback:manage": ["owner"],
  "employees:manage": ["owner"],
} as const satisfies Record<string, readonly EmployeeRole[]>;

export type Permission = keyof typeof PERMISSIONS;

export function can(role: EmployeeRole, permission: Permission) {
  return (PERMISSIONS[permission] as readonly EmployeeRole[]).includes(role);
}

/** Called by every service, so hiding a button is never the only protection. */
export function authorize(actor: { role: EmployeeRole }, permission: Permission) {
  if (!can(actor.role, permission))
    throw new AppError("FORBIDDEN", "Peran Anda tidak bisa melakukan ini.");
}

export type LoginStep = "verify" | "setup" | "password" | "ready";

/** What this person still has to do. The shop opens only at "ready". */
export function loginStep(state: {
  verified: boolean;
  twoFactorEnabled: boolean;
  mustChangePassword: boolean;
}): LoginStep {
  if (!state.verified) return state.twoFactorEnabled ? "verify" : "setup";
  return state.mustChangePassword ? "password" : "ready";
}

/**
 * A new secret may be installed by someone without one, or by someone who just signed in with a
 * recovery code. A password alone never replaces an authenticator that is already active.
 */
export function canSetUpTwoFactor(state: {
  verified: boolean;
  twoFactorEnabled: boolean;
  hasPendingSecret: boolean;
}) {
  return state.hasPendingSecret && (state.verified || !state.twoFactorEnabled);
}

export function isLocked(lockedUntil: Date | null, now: Date) {
  return lockedUntil !== null && lockedUntil > now;
}
