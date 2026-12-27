import "server-only";
import { initTRPC, TRPCError } from "@trpc/server";
import { ZodError, z } from "zod";
import { enterShop } from "@/modules/identity";
import { AppError, type ErrorCode } from "@/shared/lib/app-error";
import { requireEmployee } from "../http/session";
import { logError } from "../log";

const TRPC_CODE = {
  VALIDATION: "BAD_REQUEST",
  UNAUTHENTICATED: "UNAUTHORIZED",
  INVALID_CREDENTIALS: "UNAUTHORIZED",
  FORBIDDEN: "FORBIDDEN",
  NOT_FOUND: "NOT_FOUND",
  CONFLICT: "CONFLICT",
  RULE_VIOLATION: "UNPROCESSABLE_CONTENT",
  LOCKED: "TOO_MANY_REQUESTS",
} as const satisfies Record<ErrorCode, TRPCError["code"]>;

const t = initTRPC.create({
  errorFormatter({ shape, error }) {
    const { cause } = error;
    return {
      ...shape,
      message:
        cause instanceof ZodError
          ? (cause.issues[0]?.message ?? "Isian belum benar.")
          : shape.message,
      data: { ...shape.data, appCode: cause instanceof AppError ? cause.code : null },
    };
  },
});

/** Expected failures keep their message. Anything else is logged and hidden behind a reference. */
const errors = t.middleware(async ({ next, path, type }) => {
  const result = await next();
  if (result.ok) return result;
  const { error } = result;
  if (error.cause instanceof AppError)
    throw new TRPCError({
      code: TRPC_CODE[error.cause.code],
      message: error.cause.message,
      cause: error.cause,
    });
  if (error.code !== "INTERNAL_SERVER_ERROR") throw error;
  const reference = crypto.randomUUID().slice(0, 8);
  logError({ reference, path, type }, error.cause ?? error);
  throw new TRPCError({
    code: "INTERNAL_SERVER_ERROR",
    message: `Terjadi gangguan. Kode: ${reference}`,
  });
});

const signedIn = t.middleware(async ({ next }) =>
  next({ ctx: { actor: await requireEmployee() } }),
);

export const router = t.router;
/** Only for signing in and the public tracking pages. */
export const publicProcedure = t.procedure.use(errors);
/** The default. Roles are checked again inside each service. */
export const employeeProcedure = publicProcedure.use(signedIn);

/** For everything that belongs to one branch. The actor it passes on is bound to that branch. */
export const shopProcedure = employeeProcedure
  .input(z.object({ shop: z.string().max(20) }))
  .use(async ({ ctx, input, next }) =>
    next({ ctx: { actor: await enterShop(ctx.actor, input.shop) } }),
  );
