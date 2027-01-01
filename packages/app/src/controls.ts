import "@papit/joystick";
import type { Camera, GameEngine } from "@papit/game-engine";
import type { Joystick } from "@papit/joystick";
import type { Blob } from "@splasher/blob";
import { clear } from "@splasher/terrain";

const SEES = 900;
const BUTTONS = {
    shoot: `<path d="M12 3c4 5 6 7.600 6 11a6 6 0 0 1-12 0c0-3.400 2-6 6-11z"/>`,
    jump: `<path d="M12 20V5M5 12l7-7 7 7"/>`,
};

/** Keys and mouse, or thumbs: a joystick, and buttons to jump and to squirt at whoever is closest. */
export class Controls {
    private readonly pad = document.createElement("pap-joystick") as Joystick;
    private readonly mouse = { x: 0, y: 0, down: false };
    private readonly pressed = { shoot: false, jump: false };
    private touch = matchMedia("(pointer: coarse)").matches;
    private on = false;
    private facing = 1;

    constructor(private readonly engine: GameEngine) {
        const { canvas } = engine, { pad, mouse } = this;
        pad.className = "touch";
        pad.hidden = true;
        for (const [name, icon] of Object.entries(BUTTONS))
        {
            const button = document.createElement("pap-joystick-button"), which = name as keyof typeof BUTTONS;
            button.setAttribute("name", name);
            button.setAttribute("aria-label", name);
            button.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true">${icon}</svg>`;
            button.addEventListener("press", () => { this.pressed[which] = true; });
            button.addEventListener("release", () => { this.pressed[which] = false; });
            pad.append(button);
        }
        canvas.after(pad);

        window.addEventListener("pointermove", event => this.point(event));
        window.addEventListener("pointerdown", event => {
            if (event.pointerType === "touch") { this.touch = true; this.show(this.on); return; }
            this.touch = false;
            this.show(this.on);
            this.point(event);
            mouse.down = event.button === 0 && event.composedPath().includes(canvas);
        });
        window.addEventListener("pointerup", () => { mouse.down = false; });
        window.addEventListener("blur", () => { mouse.down = false; });
        canvas.addEventListener("contextmenu", event => event.preventDefault());
        // no zoom by tapping twice
        for (const type of ["gesturestart", "dblclick"]) document.addEventListener(type, event => { if (this.on) event.preventDefault(); });
    }

    private point({ clientX, clientY, pointerType }: PointerEvent) {
        if (pointerType === "touch") return;
        this.mouse.x = clientX;
        this.mouse.y = clientY;
    }

    show(on: boolean) {
        this.on = on;
        this.pad.hidden = !on || !this.touch;
        // lower on a tall screen, where the thumbs are
        const tall = innerHeight > innerWidth;
        if (on) this.pad.layout = { stick: { x: tall ? 24 : 14, y: tall ? 82 : 72 }, shoot: { x: tall ? 80 : 90, y: tall ? 76 : 66 }, jump: { x: tall ? 56 : 77, y: tall ? 86 : 82 } };
        if (!on) this.mouse.down = this.pressed.shoot = this.pressed.jump = false;
    }

    /** Every frame: what the player wants becomes what the blob wants. */
    drive(blob: Blob, others: readonly Blob[], camera: Camera, dt: number) {
        const { intent } = blob, { keyboard } = this.engine.input, { pad, pressed, mouse } = this;
        const key = (...names: string[]) => names.some(name => keyboard.key(name)?.pressed);

        const walk = (key("d", "arrowright") ? 1 : 0) - (key("a", "arrowleft") ? 1 : 0);
        intent.move = walk || (Math.abs(pad.x) > .2 ? Math.max(-1, Math.min(1, pad.x * 1.35)) : 0);
        intent.jump = key("w", "arrowup", " ") || pressed.jump;
        intent.drop = key("s", "arrowdown") || pad.y > .68;
        intent.shoot = mouse.down || pressed.shoot;
        if (intent.move) this.facing = Math.sign(intent.move);

        if (!this.touch)
        {
            const box = this.engine.canvas.getBoundingClientRect(), scale = this.engine.width / box.width / camera.zoom;
            intent.aim = Math.atan2(camera.position.y + (mouse.y - box.top - box.height / 2) * scale - blob.y, camera.position.x + (mouse.x - box.left - box.width / 2) * scale - blob.x);
            return;
        }
        const target = this.closest(blob, others), goal = target ? Math.atan2(target.y - blob.y, target.x - blob.x) : this.facing > 0 ? 0 : Math.PI;
        const turn = Math.atan2(Math.sin(goal - intent.aim), Math.cos(goal - intent.aim));
        intent.aim += turn * Math.min(1, dt * 16);
    }

    private closest(blob: Blob, others: readonly Blob[]) {
        let best: Blob | null = null, near = SEES;
        for (const other of others)
        {
            const far = Math.hypot(other.x - blob.x, other.y - blob.y);
            if (other === blob || !other.alive || far >= near || !clear(blob.body, other.body)) continue;
            best = other;
            near = far;
        }
        return best;
    }
}
