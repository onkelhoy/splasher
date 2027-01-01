import { INVITE_PARAM } from "@papit/game-network";

export const APP = "splasher";
/** Goes up when an older page can't play with a newer one. */
export const VERSION = 2;
export const MOST_PLAYERS = 6;

/** The same signal server as the other games. It sleeps when nobody plays, waking takes up to a minute. */
const SIGNAL = "wss://render-webrtc-signal-server.onrender.com";
const LOCAL_SIGNAL_PORT = 3599;

export const TIMING = { hostWait: 60_000, lobbySkip: 12_000, rescan: 10_000, earlyMerge: [400, 1000, 1800, 3000, 5000, 8000, 12_000, 17_000, 23_000], unknownFor: 30_000 };

/** `?signal=`, else a local one while developing (`npm run signal`), else the hosted one. */
export function signalUrl({ search, hostname }: Pick<Location, "search" | "hostname"> = location) {
    const asked = new URLSearchParams(search).get("signal");
    if (asked) return asked;
    const local = hostname === "localhost" || hostname.endsWith(".local") || /^(127|10|192\.168|172\.(1[6-9]|2\d|3[01]))\.[\d.]+$/.test(hostname);
    return local ? `ws://${hostname}:${LOCAL_SIGNAL_PORT}` : SIGNAL;
}

/** No 0/O, 1/I/L: a code is read out loud and typed too. */
const LETTERS = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
export const CODE_LENGTH = 4;
/** `@papit/game-network` wants six letters, the last ones are always the same. */
export const longCode = (code: string) => code.padEnd(6, "2");
export const newCode = () => [...crypto.getRandomValues(new Uint8Array(CODE_LENGTH))].map(byte => LETTERS[byte % LETTERS.length]).join("");

/** The code tidied up, or "" when it isn't one. */
export function cleanCode(text: string | null | undefined) {
    const code = String(text ?? "").toUpperCase().replace(/[^A-Z0-9]/g, "");
    return code.length === CODE_LENGTH && [...code].every(letter => LETTERS.includes(letter)) ? code : "";
}

export const cleanName = (name: unknown) => String(name ?? "").replace(/\s+/g, " ").trim().slice(0, 12) || "Blob";

/** The code of the link this page was opened with, or "". */
export const invited = (search = location.search) => cleanCode(new URLSearchParams(search).get(INVITE_PARAM));

/** The address with this code in it, or without one. */
export function linkTo(code: string | null, page = location.href) {
    const url = new URL(page);
    url.hash = "";
    if (code) url.searchParams.set(INVITE_PARAM, code);
    else url.searchParams.delete(INVITE_PARAM);
    return url.toString();
}
