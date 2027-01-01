import { GameEngine } from "@papit/game-engine";
import { Random } from "@papit/random";
import type { Pose } from "@splasher/blob";
import "@splasher/hud";
import type { Hud } from "@splasher/hud";
import { Match, type Contestant, type Message, type Moment, type Standing } from "@splasher/match";
import "@splasher/menu";
import type { Menu, MenuPage, Options } from "@splasher/menu";
import { COLORS, Paint } from "@splasher/paint";
import { cleanCode, cleanName, explain, invited, MOST_PLAYERS, Session } from "@splasher/session";
import { Sound } from "@splasher/sound";
import { HEIGHT, Paper, Platforms, WIDTH } from "@splasher/terrain";

import { Controls } from "./controls";
import { View } from "./view";

const SECONDS = 90;
const SEND_EVERY = 1 / 30;
/** seconds for the last paint to land and run, before it's measured */
const DRYING = 1.7;
const BOT_NAMES = ["Plopp", "Klet", "Gegga", "Dropp", "Slask", "Kludd", "Blubb", "Skvätt"];
const NUMBERS = 9;
const NAME = "splasher-name";
const OPTIONS = "splasher-options";

type Start = { contestants: Contestant[]; seed: string; lives: number };
type End = { standings: Standing[] };

/** The whole game: menu, rounds alone or with friends, and the painting at the end. */
export class App {
    readonly engine = new GameEngine({ name: "main", query: "canvas" });
    match: Match | null = null;

    private readonly paint = new Paint();
    private readonly view: View;
    private readonly controls: Controls;
    private readonly sound = new Sound();
    private readonly menu = document.createElement("game-menu") as Menu;
    private readonly hud = document.createElement("game-hud") as Hud;
    private session: Session | null = null;
    /** the round on screen is a real one, not the bots behind the menu */
    private playing = false;
    /** goes up with every round, so what was planned in the last one doesn't happen in this one */
    private round = 0;
    private sent = 0;
    private wordLeft = 0;
    /** who's still in, as shown */
    private shown = "";

    constructor() {
        const { engine, paint, menu, hud } = this;
        engine.add(new Paper());
        engine.add(paint);
        engine.add(new Platforms());
        this.view = new View(engine);
        this.controls = new Controls(engine);
        document.body.append(hud, menu);

        menu.version = document.querySelector<HTMLMetaElement>('meta[name="version"]')?.content ?? "";
        try { menu.name = localStorage.getItem(NAME) ?? ""; } catch { /* then you type it again */ }
        this.recall();
        hud.muted = this.sound.muted;

        const press = (target: HTMLElement, type: string, run: (event: CustomEvent) => void) => target.addEventListener(type, event => { this.sound.play("button"); run(event as CustomEvent); });
        press(menu, "play", () => { this.remember(); this.begin(this.alone()); });
        press(menu, "host", () => this.connect());
        press(menu, "join", ({ detail }) => this.connect(detail.code));
        press(menu, "options", ({ detail }) => this.choose(detail));
        press(menu, "start", () => this.start());
        press(menu, "share", () => this.share());
        press(menu, "save", () => this.save());
        press(menu, "leave", () => this.home());
        press(hud, "leave", () => this.home());
        press(hud, "mute", () => { hud.muted = this.sound.muted = !this.sound.muted; });
    }

    /** Opens on the front page, or with a friend's code filled in when it came by link. */
    run() {
        const code = invited();
        this.engine.loop((_, dt) => this.frame(dt));
        this.home();
        if (!code) return;
        this.menu.code = code;
        this.show("friends");
    }

    private show(page: MenuPage, message = "") {
        this.menu.message = message;
        this.menu.page = page;
        this.menu.hidden = false;
    }

    private remember() {
        this.menu.name = this.menu.typedName.trim();
        try { localStorage.setItem(NAME, this.menu.name); } catch { /* only for now then */ }
    }

