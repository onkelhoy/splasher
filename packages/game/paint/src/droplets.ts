import { GameObject, type Layer2D } from "@papit/game-engine";
import { Random } from "@papit/random";
import { HEIGHT, platformAt, WIDTH } from "@splasher/terrain";

import type { Paint } from "./canvas";
import { COLORS } from "./colors";

const GRAVITY = 1500;
const MOST = 900;

type Droplet = { x: number; y: number; vx: number; vy: number; radius: number; life: number; color: number; random: Random };

export type Burst = {
    x: number;
    y: number;
    color: number;
    count: number;
    speed: number;
    angle?: number;
    /** radians to each side of `angle`, all round without it */
    spread?: number;
    size?: number;
    seed: number | string;
};

/** Paint in the air. It sticks to what it hits, or to the canvas behind when its time is up. */
export class Droplets extends GameObject {
    private list: Droplet[] = [];

    constructor(private readonly paint: Paint) { super(); }

    clean() { this.list = []; }

    get flying() { return this.list.length; }

    burst({ x, y, color, count, speed, angle = 0, spread = Math.PI, size = 1, seed }: Burst) {
        const random = new Random(seed);
        for (let i = 0; i < count && this.list.length < MOST; i++)
        {
            const at = angle + random.float(-1, 1) * spread, fast = speed * random.float(.25, 1.1);
            this.list.push({
                x, y, color, random,
                vx: Math.cos(at) * fast,
                vy: Math.sin(at) * fast - speed * .18,
                radius: size * (random.chance(.16) ? random.float(9, 15) : random.float(2.5, 8)),
                life: random.float(.12, .95),
            });
        }
    }

    // at a fixed rate, so it lands on the same spot for everyone
    fixedUpdate(dt: number) {
        let kept = 0;
        for (const drop of this.list)
        {
            drop.vy += GRAVITY * dt;
            drop.x += drop.vx * dt;
            drop.y += drop.vy * dt;
            drop.life -= dt;
            if (drop.x < 0 || drop.x > WIDTH || drop.y > HEIGHT) continue;
            if (drop.life > 0 && !platformAt(drop.x, drop.y)) { this.list[kept++] = drop; continue; }
            this.paint.drop(drop.color, drop.random, drop.x, drop.y, drop.radius, drop.vx, drop.vy);
        }
        this.list.length = kept;
    }

    render({ ctx }: Layer2D) {
        for (const { x, y, vx, vy, radius, color } of this.list)
        {
            const stretch = Math.min(2.2, 1 + Math.hypot(vx, vy) / 900);
            ctx.fillStyle = COLORS[color].base;
            ctx.beginPath();
            ctx.ellipse(x, y, radius * stretch, radius / Math.sqrt(stretch), Math.atan2(vy, vx), 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = "#ffffffa0";
            ctx.beginPath();
            ctx.arc(x - radius * .25, y - radius * .3, radius * .25, 0, Math.PI * 2);
            ctx.fill();
        }
    }
}
