import { GameObject, type Layer2D } from "@papit/game-engine";
import { COLORS } from "@splasher/paint";
import { walk, type Mover, type Platform } from "@splasher/terrain";

import { Jelly } from "./jelly";
import { Limbs } from "./limbs";
import type { Intent, Pose } from "./types";

export const HEALTH = 4;
/** of the head, which is most of it */
export const RADIUS = 27;
export const HALF_WIDTH = 21;
export const HALF_HEIGHT = 40;
/** how far the head is above the middle */
const HEAD = -13;
const HAND = 35;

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

    private readonly limbs = new Limbs();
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
        this.body = { x, y, vx: 0, vy: 0, halfWidth: HALF_WIDTH, halfHeight: HALF_HEIGHT };
        this.place();
    }

    get x() { return this.body.x; }
    get y() { return this.body.y; }
    /** Just came in, can't be hit yet. */
    get untouchable() { return this.safe > 0; }

    /** Where shots leave. */
    get muzzle() {
        const { aim } = this.intent;
        return { x: this.x + Math.cos(aim) * (HAND + 24), y: this.y - 4 + Math.sin(aim) * (HAND + 24) };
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
        this.jelly.poke(angle, 430);
        this.body.vx += Math.cos(angle) * 330;
        this.body.vy += Math.sin(angle) * 220 - 110;
    }

    kick() {
        this.recoil = 1;
        this.jelly.poke(this.intent.aim + Math.PI, 110);
        this.body.vx -= Math.cos(this.intent.aim) * 40;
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

        jelly.update(dt, body.vx - vx, body.vy - vy, this.lean, RADIUS * 1.3);
        this.lean += (Math.max(-.3, Math.min(.3, -body.vx / 1500)) - this.lean) * Math.min(1, dt * 10);
        this.stride += Math.abs(body.vx) * dt / 16;
        this.recoil = Math.max(0, this.recoil - dt * 7);
        this.hurt = Math.max(0, this.hurt - dt);
        this.safe = Math.max(0, this.safe - dt);
        this.blink = this.blink < -.12 ? 1.4 + (this.stride * 7.3 % 2.8) : this.blink - dt;
        this.bend();
        this.place();
    }

    private bend() {
        const { body, ground, intent: { aim }, stride, jelly, recoil } = this, reach = HAND - recoil * 7;
        this.limbs.update({
            ground: !!ground, vx: body.vx, vy: body.vy, stride, floor: body.halfHeight, lift: jelly.squash * 9,
            look: Math.cos(aim) < 0 ? -1 : 1, hand: { x: Math.cos(aim) * reach, y: -4 + Math.sin(aim) * reach, angle: aim },
        });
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
        const { legs: [backLeg, frontLeg], arms: [backArm, frontArm] } = this.limbs, lift = HEAD + this.jelly.squash * 9;
        ctx.save();
        if (this.safe > 0) ctx.globalAlpha = .55 + Math.sin(this.safe * 30) * .25;
        ctx.lineCap = ctx.lineJoin = "round";

        // like a sticker, so it stands out from its own paint
        ctx.strokeStyle = "#fff";
        ctx.lineWidth = 19;
        for (const limb of [backLeg, frontLeg, backArm, frontArm]) { Limbs.trace(ctx, limb); ctx.stroke(); }
        ctx.translate(0, lift);
        ctx.lineWidth = 8;
        ctx.stroke(path);
        ctx.translate(0, -lift);
        this.squirter(ctx, "#fff", "#fff", aim, 7);

        ctx.lineWidth = 11;
        ctx.strokeStyle = color.dark;
        for (const limb of [backArm, backLeg]) { Limbs.trace(ctx, limb); ctx.stroke(); }
        ctx.strokeStyle = color.base;
        Limbs.trace(ctx, frontLeg);
        ctx.stroke();

        // the colour runs out of it, hit by hit
        ctx.translate(0, lift);
        ctx.fillStyle = color.base;
        ctx.fill(path);
        const drained = 1 - this.health / HEALTH;
        if (drained > 0)
        {
            const level = -RADIUS * 1.2 + drained * RADIUS * 2, slosh = Math.max(-.4, Math.min(.4, this.lean * 1.8)) * RADIUS;
            ctx.save();
            ctx.clip(path);
            ctx.fillStyle = color.pale;
            ctx.beginPath();
            ctx.moveTo(-RADIUS * 2, -RADIUS * 3);
            ctx.lineTo(-RADIUS * 2, level + slosh);
            ctx.bezierCurveTo(-RADIUS * .6, level + slosh + 7, RADIUS * .6, level - slosh - 7, RADIUS * 2, level - slosh);
            ctx.lineTo(RADIUS * 2, -RADIUS * 3);
            ctx.fill();
            ctx.restore();
        }
        this.face(ctx, color.deep, aim, look);
        ctx.translate(0, -lift);

        this.squirter(ctx, color.deep, color.light, aim);
        ctx.lineWidth = 11;
        ctx.strokeStyle = color.dark;
        Limbs.trace(ctx, frontArm);
        ctx.stroke();
        ctx.restore();
    }

    private face(ctx: CanvasRenderingContext2D, deep: string, aim: number, look: number) {
        const x = Math.cos(aim) * 7, y = -4 + Math.sin(aim) * 5 - this.jelly.squash * 10;
        ctx.strokeStyle = deep;
        ctx.lineWidth = 3.5;
        if (this.hurt > 0)
        {
            ctx.beginPath();
            for (const side of [-1, 1])
            {
                const at = x + side * 9;
                ctx.moveTo(at + side * 4, y - 5);
                ctx.lineTo(at - side * 3, y);
                ctx.lineTo(at + side * 4, y + 5);
            }
            ctx.stroke();
        }
        else for (const side of [-1, 1])
        {
            const open = this.blink < 0 ? .12 : 1;
            ctx.fillStyle = "#fff";
            ctx.beginPath();
            ctx.ellipse(x + side * 8.5, y, 7, 9 * open, 0, 0, TURN);
            ctx.fill();
            if (open < 1) continue;
            ctx.fillStyle = deep;
            ctx.beginPath();
            ctx.arc(x + side * 8.5 + Math.cos(aim) * 2.8, y + Math.sin(aim) * 3.8, 3.8, 0, TURN);
            ctx.fill();
        }
        ctx.lineWidth = 3;
        ctx.beginPath();
        if (this.recoil > .2 || this.hurt > 0) { ctx.fillStyle = deep; ctx.ellipse(x, y + 14, 3.2, 3.6, 0, 0, TURN); ctx.fill(); }
        else { ctx.arc(x + look, y + 10, 4, .25, Math.PI - .25); ctx.stroke(); }
    }

    /** `grow` makes it wider, for the white edge. */
    private squirter(ctx: CanvasRenderingContext2D, dark: string, light: string, aim: number, grow = 0) {
        const reach = HAND - this.recoil * 7, x = Math.cos(aim) * reach, y = -4 + Math.sin(aim) * reach;
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(aim);
        ctx.lineWidth = 9 + grow;
        ctx.beginPath();
        ctx.moveTo(-4, 0);
        ctx.lineTo(13, 0);
        ctx.stroke();
        ctx.strokeStyle = light;
        ctx.lineWidth = 6 + grow;
        ctx.beginPath();
        ctx.moveTo(18, 0);
        ctx.lineTo(21, 0);
        ctx.stroke();
        ctx.restore();
    }
}

/** A friend's blob stands on something, which one doesn't matter here. */
const STANDING: Platform = { x: 0, y: 0, width: 0, height: 0, thin: false };
