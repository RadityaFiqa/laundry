import "server-only";
import { cookies } from "next/headers";
import { notFound, redirect } from "next/navigation";
import { cache } from "react";
import {
  can,
  type Employee,
  getSession,
  type Permission,
  type ShopActor,
} from "@/modules/identity";
import { AppError } from "@/shared/lib/app-error";
import { openShop } from "./shop";

const secure = process.env.NODE_ENV === "production";
const COOKIE = secure ? "__Host-lk_session" : "lk_session";

export async function readSessionToken() {
  return (await cookies()).get(COOKIE)?.value;
}

export async function writeSessionCookie(token: string, expiresAt: Date) {
  (await cookies()).set(COOKIE, token, {
    httpOnly: true,
    secure,
    sameSite: "lax",
    path: "/",
    expires: expiresAt,
  });
}

export async function clearSessionCookie() {
  (await cookies()).set(COOKIE, "", {
    httpOnly: true,
    secure,
    sameSite: "lax",
    path: "/",
    maxAge: 0,
  });
}

const current = cache(async () => {
  const token = await readSessionToken();
  return token ? getSession(token) : null;
});

/** For route handlers. */
export async function requireEmployee(): Promise<Employee> {
  const session = await current();
  if (session?.step !== "ready")
    throw new AppError("UNAUTHENTICATED", "Sesi berakhir. Silakan masuk lagi.");
  return session.employee;
}

const STEP_PATH = {
  verify: "/login/verify",
  password: "/login/password",
  ready: "/",
} as const;

/** For pages about the whole laundry or the account: sends people to whatever they still have to finish. */
export async function requirePageEmployee(permission?: Permission): Promise<Employee> {
  const session = await current();
  if (!session) redirect("/login");
  if (session.step !== "ready") redirect(STEP_PATH[session.step]);
  if (permission && !can(session.employee.role, permission)) notFound();
  return session.employee;
}

/** For pages of one branch. */
export async function requirePageShop(code: string, permission?: Permission): Promise<ShopActor> {
  const employee = await requirePageEmployee(permission);
  try {
    return await openShop(employee, code);
  } catch (error) {
    if (error instanceof AppError && error.code === "NOT_FOUND") notFound();
    throw error;
  }
}

/** For the pages between the password and the shop. */
export async function requirePageStep(step: Exclude<keyof typeof STEP_PATH, "ready">) {
  const session = await current();
  if (!session) redirect("/login");
  if (session.step !== step) redirect(STEP_PATH[session.step]);
}
