import type { Rng } from '../core/rng';
import type { Tint } from '../core/palette';
import type { Weather } from '../core/levels';

/* ---------------------------------------------------------------- shared */

export interface Pt { wx: number; wy: number }
export interface Heading extends Pt { h: number }

/* ---------------------------------------------------------------- the rider */

export type TrickId =
  | 'spinL' | 'spinR' | 'back' | 'front' | 'superB' | 'superF' | 'rollL' | 'rollR' | 'oneH'
  | 'misty' | 'cork' | 'table' | 'nac' | 'rodeo' | 'dcork' | 'stable' | 'nacro'
  // off the ski: swipe up and hold
  | 'skydive' | 'cancan' | 'heel' | 'nothing';

/** Which rider sprite a trick uses. */
export type Pose = 'tuck' | 'super' | 'oneh' | 'nac' | 'skydive' | 'cancan' | 'heel' | 'nothing';

export interface ActiveTrick {
  type: TrickId; t: number; dur: number; reps: number;
  /** Off-the-ski tricks only: seconds spent fully stretched out, and whether the rider is on the way back. */
  held: number; back: boolean;
}

/** What a grind is happening on. `len` is measured along the rail from its start. */
export interface Grind {
  on: Sail | Plane | Rail;
  t: number;
  /** Distance along the rail: centred on the hull for boats and planes, 0..len for rails. */
  along: number;
  dir: 1 | -1;
  score: number;
}

export interface Rider extends Heading {
  spd: number; velx: number; vely: number;
  steer: number; bank: number; carveHold: number;
  hgt: number; vh: number; air: boolean; airT: number; airPeak: number; hangDone: boolean;
  trick: ActiveTrick | null; trickQ: TrickId[]; airTricks: number; trickPts: number;
  /** Rotation of the ski while tricking. */
  spin: number; pitch: number; roll: number;
  /** How far the rider is off the seat, 0..1. */
  throwOut: number;
  /** Which off-the-ski trick comes up next. */
  offSki: number;
  grind: Grind | null;
  boostT: number; boostCd: number;
  wipeT: number; invT: number; wipeDir: 1 | -1; wipeSplash: boolean;
  celebT: number; hopCd: number; bumpCd: number;
  /** Seconds left of the pink rider's slime: the ski wanders and steering goes mushy. */
  drowsy: number;
  chop: number; chopT: number;
  squash: number; stretch: number; trickFlash: number;
  /** Power-ups that stick for the run. `paint` is -1 for none. */
  turbo: number; engine: number; paint: number; mk3: number;
  dist: number;
}

/* ---------------------------------------------------------------- the run */

export interface Run {
  t: number;
  score: number; scoreShown: number; scorePop: number;
  rings: number; ringsTotal: number; quota: number; ringPulse: number; meterFull: boolean;
  ringStreak: number; ringStreakT: number;
  /** Seconds until feeding time. */
  cycleT: number; cycle: number; fedBanks: number;
  laps: number; cpIdx: number; cpNag: number;
  combo: number; streak: number; trickyT: number;
  bestTrick: number; bestTrickName: string;
  tdChain: number; tdChainT: number;
  heat: number; stars: number; tickets: number;
  emergCd: number; deepWarnCd: number;
  hint: { steer: number; trick: number; ring: number; cp: number; hold: number };
  /** Best of all runs, loaded by the app and written back on game over. */
  hi: number; bestT: number; newHi: boolean;
}

/* ---------------------------------------------------------------- the bay */

