import { AppError } from "@/shared/lib/app-error";
import type { EmployeeRole } from "./contract";

export const MAX_FAILED_ATTEMPTS = 5;
export const LOCK_MINUTES = 5;
export const PENDING_SESSION_MINUTES = 10;
export const SESSION_HOURS = 12;
export const LINK_MINUTES = 30;
export const MAX_LINKS_PER_HOUR = 3;
/** Keeps strangers from filling the approval list. */
export const MAX_PENDING_JOINS = 20;
/** A laundry whose owner never opened the email link is removed after this. */
export const UNFINISHED_DAYS = 7;

const PERMISSIONS = {
  "orders:read": ["owner", "cashier", "operator"],
  "orders:advance": ["owner", "cashier", "operator"],
  "orders:create": ["owner", "cashier"],
  "orders:cancel": ["owner"],
  "customers:manage": ["owner", "cashier"],
  "customers:erase": ["owner"],
  "payments:receive": ["owner", "cashier"],
  "payments:void": ["owner"],
  "reports:read": ["owner"],
  "catalog:manage": ["owner"],
  "promotions:manage": ["owner"],
  "expenses:manage": ["owner"],
  "supplies:manage": ["owner"],
  "feedback:manage": ["owner"],
  "reminders:manage": ["owner"],
  "employees:manage": ["owner"],
  "shops:manage": ["owner"],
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

export type LoginStep = "verify" | "password" | "ready";

/**
 * What this person still has to do. Two-step verification is optional: only people who turned it
 * on are asked for a code.
 */
export function loginStep(state: {
  verified: boolean;
  twoFactorEnabled: boolean;
  mustChangePassword: boolean;
}): LoginStep {
  if (state.twoFactorEnabled && !state.verified) return "verify";
  return state.mustChangePassword ? "password" : "ready";
}

export function isLocked(lockedUntil: Date | null, now: Date) {
  return lockedUntil !== null && lockedUntil > now;
}

const SYSTEMS = [
  [/iPhone|iPad/, "iPhone"],
  [/Android/, "HP Android"],
  [/Windows/, "komputer Windows"],
  [/Mac OS X/, "Mac"],
  [/Linux/, "komputer Linux"],
] as const;
const BROWSERS = [
  [/Edg/, "Edge"],
  [/SamsungBrowser/, "Samsung Internet"],
  [/OPR/, "Opera"],
  [/Firefox/, "Firefox"],
  [/Chrome|CriOS/, "Chrome"],
  [/Safari/, "Safari"],
] as const;

/** "Chrome di HP Android". Enough for people to recognise their own phone. */
export function deviceName(userAgent: string | null) {
  const find = (list: readonly (readonly [RegExp, string])[]) =>
    list.find(([pattern]) => userAgent && pattern.test(userAgent))?.[1];
  const [browser, system] = [find(BROWSERS), find(SYSTEMS)];
  if (browser && system) return `${browser} di ${system}`;
  return browser ?? system ?? "Perangkat lain";
}
