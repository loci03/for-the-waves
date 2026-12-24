import { TAU, clamp } from '../core/math';
import { FW, SKY_BANDS, WATER_BANDS, type Pal } from '../core/palette';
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
uniform vec3 uHorizon, uHorizonHi, uSeam1, uSeam2, uGleam, uLit, uTrough, uSheen, uFoam;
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

// Long waves rolling in, bent by noise, that grow, taper off at both ends and overtake each other. x is how high the water
// is (0 to about 1), y how much of the dark side of a wave lies here, z how far off its crest is, in pixels.
vec3 swell(vec2 w) {
  vec2 p = w + 60. * vec2(soft(w / 104. + uTime * .025), soft(w / 92. + 31.7 - uTime * .025));
  const vec2 k = vec2(.0068, .0142);
  float x = fract(dot(p, k) - uTime * .21), high = clamp(2.4 * soft(w / 58. - k * uTime * 13.) - .72, 0., 1.);
  // a long slope up to the crest, and a short steep one in front of it
  float back = clamp((x - .22) / .56, 0., 1.), front = clamp((x - .78) / .13, 0., 1.);
  return vec3(high * back * back * (1. - front), high * (x > .78 ? 1. - clamp((x - .78) / .22, 0., 1.) : 0.), high > .4 ? (x - .78) / .0157 : 99.);
}

// Little waves that rise, break and lie down again. Each belongs to a spot in the world, but is always
// drawn level, the way pixel water looks right: an arc of light, its lit face, and the dark behind it.
vec3 wavelets(vec3 c, vec2 g, vec2 w, float cell, float seed, float big) {
  vec2 home = floor(w / cell);
  for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) {
    vec2 id = home + vec2(i, j);
    float r = hash(id + seed), life = fract(uTime * (.17 + r * .16) + r * 9.);
    // gusts: busy in one place, almost smooth in the next
    if (life > .82 || soft(id * cell / 88. + seed + uTime * .03) < .22 + r * .42) continue;
    vec2 at = floor(toView((id + .1 + .8 * vec2(hash(id + seed + 7.3), hash(id + seed + 3.1))) * cell));
    // small far out, where they come out of the haze
    float size = big * (.55 + .45 * clamp((at.y - uHor) / 150., 0., 1.)), up = sin(life / .82 * 3.1416);
    float reach = floor((2.5 + 6. * hash(id + seed + 5.7)) * size * min(1., up * 1.6));
    vec2 d = g - at;
    if (reach < 1. || abs(d.x) > reach || d.y < -1. || d.y > 6.) continue;
    // no two alike: some almost flat, some steep, most of them leaning to one side
    float bow = hash(id + seed + 2.9), top = (hash(id + seed + 4.4) - .5) * .9, k = d.x / reach, n = (k - top) / (1. + (k < top ? top : -top));
    float y = d.y - floor(n * n * (.5 + 1.8 * bow) * size + .3);
    bool breaks = r < .34 && life > .3 && life < .66;
    if (y == 0.) c = mix(c, breaks && abs(k) < .8 ? uFoam : mix(uLit, uGleam, .42), (breaks ? .85 : .62) * (1. - .45 * abs(k)));
    else if (y == 1. && abs(k) < .85) c = breaks && abs(k) < .6 && hash(vec2(d.x + floor(uTime * 7.), r)) < .6 ? mix(c, uFoam, .6) : mix(c, uLit, .55 * up);
    else if (y > 1. && y < 2. + size && abs(k) < .7) c = mix(c, uTrough, .42 * up);
  }
  return c;
}
// points of light that flash up on the peaks
vec3 sparkle(vec3 c, vec2 g, vec2 w) {
  for (int j = 0; j <= 1; j++) for (int i = 0; i <= 1; i++) {
    vec2 n = floor(w / 26. - .5) + vec2(i, j);
    float r = hash(n + 91.), on = sin(uTime * (1.2 + r * 1.5) + r * 60.);
    if (on < .86) continue;
    vec2 d = abs(g - floor(toView((n + .25 + .5 * vec2(r, hash(n + 17.))) * 26.)));
    if (d.x + d.y == 0.) c = mix(c, uGleam, .95);
    else if (on > .95 && d.x + d.y == 1.) c = mix(c, uGleam, .45);
  }
  return c;
}
// The evening sky lies on the far water in level streaks, and the sun or moon pulls a road of them towards you.
vec3 mirror(vec3 c, vec2 g) {
  float y = g.y - uHor, tall = uSize.y - uHor, jag = hash(vec2(y, 3.)), jog = hash(vec2(y, 8.));
  float far = 1. - clamp(y / min(tall * .4, 130.), 0., 1.);
  if (far > 0. && jog < .25 + far) {
    float n = soft(vec2(g.x / (7. + y * .16) + jag * 90. + uTime * (jag - .5) * 1.4, uTime * .5 + jog * 9.));
    if (n < far * .8) c = mix(c, mix(uSheen, uHorizon, far * far), .18 + .47 * far);
  }
  if (uGlint.y > 0.) {
    float wide = 5. + y * .17, off = abs(g.x - uGlint.x - (jog - .5) * (2. + y * .06)) / wide;
    float n = soft(vec2(g.x / (3.5 + y * .035) + jag * 70., uTime * 2.2 + jog * 20.));
    if (off < 1. && jag < .8 && n < (1. - off * .8) * (.66 - .36 * y / tall)) c = mix(c, uGleam, (.72 - .4 * y / tall) * uGlint.y);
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

// how far up the sand the water comes at the moment, in pixels
float swash(vec2 w, float a) { return 2.2 + 2.2 * sin(uTime * 1.15 + a * 3.) + 1.4 * soft(w / 7.); }
// Paradise: the bed shows through, light plays on it, and rollers come in, get steeper and break.
vec3 shallows(vec3 c, vec2 g, vec2 w, float q, float r, float a, float h) {
  float out_ = (q - 1.) * r;
  q += (bayer4(ivec2(g)) - .5) * .085 - h * .035;
  vec4 tone = q < 1.1 ? vec4(.52, .93, .82, .66) : q < 1.26 ? vec4(.29, .87, .8, .58) : q < 1.44 ? vec4(.17, .73, .76, .48)
    : q < 1.66 ? vec4(.11, .58, .7, .38) : q < 1.98 ? vec4(.08, .45, .62, .24) : vec4(0.);
  if (tone.a == 0.) return c;
  c = mix(c, tone.rgb, tone.a);
  float near = clamp((1.95 - q) / .7, 0., 1.);
  // weed and coral heads on the bottom
  float reef = soft(w / 12. + 40.) + .35 * soft(w / 4.5);
  if (q > 1.09 && reef > .93) {
    float bit = hash(floor(w / 2.));
    c = mix(c, reef > 1.02 && hash(floor(w)) > .8 ? vec3(.93, .42, .5) : bit > .5 ? vec3(.05, .34, .4) : vec3(.04, .27, .36), .5 * near);
  }
  // the net of light the ripples throw on the bed
  float net = abs(soft(w / 8. + uTime * vec2(.34, .2)) - soft(w / 9.5 + 17. - uTime * vec2(.22, .3)));
  if (net < .05) c = mix(c, vec3(.78, 1., .93), (net < .022 ? .42 : .2) * near);
  // the rollers
  float ph = fract(out_ / 23. + uTime * .21 + soft(w / 34.) * .9 + a * .16), push = clamp(1. - out_ / 62., 0., 1.);
  float torn = soft(w / 9. + vec2(uTime * .3, 0.));
  if (ph < .05 + .07 * push) { if (torn > .62 - push * .5) c = mix(c, uFoam, .35 + .5 * push); }
  else if (ph < .3 && push > .25) { if (hash(floor(w) + floor(uTime * 3.)) < (.3 - ph) * 1.6 * torn) c = mix(c, uFoam, .55 * push); }
  else if (ph > .86) c = mix(c, uTrough, .16 * push + .05);
  if (out_ < 1.3) c = mix(c, uFoam, .55);
  return c;
}

vec3 land(vec3 c, vec2 g, vec2 w, float dither, float h) {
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
      // each wave runs up the sand, thins out and leaves it dark and shiny
      float up = (1. - q) * uIsle[n].z, run = swash(w, atan(d.y, d.x));
      if (up < run) return up > run - 1. ? uFoam : mix(s, up > run - 2.4 && hash(floor(w) + 5.) < .5 ? uFoam : vec3(.3, .8, .78), .55);
      return up < 5.5 ? mix(s, vec3(.42, .36, .27), .45) : s;
    }
    c = shallows(c, g, w, q, uIsle[n].z, atan(d.y, d.x), h);
  }
  return c;
}