    private recall() {
        try
        {
            const { bots, lives } = JSON.parse(localStorage.getItem(OPTIONS) ?? "{}");
            if (bots >= 0 && bots < MOST_PLAYERS) this.menu.bots = Math.floor(bots);
            if (lives >= 1 && lives <= 9) this.menu.lives = Math.floor(lives);
        }
        catch { /* no bots and one life */ }
    }

    private choose({ bots, lives }: Options) {
        try { localStorage.setItem(OPTIONS, JSON.stringify({ bots, lives })); } catch { /* only for now then */ }
        this.tellOptions();
    }

    /** So friends see what they're in for. */
    private tellOptions() {
        const { session, menu } = this;
        if (session?.isHost) session.send("options", { bots: Math.min(menu.bots, menu.room), lives: menu.lives } satisfies Options);
    }

    // ------------------------------------------------------------------ rounds

    private replace(match: Match) {
        if (this.match) this.engine.remove(this.match);
        this.round++;
        this.paint.clean();
        this.match = this.engine.add(match);
    }

    /** The front page, with bots at it behind the card. */
    private home(message = "") {
        this.session?.leave();
        this.session = null;
        this.playing = false;
        this.controls.show(false);
        this.hud.idle = true;
        this.hud.big = "";
        this.menu.online = false;
        this.menu.host = true;
        this.menu.room = MOST_PLAYERS - 1;
        this.recall();
        this.show("home", message);
        this.sound.music("lobby");
        this.view.behind();
        this.demo();
    }

    private demo() {
        const contestants = COLORS.slice(0, 5).map(({ name }, color) => ({ id: name, name, color, bot: true }));
        const match = new Match({ contestants, me: null, mine: () => true, lives: 9, seconds: 60, seed: fresh(), onover: () => this.later(4, () => this.demo()) }, this.paint);
        this.replace(match);
    }

    /** Runs unless another round has started by then. */
    private later(seconds: number, run: () => void) {
        const { round } = this;
        setTimeout(() => { if (round === this.round) run(); }, seconds * 1000);
    }

    private contestants(players: { id: string; name: string }[]): Start {
        const seed = fresh(), random = new Random(seed), names = random.shuffle([...BOT_NAMES]), colors = random.shuffle(COLORS.map((_, i) => i));
        const contestants: Contestant[] = players.map(({ id, name }) => ({ id, name, color: colors.pop()!, bot: false }));
        for (let i = Math.min(this.menu.bots, MOST_PLAYERS - players.length); i > 0; i--) contestants.push({ id: `bot-${contestants.length}`, name: names.pop()!, color: colors.pop()!, bot: true });
        return { contestants, seed, lives: this.menu.lives };
    }

    private alone() { return this.contestants([{ id: "me", name: cleanName(this.menu.name || "You") }]); }

    /** Start and Again: for everyone when I host, else for me. */
    private start() {
        const { session } = this;
        if (!session) { this.begin(this.alone()); return; }
        if (!session.isHost) return;
        const start = this.contestants(session.members);
        session.lock(true);
        session.send("start", start);
        this.begin(start);
    }

    private begin({ contestants, seed, lives }: Start) {
        const { session } = this, me = session?.me ?? "me", hosting = !session || session.isHost;
        this.playing = true;
        this.menu.hidden = true;
        this.hud.idle = false;
        this.shown = "";
        this.controls.show(true);
        this.sound.music("game");
        this.replace(new Match({
            contestants, me, lives, seconds: SECONDS, seed,
            mine: ({ id, bot }) => id === me || (bot && hosting),
            send: message => session?.send(message.type, message.data),
            onmoment: moment => this.moment(moment),
            onover: () => this.over(),
        }, this.paint));
        (document.activeElement as HTMLElement | null)?.blur();
    }

    private over() {
        const { session, match } = this;
        this.controls.show(false);
        this.view.painting();
        this.sound.music("lobby");
        if (session && !session.isHost) return;
        this.later(DRYING, () => {
            const standings = match!.standings();
            session?.send("end", { standings } satisfies End);
            session?.lock(false);
            this.finished(standings);
        });
    }

