import { Camera, follow, type GameEngine } from "@papit/game-engine";
import { HEIGHT, WIDTH } from "@splasher/terrain";

const MIDDLE = { x: WIDTH / 2, y: HEIGHT / 2 };
/** canvas pixels you see around your blob, on a screen of any shape */
const SEEN = 1240 * 700;
const MARGIN = 30;
/** room for the clock */
const TOP = 70;

/** The camera: with a blob, or back to look at the whole painting. */
export class View {
    readonly camera: Camera;
    private readonly target = { position: { x: MIDDLE.x, y: MIDDLE.y } };
    private mode: "play" | "behind" | "watch" | "painting" = "behind";

    constructor(private readonly engine: GameEngine) {
        this.camera = engine.defaultLayer.camera = new Camera({ controllers: [follow(this.target, { ease: .11 }), { update: (camera, dt) => this.zoom(camera, dt) }] });
    }

    /** Close, a bit ahead of where the blob aims. */
    follow(x: number, y: number, aim: number) {
        this.mode = "play";
        this.camera.bounds = { x: -MARGIN, y: -TOP, width: WIDTH + MARGIN * 2, height: HEIGHT + MARGIN + TOP };
        this.target.position.x = x + Math.cos(aim) * 110;
        this.target.position.y = y - 30 + Math.sin(aim) * 80;
    }

    /** Behind the menu. */
    behind() { this.mode = "behind"; this.camera.bounds = undefined; }

    /** All of it, when you're out. */
    watch() { this.mode = "watch"; this.camera.bounds = undefined; }

    /** All of it, next to the score. */
    painting() { this.mode = "painting"; this.camera.bounds = undefined; }

    private zoom(camera: Camera, dt: number) {
        const { width, height } = this.engine, goal = this.goal(width, height);
        camera.zoom += (goal - camera.zoom) * (1 - Math.exp(-dt * (this.mode === "painting" ? 2.6 : 4)));
        camera.clamp();
    }

    private goal(width: number, height: number) {
        const { position } = this.target;
        if (this.mode === "play") return Math.sqrt(width * height / SEEN);
        Object.assign(position, MIDDLE);
        if (this.mode === "behind") return Math.max(width / WIDTH, height / HEIGHT) * 1.02;

        if (this.mode === "watch") return Math.min(width / WIDTH, height / HEIGHT);

        // the card takes the right side, or the bottom when the screen is tall
        const wide = width > height * 1.1, card = wide ? 440 * this.density : 0, free = wide ? width - card : width;
        const zoom = Math.min(free / (WIDTH + 190), (wide ? height : height * .42) / (HEIGHT + 190));
        if (wide) position.x += card / 2 / zoom;
        else position.y += height * .27 / zoom;
        return zoom;
    }

    private get density() { return this.engine.width / (this.engine.canvas.getBoundingClientRect().width || 1); }

    /** Less the further away it is. */
    shake(x: number, y: number, seconds: number, size: number) {
        const near = this.near(x, y);
        if (near > .1) this.camera.shake(seconds, size * near * this.density);
    }

    /** 1 in the middle of the screen, 0 far outside. */
    near(x: number, y: number) { return Math.max(0, 1 - Math.hypot(x - this.camera.position.x, y - this.camera.position.y) / 1500); }
}
