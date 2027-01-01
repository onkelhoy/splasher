// npm run sounds [-- --force]: makes the music and effects in asset/audio, out of nothing but sines and noise.
// Files that are there already are kept, so your own are safe. --force makes them all again.
import fs from "node:fs";
import { spawnSync } from "node:child_process";

const RATE = 44100, TURN = Math.PI * 2, OUT = "asset/audio", force = process.argv.includes("--force");

let state = 7;
const noise = () => { state = (Math.imul(state, 1664525) + 1013904223) | 0; return state / 2 ** 31; };
const between = (low, high) => low + (noise() + 1) / 2 * (high - low);
const note = midi => 440 * 2 ** ((midi - 69) / 12);

/** Adds `seconds` of `voice(t, i)` at `at`, round the end for a loop. */
function add(track, at, seconds, voice, pan = 0) {
    const start = Math.round(at * RATE), count = Math.round(seconds * RATE), { length } = track[0];
    for (let i = 0; i < count; i++)
    {
        const to = start + i, value = voice(i / RATE, i);
        if (to >= length && !track.loop) break;
        track[0][to % length] += value * Math.min(1, 1 - pan);
        track[1][to % length] += value * Math.min(1, 1 + pan);
    }
}
const empty = (seconds, loop = false) => Object.assign([new Float64Array(Math.round(seconds * RATE)), new Float64Array(Math.round(seconds * RATE))], { loop });

/** A swept sine with its phase kept whole. */
function sweep(frequency) { let phase = 0; return t => Math.sin(phase += TURN * frequency(t) / RATE); }
/** Noise through a resonant band, `frequency(t)` in Hz. */
function band(frequency, sharp) {
    let low = 0, mid = 0;
    return t => { const f = 2 * Math.sin(Math.PI * Math.min(frequency(t), 9000) / RATE); low += f * mid; mid += f * (noise() - low - mid / sharp); return mid / Math.sqrt(sharp); };
}

/** A small room. Goes round twice, so the tail of a loop is in its beginning. */
function room(track, wet, seconds = 1.6) {
    for (const [side, signal] of track.entries())
    {
        const { length } = signal, out = new Float64Array(length);
        for (const delay of [1557, 1617, 1491, 1422, 1277].map(size => size + side * 23))
        {
            const buffer = new Float64Array(delay), back = 10 ** (-3 * delay / RATE / seconds);
            let damp = 0;
            for (let i = 0; i < length * (track.loop ? 2 : 1); i++)
            {
                const value = buffer[i % delay];
                damp += (value - damp) * .42;
                buffer[i % delay] = signal[i % length] + damp * back;
                if (!track.loop || i >= length) out[i % length] += value;
            }
        }
        for (let i = 0; i < length; i++) signal[i] += out[i] * wet / 5;
    }
    return track;
}

function save(name, make, peak, bitrate) {
    const file = `${OUT}/${name}.mp3`;
    if (fs.existsSync(file) && !force) return console.log("kept ", file);
    const [left, right] = make(), pcm = Buffer.alloc(left.length * 4);
    let most = 0;
    for (let i = 0; i < left.length; i++) most = Math.max(most, Math.abs(left[i]), Math.abs(right[i]));
    for (let i = 0; i < left.length; i++) [left, right].forEach((side, channel) => pcm.writeInt16LE(Math.round(side[i] / most * peak * 32767), i * 4 + channel * 2));
    fs.mkdirSync(file.slice(0, file.lastIndexOf("/")), { recursive: true });
    const { status, stderr } = spawnSync("ffmpeg", ["-y", "-loglevel", "error", "-f", "s16le", "-ar", RATE, "-ac", 2, "-i", "-", "-c:a", "libmp3lame", "-b:a", bitrate, file], { input: pcm });
    if (status !== 0) throw new Error(String(stderr));
    console.log("made ", file);
}

// ---------------------------------------------------------------------- instruments

