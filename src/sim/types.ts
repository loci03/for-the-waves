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
  /** Where it ends for somebody going `dir`, the longest it lasts, and how it throws him off: from that height, that fast. */
  end: number; longest: number; hgt: number; kick: number;
  /** How far off the middle the rider touched down, eased out so nobody is yanked onto the rail. */
  ox: number; oy: number;
}

export interface Rider extends Heading {
  spd: number; velx: number; vely: number;
  steer: number; bank: number;
  /** How far the edge has dug in, 0..1. */
  carveHold: number;
  /** The same with a side to it, -1 to 1, and without the jumps: how far he hangs off the inside. For show. */
  hang: number;
  hgt: number; vh: number; air: boolean; airT: number; airPeak: number; hangDone: boolean;
  trick: ActiveTrick | null; trickQ: TrickId[]; airTricks: number; trickPts: number;
  /** Rotation of the ski while tricking. */
  spin: number; pitch: number; roll: number;
  /** How far the rider is off the seat, 0..1. */
  throwOut: number;
  /** Which off-the-ski trick comes up next. */
  offSki: number;
  grind: Grind | null;
  /** The ramp the ski is climbing right now. */
  ramp: Ramp | null;
  /** The slope of it he came on by: 1 is the one the arrows of `face` run up, -1 the one behind the ridge. */
  slope: number;
  boostT: number; boostCd: number;
  wipeT: number; invT: number; wipeDir: 1 | -1; wipeSplash: boolean;
  celebT: number; hopCd: number; bumpCd: number;
  /** Seconds left of the pink rider's slime: the ski wanders and steering goes mushy. */
  drowsy: number;
  chop: number; chopT: number;
  /** Squashed flat and stretched tall, both 0 to 1. `rebound` is the stretch that follows a hard landing. */
  squash: number; stretch: number; rebound: number; trickFlash: number;
  /** Power-ups that stick for the run. `paint` is -1 for none. */
  turbo: number; engine: number; paint: number; mk3: number;
  dist: number;
}

/* ---------------------------------------------------------------- the run */

