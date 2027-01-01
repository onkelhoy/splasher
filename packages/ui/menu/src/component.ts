import "@papit/button";
import "@papit/input";
import { CustomElement, html, property, query } from "@papit/web-component";

import sheet from "./style.css" with { type: "css" };
import type { MenuEvents, MenuMember, MenuPage, MenuStanding } from "./types";

const TITLE = [..."splasher"];

/**
 * The front page, the lobby and the finished painting.
 *
 * @element game-menu
 * @fires play - Alone, against bots.
 * @fires host - Make a game for friends.
 * @fires join - Into a friend's game, `detail.code`.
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
                <p class="code" aria-label="Code">${this.code}</p>
                <ul class="members">${this.members.map(({ id, name, host }) => html`<li key=${id}>${name}${host ? " (host)" : ""}</li>`)}</ul>
                ${this.host ? html`<pap-button class="big pink" @click=${this.start}>Start</pap-button>` : html`<p class="hint">Waiting for the host to start</p>`}
                <pap-button class="blue" @click=${this.share}>Invite</pap-button>
                <pap-button class="quiet" @click=${this.leave}>Leave</pap-button>
            </div>`;

        if (this.page === "end") return html`
            <h2>${this.standings[0] ? (this.standings[0].me ? "You win!" : `${this.standings[0].name} wins!`) : "Done"}</h2>
            <p class="hint">Least of your own colour on the canvas</p>
            <ol class="standings">${this.standings.map(({ id, name, color, deep, spilled, splashes, me }) => html`
                <li key=${id} class="${me ? "me" : "other"}" style="--color: ${color}; --deep: ${deep}; --spilled: ${Math.round(spilled * 100 / Math.max(.01, this.standings[this.standings.length - 1].spilled))}%">
                    <span class="who">${name}</span>
                    <span class="splashes">${`${splashes} ${splashes === 1 ? "splash" : "splashes"}`}</span>
                    <b>${`${(spilled * 100).toFixed(1)}%`}</b>
                </li>`)}</ol>
            <div class="row">
                ${this.host ? html`<pap-button class="big pink" @click=${this.start}>Again</pap-button>` : html`<p class="hint">Waiting for the host</p>`}
                <pap-button class="blue" @click=${this.save}>Save painting</pap-button>
                <pap-button class="quiet" @click=${this.leave}>${this.online ? "Leave" : "Menu"}</pap-button>
            </div>`;

        return html`
            <p class="hint">Burst your friends, paint the canvas. Bleed the least to win.</p>
            <div class="stack">
                <pap-input name="name" value="${this.name}" placeholder="Your name" aria-label="Your name" maxlength="12" autocomplete="off"></pap-input>
                <pap-button class="big pink" @click=${this.play}>Play</pap-button>
                <pap-button class="blue" @click=${this.friends}>With friends</pap-button>
            </div>
            <p class="keys">A D to move, W to jump twice, S to drop, mouse to aim and squirt</p>`;
    }
}

declare global {
    interface HTMLElementTagNameMap {
        "game-menu": Menu;
    }
}