export interface Palm { x: number; y: number; s: number; lean: number }
export interface Isle extends Pt {
  k: 'island'; id: number; r: number; name: string;
  lighthouse: boolean; home: boolean;
  /** Twelve wobble factors that shape the coast, by world angle. */
  wob: number[];
  palms: Palm[];
}
export interface Ring extends Pt { k: 'ring'; air: boolean; taken: boolean; rT: number; bloom: boolean; temp: boolean }
export interface Ramp extends Pt { k: 'ramp'; face: number; mega: boolean; onWing: boolean }
export interface Buoy extends Pt { k: 'buoy'; nm: boolean }
export interface Log extends Pt { k: 'log'; nm: boolean }
export interface Kelp extends Pt { k: 'kelp'; v: 0 | 1 }
export interface Checkpoint extends Pt { k: 'cp'; idx: number }
export interface Pod extends Pt { k: 'pod'; t: number; active: number }
export interface Fish extends Heading { k: 'fish'; t: number; n: number; scatter: number; seed: number; gone: number }
export interface Swimmer extends Pt { k: 'swim'; hx: number; hy: number; ph: number; cd: number; look: number; panic: number; said: boolean; hide: number }
export interface Wreck extends Pt { k: 'wreck'; ang: number }
export interface Plane extends Pt { k: 'plane'; ang: number; variant: 0 | 1; cd: number }
export interface Sail extends Heading { k: 'sail'; cd: number }
export interface WakeSeg extends Pt { t: number; rx: number; ry: number }
export interface Boat extends Heading { k: 'boat'; cd: number; rampCd: number; segT: number; segs: WakeSeg[]; passed: boolean }
export interface SkiBoat extends Heading {
  k: 'skiboat'; cd: number; rampCd: number; segT: number; segs: WakeSeg[];
  cut: boolean; helpT: number; swing: number; rope: number; air: number; hop: number; whoop: number;
  /** Seconds the skier stays in the water; > 0 means he is off the rope. */
  down: number; lean: number; skx: number; sky: number; jumped: boolean;
}
/** A free-standing rail on posts: a polyline you can jump onto and grind. */
export interface Rail extends Pt {
  k: 'rail'; id: number;
  /** World points along the pipe, at least two; bends are just extra points. */
  pts: { x: number; y: number }[];
  /** Running length at each point; the last one is the total. */
  cum: number[];
  len: number; cd: number;
}
export interface Mine { t: number; fuse: number; r: number; [k: string]: unknown }
export interface Crate extends Pt { k: 'crate'; t: number; taken: boolean; fake: boolean; armed: number; mine: Mine | null }

export interface Bay {
  isles: Isle[]; cps: Checkpoint[];
  rings: Ring[]; ramps: Ramp[]; rails: Rail[]; buoys: Buoy[]; logs: Log[]; kelp: Kelp[];
  pods: Pod[]; fish: Fish[]; swimmers: Swimmer[];
  wrecks: Wreck[]; planes: Plane[]; sails: Sail[]; boats: Boat[]; skiboats: SkiBoat[];
  crates: Crate[];
}

/* ---------------------------------------------------------------- the crowd */

