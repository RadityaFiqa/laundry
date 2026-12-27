import { test as setup } from "@playwright/test";
import { ACCOUNTS, type Account, signIn, stateOf } from "./helpers";

/** A two-factor code works once, so every account signs in here and the tests share the session. */
for (const account of Object.keys(ACCOUNTS) as Account[])
  setup(`sign in as ${account}`, async ({ page }) => {
    await signIn(page, ACCOUNTS[account]);
    await page.context().storageState({ path: stateOf(account) });
  });