void main() {
  vec2 g = floor(vec2(gl_FragCoord.x, uSize.y - gl_FragCoord.y));
  float dither = bayer4(ivec2(g));
  if (g.y < uHor) { o = vec4(sky(g, dither), 1.); return; }
  vec2 w = toWorld(g + .5);
  vec3 sw = swell(w);
  // broad patches are lighter or darker, like the wind on the sea
  float t = (g.y - uHor + 6.) / (uSize.y - uHor) * ${WATER_BANDS - 1}. - (soft(w / 74. + uTime * .05) - .5) * 3.;
  vec3 c = uWater[int(clamp(floor(t + (dither - .5) * .7 + .5), 0., ${WATER_BANDS - 1}.))];
  float rough = (dither - .5) * .34;
  c = mix(c, uLit, clamp(floor(sw.x * 4.6 + rough * 2.), 0., 4.) * .13);
  c = mix(c, uTrough, clamp(floor(sw.y * 3. + .5 + rough), 0., 3.) * .14);
  // the crest catches the light, and here and there it topples over and leaves foam down its back
  float torn = soft(w / 5. + 9.) * .55 + soft(w / 15. + 4.) * .6, spill = sw.x > .5 ? (torn - .64) * 30. : 0.;
  if (abs(sw.z) < 1.1 && torn > .3) c = mix(c, spill > 0. ? uFoam : uLit, spill > 0. ? .8 : .6);
  else if (sw.z < 0. && -sw.z < spill && hash(floor(w / vec2(2., 1.))) < .75 + sw.z / max(1., spill)) c = mix(c, uFoam, .5);
  c = mirror(c, g);
  c = wavelets(c, g, w, 21., 0., 1.);
  c = wavelets(c, g, w, 34., 51., 1.7);
  c = sparkle(c, g, w);
  c = land(c, g, w, dither, sw.x);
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
      this.colour(gl, 'uGleam', pal.gl); this.colour(gl, 'uFoam', FW);
      this.colour(gl, 'uLit', pal.lit); this.colour(gl, 'uTrough', pal.trough); this.colour(gl, 'uSheen', pal.sheen);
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
