import { test, expect } from '@playwright/test';

test("can be imported", async ({ page }) => {
    await page.goto('tests/paint/');
    expect(await page.evaluate(async () => Object.keys(await import("@splasher/paint")))).toContain("Paint");
});
