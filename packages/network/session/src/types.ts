export type Member = { id: string; name: string; host: boolean };

/** `data` is JSON, one kind of message per `type`. */
export type Note = { type: string; data: unknown; from: string };

export type SessionEvents = {
    /** who's here changed */
    members: Member[];
    note: Note;
    /** positions: who sent them, and the numbers */
    fast: { from: string; data: Float32Array };
    left: string;
    /** it's over, in words for a player */
    end: string;
};
