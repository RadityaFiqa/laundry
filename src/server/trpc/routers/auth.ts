import {
  changeOwnPassword,
  changePassword,
  completeLogin,
  enableTwoFactor,
  getTwoFactorSetup,
  logout,
  recoverLogin,
  startLogin,
} from "@/modules/identity";
import {
  changeOwnPasswordInput,
  changePasswordInput,
  loginInput,
  recoverInput,
  twoFactorSetupSchema,
  verifyInput,
} from "@/modules/identity/contract";
import { clearSessionCookie, readSessionToken, writeSessionCookie } from "../../http/session";
import { publicProcedure, router } from "../init";

/** Public, because the shop session does not exist yet. Each service checks the pending one. */
export const authRouter = router({
  login: publicProcedure.input(loginInput).mutation(async ({ input }) => {
    const { token, expiresAt } = await startLogin(input);
    await writeSessionCookie(token, expiresAt);
  }),

  verify: publicProcedure.input(verifyInput).mutation(async ({ input }) => {
    const { token, expiresAt } = await completeLogin(await readSessionToken(), input);
    await writeSessionCookie(token, expiresAt);
  }),

  recover: publicProcedure.input(recoverInput).mutation(async ({ input }) => {
    const result = await recoverLogin(await readSessionToken(), input);
    await writeSessionCookie(result.token, result.expiresAt);
    return { remainingCodes: result.remainingCodes };
  }),

  twoFactorSetup: publicProcedure
    .output(twoFactorSetupSchema)
    .query(async () => getTwoFactorSetup(await readSessionToken())),

  enableTwoFactor: publicProcedure.input(verifyInput).mutation(async ({ input }) => {
    const result = await enableTwoFactor(await readSessionToken(), input);
    await writeSessionCookie(result.token, result.expiresAt);
    return { recoveryCodes: result.recoveryCodes };
  }),

  changePassword: publicProcedure.input(changePasswordInput).mutation(async ({ input }) => {
    const { token, expiresAt } = await changePassword(await readSessionToken(), input);
    await writeSessionCookie(token, expiresAt);
  }),

  changeOwnPassword: publicProcedure.input(changeOwnPasswordInput).mutation(async ({ input }) => {
    const { token, expiresAt } = await changeOwnPassword(await readSessionToken(), input);
    await writeSessionCookie(token, expiresAt);
  }),

  logout: publicProcedure.mutation(async () => {
    await logout(await readSessionToken());
    await clearSessionCookie();
  }),
});
