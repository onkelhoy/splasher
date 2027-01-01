import { rayBox } from "@papit/box-intersection";

import type { Mover, Platform, Touching } from "./types";

/** The whole map is the canvas, 16:9 so the finished painting fits a screen. */
export const WIDTH = 1920;
export const HEIGHT = 1080;

/** how much of the walls, floor and ceiling is on the canvas, they go on outside it */
const EDGE = 44;
const OUTSIDE = 3000;
const solid = (x: number, y: number, width: number, height: number): Platform => ({ x, y, width, height, thin: false });
const thin = (x: number, y: number, width: number): Platform => ({ x, y, width, height: 22, thin: true });
/** The same on the other side, so no corner is better. */
const both = (platform: Platform): Platform[] => [platform, { ...platform, x: WIDTH - platform.x - platform.width }];

export const PLATFORMS: readonly Platform[] = [
    solid(-OUTSIDE, HEIGHT - 60, WIDTH + OUTSIDE * 2, OUTSIDE),
    solid(-OUTSIDE, -OUTSIDE, WIDTH + OUTSIDE * 2, OUTSIDE + EDGE),
    ...both(solid(-OUTSIDE, 0, OUTSIDE + EDGE, HEIGHT)),

    solid(860, 880, 200, 160),
    solid(840, 640, 240, 54),

    ...both(thin(250, 850, 300)),
    ...both(thin(30, 690, 210)),
    ...both(thin(500, 690, 220)),
    ...both(thin(270, 510, 270)),
    ...both(thin(30, 350, 190)),
    thin(710, 430, 500),
    ...both(thin(430, 250, 250)),
];

/** Where blobs come in, all standing on something. */
export const SPAWNS: readonly { x: number; y: number }[] = [
    { x: 400, y: 770 }, { x: WIDTH - 400, y: 770 },
    { x: 140, y: 610 }, { x: WIDTH - 140, y: 610 },
    { x: 555, y: 170 }, { x: WIDTH - 555, y: 170 },
    { x: 960, y: 350 }, { x: 960, y: 800 },
];

const inside = (platform: Platform, x: number, y: number) => x > platform.x && x < platform.x + platform.width && y > platform.y && y < platform.y + platform.height;

/** The platform at this point. */
export const platformAt = (x: number, y: number, thinToo = true) => PLATFORMS.find(platform => (thinToo || !platform.thin) && inside(platform, x, y)) ?? null;

/** Whether nothing solid is between the two, thin platforms don't stop a shot. */
export function clear(from: { x: number; y: number }, to: { x: number; y: number }) {
    const direction = { x: to.x - from.x, y: to.y - from.y };
    return !PLATFORMS.some(platform => {
        if (platform.thin) return false;
        const hit = rayBox(from, direction, platform);
        return hit && hit.t <= 1;
    });
}

/** Moves it by its velocity, and stops it at what it runs into. `drop` falls through thin platforms. */
export function walk(mover: Mover, dt: number, drop = false): Touching {
    const touching: Touching = { ground: null, wall: 0, landed: 0 };
    const { halfWidth, halfHeight } = mover;

    mover.x += mover.vx * dt;
    for (const platform of PLATFORMS)
    {
        if (platform.thin || !overlaps(mover, platform)) continue;
        const left = mover.x < platform.x + platform.width / 2;
        mover.x = left ? platform.x - halfWidth : platform.x + platform.width + halfWidth;
        mover.vx = 0;
        touching.wall = left ? 1 : -1;
    }

    const feet = mover.y + halfHeight;
    mover.y += mover.vy * dt;
    for (const platform of PLATFORMS)
    {
        if (!overlaps(mover, platform)) continue;
        if (platform.thin && (drop || mover.vy < 0 || feet > platform.y + 2)) continue;
        if (platform.thin || mover.y < platform.y + platform.height / 2)
        {
            mover.y = platform.y - halfHeight;
            touching.ground = platform;
            touching.landed = Math.max(0, mover.vy);
        }
        else mover.y = platform.y + platform.height + halfHeight;
        mover.vy = 0;
    }
    return touching;
}

const overlaps = ({ x, y, halfWidth, halfHeight }: Mover, platform: Platform) =>
    x + halfWidth > platform.x && x - halfWidth < platform.x + platform.width && y + halfHeight > platform.y && y - halfHeight < platform.y + platform.height;
