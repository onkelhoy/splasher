import { Camera, GameEngine } from "@papit/game-engine";
import { HEIGHT, Paper, Platforms, WIDTH } from "@splasher/terrain";
import { COLORS, Droplets, Paint } from "@splasher/paint";

// click to splash
window.onload = () => {
    const engine = new GameEngine({ name: "main", query: "canvas" });
    const paint = new Paint(), droplets = new Droplets(paint);
    for (const object of [new Paper(), paint, new Platforms(), droplets]) engine.add(object);
    const camera = engine.defaultLayer.camera = new Camera({ controllers: [{
        update(camera) {
            camera.position.x = WIDTH / 2;
            camera.position.y = HEIGHT / 2;
            camera.zoom = Math.min(camera.width / WIDTH, camera.height / HEIGHT);
        },
    }] });

    let count = 0;
    const splash = (x, y, color) => {
        const seed = `splash-${count++}`, angle = -Math.PI / 2;
        paint.splat(color, seed, { x, y, radius: 120, angle, push: .4 });
        droplets.burst({ x, y, color, count: 40, speed: 900, seed });
        camera.shake(.2, 8);
    };
    engine.canvas.addEventListener("pointerdown", event => {
        const box = engine.canvas.getBoundingClientRect(), scale = engine.width / box.width / camera.zoom;
        splash(WIDTH / 2 + (event.clientX - box.left - box.width / 2) * scale, HEIGHT / 2 + (event.clientY - box.top - box.height / 2) * scale, count % COLORS.length);
    });
    COLORS.forEach((_, i) => splash(360 + i * 370, 380 + (i % 2) * 420, i));
    engine.start();
};
