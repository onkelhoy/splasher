import { test, expect } from '@playwright/test';

test("can be imported", async ({ page }) => {
    await page.goto('tests/character/');
    expect(await page.evaluate(async () => Object.keys(await import("@splasher/character")))).toContain("Character");
});
