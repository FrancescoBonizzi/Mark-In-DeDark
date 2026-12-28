import type { GpuProgram, RenderTexture } from "pixi.js";
import { ScreenMesh, screenProgram } from "./screenMesh";

const fragment = /* wgsl */ `
@group(2) @binding(0) var uGlow: texture_2d<f32>;

@fragment
fn mainFragment(@location(0) pixel: vec2<f32>) -> @location(0) vec4<f32> {
    return vec4<f32>(textureLoad(uGlow, vec2<i32>(floor(pixel)) * 2, 0).rgb, 0.0);
}
`;

let program: GpuProgram | null = null;

/**
 * La luce propria degli oggetti, sommata senza la sua alfa: quella la scrive la luce di fondo. Con l'alfa un pixel
 * semitrasparente (i veli della massa, chi svanisce) diventava più nero.
 */
export class OwnLightMesh extends ScreenMesh {
  constructor(glowRT: RenderTexture) {
    super((program ??= screenProgram(fragment)), { uGlow: glowRT.source });
  }
}
