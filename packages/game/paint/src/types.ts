export type Color = {
    name: string;
    base: string;
    light: string;
    dark: string;
    /** what's left when the colour ran out */
    pale: string;
    /** for eyes, outlines and text on white */
    deep: string;
};
