import "@splasher/menu";

document.querySelector("[page=lobby]").members = [{ id: "a", name: "Henry", host: true }, { id: "b", name: "Pink", host: false }];
document.querySelector("[page=end]").standings = [
    { id: "a", name: "Henry", color: "#3d8bff", deep: "#173f92", spilled: .062, splashes: 7, me: true },
    { id: "b", name: "Pink", color: "#ff5c93", deep: "#8f1c4c", spilled: .11, splashes: 1, me: false },
    { id: "c", name: "Mint", color: "#1fd1a1", deep: "#08614b", spilled: .18, splashes: 4, me: false },
];
