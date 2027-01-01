import { test, expect } from '@playwright/test';

test("available in DOM", async ({ page }) => {
    await page.goto('tests/hud/');
    await expect(page.locator("game-hud")).toHaveCount(1);
});
