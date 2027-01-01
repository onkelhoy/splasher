import { Camera, GameEngine } from "@papit/game-engine";
import { HEIGHT, Paper, Platforms, WIDTH } from "@splasher/terrain";

window.onload = () => {
    const engine = new GameEngine({ name: "main", query: "canvas" });
    engine.add(new Paper());
    engine.add(new Platforms());
    engine.defaultLayer.camera = new Camera({ controllers: [{
        update(camera) {
            camera.position.x = WIDTH / 2;
            camera.position.y = HEIGHT / 2;
            camera.zoom = Math.min(camera.width / WIDTH, camera.height / HEIGHT);
        },
    }] });
    engine.start();
};
