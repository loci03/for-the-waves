import type { TrickId } from '../sim/types';
import { clamp, follow } from '../core/math';
import { trickForSwipe } from '../sim/tricks';

/** What the hands ask for. The app decides what it means in the mode it is in. */
export interface Hands {
  /** A finger went down at (x, y) in points. Return true if a button took it. */
  press(x: number, y: number): boolean;
  /** Is the ski in the air, so a flick is a trick? */
  airborne(): boolean;
  tap(): void;
  trick(wish: TrickId[]): void;
  offSki(): void;
  boost(): void;
  steered(): void;
  key(code: string): boolean;
}

/* All in points, so a thumb moves the same distance on every screen. (The classic measured
   in its own pixels, 1.46 points each on an iPhone 15 Pro.) */
const FULL_LOCK = 61, FLICK = 38, TAP_MOVE = 13, HELD_MOVE = 58, POINT_PER_CLASSIC = 1.456;
const TAP_MS = 230, HELD_MS = 300, TRAIL_MS = 150, NEXT_FLICK_MS = 220;
/** An upward flick whose finger stays down this long means: stay off the ski. */
const HOLD_MS = 130;

/** Times inside a finger are the touch's own, so a stutter of the page does not stretch a tap into a press. */
interface Finger {
  id: number; x: number; y: number; x0: number; y0: number; t0: number; moved: number;
  trail: { x: number; y: number; t: number }[];
}
/** An upward flick that might still turn out to be a hold. */
interface Rising { id: number; t: number; dx: number; dy: number }

const STEER_LEFT = ['ArrowLeft', 'KeyA'], STEER_RIGHT = ['ArrowRight', 'KeyD'];

export class Input {
  steer = 0;
  private fingers: Finger[] = [];
  private rising: Rising | null = null;
  /** The finger that keeps the rider off the ski (the up key is -1). The other thumb may go on steering meanwhile. */
  private holder: number | null = null;
  private nextFlick = 0;
  private keys = new Set<string>();

  constructor(private el: HTMLElement, private hands: Hands) {
    el.addEventListener('pointerdown', (e) => this.down(e), { passive: false });
    el.addEventListener('pointermove', (e) => this.move(e), { passive: false });
    el.addEventListener('pointerup', (e) => this.up(e, false));
    el.addEventListener('pointercancel', (e) => this.up(e, true));
    for (const ev of ['contextmenu', 'touchstart', 'gesturestart', 'dblclick'] as const) {
      el.addEventListener(ev, (e) => e.preventDefault(), { passive: false });
    }
    el.addEventListener('touchstart', (e) => this.recount(e.touches.length), { passive: true });
    addEventListener('keydown', (e) => this.keyDown(e));
    addEventListener('keyup', (e) => { this.keys.delete(e.code); if (e.code === 'ArrowUp') this.lift(-1); });
    addEventListener('blur', () => this.clear());
  }

  /** Is the rider to stay off the ski? */
  get hold(): boolean { return this.holder !== null; }

  /** Forgets every finger and key. iOS may never tell us that a touch ended when a call comes in. */
  clear(): void {
    this.fingers.length = 0; this.keys.clear();
    this.rising = null; this.holder = null; this.steer = 0;
  }
  /** For the same reason: when fewer fingers are on the glass than we know of, the oldest are long gone. */
  private recount(touches: number): void {
    while (this.fingers.length > touches) this.lift(this.fingers.shift()!.id, true);
  }

  /** Once a frame: turns the held finger or keys into a steering angle. */
  update(dt: number): void {
    const now = performance.now(), air = this.hands.airborne();
    const f = this.fingers[0];
    let s = 0;
    if (f) {
      s = clamp((f.x - f.x0) / FULL_LOCK, -1, 1);
      f.x0 = follow(f.x0, f.x, 2.4, dt); // the middle drifts to the finger, so a hold straightens out
    }
    // in the air the arrow keys are tricks, A and D still steer
    if (STEER_LEFT.some((k) => this.keys.has(k) && !(air && k === 'ArrowLeft'))) s = -1;
    if (STEER_RIGHT.some((k) => this.keys.has(k) && !(air && k === 'ArrowRight'))) s = 1;
    this.steer = s;
    if (this.rising && now - this.rising.t >= HOLD_MS) {
      if (air) { this.holder = this.rising.id; this.hands.offSki(); }
      this.rising = null;
    }
  }

