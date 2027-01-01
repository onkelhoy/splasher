import { expect, test } from "@playwright/test";

type Standing = { rank: number; lives: number; splashes: number; painted: number };
type Result = { over: number; left: number; moments: Record<string, number>; standings: Standing[] };
declare const play: (seed: string, seconds: number, lives: number) => Result;

test.beforeEach(async ({ page }) => {
    await page.goto("tests/match/");
    await page.waitForFunction(() => "play" in window);
});

test("one life: it's over when one is left", async ({ page }) => {
    const { over, left, moments, standings } = await page.evaluate(() => play("test", 300, 1));
    expect(over).toBe(1);
    expect(left).toBeGreaterThan(0);
    expect(moments.count).toBe(3);
    expect(moments.burst).toBe(3);
    expect(standings.map(({ lives }) => lives)).toEqual([1, 0, 0, 0]);
    expect(standings.map(({ rank }) => rank)).toEqual([0, 1, 2, 3]);
});

test("the clock: most lives wins, and everyone painted", async ({ page }) => {
    const { over, left, moments, standings } = await page.evaluate(() => play("test", 60, 9));
    expect(over).toBe(1);
    expect(left).toBe(0);
    expect(standings.reduce((sum, { splashes }) => sum + splashes, 0)).toBe(moments.burst);
    const lives = standings.map(one => one.lives);
    expect(lives).toEqual([...lives].sort((a, b) => b - a));
    for (const { painted } of standings) expect(painted).toBeGreaterThan(.01);
});
