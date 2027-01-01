import { QrCode } from "./component";

export * from "./component";

if (!window.customElements.get("game-qr-code")) window.customElements.define("game-qr-code", QrCode);
