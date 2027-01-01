import { GameObject } from "@papit/game-engine";
import { Random } from "@papit/random";
import { Blob, HEALTH, Remains, type Pose } from "@splasher/blob";
import { Droplets, Paint } from "@splasher/paint";
import { SPAWNS } from "@splasher/terrain";

import { Bot } from "./bot";
import { Shots } from "./shots";
import type { Contestant, Hit, MatchSettings, Message, Moment, Poses, Shot, Standing } from "./types";

const COUNTDOWN = 3;
const RELOAD = .24;
const AWAY = 1.7;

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
        this.shots = new Shots(() => this.blobs, (blob, shot) => this.struck(blob, shot), (x, y) => this.moment({ type: "fizz", x, y }));
        for (const blob of this.blobs)
        {
            blob.frozen = true;
            blob.onsound = (type, { x, y, id }) => this.moment({ type, x, y, id });
        }
        for (const object of [this.remains, ...this.blobs, this.shots, this.droplets]) this.add(object);
    }

    get me() { return this.blob(this.settings.me ?? ""); }
    get contestants(): readonly Contestant[] { return this.settings.contestants; }
    get playing() { return this.left <= this.settings.seconds; }
    /** 3, 2, 1 before the start, 0 after. */
    get countdown() { return this.playing ? 0 : Math.ceil(this.left - this.settings.seconds); }

    blob(id: string) { return this.blobs.find(blob => blob.id === id) ?? null; }

    update(dt: number) {
        if (this.over) return;
        this.left -= dt;
        this.count();
        if (this.left <= 0) { this.left = 0; this.finish(); return; }

        if (this.playing) for (const bot of this.bots) bot.update(dt, this.blobs);
        for (const blob of this.blobs)
        {
            this.reloading[blob.id] = (this.reloading[blob.id] ?? 0) - dt;
            if (!blob.alive) { if (this.mine.has(blob.id)) this.back(blob, dt); continue; }
            this.drip(blob, dt);
            if (this.playing && this.mine.has(blob.id) && blob.intent.shoot && this.reloading[blob.id] <= 0) this.shoot(blob);
        }
    }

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

    /** Who won first: the least of your own colour on the canvas, then the most splashes. */
    standings(): Standing[] {
        const covered = this.paint.coverage();
        return this.contestants
            .map(contestant => ({ ...contestant, spilled: covered[contestant.color], splashes: this.splashes[contestant.id] ?? 0 }))
            .sort((a, b) => a.spilled - b.spilled || b.splashes - a.splashes);
    }

    // ------------------------------------------------------------------ friends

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
        this.blobs.splice(at, 1);
    }

    // ------------------------------------------------------------------ shooting

    private shoot(blob: Blob) {
        this.reloading[blob.id] = RELOAD;
        const { x, y } = blob.muzzle, shot: Shot = { by: blob.id, x, y, angle: blob.intent.aim + this.random.float(-.02, .02) };
        this.fire(shot);
        this.settings.send?.({ type: "shot", data: shot });
    }

    private fire(shot: Shot) {
        this.blob(shot.by)?.kick();
        // from the middle, so you can't stick the squirter through a wall
        const { x, y } = this.blob(shot.by) ?? shot;
        this.shots.fire({ ...shot, x: (x + shot.x) / 2, y: (y + shot.y) / 2 });
        this.moment({ type: "shot", x: shot.x, y: shot.y, id: shot.by });
    }

    private struck(blob: Blob, { by, x, y, angle }: Shot) {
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

        const reach = health > 0 ? 50 : 10;
        this.paint.splat(color, `${seed}`, { x: blob.x + Math.cos(angle) * reach, y: blob.y + Math.sin(angle) * reach, radius: health > 0 ? 62 + lost * 15 : 205, angle, push: health > 0 ? .85 : .25 });
        this.droplets.burst({ x, y, color, count: 16 + lost * 5, speed: 1150, angle, spread: .5, seed: `${seed}-out` });
        if (health > 0) { this.moment({ type: "hit", x, y, id, by }); return; }

        this.droplets.burst({ x: blob.x, y: blob.y, color, count: 95, speed: 1250, size: 1.5, seed: `${seed}-burst` });
        this.remains.burst(blob.x, blob.y, body.vx, body.vy, color, seed);
        blob.alive = false;
        this.gone[id] = AWAY;
        this.splashes[by] = (this.splashes[by] ?? 0) + 1;
        this.moment({ type: "burst", x: blob.x, y: blob.y, id, by });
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
