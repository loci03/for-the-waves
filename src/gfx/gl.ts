import { parseColor } from '../core/color';

/** Small WebGL2 helpers. */
export type GL = WebGL2RenderingContext;

export function program(gl: GL, vert: string, frag: string): WebGLProgram {
  const pr = gl.createProgram()!;
  for (const [type, src] of [[gl.VERTEX_SHADER, vert], [gl.FRAGMENT_SHADER, frag]] as const) {
    const sh = gl.createShader(type)!;
    gl.shaderSource(sh, '#version 300 es\n' + src);
    gl.compileShader(sh);
    if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS) && !gl.isContextLost()) throw new Error(gl.getShaderInfoLog(sh) ?? 'shader');
    gl.attachShader(pr, sh);
  }
  gl.linkProgram(pr);
  if (!gl.getProgramParameter(pr, gl.LINK_STATUS) && !gl.isContextLost()) throw new Error(gl.getProgramInfoLog(pr) ?? 'link');
  return pr;
}

/** Looks uniforms up once and remembers them. */
export function uniforms(gl: GL, pr: WebGLProgram): (name: string) => WebGLUniformLocation | null {
  const known = new Map<string, WebGLUniformLocation | null>();
  return (name) => {
    let loc = known.get(name);
    if (loc === undefined) { loc = gl.getUniformLocation(pr, name); known.set(name, loc); }
    return loc;
  };
}

/** Writes a colour's red, green and blue, 0 to 1, into a list for a shader. */
export function putRgb(out: Float32Array, at: number, col: string): void {
  const c = parseColor(col);
  out[at] = (c & 255) / 255; out[at + 1] = ((c >> 8) & 255) / 255; out[at + 2] = ((c >> 16) & 255) / 255;
}

export function texture(gl: GL, w: number, h: number): WebGLTexture {
  const t = gl.createTexture()!;
  gl.bindTexture(gl.TEXTURE_2D, t);
  gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA8, w, h);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  return t;
}

/**
 * Ordered dither, shared by every shader so gradients break up the same way everywhere. The
 * 4x4 matrix is worked out from the bits: phones copy a table in a shader for every pixel.
 */
export const BAYER = `
float bayer4(ivec2 p) {
  int x = p.x ^ p.y;
  return (float((x & 1) << 3 | (p.y & 1) << 2 | (x & 2) | (p.y & 2) >> 1) + 0.5) / 16.;
}`;

/** Coloured point lights, in ride pixels. `glow(p)` is the light falling on a pixel, in a few dithered steps. */
export const LIGHTS = `
uniform vec4 uLight[12];
uniform vec3 uLightCol[12];
uniform int uLights;
vec3 glow(vec2 p, float dither) {
  vec3 sum = vec3(0.);
  for (int i = 0; i < uLights; i++) {
    float d = distance(p, uLight[i].xy) / uLight[i].z;
    if (d >= 1.) continue;
    float a = (1. - d) * (1. - d) * uLight[i].w;
    sum += uLightCol[i] * (floor(a * 6. + dither) / 6.);
  }
  return sum;
}`;
