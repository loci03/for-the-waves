import type { Game } from './types';
export function stepLoot(_g: Game, _dt: number): void {}
/** The dolphin friend takes the bite for you, once. True if it did. */
export function companionSaves(_g: Game): boolean { return false; }
/** The pink rider leaves a booby-trapped crate at a spot. */
export function plantFake(_g: Game, _wx: number, _wy: number): void {}
