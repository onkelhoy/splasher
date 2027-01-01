import { expect, test } from "@playwright/test";

declare const session: typeof import("@splasher/session");

test("codes, links and names", async ({ page }) => {
    await page.goto("tests/session/");
    await page.waitForFunction(() => "session" in window);
    expect(await page.evaluate(() => ({
        tidy: session.cleanCode(" k7-qf "),
        wrong: [session.cleanCode("K7Q"), session.cleanCode("K7Q0"), session.cleanCode(null)],
        made: session.cleanCode(session.newCode()).length,
        link: session.invited(new URL(session.linkTo("K7QF", "https://a.b/splasher/#x")).search),
        name: [session.cleanName("  a   b "), session.cleanName(""), session.cleanName("x".repeat(40)).length],
        signal: [session.signalUrl({ search: "", hostname: "localhost" }), session.signalUrl({ search: "", hostname: "onkelhoy.github.io" }).slice(0, 6)],
    }))).toEqual({ tidy: "K7QF", wrong: ["", "", ""], made: 4, link: "K7QF", name: ["a b", "Blob", 12], signal: ["ws://localhost:3599", "wss://"] });
});
