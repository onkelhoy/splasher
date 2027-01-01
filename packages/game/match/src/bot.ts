import { Random } from "@papit/random";
import type { Blob } from "@splasher/blob";
import { clear, PLATFORMS, platformAt, type Platform } from "@splasher/terrain";

import { SHOT_GRAVITY, SHOT_SPEED } from "./shots";

const THIN = PLATFORMS.filter(({ thin }) => thin);
const SEES = 760;
/** how high two jumps get it */
const REACH = 290;

/** Plays a blob: goes after someone, gets distracted, and doesn't aim too well. */
export class Bot {
    private readonly random: Random;
    private target: Blob | null = null;
    private bored = 0;
    private think = 0;
    private wander: Platform | null = null;
    private step: Platform | null = null;
    private error = 0;
    private seen = 0;
    private rest = 0;
    private stuck = 0;
    private dodge = 1;

    constructor(readonly blob: Blob, seed: string) { this.random = new Random(seed); }

    update(dt: number, others: readonly Blob[]) {
        const { blob, random } = this, { intent } = blob;
        if (!blob.alive) { intent.shoot = false; return; }
        this.bored -= dt;
        this.think -= dt;
        if (this.bored <= 0 || !this.target?.alive) this.choose(others);
        const { target } = this;
        if (!target) { intent.move = 0; intent.shoot = intent.jump = intent.drop = false; return; }

        if (this.think <= 0) this.plan(target);
        this.go(dt);

        // in sight for a moment first, like someone who has to see it
        const far = Math.hypot(target.x - blob.x, target.y - blob.y), sees = far < SEES && clear(blob.body, target.body);
        this.seen = sees ? this.seen + dt : 0;
        const time = far / SHOT_SPEED, aim = Math.atan2(target.y + target.body.vy * time * .35 - SHOT_GRAVITY * time * time / 2 - blob.y, target.x + target.body.vx * time * .7 - blob.x);
        const turn = Math.atan2(Math.sin(aim + this.error - intent.aim), Math.cos(aim + this.error - intent.aim));
        intent.aim += turn * Math.min(1, dt * 9);
        this.rest -= dt;
        if (this.rest < -random.float(.7, 1.8)) this.rest = random.float(.4, 1.3);
        intent.shoot = this.seen > .3 && this.rest <= 0 && Math.abs(turn) < .3;
    }

    private choose(others: readonly Blob[]) {
        const { blob, random } = this, list = others.filter(other => other !== blob && other.alive);
        list.sort((a, b) => Math.hypot(a.x - blob.x, a.y - blob.y) - Math.hypot(b.x - blob.x, b.y - blob.y));
        this.target = random.chance(.65) ? list[0] ?? null : random.pick(list) ?? null;
        this.wander = random.chance(.45) ? random.pick(THIN) ?? null : null;
        this.bored = random.float(2, 4.5);
    }

    /** Where to stand next, one platform at a time. */
    private plan(target: Blob) {
        const { blob, random } = this, { intent, body } = blob, feet = body.y + body.halfHeight;
        this.think = random.float(.1, .24);
        this.error = random.float(-.16, .16);
        const goal = this.wander ? { x: this.wander.x + this.wander.width / 2, y: this.wander.y - 30 } : { x: target.x, y: target.y };
        const up = body.y - goal.y;

        this.step = null;
        intent.drop = false;
        if (up > 70)
        {
            const cost = ({ x, width }: Platform) => Math.max(0, Math.abs(x + width / 2 - body.x) - width / 2) + Math.abs(x + width / 2 - goal.x) * .45;
            this.step = THIN.filter(({ y }) => y < feet - 30 && y > feet - REACH).sort((a, b) => cost(a) - cost(b))[0] ?? null;
        }
        else if (up < -90 && blob.ground?.thin) intent.drop = random.chance(.6);

        const to = this.step ? Math.max(this.step.x + 40, Math.min(this.step.x + this.step.width - 40, body.x)) : goal.x;
        const away = to - body.x, close = !this.step && !this.wander && Math.abs(up) < 90 && Math.abs(away) < 300;
        intent.move = close ? Math.abs(away) < 130 ? -Math.sign(away) : random.pick([-1, 0, 0, 1])! : Math.abs(away) < 24 ? 0 : Math.sign(away);
        if (this.wander && Math.abs(away) < 60 && Math.abs(up) < 90) this.wander = null;

        const under = !!this.step && Math.abs(away) < 60;
        this.dodge -= this.think;
        intent.jump = false;
        if (blob.ground && (under || this.stuck > .12 || this.dodge < 0))
        {
            intent.jump = true;
            this.dodge = random.float(.8, 2.6);
        }
        else if (!blob.ground && body.vy > -160 && (this.stuck > .1 || (!!this.step && feet > this.step.y))) intent.jump = true;
    }

    private go(dt: number) {
        const { blob } = this, { body, intent } = blob;
        const ahead = intent.move !== 0 && !!platformAt(body.x + Math.sign(intent.move) * (body.halfWidth + 12), body.y, false);
        this.stuck = ahead ? this.stuck + dt : 0;
    }
}
