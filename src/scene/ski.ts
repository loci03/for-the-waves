import { MID_Z, PAINT_BOX, SKI, SKI_BOX, bombIn, gearCubes, riderCubes, type Body } from '../art/ski3d';
import { TAU } from '../core/math';
import { Live } from '../gfx/px';
import { Kiln, type Turn } from '../gfx/voxel';
import { TRICKS } from '../sim/tricks';
import type { Game, Ghost, Pose, Rider } from '../sim/types';
import type { Act } from './moves/crew';
import { stanceOf, type Stance } from './moves/rider';

/* Takes the pictures of the rider and the ski, from the cubes in art/ski3d.ts. What they are doing comes from moves/. */

/** The higher it flies, the closer it is to the camera. */
export const near = (hgt: number): number => 1 + Math.min(0.5, hgt / 130);
/** How far, in cubes, one part has to stand in front of another to get a dark seam. */
const SEAM = 2.8;
const kiln = new Kiln();

/** Which paint box: the standard one, or that of the paint job won from a crate. */
const boxOf = (job: number): Uint32Array => PAINT_BOX[job] ?? SKI_BOX;
export const poseOf = (r: Rider): Pose | null => (r.trick ? TRICKS[r.trick.type].pose : null);
export const isOffSki = (pose: Pose | null): boolean =>
  pose === 'skydive' || pose === 'cancan' || pose === 'heel' || pose === 'nothing';

/** A ski with its bars and nozzle turned by `yaw`, and whoever is on it. */
function pose(hull: Uint32Array, yaw: number, body: Body | null, suit: Uint32Array): void {
  kiln.add(SKI, hull);
  kiln.add(gearCubes(yaw), hull);
  if (body) kiln.add(riderCubes(body), suit);
}

const main = new Live(136, 136);
let stance: Stance;
/** The rider and the ski as they are now. `zoom` is for the camera coming closer. */
export function shootSki(g: Game, zoom: number): Live {
  const r = g.rider, size = zoom * (r.air ? near(r.hgt) : 1);
  stance = stanceOf(g);
  // it stretches off a ramp and slams flat on the way back down
  const across = (1 - 0.1 * r.stretch) * (1 + 0.14 * r.squash), along = (1 + 0.14 * r.stretch) * (1 + 0.05 * r.squash);
  kiln.begin(main, stance.turn, size * across, size * along, size * (1 - 0.2 * r.squash));
  pose(boxOf(r.paint), stance.yaw, stance.body, SKI_BOX);
  return kiln.finish(size * SEAM);
}
/** Where a point of the ski that was just shot is, from its middle: cubes to the right, to the back, and up from the keel. */
export const onSki = (x: number, y: number, z: number): [number, number] => {
  const [a, b] = kiln.spot(x, y, z - MID_Z);
  return [Math.round(a), Math.round(b)];
};

/** A ski in trouble, with or without somebody on it, and somebody without a ski. Nothing of him shows below `floor`. */
const spareSki = new Live(96, 96), spareRider = new Live(80, 80);
export function shootLoose(turn: Turn, size: number, job: number, body: Body | null = null): Live {
  kiln.begin(spareSki, turn, size);
  pose(boxOf(job), 0, body, SKI_BOX);
  return kiln.finish(size * SEAM);
}
export function shootRider(body: Body, turn: Turn, floor?: number): Live {
  kiln.begin(spareRider, turn, 1);
  kiln.add(riderCubes(body, floor), SKI_BOX);
  return kiln.finish(SEAM);
}

/**
 * Pictures that are kept for as long as their owner is drawn and looks the same. Skis far apart in time share a picture, but
 * never within a frame, or one that still waits to be drawn would change.
 */
class Album {
  private pages: { of: object | null; look: string; used: number; pic: Live }[] = [];
  constructor(private readonly size: number) {}
  get(of: object, look: string, shoot: (pic: Live) => void): Live {
    let page = this.pages.find((q) => q.of === of) ?? this.pages.find((q) => q.used < frame - 1);
    if (!page) this.pages.push((page = { of: null, look: '', used: 0, pic: new Live(this.size, this.size) }));
    page.used = frame;
    if (page.of !== of || page.look !== look) { shoot(page.pic); page.of = of; page.look = look; }
    return page.pic;
  }
}
let frame = 0;
/** Call once before anything of a frame is drawn. */
export const nextFrame = (): void => { frame++; };

/** The copies in the trail behind a trick, each as the rider was when it was left behind. */
const trail = new Album(104);
export function shootGhost(o: Ghost, job: number): Live {
  return trail.get(o, `${job}`, (pic) => {
    kiln.begin(pic, { ...stance.turn, spin: o.spin, roll: o.roll }, 1);
    pose(boxOf(job), 0, stance.body, SKI_BOX);
    kiln.finish(SEAM);
  });
}

/** Everybody else on a ski. They move twelve times a second and turn in small steps: a picture lasts until the next of either. */
const others = new Album(96), overboard = new Album(80), BEATS = 12, STEPS = 64;
const beat = (t: number, spin: number): string => `${Math.floor(t * BEATS)},${Math.round((spin / TAU) * STEPS)}`;
export function shootOther(who: object, box: Uint32Array, size: number, t: number, a: Act): Live {
  const big = Math.round(size * 20) / 20;
  return others.get(who, `${beat(t, a.turn.spin)},${big}`, (pic) => {
    kiln.begin(pic, a.turn, big);
    pose(box, a.yaw, a.body, box);
    if (a.bomb && a.body) kiln.add(bombIn(a.body.hands[1]), box);
    kiln.finish(big * SEAM);
  });
}
/** One of them, thrown off. Nothing of him shows below `floor`. */
export function shootOverboard(who: object, box: Uint32Array, t: number, turn: Turn, body: Body, floor?: number): Live {
  return overboard.get(who, beat(t, 0), (pic) => {
    kiln.begin(pic, turn, 1);
    kiln.add(riderCubes(body, floor), box);
    kiln.finish(SEAM);
  });
}