const keys = (track, at, midi, seconds, volume, pan) => { const f = note(midi); add(track, at, seconds + .8, t => Math.sin(TURN * f * t + Math.sin(TURN * f * 2 * t) * .7 * Math.exp(-t * 5)) * volume * Math.min(1, t * 120) * Math.exp(-t * 1.5) * (1 + .16 * Math.sin(TURN * 4.4 * t)) * Math.min(1, Math.max(0, (seconds + .8 - t) * 4)), pan); };
const marimba = (track, at, midi, volume, pan) => { const f = note(midi); add(track, at, .6, t => (Math.sin(TURN * f * t) * Math.exp(-t * 9) + Math.sin(TURN * f * 4 * t) * .28 * Math.exp(-t * 32)) * volume * Math.min(1, t * 900), pan); };
const bass = (track, at, midi, seconds, volume) => { const f = note(midi); add(track, at, seconds, t => (Math.sin(TURN * f * t) + .34 * Math.sin(TURN * f * 2 * t) * Math.exp(-t * 7) + .14 * Math.sin(TURN * f * 3 * t) * Math.exp(-t * 12)) * volume * Math.min(1, t * 200) * Math.min(1, (seconds - t) * 30) * Math.exp(-t * 1.6)); };
const bloop = (track, at, midi, seconds, volume, pan) => { const f = note(midi), tone = sweep(t => f * (1 - .32 * Math.exp(-t * 38)) * (1 + .006 * Math.sin(TURN * 5.5 * t))); add(track, at, seconds, t => tone(t) * volume * Math.min(1, t * 150) * Math.exp(-t * 3.2) * Math.min(1, (seconds - t) * 20), pan); };
const drip = (track, at, pitch, volume, pan) => { const tone = sweep(t => pitch * (1 + t * 9)); add(track, at, .09, t => tone(t) * volume * Math.min(1, t * 400) * Math.exp(-t * 36), pan); };
const kick = (track, at, volume) => { const tone = sweep(t => 46 + 95 * Math.exp(-t * 34)); add(track, at, .28, t => tone(t) * volume * Math.exp(-t * 13)); };
const shaker = (track, at, volume, pan) => { const hiss = band(() => 7200, 1.4); add(track, at, .07, t => hiss(t) * volume * Math.min(1, t * 90) * Math.exp(-t * 52), pan); };
const snap = (track, at, volume) => { const hiss = band(() => 1900, 3); add(track, at, .16, t => hiss(t) * volume * (Math.exp(-t * 46) + .5 * Math.exp(-Math.max(0, t - .012) * 60)), .1); };

// ---------------------------------------------------------------------- music

const LOBBY = [[50, 66, 69, 73, 76], [47, 62, 66, 69, 73], [43, 62, 66, 71, 74], [45, 62, 64, 69, 71]];

/** Waiting for friends: slow, warm, with water dripping somewhere. */
function lobby() {
    const beat = 60 / 84, track = empty(beat * 32, true);
    for (let bar = 0; bar < 8; bar++)
    {
        const [root, ...chord] = LOBBY[bar % 4], at = bar * 4 * beat;
        chord.forEach((midi, i) => { keys(track, at + i * .018, midi, beat * 2.6, .16, (i - 1.5) * .22); keys(track, at + beat * 2.5 + i * .012, midi, beat * 1.1, .085, (1.5 - i) * .22); });
        bass(track, at, root - 12, beat * 1.7, .5);
        bass(track, at + beat * 2.5, root - 12 + (bar % 2 ? 7 : 0), beat * 1.1, .34);
        for (let eighth = 0; eighth < 8; eighth++) shaker(track, at + (eighth + (eighth % 2 ? .12 : 0)) * beat / 2, eighth % 2 ? .1 : .05, .3);
        kick(track, at, .32);
        snap(track, at + beat * 2, .12);
    }
    for (const [at, midi, long] of [[1.5, 81, 1], [2.5, 78, 1], [3, 76, 2], [6.5, 74, 1], [7, 76, 1], [9, 78, 2], [11.5, 74, 2], [14, 71, 2], [17.5, 81, 1], [18.5, 83, 1], [19, 78, 2], [22.5, 76, 1], [23, 74, 2], [25, 71, 1], [26, 74, 1], [27, 76, 3]])
        bloop(track, at * beat, midi, long * beat, .15, -.15);
    for (let i = 0; i < 13; i++) drip(track, between(0, beat * 31), between(700, 1500), .07, between(-.7, .7));
    return room(track, .5, 2.2);
}

const GAME = [[50, [62, 66, 69, 74]], [47, [62, 66, 71, 74]], [43, [62, 67, 71, 74]], [45, [61, 64, 69, 73]]];
const HOOK = [[0, 78], [.75, 81], [1.5, 78], [2.5, 76], [3, 74], [4, 76], [4.75, 78], [5.5, 74], [7, 71], [8, 74], [8.75, 76], [9.5, 78], [10.5, 81], [11, 83], [12, 81], [13, 78], [14, 76], [14.75, 73]];

