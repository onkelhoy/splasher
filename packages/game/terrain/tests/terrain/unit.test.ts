import { expect, test } from "@playwright/test";

declare const terrain: typeof import("@splasher/terrain");

test.beforeEach(async ({ page }) => {
    await page.goto("tests/terrain/");
    await page.waitForFunction(() => "terrain" in window);
});

/** Falls from y 1000 above the thin platform at 430, 1160. */
const fall = (drop: boolean) => {
    const mover = { x: 610, y: 1100, vx: 0, vy: 300, halfWidth: 27, halfHeight: 29 };
    let thin: boolean | undefined;
    for (let i = 0; i < 120 && mover.vy; i++) { mover.vy += 10; thin = terrain.walk(mover, 1 / 60, drop).ground?.thin; }
    return { y: mover.y, thin };
};

test("lands on a thin platform", async ({ page }) => {
    expect(await page.evaluate(fall, false)).toEqual({ y: 1160 - 29, thin: true });
});

test("drops through a thin platform, onto the floor", async ({ page }) => {
    expect(await page.evaluate(fall, true)).toEqual({ y: 1340 - 29, thin: false });
});

test("walls stop you, and shots", async ({ page }) => {
    expect(await page.evaluate(() => {
        const mover = { x: 1100, y: 1250, vx: 600, vy: 0, halfWidth: 27, halfHeight: 29 };
        const wall = terrain.walk(mover, .1).wall;
        return { wall, x: mover.x, through: terrain.clear({ x: 1100, y: 1250 }, { x: 1500, y: 1250 }), past: terrain.clear({ x: 500, y: 1250 }, { x: 900, y: 1250 }) };
    })).toEqual({ wall: 1, x: 1160 - 27, through: false, past: true });
});

test("everyone starts in the open, above something", async ({ page }) => {
    expect(await page.evaluate(() => terrain.SPAWNS.every(({ x, y }) => !terrain.platformAt(x, y) && terrain.PLATFORMS.some(platform => x > platform.x && x < platform.x + platform.width && platform.y > y && platform.y - y < 200)))).toBe(true);
});
