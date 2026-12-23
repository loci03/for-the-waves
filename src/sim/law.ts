import type { Game } from './types';
/** Somebody saw that. Ten of these and the harbour patrol comes out. */
export function addHeat(_g: Game, _wx: number, _wy: number): void {}
export function startPursuit(_g: Game): void {}
export function endPursuit(_g: Game, _msg: string, _sub: string, _earnStar: boolean): void {}
export function stepCops(_g: Game, _dt: number): void {}
export function stepWires(_g: Game, _dt: number): void {}
