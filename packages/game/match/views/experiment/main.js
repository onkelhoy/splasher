import { Camera, GameEngine } from "@papit/game-engine";
import { Match } from "@splasher/match";
import { COLORS, Paint } from "@splasher/paint";
import { HEIGHT, Paper, Platforms, WIDTH } from "@splasher/terrain";

// six bots paint a canvas, again and again
window.onload = () => {
    const engine = new GameEngine({ name: "main", query: "canvas" });
    const paint = new Paint(), platforms = new Platforms();
    engine.add(new Paper());
    engine.add(paint);
    engine.add(platforms);
    engine.defaultLayer.camera = new Camera({ controllers: [{
        update(camera) {
            camera.position.x = WIDTH / 2;
            camera.position.y = HEIGHT / 2;
            camera.zoom = Math.min(camera.width / WIDTH, camera.height / HEIGHT);
        },
    }] });

    let match, round = 0;
    const play = () => {
        if (match) engine.remove(match);
        paint.clean();
        const contestants = COLORS.map(({ name }, color) => ({ id: name, name, color, bot: true }));
        match = window.match = engine.add(new Match({ contestants, me: null, mine: () => true, lives: 9, seconds: 60, seed: `bots-${round++}`, onover: () => setTimeout(play, 4000) }, paint));
    };
    play();
    engine.start();
};
