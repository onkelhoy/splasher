export type MenuPage = "home" | "friends" | "busy" | "lobby" | "end";

export type MenuMember = { id: string; name: string; host: boolean };

export type MenuStanding = { id: string; name: string; color: string; deep: string; /** 0 won */ rank: number; /** 0..1 of the canvas */ painted: number; splashes: number; me: boolean };

export type Options = { bots: number; lives: number };

/** What was pressed. */
export type MenuEvents = {
    play: null;
    host: null;
    join: { code: string };
    options: Options;
    start: null;
    share: null;
    save: null;
    leave: null;
};
