import { describe, expect, it } from 'vitest';
import { NPC_BOX, PINK_BOX, RAIDER_BOX } from '../src/art';
import { PAINT_BOX, SKI, SKI_BOX, riderCubes, type Shape } from '../src/art/ski3d';
import { Live } from '../src/gfx/px';
import { Kiln, type Turn } from '../src/gfx/voxel';
import { shootEmpty, shootGhost, shootOther, shootRider, shootSki, nextFrame } from '../src/scene/ski';
import { newRider } from '../src/sim/rider';
import { TRICKS } from '../src/sim/tricks';
import type { Ghost, Rider, TrickId } from '../src/sim/types';

const POSES: Shape[] = ['seat', 'tuck', 'super', 'oneh', 'nac', 'cancan', 'heel', 'skydive', 'nothing', 'cheer'];
const kiln = new Kiln(), FLAT: Turn = { spin: 0, pitch: 0, roll: 0 };
function shoot(shape: Shape, turn: Partial<Turn> = {}, box = SKI_BOX): Live {
  const px = new Live(136, 136);
  kiln.begin(px, { ...FLAT, ...turn }, 1.5);
  kiln.add(SKI, box);
  kiln.add(riderCubes(shape), SKI_BOX);
  return kiln.finish(4);
}
/** Is the whole picture inside its frame, with nothing cut off at an edge? */
const whole = ({ box: b, w, h }: Live): boolean => b.w > 8 && b.x > 1 && b.y > 1 && b.x + b.w < w - 1 && b.y + b.h < h - 1;
/** The rider in the middle of a trick, `p` of the way through it. */
function during(type: TrickId, p: number, hgt: number): Rider {
  const r = newRider(), t = TRICKS[type];
  Object.assign(r, { air: true, hgt, trick: { type, t: p * t.dur, dur: t.dur, reps: 1, held: 0, back: false } });
  t.move(r, p, Math.sin(p * Math.PI), 1);
  return r;
}

describe('the ski made of cubes', () => {
  it('is the same on the left and on the right', () => {
    const { d, w, h } = shoot('seat');
    // light falls from the left, so only the shape is compared
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) expect(!!d[y * w + x]).toBe(!!d[y * w + w - 1 - x]);
  });
  it('shows the lamps on its belly only when it is upside down', () => {
    const lamps = (px: Live): boolean => px.d.some((c) => (c & 255) > 170 && ((c >> 8) & 255) > 170 && ((c >> 16) & 255) < 90);
    expect([{}, { roll: Math.PI }, { pitch: Math.PI }].map((t) => lamps(shoot('seat', t)))).toEqual([false, true, true]);
  });
  it('is never a thin line, however it is turned: that hid the tricks before', () => {
    for (let a = 0; a < 6.3; a += 0.2) {
      for (const t of [{ pitch: a }, { roll: a }, { spin: a, roll: 1.57 }, { spin: a, pitch: 1.57 }]) {
        const { box } = shoot('seat', t);
        expect(Math.min(box.w, box.h)).toBeGreaterThan(17);
      }
    }
  });
  it('looks different in every pose', () => {
    expect(new Set(POSES.map((s) => shoot(s).d.join())).size).toBe(POSES.length);
  });
  it('wears every paint job and every rival its own colours', () => {
    const boxes = [SKI_BOX, ...PAINT_BOX, ...NPC_BOX, PINK_BOX, RAIDER_BOX];
    expect(new Set(boxes.map((b) => shoot('seat', {}, b).d.join())).size).toBe(boxes.length);
  });
});

describe('its pictures in the game', () => {
  it('never cuts anything off, in any trick at any height', () => {
    for (const type of Object.keys(TRICKS) as TrickId[]) for (const hgt of [10, 60, 220]) for (let p = 0; p <= 1; p += 0.125) {
      const r = during(type, p, hgt);
      expect(whole(shootSki({ ...r, stretch: 1 }, 1)), `${type} at ${p}`).toBe(true);
      nextFrame();
      const o: Ghost = { wx: 0, wy: 0, hgt, spin: r.spin, pitch: r.pitch, roll: r.roll, pose: TRICKS[type].pose, life: 1, tt: 0 };
      expect(whole(shootGhost(o, -1)), `the trail of ${type} at ${p}`).toBe(true);
    }
    for (let a = 0; a < 6.3; a += 0.3) {
      nextFrame();
      expect(whole(shootEmpty({ spin: a, pitch: 0, roll: a * 2 }, 1.8, 0))).toBe(true);
      expect(whole(shootRider('loose', { spin: a, pitch: a, roll: 0 }))).toBe(true);
      expect(whole(shootOther({}, SKI_BOX, 1.3 * 1.45, a, a * 2))).toBe(true);
    }
  });
  it('keeps the camera close on the title inside the frame too', () => {
    expect(whole(shootSki({ ...newRider(), bank: 1, squash: 1 }, 4 / 3))).toBe(true);
  });
  it('gives everyone in a frame a picture of their own, and takes a new one only when they turn', () => {
    const [a, b] = [{}, {}];
    nextFrame();
    const one = shootOther(a, SKI_BOX, 1.3, 0), two = shootOther(b, SKI_BOX, 1.3, 1), taken = one.rev;
    expect(two).not.toBe(one);
    nextFrame();
    expect(shootOther(a, SKI_BOX, 1.3, 0.01)).toBe(one);
    expect(one.rev).toBe(taken);
    shootOther(a, SKI_BOX, 1.3, 0.5);
    expect(one.rev).toBe(taken + 1);
  });
  it('does not pile up pictures of those who are gone', () => {
    const seen = new Set<Live>();
    for (let i = 0; i < 100; i++) { nextFrame(); seen.add(shootOther({}, SKI_BOX, 1.3, i)); }
    expect(seen.size).toBeLessThan(6);
  });
});