export interface Run {
  t: number;
  score: number; scoreShown: number; scorePop: number;
  rings: number; ringsTotal: number; quota: number; ringPulse: number; meterFull: boolean;
  /** From when a ring may be felt again: a whole row of them is a purr, not a drill. */
  ringTap: number;
  ringStreak: number; ringStreakT: number;
  /** Seconds until feeding time. */
  cycleT: number; cycle: number; fedBanks: number;
  laps: number; cpIdx: number; cpNag: number;
  combo: number; streak: number; trickyT: number;
  bestTrick: number; bestTrickName: string;
  tdChain: number; tdChainT: number;
  heat: number; stars: number; tickets: number;
  emergCd: number; deepWarnCd: number;
  hint: { steer: number; trick: number; ring: number; cp: number };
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
/** It points along `face`, up the deck. `hitT` is when somebody last rode it, for the rocking. */
export interface Ramp extends Pt { k: 'ramp'; face: number; mega: boolean; onWing: boolean; hitT: number }
export interface Buoy extends Pt { k: 'buoy'; nm: boolean }
export interface Log extends Pt { k: 'log'; nm: boolean }
export interface Kelp extends Pt { k: 'kelp'; v: 0 | 1 }
export interface Checkpoint extends Pt { k: 'cp'; idx: number }
/** Dolphins at play. They fade in with `active` (0..1) as you come near, and `t` only runs while you watch. */
export interface Pod extends Pt { k: 'pod'; t: number; active: number }
/** A school of `n` baitfish: `scatter` is seconds of panic left (from 1.8), `gone` seconds until it is back after being eaten. */
export interface Fish extends Heading { k: 'fish'; t: number; n: number; scatter: number; seed: number; gone: number }
/** (hx, hy) is where they like to swim. `panic` 0..1 speeds up the paddling; nobody is there while `hide` > 0. */
export interface Swimmer extends Pt {
  k: 'swim'; hx: number; hy: number; ph: number; cd: number; look: number; panic: number; said: boolean; hide: number;
}
export interface Wreck extends Pt { k: 'wreck'; ang: number }
export interface Plane extends Pt { k: 'plane'; ang: number; variant: 0 | 1; cd: number }
export interface Sail extends Heading { k: 'sail'; cd: number }
export interface WakeSeg extends Pt { t: number; rx: number; ry: number }
export interface Boat extends Heading {
  k: 'boat'; cd: number; rampCd: number; segT: number; segs: WakeSeg[]; passed: boolean;
  /** The shark took it: seconds until there is another one, somewhere else. */
  gone: number;
}
export interface SkiBoat extends Heading {
  k: 'skiboat'; cd: number; rampCd: number; segT: number; segs: WakeSeg[];
  cut: boolean; helpT: number; swing: number; rope: number; air: number; hop: number; whoop: number;
  /** Seconds the skier stays in the water; > 0 means he is off the rope. */
  down: number; lean: number; skx: number; sky: number; jumped: boolean;
}
/**
 * A free-standing rail on posts: a polyline you can jump onto and grind.
 * (wx, wy) is its middle, never more than half its length from any point of the pipe.
 */
export interface Rail extends Pt {
  k: 'rail'; id: number;
  /** World points along the pipe, at least two; bends are just extra points. */
  pts: { x: number; y: number }[];
  /** Running length at each point; the last one is the total. */
  cum: number[];
  len: number; cd: number;
}
/** A sprung mine: it blows when `t` reaches `fuse`, and takes everything within `r`. */
export interface Mine { t: number; fuse: number; r: number }
/** `fake` ones are the pink rider's. */
export interface Crate extends Pt { k: 'crate'; taken: boolean; fake: boolean; mine: Mine | null }

export interface Bay {
  isles: Isle[]; cps: Checkpoint[];
  rings: Ring[]; ramps: Ramp[]; rails: Rail[]; buoys: Buoy[]; logs: Log[]; kelp: Kelp[];
  pods: Pod[]; fish: Fish[]; swimmers: Swimmer[];
  wrecks: Wreck[]; planes: Plane[]; sails: Sail[]; boats: Boat[]; skiboats: SkiBoat[];
  crates: Crate[];
}

/* ---------------------------------------------------------------- the crowd */

/** A rival who has been wrecked, cartwheeling until `t` reaches `dur`. */
export interface Takedown {
  t: number; dur: number; vx: number; vy: number;
  /** Turn rate of the loose ski, and its height above the water. */
  spin: number; hgt: number; vh: number;
  /** The rider's head is up and he has had his say. */
  surfaced: boolean;
  /** His helmet, on its own arc: `z` is height, it has turned by `t * spin`. */
  lid: { x: number; y: number; vx: number; vy: number; z: number; vz: number; spin: number; t: number } | null;
}
export interface Npc extends Heading {
  spd: number;
  /** Where he is off to, seconds until he changes his mind, and the ramp he is lining up for. */
  tx: number; ty: number; ret: number; after: Ramp | null;
  /** The one he is climbing. */
  ramp: Ramp | null;
  /** The slope of it he came on by: 1 is the one the arrows of `face` run up, -1 the one behind the ridge. */
  slope: number;
  /** `spin` is an extra turn of the ski while he is in the air. */
  air: boolean; hgt: number; vh: number; spin: number; spinV: number; wakeT: number;
  /** Which of the rivals' colours (NPC_BOX in art/crew.ts) this one wears. */
  skin: number;
  td: Takedown | null;
  /** He has seen the turbo coming; and he has already roared past you this time. */
  eek: boolean; passed: boolean;
  /** Seconds of flat-out fleeing from (fleeX, fleeY). */
  fleeT: number; fleeX: number; fleeY: number;
}
export type BeachKind = 'sun' | 'drink' | 'walk' | 'wade';
/**
 * Stands on island `isl` in compass direction `a`, at share `rad` of the way from its middle to the waterline
 * (waders are just past 1). Running for it while `scare` > 0, out of sight while `hide` > 0.
 */
export interface BeachPerson extends Pt {
  isl: Isle; kind: BeachKind; a: number; rad: number; t: number; scare: number; hide: number; look: number; dir: 1 | -1;
}
export type GatorState = 'bask' | 'stalk' | 'slide' | 'chase' | 'return';
/** Home is (hx, hy), a spot on the waterline of `isl`. It only lies on the sand in 'bask'. */
export interface Gator extends Heading {
  isl: Isle; hx: number; hy: number; st: GatorState; t: number; cd: number;
  /** Seconds of chase left in it, until its next lunge, and left of the lunge itself. */
  leash: number; lunge: number; burst: number;
  /** The wader it is creeping up on while it stalks. */
  prey: BeachPerson | null;
}
export type BarraState = 'patrol' | 'follow' | 'wind' | 'leap';
/** Hunts around (hx, hy). 'wind' is the coil before a strike: show the warning. */
export interface Barra extends Heading {
  hx: number; hy: number; st: BarraState; t: number; cd: number; ph: number; wind: number;
  /** The strike: from (lx, ly) to (tx, ty), `arc` high right now. */
  lx: number; ly: number; tx: number; ty: number; arc: number; hit: boolean;
}
export type CopKind = 'police' | 'military' | 'heli';
/** `search`: lost you and sweeping a cone of light along `h`. `leave`: going home. */
export type CopState = 'chase' | 'search' | 'leave';
export interface Cop extends Heading {
  kind: CopKind; spd: number; top: number; st: CopState; t: number;
  wireCd: number; bombCd: number; hailT: number;
  /** Wires laid so far; after five they lose the trail. */
  wires: number;
  /** Seconds you have been out of reach. */
  giveUp: number;
  leaveT: number; searchT: number; scanA: number;
  /** Angle of the helicopter's blades. */
  rotor: number;
  /** Seconds left tangled in his own wire, slewing round towards `snarlDir`. */
  snarl: number; snarlDir: 1 | -1;
}
/** Razor wire: 34 units either way along (cos ang, sin ang). It flashes while `warn` > 0, and boats are safe till then. */
export interface Wire extends Pt { ang: number; t: number; life: number; warn: number }
/** `aim` is winding up to throw, `ram` a flat-out charge. */
export type RaiderState = 'close' | 'stalk' | 'ram' | 'aim' | 'leave';
export interface Raider extends Heading {
  spd: number; st: RaiderState; t: number; attacks: number; maxAttacks: number;
  /** Seconds until his next move, and left of the wind-up. */
  cool: number; aim: number;
  /** Phase of his bobbing, 0..6; it also decides which side he paces you on. */
  bob: number;
  /** Seconds left of breaking away from your turbo, and to which side. */
  jink: number; jinkDir: 1 | -1;
  dodgeCd: number; tauntCd: number;
}
export interface Bomb extends Pt {
  x0: number; y0: number; tx: number; ty: number;
  /** Seconds into the flight (of `fly`), then into the fuse (of `fuse`). */
  t: number; st: 'fly' | 'fuse'; fly: number; fuse: number;
  /** Height above the water. */
  z: number;
  /** Seconds to the next tick of the fuse. */
  blink: number;
}
/** `slime`: riding at your shoulder with the slime. `plant`: out of sight, laying fake crates. */
export type PinkState = 'come' | 'flyby' | 'admire' | 'slip' | 'plant' | 'slime';
export interface Pink extends Heading {
  spd: number; st: PinkState; t: number;
  /** Until her next heart or shout, and her next fake crate. */
  cooCd: number; plantCd: number;
  /** 0..6; decides which side she paces you on. */
  bob: number;
  /** This drive-by has come close enough to hold its line; and has been hooted at. */
  passedClose: boolean; hooted: boolean;
  /** Seconds she keeps trying to slime you, and how much you have taken: 0.5 is a full dose. */
  slimeT: number; dose: number;
}
/** `ph` is where it is in its flutter, `big` one thrown on a drive-by. Fades out over `dur`. */
export interface Heart extends Pt { t: number; dur: number; vx: number; vy: number; big: boolean; ph: number }
/**
 * The dolphin friend from a mystery crate: `t` seconds left with you, `arc` its height (under water at 0),
 * `ph` the clock of its 1.7 s porpoising, airborne for the first 0.55 of it. While `dead` > 0 it is
 * busy in the sacrifice scene, which it left for from (sx, sy).
 */
export interface Companion extends Pt { t: number; ph: number; side: 1 | -1; arc: number; wasUp: boolean; dead: number; sx: number; sy: number }
export type LootKind = 'turbo' | 'paint' | 'engine' | 'comp';
/** The prize rising out of a crate that was opened at (wx, wy). */
export interface LootReveal extends Pt { t: number; dur: number; kind: LootKind; name: string; sub: string; col: string }
/**
 * Your friend takes the bite. It leaps from (dx0, dy0) and the shark drives in from (sx0, sy0); they meet at
 * (mx, my) at 0.42 of the scene, and it fades away from 0.62 on.
 */
export interface Sacrifice { t: number; dur: number; dx0: number; dy0: number; mx: number; my: number; sx0: number; sy0: number }
/** `spook` > 0: something scared it (from 1.8 s) and it is flapping for its life. */
export interface Gull extends Pt { dir: number; t: number; spook: number }
/** Something crossing from (ax, ay) to (bx, by): the flock overhead, or the dolphins of a Leap. */
export interface Flyover { t: number; dur: number; ax: number; ay: number; bx: number; by: number }
export interface Leap extends Flyover { showered: boolean }

/* ---------------------------------------------------------------- the shark */

/**
 * `deep`: below, going about its day (see rampage, cameo, amb). `attack`: hunting, a fin on your tail.
 * `charge`: one of its four strikes. `circle`, `lunge`, `breach`: round you, gone under, jaws up.
 * `eat`: it has you.
 */
export type SharkMode = 'deep' | 'attack' | 'charge' | 'circle' | 'lunge' | 'breach' | 'eat';
/** What it makes of you in this hunt. */
export interface SharkRead {
  /** The side of you it is working on: -1 left, 1 right. */
  side: 1 | -1;
  /** Seconds you have held your line, and which way you have been leaning lately. */
  steady: number; bias: number;
  /** It never surprises you twice in a row. */
  last: 'ambush' | 'charge' | null;
  /** Seconds to its next pass alongside, and into the one under way: null for none. */
  nextPass: number; pass: number | null;
}
export interface Shark extends Pt {
  st: SharkMode;
  read: SharkRead;
  /** This 'lunge' and 'breach' came out of nowhere: up ahead, at one spot, for you to cut away from. */
  ambush: boolean;
  /** Units behind you while it hunts, 0..280. */
  dist: number;
  /** Rings still owed before it dives. */
  need: number;
  /** Seconds it is busy or stunned: it holds its charge and closes at a fifth of its speed. */
  stun: number;
  /** The strike under way; set for as long as `st` is 'charge'. */
  charge: SharkCharge | null;
  /** At most one of these four while `st` is 'deep'. */
  rampage: Rampage | null; cameo: SharkCameo | null; amb: SharkIdle | null; prowl: SharkProwl | null;
  /** Where the pacing fin of `cameo` is. */
  cwx: number; cwy: number;
  /** Where the jaws come up: swings ahead of you in 'lunge', fixed in 'breach' and 'eat'. */
  lwx: number; lwy: number;
  /** Seconds left of 'lunge' (from 0.85), 'breach' (0.55) or 'eat' (1.3). */
  lungeT: number;
  /** The jaws in 'breach' and 'eat': pixels above the water, 0..34, and whether they have closed. */
  jawRise: number; jawShut: boolean;
  /** Seconds left of 'circle' (from 1.35), and the bearing from you to it (radians, 0 = north, clockwise). */
  circleT: number; ca: number;
  /** Seconds left of a sprint under water: no fin shows while it is > 0. */
  sub: number;
  /** Seconds left of a longer one: you have no idea where it is. The next strike follows. */
  lost: number;
  /** Seconds to the next sprint, burst of speed and snap of the jaws. */
  subT: number; burstT: number; snapT: number;
  /** How often it has looked round for somebody to eat and found nobody. */
  hungry: number;
  /** Seconds left of the last of those snaps. */
  snapped: number;
  /** What it did with the last of them, so that it does something else with the next. */
  lastMeal: MealStyle | null;
  /** Seconds before it may strike again after a miss, before the next charge, cameo or kill, idle sight and prowl. */
  missCd: number; chargeCd: number; cameoCd: number; ambCd: number; prowlCd: number;
  /** Kills one after the other, and all of them in this run. */
  spree: number; kills: number;
  /** Seconds to the next fin of the build-up to feeding time, and to the next heartbeat. */
  finT: number; beatT: number;
  /** Said once a cycle: the water feels cold. Said each time it closes in: it is right behind you. */
  warned: boolean; close: boolean;
  /** How you got over the jaws of this 'breach': high enough to end the hunt, or just clear. */
  resolved: 'hurdle' | 'jumped' | null;
}

/** `maw`: straight up from below. `sweep`: across your bow. `pounce`: a leap onto you. `dash`: flat out at you. */
export type ChargeMode = 'maw' | 'sweep' | 'pounce' | 'dash';
/**
 * All four wind up in 'tele'. Then maw: 'maw' (rising head). dash: 'dash'. sweep: 'sweep' (fin along the
 * lane), 'sweepRise' (out of the water, jaws open). pounce: 'dive' (racing to your side), 'leap' (in the air).
 */
export type ChargePhase = 'tele' | 'maw' | 'dash' | 'sweep' | 'sweepRise' | 'dive' | 'leap';
export interface SharkCharge {
  mode: ChargeMode; phase: ChargePhase;
  /** Seconds left of the phase, its length, and the share of it that is over, 0..1. */
  t: number; dur: number; p: number;
  /** The strike ring: where it is going to bite. It is final once `locked`. */
  aimX: number; aimY: number; locked: boolean;
  /** Dash: seconds it needs to reach the ring, and its direction as a unit vector. */
  tI: number; dx: number; dy: number;
  /** Dash: porpoising, -1 deep under .. 1 clear of the surface. */
  por: number;
  /** Sweep: the lane, from (sx0, sy0) to (ex, ey). Pounce: it dives to (ex, ey) and leaps from (sx0, sy0). */
  sx0: number; sy0: number; ex: number; ey: number;
  /** Which side of you it comes from. */
  side: 1 | -1;
  /** Sweep: its heading once it is out of the water (radians). */
  rise: number;
  /** Pixels the body is above the water: up to 46 in 'sweepRise', 62 in 'leap', else 0. */
  arc: number;
  /** Sweep: how much of the open mouth is turned on you, 0..1. */
  face: number;
  /** Units: how close it is now (sweep only) and the closest it has been. */
  lastDD: number; minDD: number;
  /** You hit the turbo in time; you went over it. */
  outran: boolean; jumped: boolean;
}

/** A fin pacing you 145 units off one shoulder. */
export interface SharkCameo { t: number; dur: number; side: 1 | -1 }
/**
 * It comes for a look at you: 'under' your ski, and if it means it a ring on the water ('rise') and then the 'jaws'.
 * (wx, wy) is where it is, then where it comes up.
 */
export interface SharkProwl extends Pt { phase: 'under' | 'rise' | 'jaws'; t: number; side: 1 | -1; strikes: boolean; resolved: boolean }
/** Something to see in the distance: a fin going by, a tail slapping the water, the head up for a look round, a leap for the fun of it, teeth. */
export interface SharkIdle extends Pt {
  kind: 'cruise' | 'tail' | 'spy' | 'leap' | 'chomp'; t: number; dur: number;
  /** Heading of the cruising fin (radians). */
  ang: number;
  /** One that means you: how fast the water it swims in keeps up with you. */
  stalk?: { vx: number; vy: number };
  /** How far out of the water it is, 0..1. */
  up: number;
}

export type Prey =
  | { type: 'npc'; tgt: Npc } | { type: 'boat'; tgt: Boat } | { type: 'skier'; tgt: SkiBoat } | { type: 'fish'; tgt: Fish }
  | { type: 'gator'; tgt: Gator } | { type: 'pod'; tgt: Pod }
  | { type: 'swim'; tgt: Swimmer } | { type: 'police'; tgt: Cop } | { type: 'raider'; tgt: Raider };
/**
 * How a kill looks: swallowed whole, clamped across the mouth, hull bitten in two, pulled under, rolling over and over. Then the
 * ones with a joke in them: thrown up and caught, taken right out of the water, hit for six with the tail, only the ski eaten
 * while its rider runs for it across the water, and a turn on the end of the tow rope.
 */
export type MealStyle = 'gulp' | 'crosswise' | 'capsize' | 'drag' | 'deathroll' | 'toss' | 'leap' | 'swat' | 'sprint' | 'tow';
/** It is after somebody else. (wx, wy) is the fin; the prey, already out of the game or not, stays in `tgt`. */
export type Rampage = Prey & Pt & {
  /** 'chase' lasts until you have it in front of you, 5 s at most; in 'breach' (`dur`) it eats, at (bx, by). */
  phase: 'chase' | 'breach';
  /** Seconds into the phase, and its length. */
  t: number; dur: number;
  bx: number; by: number;
  style: MealStyle;
  /** Pixels the jaws are above the water, 0..38, and whether they are shut on this beat. */
  rise: number; chomp: boolean;
  /** Which kill of the run this is. */
  kill: number;
  /** Pixels a second it is ploughing on at. */
  vx: number; vy: number;
};

export type FeastKind = CopKind | 'raider';
/** It takes a chaser instead of you, in full view. */
export interface Feast extends Pt {
  t: number; dur: number; kind: FeastKind; label: string;
  /** Up out of the water with the prey in its jaws, shaking it, dragging it under. */
  phase: 'rise' | 'roll' | 'sink';
  /** Heading of the body (radians), and the lean to add to it. */
  ang: number; roll: number;
  /** Pixels above the water, 0..52, and the size of the sprite, 1.4..1.9. */
  rise: number; scale: number;
  /** The jaws are shut on this beat. */
  chomp: boolean;
}
/** Wreckage of a feast. It drifts for 22 seconds. */
/** A splinter, or something with a story: a helmet, a pair of trunks. */
export interface Debris extends Pt { t: number; col: string; what?: 'lid' | 'trunks' }

/* ---------------------------------------------------------------- effects */

/** A droplet, spark or chip: moves on the water plane with a height above it. */
export interface Part { wx: number; wy: number; vx: number; vy: number; z: number; vz: number; g: number; life: number; col: string; sz: number }
export interface Pop extends Pt { t: string; col: string; sc: number; life: number; rise: number }
export interface Banner { t: string; col: string; life: number; max: number; sub: string; urgent: boolean }
export interface Shockwave extends Pt { r: number; r1: number; t: number; life: number; col: string }
export interface Plume extends Pt { t: number; life: number; size: number }
export interface Ghost extends Pt { hgt: number; spin: number; pitch: number; roll: number; pose: Pose | null; life: number; tt: number }
/** `turn` is how hard the ski was on its edge there: below 0 to the left, above 0 to the right. */
export interface WakePt extends Pt { rx: number; ry: number; a: number; turn: number }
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
  | 'passBy' | 'shout' | 'whoop' | 'snap' | 'growl' | 'tele' | 'roar' | 'horn' | 'grind' | 'heartbeat'
  | 'introRoll' | 'introLand' | 'introWave' | 'introJump' | 'introSplash' | 'introFin' | 'introTurbo' | 'introLeap' | 'introJaws' | 'introGo' | 'dial';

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
  /** Different for every run, so views can tell a new one from an old one. */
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
  cops: Cop[]; wires: Wire[]; sirenT: number;
  raider: Raider | null; raiderCd: number; bombs: Bomb[];
  pink: Pink | null; pinkCd: number; hearts: Heart[];
  crateCd: number; loot: LootReveal | null; sac: Sacrifice | null; comp: Companion | null;
  gulls: Gull[]; gullCd: number; flock: Flyover | null; flockCd: number; leap: Leap | null; leapCd: number;
  boltT: number; carveHiss: number; wakeT: number;
  /** The part of a drop of spray that is still to come. */
  sprayCarry: number;

  timers: Timer[];
  cues: Cue[];
  /** Why the run ended, and how long ago. */
  over: { why: string; t: number };
  pause: { t: number; resume: number };
  /** What goes on behind the title. */
  show: Show;
}
/** The little film behind the title. It starts over for as long as nobody taps. */
export interface Show {
  /** Seconds into this round, and how many went before. */
  t: number; round: number;
  /** The wave that is about to throw him into the air. */
  swell: { wx: number; wy: number; h: number; t: number } | null;
  /** The shark on his tail: `right` and `back` of the ski, and how far through its leap (0 while only the fin shows). */
  hunter: { wx: number; wy: number; right: number; back: number; up: number; leap: number } | null;
}
