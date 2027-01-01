import { smooth } from "@splasher/paint";

const COUNT = 18;
const TURN = Math.PI * 2;
const STIFF = 300;
const DAMP = 11;
const EVEN = 130;

/**
 * The soft outline: points round the middle, each on a spring to where it belongs and pulled along by its
 * neighbours. They lag behind when the body speeds up, which is all the wobble there is.
 */
export class Jelly {
    private readonly x = new Float64Array(COUNT);
    private readonly y = new Float64Array(COUNT);
    private readonly vx = new Float64Array(COUNT);
    private readonly vy = new Float64Array(COUNT);
    /** wide and low above 0, tall and thin below */
    squash = 0;
    private squashing = 0;

    constructor(private readonly radius: number) { this.reset(); }

    reset() {
        for (let i = 0; i < COUNT; i++)
        {
            this.x[i] = Math.cos(i / COUNT * TURN) * 2;
            this.y[i] = Math.sin(i / COUNT * TURN) * 2;
            this.vx[i] = this.vy[i] = 0;
        }
        this.squash = this.squashing = 0;
    }

    /** Lands, jumps: a push on the whole shape. */
    press(amount: number) { this.squashing += amount; }

    /** Something hit it from this side. */
    poke(angle: number, force: number) {
        for (let i = 0; i < COUNT; i++)
        {
            const facing = Math.max(0, -Math.cos(i / COUNT * TURN - angle));
            this.vx[i] += Math.cos(angle) * force * facing;
            this.vy[i] += Math.sin(angle) * force * facing;
        }
    }

    /** `dvx, dvy` is how much the body's own velocity changed, `floor` how far down it can hang. */
    update(dt: number, dvx: number, dvy: number, lean: number, floor: number) {
        const { x, y, vx, vy, radius } = this;
        this.squashing += (-240 * this.squash - 12 * this.squashing) * dt;
        this.squash = Math.max(-.42, Math.min(.5, this.squash + this.squashing * dt));
        const wide = radius * (1 + this.squash), high = radius * (1 - this.squash * .9);

        for (let i = 0; i < COUNT; i++)
        {
            const at = i / COUNT * TURN, next = (i + 1) % COUNT, last = (i + COUNT - 1) % COUNT;
            const restY = Math.sin(at) * high, restX = Math.cos(at) * wide - restY * lean;
            vx[i] += ((restX - x[i]) * STIFF - vx[i] * DAMP + ((x[next] + x[last]) / 2 - x[i]) * EVEN) * dt - dvx * .16;
            vy[i] += ((restY - y[i]) * STIFF - vy[i] * DAMP + ((y[next] + y[last]) / 2 - y[i]) * EVEN) * dt - dvy * .16;
        }
        for (let i = 0; i < COUNT; i++)
        {
            x[i] += vx[i] * dt;
            y[i] += vy[i] * dt;
            if (y[i] > floor) { y[i] = floor; vy[i] *= -.1; }
        }
    }

    path() {
        const path = new Path2D();
        smooth(path, Array.from(this.x, (x, i) => [x, this.y[i]] as const));
        return path;
    }
}
