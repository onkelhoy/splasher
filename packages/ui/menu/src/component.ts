import "@papit/button";
import "@papit/input";
import "@splasher/qr-code";
import { CustomElement, html, property, query } from "@papit/web-component";

import sheet from "./style.css" with { type: "css" };
import type { MenuEvents, MenuMember, MenuPage, MenuStanding, Options } from "./types";

const TITLE = [..."splasher"];
const MOST_LIVES = 9;

/**
 * The front page, the lobby and the finished painting.
 *
 * @element game-menu
 * @fires play - Alone, against bots.
 * @fires host - Make a game for friends.
 * @fires join - Into a friend's game, `detail.code`.
 * @fires options - Bots or lives were changed.
 * @fires start - The host starts the round, or the next one.
 * @fires share - Send the invite.
 * @fires save - Keep the painting.
 * @fires leave - Back to the front page.
 */
export class Menu extends CustomElement {
    static sheet = sheet;

    @property({ type: String, rerender: true }) page: MenuPage = "home";
    @property({ type: String, rerender: true }) version = "";
    /** the player's own name */
    @property({ type: String, rerender: true }) name = "";
    @property({ type: String, rerender: true }) code = "";
    /** what's in the QR code */
    @property({ type: String, rerender: true }) link = "";
    @property({ type: Number, rerender: true }) bots = 0;
    @property({ type: Number, rerender: true }) lives = 1;
    /** how many bots still fit */
    @property({ type: Number, rerender: true }) room = 5;
    /** what went wrong, or what it's waiting for */
    @property({ type: String, rerender: true }) message = "";
    /** may start the round */
    @property({ type: Boolean, rerender: true }) host = true;
    /** playing with friends */
    @property({ type: Boolean, rerender: true }) online = false;
    @property({ type: Array, attribute: false, rerender: true }) members: MenuMember[] = [];
    @property({ type: Array, attribute: false, rerender: true }) standings: MenuStanding[] = [];

    @query("[name=name]") private nameInput!: HTMLElement & { value: string };
    @query("[name=code]") private codeInput!: HTMLElement & { value: string };

    /** What's in the name field right now. */
    get typedName() { return String(this.nameInput?.value ?? this.name); }

    private fire<K extends keyof MenuEvents>(type: K, detail: MenuEvents[K]) { this.dispatchEvent(new CustomEvent(type, { detail })); }

    private play = () => this.fire("play", null);
    private make = () => this.fire("host", null);
    private start = () => this.fire("start", null);
    private share = () => this.fire("share", null);
    private save = () => this.fire("save", null);
    private leave = () => this.fire("leave", null);
    private friends = () => { this.name = this.typedName; this.message = ""; this.page = "friends"; };
    private join = (event: Event) => { event.preventDefault(); this.fire("join", { code: String(this.codeInput?.value ?? "") }); };

    private change(options: Partial<Options>) {
        this.bots = options.bots ?? this.bots;
        this.lives = options.lives ?? this.lives;
        this.fire("options", { bots: this.bots, lives: this.lives });
    }

    /** `add` counts from what it is now, two quick taps come before the next render. */
    private step(name: string, value: number, least: number, most: number, add: (by: number) => void) {
        return html`
            <div class="step" role="group" aria-label="${name}">
                <span>${name}</span>
                <pap-button class="quiet" aria-label="${`Less ${name}`}" ${value <= least && "disabled"} @click=${() => add(-1)}>-</pap-button>
                <b aria-live="polite">${value}</b>
                <pap-button class="quiet" aria-label="${`More ${name}`}" ${value >= most && "disabled"} @click=${() => add(1)}>+</pap-button>
            </div>`;
    }

    private options() {
        return html`<div class="steps">
            ${this.step("Bots", Math.min(this.bots, this.room), 0, this.room, by => this.change({ bots: Math.max(0, Math.min(this.room, Math.min(this.bots, this.room) + by)) }))}
            ${this.step("Lives", this.lives, 1, MOST_LIVES, by => this.change({ lives: Math.max(1, Math.min(MOST_LIVES, this.lives + by)) }))}
        </div>`;
    }

    private get rules() { return `${this.lives} ${this.lives === 1 ? "life" : "lives"}, ${this.bots ? `${this.bots} ${this.bots === 1 ? "bot" : "bots"}` : "no bots"}`; }

