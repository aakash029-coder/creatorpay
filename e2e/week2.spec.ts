import { expect, test } from "@playwright/test";

const WEEK2_ROUTES = [
  { path: "/dashboard", heading: "Creator Overview" },
  { path: "/dashboard/profile", heading: "Creator Profile" },
  { path: "/dashboard/tips", heading: "USDC Tip Configuration" },
  { path: "/dashboard/memberships", heading: "Create Membership Tier" },
  { path: "/dashboard/sharing", heading: "Your CreatorPay Link" },
  { path: "/creator/maya-illustrates", heading: "Maya Lin" },
];

test.describe("Week 2 Frontend & Creator Dashboard Audit", () => {
  for (const route of WEEK2_ROUTES) {
    test(`renders ${route.path} cleanly across desktop, tablet, and mobile`, async ({ page }) => {
      const consoleErrors: string[] = [];
      page.on("console", (msg) => {
        if (msg.type() === "error") consoleErrors.push(msg.text());
      });
      page.on("pageerror", (err) => consoleErrors.push(err.message));

      for (const vp of [
        { width: 1280, height: 800 },
        { width: 768, height: 1024 },
        { width: 375, height: 812 },
      ]) {
        await page.setViewportSize(vp);
        const res = await page.goto(route.path);
        expect(res?.status()).toBe(200);
        await expect(page.getByRole("heading", { name: route.heading })).toBeVisible();

        const overflow = await page.evaluate(
          () => document.documentElement.scrollWidth > window.innerWidth
        );
        expect(overflow).toBe(false);
      }

      expect(consoleErrors).toEqual([]);
    });
  }

  test("dashboard states, profile edits, tip validation, memberships, QR sharing, and public checkout", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1280, height: 800 });

    // 1. Dashboard overview & view-state toggles
    await page.goto("/dashboard");
    await expect(page.getByText("$63.00")).toBeVisible();
    await page.screenshot({ path: "docs/screenshots/week2-dashboard-desktop.png", fullPage: false });

    await page.getByRole("button", { name: "Empty" }).click();
    await expect(page.getByText("No verified USDC payments yet")).toBeVisible();
    await page.getByRole("button", { name: "Error" }).click();
    await expect(page.getByText("Could not load dashboard metrics")).toBeVisible();
    await page.getByRole("button", { name: "Sample data" }).click();

    // 2. Profile builder live validation & save
    await page.goto("/dashboard/profile");
    await page.getByLabel("Display name").fill("Maya Lin Studio");
    await page.getByRole("button", { name: "Save Profile" }).click();
    await expect(page.getByText(/Saved demo profile/)).toBeVisible();
    await page.screenshot({ path: "docs/screenshots/week2-profile-desktop.png", fullPage: false });

    // 3. Tip configuration validation
    await page.goto("/dashboard/tips");
    await page.getByLabel("Minimum (USDC)").fill("-5");
    await page.getByRole("button", { name: "Save Tip Settings" }).click();
    await expect(page.getByText(/Invalid USDC amount/)).toBeVisible();
    await page.getByLabel("Minimum (USDC)").fill("1");
    await page.getByRole("button", { name: "Save Tip Settings" }).click();
    await expect(page.getByText(/Tip settings saved/)).toBeVisible();

    // 4. Memberships
    await page.goto("/dashboard/memberships");
    await expect(page.getByText("Manual Monthly Renewals Only")).toBeVisible();
    await page.getByLabel("Tier name").fill("Founders Circle");
    await page.getByLabel("Monthly suggested amount (USDC)").fill("15");
    await page.getByLabel("Description").fill("Behind the scenes devlogs and brushes.");
    await page.getByRole("button", { name: "Create Membership Tier" }).click();
    await expect(page.getByText(/Created membership tier/)).toBeVisible();

    // 5. QR Sharing
    await page.goto("/dashboard/sharing");
    const qrImg = page.locator("img[alt^='QR code linking to']");
    await expect(qrImg).toBeVisible();
    await expect(qrImg).toHaveAttribute("src", /^data:image\/png;base64,/);
    await expect(page.getByRole("button", { name: "Copy Payment Link" })).toBeVisible();
    await expect(page.getByRole("button", { name: "Download QR Code" })).toBeVisible();
    await page.screenshot({ path: "docs/screenshots/week2-sharing-desktop.png", fullPage: false });

    // 6. Public creator page reflects updated display name & new membership tier
    await page.goto("/creator/maya-illustrates");
    await expect(page.getByRole("heading", { name: "Maya Lin Studio" })).toBeVisible();
    await page.getByRole("button", { name: "Connect Wallet" }).click();
    await page.getByRole("button", { name: /Send \$10 USDC/i }).click();
    await expect(page.getByText(/Demo Mode only: no real transaction was sent/)).toBeVisible();

    // Switch to memberships tab on public page
    await page.getByRole("tab", { name: /Monthly Membership/i }).click();
    await expect(page.getByText(/Manual monthly renewal:/)).toBeVisible();
    await expect(page.getByText("Founders Circle")).toBeVisible();

    // Mobile screenshot of public payment page
    await page.setViewportSize({ width: 375, height: 812 });
    await page.screenshot({ path: "docs/screenshots/week2-public-creator-mobile.png", fullPage: false });

    // 7. Unknown creator slug shows friendly unavailable state
    await page.goto("/creator/does-not-exist");
    await expect(page.getByRole("heading", { name: "Creator page not found" })).toBeVisible();
  });
});
