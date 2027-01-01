import { test, expect } from '@playwright/test';

test("can be imported", async ({ page }) => {
    await page.goto('tests/rig/');
    expect(await page.evaluate(async () => Object.keys(await import("@splasher/rig")))).toContain("Rig");
});
