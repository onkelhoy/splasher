import { GameObject } from "@papit/game-engine";
import { Random } from "@papit/random";
import { Blob, HEALTH, RADIUS, Remains, type Pose } from "@splasher/blob";
import { Droplets, Paint } from "@splasher/paint";
import { SPAWNS } from "@splasher/terrain";

import { Bot } from "./bot";
import { Shots } from "./shots";
import type { Contestant, Hit, MatchSettings, Message, Moment, Poses, Shot, Standing } from "./types";

const COUNTDOWN = 3;
/** seconds between shots, for as long as you aim */
const RELOAD = .26;
const AWAY = 1.7;
/** seconds to see the last one burst */
const LAST_LOOK = 1.3;
/** how long a wound sprays */
const GUSH = .75;

type Gush = { blob: Blob; x: number; y: number; angle: number; left: number; seed: string; count: number; force: number };

/**
 * One round. Add it between `Paper` and `Platforms`' layers with `paint`, it brings everything that moves.
 * Every blob is played in one place, which also decides when that blob is hit. The rest follow along.
 */
export class Match extends GameObject {
    readonly paint: Paint;
    readonly blobs: Blob[];
    readonly droplets: Droplets;
    /** seconds to go, it starts above `seconds` with the countdown */
    left: number;
    over = false;

    private readonly remains: Remains;
    private readonly shots: Shots;
    private readonly bots: Bot[];
    private readonly mine: Set<string>;
    private readonly reloading: Record<string, number> = {};
    private readonly gone: Record<string, number> = {};
    private readonly drips: Record<string, number> = {};
    private readonly splashes: Record<string, number> = {};
    private readonly lives: Record<string, number> = {};
    /** in what order they went out */
    private readonly out: string[] = [];
    private gushes: Gush[] = [];
    private closing = LAST_LOOK;
    private readonly random: Random;
    private counted = COUNTDOWN + 1;

    constructor(private readonly settings: MatchSettings, paint: Paint) {
        super();
        const { contestants, seed, mine, seconds } = settings;
        this.paint = paint;
        this.left = seconds + COUNTDOWN;
        this.random = new Random(seed);
        this.mine = new Set(contestants.filter(mine).map(({ id }) => id));
        const places = this.random.shuffle([...SPAWNS]);
        this.blobs = contestants.map(({ id, name, color }, i) => new Blob({ id, name, color, ...places[i % places.length] }));
        this.bots = this.blobs.filter((_, i) => contestants[i].bot && mine(contestants[i])).map(blob => new Bot(blob, `${seed}-${blob.id}`));
        this.remains = new Remains(paint);
        this.droplets = new Droplets(paint);
        this.shots = new Shots(() => this.blobs, (blob, shot, x, y, angle) => this.struck(blob, shot, x, y, angle), (shot, color, x, y, angle) => this.land(shot, color, x, y, angle));
        for (const blob of this.blobs)
        {
            blob.frozen = true;
            this.lives[blob.id] = settings.lives;
            blob.onsound = (type, { x, y, id }) => this.moment({ type, x, y, id });
        }
        for (const object of [this.remains, this.shots, ...this.blobs, this.droplets]) this.add(object);
    }

    get me() { return this.blob(this.settings.me ?? ""); }
    get contestants(): readonly Contestant[] { return this.settings.contestants; }
    get playing() { return this.left <= this.settings.seconds; }
    /** 3, 2, 1 before the start, 0 after. */
    get countdown() { return this.playing ? 0 : Math.ceil(this.left - this.settings.seconds); }

    livesOf(id: string) { return this.lives[id] ?? 0; }

    blob(id: string) { return this.blobs.find(blob => blob.id === id) ?? null; }

    update(dt: number) {
        if (this.over) return;
        this.left -= dt;
        this.count();
        if (this.left <= 0) { this.left = 0; this.finish(); return; }
        if (this.decided && (this.closing -= dt) <= 0) { this.finish(); return; }
        this.gush(dt);

        if (this.playing) for (const bot of this.bots) bot.update(dt, this.blobs);
        for (const blob of this.blobs)
        {
            this.reloading[blob.id] = (this.reloading[blob.id] ?? 0) - dt;
            if (!blob.alive) { if (this.mine.has(blob.id) && this.lives[blob.id] > 0) this.back(blob, dt); continue; }
            this.drip(blob, dt);
            if (this.playing && this.mine.has(blob.id) && blob.intent.shoot && this.reloading[blob.id] <= 0) this.shoot(blob);
        }
    }

