import { expect, test } from "@playwright/test";

declare const paint: typeof import("@splasher/paint");

test.beforeEach(async ({ page }) => {
    await page.goto("tests/paint/");
    await page.waitForFunction(() => "paint" in window);
});

test("every tone counts as its own colour", async ({ page }) => {
    expect(await page.evaluate(() => paint.COLORS.every((color, i) => [color.base, color.light, color.dark].every(tone => paint.nearest(...[1, 3, 5].map(at => parseInt(tone.slice(at, at + 2), 16)) as [number, number, number]) === i)))).toBe(true);
});

test("a splat covers the canvas with one colour", async ({ page }) => {
    const covered = await page.evaluate(() => {
        const canvas = new paint.Paint();
        canvas.splat(2, "seed", { x: 1280, y: 720, radius: 200 });
        return canvas.coverage();
    });
    expect(covered[2]).toBeGreaterThan(.01);
    expect(covered.reduce((sum, part) => sum + part, 0) - covered[2]).toBeLessThan(.0005);
});

test("the same seed paints the same", async ({ page }) => {
    const [one, two, other] = await page.evaluate(() => ["a", "a", "b"].map(seed => {
        const canvas = new paint.Paint(), droplets = new paint.Droplets(canvas);
        canvas.splat(0, seed, { x: 800, y: 500, radius: 150 });
        droplets.burst({ x: 800, y: 500, color: 0, count: 40, speed: 900, seed });
        for (let i = 0; i < 180; i++) { canvas.fixedUpdate(1 / 60); droplets.fixedUpdate(1 / 60); }
        return canvas.canvas.toDataURL();
    }));
    expect(one === two).toBe(true);
    expect(one === other).toBe(false);
});
