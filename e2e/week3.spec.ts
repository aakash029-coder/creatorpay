import { expect, test } from "@playwright/test";

test.describe("Week 3 Auth Pages & Public API Projection", () => {
  test("forgot-password and reset-password render cleanly across desktop and mobile", async ({
    page,
  }) => {
    const consoleErrors: string[] = [];
    page.on("console", (msg) => {
      if (msg.type() === "error") consoleErrors.push(msg.text());
    });

    for (const route of [
      { path: "/forgot-password", heading: "Reset your password" },
      { path: "/reset-password", heading: "Choose a new password" },
    ]) {
      await page.setViewportSize({ width: 1280, height: 800 });
      const res = await page.goto(route.path);
      expect(res?.status()).toBe(200);
      await expect(page.getByRole("heading", { name: route.heading })).toBeVisible();

      await page.setViewportSize({ width: 375, height: 812 });
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth)
      ).toBe(false);
    }

    expect(consoleErrors).toEqual([]);
  });

  test("public creator API filters out private fields and CSV export works", async ({ request }) => {
    const pubRes = await request.get("/api/public/creators/maya-illustrates");
    expect(pubRes.status()).toBe(200);
    const pubJson = await pubRes.json();
    expect(pubJson.ok).toBe(true);
    expect(pubJson.data.username).toBe("maya-illustrates");
    expect(JSON.stringify(pubJson.data)).not.toContain("email");
    expect(JSON.stringify(pubJson.data)).not.toContain("user_id");

    const checkRes = await request.get("/api/public/creators/check-username?username=admin");
    expect(checkRes.status()).toBe(200);
    const checkJson = await checkRes.json();
    expect(checkJson.data.available).toBe(false);

    const csvRes = await request.get("/api/dashboard/payments/export");
    expect(csvRes.status()).toBe(200);
    const csvText = await csvRes.text();
    expect(csvText).toContain("amount_usdc");
    expect(csvText).toContain("25.00");
  });
});
