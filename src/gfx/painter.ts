import { parseColor } from '../core/color';
import { MAX_LIGHTS, type View } from '../scene/view';
import { Atlas } from './atlas';
import { BAYER, LIGHTS, program, putRgb, texture, uniforms, type GL } from './gl';
import type { Live, Px } from './px';

const enum Mode { Flat = 0, Img = 1, Lit = 2, Sil = 3 }
const MAX_QUADS = 6000, FLOATS = 6;
const WHITE = '#fff', STRAIGHT = [1, 0, 0, 1, 0, 0];
/** The key light comes from the upper left of the screen, and does not turn with anything. */
const KEY = -2.356;
/** Its direction on a sprite moves in steps, so shading does not crawl while something turns slowly. */
const LIGHT_STEPS = 12;

const VERT = `
layout(location=0) in vec2 aPos;
layout(location=1) in vec2 aUv;
layout(location=2) in vec4 aCol;
layout(location=3) in uvec4 aMode;
uniform vec2 uSize;
// the same at all four corners, but not "flat": phones rewrite the whole index list for that on every call
out vec2 vUv; out vec4 vCol; out float vMode; out vec2 vKey;
void main() {
  gl_Position = vec4(aPos.x / uSize.x * 2. - 1., 1. - aPos.y / uSize.y * 2., 0., 1.);
  vUv = aUv; vCol = aCol; vMode = float(aMode.x);
  float a = float(aMode.y) * ${((Math.PI * 2) / LIGHT_STEPS).toFixed(6)} + ${KEY.toFixed(4)};
  vKey = vec2(cos(a), sin(a));
}`;
const FRAG = `
precision highp float; precision highp int;
in vec2 vUv; in vec4 vCol; in float vMode; in vec2 vKey;
uniform sampler2D uCol; uniform sampler2D uShape; uniform sampler2D uTint;
uniform vec2 uSize; uniform float uK; uniform vec2 uRide;
out vec4 o;
${BAYER}
${LIGHTS}
const vec3 HI = vec3(255., 246., 226.) / 255., LO = vec3(20., 22., 46.) / 255.;
float lum(vec3 c) { return dot(c, vec3(.3, .59, .11)); }
vec3 shade(vec3 c, ivec2 t) {
  vec4 s = texelFetch(uShape, t, 0);
  if (s.a == 0.) return c;
  float facing = dot((s.rg * 255. - 128.) / 127., vKey);
  if (s.b > .6) {
    if (facing < .2) return c;
    return mix(c, texelFetch(uTint, t, 0).rgb, clamp(.16 + (facing - .2) * .62, 0., .62));
  }
  float band = s.a > .7 ? 1. : s.a > .4 ? .5 : .15;
  float step = clamp(floor(facing * 2.25 * band + (bayer4(t) - .5) * .9 + .5), -2., 2.);
  float spec = facing > .9 && s.a > .9 ? .5 : 0.;
  if (step > 0. || spec > 0.) return mix(c, HI, clamp((max(step, 0.) * .22 + spec) * (1. - lum(c) * .6), 0., .8));
  return mix(c, LO, -step * .21);
}
void main() {
  int mode = int(vMode + .5);
  if (mode == ${Mode.Flat}) { o = vec4(vCol.rgb * vCol.a, vCol.a); return; }
  ivec2 t = ivec2(vUv);
  vec4 c = texelFetch(uCol, t, 0);
  if (c.a == 0.) discard;
  if (mode == ${Mode.Sil}) { o = vec4(vCol.rgb, 1.) * vCol.a * step(.5, c.a); return; }
  if (mode == ${Mode.Lit}) {
    c.rgb = shade(c.rgb, t);
    vec2 g = floor(vec2(gl_FragCoord.x, uSize.y * uK - gl_FragCoord.y) / uK);
    c.rgb += glow(g - uRide, bayer4(ivec2(g))) * (c.rgb * .8 + .12);
  }
  float a = c.a * vCol.a;
  o = vec4(c.rgb * a, a);
}`;
const POST_VERT = `
out vec2 vUv;
void main() { vec2 p = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2); vUv = p; gl_Position = vec4(p * 2. - 1., 0., 1.); }`;
const POST_FRAG = `
precision highp float;
uniform sampler2D uTex; uniform vec2 uScale; uniform float uTop;
out vec4 o;
// the little extra is for scales like 1.5, where a pixel can sit right on the edge between two
void main() { o = vec4(texelFetch(uTex, ivec2(floor(vec2(gl_FragCoord.x, gl_FragCoord.y - uTop) / uScale + .01)), 0).rgb, 1.); }`;

