import { GameObject, type Layer2D } from "@papit/game-engine";
import { RADIUS, type Blob } from "@splasher/blob";
import { platformAt } from "@splasher/terrain";

import type { Shot } from "./types";

export const SHOT_SPEED = 1150;
export const SHOT_GRAVITY = 420;
const LASTS = 1.5;
const SIZE = 8;

type Flying = { x: number; y: number; vx: number; vy: number; by: string; left: number };
type Puff = { x: number; y: number; left: number };

/** Bubbles of ink. They only paint when they hit someone. */
export class Shots extends GameObject {
    private list: Flying[] = [];
    private puffs: Puff[] = [];

    constructor(private readonly blobs: () => readonly Blob[], private readonly onhit: (blob: Blob, shot: Shot) => void, private readonly onmiss: (x: number, y: number) => void) { super(); }

    clean() { this.list = []; this.puffs = []; }

    fire({ x, y, angle, by }: Shot) { this.list.push({ x, y, by, vx: Math.cos(angle) * SHOT_SPEED, vy: Math.sin(angle) * SHOT_SPEED, left: LASTS }); }

    update(dt: number) {
        this.list = this.list.filter(shot => this.fly(shot, dt));
        for (const puff of this.puffs) puff.left -= dt * 4;
        this.puffs = this.puffs.filter(({ left }) => left > 0);
    }

    private fly(shot: Flying, dt: number) {
        shot.left -= dt;
        shot.vy += SHOT_GRAVITY * dt;
        // small steps, or it jumps over a blob on a slow computer
        const steps = Math.ceil(SHOT_SPEED * dt / 14);
        for (let i = 0; i < steps; i++)
        {
            shot.x += shot.vx * dt / steps;
            shot.y += shot.vy * dt / steps;
            const hit = this.blobs().find(blob => blob.alive && !blob.untouchable && blob.id !== shot.by && Math.hypot(blob.x - shot.x, blob.y - shot.y) < RADIUS + SIZE);
            if (hit)
            {
                this.onhit(hit, { by: shot.by, x: shot.x, y: shot.y, angle: Math.atan2(shot.vy, shot.vx) });
                return false;
            }
            if (platformAt(shot.x, shot.y, false))
            {
                this.puffs.push({ x: shot.x, y: shot.y, left: 1 });
                this.onmiss(shot.x, shot.y);
                return false;
            }
        }
        return shot.left > 0;
    }

    render({ ctx }: Layer2D) {
        for (const { x, y, vx, vy } of this.list)
        {
            ctx.save();
            ctx.translate(x, y);
            ctx.rotate(Math.atan2(vy, vx));
            ctx.fillStyle = "#3a345533";
            ctx.beginPath();
            ctx.moveTo(-46, 0);
            ctx.lineTo(0, -SIZE);
            ctx.lineTo(0, SIZE);
            ctx.fill();
            ctx.fillStyle = "#3a3455";
            ctx.beginPath();
            ctx.ellipse(0, 0, SIZE * 1.35, SIZE, 0, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = "#ffffffc0";
            ctx.beginPath();
            ctx.arc(2, -3, 2.4, 0, Math.PI * 2);
            ctx.fill();
            ctx.restore();
        }
        ctx.lineWidth = 3;
        for (const { x, y, left } of this.puffs)
        {
            ctx.strokeStyle = `rgb(58 52 85 / ${left * .6})`;
            ctx.beginPath();
            ctx.arc(x, y, 8 + (1 - left) * 20, 0, Math.PI * 2);
            ctx.stroke();
        }
    }
}
