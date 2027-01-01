import { test, expect } from '@playwright/test';

test("can be imported", async ({ page }) => {
    await page.goto('tests/match/');
    expect(await page.evaluate(async () => Object.keys(await import("@splasher/match")))).toContain("Match");
});
