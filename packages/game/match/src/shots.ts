import { GameObject, type Layer2D } from "@papit/game-engine";
import { HALF_HEIGHT, HALF_WIDTH, type Blob } from "@splasher/blob";
import { COLORS } from "@splasher/paint";
import { platformAt } from "@splasher/terrain";

import type { Shot } from "./types";

export const SHOT_SPEED = 1050;
export const SHOT_GRAVITY = 420;
const LASTS = 1.6;
const SIZE = 9;

type Flying = { shot: Shot; color: number; x: number; y: number; vx: number; vy: number; left: number };

/** Balls of paint, in the colour of who shoots. */
export class Shots extends GameObject {
    private list: Flying[] = [];

    constructor(private readonly blobs: () => readonly Blob[], private readonly onhit: (blob: Blob, shot: Shot, x: number, y: number, angle: number) => void, private readonly onland: (shot: Shot, color: number, x: number, y: number, angle: number) => void) { super(); }

    clean() { this.list = []; }

    fire(shot: Shot, color: number, x: number, y: number) { this.list.push({ shot, color, x, y, vx: Math.cos(shot.angle) * SHOT_SPEED, vy: Math.sin(shot.angle) * SHOT_SPEED, left: LASTS }); }

    update(dt: number) { this.list = this.list.filter(flying => this.fly(flying, dt)); }

    private fly(flying: Flying, dt: number) {
        const { shot } = flying;
        flying.left -= dt;
        flying.vy += SHOT_GRAVITY * dt;
        // small steps, or it jumps over a blob on a slow computer
        const steps = Math.ceil(SHOT_SPEED * dt / 14);
        for (let i = 0; i < steps; i++)
        {
            const x = flying.x += flying.vx * dt / steps, y = flying.y += flying.vy * dt / steps, angle = Math.atan2(flying.vy, flying.vx);
            const hit = this.blobs().find(blob => blob.id !== shot.by && blob.alive && !blob.untouchable && Math.abs(blob.x - x) < HALF_WIDTH + SIZE && Math.abs(blob.y - y) < HALF_HEIGHT + SIZE * .6);
            if (hit) { this.onhit(hit, shot, x, y, angle); return false; }
            if (platformAt(x, y, false)) { this.onland(shot, flying.color, x, y, angle); return false; }
        }
        return flying.left > 0;
    }

    render({ ctx }: Layer2D) {
        for (const { x, y, vx, vy, color } of this.list)
        {
            ctx.save();
            ctx.translate(x, y);
            ctx.rotate(Math.atan2(vy, vx));
            // white edge like the blobs, or it's gone over its own paint
            for (const [grow, fill] of [[3, "#fff"], [0, COLORS[color].base]] as const)
            {
                ctx.fillStyle = fill;
                ctx.beginPath();
                ctx.arc(0, 0, SIZE + grow, -Math.PI / 2, Math.PI / 2);
                ctx.quadraticCurveTo(-10, SIZE + grow, -26 - grow * 2, 0);
                ctx.quadraticCurveTo(-10, -SIZE - grow, 0, -SIZE - grow);
                ctx.fill();
            }
            ctx.restore();
        }
    }
}
