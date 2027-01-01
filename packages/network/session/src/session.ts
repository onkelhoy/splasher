import { GameError, GameNetwork, type Game } from "@papit/game-network";
import type { Channel } from "@papit/webrtc";

import { APP, cleanCode, cleanName, linkTo, longCode, MOST_PLAYERS, newCode, signalUrl, TIMING, VERSION } from "./config";
import type { Member, SessionEvents } from "./types";

/** Positions may get lost, the next ones are on their way already. */
const MEDIA = { channels: { fast: { ordered: false, maxRetransmits: 0 } } };
/** ms between positions to someone who only has the slow way open */
const SLOW = 90;
/** and the most of them in one go, anything longer isn't ours */
const MOST_NUMBERS = 512;

/** A game with friends, peer to peer. Whoever made it hosts, and when they leave it's over. */
export class Session {
    private game: Game | null = null;
    private channel: Channel | null = null;
    private readonly network: GameNetwork;
    private readonly handlers: { [K in keyof SessionEvents]?: (detail: SessionEvents[K]) => void } = {};
    private readonly slow = new Map<string, number>();
    private closed = false;

    constructor(private readonly name: string, onstatus?: (text: string) => void) {
        this.network = new GameNetwork({ signal: signalUrl(), app: APP, version: VERSION, profile: { name }, timing: TIMING });
        this.network.addEventListener("status", () => { if (!this.game) onstatus?.(String(this.network.status) === "waking" ? "Waking up the server, this can take a minute" : "Connecting"); });
    }

    on<K extends keyof SessionEvents>(event: K, handler: (detail: SessionEvents[K]) => void) { (this.handlers[event] as typeof handler | undefined) = handler; }

    get me() { return this.game?.me ?? ""; }
    get host() { return this.game?.host ?? ""; }
    get isHost() { return !!this.game?.isHost; }
    get code() { return this.game?.code.slice(0, 4) ?? ""; }
    get link() { return linkTo(this.code); }
    get members(): Member[] { return (this.game?.players ?? []).map(({ id, profile, host }) => ({ id, host, name: cleanName(id === this.me ? this.name : (profile as { name?: unknown } | null)?.name) })); }

    async create(code = newCode()): Promise<void> {
        // nobody has a fresh code, no need to look for it long
        this.network.config.timing.unknownFor = 0;
        const game = await this.network.createGame({ code: longCode(code), name: `${this.name}'s canvas`, max: MOST_PLAYERS, media: MEDIA });
        // someone else has it: another one
        if (!game.isHost) { game.leave(); return this.create(); }
        this.enter(game);
    }

    async join(code: string) {
        const clean = cleanCode(code);
        if (!clean) throw new GameError("not-found");
        this.enter(await this.network.joinGame(longCode(clean)));
    }

    leave() {
        this.closed = true;
        this.game = this.channel = null;
        history.replaceState(history.state, "", linkTo(null));
        this.network.close();
    }

    /** Host only: nobody new during a round, they'd miss the paint. */
    lock(locked: boolean) { if (this.isHost) this.game!.lock(locked); }

    private enter(game: Game) {
        if (this.closed) { game.leave(); return; }
        this.game = game;
        history.replaceState(history.state, "", linkTo(this.code));
        const members = () => this.handlers.members?.(this.members);
        game.onMessage("*", (data, from, type) => {
            if (type !== "fast") this.handlers.note?.({ type, data, from });
            else if (Array.isArray(data)) this.numbers(from, Float32Array.from(data));
        });
        game.on("join", members);
        game.on("update", members);
        game.on("leave", ({ player }) => { this.handlers.left?.(player.id); members(); });
        game.on("reconnected", () => this.listen());
        game.on("end", reason => { if (this.closed) return; this.leave(); this.handlers.end?.(explain(reason)); });
        this.listen();
        members();
    }

    private listen() {
        const channel = this.game?.network?.media.channel("fast") ?? null;
        if (!channel || channel === this.channel) return;
        this.channel = channel;
        channel.addEventListener("message", event => {
            const { peer, data } = (event as CustomEvent<{ peer: string; data: unknown }>).detail;
            if (data instanceof ArrayBuffer && data.byteLength % 4 === 0) this.numbers(peer, new Float32Array(data));
        });
    }

    private numbers(from: string, data: Float32Array) {
        if (this.game?.player(from) && data.length <= MOST_NUMBERS && data.every(Number.isFinite)) this.handlers.fast?.({ from, data });
    }

    /** Arrives for sure, and in order. Only objects: `@papit/game-network` drops plain text without a word. */
    send(type: string, data: object) { this.game?.broadcast(type, data); }

    /** The fast way where it's open, else the sure one, less often. */
    sendFast(data: Float32Array<ArrayBuffer>) {
        const { game, channel } = this;
        if (!game || game.closed) return;
        const open = new Set(channel?.peers), now = performance.now();
        for (const { id } of game.players)
        {
            if (id === game.me || (open.has(id) && channel!.send(id, data.buffer))) continue;
            if (now - (this.slow.get(id) ?? 0) < SLOW) continue;
            this.slow.set(id, now);
            game.send(id, "fast", [...data]);
        }
    }
}

/** Why it didn't work, in words for a player. */
export function explain(error: unknown) {
    const why = error instanceof GameError ? error.reason : error;
    if (why === "not-found") return "No game with that code.";
    if (why === "full") return "That game is full.";
    if (why === "locked") return "They're painting right now. Try again after the round.";
    if (why === "kicked" || why === "password") return "You can't get into that game.";
    if (why === "host-left" || why === "gone" || why === "left") return "The host left, that game is over.";
    return "Couldn't connect. Try again.";
}
