import { GameObject, type Layer2D } from "@papit/game-engine";
import { Random } from "@papit/random";
import { HEIGHT, WIDTH } from "@splasher/terrain";

import { COLORS, nearest } from "./colors";
import { drawDrop, drawSplat, type SplatOptions } from "./splat";

/** canvas pixels for one on the map, flat edges show when they're soft */
const SHARP = 1.5;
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
        this.canvas.width = WIDTH * SHARP;
        this.canvas.height = HEIGHT * SHARP;
        this.ctx = this.canvas.getContext("2d")!;
        this.ctx.scale(SHARP, SHARP);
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
        for (let i = random.int(1, 3 + Math.round(radius / 40)); i > 0; i--)
        {
            const off = random.float(-.42, .42) * radius;
            this.run(color, random, x + off, y + radius * .2, radius * random.float(.018, .04) + 1.3, radius * random.float(.6, 2.6));
        }
    }

    /** Paint running down from here. */
    run(color: number, random: Random, x: number, y: number, radius: number, length: number) {
        this.drips.push({ x, y, radius, left: length, speed: random.float(70, 210), color });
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
            ctx.fillStyle = COLORS[drip.color].base;
            ctx.beginPath();
            ctx.ellipse(drip.x, drip.y, drip.radius * 1.35, drip.radius * 1.9, 0, 0, Math.PI * 2);
            ctx.fill();
        }
        this.drips = this.drips.filter(({ left }) => left > 0);
    }

    render({ ctx }: Layer2D) { ctx.drawImage(this.canvas, 0, 0, WIDTH, HEIGHT); }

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
