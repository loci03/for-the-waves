import { CLASSICAL } from './classical';
import { DRILL } from './drill';
import { ELECTRIC } from './electric';
import { HIPHOP } from './hiphop';
import { JETSKI } from './jetski';
import { POP } from './pop';
import { ROCK } from './rock';
import type { Track } from './score';

export interface Station {
  id: string; name: string;
  /** What it plays, one after the other. Null is the game's own soundtrack, a song for every level, and an empty list is silence. */
  songs: readonly Track[] | null;
}
/** The dial, from left to right. The ids are what a phone remembers: keep them. */
export const STATIONS: readonly Station[] = [
  { id: 'waves', name: 'THE WAVES', songs: null },
  { id: 'jetski', name: 'JET SKI', songs: JETSKI },
  { id: 'hiphop', name: 'HIP-HOP', songs: HIPHOP },
  { id: 'drill', name: 'DRILL', songs: DRILL },
  { id: 'pop', name: 'POP', songs: POP },
  { id: 'rock', name: 'ROCK', songs: ROCK },
  { id: 'electric', name: 'ELECTRIC', songs: ELECTRIC },
  { id: 'classical', name: 'CLASSICAL', songs: CLASSICAL },
  { id: 'off', name: 'MUSIC OFF', songs: [] },
];
