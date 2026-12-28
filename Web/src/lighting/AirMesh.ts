import { UniformGroup } from "pixi.js";
import { ScreenMesh, screenPrograms, type ScreenPrograms } from "./screenMesh";

/** Quante fiamme si vedono insieme nell'aria: di più, contano le più vicine al centro dello schermo. */
export const MAX_FLAMES = 16;
/** Lato di una casella del pulviscolo, in pixel di gioco: al più un granello per casella. */
const DUST_CELL = 18;
/** Quante caselle hanno un granello. */
const DUST_SHARE = 0.35;

/** Una fiamma vista dall'aria: sullo schermo, in pixel di gioco. */
export interface AirFlame { x: number; y: number; reach: number; strength: number; color: { r: number; g: number; b: number } }

const wgslFragment = /* wgsl */ `
struct AirUniforms {
    uAir:    vec4<f32>,                       // x = tempo (s), yz = spostamento della camera (px di gioco), w = 0 quando Mark è morto
    uFlames: array<vec4<f32>, ${MAX_FLAMES}>, // xy = posto (px di gioco), z = portata, w = forza
    uColors: array<vec4<f32>, ${MAX_FLAMES}>,
};
@group(2) @binding(0) var<uniform> airUniforms: AirUniforms;

fn hash(v: vec2<f32>) -> f32 {
    var p = fract(v * vec2<f32>(123.34, 456.21));
    p += dot(p, p + 45.32);
    return fract(p.x * p.y);
}
fn noise(p: vec2<f32>) -> f32 {
    let i = floor(p);
    var f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash(i), hash(i + vec2<f32>(1.0, 0.0)), f.x), mix(hash(i + vec2<f32>(0.0, 1.0)), hash(i + vec2<f32>(1.0, 1.0)), f.x), f.y);
}
fn smoke(p: vec2<f32>) -> f32 { return 0.55 * noise(p) + 0.3 * noise(p * 2.1 + 7.3) + 0.15 * noise(p * 4.3 + 1.7); }

@fragment
fn mainFragment(@location(0) pixel: vec2<f32>) -> @location(0) vec4<f32> {
    let p = floor(pixel);
    let w = p + airUniforms.uAir.yz;
    let t = airUniforms.uAir.x;
    // L'alone stretto attorno alla fiamma, e la luce larga che accende fumo e polvere.
    var halo = vec3<f32>(0.0);
    var wide = vec3<f32>(0.0);
    for (var i = 0; i < ${MAX_FLAMES}; i++) {
        let flame = airUniforms.uFlames[i];
        if (flame.w <= 0.0) { continue; }
        let d = p - flame.xy;
        let q = dot(d, d) / (flame.z * flame.z);
        halo += airUniforms.uColors[i].rgb * flame.w * exp(-q * 2.2);
        wide += airUniforms.uColors[i].rgb * flame.w / ((1.0 + q * 1.5) * (1.0 + q * 1.5));
    }
    let curl = 0.8 * smoke(w * 0.011 - t * 0.03);
    var c = halo * 0.10 + wide * (0.015 + 0.13 * smoothstep(0.3, 0.8, smoke(w * 0.018 + vec2<f32>(t * 0.05, -t * 0.09) + curl)));
    let cell = floor(w / ${DUST_CELL}.0);
    for (var y = -1; y <= 1; y++) {
        for (var x = -1; x <= 1; x++) {
            let k = cell + vec2<f32>(f32(x), f32(y));
            let a = hash(k);
            if (a > ${DUST_SHARE}) { continue; }
            let b = hash(k + 31.7);
            let mote = floor((k + 0.5) * ${DUST_CELL}.0 + vec2<f32>(sin(t * (0.25 + b * 0.4) + a * 40.0), cos(t * (0.2 + a * 0.3) + b * 40.0)) * 11.0);
            if (all(mote == w) || (b > 0.8 && all(mote + vec2<f32>(1.0, 0.0) == w))) { c += wide * (0.5 + 0.5 * sin(t * (0.6 + b) + a * 60.0)) * 0.9; }
        }
    }
    // Un rumore sotto il gradino di colore: senza, un chiarore così fioco si vede a fasce.
    c += (hash(p + fract(t) * 17.0) - 0.5) / 255.0;
    return vec4<f32>(max(c, vec3<f32>(0.0)) * airUniforms.uAir.w, 0.0);
}
`;

