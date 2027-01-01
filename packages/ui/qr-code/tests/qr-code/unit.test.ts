import { test, expect } from '@playwright/test';

test.beforeEach(async ({ page }) => {
    await page.goto('tests/qr-code/');
    await page.waitForFunction(() => document.body.dataset.ready === "true");
});

test('draws the value, and another one when it changes', async ({ page }) => {
    const code = page.locator("game-qr-code"), path = () => code.locator("path").getAttribute("d");
    await expect(code.locator('[role="img"]')).toHaveAttribute("aria-label", "Scan");
    // 29 bytes are version 3: 29 modules and 4 empty ones on each side
    await expect(code.locator("svg")).toHaveAttribute("viewBox", "0 0 37 37");
    const first = await path();
    expect(first).toMatch(/^M4 4h1v1h-1z/);
    await code.evaluate(element => element.setAttribute("value", "https://example.com/?g=AAAAAA"));
    await expect.poll(path).not.toBe(first);
    await code.evaluate(element => element.setAttribute("value", ""));
    await expect(code.locator("svg")).toHaveCount(0);
});

test('a camera can read it', async ({ page }) => {
    // only some browsers can
    const read = await page.evaluate(async () => {
        const Detector = (window as any).BarcodeDetector;
        if (!Detector || !(await Detector.getSupportedFormats()).includes("qr_code")) return null;
        const svg = document.querySelector("game-qr-code")!.shadowRoot!.querySelector("svg")!.cloneNode(true) as SVGElement;
        svg.setAttribute("width", "370"); svg.setAttribute("height", "370");
        const image = new Image(370, 370);
        image.src = `data:image/svg+xml,${encodeURIComponent(new XMLSerializer().serializeToString(svg))}`;
        await image.decode();
        const canvas = new OffscreenCanvas(370, 370), ctx = canvas.getContext("2d")!;
        ctx.fillStyle = "#fff"; ctx.fillRect(0, 0, 370, 370); ctx.drawImage(image, 0, 0);
        return (await new Detector({ formats: ["qr_code"] }).detect(canvas))[0]?.rawValue ?? "nothing";
    });
    test.skip(read === null, "no BarcodeDetector here");
    expect(read).toBe("https://example.com/?g=K7QF2M");
});
