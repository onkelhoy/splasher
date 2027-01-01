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
 * A comic splash: a wobbly pool, arms with a bulb at the end, and loose drops past them.
 * It's shaded like thick wet paint, with the light from the top left. Every outline goes the same way round,
 * so the overlaps fill instead of leaving holes.
 */
export function drawSplat(ctx: CanvasRenderingContext2D, color: Color, random: Random, { x, y, radius, angle = 0, push = 0 }: SplatOptions) {
    const shape = new Path2D(), shine = new Path2D();
    pool(shape, x, y, radius * .62, random);

    const arms = random.int(8, 13);
    for (let i = 0; i < arms; i++)
    {
        const direction = (i + random.float(-.35, .35)) / arms * TURN;
        const along = Math.max(0, Math.cos(direction - angle));
        const reach = radius * random.float(.62, 1.15) * (1 - push * .35 + along * push * 1.3);
        const bulb = radius * random.float(.05, .13) * (1 + along * push * .4);
        arm(shape, x, y, direction, reach, radius * random.float(.1, .2), bulb * .55);
        const bx = x + Math.cos(direction) * reach, by = y + Math.sin(direction) * reach;
        circle(shape, bx, by, bulb);
        if (bulb > 5) circle(shine, bx - bulb * .32, by - bulb * .36, bulb * .26);

        for (let drops = random.int(0, 3), far = reach; drops > 0; drops--)
        {
            far += radius * random.float(.12, .34);
            const off = direction + random.float(-.09, .09), size = bulb * random.float(.25, .75);
            circle(shape, x + Math.cos(off) * far, y + Math.sin(off) * far, size);
        }
    }

    const edge = Math.max(1.5, radius * .035);
    ctx.save();
    ctx.translate(edge * .6, edge);
    ctx.fillStyle = color.dark;
    ctx.fill(shape);
    ctx.restore();
    ctx.fillStyle = color.base;
    ctx.fill(shape);

    // marbled, the paint didn't mix all the way
    ctx.save();
    ctx.clip(shape);
    for (let i = 0; i < 6; i++)
    {
        const at = random.float(0, TURN), far = radius * random.float(.1, .6), size = radius * random.float(.12, .34);
        ctx.globalAlpha = random.float(.18, .42);
        ctx.fillStyle = i % 2 ? color.light : color.dark;
        ctx.beginPath();
        ctx.ellipse(x + Math.cos(at) * far, y + Math.sin(at) * far, size * 1.7, size * .5, at + random.float(.8, 1.6), 0, TURN);
        ctx.fill();
    }
    ctx.restore();

    ctx.fillStyle = color.light;
    ctx.fill(shine);
    ctx.strokeStyle = "#ffffffb8";
    ctx.lineCap = "round";
    ctx.lineWidth = Math.max(2, radius * .055);
    ctx.beginPath();
    ctx.arc(x, y, radius * .42, Math.PI * 1.08, Math.PI * 1.38);
    ctx.moveTo(x + Math.cos(Math.PI * 1.5) * radius * .42, y + Math.sin(Math.PI * 1.5) * radius * .42);
    ctx.arc(x, y, radius * .42, Math.PI * 1.5, Math.PI * 1.53);
    ctx.stroke();
}

/** One flying drop that hit the canvas: round when it came slowly, a streak when it was fast. */
export function drawDrop(ctx: CanvasRenderingContext2D, color: Color, random: Random, x: number, y: number, radius: number, vx: number, vy: number) {
    const angle = Math.atan2(vy, vx), stretch = 1 + Math.min(1.8, Math.hypot(vx, vy) / 620) * random.float(.5, 1);
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle);
    const shape = new Path2D();
    shape.ellipse(0, 0, radius * stretch, radius / Math.sqrt(stretch), 0, 0, TURN);
    for (let i = random.int(0, 4), far = radius * stretch; i > 0; i--)
    {
        far += radius * random.float(.5, 1.3);
        circle(shape, far, random.float(-.5, .5) * radius, radius * random.float(.12, .38));
    }
    ctx.fillStyle = color.dark;
    ctx.translate(radius * .08, radius * .1);
    ctx.fill(shape);
    ctx.translate(radius * -.08, radius * -.1);
    ctx.fillStyle = random.chance(.18) ? color.light : color.base;
    ctx.fill(shape);
    ctx.restore();
    if (radius < 5) return;
    ctx.fillStyle = "#ffffff9c";
    ctx.beginPath();
    ctx.arc(x - radius * .3, y - radius * .32, radius * .2, 0, TURN);
    ctx.fill();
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