export interface Takedown {
  t: number; dur: number; vx: number; vy: number; spin: number; hgt: number; vh: number;
  yelled: boolean; surfaced: boolean;
  lid: { x: number; y: number; vx: number; vy: number; z: number; vz: number; spin: number; t: number } | null;
}
export interface Npc extends Heading {
  spd: number; tx: number; ty: number; ret: number; after: Ramp | null;
  air: boolean; hgt: number; vh: number; spin: number; spinV: number; wakeT: number;
  skin: number; td: Takedown | null; eek: boolean; passed: boolean;
  /** Seconds of flat-out fleeing from (fleeX, fleeY). */
  fleeT: number; fleeX: number; fleeY: number;
}
export type BeachKind = 'sun' | 'drink' | 'walk' | 'wade';
export interface BeachPerson extends Pt {
  isl: Isle; kind: BeachKind; a: number; rad: number; t: number; scare: number; hide: number; look: number; dir: 1 | -1;
}
export interface Gator extends Heading { isl: Isle; hx: number; hy: number; st: string; t: number; cd: number; leash: number; [k: string]: unknown }
export interface Barra extends Heading { hx: number; hy: number; st: string; t: number; cd: number; ph: number; arc: number; [k: string]: unknown }
export type CopKind = 'police' | 'military' | 'heli';
export interface Cop extends Heading {
  kind: CopKind; spd: number; st: string; t: number; wireCd: number; bombCd: number; giveUp: number; hailT: number;
  wires: number; leaveT: number; searchT: number; scanA: number; rotor: number; snarl: number; top: number; [k: string]: unknown;
}
export interface Wire extends Pt { t: number; [k: string]: unknown }
export interface Raider extends Heading {
  spd: number; st: string; t: number; attacks: number; maxAttacks: number; cool: number; bob: number;
  dodgeCd: number; tauntCd: number; jink: number; [k: string]: unknown;
}
export interface Bomb extends Pt { x0: number; y0: number; tx: number; ty: number; t: number; fly: number; st: string; fuse: number; blink: number; [k: string]: unknown }
export interface Pink extends Heading { spd: number; st: string; t: number; cooCd: number; plantCd: number; bob: number; passes: number; [k: string]: unknown }
export interface Heart extends Pt { t: number; dur: number; vx: number; vy: number; big: boolean; ph: number }
/** The dolphin friend from a mystery crate. */
export interface Companion extends Pt { t: number; ph: number; side: 1 | -1; arc: number; wasUp: boolean; dead: number; sx: number; sy: number }
export interface LootReveal extends Pt { t: number; dur: number; kind: string; name: string; sub: string; col: string }
export interface Sacrifice { t: number; dur: number; dx0: number; dy0: number; mx: number; my: number; sx0: number; sy0: number }
export interface Gull extends Pt { dir: number; t: number; spook: number }
export interface Flyover { t: number; dur: number; ax: number; ay: number; bx: number; by: number }
export interface Leap extends Flyover { showered: boolean }

/* ---------------------------------------------------------------- the shark */

export type SharkMode = 'deep' | 'attack' | 'charge' | 'circle' | 'lunge' | 'breach' | 'eat';
/**
 * The shark's own scratch state. sim/shark.ts and scene/shark.ts own it and may add
 * fields; everything other modules are allowed to read is listed by name.
 */
export interface Shark extends Pt {
  st: SharkMode;
  /** How far behind you it is while attacking. */
  dist: number;
  /** Rings still owed before it dives. */
  need: number;
  /** Seconds it is busy or stunned: it holds its charge and closes slowly. */
  stun: number;
  charge: SharkCharge | null;
  rampage: Rampage | null;
  cameo: { t: number; dur: number; side: 1 | -1 } | null; cwx: number; cwy: number;
  amb: { kind: 'cruise' | 'tail' | 'spy'; t: number; dur: number; ang: number; wx: number; wy: number; hit: boolean } | null;
  lwx: number; lwy: number; lungeT: number; circleT: number; ca: number;
  sub: number; subT: number; burstT: number; snapT: number;
  missCd: number; chargeCd: number; cameoCd: number; ambCd: number;
  warned: boolean; close: boolean; resolved: string | null;
  [k: string]: unknown;
}
export interface SharkCharge { mode: 'maw' | 'sweep' | 'pounce' | 'dash'; phase: string; t: number; outran?: boolean; [k: string]: unknown }
export interface Rampage extends Pt { t: number; phase: string; type: string; tgt: unknown; [k: string]: unknown }
export interface Feast extends Pt { t: number; dur: number; kind: string; label: string; [k: string]: unknown }
export interface Debris extends Pt { t: number; [k: string]: unknown }

/* ---------------------------------------------------------------- effects */

/** A droplet, spark or chip: moves on the water plane with a height above it. */
export interface Part { wx: number; wy: number; vx: number; vy: number; z: number; vz: number; g: number; life: number; col: string; sz: number }
export interface Pop extends Pt { t: string; col: string; sc: number; life: number; rise: number }
export interface Banner { t: string; col: string; life: number; max: number; sub: string; urgent: boolean }
export interface Shockwave extends Pt { r: number; r1: number; t: number; life: number; col: string }
export interface Plume extends Pt { t: number; life: number; size: number }
export interface Ghost extends Pt { hgt: number; spin: number; pitch: number; roll: number; pose: Pose | null; life: number; tt: number }
export interface WakePt extends Pt { rx: number; ry: number; a: number }
/** The big card that announces a new zone. */
export interface ZoneCard { t: number; dur: number; name: string; sub: string }