    /** Only one left, when there were more. Alone you paint until the clock is up. */
    private get decided() { return this.contestants.length > 1 && this.blobs.filter(({ id }) => this.lives[id] > 0).length < 2; }

    private count() {
        const { countdown } = this;
        if (countdown === this.counted) return;
        this.counted = countdown;
        this.moment({ type: countdown ? "count" : "go", x: 0, y: 0 });
        if (!countdown) for (const blob of this.blobs) blob.frozen = false;
    }

    /** Stops here. What's in the air still lands, the painting isn't dry yet. */
    finish() {
        if (this.over) return;
        this.over = true;
        this.shots.clean();
        for (const blob of this.blobs) blob.frozen = true;
        this.moment({ type: "over", x: 0, y: 0 });
        this.settings.onover?.();
    }

    /** Who won first: the most lives, then who stayed in longest, then the most splashes. */
    standings(): Standing[] {
        const covered = this.paint.coverage();
        const list = this.contestants.map(contestant => {
            const { id, color } = contestant, lives = this.blob(id) ? this.livesOf(id) : 0;
            return { ...contestant, rank: 0, lives, splashes: this.splashes[id] ?? 0, painted: covered[color] };
        });
        const order = (a: Standing, b: Standing) => b.lives - a.lives || this.out.indexOf(b.id) - this.out.indexOf(a.id) || b.splashes - a.splashes;
        list.sort(order);
        list.forEach((one, i) => { one.rank = i && !order(list[i - 1], one) ? list[i - 1].rank : i; });
        return list;
    }

    // ------------------------------------------------------------------ friends

    /** A friend shot, or was hurt: they know best. */
    receive({ type, data }: Message) {
        if (this.over) return;
        if (type === "shot") this.fire(data);
        else if (!this.mine.has(data.id)) this.hit(data);
    }

    get poses(): Poses { return Object.fromEntries(this.blobs.filter(({ id }) => this.mine.has(id)).map(({ id, pose }) => [id, pose])); }

    pose(id: string, pose: Pose) {
        const blob = this.blob(id);
        if (!blob || this.over || this.mine.has(id) || (!pose.alive && pose.life <= blob.life)) return;
        const { life } = blob;
        // it burst here already, this is from just before
        if (!blob.alive && pose.life <= life) return;
        blob.follow(pose);
        if (blob.life > life) this.moment({ type: "spawn", x: blob.x, y: blob.y, id });
    }

    /** Someone left: the blob goes, the paint stays. */
    depart(id: string) {
        const at = this.blobs.findIndex(blob => blob.id === id);
        if (at < 0) return;
        this.remove(this.blobs[at]);
        if (this.lives[id] > 0) this.out.push(id);
        this.lives[id] = 0;
        this.blobs.splice(at, 1);
    }

    // ------------------------------------------------------------------ shooting

    private shoot(blob: Blob) {
        this.reloading[blob.id] = RELOAD;
        const { random } = this, { x, y } = blob.muzzle, shot: Shot = { by: blob.id, x, y, angle: blob.intent.aim + random.float(-.02, .02), seed: random.uint() };
        this.fire(shot);
        this.settings.send?.({ type: "shot", data: shot });
    }

    private fire(shot: Shot) {
        const blob = this.blob(shot.by);
        if (!blob) return;
        blob.kick();
        // from inside, so you can't shoot through a wall you lean on
        this.shots.fire(shot, blob.color, (blob.x + shot.x) / 2, (blob.y + shot.y) / 2);
        this.moment({ type: "shot", x: shot.x, y: shot.y, id: shot.by });
    }

    /** Missed: a small splash in the colour of who shot. */
    private land({ seed }: Shot, color: number, x: number, y: number, angle: number) {
        this.paint.splat(color, `${seed}`, { x, y, radius: 34, angle, push: .5 });
        this.droplets.burst({ x: x - Math.cos(angle) * 14, y: y - Math.sin(angle) * 14, color, count: 5, speed: 420, angle: angle + Math.PI, spread: 1, seed: `${seed}-off` });
        this.moment({ type: "fizz", x, y });
    }

