import { describe, expect, it } from 'vitest';
import { NPC_BOX, PINK_BOX, RAIDER_BOX } from '../src/art';
import { PAINT_BOX, SKI, SKI_BOX, gearCubes, riderCubes } from '../src/art/ski3d';
import { SEATED, flail, swim } from '../src/art/poses';
import { Live } from '../src/gfx/px';
import { Kiln, type Turn } from '../src/gfx/voxel';
import type { Act } from '../src/scene/moves/crew';
import { nextFrame } from '../src/scene/album';
import { shootGhost, shootLoose, shootOther, shootRider, shootSki } from '../src/scene/ski';
import { createGame } from '../src/sim/game';
import { newRider } from '../src/sim/rider';
import { TRICKS } from '../src/sim/tricks';
import type { Game, Ghost, TrickId } from '../src/sim/types';

const kiln = new Kiln(), FLAT: Turn = { spin: 0, pitch: 0, roll: 0 };
function shoot(turn: Partial<Turn> = {}, box = SKI_BOX): Live {
  const px = new Live(136, 136);
  kiln.begin(px, { ...FLAT, ...turn }, 1);
  kiln.add(SKI, box);
  kiln.add(gearCubes(0), box);
  kiln.add(riderCubes(SEATED), SKI_BOX);
  return kiln.finish(3);
}
/** Is the whole picture inside its frame, with nothing cut off at an edge? */
const whole = ({ box: b, w, h }: Live): boolean => b.w > 8 && b.x > 1 && b.y > 1 && b.x + b.w < w - 1 && b.y + b.h < h - 1;
/** The rider in the middle of a trick, `p` of the way through it. */
const g = createGame({ seed: 7 });
function during(type: TrickId, p: number, hgt: number): Game {
  const r = (g.rider = newRider()), t = TRICKS[type];
  Object.assign(r, { air: true, airT: 1, airPeak: hgt, hgt, trick: { type, t: p * t.dur, dur: t.dur, reps: 1, held: 0, back: false } });
  g.mode = 'play'; g.run.t = 9; g.t = 20 + p;
  t.move(r, p, Math.sin(p * Math.PI), 1);
  return g;
}
const act = (spin: number, roll = 0): Act => ({ body: SEATED, turn: { spin, pitch: 0, roll }, yaw: 0 });

describe('the ski made of cubes', () => {
  it('is the same on the left and on the right', () => {
    const { d, w, h } = shoot();
    // light falls from the left, so only the shape is compared
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) expect(!!d[y * w + x]).toBe(!!d[y * w + w - 1 - x]);
  });
  it('is slim: well over twice as long as it is wide', () => {
    const px = new Live(136, 136);
    kiln.begin(px, FLAT, 1); kiln.add(SKI, SKI_BOX);
    const { box } = kiln.finish(3);
    expect(box.h / box.w).toBeGreaterThan(2.2);
  });
  it('shows the lamps on its belly only when it is upside down', () => {
    const lamps = (px: Live): boolean => px.d.some((c) => (c & 255) > 170 && ((c >> 8) & 255) > 170 && ((c >> 16) & 255) < 90);
    expect([{}, { roll: Math.PI }, { pitch: Math.PI }].map((t) => lamps(shoot(t)))).toEqual([false, true, true]);
  });
  it('is never a thin line, however it is turned: that hid the tricks before', () => {
    for (let a = 0; a < 6.3; a += 0.2) {
      for (const t of [{ pitch: a }, { roll: a }, { spin: a, roll: 1.57 }, { spin: a, pitch: 1.57 }]) {
        const { box } = shoot(t);
        expect(Math.min(box.w, box.h)).toBeGreaterThan(14);
      }
    }
  });
  it('wears every paint job and every rival its own colours', () => {
    const boxes = [SKI_BOX, ...PAINT_BOX, ...NPC_BOX, PINK_BOX, RAIDER_BOX];
    expect(new Set(boxes.map((b) => shoot({}, b).d.join())).size).toBe(boxes.length);
  });
});

describe('its pictures in the game', () => {
  it('never cuts anything off, in any trick at any height', () => {
    for (const type of Object.keys(TRICKS) as TrickId[]) for (const hgt of [10, 60, 220]) for (let p = 0; p <= 1; p += 0.125) {
      const g = during(type, p, hgt), r = g.rider;
      r.stretch = 1;
      expect(whole(shootSki(g, 1)), `${type} at ${p}`).toBe(true);
      nextFrame();
      const o: Ghost = { wx: 0, wy: 0, hgt, spin: r.spin, pitch: r.pitch, roll: r.roll, pose: TRICKS[type].pose, life: 1, tt: 0 };
      expect(whole(shootGhost(o, -1)), `the trail of ${type} at ${p}`).toBe(true);
    }
    for (let a = 0; a < 6.3; a += 0.3) {
      nextFrame();
      expect(whole(shootLoose({ spin: a, pitch: 0, roll: a * 2 }, 1.2, 0, SEATED))).toBe(true);
      expect(whole(shootRider(flail(a), { spin: a, pitch: a, roll: 0 }))).toBe(true);
      expect(whole(shootRider(swim(a), { spin: a, pitch: 0, roll: 0 }, 5))).toBe(true);
      expect(whole(shootOther({}, SKI_BOX, 1.45, a, act(a, a * 2)))).toBe(true);
    }
  });
  it('keeps the camera close on the title inside the frame too', () => {
    g.mode = 'title';
    Object.assign((g.rider = newRider()), { bank: 1, squash: 1 });
    expect(whole(shootSki(g, 4 / 3))).toBe(true);
  });
  it('gives everyone in a frame a picture of their own, and takes a new one only for the next beat or a turn', () => {
    const [a, b] = [{}, {}];
    nextFrame();
    const one = shootOther(a, SKI_BOX, 0.9, 1, act(0)), two = shootOther(b, SKI_BOX, 0.9, 1, act(1)), taken = one.rev;
    expect(two).not.toBe(one);
    nextFrame();
    expect(shootOther(a, SKI_BOX, 0.9, 1.01, act(0.01))).toBe(one);
    expect(one.rev).toBe(taken);
    shootOther(a, SKI_BOX, 0.9, 1.01, act(0.5));
    expect(one.rev).toBe(taken + 1);
    shootOther(a, SKI_BOX, 0.9, 1.2, act(0.5));
    expect(one.rev).toBe(taken + 2);
  });
  it('does not pile up pictures of those who are gone', () => {
    const seen = new Set<Live>();
    for (let i = 0; i < 100; i++) { nextFrame(); seen.add(shootOther({}, SKI_BOX, 0.9, i, act(i))); }
    expect(seen.size).toBeLessThan(6);
  });
});