export interface Fx {
  parts: Part[]; pops: Pop[]; shocks: Shockwave[]; plumes: Plume[]; ghosts: Ghost[]; wake: WakePt[];
  banner: Banner | null; bannerNext: Banner | null; zoneCard: ZoneCard | null;
  shake: number; flash: number; flashCol: string;
  /** Seconds of slow motion left; the clock runs at 0.3 while it lasts. */
  slow: number;
  tintFrom: Tint; tintTo: Tint; tintP: number; tintLevel: number;
  weather: Weather; weatherMix: number;
}

/* ---------------------------------------------------------------- sound */

export type SfxId =
  | 'ring' | 'ringAir' | 'hop' | 'launch' | 'land' | 'trick' | 'trickDone' | 'combo' | 'wipe' | 'boost'
  | 'warn' | 'fed' | 'lunge' | 'chomp' | 'hurdle' | 'over' | 'cp' | 'lap' | 'bump' | 'dolphin' | 'gull' | 'close'
  | 'loseRing' | 'crate' | 'reward' | 'sacrifice' | 'compJoin' | 'barraLeap' | 'barraSplash' | 'siren' | 'hail'
  | 'wireDrop' | 'ticket' | 'lob' | 'fuse' | 'boom' | 'taunt' | 'hiss' | 'gatorBite' | 'thunder' | 'levelUp'
  | 'passBy' | 'shout' | 'whoop' | 'snap' | 'growl' | 'tele' | 'roar' | 'horn' | 'grind' | 'heartbeat';

/** Things the sim asks to be heard or felt. The app plays them; tests just read them. */
export type Cue =
  | { k: 'sfx'; id: SfxId; a?: number; b?: number; c?: number; d?: boolean }
  /** A one-off filtered whoosh, swept from one cutoff to another. */
  | { k: 'noise'; dur: number; vol: number; f0: number; f1: number }
  /** A one-off beep. */
  | { k: 'tone'; f: number; dur: number; wave: 'square' | 'sine' | 'triangle' | 'sawtooth'; vol: number }
  | { k: 'buzz'; ms: number | number[] }
  /** Restart the level's track from bar one. */
  | { k: 'song' };

/* ---------------------------------------------------------------- the game */

export type Mode = 'title' | 'play' | 'pause' | 'over';
export interface Timer { t: number; fn: (g: Game) => void }

/** Steering and gestures for one step, already turned into meaning by app/input.ts. */
export interface Controls {
  /** -1 hard left .. 1 hard right */
  steer: number;
  /** A finger (or key) is being held after an upward swipe: stay off the ski. */
  hold: boolean;
}

export interface Game {
  mode: Mode;
  /** Clock that never stops while the game is on screen; drives blinking and bobbing. */
  t: number;
  /** Bumped by reset(), so views can tell a new run from an old one. */
  runId: number;
  rng: Rng;
  crng: Rng;
  in: Controls;
  rider: Rider;
  run: Run;
  bay: Bay;
  fx: Fx;

  shark: Shark;
  feast: Feast | null; debris: Debris[];
  /** Set while the killing bite plays in slow motion. */
  deathJaw: { t: number } | null;

  npcs: Npc[];
  beach: BeachPerson[]; gators: Gator[]; barras: Barra[];
  cops: Cop[]; wires: Wire[]; sirenT: number; pursuitT: number;
  raider: Raider | null; raiderCd: number; bombs: Bomb[];
  pink: Pink | null; pinkCd: number; hearts: Heart[];
  crateCd: number; loot: LootReveal | null; sac: Sacrifice | null; comp: Companion | null;
  gulls: Gull[]; gullCd: number; flock: Flyover | null; flockCd: number; leap: Leap | null; leapCd: number;
  boltT: number; carveHiss: number; wakeT: number;

  timers: Timer[];
  cues: Cue[];
  /** Why the run ended, and how long ago. */
  over: { why: string; t: number };
  pause: { t: number; resume: number };
}
