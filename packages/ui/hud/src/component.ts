import "@papit/button";
import { CustomElement, html, property } from "@papit/web-component";

import sheet from "./style.css" with { type: "css" };
import type { Life } from "./types";

/**
 * What you see while playing: the clock, and who is still in.
 *
 * @element game-hud
 * @fires mute - The speaker was pressed.
 * @fires leave - The cross was pressed.
 */
export class Hud extends CustomElement {
    static sheet = sheet;

    /** seconds to go */
    @property({ type: Number, rerender: true }) left = 0;
    /** 3, 2, 1, or a word. "" shows nothing */
    @property({ type: String, rerender: true }) big = "";
    @property({ type: Boolean, rerender: true }) muted = false;
    /** only the speaker, in the menu */
    @property({ type: Boolean, rerender: true }) idle = false;
    @property({ type: Array, attribute: false, rerender: true }) players: Life[] = [];

    private mute = () => { this.dispatchEvent(new CustomEvent("mute")); };
    private leave = () => { this.dispatchEvent(new CustomEvent("leave")); };

    render() {
        const { left, players } = this, clock = `${Math.floor(left / 60)}:${String(left % 60).padStart(2, "0")}`;
        return html`
            <div class="top" part="top">
                <span class="clock ${left <= 10 ? "late" : "fine"}" role="timer">${clock}</span>
                <ul aria-label="Lives">${players.map(({ id, name, color, lives, me }) => html`<li key=${id} class="${lives ? "in" : "out"} ${me ? "me" : "other"}" style="--color: ${color}" aria-label="${`${name}: ${lives}`}">${lives}</li>`)}</ul>
            </div>
            <div class="corner">
                <pap-button class="mute" aria-label="${this.muted ? "Sound on" : "Sound off"}" @click=${this.mute}>
                    <svg viewBox="0 0 24 24" aria-hidden="true"><path class="fill" d="M4 9v6h4l5 4V5L8 9H4z"/><path class="on" d="M16.5 9a4.5 4.5 0 0 1 0 6M19 6.5a8 8 0 0 1 0 11"/><path class="off" d="M17 9l5 6M22 9l-5 6"/></svg>
                </pap-button>
                <pap-button class="leave" aria-label="Leave" @click=${this.leave}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 7l10 10M17 7L7 17"/></svg></pap-button>
            </div>
            ${this.big && html`<p class="big" key=${this.big} aria-live="assertive">${this.big}</p>`}
        `;
    }
}

declare global {
    interface HTMLElementTagNameMap {
        "game-hud": Hud;
    }
}
