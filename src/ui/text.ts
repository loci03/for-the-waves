import type { Painter } from '../gfx/painter';
export interface TextOpts { sc?: number; col?: string; align?: 'l' | 'c' | 'r'; out?: string | null; wave?: number; alpha?: number }
/** Writes a line in the game's 5x7 letters, 6 px apart. Returns its width. */
export declare function text(p: Painter, s: string | number, x: number, y: number, o?: TextOpts): number;
export declare function textW(s: string | number, sc?: number): number;
