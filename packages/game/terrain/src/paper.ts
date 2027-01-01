import { GameObject, type Layer2D } from "@papit/game-engine";

import { HEIGHT, PLATFORMS, WIDTH } from "./level";

const FAR = 3000;

/** The empty canvas. */
export class Paper extends GameObject {
    render({ ctx }: Layer2D) {
        ctx.fillStyle = "#fbfafc";
        ctx.fillRect(-FAR, -FAR, WIDTH + FAR * 2, HEIGHT + FAR * 2);
    }
}

/** One flat grey, multiplied with the paint under it, so platforms stay readable however much lands on them. */
export class Platforms extends GameObject {
    render({ ctx }: Layer2D) {
        ctx.save();
        ctx.globalCompositeOperation = "multiply";
        ctx.fillStyle = "#d3cfdb";
        ctx.beginPath();
        for (const { x, y, width, height, thin } of PLATFORMS) ctx.roundRect(x, y, width, height, thin ? 11 : 16);
        ctx.fill();
        ctx.restore();
    }
}
