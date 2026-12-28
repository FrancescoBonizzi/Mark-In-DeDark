import { UniformGroup, type Texture } from "pixi.js";
import { FOOT_KIND, FOOT_OFFSET, FOOT_SCALE } from "./NormalMapMesh";
import { ScreenMesh, screenPrograms, type ScreenPrograms } from "./screenMesh";

/** Fin dove si cerca chi si specchia, in pixel di gioco sopra il punto del pavimento: due volte l'altezza di un muro. */
const REACH = 150;
/** Il riflesso si perde allontanandosi dal piede di chi si specchia: la pietra è lucida, non uno specchio. */
const FADE_PIXELS = 55;

/** Condizione, uguale in WGSL e GLSL: il pixel è di chi si specchia diverso da com'è. Lo fa solo l'acqua. */
const SENZA_RIFLESSO = [FOOT_KIND.piedeSenzaRiflesso, FOOT_KIND.altezzaSenzaRiflesso].map((k) => `abs(foot.b - ${(k / 255).toFixed(4)}) < 0.02`).join(" || ");

const wgslFragment = /* wgsl */ `
struct PolishUniforms {
    uPolish: vec4<f32>,   // x = base dei muri sotto il loro piede (px della RT), y = forza, z = 0 quando Mark è morto
};
@group(2) @binding(0) var<uniform> polishUniforms: PolishUniforms;
@group(2) @binding(1) var uSpec: texture_2d<f32>;
@group(2) @binding(2) var uLit:  texture_2d<f32>;
@group(2) @binding(3) var uFoot: texture_2d<f32>;

@fragment
fn mainFragment(@location(0) pixel: vec2<f32>) -> @location(0) vec4<f32> {
    let p = floor(pixel);
    let shine = smoothstep(0.02, 0.2, textureLoad(uSpec, vec2<i32>(p) * 2, 0).r);
    if (shine <= 0.0) { return vec4<f32>(0.0); }
    var hit = vec3<f32>(0.0);
    var far = 0.0;
    for (var d = 1; d < ${REACH}; d++) {
        let s = vec2<i32>(i32(p.x), i32(p.y) - d);
        if (s.y < 0) { break; }
        let foot = textureLoad(uFoot, s * 2, 0);
        if (foot.a < 0.5 || foot.b < 0.375) { continue; }
        var footY = (foot.r * 65280.0 + foot.g * 255.0) / ${FOOT_SCALE}.0 - ${FOOT_OFFSET}.0;
        if (foot.b > 0.75) { footY += polishUniforms.uPolish.x; }
        // Specchiato, il pixel cade tanto sotto il piede quanto ne sta sopra.
        if (abs(footY - f32(s.y) - p.y) >= 0.76) { continue; }
        if (${SENZA_RIFLESSO}) { continue; }
        hit = textureLoad(uLit, s * 2, 0).rgb;
        far = max(p.y - footY / 2.0, 0.0);
        break;
    }
    return vec4<f32>(hit * polishUniforms.uPolish.y * polishUniforms.uPolish.z * shine * exp(-far / ${FADE_PIXELS}.0), 0.0);
}
`;

// Gli stessi conti del WGSL: i commenti stanno lì.
const glslFragment = /* glsl */ `#version 300 es
precision highp float;
precision highp int;
in vec2 vPixel;
out vec4 finalColor;
uniform sampler2D uSpec;
uniform sampler2D uLit;
uniform sampler2D uFoot;
uniform highp vec4 uPolish;
void main(void) {
    vec2 p = floor(vPixel);
    float shine = smoothstep(0.02, 0.2, texelFetch(uSpec, ivec2(p) * 2, 0).r);
    if (shine <= 0.0) { finalColor = vec4(0.0); return; }
    vec3 hit = vec3(0.0);
    float far = 0.0;
    for (int d = 1; d < ${REACH}; d++) {
        ivec2 s = ivec2(int(p.x), int(p.y) - d);
        if (s.y < 0) break;
        vec4 foot = texelFetch(uFoot, s * 2, 0);
        if (foot.a < 0.5 || foot.b < 0.375) continue;
        float footY = (foot.r * 65280.0 + foot.g * 255.0) / ${FOOT_SCALE}.0 - ${FOOT_OFFSET}.0;
        if (foot.b > 0.75) footY += uPolish.x;
        if (abs(footY - float(s.y) - p.y) >= 0.76) continue;
        if (${SENZA_RIFLESSO}) continue;
        hit = texelFetch(uLit, s * 2, 0).rgb;
        far = max(p.y - footY / 2.0, 0.0);
        break;
    }
    finalColor = vec4(hit * uPolish.y * uPolish.z * shine * exp(-far / ${FADE_PIXELS}.0), 0.0);
}
`;

let programs: ScreenPrograms | null = null;

/**
 * Il pavimento lucido: dove la sua specular dice che la pietra riflette, ci si vede la scena illuminata che ha dietro,
 * capovolta sotto il piede di ognuno (la mappa dei piedi), come fa l'acqua (`WaterMesh`) ma fioca e senza onde.
 */
export class PolishMesh extends ScreenMesh {
  private readonly _values: Float32Array;

  /** `spec` è la specular del pavimento, `lit` la scena illuminata, `foot` la mappa dei piedi: tutte alla misura delle RT. */
  constructor(spec: Texture, lit: Texture, foot: Texture) {
    programs ??= screenPrograms("polish-mesh", wgslFragment, glslFragment);
    const uniforms = new UniformGroup({ uPolish: { value: new Float32Array([0, 0, 1, 0]), type: "vec4<f32>" } });
    super(programs, { polishUniforms: uniforms, uSpec: spec.source, uLit: lit.source, uFoot: foot.source });
    this._values = uniforms.uniforms.uPolish as Float32Array;
  }

  set(wallBase: number, strength: number): void {
    this._values[0] = wallBase;
    this._values[1] = strength;
  }

  set fade(value: number) {
    this._values[2] = value;
  }
}