  private down(e: PointerEvent): void {
    e.preventDefault();
    const x = e.offsetX, y = e.offsetY;
    if (this.hands.press(x, y)) return;
    try { this.el.setPointerCapture(e.pointerId); } catch { /* the touch has already gone */ }
    const t = e.timeStamp;
    this.fingers.push({ id: e.pointerId, x, y, x0: x, y0: y, t0: t, moved: 0, trail: [{ x, y, t }] });
  }
  private move(e: PointerEvent): void {
    const f = this.fingers.find((it) => it.id === e.pointerId);
    if (!f) return;
    e.preventDefault();
    const t = e.timeStamp;
    f.x = e.offsetX; f.y = e.offsetY;
    f.moved = Math.max(f.moved, Math.abs(f.x - f.x0), Math.abs(f.y - f.y0));
    if (f === this.fingers[0] && f.moved > 12) this.hands.steered();
    f.trail.push({ x: f.x, y: f.y, t });
    while (f.trail.length > 2 && t - f.trail[0]!.t > TRAIL_MS) f.trail.shift();
    if (this.rising?.id === f.id) {
      // it can still grow into a hard flick, but a thumb swings round as it goes: that does not change the way it was meant
      this.rising.dy = Math.min(this.rising.dy, f.y - f.trail[0]!.y);
      return;
    }
    if (this.hands.airborne() && t >= this.nextFlick && f.trail.length > 1) this.flick(f, t);
  }
  /** Any finger can flick: steer with one thumb and do tricks with the other. */
  private flick(f: Finger, t: number): void {
    const a = f.trail[0]!, dx = f.x - a.x, dy = f.y - a.y;
    if (Math.max(Math.abs(dx), Math.abs(dy)) <= FLICK) return;
    const held = t - f.t0 > HELD_MS && f.moved > HELD_MOVE;
    this.nextFlick = t + NEXT_FLICK_MS;
    if (dy < 0 && Math.abs(dx) < Math.abs(dy) * 0.55) this.rising = { id: f.id, t: performance.now(), dx, dy };
    else this.hands.trick(wishes(dx, dy, held));
    f.trail = [{ x: f.x, y: f.y, t }];
  }
  private up(e: PointerEvent, cancelled: boolean): void {
    const i = this.fingers.findIndex((it) => it.id === e.pointerId);
    if (i < 0) return;
    const f = this.fingers[i]!;
    this.fingers.splice(i, 1);
    const next = this.fingers[0];
    if (i === 0 && next) next.x0 = next.x; // the other thumb takes over from where it is, without a jerk
    this.lift(f.id, cancelled);
    if (!cancelled && e.timeStamp - f.t0 < TAP_MS && f.moved < TAP_MOVE) this.hands.tap();
  }
  /** The finger (or the up key, id -1) let go: a quick upward flick is a flip after all, a hold is over. */
  private lift(id: number, cancelled = false): void {
    const r = this.rising;
    if (r?.id === id) {
      this.rising = null;
      // the swipe up that leaves the app is taken away from us half way: not a trick
      if (!cancelled) this.hands.trick(wishes(r.dx, r.dy, false));
    }
    if (this.holder === id) this.holder = null;
  }

  private keyDown(e: KeyboardEvent): void {
    if (e.repeat || e.metaKey || e.ctrlKey) return;
    this.keys.add(e.code);
    if (/^Arrow|Space/.test(e.code)) e.preventDefault();
    if (this.hands.key(e.code)) return;
    if (this.hands.airborne()) {
      if (e.code === 'ArrowLeft') this.hands.trick(['spinL']);
      else if (e.code === 'ArrowRight') this.hands.trick(['spinR']);
      else if (e.code === 'ArrowDown') this.hands.trick(['front']);
      else if (e.code === 'ArrowUp') this.rising = { id: -1, t: performance.now(), dx: 0, dy: -50 };
      else if (e.code === 'Space') this.hands.tap();
    } else if (['ArrowUp', 'KeyW', 'Space'].includes(e.code)) this.hands.tap();
    if (e.code === 'ShiftLeft' || e.code === 'ShiftRight') this.hands.boost();
  }
}
const wishes = (dx: number, dy: number, held: boolean): TrickId[] => {
  const x = dx / POINT_PER_CLASSIC, y = dy / POINT_PER_CLASSIC;
  return trickForSwipe(x, y, Math.hypot(x, y), held);
};
