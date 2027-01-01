import "@splasher/hud";

const hud = document.querySelector("game-hud");
hud.shares = [{ color: "#3d8bff", part: .12 }, { color: "#ff5c93", part: .21 }, { color: "#1fd1a1", part: .08 }];
hud.addEventListener("mute", () => { hud.muted = !hud.muted; });
