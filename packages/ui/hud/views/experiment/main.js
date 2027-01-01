import "@splasher/hud";

const hud = document.querySelector("game-hud");
hud.players = [{ id: "a", name: "Henry", color: "#3d8bff", lives: 1, me: true }, { id: "b", name: "Pink", color: "#ff5c93", lives: 2 }, { id: "c", name: "Mint", color: "#1fd1a1", lives: 0 }];
hud.addEventListener("mute", () => { hud.muted = !hud.muted; });
