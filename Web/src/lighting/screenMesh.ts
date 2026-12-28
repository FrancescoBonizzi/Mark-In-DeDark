import { GlProgram, GpuProgram, Mesh, MeshGeometry, Shader, UniformGroup, type Texture } from "pixi.js";
import { GAME_PIXELS_H, GAME_PIXELS_W } from "../world/pixelGrid";

export interface ScreenPrograms { gpuProgram: GpuProgram; glProgram: GlProgram }

const WGSL_VERTEX = /* wgsl */ `
struct GlobalUniforms {
    uProjectionMatrix:     mat3x3<f32>,
    uWorldTransformMatrix: mat3x3<f32>,
    uWorldColorAlpha:      vec4<f32>,
    uResolution:           vec2<f32>,
};
struct LocalUniforms {
    uTransformMatrix: mat3x3<f32>,
    uColor:           vec4<f32>,
    uRound:           f32,
};
@group(0) @binding(0) var<uniform> globalUniforms: GlobalUniforms;
@group(1) @binding(0) var<uniform> localUniforms: LocalUniforms;

struct VSOutput {
    @builtin(position) position: vec4<f32>,
    @location(0) pixel: vec2<f32>,
};

@vertex
fn mainVertex(@location(0) aPosition: vec2<f32>, @location(1) aUV: vec2<f32>) -> VSOutput {
    let mvp = globalUniforms.uProjectionMatrix * globalUniforms.uWorldTransformMatrix * localUniforms.uTransformMatrix;
    return VSOutput(vec4<f32>((mvp * vec3<f32>(aPosition, 1.0)).xy, 0.0, 1.0), aUV * vec2<f32>(${GAME_PIXELS_W}.0, ${GAME_PIXELS_H}.0));
}
`;

const GLSL_VERTEX = /* glsl */ `#version 300 es
precision highp float;
in vec2 aPosition;
in vec2 aUV;
out vec2 vPixel;
uniform mat3 uProjectionMatrix;
uniform mat3 uWorldTransformMatrix;
uniform mat3 uTransformMatrix;
void main(void) {
    mat3 mvp = uProjectionMatrix * uWorldTransformMatrix * uTransformMatrix;
    gl_Position = vec4((mvp * vec3(aPosition, 1.0)).xy, 0.0, 1.0);
    vPixel = aUV * vec2(${GAME_PIXELS_W}.0, ${GAME_PIXELS_H}.0);
}
`;

/** Lo stesso effetto per WebGPU e WebGL: i due fragment ricevono `pixel` (`vPixel`), in pixel di gioco sullo schermo. */
export function screenPrograms(name: string, wgslFragment: string, glslFragment: string): ScreenPrograms {
  const source = WGSL_VERTEX + wgslFragment;
  return {
    gpuProgram: GpuProgram.from({ vertex: { source, entryPoint: "mainVertex" }, fragment: { source, entryPoint: "mainFragment" } }),
    glProgram: GlProgram.from({ vertex: GLSL_VERTEX, fragment: glslFragment, name }),
  };
}

/** Un rettangolo grande quanto lo schermo, alla grana del gioco. */
export class ScreenMesh extends Mesh<MeshGeometry, Shader> {
  constructor(programs: ScreenPrograms, resources: Record<string, UniformGroup | Texture["source"]>, blendMode: "add" | "normal" = "add") {
    const w = GAME_PIXELS_W, h = GAME_PIXELS_H;
    super({
      geometry: new MeshGeometry({
        positions: new Float32Array([0, 0, w, 0, w, h, 0, h]),
        uvs: new Float32Array([0, 0, 1, 0, 1, 1, 0, 1]),
        indices: new Uint32Array([0, 1, 2, 0, 2, 3]),
      }),
      shader: new Shader({ ...programs, resources }),
    });
    this.blendMode = blendMode;
    // Due pixel della canvas logica per pixel di gioco (RENDER_W).
    this.scale.set(2);
  }

  override destroy(): void {
    const { geometry, shader } = this;
    super.destroy();
    geometry.destroy(true);
    shader?.destroy();
  }
}
