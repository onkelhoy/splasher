import { GameObject, type Layer2D } from "@papit/game-engine";
import { COLORS } from "@splasher/paint";
import { walk, type Mover, type Platform } from "@splasher/terrain";

import { Jelly } from "./jelly";
import type { Intent, Pose } from "./types";

export const HEALTH = 4;
export const RADIUS = 34;

const SPEED = 430;
const GRAVITY = 2500;
const FALL = 1150;
const JUMP = 960;
const SECOND_JUMP = 860;
/** seconds after walking off an edge, or before landing, that a jump still counts */
const FORGIVE = .1;
const TURN = Math.PI * 2;

export type BlobSettings = { id: string; name: string; color: number; x: number; y: number };
export type BlobSound = "jump" | "land";

/** One player. It moves by its `intent`, or after the poses of a friend with `follow`. */
export class Blob extends GameObject {
    readonly id: string;
    readonly color: number;
    readonly intent: Intent = { move: 0, jump: false, drop: false, shoot: false, aim: 0 };
    readonly body: Mover;
    health = HEALTH;
    alive = true;
    /** goes up every time it comes back, so late messages about the last one don't count */
    life = 0;
    /** kept still, before the start and after the end */
    frozen = false;
    ground: Platform | null = null;
    onsound?: (sound: BlobSound, blob: Blob) => void;

    private readonly jelly = new Jelly(RADIUS);
    private target: Pose | null = null;
    private jumps = 0;
    private held = false;
    private wanted = 0;
    private airborne = 0;
    private dropping = 0;
    private stride = 0;
    private recoil = 0;
    private hurt = 0;
    private blink = 2;
    private lean = 0;
    private safe = 0;

    constructor({ id, name, color, x, y }: BlobSettings) {
        super();
        this.id = id;
        this.name = name;
        this.color = color;
        this.body = { x, y, vx: 0, vy: 0, halfWidth: RADIUS * .8, halfHeight: RADIUS * .86 };
        this.place();
    }

    get x() { return this.body.x; }
    get y() { return this.body.y; }
    /** Just came in, can't be hit yet. */
    get untouchable() { return this.safe > 0; }

    /** Where shots leave. */
    get muzzle() {
        const { aim } = this.intent;
        return { x: this.x + Math.cos(aim) * RADIUS * 1.55, y: this.y + 4 + Math.sin(aim) * RADIUS * 1.55 };
    }

    spawn(x: number, y: number) {
        Object.assign(this.body, { x, y, vx: 0, vy: 0 });
        this.alive = true;
        this.health = HEALTH;
        this.life++;
        this.safe = 1;
        this.jelly.reset();
        this.target = null;
        this.place();
    }

    /** One hit: loses colour and gets thrown back. */
    wound(angle: number, health: number) {
        this.health = health;
        this.hurt = .32;
        this.jelly.poke(angle, 560);
        this.body.vx += Math.cos(angle) * 330;
        this.body.vy += Math.sin(angle) * 220 - 110;
    }

    kick() {
        this.recoil = 1;
        this.jelly.poke(this.intent.aim + Math.PI, 150);
        this.body.vx -= Math.cos(this.intent.aim) * 46;
    }

    get pose(): Pose {
        const { x, y, vx, vy } = this.body;
        return { x, y, vx, vy, aim: this.intent.aim, health: this.health, life: this.life, alive: this.alive };
    }

    /** Be where a friend says they are. */
    follow(pose: Pose) {
        if (pose.life < this.life) return;
        if (pose.life > this.life)
        {
            this.spawn(pose.x, pose.y);
            this.life = pose.life;
        }
        this.target = pose;
        this.intent.aim = pose.aim;
    }

    update(time: number) {
        // after a hiccup it goes slower instead of through the floor
        const dt = Math.min(time, 1 / 30);
        if (!this.alive || dt === 0) return;
        const { body, jelly } = this, { vx, vy } = body;
        if (this.target) this.chase(this.target, dt);
        else this.move(dt);
        if (!this.ground) this.airborne += dt;

        jelly.update(dt, body.vx - vx, body.vy - vy, this.lean, this.ground ? body.halfHeight + 2 : RADIUS * 2);
        this.lean += (Math.max(-.3, Math.min(.3, -body.vx / 1500)) - this.lean) * Math.min(1, dt * 10);
        this.stride += Math.abs(body.vx) * dt / 17;
        this.recoil = Math.max(0, this.recoil - dt * 7);
        this.hurt = Math.max(0, this.hurt - dt);
        this.safe = Math.max(0, this.safe - dt);
        this.blink = this.blink < -.12 ? 1.4 + (this.stride * 7.3 % 2.8) : this.blink - dt;
        this.place();
    }