/** Quads in a row that share a clip and a set of lights: one drawing call. */
interface Run { end: number; clip: boolean; x: number; y: number; w: number; h: number; lights: number }

/**
 * Draws the frame in game pixels. A game pixel is a whole number of screen pixels, so
 * every one of them is the same size. Everything is collected into one list of quads,
 * which goes to the GPU in one piece and is drawn in a few calls. See docs/CONTRACT.md.
 */
export class Painter {
  alpha = 1;
  /** Frame size in game pixels. */
  w = 0;
  h = 0;
  readonly gl: GL;
  atlas!: Atlas;
  /** Drawing calls in the last frame, for the developer readout. */
  calls = 0;
  quads = 0;

  private pr!: WebGLProgram;
  private u!: ReturnType<typeof uniforms>;
  private post!: WebGLProgram;
  private pu!: ReturnType<typeof uniforms>;
  private vao!: WebGLVertexArrayObject;
  private emptyVao!: WebGLVertexArrayObject;
  private vbo!: WebGLBuffer;
  private fbo!: WebGLFramebuffer;
  private frame: WebGLTexture | null = null;
  private backFbo!: WebGLFramebuffer;
  private back: WebGLTexture | null = null;
  private backW = 0;
  private backH = 0;
  private data = new ArrayBuffer(MAX_QUADS * 4 * FLOATS * 4);
  private f32 = new Float32Array(this.data);
  private u32 = new Uint32Array(this.data);
  private n = 0;
  private runs: Run[] = [];
  private nRuns = 0;
  /** The clip that is on, in pixels of the buffer. */
  private box = { on: false, x: 0, y: 0, w: 0, h: 0 };
  /** Current transform [a b c d e f] as in canvas, and the saved ones. */
  private m = new Float64Array(STRAIGHT);
  private saved: Float64Array[] = [];
  private depth = 0;
  private key = 0;
  private keyStale = true;
  /** Pixels in the buffer per game pixel, and screen pixels per game pixel. */
  private k = 1;
  private zoom = 1;
  private ride: View | null = null;
  /** The view whose lights the waiting quads use. */
  private lamps: View | null = null;
  private white = { x: 0, y: 0 };
  /** The colour quads get, packed; and the last one asked for by name. In a list, as loose numbers this big make garbage. */
  private ink = new Uint32Array(2);
  private named = '';

  constructor(readonly canvas: HTMLCanvasElement) {
    const gl = canvas.getContext('webgl2', { alpha: false, antialias: false, depth: false, stencil: false, powerPreference: 'high-performance' });
    if (!gl) throw new Error('WebGL2 is not available');
    this.gl = gl;
    this.setup();
    canvas.addEventListener('webglcontextlost', (e) => e.preventDefault());
    canvas.addEventListener('webglcontextrestored', () => { this.setup(); this.onRestore?.(); this.resize(this.canvas.width, this.canvas.height, this.zoom, this.k); });
  }
  /** Lets other users of the GL context rebuild after it was lost. */
  onRestore: (() => void) | null = null;

