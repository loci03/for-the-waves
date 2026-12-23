import type { Game } from './types';
export function seedGators(_g: Game, _n: number): void {}
export function seedBarras(_g: Game, _packs: number): void {}
export function seedBeach(_g: Game): void {}
/** People near (wx, wy) bolt up the sand. `hard` scares last longer and are nobody's fault. */
export function scareBeach(_g: Game, _wx: number, _wy: number, _radius: number, _hard: boolean): void {}
export function stepWild(_g: Game, _dt: number): void {}
export function stepTitleWild(_g: Game, _dt: number): void {}
