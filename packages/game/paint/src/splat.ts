import type { Random } from "@papit/random";

import type { Color } from "./types";

const TURN = Math.PI * 2;

export type SplatOptions = {
    x: number;
    y: number;
    radius: number;
    /** where the shot was going, arms reach further that way */
    angle?: number;
    /** 0 a round splash, 1 thrown all in one direction */
    push?: number;
};

/**
 * A flat splash: a small wobbly pool, thin arms that end in a drop, and loose drops past them. Every outline goes
 * the same way round, so the overlaps fill instead of leaving holes.
 */
export function drawSplat(ctx: CanvasRenderingContext2D, color: Color, random: Random, { x, y, radius, angle = 0, push = 0 }: SplatOptions) {
    const shape = new Path2D();
    pool(shape, x, y, radius * .44, random);

    const arms = random.int(11, 18);
    for (let i = 0; i < arms; i++)
    {
        const direction = (i + random.float(-.45, .45)) / arms * TURN;
        const along = Math.max(0, Math.cos(direction - angle));
        const reach = radius * random.float(.46, 1.05) * (1 - push * .45 + along * push * 1.7);
        const bulb = radius * random.float(.025, .075);
        arm(shape, x, y, direction, reach, radius * random.float(.05, .12), bulb * .45);
        circle(shape, x + Math.cos(direction) * reach, y + Math.sin(direction) * reach, bulb);

        for (let drops = random.int(0, 4), far = reach; drops > 0; drops--)
        {
            far += radius * random.float(.1, .36);
            const off = direction + random.float(-.08, .08);
            circle(shape, x + Math.cos(off) * far, y + Math.sin(off) * far, bulb * random.float(.25, .9));
        }
    }
    ctx.fillStyle = color.base;
    ctx.fill(shape);
}

/** One flying drop that hit the canvas: round when it came slowly, a streak with a thin tail when it was fast. */
export function drawDrop(ctx: CanvasRenderingContext2D, color: Color, random: Random, x: number, y: number, radius: number, vx: number, vy: number) {
    const tail = radius * Math.min(7, Math.hypot(vx, vy) / 130) * random.float(.4, 1);
    const shape = new Path2D();
    shape.arc(0, 0, radius, -Math.PI / 2, Math.PI / 2);
    shape.quadraticCurveTo(-tail * .4, radius * .55, -tail - radius, 0);
    shape.quadraticCurveTo(-tail * .4, -radius * .55, 0, -radius);
    for (let i = random.int(0, 3), far = radius * 1.4; i > 0; i--)
    {
        far += radius * random.float(.5, 1.6);
        circle(shape, far, random.float(-.5, .5) * radius, radius * random.float(.12, .34));
    }
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(Math.atan2(vy, vx));
    ctx.fillStyle = color.base;
    ctx.fill(shape);
    ctx.restore();
}

function circle(path: Path2D, x: number, y: number, radius: number) {
    path.moveTo(x + radius, y);
    path.arc(x, y, radius, 0, TURN);
}

/** Round, but never quite. */
function pool(path: Path2D, x: number, y: number, radius: number, random: Random) {
    const count = 14, points = Array.from({ length: count }, (_, i) => {
        const at = i / count * TURN, far = radius * random.float(.82, 1.18);
        return [x + Math.cos(at) * far, y + Math.sin(at) * far] as const;
    });
    smooth(path, points);
}

/** Wide at the pool, thin in the middle. */
function arm(path: Path2D, x: number, y: number, angle: number, reach: number, wide: number, narrow: number) {
    const cos = Math.cos(angle), sin = Math.sin(angle);
    const at = (along: number, side: number) => [x + cos * along - sin * side, y + sin * along + cos * side] as const;
    path.moveTo(...at(reach * .2, -wide * 1.6));
    path.quadraticCurveTo(...at(reach * .55, -narrow * .7), ...at(reach, -narrow));
    path.lineTo(...at(reach, narrow));
    path.quadraticCurveTo(...at(reach * .55, narrow * .7), ...at(reach * .2, wide * 1.6));
    path.closePath();
}

/** A closed curve that passes between the points. */
export function smooth(path: Path2D | CanvasRenderingContext2D, points: readonly (readonly [x: number, y: number])[]) {
    const last = points[points.length - 1], [first] = points;
    path.moveTo((last[0] + first[0]) / 2, (last[1] + first[1]) / 2);
    points.forEach(([x, y], i) => {
        const [nx, ny] = points[(i + 1) % points.length];
        path.quadraticCurveTo(x, y, (x + nx) / 2, (y + ny) / 2);
    });
    path.closePath();
}
