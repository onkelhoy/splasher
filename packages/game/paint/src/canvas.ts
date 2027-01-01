import { GameObject, type Layer2D } from "@papit/game-engine";
import { Random } from "@papit/random";
import { HEIGHT, WIDTH } from "@splasher/terrain";

import { COLORS, nearest } from "./colors";
import { drawDrop, drawSplat, type SplatOptions } from "./splat";

const SMALL = { width: 256, height: 144 };

type Drip = { x: number; y: number; radius: number; left: number; speed: number; color: number };

/** Everything that was ever spilled. It only gets more. */
export class Paint extends GameObject {
    readonly canvas = document.createElement("canvas");
    private readonly ctx: CanvasRenderingContext2D;
    private readonly small: CanvasRenderingContext2D;
    private drips: Drip[] = [];

    constructor() {
        super();
        this.canvas.width = WIDTH;
        this.canvas.height = HEIGHT;
        this.ctx = this.canvas.getContext("2d")!;
        const small = document.createElement("canvas");
        Object.assign(small, SMALL);
        this.small = small.getContext("2d", { willReadFrequently: true })!;
    }

    clean() {
        this.ctx.clearRect(0, 0, WIDTH, HEIGHT);
        this.drips = [];
    }

    /** The same seed gives the same splat, so friends see the same painting. */
    splat(color: number, seed: number | string, options: SplatOptions) {
        const random = new Random(seed), { x, y, radius } = options;
        drawSplat(this.ctx, COLORS[color], random, options);
        for (let i = random.int(1, 2 + Math.round(radius / 40)); i > 0; i--)
        {
            const off = random.float(-.5, .5) * radius;
            this.drips.push({ x: x + off, y: y + Math.sqrt(Math.max(0, .25 * radius * radius - off * off)), radius: radius * random.float(.03, .065) + 1.5, left: radius * random.float(.5, 2.1), speed: random.float(60, 170), color });
        }
    }

    drop(color: number, random: Random, x: number, y: number, radius: number, vx: number, vy: number) {
        drawDrop(this.ctx, COLORS[color], random, x, y, radius, vx, vy);
    }

    /** A smear, by something wet that slides. */
    smear(color: number, x: number, y: number, toX: number, toY: number, width: number) {
        const { ctx } = this;
        ctx.strokeStyle = COLORS[color].base;
        ctx.lineCap = "round";
        ctx.lineWidth = width;
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(toX, toY);
        ctx.stroke();
    }

    fixedUpdate(dt: number) {
        const { ctx } = this;
        for (const drip of this.drips)
        {
            // thick paint: it slows down as it runs out
            const step = Math.min(drip.left, drip.speed * dt);
            drip.speed = Math.max(14, drip.speed * (1 - .9 * dt));
            this.smear(drip.color, drip.x, drip.y, drip.x, drip.y += step, drip.radius * 2);
            drip.left -= step;
            if (drip.left > 0) continue;
            const { base, light } = COLORS[drip.color], { x, y, radius } = drip;
            ctx.fillStyle = base;
            ctx.beginPath();
            ctx.ellipse(x, y, radius * 1.5, radius * 2, 0, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = light;
            ctx.beginPath();
            ctx.ellipse(x - radius * .5, y - radius * .3, radius * .35, radius * .7, 0, 0, Math.PI * 2);
            ctx.fill();
        }
        this.drips = this.drips.filter(({ left }) => left > 0);
    }

    render({ ctx }: Layer2D) { ctx.drawImage(this.canvas, 0, 0); }

    /** How much of the canvas each colour covers, 0..1 in the order of `COLORS`. */
    coverage(): number[] {
        const { small } = this, { width, height } = SMALL, found = COLORS.map(() => 0);
        small.clearRect(0, 0, width, height);
        small.drawImage(this.canvas, 0, 0, width, height);
        const { data } = small.getImageData(0, 0, width, height);
        for (let i = 0; i < data.length; i += 4) if (data[i + 3] > 127) found[nearest(data[i], data[i + 1], data[i + 2])]++;
        return found.map(count => count / (width * height));
    }
}
