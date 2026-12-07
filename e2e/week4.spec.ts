import { expect, test } from "@playwright/test";

test.describe("Week 4 Solana UI & Receipt Audit", () => {
  test("renders wallet connector on profile page and supporter receipt page cleanly", async ({
    page,
    request,
  }) => {
    const consoleErrors: string[] = [];
    page.on("console", (msg) => {
      if (msg.type() === "error") consoleErrors.push(msg.text());
    });

    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto("/dashboard/profile");
    await expect(page.getByText(/solana:devnet/i)).toBeVisible();

    await page.goto("/receipt/demo-pay-1");
    await expect(page.getByText("$25.00")).toBeVisible();
    await expect(page.getByText("Demo Sample Receipt")).toBeVisible();
    await expect(page.getByRole("link", { name: /View on Solana Explorer/i })).toHaveAttribute(
      "href",
      /cluster=devnet/
    );

    await page.setViewportSize({ width: 375, height: 812 });
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth)
    ).toBe(false);

    const apiReceipt = await request.get("/api/payments/demo-pay-1/receipt");
    expect(apiReceipt.status()).toBe(200);
    const json = await apiReceipt.json();
    expect(json.ok).toBe(true);
    expect(json.data.explorerUrl).toContain("cluster=devnet");

    expect(consoleErrors).toEqual([]);
  });
});
