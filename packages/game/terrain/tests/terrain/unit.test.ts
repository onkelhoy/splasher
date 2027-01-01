import { expect, test } from "@playwright/test";

declare const terrain: typeof import("@splasher/terrain");

test.beforeEach(async ({ page }) => {
    await page.goto("tests/terrain/");
    await page.waitForFunction(() => "terrain" in window);
});

/** Falls from y 1000 above the thin platform at 250, 850. */
const fall = (drop: boolean) => {
    const mover = { x: 400, y: 790, vx: 0, vy: 300, halfWidth: 27, halfHeight: 29 };
    let thin: boolean | undefined;
    for (let i = 0; i < 120 && mover.vy; i++) { mover.vy += 10; thin = terrain.walk(mover, 1 / 60, drop).ground?.thin; }
    return { y: mover.y, thin };
};

test("lands on a thin platform", async ({ page }) => {
    expect(await page.evaluate(fall, false)).toEqual({ y: 850 - 29, thin: true });
});

test("drops through a thin platform, onto the floor", async ({ page }) => {
    expect(await page.evaluate(fall, true)).toEqual({ y: 1020 - 29, thin: false });
});

test("walls stop you, and shots", async ({ page }) => {
    expect(await page.evaluate(() => {
        const mover = { x: 800, y: 950, vx: 600, vy: 0, halfWidth: 27, halfHeight: 29 };
        const wall = terrain.walk(mover, .1).wall;
        return { wall, x: mover.x, through: terrain.clear({ x: 800, y: 950 }, { x: 1200, y: 950 }), past: terrain.clear({ x: 300, y: 950 }, { x: 800, y: 950 }) };
    })).toEqual({ wall: 1, x: 860 - 27, through: false, past: true });
});

test("everyone starts in the open, above something", async ({ page }) => {
    expect(await page.evaluate(() => terrain.SPAWNS.every(({ x, y }) => !terrain.platformAt(x, y) && terrain.PLATFORMS.some(platform => x > platform.x && x < platform.x + platform.width && platform.y > y && platform.y - y < 200)))).toBe(true);
});
