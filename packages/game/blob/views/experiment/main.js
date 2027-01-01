import { Camera, GameEngine } from "@papit/game-engine";
import { Blob, Remains } from "@splasher/blob";
import { COLORS, Droplets, Paint } from "@splasher/paint";
import { Paper, Platforms } from "@splasher/terrain";

// A and D walk, W jumps, click one to wound it until it bursts
window.onload = () => {
    const engine = new GameEngine({ name: "main", query: "canvas" });
    const paint = new Paint(), remains = new Remains(paint), droplets = new Droplets(paint);
    const blobs = COLORS.map((color, i) => new Blob({ id: color.name, name: color.name, color: i, x: 180 + i * 125, y: 940 }));
    for (const object of [new Paper(), paint, new Platforms(), remains, ...blobs, droplets]) engine.add(object);
    const camera = engine.defaultLayer.camera = new Camera({ controllers: [{
        update(camera) {
            camera.zoom = camera.width / 860;
            camera.position.x = 470;
            // the floor near the top of a tall page, so they're in sight
            camera.position.y = 1020 + (camera.height / 2 - Math.min(camera.height * .8, camera.width * .45)) / camera.zoom;
        },
    }] });

    const { keyboard } = engine.input, at = { x: 470, y: 760 };
    const point = event => {
        const box = engine.canvas.getBoundingClientRect(), scale = engine.width / box.width / camera.zoom;
        at.x = camera.position.x + (event.clientX - box.left - box.width / 2) * scale;
        at.y = camera.position.y + (event.clientY - box.top - box.height / 2) * scale;
    };
    engine.canvas.addEventListener("pointermove", point);
    engine.canvas.addEventListener("pointerdown", event => {
        point(event);
        const blob = blobs.find(({ x, y, alive }) => alive && Math.hypot(x - at.x, y - at.y) < 45);
        if (!blob) return;
        blob.wound(-.6, blob.health - 1);
        const seed = `${blob.id}-${blob.life}-${blob.health}`, { x, y, color } = blob;
        paint.splat(color, seed, { x, y, radius: blob.health ? 60 : 160 });
        droplets.burst({ x, y, color, count: blob.health ? 16 : 70, speed: 900, seed });
        if (blob.health > 0) return;
        blob.alive = false;
        remains.burst(x, y, 0, 0, color, seed);
        setTimeout(() => blob.spawn(x, 940), 1600);
    });
    engine.loop(() => {
        for (const blob of blobs)
        {
            blob.intent.move = (keyboard.key("d")?.pressed ? 1 : 0) - (keyboard.key("a")?.pressed ? 1 : 0);
            blob.intent.jump = !!keyboard.key("w")?.pressed;
            blob.intent.aim = Math.atan2(at.y - blob.y, at.x - blob.x);
        }
    });
};