    private move(dt: number) {
        const { body, intent, frozen } = this, move = frozen ? 0 : intent.move, jump = intent.jump && !frozen;

        const grip = this.ground ? 13 : 7;
        body.vx += (move * SPEED - body.vx) * Math.min(1, grip * dt);
        // softer at the top and when held, so a tap is a hop
        body.vy = Math.min(FALL, body.vy + GRAVITY * (body.vy < 0 && !jump ? 1.75 : Math.abs(body.vy) < 130 ? .72 : 1) * dt);

        this.wanted = jump && !this.held ? FORGIVE : this.wanted - dt;
        this.held = jump;
        const first = !!this.ground || (this.airborne < FORGIVE && this.jumps === 0);
        if (this.wanted > 0 && (first || this.jumps < 2))
        {
            body.vy = first ? -JUMP : -SECOND_JUMP;
            this.jumps = first ? 1 : 2;
            this.wanted = 0;
            this.airborne = FORGIVE;
            this.jelly.press(-5.5);
            this.onsound?.("jump", this);
        }

        this.dropping = intent.drop && !frozen ? .16 : this.dropping - dt;
        this.landed(walk(body, dt, this.dropping > 0));
    }

    private landed({ ground, landed }: { ground: Platform | null; landed: number }) {
        if (ground && !this.ground && landed > 240)
        {
            this.jelly.press(landed / 130);
            if (landed > 520) this.onsound?.("land", this);
        }
        this.ground = ground;
        if (ground) { this.jumps = 0; this.airborne = 0; }
    }

    private chase(pose: Pose, dt: number) {
        const { body } = this, fell = body.vy;
        pose.x += pose.vx * dt;
        pose.y += pose.vy * dt;
        const far = Math.hypot(pose.x - body.x, pose.y - body.y) > 260, pull = far ? 1 : Math.min(1, dt * 16);
        body.x += (pose.x - body.x) * pull;
        body.y += (pose.y - body.y) * pull;
        body.vx = pose.vx;
        body.vy = pose.vy;
        const standing = Math.abs(pose.vy) < 1;
        if (standing && !this.ground && fell > 240) this.jelly.press(fell / 130);
        this.ground = standing ? STANDING : null;
    }

    private place() {
        this.position.x = this.body.x;
        this.position.y = this.body.y;
    }

    render({ ctx }: Layer2D) {
        if (!this.alive) return;
        const color = COLORS[this.color], path = this.jelly.path(), { aim } = this.intent, look = Math.cos(aim) < 0 ? -1 : 1;
        if (this.safe > 0) ctx.globalAlpha = .55 + Math.sin(this.safe * 30) * .25;

        this.feet(ctx, color.deep);

        // the colour runs out of it, hit by hit
        const drained = 1 - this.health / HEALTH;
        ctx.fillStyle = color.dark;
        ctx.fill(path);
        ctx.save();
        ctx.clip(path);
        ctx.fillStyle = color.base;
        ctx.beginPath();
        ctx.ellipse(-3, -6, RADIUS * 1.24, RADIUS * 1.13, 0, 0, TURN);
        ctx.fill();
        if (drained > 0)
        {
            const level = -RADIUS * 1.25 + drained * RADIUS * 2, slosh = Math.max(-.4, Math.min(.4, this.lean * 1.8)) * RADIUS;
            ctx.fillStyle = "#ffffffc4";
            ctx.beginPath();
            ctx.moveTo(-RADIUS * 2, -RADIUS * 3);
            ctx.lineTo(-RADIUS * 2, level + slosh);
            ctx.bezierCurveTo(-RADIUS * .6, level + slosh + 9, RADIUS * .6, level - slosh - 9, RADIUS * 2, level - slosh);
            ctx.lineTo(RADIUS * 2, -RADIUS * 3);
            ctx.fill();
        }
        ctx.fillStyle = "#ffffff85";
        ctx.beginPath();
        ctx.ellipse(-RADIUS * .42, -RADIUS * .6, RADIUS * .3, RADIUS * .15, -.6, 0, TURN);
        ctx.ellipse(-RADIUS * .78, -RADIUS * .2, RADIUS * .08, RADIUS * .11, 0, 0, TURN);
        ctx.fill();
        ctx.restore();
        ctx.lineWidth = 3.5;
        ctx.strokeStyle = color.deep;
        ctx.stroke(path);

        this.face(ctx, color.deep, aim, look);
        this.squirter(ctx, color.deep, color.light, aim, look);
        ctx.globalAlpha = 1;
    }

