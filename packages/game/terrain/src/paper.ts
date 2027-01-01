import { GameObject, type Layer2D } from "@papit/game-engine";
import { Random } from "@papit/random";

import { HEIGHT, PLATFORMS, WIDTH } from "./level";

/** The empty canvas, hanging on a wall. */
export class Paper extends GameObject {
    private soft: HTMLCanvasElement | null = null;

    render({ ctx }: Layer2D) {
        // the wall it hangs on, when you see past the edge
        ctx.fillStyle = "#dcd8e4";
        ctx.fillRect(-4000, -4000, WIDTH + 8000, HEIGHT + 8000);
        ctx.fillStyle = "#b9b3c633";
        for (const grow of [44, 28, 14]) ctx.fillRect(-grow, -grow + 22, WIDTH + grow * 2, HEIGHT + grow * 2);
        ctx.drawImage(this.soft ??= hills(), 0, 0, WIDTH, HEIGHT);
    }
}

/** Pale grey hills, just enough to feel the camera move. */
function hills() {
    const canvas = document.createElement("canvas"), ctx = canvas.getContext("2d")!, random = new Random("hills");
    canvas.width = WIDTH / 2;
    canvas.height = HEIGHT / 2;
    ctx.scale(.5, .5);
    ctx.fillStyle = "#fdfcfa";
    ctx.fillRect(0, 0, WIDTH, HEIGHT);
    for (const [base, color] of [[760, "#f8f7f8"], [960, "#f4f2f5"], [1130, "#efedf1"]] as const)
    {
        ctx.fillStyle = color;
        ctx.beginPath();
        for (let x = -200; x < WIDTH + 300; x += random.float(190, 330))
        {
            const radius = random.float(190, 330);
            ctx.moveTo(x + radius, base + radius);
            ctx.arc(x, base + radius, radius, 0, Math.PI * 2);
        }
        ctx.rect(0, base + 190, WIDTH, HEIGHT);
        ctx.fill();
    }
    return canvas;
}

/** Drawn over the paint and multiplied with it, so platforms stay readable however much lands on them. */
export class Platforms extends GameObject {
    private grain: CanvasPattern | null = null;

    render({ ctx }: Layer2D) {
        ctx.save();
        ctx.beginPath();
        ctx.rect(0, 0, WIDTH, HEIGHT);
        ctx.clip();

        ctx.globalCompositeOperation = "multiply";
        ctx.fillStyle = "#e9e6ee";
        this.shape(ctx, 0, 12);
        ctx.fillStyle = "#dedae6";
        this.shape(ctx, 0, 0);

        ctx.globalCompositeOperation = "source-over";
        ctx.lineCap = "round";
        ctx.lineWidth = 5;
        ctx.strokeStyle = "#ffffffb0";
        ctx.beginPath();
        for (const { x, y, width } of PLATFORMS)
        {
            ctx.moveTo(Math.max(x, 0) + 20, y + 7);
            ctx.lineTo(Math.min(x + width, WIDTH) - 20, y + 7);
        }
        ctx.stroke();

        ctx.globalCompositeOperation = "multiply";
        ctx.fillStyle = this.grain ??= ctx.createPattern(grain(), "repeat")!;
        ctx.fillRect(0, 0, WIDTH, HEIGHT);
        ctx.restore();
    }

    private shape(ctx: CanvasRenderingContext2D, dx: number, dy: number) {
        ctx.beginPath();
        for (const { x, y, width, height, thin } of PLATFORMS) ctx.roundRect(x + dx, y + dy, width, height, thin ? 13 : 26);
        ctx.fill();
    }
}

/** The weave of a canvas. */
function grain() {
    const canvas = document.createElement("canvas"), size = canvas.width = canvas.height = 192;
    const ctx = canvas.getContext("2d")!, image = ctx.createImageData(size, size), random = new Random("grain");
    for (let i = 0; i < size * size; i++)
    {
        const x = i % size, y = Math.floor(i / size);
        const light = 254 - (x % 4 === 0 ? 3 : 0) - (y % 4 === 0 ? 3 : 0) - random.float(0, 6);
        image.data.set([light, light, light + 2, 255], i * 4);
    }
    ctx.putImageData(image, 0, 0);
    return canvas;
}
