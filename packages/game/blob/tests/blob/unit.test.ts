import { test, expect } from '@playwright/test';

test("can be imported", async ({ page }) => {
    await page.goto('tests/blob/');
    expect(await page.evaluate(async () => Object.keys(await import("@splasher/blob")))).toContain("Blob");
});
