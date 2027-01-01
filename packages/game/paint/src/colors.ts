import type { Color } from "./types";

/** 90s, bright but soft. Apart enough that you always know whose paint it is. */
export const COLORS: readonly Color[] = [
    { name: "Blue", base: "#3d8bff", light: "#8cc2ff", dark: "#2367dd", deep: "#173f92", pale: "#dbeaff" },
    { name: "Pink", base: "#ff5c93", light: "#ffa6c6", dark: "#e03373", deep: "#8f1c4c", pale: "#ffe0ea" },
    { name: "Mint", base: "#1fd1a1", light: "#8aefd0", dark: "#0ea981", deep: "#08614b", pale: "#d6f8ee" },
    { name: "Sun", base: "#ffc526", light: "#ffe488", dark: "#eda305", deep: "#875a00", pale: "#fff3cd" },
    { name: "Grape", base: "#9a66ff", light: "#c8abff", dark: "#7740e0", deep: "#452090", pale: "#ebe0ff" },
    { name: "Tangerine", base: "#ff7f3a", light: "#ffb78c", dark: "#e25d15", deep: "#8a3406", pale: "#ffe6d8" },
];

const rgb = (hex: string) => [1, 3, 5].map(at => parseInt(hex.slice(at, at + 2), 16));
const TONES = COLORS.flatMap((color, index) => [color.base, color.light, color.dark].map(tone => [index, ...rgb(tone)]));

/** The colour closest to this pixel, as an index in `COLORS`. */
export function nearest(r: number, g: number, b: number) {
    let best = 0, closest = Infinity;
    for (const [index, tr, tg, tb] of TONES)
    {
        const distance = (r - tr) ** 2 + (g - tg) ** 2 + (b - tb) ** 2;
        if (distance < closest) { closest = distance; best = index; }
    }
    return best;
}
