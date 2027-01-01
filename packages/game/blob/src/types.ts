/** What a blob wants to do, from keys, thumbs, a bot or a friend. */
export type Intent = {
    /** -1 left, 1 right */
    move: number;
    /** held, a longer press jumps higher */
    jump: boolean;
    /** fall through the platform it stands on */
    drop: boolean;
    shoot: boolean;
    /** radians */
    aim: number;
};

/** Where a friend's blob is, sent many times a second. */
export type Pose = { x: number; y: number; vx: number; vy: number; aim: number; health: number; life: number; alive: boolean };
