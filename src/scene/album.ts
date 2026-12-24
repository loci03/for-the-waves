import { SEAM, still } from '../art/carve';
import { TAU } from '../core/math';
import { Live, type Px } from '../gfx/px';
import { Kiln, type Turn } from '../gfx/voxel';

/* Everybody in the bay is made of cubes. Here their pictures are taken, and kept until they have to look different. */

let frame = 0;
/** Call once before anything of a frame is drawn. */
export const nextFrame = (): void => { frame++; };

/** Things move twelve times a second and turn in small steps: a picture lasts until the next of either. */
const BEATS = 12, STEPS = 64;
export const beat = (t: number, spin: number, steps = STEPS): string => `${Math.floor(t * BEATS)},${Math.round((spin / TAU) * steps)}`;
/** The nearest of `steps` directions: small things look best from a few sides only. */
export const facing = (spin: number, steps = 16): number => (Math.round((spin / TAU) * steps) / steps) * TAU;

/**
 * Pictures that are kept for as long as their owner is drawn and looks the same. Things far apart in time share a picture,
 * but never within a frame, or one that still waits to be drawn would change.
 */
export class Album {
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

const kiln = new Kiln();
/** Where the camera stands and how big a cube is, in game pixels. `tilt` as in `Kiln.begin`. */
export interface Shot { turn: Turn; size: number; tilt?: number }
/** A picture of `who`, kept in `book` for as long as `look` stays the same. `pose` puts the cubes in place. */
export function shoot(book: Album, who: object, look: string, s: Shot, pose: (k: Kiln) => void): Live {
  return book.get(who, look, (pic) => {
    kiln.begin(pic, s.turn, s.size, s.size, s.size, s.tilt);
    pose(kiln);
    kiln.finish(s.size * SEAM);
  });
}

/** Pictures of small things that there are many of: each is taken once, the first time it is needed, from each of 16 sides. */
export class Flipbook {
  private pages: (Px | undefined)[] = [];
  constructor(private readonly frames: number, private readonly size: number, private readonly pose: (k: Kiln, frame: number) => void) {}
  /** `at` runs from 0 to 1 through the movement, over and over. */
  page(at: number, spin: number): Px {
    const f = Math.floor((at - Math.floor(at)) * this.frames), side = ((Math.round((spin / TAU) * 16) % 16) + 16) % 16, i = f * 16 + side;
    return (this.pages[i] ??= still(48, this.size, { spin: (side / 16) * TAU, pitch: 0, roll: 0 }, (k) => this.pose(k, f / this.frames)));
  }
}
