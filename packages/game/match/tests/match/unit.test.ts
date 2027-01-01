import { expect, test } from "@playwright/test";

type Result = { over: number; moments: Record<string, number>; standings: { spilled: number; splashes: number }[] };
declare const play: (seed: string, seconds: number) => Result;

test("bots play a round, and who bled the least wins", async ({ page }) => {
    await page.goto("tests/match/");
    await page.waitForFunction(() => "play" in window);
    const { over, moments, standings } = await page.evaluate(() => play("test", 90));
    expect(over).toBe(1);
    expect(moments.count).toBe(3);
    expect(moments.burst).toBeGreaterThan(5);
    expect(standings.reduce((sum, { splashes }) => sum + splashes, 0)).toBe(moments.burst);
    expect(standings.map(({ spilled }) => spilled)).toEqual(standings.map(({ spilled }) => spilled).sort((a, b) => a - b));
    expect(standings[3].spilled).toBeGreaterThan(.03);
});
