import { GpuProgram, Mesh, MeshGeometry, Shader, UniformGroup, type Texture } from "pixi.js";
import { GAME_PIXELS_H, GAME_PIXELS_W } from "../world/pixelGrid";

const VERTEX = /* wgsl */ `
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

/** Un effetto a schermo: il fragment (`mainFragment`) riceve `pixel`, in pixel di gioco sullo schermo. */
export function screenProgram(fragment: string): GpuProgram {
  const source = VERTEX + fragment;
  return GpuProgram.from({ vertex: { source, entryPoint: "mainVertex" }, fragment: { source, entryPoint: "mainFragment" } });
}

/** Un rettangolo grande quanto lo schermo, alla grana del gioco. */
export class ScreenMesh extends Mesh<MeshGeometry, Shader> {
  constructor(gpuProgram: GpuProgram, resources: Record<string, UniformGroup | Texture["source"]>, blendMode: "add" | "normal" = "add") {
    const w = GAME_PIXELS_W, h = GAME_PIXELS_H;
    super({
      geometry: new MeshGeometry({
        positions: new Float32Array([0, 0, w, 0, w, h, 0, h]),
        uvs: new Float32Array([0, 0, 1, 0, 1, 1, 0, 1]),
        indices: new Uint32Array([0, 1, 2, 0, 2, 3]),
      }),
      shader: new Shader({ gpuProgram, resources }),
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