  private setup(): void {
    const gl = this.gl;
    this.pr = program(gl, VERT, FRAG);
    this.u = uniforms(gl, this.pr);
    this.post = program(gl, POST_VERT, POST_FRAG);
    this.pu = uniforms(gl, this.post);
    this.emptyVao = gl.createVertexArray()!;
    this.vao = gl.createVertexArray()!;
    gl.bindVertexArray(this.vao);
    this.vbo = gl.createBuffer()!;
    gl.bindBuffer(gl.ARRAY_BUFFER, this.vbo);
    gl.bufferData(gl.ARRAY_BUFFER, this.data.byteLength, gl.DYNAMIC_DRAW);
    const stride = FLOATS * 4;
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, stride, 0);
    gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 2, gl.FLOAT, false, stride, 8);
    gl.enableVertexAttribArray(2); gl.vertexAttribPointer(2, 4, gl.UNSIGNED_BYTE, true, stride, 16);
    gl.enableVertexAttribArray(3); gl.vertexAttribIPointer(3, 4, gl.UNSIGNED_BYTE, stride, 20);
    const idx = new Uint16Array(MAX_QUADS * 6);
    for (let i = 0; i < MAX_QUADS; i++) idx.set([0, 1, 2, 2, 1, 3].map((v) => v + i * 4), i * 6);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, idx, gl.STATIC_DRAW);
    gl.bindVertexArray(null);
    this.fbo = gl.createFramebuffer()!;
    this.frame = null;
    this.backFbo = gl.createFramebuffer()!;
    this.back = null; this.backW = 0;
    this.atlas = new Atlas(gl, () => this.submit());
    this.white = { x: this.atlas.white.x + 1, y: this.atlas.white.y + 1 };
    this.n = this.nRuns = 0;
  }

  /** `scale` screen pixels per game pixel; the buffer keeps `k` of its own pixels per game pixel. */
  resize(screenW: number, screenH: number, scale: number, k: number): void {
    const gl = this.gl;
    if (this.canvas.width !== screenW) this.canvas.width = screenW;
    if (this.canvas.height !== screenH) this.canvas.height = screenH;
    this.zoom = scale; this.k = k;
    this.w = Math.ceil(screenW / scale); this.h = Math.ceil(screenH / scale);
    if (this.frame) gl.deleteTexture(this.frame);
    gl.activeTexture(gl.TEXTURE3);
    this.frame = texture(gl, this.w * k, this.h * k);
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.fbo);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, this.frame, 0);
  }

  /** Starts a frame. The buffer is not cleared: something is always drawn everywhere. */
  begin(): void {
    const gl = this.gl;
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.fbo);
    gl.viewport(0, 0, this.w * this.k, this.h * this.k);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    this.n = this.nRuns = 0; this.depth = 0; this.alpha = 1; this.calls = 0; this.quads = 0;
    this.m.set(STRAIGHT); this.keyStale = true;
    this.ride = null; this.box.on = false;
  }
  /** Hands the finished frame to the screen, each game pixel a crisp whole-number square. */
  end(): void {
    this.submit();
    const gl = this.gl;
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, this.canvas.width, this.canvas.height);
    gl.disable(gl.BLEND);
    gl.useProgram(this.post);
    gl.activeTexture(gl.TEXTURE3);
    gl.bindTexture(gl.TEXTURE_2D, this.frame);
    gl.uniform1i(this.pu('uTex'), 3);
    gl.uniform2f(this.pu('uScale'), this.zoom / this.k, this.zoom / this.k);
    // the frame can be a sliver taller than the screen: keep its top edge on the screen's
    gl.uniform1f(this.pu('uTop'), this.canvas.height - this.h * this.zoom);
    gl.bindVertexArray(this.emptyVao);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.bindVertexArray(null);
    this.calls++;
  }

  /** Draws `scene` inside a view's rectangle, with (0, 0) at its corner and its lights on. */
  inView(v: View, scene: () => void): void {
    this.submit();
    this.ride = this.lamps = v;
    this.push();
    this.translate(v.x, v.y);
    this.clip(0, 0, v.w, v.h);
    scene();
    this.cut();
    this.ride = null;
    this.unclip();
    this.pop();
  }
  /**
   * Runs a shader pass of someone else's over a view at one pixel per game pixel, which
   * keeps heavy shaders cheap, and puts the result in the frame.
   */
  backdrop(v: View, draw: (gl: GL) => void): void {
    this.submit();
    const gl = this.gl, k = this.k;
    if (this.backW !== v.w || this.backH !== v.h) {
      if (this.back) gl.deleteTexture(this.back);
      gl.activeTexture(gl.TEXTURE3);
      this.back = texture(gl, v.w, v.h);
      this.backW = v.w; this.backH = v.h;
      gl.bindFramebuffer(gl.FRAMEBUFFER, this.backFbo);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, this.back, 0);
    }
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.backFbo);
    gl.viewport(0, 0, v.w, v.h);
    gl.disable(gl.BLEND);
    gl.bindVertexArray(this.emptyVao);
    draw(gl);
    gl.bindVertexArray(null);
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, this.backFbo);
    gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, this.fbo);
    const x = v.x * k, y = (this.h - v.y - v.h) * k;
    gl.blitFramebuffer(0, 0, v.w, v.h, x, y, x + v.w * k, y + v.h * k, gl.COLOR_BUFFER_BIT, gl.NEAREST);
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.fbo);
    gl.viewport(0, 0, this.w * k, this.h * k);
    gl.enable(gl.BLEND);
    this.calls++;
  }

  /* ---------- transform ---------- */

  push(): void {
    (this.saved[this.depth] ??= new Float64Array(6)).set(this.m);
    this.depth++;
  }
  pop(): void {
    this.m.set(this.saved[--this.depth]!);
    this.keyStale = true;
  }
  translate(x: number, y: number): void {
    const m = this.m;
    m[4] = m[4]! + m[0]! * x + m[2]! * y;
    m[5] = m[5]! + m[1]! * x + m[3]! * y;
  }
  rotate(a: number): void {
    const m = this.m, c = Math.cos(a), s = Math.sin(a), A = m[0]!, B = m[1]!, C = m[2]!, D = m[3]!;
    m[0] = A * c + C * s; m[1] = B * c + D * s;
    m[2] = C * c - A * s; m[3] = D * c - B * s;
    this.keyStale = true;
  }
  scale(x: number, y: number): void {
    const m = this.m;
    m[0] = m[0]! * x; m[1] = m[1]! * x; m[2] = m[2]! * y; m[3] = m[3]! * y;
    this.keyStale = true;
  }

  /* ---------- drawing ---------- */

  rect(x: number, y: number, w: number, h: number, col: string, alpha = 1): void {
    const u = this.white.x, v = this.white.y;
    this.dip(col, alpha);
    this.quad(x, y, w, h, u, v, u, v, Mode.Flat);
  }
  img(s: Px, x: number, y: number, w = s.w, h = s.h, alpha = 1): void {
    this.dip(WHITE, alpha);
    this.sprite(s, x, y, w, h, Mode.Img);
  }
  lit(s: Px, x: number, y: number, w = s.w, h = s.h, alpha = 1): void {
    if (this.keyStale) this.turnKey();
    this.dip(WHITE, alpha);
    this.sprite(s, x, y, w, h, Mode.Lit | (this.key << 8));
  }
  sil(s: Px, x: number, y: number, w = s.w, h = s.h, col = '#000', alpha = 1): void {
    this.dip(col, alpha);
    this.sprite(s, x, y, w, h, Mode.Sil);
  }
  /** A live picture with its middle at (x, y), or just its shape in one colour. */
  live(s: Live, x: number, y: number, kx = 1, ky = kx, alpha = 1, col = ''): void {
    const b = s.box;
    if (!b.w) return;
    const a = this.atlas.live(s), mid = s.w >> 1, u = a.x + b.x, v = a.y + b.y;
    this.dip(col || WHITE, alpha);
    this.quad(x + (b.x - mid) * kx, y + (b.y - mid) * ky, b.w * kx, b.h * ky, u, v, u + b.w, v + b.h, col ? Mode.Sil : Mode.Lit);
  }
  part(s: Px, sx: number, sy: number, sw: number, sh: number, x: number, y: number, w = sw, h = sh, alpha = 1): void {
    const a = this.atlas.spot(s);
    this.dip(WHITE, alpha);
    this.quad(x, y, w, h, a.x + sx, a.y + sy, a.x + sx + sw, a.y + sy + sh, Mode.Img);
  }
  line(x0: number, y0: number, x1: number, y1: number, col: string, alpha = 1): void {
    const n = Math.max(1, Math.ceil(Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0))));
    for (let i = 0; i <= n; i++) this.rect(Math.round(x0 + ((x1 - x0) * i) / n), Math.round(y0 + ((y1 - y0) * i) / n), 1, 1, col, alpha);
  }
  /** Keeps what follows inside a rectangle of the current view (or of the frame). Does not nest. */
  clip(x: number, y: number, w: number, h: number): void {
    this.cut();
    const b = this.box, k = this.k, vx = this.ride?.x ?? 0, vy = this.ride?.y ?? 0;
    b.on = true;
    b.x = Math.round((vx + x) * k); b.y = Math.round((this.h - vy - y - h) * k);
    b.w = Math.max(0, Math.round(w * k)); b.h = Math.max(0, Math.round(h * k));
  }
  unclip(): void {
    this.cut();
    this.box.on = false;
    if (this.ride) this.clip(0, 0, this.ride.w, this.ride.h);
  }

  private sprite(s: Px, x: number, y: number, w: number, h: number, mode: number): void {
    const a = this.atlas.spot(s);
    this.quad(x, y, w, h, a.x, a.y, a.x + a.w, a.y + a.h, mode);
  }
  private quad(x: number, y: number, w: number, h: number, u0: number, v0: number, u1: number, v1: number, mode: number): void {
    if (this.n >= MAX_QUADS) this.submit();
    const m = this.m, f = this.f32, u = this.u32, col = this.ink[0]!;
    const a = m[0]!, b = m[1]!, c = m[2]!, d = m[3]!;
    const X = a * x + c * y + m[4]!, Y = b * x + d * y + m[5]!;
    let i = this.n++ * 4 * FLOATS;
    f[i] = X; f[i + 1] = Y; f[i + 2] = u0; f[i + 3] = v0; u[i + 4] = col; u[i + 5] = mode; i += FLOATS;
    f[i] = X + a * w; f[i + 1] = Y + b * w; f[i + 2] = u1; f[i + 3] = v0; u[i + 4] = col; u[i + 5] = mode; i += FLOATS;
    f[i] = X + c * h; f[i + 1] = Y + d * h; f[i + 2] = u0; f[i + 3] = v1; u[i + 4] = col; u[i + 5] = mode; i += FLOATS;
    f[i] = X + a * w + c * h; f[i + 1] = Y + b * w + d * h; f[i + 2] = u1; f[i + 3] = v1; u[i + 4] = col; u[i + 5] = mode;
  }
  /** Where the key light comes from as seen by a sprite under the current transform. */
  private turnKey(): void {
    const m = this.m, a = m[0]!, b = m[1]!, c = m[2]!, d = m[3]!, lx = Math.cos(KEY), ly = Math.sin(KEY);
    const det = a * d - b * c || 1e-6;
    const ang = Math.atan2((a * ly - b * lx) / det, (d * lx - c * ly) / det);
    const step = Math.round(((ang - KEY) / (Math.PI * 2)) * LIGHT_STEPS);
    this.key = ((step % LIGHT_STEPS) + LIGHT_STEPS) % LIGHT_STEPS;
    this.keyStale = false;
  }

  /** Sets the colour of the next quad, with an extra opacity. The same colour often comes many times in a row. */
  private dip(col: string, alpha: number): void {
    const ink = this.ink;
    if (col !== this.named) { ink[1] = parseColor(col); this.named = col; }
    const c = ink[1]!, a = alpha * this.alpha;
    ink[0] = a >= 1 ? c : (Math.round((c >>> 24) * Math.max(0, a)) << 24) | (c & 0xffffff);
  }

  /** Ends a run, because the clip or the lights change after this. */
  private cut(): void {
    if (this.n === (this.nRuns ? this.runs[this.nRuns - 1]!.end : 0)) return;
    const b = this.box, r = (this.runs[this.nRuns++] ??= { end: 0, clip: false, x: 0, y: 0, w: 0, h: 0, lights: 0 });
    r.end = this.n; r.clip = b.on; r.x = b.x; r.y = b.y; r.w = b.w; r.h = b.h;
    r.lights = this.ride?.nLights ?? 0;
  }
  /** Draws everything that is waiting. One upload for all of it: after each, a phone's GPU may start its picture over. */
  private submit(): void {
    this.cut();
    if (!this.n) return;
    const gl = this.gl, u = this.u;
    gl.useProgram(this.pr);
    this.atlas.bind();
    gl.uniform1i(u('uCol'), 0); gl.uniform1i(u('uShape'), 1); gl.uniform1i(u('uTint'), 2);
    gl.uniform2f(u('uSize'), this.w, this.h);
    gl.uniform1f(u('uK'), this.k);
    gl.uniform2f(u('uRide'), this.lamps?.x ?? 0, this.lamps?.y ?? 0);
    setLights(gl, u, this.lamps);
    gl.bindVertexArray(this.vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.vbo);
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, this.f32, 0, this.n * 4 * FLOATS);
    let from = 0;
    for (let i = 0; i < this.nRuns; i++) {
      const r = this.runs[i]!;
      if (r.clip) { gl.enable(gl.SCISSOR_TEST); gl.scissor(r.x, r.y, r.w, r.h); } else gl.disable(gl.SCISSOR_TEST);
      gl.uniform1i(u('uLights'), r.lights);
      gl.drawElements(gl.TRIANGLES, (r.end - from) * 6, gl.UNSIGNED_SHORT, from * 6 * 2);
      from = r.end;
    }
    gl.disable(gl.SCISSOR_TEST);
    gl.bindVertexArray(null);
    this.calls += this.nRuns; this.quads += this.n;
    this.n = this.nRuns = 0;
  }
}

const lightPos = new Float32Array(MAX_LIGHTS * 4), lightCol = new Float32Array(MAX_LIGHTS * 3);
export function setLights(gl: GL, u: ReturnType<typeof uniforms>, v: View | null): void {
  const n = v ? v.nLights : 0;
  gl.uniform1i(u('uLights'), n);
  if (!v || !n) return;
  for (let i = 0; i < n; i++) {
    const l = v.lights[i]!;
    lightPos[i * 4] = l.x; lightPos[i * 4 + 1] = l.y; lightPos[i * 4 + 2] = l.r; lightPos[i * 4 + 3] = l.k;
    putRgb(lightCol, i * 3, l.col);
  }
  gl.uniform4fv(u('uLight[0]'), lightPos);
  gl.uniform3fv(u('uLightCol[0]'), lightCol);
}
