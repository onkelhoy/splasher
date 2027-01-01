import { Match } from "@splasher/match";
import { COLORS, Paint } from "@splasher/paint";

/** A whole round of bots, without waiting for the screen. */
window.play = (seed, seconds) => {
    const contestants = COLORS.slice(0, 4).map(({ name }, color) => ({ id: name, name, color, bot: true })), moments = {};
    let over = 0;
    const match = new Match({ contestants, me: null, mine: () => true, seconds, seed, onover: () => over++, onmoment: ({ type }) => { moments[type] = (moments[type] ?? 0) + 1; } }, new Paint());
    for (let i = 0; i < (seconds + 5) * 60; i++)
    {
        match.paint.fixedUpdate(1 / 60);
        match.droplets.fixedUpdate(1 / 60);
        match.update(1 / 60);
        for (const child of match.children) child.update?.(1 / 60);
    }
    return { over, moments, standings: match.standings() };
};
