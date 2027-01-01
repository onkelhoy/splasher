import { AudioMixer } from "@papit/audio";

/** How many there are of each, in the root `asset/audio/effects/`. */
const EFFECTS = { squirt: 3, splat: 3, burst: 2, jump: 1, land: 1, spawn: 1, fizz: 1, button: 1, count: 1, go: 1, over: 1 };
const VOLUME: Partial<Record<Effect, number>> = { squirt: .34, fizz: .25, jump: .4, land: .35, spawn: .45, splat: .75, count: .6, go: .7 };
const MUSIC = { lobby: .42, game: .3 };
const KEY = "splasher-muted";

export type Effect = keyof typeof EFFECTS;
export type Song = keyof typeof MUSIC;

/** Every sound there is. A file that's missing is silence, never an error. */
export class Sound {
    private readonly mixer = new AudioMixer();
    private song: Song | null = null;
    private silent = false;

    constructor() {
        try { this.silent = localStorage.getItem(KEY) === "1"; } catch { /* no storage, no memory */ }
        if (this.silent) this.mixer.master.volume = 0;
        for (const song of Object.keys(MUSIC) as Song[])
            this.load(song, `/audio/music/${song}.mp3`).then(() => { if (this.song === song) this.start(song); });
        for (const [name, count] of Object.entries(EFFECTS))
            for (let i = 1; i <= count; i++) this.load(`${name}-${i}`, count > 1 ? `/audio/effects/${name}-${i}.mp3` : `/audio/effects/${name}.mp3`);
    }

    private load(id: string, url: string) { return this.mixer.load(id, url).catch(() => console.warn("no sound at", url)); }

    /** `volume` 0..1, quieter for what's far away. */
    play(name: Effect, volume = 1) {
        const id = `${name}-${1 + Math.floor(Math.random() * EFFECTS[name])}`, loud = volume * (VOLUME[name] ?? 1);
        if (this.silent || loud < .02 || this.mixer.state !== "running" || !this.mixer.has(id)) return;
        this.mixer.play(id, { volume: loud, rate: .92 + Math.random() * .16 });
    }

    music(song: Song) {
        if (this.song === song) return;
        this.song = song;
        if (this.mixer.has(song)) this.start(song);
    }

    private start(song: Song) { this.mixer.music.play(song, { seconds: 1.4, volume: MUSIC[song] }); }

    get muted() { return this.silent; }
    set muted(muted: boolean) {
        this.silent = muted;
        this.mixer.master.fadeTo(muted ? 0 : 1, { seconds: .2 });
        try { localStorage.setItem(KEY, muted ? "1" : "0"); } catch { /* only for now then */ }
    }
}