    private get result() {
        const [first, second] = this.standings;
        if (!second) return "Your painting";
        if (second.rank === 0) return "It's a draw!";
        return first.me ? "You win!" : `${first.name} wins!`;
    }

    render() {
        return html`
            <section class="card" part="card" data-page="${this.page}">
                ${this.page === "end" ? null : html`<h1 aria-label="splasher">${TITLE.map((letter, i) => html`<span key=${i} aria-hidden="true">${letter}</span>`)}</h1>`}
                ${this.content()}
                ${this.message && html`<p class="message" role="status">${this.message}</p>`}
            </section>
            <footer>made with <a href="https://github.com/onkelhoy/papit" target="_blank" rel="noopener">papit</a> by henry pap ${this.version && html`<span class="version">${/^\d/.test(this.version) ? `v${this.version}` : this.version}</span>`}</footer>
        `;
    }

    private content() {
        if (this.page === "friends") return html`
            <div class="stack">
                <pap-button class="big pink" @click=${this.make}>New game</pap-button>
                <form @submit=${this.join}>
                    <pap-input name="code" value="${this.code}" placeholder="Code" aria-label="Code of your friend's game" maxlength="4" autocomplete="off"></pap-input>
                    <pap-button type="button" class="blue" @click=${this.join}>Join</pap-button>
                </form>
                <pap-button class="quiet" @click=${this.leave}>Back</pap-button>
            </div>`;

        if (this.page === "busy") return html`<div class="stack"><div class="blob" aria-hidden="true"></div><pap-button class="quiet" @click=${this.leave}>Cancel</pap-button></div>`;

        if (this.page === "lobby") return html`
            <div class="stack">
                <div class="invite">
                    <game-qr-code value="${this.link}" label="Scan to join"></game-qr-code>
                    <p class="code" aria-label="Code">${this.code}</p>
                </div>
                <ul class="members">${this.members.map(({ id, name, host }) => html`<li key=${id}>${name}${host ? " (host)" : ""}</li>`)}</ul>
                ${this.host ? this.options() : html`<p class="hint">${`${this.rules}. Waiting for the host to start`}</p>`}
                ${this.host ? html`<pap-button class="big pink" @click=${this.start}>${this.members.length + this.bots > 1 ? "Start" : "Paint alone"}</pap-button>` : null}
                <div class="row">
                    <pap-button class="blue" @click=${this.share}>Share link</pap-button>
                    <pap-button class="quiet" @click=${this.leave}>Leave</pap-button>
                </div>
            </div>`;

        if (this.page === "end") return html`
            <h2>${this.result}</h2>
            <p class="hint">${this.standings.length > 1 ? "Last one standing. The colours show who owns the painting" : "All of it is yours"}</p>
            <ol class="standings">${this.standings.map(({ id, name, color, deep, painted, splashes, me }) => html`
                <li key=${id} class="${me ? "me" : "other"}" style="--color: ${color}; --deep: ${deep}; --painted: ${Math.round(painted * 100 / Math.max(.01, ...this.standings.map(other => other.painted)))}%">
                    <span class="who">${name}</span>
                    <span class="splashes">${`${splashes} ${splashes === 1 ? "splash" : "splashes"}`}</span>
                    <b>${`${(painted * 100).toFixed(1)}%`}</b>
                </li>`)}</ol>
            <div class="row">
                ${this.host ? html`<pap-button class="big pink" @click=${this.start}>Again</pap-button>` : html`<p class="hint">Waiting for the host</p>`}
                <pap-button class="blue" @click=${this.save}>Save painting</pap-button>
                <pap-button class="quiet" @click=${this.leave}>${this.online ? "Leave" : "Menu"}</pap-button>
            </div>`;

        return html`
            <p class="hint">Burst your friends, paint the canvas. Last one standing wins.</p>
            <div class="stack">
                <pap-input name="name" value="${this.name}" placeholder="Your name" aria-label="Your name" maxlength="12" autocomplete="off"></pap-input>
                ${this.options()}
                <pap-button class="big pink" @click=${this.play}>${this.bots ? "Play" : "Paint alone"}</pap-button>
                <pap-button class="blue" @click=${this.friends}>With friends</pap-button>
            </div>
            <p class="keys">A D to move, W to jump twice, S to drop, hold the mouse to shoot</p>`;
    }
}

declare global {
    interface HTMLElementTagNameMap {
        "game-menu": Menu;
    }
}
