import { buildPal, type Pal } from '../core/palette';
import { clamp } from '../core/math';
import { WORLD_R } from '../sim/bay';
import type { Painter } from '../gfx/painter';
import { Sea } from '../gfx/sea';
import type { Game } from '../sim/types';
import type { Layout } from '../ui/layout';
import { View } from './view';
import { drawSky, orbs } from './sky';
import { overBay, queueBay, underBay } from './bay';
import { overLife, queueLife, underLife } from './life';
import { overLoot, queueLoot, underLoot } from './loot';
import { overRivals, queueRivals, underRivals } from './rivals';
import { overShark, queueShark, underShark } from './shark';
import { drawRider, underRider } from './rider';
import { nextFrame } from './ski';
import { overFx, underFx } from './fx';
import { overWeather } from './weather';

/** Draws the ride: everything but the controls and gauges on top of it. */
export class Scene {
  readonly view = new View();
  pal: Pal = buildPal(0, { col: null, amt: 0 }, { col: null, amt: 0 }, 1);
  private sea: Sea;
  /** Set for people who asked their phone for less movement. */
  calm = false;

  constructor(private p: Painter) {
    this.sea = new Sea(p);
    p.onRestore = () => this.sea.setup();
  }

  draw(g: Game, L: Layout, camera: { lift: number; dx: number; dy: number }): void {
    const v = this.view, { ride } = L, r = g.rider;
    v.x = ride.x; v.y = ride.y; v.w = ride.w; v.h = ride.h; v.hor = ride.hor;
    v.px = ride.px + camera.dx; v.py = ride.py - Math.round(camera.lift) + camera.dy;
    v.padL = L.clear.x - ride.x; v.padR = ride.x + ride.w - L.clear.x - L.clear.w; v.padB = ride.y + ride.h - L.clear.y - L.clear.h;
    v.aim(r.wx, r.wy, r.h);
    nextFrame();
    // on the title the day runs by quickly behind the logo
    this.pal = buildPal(g.mode === 'title' ? (g.t * 3) % 300 : g.run.t, g.fx.tintFrom, g.fx.tintTo, g.fx.tintP);
    const pal = this.pal, orb = orbs(v, pal);

    queueBay(v, g); queueLife(v, g); queueLoot(v, g); queueRivals(v, g); queueShark(v, g);
    const out = Math.hypot(r.wx, r.wy);
    const deep = g.mode === 'title' ? 0 : clamp((out - (WORLD_R - 150)) / 500, 0, 0.5);
    this.sea.draw(v, pal, { t: g.t, glintX: orb.x, glint: orb.glow, deep }, g.bay.isles);
    this.p.inView(v, () => {
      const p = this.p;
      drawSky(p, v, g, pal);
      p.clip(0, v.hor - 2, v.w, v.h - v.hor + 2);
      underFx(p, v, g, pal);
      underBay(p, v, g); underLife(p, v, g); underLoot(p, v, g); underRivals(p, v, g); underShark(p, v, g);
      underRider(p, v, g);
      v.drawQueue(p, g);
      p.unclip();
      drawRider(p, v, g);
      overBay(p, v, g); overLife(p, v, g); overLoot(p, v, g); overRivals(p, v, g); overShark(p, v, g);
      overFx(p, v, g);
      overWeather(p, v, g, this.calm);
    });
  }
}
