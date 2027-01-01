import { CustomElement, html, property } from "@papit/web-component";
import { encodeQr } from "./qr";
import sheet from "./style.css" with { type: "css" };

/** Empty modules round it, or a camera doesn't find it. */
const QUIET = 4;
const SVG = "http://www.w3.org/2000/svg";

/**
 * A link or text as a QR code. It's made here, nothing leaves the browser.
 * @element game-qr-code
 * @example
 * ```html
 * <game-qr-code label="Scan to join" value="https://example.com/?g=K7QF2M"></game-qr-code>
 * ```
 */
export class QrCode extends CustomElement {
    static sheet = sheet;

    /** What's in it. Nothing is shown when it's empty or too long. */
    @property({ type: String, rerender: true }) value = "";
    /** What the code is, for screen readers. */
    @property({ type: String, rerender: true }) label = "QR";

    private drawn = "";

    update(): undefined {
        super.update();
        const holder = this.root.querySelector("div"), { value } = this;
        if (!holder || value === this.drawn && holder.firstChild) return;
        this.drawn = value;
        const code = value ? encodeQr(value) : null;
        holder.replaceChildren(...code ? [draw(code.size, code.modules)] : []);
    }

    render() { return html`<div role="img" aria-label="${this.label}"></div>`; }
}

/** One path, not a square for each module. */
function draw(size: number, modules: readonly boolean[]) {
    const svg = document.createElementNS(SVG, "svg"), path = document.createElementNS(SVG, "path"), side = size + QUIET * 2;
    svg.setAttribute("viewBox", `0 0 ${side} ${side}`);
    svg.setAttribute("shape-rendering", "crispEdges");
    path.setAttribute("d", modules.map((dark, i) => dark ? `M${i % size + QUIET} ${Math.floor(i / size) + QUIET}h1v1h-1z` : "").join(""));
    svg.append(path);
    return svg;
}

declare global {
    interface HTMLElementTagNameMap {
        "game-qr-code": QrCode;
    }
}