    private finished(standings: Standing[]) {
        const me = this.session?.me ?? "me";
        this.hud.idle = true;
        this.hud.big = "";
        this.menu.online = !!this.session;
        this.menu.host = !this.session || this.session.isHost;
        this.menu.standings = standings.map(({ id, name, color, rank, painted, splashes }) => ({ id, name, rank, painted, splashes, color: COLORS[color].base, deep: COLORS[color].deep, me: id === me }));
        this.show("end");
    }

    // ------------------------------------------------------------------ friends

    private async connect(code?: string) {
        this.remember();
        if (code !== undefined && !cleanCode(code)) { this.show("friends", "A code is four letters and numbers."); return; }
        this.session?.leave();
        const session = this.session = new Session(cleanName(this.menu.name), status => { if (this.menu.page === "busy") this.menu.message = status; });
        this.listen(session);
        this.show("busy", "Connecting");
        try
        {
            await (code === undefined ? session.create() : session.join(code));
            if (this.session !== session) { session.leave(); return; }
            // a round can start before this is done
            if (!this.playing) this.lobby(session);
        }
        catch (error)
        {
            if (this.session !== session) return;
            session.leave();
            this.session = null;
            this.show("friends", explain(error));
        }
    }

    private lobby(session: Session) {
        this.menu.code = session.code;
        this.menu.host = session.isHost;
        this.menu.link = session.link;
        this.gathered(session);
        this.show("lobby");
    }

    private gathered(session: Session) {
        this.menu.members = session.members;
        this.menu.room = MOST_PLAYERS - session.members.length;
        this.tellOptions();
    }

    private listen(session: Session) {
        const current = () => this.session === session;
        session.on("members", () => { if (current()) this.gathered(session); });
        session.on("left", id => { if (current() && this.playing) this.match?.depart(id); });
        session.on("end", reason => { if (!current()) return; this.session = null; this.home(reason); });
        session.on("fast", ({ from, data }) => { if (current() && this.playing) this.posed(from, data); });
        session.on("note", ({ type, data, from }) => {
            if (!current()) return;
            if (type === "shot" || type === "hit") { if (this.playing) this.match?.receive({ type, data } as Message); return; }
            if (from !== session.host) return;
            if (type === "options") Object.assign(this.menu, data as Options);
            else if (type === "start") this.begin(data as Start);
            else if (type === "end") { this.match?.finish(); this.finished((data as End).standings); }
        });
    }

    /** Which blob, then where it is. Only for the one who plays it, or the bots of the host. */
    private posed(from: string, data: Float32Array) {
        const { match, session } = this;
        if (!match || !session) return;
        for (let at = 0; at + NUMBERS <= data.length; at += NUMBERS)
        {
            const [index, x, y, vx, vy, aim, health, life, alive] = data.subarray(at, at + NUMBERS), contestant = match.contestants[index];
            if (!contestant || (contestant.bot ? from !== session.host : from !== contestant.id)) continue;
            match.pose(contestant.id, { x, y, vx, vy, aim, health, life, alive: alive === 1 });
        }
    }

    private tell() {
        const { match, session } = this, poses = Object.entries(match!.poses), data = new Float32Array(poses.length * NUMBERS);
        poses.forEach(([id, { x, y, vx, vy, aim, health, life, alive }]: [string, Pose], i) => data.set([match!.contestants.findIndex(contestant => contestant.id === id), x, y, vx, vy, aim, health, life, alive ? 1 : 0], i * NUMBERS));
        session!.sendFast(data);
    }

    private async share() {
        const url = this.session?.link;
        if (!url) return;
        try
        {
            if (navigator.share && matchMedia("(pointer: coarse)").matches) await navigator.share({ title: "splasher", url });
            else { await navigator.clipboard.writeText(url); this.menu.message = "Link copied"; }
        }
        catch (error) { if ((error as Error).name !== "AbortError") this.menu.message = url; }
    }

    // ------------------------------------------------------------------ every frame

