import { expect, test } from "@playwright/test";

declare const sound: typeof import("@splasher/sound");

test("every sound has a file, and mute is remembered", async ({ page }) => {
    const missing: string[] = [];
    page.on("response", response => { if (response.url().includes("/audio/") && response.status() >= 400) missing.push(response.url()); });
    await page.goto("tests/sound/");
    await page.waitForFunction(() => "sound" in window);
    expect(await page.evaluate(() => { new sound.Sound().muted = true; return new sound.Sound().muted; })).toBe(true);
    await page.waitForLoadState("networkidle");
    expect(missing).toEqual([]);
});