    private struck(blob: Blob, { by }: Shot, x: number, y: number, angle: number) {
        if (!this.mine.has(blob.id) || this.over) return;
        const hit: Hit = { id: blob.id, by, x, y, angle, health: blob.health - 1, seed: this.random.uint() };
        this.hit(hit);
        this.settings.send?.({ type: "hit", data: hit });
    }

    /** The point of it all. */
    private hit({ id, by, x, y, angle, health, seed }: Hit) {
        const blob = this.blob(id);
        if (!blob?.alive) return;
        const { color, body } = blob, lost = HEALTH - health;
        blob.wound(angle, health);

        // in on one side, out on the other, and it keeps coming
        this.gushes.push({ blob, x: blob.x, y: blob.y, angle, left: GUSH, seed: `${seed}-gush`, count: 0, force: .8 + lost * .12 });
        this.paint.splat(color, `${seed}`, { x: blob.x + Math.cos(angle) * 46, y: blob.y + Math.sin(angle) * 46, radius: 44 + lost * 9, angle, push: .95 });
        if (health > 0) { this.moment({ type: "hit", x, y, id, by }); return; }

        const random = new Random(`${seed}-burst`), middle = { x: blob.x, y: blob.y - RADIUS * .5, color };
        this.paint.splat(color, `${seed}-pool`, { ...middle, radius: 150, angle, push: .2 });
        this.droplets.burst({ ...middle, count: 45, speed: 950, seed: `${seed}-all` });
        // jets, not a cloud
        for (let i = 0; i < 8; i++) this.droplets.burst({ ...middle, count: 13, speed: random.float(900, 1500), angle: (i + random.float(-.3, .3)) / 8 * Math.PI * 2, spread: .07, size: 1.25, seed: `${seed}-jet-${i}` });
        this.remains.burst(blob.x, blob.y, body.vx, body.vy, color, seed);
        blob.alive = false;
        this.gone[id] = AWAY;
        if (--this.lives[id] <= 0) this.out.push(id);
        this.splashes[by] = (this.splashes[by] ?? 0) + 1;
        this.moment({ type: "burst", x: blob.x, y: blob.y, id, by });
    }

    /** Wounds spray on for a moment, the way the shot went, weaker and weaker. */
    private gush(dt: number) {
        for (const gush of this.gushes)
        {
            const { blob, angle, seed, force } = gush;
            if (blob.alive) { gush.x = blob.x; gush.y = blob.y - 6; }
            const left = Math.max(0, (gush.left -= dt) / GUSH), due = Math.round((1 - left * left) * 34);
            if (due > gush.count) this.droplets.burst({ x: gush.x, y: gush.y, color: blob.color, count: due - gush.count, speed: 300 + 1000 * force * left, angle, spread: .13, seed: `${seed}-${gush.count}` });
            gush.count = Math.max(gush.count, due);
        }
        this.gushes = this.gushes.filter(({ left }) => left > 0);
    }

    /** A wounded blob leaks, the more the worse. */
    private drip(blob: Blob, dt: number) {
        if (blob.health >= HEALTH) return;
        const next = (this.drips[blob.id] ?? 0) - dt * (HEALTH - blob.health);
        this.drips[blob.id] = next > 0 ? next : this.random.float(.14, .5);
        if (next <= 0) this.droplets.burst({ x: blob.x, y: blob.y + 20, color: blob.color, count: 1, speed: 90, seed: this.random.uint() });
    }

    private back(blob: Blob, dt: number) {
        if ((this.gone[blob.id] -= dt) > 0) return;
        const alone = (place: { x: number; y: number }) => Math.min(...this.blobs.filter(other => other !== blob && other.alive).map(({ x, y }) => Math.hypot(x - place.x, y - place.y)), 9999) + this.random.float(0, 260);
        const [{ place }] = SPAWNS.map(place => ({ place, far: alone(place) })).sort((a, b) => b.far - a.far);
        blob.spawn(place.x, place.y);
        this.moment({ type: "spawn", x: place.x, y: place.y, id: blob.id });
    }

    private moment(moment: Moment) { this.settings.onmoment?.(moment); }
}
