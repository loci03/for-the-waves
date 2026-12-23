import { TAU, clamp } from '../core/math';
import { SKY_BANDS, WATER_BANDS, type Pal } from '../core/palette';
import { COAST } from '../sim/land';
import type { Isle } from '../sim/types';
import type { View } from '../scene/view';
import { BAYER, LIGHTS, program, putRgb, uniforms, type GL } from './gl';
import { setLights, type Painter } from './painter';

/** Islands the shader can show at once. They are never packed tighter than this. */
const MAX_ISLES = 8;

const VERT = `
void main() { gl_Position = vec4(vec2(gl_VertexID & 1, gl_VertexID >> 1) * 2. - 1., 0., 1.); }`;

const FRAG = `
precision highp float; precision highp int;
uniform vec2 uSize;
uniform vec2 uRider; uniform vec2 uAt; uniform vec2 uTurn; uniform float uHor; uniform float uTime;
uniform vec3 uSky[${SKY_BANDS}]; uniform vec3 uWater[${WATER_BANDS}];
uniform vec3 uHorizon, uHorizonHi, uSeam1, uSeam2, uGleam;
uniform vec2 uGlint; uniform float uDeep;
uniform vec4 uIsle[${MAX_ISLES}]; uniform float uWob[${MAX_ISLES * 12}]; uniform int uIsles;
out vec4 o;
${BAYER}
${LIGHTS}

float hash(vec2 p) { vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float soft(vec2 p) {
  vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
}
vec2 toWorld(vec2 g) { vec2 d = g - uRider; return uAt + vec2(d.x * uTurn.x - d.y * uTurn.y, d.x * uTurn.y + d.y * uTurn.x); }
vec2 toView(vec2 w) { vec2 d = w - uAt; return uRider + vec2(d.x * uTurn.x + d.y * uTurn.y, -d.x * uTurn.y + d.y * uTurn.x); }

vec3 sky(vec2 g, float dither) {
  if (g.y >= uHor - 6.) return g.y >= uHor - 3. ? uSeam2 : uSeam1;
  if (g.y >= uHor - 14.) return uHorizon;
  if (g.y >= uHor - 18.) return uHorizonHi;
  float t = (g.y + 8.) / (uHor - 10.) * ${SKY_BANDS}.;
  return uSky[int(clamp(floor(t - .5 + dither * .9 + .05), 0., ${SKY_BANDS - 1}.))];
}

// little dashes of light that lie flat on the sea. Each belongs to a spot in the world,
// but is always drawn level, the way pixel water looks right.
vec3 dashes(vec3 c, vec2 g, vec2 w, float cell, float seed, float white, float cyan) {
  vec2 home = floor(w / cell);
  for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) {
    vec2 id = home + vec2(i, j);
    float r = hash(id + seed);
    float life = sin(uTime * (.7 + r) + r * 40.);
    if (life < -.35) continue;
    vec2 at = floor(toView((id + vec2(hash(id + seed + 7.3), hash(id + seed + 3.1))) * cell)) - g;
    float len = floor((4. + r * 11.) * min(1., life + .8));
    float x = -at.x;
    if (at.y == 0. && x >= 0. && x < len) c = mix(c, vec3(.91, .957, 1.), white);
    else if (r < .4 && at.y == -1. && x >= 1. && x < max(3., len - 2.)) c = mix(c, vec3(0., .96, 1.), cyan);
  }
  return c;
}

// how far out from the island's middle this spot is, where 1 is the waterline
float shore(int n, vec2 w) {
  vec2 d = w - uIsle[n].xy;
  float f = fract(atan(d.y, d.x) / ${TAU.toFixed(6)} + 1.) * 12.;
  int i = int(f) % 12;
  float s = fract(f); s = s * s * (3. - 2. * s);
  return length(d) / (uIsle[n].z * ${COAST} * mix(uWob[n * 12 + i], uWob[n * 12 + (i + 1) % 12], s));
}

vec3 land(vec3 c, vec2 g, vec2 w, float dither) {
  for (int n = 0; n < uIsles; n++) {
    vec2 d = w - uIsle[n].xy;
    float reach = uIsle[n].z * 2.4;
    if (dot(d, d) > reach * reach) continue;
    float q = shore(n, w);
    // the jungle stands a few pixels tall: the same shape, lifted, over its own dark side
    float top = shore(n, toWorld(g + vec2(0., 6.)));
    if (top < .62) {
      float leaf = hash(floor(w / 2.) + 11.);
      vec3 green = leaf < .12 ? vec3(.055, .227, .149) : leaf > .9 ? vec3(.114, .42, .282) : vec3(.078, .322, .22);
      return top > .55 && leaf > .45 ? vec3(.114, .42, .282) : green;
    }
    if (q < .62) return vec3(.043, .173, .125);
    if (q < 1.) {
      vec3 dry = vec3(.851, .753, .478), wet = vec3(.722, .604, .353);
      if (q < .66) return vec3(.553, .467, .29);
      vec3 s = q > .82 + (dither - .5) * .06 ? wet : dry;
      if (hash(floor(w)) < .035) s *= .9;
      return s;
    }
    // foam creeps in and out along the sand
    float a = atan(d.y, d.x) * 9.;
    float reachIn = 1.035 + .02 * sin(uTime * 1.3 + a * .5);
    float edge = (q - reachIn) * uIsle[n].z;
    if (edge > -1.1 && edge < .4 && sin(uTime * 2.5 + a) > -.2) return mix(c, vec3(.91, .957, 1.), .75);
    // paradise shallows: turquoise fading to open water, each step checkered into the next
    q += (mod(g.x + g.y, 2.) - .5) * .12;
    vec4 tone = q < 1.3 ? vec4(.282, .871, .8, .5) : q < 1.62 ? vec4(.149, .659, .729, .36) : q < 2.02 ? vec4(.094, .463, .62, .22) : vec4(0.);
    c = mix(c, tone.rgb, tone.a);
  }
  return c;
}

void main() {
  vec2 g = floor(vec2(gl_FragCoord.x, uSize.y - gl_FragCoord.y));
  float dither = bayer4(ivec2(g));
  if (g.y < uHor) { o = vec4(sky(g, dither), 1.); return; }
  vec2 w = toWorld(g + .5);
  float t = (g.y - uHor + 6.) / (uSize.y - uHor) * ${WATER_BANDS - 1}.;
  // broad slow swells lighten and darken the bands, more of it close by
  float swell = soft(w / 74. + vec2(uTime * .05, uTime * .08)) + .5 * soft(w / 31. - vec2(uTime * .11, 0.));
  t -= (swell - .72) * (1.1 + t * .22);
  vec3 c = uWater[int(clamp(floor(t + dither), 0., ${WATER_BANDS - 1}.))];
  // the sun's or moon's road
  if (uGlint.y > 0.) {
    float y = g.y - uHor;
    if (mod(y, 4.) == 2. && mod(y + floor(uTime * 24.) * 4., 12.) < 5.) {
      float wide = min(34., 3. + y * .13 + sin(g.y * .9 + uTime * 5.) * 3.);
      if (abs(g.x - uGlint.x - sin(g.y * .4 + uTime * 3.) * 5.) < max(1., wide * .5)) c = mix(c, uGleam, .34 * uGlint.y);
    }
  }
  c = dashes(c, g, w, 18., 0., .12, .11);
  c = dashes(c, g, w, 24., 51., .22, .24);
  c = land(c, g, w, dither);
  c = mix(c, vec3(.004, .016, .04), uDeep);
  c += glow(g, dither) * (c + .1);
  o = vec4(c, 1.);
}`;

