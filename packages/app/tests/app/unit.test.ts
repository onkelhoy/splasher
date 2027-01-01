import { expect, test } from "@playwright/test";
import type { App } from "@splasher/app";

declare const app: App;

test("from the front page to the finished painting", async ({ page }) => {
    const errors: string[] = [];
    page.on("pageerror", error => errors.push(error.message));
    await page.goto("tests/app/");
    await expect(page.getByText("Paint alone")).toBeVisible();
    for (let i = 0; i < 3; i++) await page.getByLabel("More Bots").click();
    await page.getByText("Play", { exact: true }).click();
    await expect(page.locator("game-menu")).toBeHidden();
    await expect.poll(() => page.evaluate(() => app.match?.me?.name)).toBe("You");
    await page.evaluate(() => { app.match!.left = .5; });
    await expect(page.locator("game-menu .standings li")).toHaveCount(4);
    await page.getByText("Again").click();
    await expect(page.locator("game-menu")).toBeHidden();
    expect(errors).toEqual([]);
});
