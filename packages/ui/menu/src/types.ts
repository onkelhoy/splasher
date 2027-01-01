export type MenuPage = "home" | "friends" | "busy" | "lobby" | "end";

export type MenuMember = { id: string; name: string; host: boolean };

export type MenuStanding = { id: string; name: string; color: string; deep: string; /** 0..1 */ spilled: number; splashes: number; me: boolean };

/** What was pressed. */
export type MenuEvents = {
    play: null;
    host: null;
    join: { code: string };
    start: null;
    share: null;
    save: null;
    leave: null;
};
