import { expect, test } from "@playwright/test";
import { expectNoViolations } from "./axe";
import { adminCredentials } from "./session";
import { codeAt, currentStep } from "./totp";

// Two-step sign-in (SS-115) in a real browser. It runs last (files run in name order) and turns two-step
// off again, so the other specs, which sign in with the password only, are not affected.
test.describe.configure({ mode: "serial" });

for (const scheme of ["light", "dark"] as const) {
  test(`the administrator turns two-step on, signs in with a code and turns it off (${scheme})`, async ({
    page,
    browser,
  }) => {
    await page.emulateMedia({ colorScheme: scheme });
    await page.goto("/admin/security");
    await expect(page.getByRole("heading", { name: "Security", level: 1 })).toBeVisible();
    await expect(page.getByText("Off", { exact: true })).toBeVisible();
    await expectNoViolations(page, `Security off (${scheme})`);

    // Step 1: scan. The key is also written as text for people who cannot scan.
    await page.getByRole("button", { name: "Set up two-step sign-in" }).click();
    await expect(page.getByRole("heading", { name: "Scan the code" })).toBeVisible();
    await expect(
      page.getByRole("img", { name: /QR code for the authenticator app/ }),
    ).toBeVisible();
    const secret = (await page.getByLabel("Setup key").innerText()).replace(/\s/g, "");
    expect(secret).toMatch(/^[A-Z2-7]{32}$/);
    await expectNoViolations(page, `Security scan (${scheme})`);

    // Step 2: a wrong code is refused, the right one turns it on.
    await page.getByRole("button", { name: "Next" }).click();
    await page.getByLabel("6-digit code").fill("000000");
    await page.getByRole("button", { name: "Turn on" }).click();
    await expect(page.getByText(/That code did not work/)).toBeVisible();
    await expectNoViolations(page, `Security wrong code (${scheme})`);
    const enabledAtStep = currentStep();
    await page.getByLabel("6-digit code").fill(codeAt(secret, enabledAtStep));
    await page.getByRole("button", { name: "Turn on" }).click();

    // Step 3: recovery codes are shown once and must be acknowledged.
    await expect(page.getByRole("heading", { name: "Save your recovery codes" })).toBeVisible();
    await expect(
      page.getByRole("list", { name: "Recovery codes" }).getByRole("listitem"),
    ).toHaveCount(8);
    await expect(page.getByRole("button", { name: "Done" })).toBeDisabled();
    await expectNoViolations(page, `Security recovery codes (${scheme})`);
    await page.getByRole("checkbox", { name: /I saved these codes/ }).check();
    await page.getByRole("button", { name: "Done" }).click();
    await expect(page.getByText("On", { exact: true })).toBeVisible();
    await expect(page.getByText("8 of 8 unused")).toBeVisible();
    await expectNoViolations(page, `Security on (${scheme})`);

    // A code is accepted once per 30 second step, so wait for the next step before signing in.
    await expect
      .poll(currentStep, { timeout: 40_000, intervals: [1_000] })
      .toBeGreaterThan(enabledAtStep);

    // A new browser with the password alone is stopped at the code step.
    const visitor = await browser.newContext({ storageState: { cookies: [], origins: [] } });
    const signIn = await visitor.newPage();
    await signIn.emulateMedia({ colorScheme: scheme });
    await signIn.goto("/account");
    const { email, password } = adminCredentials();
    await signIn.getByLabel("Email").fill(email);
    await signIn.getByLabel("Password").fill(password);
    await signIn.getByRole("button", { name: "Sign in" }).click();
    await expect(signIn.getByRole("heading", { name: "Enter your code" })).toBeVisible();
    await expect(signIn).toHaveURL(/\/account$/);
    await expectNoViolations(signIn, `Sign-in code step (${scheme})`);

    await signIn.getByLabel("6-digit code").fill("000000");
    await signIn.getByRole("button", { name: "Sign in" }).click();
    await expect(signIn.getByText(/That code did not work/)).toBeVisible();

    await signIn.getByRole("button", { name: "Use a recovery code" }).click();
    await expect(signIn.getByLabel("Recovery code")).toBeVisible();
    await expectNoViolations(signIn, `Sign-in recovery step (${scheme})`);
    await signIn.getByRole("button", { name: "Use my authenticator app" }).click();

    const signInStep = currentStep();
    await signIn.getByLabel("6-digit code").fill(codeAt(secret, signInStep));
    await signIn.getByRole("button", { name: "Sign in" }).click();
    await expect(signIn).toHaveURL(/\/admin\/products$/);
    await visitor.close();

    // Turning off needs a current code; the next step's code is still within the allowed drift.
    await page.getByRole("button", { name: "Turn off" }).click();
    await expect(page.getByRole("heading", { name: "Turn off two-step sign-in" })).toBeVisible();
    await expectNoViolations(page, `Security turn off (${scheme})`);
    await page.getByLabel("6-digit code").fill(codeAt(secret, signInStep + 1));
    await page.getByRole("button", { name: "Turn off" }).click();
    await expect(page.getByText("Off", { exact: true })).toBeVisible();
  });
}