/** What the sky is doing this frame besides its colours. */
export interface SeaLook { t: number; glintX: number; glint: number; deep: number }

/** Paints sky, sea and islands in one go, straight from the world, once per game pixel. */
export class Sea {
  private pr!: WebGLProgram;
  private u!: ReturnType<typeof uniforms>;
  private isle = new Float32Array(MAX_ISLES * 4);
  private wob = new Float32Array(MAX_ISLES * 12);
  private rgb = new Float32Array(Math.max(SKY_BANDS, WATER_BANDS) * 3);

  constructor(private p: Painter) {
    this.setup();
  }
  setup(): void {
    this.pr = program(this.p.gl, VERT, FRAG);
    this.u = uniforms(this.p.gl, this.pr);
  }

  draw(v: View, pal: Pal, look: SeaLook, isles: readonly Isle[]): void {
    this.p.backdrop(v, (gl) => {
      const u = this.u;
      gl.useProgram(this.pr);
      gl.uniform2f(u('uSize'), v.w, v.h);
      gl.uniform2f(u('uRider'), v.px, v.py);
      gl.uniform2f(u('uAt'), v.wx, v.wy);
      gl.uniform2f(u('uTurn'), v.cos, v.sin);
      gl.uniform1f(u('uHor'), v.hor);
      gl.uniform1f(u('uTime'), look.t % 3600);
      this.bands(gl, 'uSky[0]', pal.sky);
      this.bands(gl, 'uWater[0]', pal.water);
      this.colour(gl, 'uHorizon', pal.hor); this.colour(gl, 'uHorizonHi', pal.horHi);
      this.colour(gl, 'uSeam1', pal.seam1); this.colour(gl, 'uSeam2', pal.seam2);
      this.colour(gl, 'uGleam', pal.gl);
      gl.uniform2f(u('uGlint'), look.glintX, look.glint);
      gl.uniform1f(u('uDeep'), clamp(look.deep, 0, 1));
      gl.uniform1i(u('uIsles'), this.packIsles(v, isles));
      gl.uniform4fv(u('uIsle[0]'), this.isle);
      gl.uniform1fv(u('uWob[0]'), this.wob);
      setLights(gl, u, v);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    });
  }
  private bands(gl: GL, name: string, cols: readonly string[]): void {
    for (let i = 0; i < cols.length; i++) putRgb(this.rgb, i * 3, cols[i]!);
    gl.uniform3fv(this.u(name), this.rgb, 0, cols.length * 3);
  }
  private colour(gl: GL, name: string, col: string): void {
    putRgb(this.rgb, 0, col);
    gl.uniform3fv(this.u(name), this.rgb, 0, 3);
  }
  private packIsles(v: View, isles: readonly Isle[]): number {
    let n = 0;
    for (const i of isles) {
      if (n >= MAX_ISLES || !v.sees(i.wx, i.wy, i.r * 2.4)) continue;
      this.isle.set([i.wx, i.wy, i.r, 0], n * 4);
      this.wob.set(i.wob, n * 12);
      n++;
    }
    return n;
  }
}
