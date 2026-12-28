import type { RenderTexture } from "pixi.js";
import { ScreenMesh, screenPrograms } from "./screenMesh";

const WGSL = /* wgsl */ `
@group(2) @binding(0) var uGlow: texture_2d<f32>;

@fragment
fn mainFragment(@location(0) pixel: vec2<f32>) -> @location(0) vec4<f32> {
    return vec4<f32>(textureLoad(uGlow, vec2<i32>(floor(pixel)) * 2, 0).rgb, 0.0);
}
`;

const GLSL = /* glsl */ `#version 300 es
precision highp float;
in vec2 vPixel;
out vec4 finalColor;
uniform sampler2D uGlow;
void main(void) {
    finalColor = vec4(texelFetch(uGlow, ivec2(floor(vPixel)) * 2, 0).rgb, 0.0);
}
`;

let programs: ReturnType<typeof screenPrograms> | null = null;

/**
 * La luce propria degli oggetti, sommata senza la sua alfa: quella la scrive la luce di fondo. Con l'alfa un pixel
 * semitrasparente (i veli della massa, chi svanisce) diventava più nero.
 */
export class OwnLightMesh extends ScreenMesh {
  constructor(glowRT: RenderTexture) {
    super((programs ??= screenPrograms("luce-propria", WGSL, GLSL)), { uGlow: glowRT.source });
  }
}
