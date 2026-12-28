import { UniformGroup, type Texture } from "pixi.js";
import { FOOT_KIND, FOOT_OFFSET, FOOT_SCALE } from "./NormalMapMesh";
import { ScreenMesh, screenPrograms, type ScreenPrograms } from "./screenMesh";
import { GLSL_SMOKE, WGSL_SMOKE } from "./smokeNoise";

/** I varchi nella nebbia: dov'è Mark, e dove è appena passato. */
const GAPS = 16;
const GAP_EVERY_MS = 120;
/** Condizione, uguale in WGSL e GLSL: il pixel è di chi ha un piede, anche solo per la nebbia. */
const HAS_FOOT = `foot.a > 0.5 && (foot.b > 0.375 || abs(foot.b - ${(FOOT_KIND.terra / 255).toFixed(4)}) < 0.02)`;
/** In quanto tempo la nebbia si richiude dietro di lui. */
const CLOSING_MS = 2000;

const wgslFragment = /* wgsl */ `
struct MistUniforms {
    uMist: vec4<f32>,                // x = tempo (s), yz = spostamento della camera (px di gioco), w = 0 quando Mark è morto
    uGaps: array<vec4<f32>, ${GAPS}>, // xy = posto nel mondo (px di gioco), z = quanto è aperto
};
@group(2) @binding(0) var<uniform> mistUniforms: MistUniforms;
@group(2) @binding(1) var uFoot:  texture_2d<f32>;
@group(2) @binding(2) var uLight: texture_2d<f32>;

${WGSL_SMOKE}
@fragment
fn mainFragment(@location(0) pixel: vec2<f32>) -> @location(0) vec4<f32> {
    let p = floor(pixel);
    let foot = textureLoad(uFoot, vec2<i32>(p) * 2, 0);
    // La cima di un muro sta sopra la nebbia; di chi sta in piedi ne restano immersi i primi pixel da terra.
    if (foot.a > 0.5 && foot.b > 0.2 && foot.b < 0.3) { return vec4<f32>(0.0); }
    var height = 0.0;
    if (${HAS_FOOT}) { height = max(0.0, ((foot.r * 65280.0 + foot.g * 255.0) / ${FOOT_SCALE}.0 - ${FOOT_OFFSET}.0) / 2.0 - p.y); }
    let cover = 1.0 - smoothstep(3.0, 15.0, height);
    if (cover <= 0.0) { return vec4<f32>(0.0); }
    let floorAt = vec2<f32>(p.x, min(539.0, p.y + height));
    let light = textureLoad(uLight, vec2<i32>(floorAt) * 2, 0).rgb;
    let seen = min(1.0, dot(light, vec3<f32>(0.6)));
    if (seen <= 0.0) { return vec4<f32>(0.0); }

    let w = floorAt + mistUniforms.uMist.yz;
    let t = mistUniforms.uMist.x;
    var closed = 1.0;
    for (var i = 0; i < ${GAPS}; i++) {
        let gap = mistUniforms.uGaps[i];
        if (gap.z <= 0.0) { continue; }
        // Il più aperto, non il prodotto: Mark e il varco appena lasciato si sovrappongono, e il bordo pulserebbe a ogni passo.
        closed = min(closed, 1.0 - gap.z * (1.0 - smoothstep(20.0, 52.0, length((w - gap.xy) * vec2<f32>(1.0, 1.7)))));
    }
    let drift = smoke(w * vec2<f32>(0.022, 0.036) + vec2<f32>(t * 0.09, t * 0.02) + 0.9 * smoke(w * 0.013 - t * 0.04));
    // Scostandosi si ammucchia sul bordo del varco.
    let density = (0.2 + 0.8 * smoothstep(0.25, 0.75, drift)) * closed + 1.4 * closed * (1.0 - closed) * drift;
    let a = density * cover * 0.5 * mistUniforms.uMist.w;
    return vec4<f32>(light * vec3<f32>(0.465, 0.555, 0.645) * a, 0.55 * a * seen);
}
`;