// Gli stessi conti del WGSL: i commenti stanno lì.
const glslFragment = /* glsl */ `#version 300 es
precision highp float;
precision highp int;
in vec2 vPixel;
out vec4 finalColor;
uniform highp vec4 uAir;
uniform highp vec4 uFlames[${MAX_FLAMES}];
uniform highp vec4 uColors[${MAX_FLAMES}];
float hash(vec2 p) {
    p = fract(p * vec2(123.34, 456.21));
    p += dot(p, p + 45.32);
    return fract(p.x * p.y);
}
float noise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y);
}
float smoke(vec2 p) { return 0.55 * noise(p) + 0.3 * noise(p * 2.1 + 7.3) + 0.15 * noise(p * 4.3 + 1.7); }
void main(void) {
    vec2 p = floor(vPixel);
    vec2 w = p + uAir.yz;
    float t = uAir.x;
    vec3 halo = vec3(0.0);
    vec3 wide = vec3(0.0);
    for (int i = 0; i < ${MAX_FLAMES}; i++) {
        vec4 flame = uFlames[i];
        if (flame.w <= 0.0) continue;
        vec2 d = p - flame.xy;
        float q = dot(d, d) / (flame.z * flame.z);
        halo += uColors[i].rgb * flame.w * exp(-q * 2.2);
        wide += uColors[i].rgb * flame.w / ((1.0 + q * 1.5) * (1.0 + q * 1.5));
    }
    float curl = 0.8 * smoke(w * 0.011 - t * 0.03);
    vec3 c = halo * 0.10 + wide * (0.015 + 0.13 * smoothstep(0.3, 0.8, smoke(w * 0.018 + vec2(t * 0.05, -t * 0.09) + curl)));
    vec2 cell = floor(w / ${DUST_CELL}.0);
    for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
        vec2 k = cell + vec2(float(x), float(y));
        float a = hash(k);
        if (a > ${DUST_SHARE}) continue;
        float b = hash(k + 31.7);
        vec2 mote = floor((k + 0.5) * ${DUST_CELL}.0 + vec2(sin(t * (0.25 + b * 0.4) + a * 40.0), cos(t * (0.2 + a * 0.3) + b * 40.0)) * 11.0);
        if (mote == w || (b > 0.8 && mote + vec2(1.0, 0.0) == w)) c += wide * (0.5 + 0.5 * sin(t * (0.6 + b) + a * 60.0)) * 0.9;
    }
    c += (hash(p + fract(t) * 17.0) - 0.5) / 255.0;
    finalColor = vec4(max(c, 0.0) * uAir.w, 0.0);
}
`;

let programs: ScreenPrograms | null = null;

/** L'aria attorno alle fiamme: un alone stretto, un velo di fumo che scorre e il pulviscolo che la luce accende. */
export class AirMesh extends ScreenMesh {
  private readonly _values: { uAir: Float32Array; uFlames: Float32Array; uColors: Float32Array };

  constructor() {
    programs ??= screenPrograms("air-mesh", wgslFragment, glslFragment);
    const uniforms = new UniformGroup({
      uAir: { value: new Float32Array([0, 0, 0, 1]), type: "vec4<f32>" },
      uFlames: { value: new Float32Array(4 * MAX_FLAMES), type: "vec4<f32>", size: MAX_FLAMES },
      uColors: { value: new Float32Array(4 * MAX_FLAMES), type: "vec4<f32>", size: MAX_FLAMES },
    });
    super(programs, { airUniforms: uniforms });
    this._values = uniforms.uniforms as typeof this._values;
  }

  /** `cameraX` e `cameraY` sono interi, in pixel di gioco: fumo e polvere stanno nel mondo, non sullo schermo. */
  set(seconds: number, cameraX: number, cameraY: number, flames: readonly AirFlame[]): void {
    const { uAir, uFlames, uColors } = this._values;
    uAir[0] = seconds;
    uAir[1] = cameraX;
    uAir[2] = cameraY;
    uFlames.fill(0);
    flames.slice(0, MAX_FLAMES).forEach((f, i) => {
      uFlames.set([f.x, f.y, f.reach, f.strength], i * 4);
      uColors.set([f.color.r, f.color.g, f.color.b, 0], i * 4);
    });
  }

  set fade(value: number) {
    this._values.uAir[3] = value;
  }
}
