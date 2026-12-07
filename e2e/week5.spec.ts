import { expect, test } from "@playwright/test";

test.describe("Week 5 Analytics, Notifications, Embed & Admin QA", () => {
  test("renders analytics, notifications, embed widget, and admin overview cleanly across viewports", async ({
    page,
  }) => {
    const consoleErrors: string[] = [];
    page.on("console", (msg) => {
      if (msg.type() === "error") consoleErrors.push(msg.text());
    });

    const routes = [
      { path: "/dashboard/analytics", heading: "Creator Analytics" },
      { path: "/dashboard/notifications", heading: "Notification Center" },
      { path: "/embed/maya-illustrates", heading: "Maya Lin" },
      { path: "/admin", heading: "Platform Administration" },
    ];

    for (const r of routes) {
      for (const vp of [
        { width: 1280, height: 800 },
        { width: 768, height: 1024 },
        { width: 375, height: 812 },
      ]) {
        await page.setViewportSize(vp);
        const res = await page.goto(r.path);
        expect(res?.status()).toBe(200);
        await expect(page.getByRole("heading", { name: r.heading })).toBeVisible();
        const overflow = await page.evaluate(
          () => document.documentElement.scrollWidth > window.innerWidth
        );
        expect(overflow).toBe(false);
      }
    }

    // Verify analytics filter & CSV link
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto("/dashboard/analytics");
    await page.getByRole("button", { name: "7 days" }).click();
    await expect(page.getByRole("link", { name: /CSV Export/i })).toHaveAttribute(
      "href",
      "/api/dashboard/payments/export"
    );
    await page.screenshot({ path: "docs/screenshots/week5-analytics-desktop.png", fullPage: false });

    // Verify embed does not expose private email
    await page.goto("/embed/maya-illustrates");
    const embedText = await page.locator("body").innerText();
    expect(embedText).not.toContain("@example.com");
    await expect(page.getByRole("link", { name: /Support @maya-illustrates/i })).toBeVisible();

    expect(consoleErrors).toEqual([]);
  });
});