/** The round: bouncy, never in the way of the squirts. */
function game() {
    const beat = 60 / 126, track = empty(beat * 64, true);
    for (let bar = 0; bar < 16; bar++)
    {
        const [root, chord] = GAME[bar % 4], at = bar * 4 * beat, quiet = bar >= 8 && bar < 12;
        for (const [when, up, long] of [[0, 0, .6], [.75, 0, .4], [1.5, 12, .4], [2.5, 0, .5], [3, 7, .4], [3.5, 12, .4]]) bass(track, at + when * beat, root - 12 + up, long * beat, .5);
        [0, 2, 1, 3, 2, 1, 3, 2].forEach((pick, i) => marimba(track, at + i * beat / 2, chord[pick] + (bar % 8 > 3 && i % 3 === 0 ? 12 : 0), i % 2 ? .15 : .21, i % 2 ? .45 : -.45));
        for (let i = 0; i < 4; i++) { if (!quiet || i === 0) kick(track, at + i * beat, .5); shaker(track, at + (i + .5) * beat, .2, .25); shaker(track, at + (i + .75) * beat, .08, -.25); }
        for (const i of [1, 3]) snap(track, at + i * beat, quiet ? .14 : .34);
        if (bar % 4 === 3) [0, .25, .5, .75].forEach((when, i) => drip(track, at + (3 + when) * beat, 520 + i * 190, .2, i * .3 - .45));
        if (quiet) chord.forEach((midi, i) => keys(track, at, midi, beat * 3.5, .07, (i - 1.5) * .25));
    }
    for (const start of [16, 48]) for (const [at, midi] of HOOK) bloop(track, (start + at) * beat, midi, beat * .8, .2, .12);
    return room(track, .28, 1.1);
}

// ---------------------------------------------------------------------- effects

const effect = (seconds, draw) => () => { const track = empty(seconds); draw(track); return track; };
const wet = (track, from, to, count, volume, low = 260, high = 1100) => { for (let i = 0; i < count; i++) drip(track, between(from, to), between(low, high), volume * between(.3, 1), between(-.3, .3)); };

const squirt = high => effect(.2, track => {
    const water = band(t => high * (.5 + Math.sin(Math.min(1, t * 9) * 2.4) * .9), 3.4), tone = sweep(t => high * .22 + t * 2600);
    add(track, 0, .18, t => (water(t) * 1.5 * (1 + .5 * Math.sin(TURN * 62 * t)) + tone(t) * .32 * Math.exp(-t * 26)) * Math.min(1, t * 150) * Math.exp(-t * 17));
});
const splat = low => effect(.45, track => {
    const slap = band(t => 380 + 2600 * Math.exp(-t * 30), 1.5), thump = sweep(t => low * (.45 + Math.exp(-t * 30)));
    add(track, 0, .3, t => slap(t) * 1.7 * Math.min(1, t * 700) * Math.exp(-t * 20) + thump(t) * .8 * Math.exp(-t * 19));
    wet(track, .03, .3, 7, .3);
});
const burst = low => effect(1.1, track => {
    const slap = band(t => 260 + 3200 * Math.exp(-t * 14), 1.3), thump = sweep(t => low * (.4 + 1.3 * Math.exp(-t * 20))), pop = sweep(t => 320 + 1500 * Math.exp(-t * 55));
    add(track, 0, .7, t => slap(t) * 1.9 * Math.min(1, t * 600) * Math.exp(-t * 8.5) + thump(t) * 1.1 * Math.exp(-t * 9) + pop(t) * .4 * Math.exp(-t * 40));
    wet(track, .06, .95, 26, .32, 220, 1400);
});
const rise = (from, to, seconds, volume = 1) => effect(seconds + .03, track => { const tone = sweep(t => from + (to - from) * (t / seconds) ** .7); add(track, 0, seconds, t => tone(t) * volume * Math.min(1, t * 160) * Math.min(1, (seconds - t) * 26)); });
const tune = (notes, seconds) => effect(seconds, track => { for (const [at, midi, volume = .5] of notes) { marimba(track, at, midi, volume, 0); bloop(track, at, midi, .5, volume * .5, 0); } room(track, .4, 1); });

save("music/lobby", lobby, .8, "160k");
save("music/game", game, .8, "160k");
[1500, 1750, 2050].forEach((high, i) => save(`effects/squirt-${i + 1}`, squirt(high), .5, "96k"));
[150, 175, 205].forEach((low, i) => save(`effects/splat-${i + 1}`, splat(low), .8, "96k"));
[95, 115].forEach((low, i) => save(`effects/burst-${i + 1}`, burst(low), .95, "96k"));
save("effects/jump", rise(230, 520, .11), .35, "96k");
save("effects/land", effect(.14, track => { const thump = sweep(t => 60 + 120 * Math.exp(-t * 40)); add(track, 0, .13, t => thump(t) * Math.exp(-t * 32)); }), .5, "96k");
save("effects/spawn", effect(.34, track => { [420, 560, 760].forEach((pitch, i) => drip(track, i * .075, pitch, .8, 0)); }), .45, "96k");
save("effects/fizz", effect(.1, track => { const hiss = band(() => 2900, 1.6); add(track, 0, .08, t => hiss(t) * Math.exp(-t * 55)); }), .25, "96k");
save("effects/button", rise(420, 760, .06), .4, "96k");
save("effects/count", tune([[0, 74]], .5), .5, "96k");
save("effects/go", tune([[0, 81], [.07, 86]], .9), .6, "96k");
save("effects/over", tune([[0, 86], [.13, 81], [.26, 78], [.39, 81], [.58, 86, .7]], 1.9), .6, "96k");