    private frame(dt: number) {
        const { match, playing, hud, view } = this;
        if (!match || !playing) return;
        const { me } = match;
        if (!match.over)
        {
            if (me?.alive)
            {
                this.controls.drive(me, view.camera);
                view.follow(me.x, me.y, me.intent.aim);
            }
            else if (!me || !match.livesOf(me.id)) view.watch();
        }
        if (this.wordLeft > 0 && (this.wordLeft -= dt) <= 0) hud.big = "";
        hud.left = Math.min(SECONDS, Math.ceil(match.left));
        const lives = match.contestants.map(({ id }) => match.livesOf(id));
        if (this.shown !== lives.join())
        {
            this.shown = lives.join();
            hud.players = match.contestants.map(({ id, name, color }, i) => ({ id, name, color: COLORS[color].base, lives: lives[i], me: id === me?.id }));
        }
        if (this.session && !match.over && (this.sent -= dt) <= 0) { this.sent = SEND_EVERY; this.tell(); }
    }

    private word(text: string, seconds: number) { this.hud.big = text; this.wordLeft = seconds; }

    private moment({ type, x, y, id, by }: Moment) {
        const { sound, view } = this, me = this.match?.me?.id, near = view.near(x, y), mine = id === me;
        if (type === "count") { this.word(String(this.match?.countdown ?? 3), 2); sound.play("count"); }
        else if (type === "go") { this.word("Splash!", .8); sound.play("go"); }
        else if (type === "over") { this.word(this.match && this.match.left > 0 ? "Done!" : "Time!", 1.5); sound.play("over"); }
        else if (type === "shot") { sound.play("squirt", mine ? 1 : near * .5); if (mine) view.shake(x, y, .07, 1.2); }
        else if (type === "hit") { sound.play("splat", mine || by === me ? 1 : near * .7); view.shake(x, y, .16, mine ? 9 : 3.5); }
        else if (type === "burst")
        {
            sound.play("burst", mine || by === me ? 1 : near);
            view.shake(x, y, .42, mine || by === me ? 17 : 10);
            if (!this.session && (mine || by === me)) this.slow();
        }
        else if (type === "jump" || type === "land" || type === "spawn") sound.play(type, mine ? 1 : near * .3);
        else if (type === "fizz") sound.play("fizz", near * .6);
    }

    /** A blink of slow motion. Not with friends, their clocks don't wait. */
    private slow() {
        this.engine.timeScale = .22;
        setTimeout(() => { this.engine.timeScale = 1; }, 130);
    }

    // ------------------------------------------------------------------ keep it

    /** The painting as a picture, signed. */
    private save() {
        const canvas = document.createElement("canvas"), ctx = canvas.getContext("2d")!, edge = 70, foot = 90;
        canvas.width = WIDTH + edge * 2;
        canvas.height = HEIGHT + edge * 2 + foot;
        ctx.fillStyle = "#fff";
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.fillStyle = "#fbfafc";
        ctx.fillRect(edge, edge, WIDTH, HEIGHT);
        ctx.drawImage(this.paint.canvas, edge, edge, WIDTH, HEIGHT);
        ctx.strokeStyle = "#dcd8e4";
        ctx.lineWidth = 4;
        ctx.strokeRect(edge, edge, WIDTH, HEIGHT);
        ctx.fillStyle = "#3a3455";
        ctx.textBaseline = "middle";
        ctx.font = "900 52px ui-rounded, 'Arial Rounded MT Bold', system-ui, sans-serif";
        ctx.fillText("splasher", edge, HEIGHT + edge * 2 + foot / 2 - 18);
        ctx.font = "600 32px ui-rounded, 'Arial Rounded MT Bold', system-ui, sans-serif";
        ctx.textAlign = "right";
        ctx.fillText("made with papit by henry pap", WIDTH + edge, HEIGHT + edge * 2 + foot / 2 - 18);
        canvas.toBlob(blob => {
            if (!blob) return;
            const link = Object.assign(document.createElement("a"), { href: URL.createObjectURL(blob), download: "splasher.png" });
            link.click();
            setTimeout(() => URL.revokeObjectURL(link.href), 10_000);
        });
    }
}

const fresh = () => crypto.getRandomValues(new Uint32Array(1))[0].toString(36);
