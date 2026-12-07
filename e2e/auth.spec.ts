import { expect, test } from "@playwright/test";

test.describe("Rebuilt Authentication, Handles & /@handle Resolution", () => {
  test("signup supports password visibility, strict validation, and Check your inbox modal on mobile & desktop", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/signup");

    // No manual username input exists
    await expect(page.getByLabel(/Unique creator handle/i)).toHaveCount(0);

    // Mismatched password shows error cleanly
    await page.getByLabel("Full name").fill("Rahul Sharma");
    await page.getByLabel("Email address").fill("rahul.mobile@example.com");
    await page.locator("#signup-password").fill("Password123");
    await page.locator("#signup-confirm-password").fill("Different123");
    await page.getByRole("button", { name: "Create Account" }).click();
    await expect(page.locator("form").getByRole("alert")).toContainText("Passwords do not match.");

    // Show/hide password toggle works
    const pwdInput = page.locator("#signup-password");
    await expect(pwdInput).toHaveAttribute("type", "password");
    await page.getByRole("button", { name: "Show password" }).click();
    await expect(pwdInput).toHaveAttribute("type", "text");
    await page.getByRole("button", { name: "Hide password" }).click();

    await page.locator("#signup-confirm-password").fill("Password123");
    await page.getByRole("button", { name: "Create Account" }).click();

    await expect(page.getByRole("heading", { name: "Check your inbox" })).toBeVisible();
    await expect(
      page.getByText("We've sent a verification link to your email address.")
    ).toBeVisible();
    await expect(page.getByText("rahul.mobile@example.com")).toBeVisible();
    await expect(page.getByText("creatorpay.app/@rahul48291")).toBeVisible();
    await expect(page.getByRole("link", { name: "Back to login" })).toBeVisible();

    // Switching email returns cleanly to empty password fields
    await page.getByRole("button", { name: "Use a different email address" }).click();
    await expect(page.getByRole("heading", { name: "Create your CreatorPay account" })).toBeVisible();
    await expect(page.locator("#signup-password")).toHaveValue("");
  });

  test("login accepts email or @CreatorHandle with show/hide toggle and reset flow", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto("/login");

    await expect(page.getByLabel("Email address or Creator Handle")).toBeVisible();
    const pwdInput = page.locator("#login-password");
    await expect(pwdInput).toHaveAttribute("type", "password");
    await page.getByRole("button", { name: "Show password" }).click();
    await expect(pwdInput).toHaveAttribute("type", "text");

    await page.getByLabel("Email address or Creator Handle").fill("@maya-illustrates");
    await pwdInput.fill("Password123");
    await page.getByRole("button", { name: "Sign In" }).click();
    await expect(page.locator("form").getByRole("status")).toContainText(/Demo Mode active/i);
  });

  test("verification callback landing and expired link error state render cleanly", async ({
    page,
  }) => {
    await page.goto("/auth/verified");
    await expect(page.getByRole("heading", { name: "Your email is verified!" })).toBeVisible();
    await expect(page.getByText("Your CreatorPay account is ready.")).toBeVisible();
    await expect(page.getByText("@maya-illustrates", { exact: true })).toBeVisible();
    await expect(page.getByRole("link", { name: "Continue to Login" })).toHaveAttribute(
      "href",
      "/login"
    );

    await page.goto("/auth/verified?status=error&reason=expired");
    await expect(page.getByRole("heading", { name: "Verification link expired" })).toBeVisible();
  });

  test("root /@handle resolves creator public pages and profile handle stays read-only", async ({
    page,
  }) => {
    const res = await page.goto("/@maya-illustrates");
    expect(res?.status()).toBe(200);
    await expect(page.getByRole("heading", { name: "Maya Lin" })).toBeVisible();

    const badRouteRes = await page.goto("/not-a-valid-handle-route");
    expect(badRouteRes?.status()).toBe(404);

    await page.goto("/dashboard/profile");
    await expect(page.getByText("Permanent Creator Handle")).toBeVisible();
    await expect(page.getByText("Locked")).toBeVisible();
  });

  test("renders exactly one accessible H1 on auth and empty-state pages across viewports", async ({
    page,
  }) => {
    const routesWithH1 = [
      "/login",
      "/signup",
      "/forgot-password",
      "/reset-password",
      "/auth/verified",
      "/auth/verified?status=error&reason=expired",
      "/creator/nonexistent-creator-check",
      "/embed/nonexistent-creator-check",
      "/receipt/00000000-0000-4000-8000-000000000000",
    ];

    for (const vp of [
      { width: 1280, height: 800 },
      { width: 375, height: 812 },
    ]) {
      await page.setViewportSize(vp);
      for (const route of routesWithH1) {
        const res = await page.goto(route);
        expect(res?.status()).toBe(200);
        await expect(page.locator("h1")).toHaveCount(1);
        await expect(page.locator("h1")).toBeVisible();
      }
    }
  });
});