// Gli stessi conti del WGSL: i commenti stanno lì.
const glslFragment = /* glsl */ `#version 300 es
precision highp float;
precision highp int;
in vec2 vPixel;
out vec4 finalColor;
uniform highp vec4 uMist;
uniform highp vec4 uGaps[${GAPS}];
uniform sampler2D uFoot;
uniform sampler2D uLight;
${GLSL_SMOKE}
void main(void) {
    vec2 p = floor(vPixel);
    vec4 foot = texelFetch(uFoot, ivec2(p) * 2, 0);
    if (foot.a > 0.5 && foot.b > 0.2 && foot.b < 0.3) { finalColor = vec4(0.0); return; }
    float height = 0.0;
    if (${HAS_FOOT}) height = max(0.0, ((foot.r * 65280.0 + foot.g * 255.0) / ${FOOT_SCALE}.0 - ${FOOT_OFFSET}.0) / 2.0 - p.y);
    float cover = 1.0 - smoothstep(3.0, 15.0, height);
    if (cover <= 0.0) { finalColor = vec4(0.0); return; }
    vec2 floorAt = vec2(p.x, min(539.0, p.y + height));
    vec3 light = texelFetch(uLight, ivec2(floorAt) * 2, 0).rgb;
    float seen = min(1.0, dot(light, vec3(0.6)));
    if (seen <= 0.0) { finalColor = vec4(0.0); return; }

    vec2 w = floorAt + uMist.yz;
    float t = uMist.x;
    float closed = 1.0;
    for (int i = 0; i < ${GAPS}; i++) {
        vec4 gap = uGaps[i];
        if (gap.z <= 0.0) continue;
        closed = min(closed, 1.0 - gap.z * (1.0 - smoothstep(20.0, 52.0, length((w - gap.xy) * vec2(1.0, 1.7)))));
    }
    float drift = smoke(w * vec2(0.022, 0.036) + vec2(t * 0.09, t * 0.02) + 0.9 * smoke(w * 0.013 - t * 0.04));
    float density = (0.2 + 0.8 * smoothstep(0.25, 0.75, drift)) * closed + 1.4 * closed * (1.0 - closed) * drift;
    float a = density * cover * 0.5 * uMist.w;
    finalColor = vec4(light * vec3(0.465, 0.555, 0.645) * a, 0.55 * a * seen);
}
`;

let programs: ScreenPrograms | null = null;

/** La nebbia bassa delle celle del silenzio: prende la luce che arriva a terra, e si scosta dove passa Mark. */
export class MistMesh extends ScreenMesh {
  private readonly _values: { uMist: Float32Array; uGaps: Float32Array };
  /** Dal più recente, in pixel di gioco nel mondo. */
  private readonly _trail: { x: number; y: number; ageMs: number }[] = [];
  private _msSinceGap = 0;

  constructor(foot: Texture, lightmap: Texture) {
    programs ??= screenPrograms("mist-mesh", wgslFragment, glslFragment);
    const uniforms = new UniformGroup({
      uMist: { value: new Float32Array([0, 0, 0, 1]), type: "vec4<f32>" },
      uGaps: { value: new Float32Array(4 * GAPS), type: "vec4<f32>", size: GAPS },
    });
    super(programs, { mistUniforms: uniforms, uFoot: foot.source, uLight: lightmap.source }, "normal");
    this._values = uniforms.uniforms as typeof this._values;
  }

  /** `feet`: i piedi di Mark sullo schermo. Tutto in pixel di gioco, con la camera su un intero: la nebbia sta nel mondo. */
  update(deltaMS: number, cameraX: number, cameraY: number, feet: { x: number; y: number }): void {
    const { uMist, uGaps } = this._values;
    uMist[0]! += deltaMS / 1000;
    uMist[1] = cameraX;
    uMist[2] = cameraY;
    const here = { x: feet.x + cameraX, y: feet.y + cameraY, ageMs: 0 };
    for (const gap of this._trail) gap.ageMs += deltaMS;
    this._msSinceGap += deltaMS;
    if (this._msSinceGap >= GAP_EVERY_MS) {
      this._msSinceGap = 0;
      this._trail.unshift(here);
      this._trail.length = Math.min(this._trail.length, GAPS - 1);
    }
    uGaps.fill(0);
    [here, ...this._trail].forEach((gap, i) => uGaps.set([gap.x, gap.y, 0.95 * Math.max(0, 1 - gap.ageMs / CLOSING_MS), 0], i * 4));
  }

  set fade(value: number) {
    this._values.uMist[3] = value;
  }
}
