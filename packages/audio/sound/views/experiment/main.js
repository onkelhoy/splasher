import "@papit/button";
import { Sound } from "@splasher/sound";

// press one to hear it
window.onload = () => {
    const sound = new Sound(), main = document.querySelector("main");
    const button = (text, color, onclick) => main.append(Object.assign(document.createElement("pap-button"), { textContent: text, color, onclick }));
    for (const song of ["lobby", "game"]) button(`music: ${song}`, "secondary", () => sound.music(song));
    for (const effect of ["squirt", "splat", "burst", "jump", "land", "spawn", "fizz", "button", "count", "go", "over"]) button(effect, "primary", () => sound.play(effect));
};
