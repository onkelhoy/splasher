import { rayBox } from "@papit/box-intersection";

import type { Mover, Platform, Touching } from "./types";

/** The whole map is the canvas, 16:9 so the finished painting fits a screen. */
export const WIDTH = 2560;
export const HEIGHT = 1440;

const OUTSIDE = 400;
const solid = (x: number, y: number, width: number, height: number): Platform => ({ x, y, width, height, thin: false });
const thin = (x: number, y: number, width: number): Platform => ({ x, y, width, height: 26, thin: true });
/** The same on the other side, so no corner is better. */
const both = (platform: Platform): Platform[] => [platform, { ...platform, x: WIDTH - platform.x - platform.width }];

export const PLATFORMS: readonly Platform[] = [
    solid(-OUTSIDE, 1340, WIDTH + OUTSIDE * 2, OUTSIDE),
    solid(-OUTSIDE, -OUTSIDE, OUTSIDE, HEIGHT + OUTSIDE * 2),
    solid(WIDTH, -OUTSIDE, OUTSIDE, HEIGHT + OUTSIDE * 2),
    solid(-OUTSIDE, -OUTSIDE, WIDTH + OUTSIDE * 2, OUTSIDE),

    ...both(solid(-30, 1190, 230, 200)),
    solid(1160, 1160, 240, 230),
    solid(1110, 790, 340, 76),

    ...both(thin(430, 1160, 360)),
    ...both(thin(130, 990, 270)),
    ...both(thin(760, 980, 300)),
    ...both(thin(420, 800, 330)),
    ...both(thin(90, 620, 290)),
    ...both(thin(800, 610, 270)),
    ...both(thin(470, 440, 320)),
    thin(1040, 430, 480),
    ...both(thin(150, 270, 240)),
    ...both(thin(860, 250, 230)),
];

/** Where blobs come in, all standing on something. */
export const SPAWNS: readonly { x: number; y: number }[] = [
    { x: 265, y: 900 }, { x: WIDTH - 265, y: 900 },
    { x: 610, y: 1060 }, { x: WIDTH - 610, y: 1060 },
    { x: 1280, y: 340 }, { x: 1280, y: 1070 },
    { x: 630, y: 350 }, { x: WIDTH - 630, y: 350 },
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
