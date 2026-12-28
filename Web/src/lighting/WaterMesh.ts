import { type GpuProgram, UniformGroup, type Texture } from "pixi.js";
import { FOOT_KIND, FOOT_OFFSET, FOOT_SCALE } from "./NormalMapMesh";
import { ScreenMesh, screenProgram } from "./screenMesh";

/** Quanti cerchi nell'acqua si vedono insieme: gocce che cadono e passi. */
export const MAX_RIPPLES = 12;
/** Fin dove si cerca chi si specchia, in pixel di gioco sopra il punto della pozza: due volte l'altezza di un muro. */
const REACH = 170;
/** Quanto dura un cerchio (s) e quanto si allarga in quel tempo (pixel di gioco). */
export const RIPPLE_SECONDS = 1.6;
const RIPPLE_RADIUS = 26;

/** Condizione: il pixel è di chi l'acqua mostra diverso da com'è. */
const SENZA_RIFLESSO = [FOOT_KIND.piedeSenzaRiflesso, FOOT_KIND.altezzaSenzaRiflesso].map((k) => `abs(foot.b - ${(k / 255).toFixed(4)}) < 0.02`).join(" || ");

const fragment = /* wgsl */ `
struct WaterUniforms {
    uWater:   vec4<f32>,                          // x = tempo (s), y = base dei muri sotto il loro piede (px della RT), zw = spostamento della camera (px di gioco)
    uRipples: array<vec4<f32>, ${MAX_RIPPLES}>,   // xy = centro (px di gioco sullo schermo), z = età (s), w = forza
    uFade:    f32,                                // 0 = svanita, quando Mark muore
};
@group(2) @binding(0) var<uniform> waterUniforms: WaterUniforms;
@group(2) @binding(1) var uMask:   texture_2d<f32>;
@group(2) @binding(2) var uLit:    texture_2d<f32>;
@group(2) @binding(3) var uFoot:   texture_2d<f32>;
@group(2) @binding(4) var uExtra:  texture_2d<f32>;

@fragment
fn mainFragment(@location(0) pixel: vec2<f32>) -> @location(0) vec4<f32> {
    let p = floor(pixel);
    let size = vec2<i32>(textureDimensions(uMask));
    let water = textureLoad(uMask, vec2<i32>(p), 0);
    let depth = water.a;
    if (depth < 0.1) { return vec4<f32>(0.0); }

    var shift = vec2<f32>(0.0);
    var crest = 0.0;
    for (var i = 0; i < ${MAX_RIPPLES}; i++) {
        let r = waterUniforms.uRipples[i];
        if (r.w <= 0.0) { continue; }
        // I cerchi stanno sul pavimento, visto di tre quarti: schiacciati in altezza.
        let d = (p - r.xy) * vec2<f32>(1.0, 1.7);
        let dist = length(d);
        let t = r.z / ${RIPPLE_SECONDS.toFixed(2)};
        let edge = dist - t * ${RIPPLE_RADIUS}.0;
        let fade = (1.0 - t) * r.w;
        if (abs(edge) < 4.0) {
            let wave = cos(edge * 1.57) * fade;
            shift += (d / max(dist, 1.0)) * wave * 3.0;
            crest = max(crest, wave);
        }
    }
    // L'acqua ferma trema appena: una riga ogni tanto si sposta di un pixel.
    let w = p + waterUniforms.uWater.zw;
    shift.x += round(sin(w.y * 0.9 + waterUniforms.uWater.x * 1.3) * sin(w.y * 0.37 - waterUniforms.uWater.x * 0.7) * 0.8);
    let q = round(p + shift);

    var hit = vec3<f32>(0.0);
    let extra = textureLoad(uExtra, clamp(vec2<i32>(q), vec2<i32>(0), size - 1), 0);
    let isExtra = extra.a > 0.5;
    if (isExtra) { hit = extra.rgb; }
    // Risalendo si trova prima chi ha il piede più a sud, cioè più vicino all'acqua: Mark davanti a una nicchia la copre
    // anche nel riflesso. Un muro invece sta sempre dietro a chi si specchia diverso da com'è.
    for (var d = 1; d < ${REACH}; d++) {
        let s = vec2<i32>(i32(q.x), i32(q.y) - d);
        if (s.y < 0) { break; }
        if (s.x < 0 || s.x >= size.x) { break; }
        let foot = textureLoad(uFoot, s * 2, 0);
        if (foot.a < 0.5 || foot.b < 0.375) { continue; }
        var footY = (foot.r * 65280.0 + foot.g * 255.0) / ${FOOT_SCALE}.0 - ${FOOT_OFFSET}.0;
        if (foot.b > 0.75) { footY += waterUniforms.uWater.y; }
        // Specchiato, il pixel cade tanto sotto il piede quanto ne sta sopra.
        if (abs(footY - f32(s.y) - q.y) >= 0.76) { continue; }
        let isOther = ${SENZA_RIFLESSO};
        if (isExtra && (isOther || foot.b > 0.75)) { break; }
        if (isOther) { continue; }
        hit = textureLoad(uLit, s * 2, 0).rgb;
        break;
    }
    let light = dot(hit, vec3<f32>(0.33));
    let color = hit * vec3<f32>(0.72, 0.84, 0.95) + vec3<f32>(0.5, 0.65, 0.75) * max(crest, 0.0) * (0.05 + light) + water.rgb * vec3<f32>(0.035, 0.055, 0.07);
    // Dove non si specchia niente l'acqua è solo più scura del pavimento; dove si specchia, lo copre.
    let cover = (0.42 + 0.45 * smoothstep(0.02, 0.25, light)) * depth;
    return vec4<f32>(color * depth, cover) * waterUniforms.uFade;
}
`;

