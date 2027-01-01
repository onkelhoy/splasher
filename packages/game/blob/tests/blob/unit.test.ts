import { expect, test } from "@playwright/test";

declare const blob: typeof import("@splasher/blob");

test.beforeEach(async ({ page }) => {
    await page.goto("tests/blob/");
    await page.waitForFunction(() => "blob" in window);
});

test("jumps twice, not three times", async ({ page }) => {
    expect(await page.evaluate(() => {
        const one = new blob.Blob({ id: "a", name: "a", color: 0, x: 610, y: 1100 });
        let jumps = 0;
        one.onsound = sound => { if (sound === "jump") jumps++; };
        for (let i = 0; i < 30; i++) one.update(1 / 60);
        for (let i = 0; i < 30; i++) { one.intent.jump = i % 8 < 4; one.update(1 / 60); }
        return jumps;
    })).toBe(2);
});

test("old news about a blob that came back is ignored", async ({ page }) => {
    expect(await page.evaluate(() => {
        const one = new blob.Blob({ id: "a", name: "a", color: 0, x: 610, y: 1100 }), old = { ...one.pose, x: 5 };
        one.spawn(700, 900);
        one.follow(old);
        one.update(1 / 60);
        return Math.round(one.x);
    })).toBe(700);
});