    private feet(ctx: CanvasRenderingContext2D, deep: string) {
        const run = Math.min(1, Math.abs(this.body.vx) / 200);
        ctx.fillStyle = deep;
        for (const side of [-1, 1])
        {
            const swing = Math.sin(this.stride + (side > 0 ? Math.PI : 0)), air = this.ground ? 0 : 5;
            ctx.beginPath();
            ctx.ellipse(side * 13 + swing * 9 * run, this.body.halfHeight - 4 + air - Math.max(0, Math.cos(this.stride + (side > 0 ? Math.PI : 0))) * 7 * run, 10, 6.5, 0, 0, TURN);
            ctx.fill();
        }
    }

    private face(ctx: CanvasRenderingContext2D, deep: string, aim: number, look: number) {
        const x = Math.cos(aim) * 7, y = -7 + Math.sin(aim) * 6 - this.jelly.squash * 14;
        ctx.lineCap = "round";
        ctx.strokeStyle = ctx.fillStyle = deep;
        ctx.lineWidth = 3.5;
        if (this.hurt > 0)
        {
            ctx.beginPath();
            for (const side of [-1, 1])
            {
                const at = x + side * 11;
                ctx.moveTo(at + side * 5, y - 6);
                ctx.lineTo(at - side * 4, y);
                ctx.lineTo(at + side * 5, y + 6);
            }
            ctx.stroke();
        }
        else for (const side of [-1, 1])
        {
            const open = this.blink < 0 ? .12 : 1;
            ctx.fillStyle = "#fff";
            ctx.beginPath();
            ctx.ellipse(x + side * 11, y, 8.5, 11 * open, 0, 0, TURN);
            ctx.fill();
            ctx.lineWidth = 2;
            ctx.stroke();
            if (open < 1) continue;
            ctx.fillStyle = deep;
            ctx.beginPath();
            ctx.arc(x + side * 11 + Math.cos(aim) * 3.4, y + Math.sin(aim) * 4.6, 4.6, 0, TURN);
            ctx.fill();
            ctx.fillStyle = "#fff";
            ctx.beginPath();
            ctx.arc(x + side * 11 + Math.cos(aim) * 3.4 - 1.5, y + Math.sin(aim) * 4.6 - 1.6, 1.5, 0, TURN);
            ctx.fill();
        }

        ctx.lineWidth = 3;
        ctx.beginPath();
        if (this.recoil > .2 || this.hurt > 0) { ctx.fillStyle = deep; ctx.ellipse(x, y + 17, 4, 4.5, 0, 0, TURN); ctx.fill(); }
        else { ctx.arc(x + look, y + 12, 5, .25, Math.PI - .25); ctx.stroke(); }
    }

    private squirter(ctx: CanvasRenderingContext2D, deep: string, light: string, aim: number, look: number) {
        ctx.save();
        ctx.translate(0, 11);
        ctx.rotate(aim);
        ctx.scale(1, look);
        ctx.translate(RADIUS * .72 - this.recoil * 9, 0);
        ctx.lineWidth = 3;
        ctx.strokeStyle = deep;
        // grip, tank, barrel, nozzle
        ctx.fillStyle = "#fff";
        for (const [x, y, width, height, round] of [[0, 2, 9, 15, 4], [-7, -8, 30, 13, 6], [22, -5, 9, 8, 3]])
        {
            ctx.beginPath();
            ctx.roundRect(x, y, width, height, round);
            ctx.fill();
            ctx.stroke();
        }
        ctx.fillStyle = light;
        ctx.beginPath();
        ctx.roundRect(-2, -17, 15, 10, 5);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = COLORS[this.color].base;
        ctx.beginPath();
        ctx.arc(3, 5, 6.5, 0, TURN);
        ctx.fill();
        ctx.stroke();
        ctx.restore();
    }
}

/** A friend's blob stands on something, which one doesn't matter here. */
const STANDING: Platform = { x: 0, y: 0, width: 0, height: 0, thin: false };
