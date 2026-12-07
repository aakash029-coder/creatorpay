import { expect, test } from "@playwright/test";

const PUBLIC_ROUTES = [
  { path: "/", heading: "Your audience. Your money. One link." },
  { path: "/features", heading: "Everything you need for direct USDC creator support" },
  { path: "/how-it-works", heading: "Simple for creators. Explicit and safe for supporters." },
  { path: "/pricing", heading: "Simple, transparent pricing" },
  { path: "/about", heading: "Payment infrastructure built for independent creators" },
  { path: "/faq", heading: "Frequently asked questions" },
  { path: "/login", heading: "Log in to CreatorPay" },
  { path: "/signup", heading: "Create your CreatorPay account" },
];

test.describe("Week 1 Public Website Audit", () => {
  for (const route of PUBLIC_ROUTES) {
    test(`renders ${route.path} cleanly without console errors or horizontal overflow`, async ({
      page,
    }) => {
      const consoleErrors: string[] = [];
      page.on("console", (msg) => {
        if (msg.type() === "error") consoleErrors.push(msg.text());
      });
      page.on("pageerror", (err) => consoleErrors.push(err.message));

      await page.setViewportSize({ width: 1280, height: 800 });
      const res = await page.goto(route.path);
      expect(res?.status()).toBe(200);
      await expect(page.getByRole("heading", { name: route.heading })).toBeVisible();

      const hasOverflowDesktop = await page.evaluate(
        () => document.documentElement.scrollWidth > window.innerWidth
      );
      expect(hasOverflowDesktop).toBe(false);

      await page.setViewportSize({ width: 375, height: 812 });
      const hasOverflowMobile = await page.evaluate(
        () => document.documentElement.scrollWidth > window.innerWidth
      );
      expect(hasOverflowMobile).toBe(false);

      expect(consoleErrors).toEqual([]);
    });
  }

  test("interactive Demo Preview, theme toggle, mobile menu, and auth validation", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto("/");

    // Demo banner visible
    await expect(page.getByRole("status").first()).toContainText("Demo Mode");

    // Interactive 3D Hero card preview + theme toggle (defaults to dark midnight)
    await expect(page.locator("html")).toHaveClass(/dark/);
    await page.screenshot({ path: "docs/screenshots/week1-home-desktop-dark.png", fullPage: false });

    await page.getByRole("button", { name: /\$25/i }).click();
    await page.getByRole("button", { name: /Preview Send \$25 USDC/i }).click();
    await expect(page.getByText(/Interactive preview confirmed \(\$25\.00 USDC\)/i)).toBeVisible();

    // Theme toggle to light mode and back to dark mode
    await page.getByRole("button", { name: /Switch to light mode/i }).click();
    await expect(page.locator("html")).not.toHaveClass(/dark/);
    await page.screenshot({ path: "docs/screenshots/week1-home-desktop-light.png", fullPage: false });
    await page.getByRole("button", { name: /Switch to dark mode/i }).click();
    await expect(page.locator("html")).toHaveClass(/dark/);

    // Tablet viewport check
    await page.setViewportSize({ width: 768, height: 1024 });
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth)
    ).toBe(false);

    // Mobile viewport + nav menu check
    await page.setViewportSize({ width: 375, height: 812 });
    await page.getByRole("button", { name: /Open navigation menu/i }).click();
    await expect(page.getByRole("navigation", { name: "Mobile navigation" })).toBeVisible();
    await page.screenshot({ path: "docs/screenshots/week1-home-mobile-menu.png", fullPage: false });
    await page.getByRole("button", { name: /Close navigation menu/i }).click();

    // Login form validation
    await page.goto("/login");
    await page.getByRole("button", { name: "Sign In" }).click();
    await expect(page.locator("form").getByRole("alert")).toContainText(
      /email address or creator handle/i
    );

    // Signup form validation & Check your inbox confirmation
    await page.goto("/signup");
    await page.getByLabel("Full name").fill("Rahul Sharma");
    await page.getByLabel("Email address").fill("rahul@example.com");
    await page.getByLabel("Password", { exact: true }).fill("Password123");
    await page.getByLabel("Confirm password", { exact: true }).fill("Password123");
    await page.screenshot({ path: "docs/screenshots/week1-signup-mobile.png", fullPage: false });
    await page.getByRole("button", { name: "Create Account" }).click();
    await expect(page.getByRole("heading", { name: "Check your inbox" })).toBeVisible();
    await expect(page.getByText("rahul@example.com")).toBeVisible();
    await expect(page.getByText("@rahul48291", { exact: true })).toBeVisible();
  });

  test("health endpoint returns expected demo metadata", async ({ request }) => {
    const res = await request.get("/api/health");
    expect(res.status()).toBe(200);
    const body = await res.json();
    expect(body.ok).toBe(true);
    expect(body.data.status).toBe("ok");
    expect(body.data.mode).toBe("demo");
    expect(body.data.network).toBe("solana:devnet");
  });
});
