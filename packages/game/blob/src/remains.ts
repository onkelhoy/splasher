import { GameObject, type Layer2D } from "@papit/game-engine";
import { Random } from "@papit/random";
import { Box, Circle, Polygon, RigidBody, World } from "@papit/rigidbody";
import { COLORS, smooth, type Paint } from "@splasher/paint";
import { PLATFORMS, platformAt } from "@splasher/terrain";

import { RADIUS } from "./blob";

/** canvas pixels in one unit of the physics, which likes things around a metre big */
const SCALE = 50;
const LASTS = 3.4;

type Kind = "eye" | "jelly" | "squirter";
type Piece = { body: RigidBody; kind: Kind; color: number; radius: number; left: number; points: [number, number][]; x: number; y: number };

/** What's left when a blob bursts: eyes, lumps and its squirter, tumbling down and smearing paint. */
export class Remains extends GameObject {
    private readonly world = new World({ dimensions: 2, gravity: { x: 0, y: 34 } });
    private pieces: Piece[] = [];

    constructor(private readonly paint: Paint) {
        super();
        for (const { x, y, width, height } of PLATFORMS)
            this.world.add(new RigidBody({ shape: new Box(width / SCALE, height / SCALE), position: { x: (x + width / 2) / SCALE, y: (y + height / 2) / SCALE }, friction: .6 }));
    }

    clean() {
        for (const { body } of this.pieces) this.world.remove(body);
        this.pieces = [];
    }

    burst(x: number, y: number, vx: number, vy: number, color: number, seed: number | string) {
        const random = new Random(seed), kinds: Kind[] = ["eye", "eye", "squirter", "jelly", "jelly", "jelly", "jelly", "jelly"];
        for (const kind of kinds)
        {
            const radius = kind === "eye" ? 11 : kind === "squirter" ? 15 : random.float(9, 17), at = random.float(0, Math.PI * 2);
            const points = Array.from({ length: 7 }, (_, i): [number, number] => {
                const angle = i / 7 * Math.PI * 2, far = radius * random.float(.8, 1.15);
                return [Math.cos(angle) * far, Math.sin(angle) * far];
            });
            const shape = kind === "eye" ? new Circle(radius / SCALE) : kind === "squirter" ? new Box(.72, .3) : new Polygon(points.map(([px, py]) => ({ x: px / SCALE, y: py / SCALE })));
            const body = this.world.add(new RigidBody({
                shape, mass: 1, friction: .7, restitution: kind === "jelly" ? .25 : .62,
                position: { x: (x + Math.cos(at) * RADIUS * .5) / SCALE, y: (y + Math.sin(at) * RADIUS * .5) / SCALE },
                velocity: { x: vx / SCALE * .5 + Math.cos(at) * random.float(3, 11), y: vy / SCALE * .4 + Math.sin(at) * random.float(3, 9) - 6 },
                angularVelocity: { x: 0, y: 0, z: random.float(-14, 14) },
            }));
            this.pieces.push({ body, kind, color, radius, points, left: LASTS + random.float(-.5, .5), x, y });
        }
    }

    update(dt: number) {
        if (!this.pieces.length) return;
        this.world.update(dt);
        for (const piece of this.pieces)
        {
            piece.left -= dt;
            const x = piece.body.position.x * SCALE, y = piece.body.position.y * SCALE;
            // wet side down: it leaves a smear where it slides
            if (piece.kind === "jelly" && Math.hypot(x - piece.x, y - piece.y) > 5)
            {
                const wet = platformAt(x, y + piece.radius + 4) && platformAt(piece.x, piece.y + piece.radius + 6);
                if (wet) this.paint.smear(piece.color, piece.x, piece.y + piece.radius, x, y + piece.radius, piece.radius * .8);
                piece.x = x;
                piece.y = y;
            }
            if (piece.left <= 0) this.world.remove(piece.body);
        }
        this.pieces = this.pieces.filter(({ left }) => left > 0);
    }

    render({ ctx }: Layer2D) {
        for (const { body, kind, color, radius, points, left } of this.pieces)
        {
            const { base, light, dark, deep } = COLORS[color], { x, y, z, w } = body.rotation as unknown as { x: number; y: number; z: number; w: number };
            const turn = Math.atan2(2 * (w * z + x * y), 1 - 2 * (y * y + z * z)), size = Math.min(1, left * 2.5);
            ctx.save();
            ctx.translate(body.position.x * SCALE, body.position.y * SCALE);
            ctx.rotate(turn);
            ctx.scale(size, size);
            ctx.lineWidth = 3;
            ctx.strokeStyle = deep;
            ctx.beginPath();
            if (kind === "squirter")
            {
                ctx.fillStyle = "#fff";
                ctx.roundRect(-18, -7, 36, 14, 6);
                ctx.fill();
                ctx.stroke();
                ctx.fillStyle = light;
                ctx.fillRect(-8, -5, 12, 10);
            }
            else if (kind === "eye")
            {
                ctx.fillStyle = "#fff";
                ctx.arc(0, 0, radius, 0, Math.PI * 2);
                ctx.fill();
                ctx.stroke();
                ctx.fillStyle = deep;
                ctx.beginPath();
                ctx.arc(radius * .36, 0, radius * .46, 0, Math.PI * 2);
                ctx.fill();
            }
            else
            {
                smooth(ctx, points);
                ctx.fillStyle = base;
                ctx.fill();
                ctx.strokeStyle = dark;
                ctx.stroke();
                ctx.fillStyle = "#ffffff90";
                ctx.beginPath();
                ctx.arc(-radius * .3, -radius * .35, radius * .2, 0, Math.PI * 2);
                ctx.fill();
            }
            ctx.restore();
        }
    }
}
