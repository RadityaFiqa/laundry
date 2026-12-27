import { z } from "zod";
import {
  changeOwnPassword,
  changePassword,
  completeLogin,
  confirmRegistration,
  disableTwoFactor,
  enableTwoFactor,
  endSession,
  getAccount,
  joinBusiness,
  logout,
  recoverLogin,
  registerBusiness,
  requestPasswordReset,
  setPassword,
  startLogin,
  startTwoFactor,
} from "@/modules/identity";
import {
  accountSchema,
  changeOwnPasswordInput,
  changePasswordInput,
  confirmRegistrationInput,
  disableTwoFactorInput,
  joinInput,
  loginInput,
  recoverInput,
  registerBusinessInput,
  requestResetInput,
  setPasswordInput,
  twoFactorSetupSchema,
  verifyInput,
} from "@/modules/identity/contract";
import { limitAddress, mayMail, userAgent } from "../../http/address";
import { clearSessionCookie, readSessionToken, writeSessionCookie } from "../../http/session";
import { logError } from "../../log";
import { publicProcedure, router } from "../init";

/** Not awaited: a slower answer would tell which emails have an account. */
const deliver = (delivery: Promise<void>) =>
  void delivery.catch((error) => logError({ path: "mail" }, error));

const open = ({ token, expiresAt }: { token: string; expiresAt: Date }) =>
  writeSessionCookie(token, expiresAt);

/** Public, because there is no finished session yet. Each service checks what it needs. */
export const authRouter = router({
  login: publicProcedure.input(loginInput).mutation(async ({ input }) => {
    await limitAddress("login");
    const result = await startLogin(input, await userAgent());
    await open(result);
    return { needsCode: result.needsCode };
  }),

  verify: publicProcedure.input(verifyInput).mutation(async ({ input }) => {
    await open(await completeLogin(await readSessionToken(), input));
  }),

  recover: publicProcedure.input(recoverInput).mutation(async ({ input }) => {
    const result = await recoverLogin(await readSessionToken(), input);
    await open(result);
    return { remainingCodes: result.remainingCodes };
  }),

  register: publicProcedure.input(registerBusinessInput).mutation(async ({ input }) => {
    await limitAddress("register");
    if (mayMail(input.email)) deliver((await registerBusiness(input)).delivery);
  }),

  confirmRegistration: publicProcedure
    .input(confirmRegistrationInput)
    .mutation(async ({ input }) => {
      await limitAddress("reset");
      await open(await confirmRegistration(input, await userAgent()));
    }),

  join: publicProcedure.input(joinInput).mutation(async ({ input }) => {
    await limitAddress("join");
    deliver((await joinBusiness(input)).delivery);
  }),

  requestReset: publicProcedure.input(requestResetInput).mutation(async ({ input }) => {
    await limitAddress("reset");
    if (mayMail(input.email)) deliver((await requestPasswordReset(input.email)).delivery);
  }),

  setPassword: publicProcedure.input(setPasswordInput).mutation(async ({ input }) => {
    await limitAddress("reset");
    await setPassword(input);
    await clearSessionCookie();
  }),

  changePassword: publicProcedure.input(changePasswordInput).mutation(async ({ input }) => {
    await open(await changePassword(await readSessionToken(), input));
  }),

  account: publicProcedure
    .output(accountSchema)
    .query(async () => getAccount(await readSessionToken())),

  changeOwnPassword: publicProcedure.input(changeOwnPasswordInput).mutation(async ({ input }) => {
    await open(await changeOwnPassword(await readSessionToken(), input));
  }),

  endSession: publicProcedure.input(z.object({ id: z.uuid() })).mutation(async ({ input }) => {
    await endSession(await readSessionToken(), input.id);
  }),

  startTwoFactor: publicProcedure
    .output(twoFactorSetupSchema)
    .mutation(async () => startTwoFactor(await readSessionToken())),

  enableTwoFactor: publicProcedure.input(verifyInput).mutation(async ({ input }) => {
    const result = await enableTwoFactor(await readSessionToken(), input);
    await open(result);
    return { recoveryCodes: result.recoveryCodes };
  }),

  disableTwoFactor: publicProcedure.input(disableTwoFactorInput).mutation(async ({ input }) => {
    await disableTwoFactor(await readSessionToken(), input);
  }),

  logout: publicProcedure.mutation(async () => {
    await logout(await readSessionToken());
    await clearSessionCookie();
  }),
});
