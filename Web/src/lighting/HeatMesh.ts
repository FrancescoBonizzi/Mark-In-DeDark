import { UniformGroup, type Texture } from "pixi.js";
import { ScreenMesh, screenPrograms, type ScreenPrograms } from "./screenMesh";

/** Quanti fuochi fanno tremare l'aria insieme. */
export const MAX_FIRES = 12;
/** Da dove a dove trema, in pixel di gioco sopra il fuoco. */
const FROM = 8;
const TO = 64;

const wgslFragment = /* wgsl */ `
struct HeatUniforms {
    uHeat:  vec4<f32>,                     // x = tempo (s), y = spostamento verticale della camera (px di gioco)
    uFires: array<vec4<f32>, ${MAX_FIRES}>, // xy = posto (px di gioco sullo schermo), z = 1 se c'è
};
@group(2) @binding(0) var<uniform> heatUniforms: HeatUniforms;
@group(2) @binding(1) var uObjects: texture_2d<f32>;
@group(2) @binding(2) var uGround:  texture_2d<f32>;
@group(2) @binding(3) var uLight:   texture_2d<f32>;

@fragment
fn mainFragment(@location(0) pixel: vec2<f32>) -> @location(0) vec4<f32> {
    let p = floor(pixel);
    let t = heatUniforms.uHeat.x;
    let y = p.y + heatUniforms.uHeat.y;
    var sway = 0.0;
    for (var i = 0; i < ${MAX_FIRES}; i++) {
        let fire = heatUniforms.uFires[i];
        let d = p - fire.xy;
        if (fire.z <= 0.0 || d.y > -${FROM}.0 || d.y < -${TO}.0) { continue; }
        let up = (-d.y - ${FROM}.0) / ${TO - FROM}.0;
        let side = d.x / (9.0 + 9.0 * up);
        if (abs(side) > 1.0) { continue; }
        sway += (1.0 - up) * (1.0 - side * side) * (sin(y * 0.55 + t * 7.0 + f32(i)) + 0.7 * sin(y * 0.27 + t * 4.3 + d.x * 0.2)) * 2.2;
    }
    // Di pixel interi, o il muro dietro si sfocherebbe.
    let shift = floor(sway + 0.5);
    if (shift == 0.0) { return vec4<f32>(0.0); }
    let source = vec2<i32>(vec2<f32>(clamp(p.x + shift, 0.0, 959.0), p.y)) * 2;
    let object = textureLoad(uObjects, source, 0);
    let ground = textureLoad(uGround, source, 0).rgb * textureLoad(uLight, source, 0).rgb;
    return vec4<f32>(min(vec3<f32>(1.0), object.rgb) + ground * (1.0 - min(1.0, object.a)), 1.0);
}
`;

// Gli stessi conti del WGSL: i commenti stanno lì.
const glslFragment = /* glsl */ `#version 300 es
precision highp float;
precision highp int;
in vec2 vPixel;
out vec4 finalColor;
uniform highp vec4 uHeat;
uniform highp vec4 uFires[${MAX_FIRES}];
uniform sampler2D uObjects;
uniform sampler2D uGround;
uniform sampler2D uLight;
void main(void) {
    vec2 p = floor(vPixel);
    float t = uHeat.x;
    float y = p.y + uHeat.y;
    float sway = 0.0;
    for (int i = 0; i < ${MAX_FIRES}; i++) {
        vec4 fire = uFires[i];
        vec2 d = p - fire.xy;
        if (fire.z <= 0.0 || d.y > -${FROM}.0 || d.y < -${TO}.0) continue;
        float up = (-d.y - ${FROM}.0) / ${TO - FROM}.0;
        float side = d.x / (9.0 + 9.0 * up);
        if (abs(side) > 1.0) continue;
        sway += (1.0 - up) * (1.0 - side * side) * (sin(y * 0.55 + t * 7.0 + float(i)) + 0.7 * sin(y * 0.27 + t * 4.3 + d.x * 0.2)) * 2.2;
    }
    float shift = floor(sway + 0.5);
    if (shift == 0.0) { finalColor = vec4(0.0); return; }
    ivec2 source = ivec2(vec2(clamp(p.x + shift, 0.0, 959.0), p.y)) * 2;
    vec4 object = texelFetch(uObjects, source, 0);
    vec3 ground = texelFetch(uGround, source, 0).rgb * texelFetch(uLight, source, 0).rgb;
    finalColor = vec4(min(vec3(1.0), object.rgb) + ground * (1.0 - min(1.0, object.a)), 1.0);
}
`;

let programs: ScreenPrograms | null = null;

/** Il calore sopra i bracieri: muri e pavimento dietro il fuoco ondeggiano di uno o due pixel. Il riflesso del pavimento lì non c'è. */
export class HeatMesh extends ScreenMesh {
  private readonly _values: { uHeat: Float32Array; uFires: Float32Array };

  constructor(objects: Texture, ground: Texture, lightmap: Texture) {
    programs ??= screenPrograms("heat-mesh", wgslFragment, glslFragment);
    const uniforms = new UniformGroup({
      uHeat: { value: new Float32Array(4), type: "vec4<f32>" },
      uFires: { value: new Float32Array(4 * MAX_FIRES), type: "vec4<f32>", size: MAX_FIRES },
    });
    super(programs, { heatUniforms: uniforms, uObjects: objects.source, uGround: ground.source, uLight: lightmap.source }, "normal");
    this._values = uniforms.uniforms as typeof this._values;
  }

  /** `fires` sullo schermo, in pixel di gioco interi, al più `MAX_FIRES`. */
  update(deltaMS: number, cameraY: number, fires: readonly { x: number; y: number }[]): void {
    const { uHeat, uFires } = this._values;
    uHeat[0]! += deltaMS / 1000;
    uHeat[1] = cameraY;
    uFires.fill(0);
    fires.slice(0, MAX_FIRES).forEach(({ x, y }, i) => uFires.set([x, y, 1, 0], i * 4));
  }
}