let program: GpuProgram | null = null;

/**
 * L'acqua delle pozzanghere, alla grana del gioco: per ogni suo pixel risale lo schermo finché trova chi ci si specchia,
 * cioè un pixel della scena illuminata il cui piede (la mappa dei piedi) sta a metà strada fra i due.
 *
 * NOTE: si specchia solo ciò che si vede sullo schermo: la parte di un oggetto coperta da un altro manca anche nell'acqua.
 */
export class WaterMesh extends ScreenMesh {
  private readonly _water: UniformGroup;

  /** `mask` è la forma dell'acqua: alfa = quanto è fonda, colore = la luce che le arriva. `mask` ed `extra` sono alla misura del gioco (960×540), `lit` e `foot` a quella delle RT della luce, il doppio. */
  constructor(mask: Texture, lit: Texture, foot: Texture, extra: Texture) {
    program ??= screenProgram(fragment);
    const water = new UniformGroup({
      uWater: { value: new Float32Array(4), type: "vec4<f32>" },
      uRipples: { value: new Float32Array(4 * MAX_RIPPLES), type: "vec4<f32>", size: MAX_RIPPLES },
      uFade: { value: 1, type: "f32" },
    });
    super(program, { waterUniforms: water, uMask: mask.source, uLit: lit.source, uFoot: foot.source, uExtra: extra.source }, "normal");
    this._water = water;
  }

  set(seconds: number, wallBase: number, cameraX: number, cameraY: number, ripples: readonly { x: number; y: number; age: number; strength: number }[]): void {
    const u = this._water.uniforms as { uWater: Float32Array; uRipples: Float32Array };
    u.uWater.set([seconds, wallBase, cameraX, cameraY]);
    u.uRipples.fill(0);
    ripples.slice(-MAX_RIPPLES).forEach((r, i) => u.uRipples.set([r.x, r.y, r.age, r.strength], i * 4));
  }

  set fade(value: number) {
    (this._water.uniforms as { uFade: number }).uFade = value;
  }
}
