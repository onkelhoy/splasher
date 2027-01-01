export type Platform = {
    x: number;
    y: number;
    width: number;
    height: number;
    /** Jump up through it, drop down from it. */
    thin: boolean;
};

/** What `walk` moves: a box round `x, y`, with half sizes. */
export type Mover = {
    x: number;
    y: number;
    vx: number;
    vy: number;
    halfWidth: number;
    halfHeight: number;
};

export type Touching = {
    /** the platform it stands on */
    ground: Platform | null;
    /** -1 a wall on the left, 1 on the right */
    wall: -1 | 0 | 1;
    /** how fast it came down, 0 when it was standing already */
    landed: number;
};
