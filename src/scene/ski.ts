import { MID_Z, PAINT_BOX, SKI, SKI_BOX, riderCubes, type Shape } from '../art/ski3d';
import { TAU, clamp } from '../core/math';
import { Live } from '../gfx/px';
import { Kiln, type Turn } from '../gfx/voxel';
import { TRICKS } from '../sim/tricks';
import type { Ghost, Pose, Rider } from '../sim/types';

/* Takes the pictures of the rider and the ski, from the cubes in art/ski3d.ts. */

/** Game pixels per cube on the water. */
export const SIZE = 1.5;
/** The higher it flies, the closer it is to the camera. */
export const near = (hgt: number): number => 1 + Math.min(0.5, hgt / 130);
/** How far, in cubes, one part has to stand in front of another to get a dark seam. */
const SEAM = 2.5;
const kiln = new Kiln();
const UPRIGHT: Turn = { spin: 0, pitch: 0, roll: 0 };

/** Which paint box: the standard one, or that of the paint job won from a crate. */
const boxOf = (job: number): Uint32Array => PAINT_BOX[job] ?? SKI_BOX;
export const poseOf = (r: Rider): Pose | null => (r.trick ? TRICKS[r.trick.type].pose : null);
export const isOffSki = (pose: Pose | null): boolean =>
  pose === 'skydive' || pose === 'cancan' || pose === 'heel' || pose === 'nothing';

/** How far into the pose the rider is. Quickly there and quickly back, so that the pose itself is what you see. */
function reach(r: Rider, pose: Pose): number {
  if (isOffSki(pose)) return r.throwOut;
  return clamp(Math.sin(clamp(r.trick!.t / r.trick!.dur, 0, 1) * Math.PI) * 2.2, 0, 1);
}

/** How the ski lies: turned by the trick, or leaning into the bend, nose up with speed and off a wave. */
function lie(r: Rider): Turn {
  if (r.trick || r.spin || r.pitch || r.roll) {
    // lifting the nose shows a nac-nac's leg going over; the classic's flat picture could not tell up from down
    return { spin: r.spin, pitch: poseOf(r) === 'nac' ? -r.pitch : r.pitch, roll: r.roll };
  }
  if (r.air) return { spin: 0, pitch: clamp(-r.vh / 420, -0.42, 0.3), roll: r.bank * 0.35 };
  return { spin: r.bank * 0.48, pitch: -clamp(r.spd / 2600, 0, 0.1), roll: r.bank * 0.42 };
}

const main = new Live(136, 136);
/** The rider and the ski as they are now. `zoom` is for the camera coming closer. */
export function shootSki(r: Rider, zoom: number): Live {
  const pose = poseOf(r), size = SIZE * zoom * (r.air ? near(r.hgt) : 1);
  // it stretches off a ramp, slams flat on the way back down, and crouches under the turbo
  const low = r.boostT > 0 && !r.air ? 0.9 : 1;
  const across = (1 - 0.14 * r.stretch) * (1 + 0.22 * r.squash), along = (1 + 0.2 * r.stretch) * (1 + 0.08 * r.squash);
  kiln.begin(main, lie(r), size * across, size * along, size * low * (1 - 0.35 * r.squash));
  kiln.add(SKI, boxOf(r.paint));
  if (pose) kiln.add(riderCubes(pose, reach(r, pose)), SKI_BOX);
  else if (r.celebT > 0 && !r.air) kiln.add(riderCubes('cheer', clamp(r.celebT * 5, 0, 1)), SKI_BOX);
  else kiln.add(riderCubes('seat'), SKI_BOX);
  return kiln.finish(size * SEAM);
}
/** Where a point of the ski that was just shot is, from its middle: cubes to the right, to the back, and up from the keel. */
export const onSki = (x: number, y: number, z: number): [number, number] => {
  const [a, b] = kiln.spot(x, y, z - MID_Z);
  return [Math.round(a), Math.round(b)];
};

/** The ski with nobody on it, and somebody without a ski. */
const spareSki = new Live(80, 80), spareRider = new Live(64, 64);
export function shootEmpty(turn: Turn, size: number, job: number): Live {
  kiln.begin(spareSki, turn, size);
  kiln.add(SKI, boxOf(job));
  return kiln.finish(size * SEAM);
}
export function shootRider(shape: Shape, turn: Turn = UPRIGHT): Live {
  kiln.begin(spareRider, turn, SIZE);
  kiln.add(riderCubes(shape), SKI_BOX);
  return kiln.finish(SIZE * SEAM);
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

/** The copies in the trail behind a trick. */
const trail = new Album(88);
export function shootGhost(o: Ghost, job: number): Live {
  return trail.get(o, `${job}`, (pic) => {
    kiln.begin(pic, { spin: o.spin, pitch: o.pose === 'nac' ? -o.pitch : o.pitch, roll: o.roll }, SIZE);
    kiln.add(SKI, boxOf(job));
    kiln.add(riderCubes(o.pose ?? 'seat'), SKI_BOX);
    kiln.finish(SIZE * SEAM);
  });
}

/** Everybody else on a ski. They turn in small steps, and a new picture is only taken for the next one. */
const others = new Album(80), STEPS = 64;
const stepped = (a: number): number => ((Math.round((a / TAU) * STEPS) % STEPS) + STEPS) % STEPS;
export function shootOther(who: object, box: Uint32Array, size: number, spin: number, roll = 0, seated = true): Live {
  const s = stepped(spin), r = stepped(roll), big = Math.round(size * 20) / 20;
  return others.get(who, `${s},${r},${big},${seated}`, (pic) => {
    kiln.begin(pic, { spin: (s / STEPS) * TAU, pitch: 0, roll: (r / STEPS) * TAU }, big);
    kiln.add(SKI, box);
    if (seated) kiln.add(riderCubes('seat'), box);
    kiln.finish(big * SEAM);
  });
}
