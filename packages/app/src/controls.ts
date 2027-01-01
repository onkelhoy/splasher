import "@papit/joystick";
import type { Camera, GameEngine } from "@papit/game-engine";
import type { Joystick } from "@papit/joystick";
import type { Blob } from "@splasher/blob";

/** how far the aiming thumb moves before it shoots */
const AIMS = .28;
const JUMPS = -.62;
const DROPS = .7;

/** Keys and mouse, or two thumbs: the left one walks, the right one aims and shoots wherever you put it down. */
export class Controls {
    private readonly walk = this.stick("walk");
    private readonly aim = this.stick("aim");
    private readonly mouse = { x: 0, y: 0, down: false };
    private jumping = false;
    private touch = matchMedia("(pointer: coarse)").matches;
    private on = false;

    constructor(private readonly engine: GameEngine) {
        const { canvas } = engine, { mouse, walk, aim } = this, jump = document.createElement("pap-joystick-button");
        jump.setAttribute("name", "jump");
        jump.setAttribute("aria-label", "jump");
        jump.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 20V5M5 12l7-7 7 7"/></svg>`;
        jump.addEventListener("press", () => { this.jumping = true; });
        jump.addEventListener("release", () => { this.jumping = false; });
        aim.append(jump);
        canvas.after(walk, aim);

        window.addEventListener("pointermove", event => this.point(event));
        window.addEventListener("pointerdown", event => {
            this.touch = event.pointerType === "touch";
            this.show(this.on);
            if (this.touch) return;
            this.point(event);
            mouse.down = event.button === 0 && event.composedPath().includes(canvas);
        });
        window.addEventListener("pointerup", () => { mouse.down = false; });
        window.addEventListener("blur", () => { mouse.down = false; });
        canvas.addEventListener("contextmenu", event => event.preventDefault());
        // no zoom by tapping twice
        for (const type of ["gesturestart", "dblclick"]) document.addEventListener(type, event => { if (this.on) event.preventDefault(); });
    }

    /** Floats: it's where the thumb comes down and is dragged along. Only there while it's held, see `style.css`. */
    private stick(name: string) {
        const stick = document.createElement("pap-joystick") as Joystick;
        let finger: number | null = null;
        stick.className = `touch ${name}`;
        stick.hidden = true;
        stick.addEventListener("pointerdown", event => {
            if (finger !== null || (event.target as Element).closest("pap-joystick-button")) return;
            finger = event.pointerId;
            stick.toggleAttribute("held", true);
        });
        for (const type of ["pointerup", "pointercancel", "lostpointercapture"] as const) stick.addEventListener(type, event => {
            if (event.pointerId !== finger) return;
            finger = null;
            stick.removeAttribute("held");
        });
        return stick;
    }

    private point({ clientX, clientY, pointerType }: PointerEvent) {
        if (pointerType === "touch") return;
        this.mouse.x = clientX;
        this.mouse.y = clientY;
    }

    show(on: boolean) {
        this.on = on;
        this.walk.hidden = this.aim.hidden = !on || !this.touch;
        if (!on) this.mouse.down = this.jumping = false;
    }

    /** Every frame: what the player wants becomes what the blob wants. */
    drive({ intent, x, y }: Blob, camera: Camera) {
        const { keyboard } = this.engine.input, { walk, aim, mouse } = this;
        const key = (...names: string[]) => names.some(name => keyboard.key(name)?.pressed);

        intent.move = (key("d", "arrowright") ? 1 : 0) - (key("a", "arrowleft") ? 1 : 0) || (Math.abs(walk.x) > .2 ? Math.max(-1, Math.min(1, walk.x * 1.35)) : 0);
        intent.jump = key("w", "arrowup", " ") || this.jumping || walk.y < JUMPS;
        intent.drop = key("s", "arrowdown") || walk.y > DROPS;

        if (this.touch)
        {
            intent.shoot = aim.strength > AIMS;
            if (intent.shoot) intent.aim = Math.atan2(aim.y, aim.x);
            // look where you walk when you don't aim
            else if (intent.move) intent.aim = intent.move > 0 ? 0 : Math.PI;
            return;
        }
        const box = this.engine.canvas.getBoundingClientRect(), scale = this.engine.width / box.width / camera.zoom;
        intent.shoot = mouse.down;
        intent.aim = Math.atan2(camera.position.y + (mouse.y - box.top - box.height / 2) * scale - y, camera.position.x + (mouse.x - box.left - box.width / 2) * scale - x);
    }
}
