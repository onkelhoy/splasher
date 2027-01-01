import type { Pose } from "@splasher/blob";

export type Contestant = { id: string; name: string; color: number; bot: boolean };

export type Shot = { by: string; x: number; y: number; angle: number; seed: number };

/** What the others have to know. */
export type Message =
    | { type: "shot"; data: Shot }
    | { type: "hit"; data: Hit };

/** Someone was hurt, told by the one who plays that blob. */
export type Hit = {
    id: string;
    by: string;
    x: number;
    y: number;
    angle: number;
    /** what's left, 0 bursts it */
    health: number;
    seed: number;
};

export type Standing = Contestant & {
    /** 0 won, the same number is a draw */
    rank: number;
    lives: number;
    /** how many it burst */
    splashes: number;
    /** 0..1 of the canvas in its colour */
    painted: number;
};

/** For the sound and the camera. */
export type Moment = {
    type: "shot" | "hit" | "burst" | "jump" | "land" | "spawn" | "fizz" | "count" | "go" | "over";
    x: number;
    y: number;
    /** whose, and who did it */
    id?: string;
    by?: string;
};

export type MatchSettings = {
    contestants: Contestant[];
    /** the blob on this screen, none to only watch */
    me: string | null;
    /** played here: mine, and the bots when I'm the host */
    mine: (contestant: Contestant) => boolean;
    /** bursts until you're out */
    lives: number;
    seconds: number;
    seed: string;
    /** tells the others */
    send?: (message: Message) => void;
    /** one is left, the clock is up, or `finish` was called */
    onover?: () => void;
    onmoment?: (moment: Moment) => void;
};

export type Poses = Record<string, Pose>;
