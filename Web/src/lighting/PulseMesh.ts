import { Buffer, BufferUsage, Geometry, GlProgram, GpuProgram, Mesh, Shader, type TextureSource, UniformGroup } from "pixi.js";
import { BEAT_MS, BEAT_SPEED, REST, SECOND_AT, SECOND_STRENGTH } from "../world/Heart";
import { DISTANCE_SCALE } from "../world/veinDrawing";

const f = (n: number): string => n.toFixed(5);

const wgslSource = /* wgsl */ `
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
struct PulseUniforms {
    uPulse: vec4<f32>,   // rgb = colore, a = tempo in battiti
};
@group(0) @binding(0) var<uniform> globalUniforms: GlobalUniforms;
@group(1) @binding(0) var<uniform> localUniforms: LocalUniforms;
@group(2) @binding(0) var<uniform> pulseUniforms: PulseUniforms;
@group(2) @binding(1) var uData: texture_2d<f32>;

struct VSOutput {
    @builtin(position) position: vec4<f32>,
    @location(0) pixel: vec2<f32>,
    @location(1) seen: f32,
};

@vertex
fn mainVertex(@location(0) aPosition: vec2<f32>, @location(1) aPixel: vec2<f32>, @location(2) aSeen: f32) -> VSOutput {
    let mvp = globalUniforms.uProjectionMatrix * globalUniforms.uWorldTransformMatrix * localUniforms.uTransformMatrix;
    return VSOutput(vec4<f32>((mvp * vec3<f32>(aPosition, 1.0)).xy, 0.0, 1.0), aPixel, aSeen);
}

fn thump(t: f32, strength: f32) -> f32 {
    let q = fract(t);
    return strength * min(1.0, q / 0.05) * exp(-max(0.0, q - 0.05) * 9.0);
}

@fragment
fn mainFragment(@location(0) pixel: vec2<f32>, @location(1) seen: f32) -> @location(0) vec4<f32> {
    let data = textureLoad(uData, vec2<i32>(floor(pixel)), 0);
    let distance = (data.r * 65280.0 + data.g * 255.0) / ${f(DISTANCE_SCALE)};
    let t = pulseUniforms.uPulse.a + distance / ${f(BEAT_SPEED * BEAT_MS)};
    let beat = max(thump(t, 1.0), thump(t - ${f(SECOND_AT)}, ${f(SECOND_STRENGTH)}));
    let k = data.b * seen * (${f(REST)} + ${f(1 - REST)} * beat) * localUniforms.uColor.a;
    return vec4<f32>(pulseUniforms.uPulse.rgb * k, 1.0);
}
`;

const glslVert = /* glsl */ `#version 300 es
precision highp float;
in vec2 aPosition;
in vec2 aPixel;
in float aSeen;
out vec2 vPixel;
out float vSeen;
uniform mat3 uProjectionMatrix;
uniform mat3 uWorldTransformMatrix;
uniform mat3 uTransformMatrix;
void main(void) {
    mat3 mvp = uProjectionMatrix * uWorldTransformMatrix * uTransformMatrix;
    gl_Position = vec4((mvp * vec3(aPosition, 1.0)).xy, 0.0, 1.0);
    vPixel = aPixel;
    vSeen = aSeen;
}
`;

const glslFrag = /* glsl */ `#version 300 es
precision highp float;
precision highp int;
in vec2 vPixel;
in float vSeen;
out vec4 finalColor;
uniform sampler2D uData;
uniform highp vec4 uPulse;
uniform vec4 uColor;
float thump(float t, float strength) {
    float q = fract(t);
    return strength * min(1.0, q / 0.05) * exp(-max(0.0, q - 0.05) * 9.0);
}
void main(void) {
    vec4 data = texelFetch(uData, ivec2(floor(vPixel)), 0);
    float distance = (data.r * 65280.0 + data.g * 255.0) / ${f(DISTANCE_SCALE)};
    float t = uPulse.a + distance / ${f(BEAT_SPEED * BEAT_MS)};
    float beat = max(thump(t, 1.0), thump(t - ${f(SECOND_AT)}, ${f(SECOND_STRENGTH)}));
    float k = data.b * vSeen * (${f(REST)} + ${f(1 - REST)} * beat) * uColor.a;
    finalColor = vec4(uPulse.rgb * k, 1.0);
}
`;

let programs: { gpuProgram: GpuProgram; glProgram: GlProgram } | null = null;

/** Vertici per lato di un riquadro: angoli, metà dei lati e centro, perché quanto si vede sfumi senza gradini fra due celle. */
export const VERTICES_PER_SIDE = 3;
const VERTICES = VERTICES_PER_SIDE ** 2;

/**
 * Il battito delle vene, calcolato pixel per pixel dalla distanza dalla chiave: l'onda scorre lungo la vena senza fermarsi ai
 * bordi delle celle. In `add` è la luce sul pavimento; in `multiply` accende e spegne le vene dei muri.
 */
export class PulseMesh extends Mesh<Geometry, Shader> {
  private readonly _pulse: UniformGroup;
  private readonly _seen: Float32Array;
  private readonly _seenBuffer: Buffer;

  /** Ogni riquadro: angolo e lato in unità di mondo, angolo e lato nella texture dei dati in pixel. */
  constructor(data: TextureSource, quads: readonly { x: number; y: number; size: number; u: number; v: number; pixels: number }[], color: readonly [number, number, number]) {
    programs ??= {
      gpuProgram: GpuProgram.from({ vertex: { source: wgslSource, entryPoint: "mainVertex" }, fragment: { source: wgslSource, entryPoint: "mainFragment" } }),
      glProgram: GlProgram.from({ vertex: glslVert, fragment: glslFrag, name: "pulse-mesh" }),
    };
    const positions = new Float32Array(quads.length * VERTICES * 2), pixels = new Float32Array(quads.length * VERTICES * 2);
    const seen = new Float32Array(quads.length * VERTICES);
    const indices: number[] = [];
    quads.forEach((q, n) => {
      const last = VERTICES_PER_SIDE - 1;
      for (let j = 0; j <= last; j++) {
        for (let i = 0; i <= last; i++) {
          const v = n * VERTICES + j * VERTICES_PER_SIDE + i;
          positions.set([q.x + q.size * i / last, q.y + q.size * j / last], v * 2);
          pixels.set([q.u + q.pixels * i / last, q.v + q.pixels * j / last], v * 2);
          if (i < last && j < last) indices.push(v, v + 1, v + VERTICES_PER_SIDE + 1, v, v + VERTICES_PER_SIDE + 1, v + VERTICES_PER_SIDE);
        }
      }
    });
    const seenBuffer = new Buffer({ data: seen, usage: BufferUsage.VERTEX | BufferUsage.COPY_DST });
    const pulse = new UniformGroup({ uPulse: { value: new Float32Array([...color, 0]), type: "vec4<f32>" } });
    super({
      geometry: new Geometry({
        attributes: {
          aPosition: { buffer: new Buffer({ data: positions, usage: BufferUsage.VERTEX | BufferUsage.COPY_DST }), format: "float32x2" },
          aPixel: { buffer: new Buffer({ data: pixels, usage: BufferUsage.VERTEX | BufferUsage.COPY_DST }), format: "float32x2" },
          aSeen: { buffer: seenBuffer, format: "float32" },
        },
        indexBuffer: new Uint32Array(indices),
      }),
      shader: new Shader({ ...programs, resources: { pulseUniforms: pulse, uData: data } }),
    });
    this._pulse = pulse;
    this._seen = seen;
    this._seenBuffer = seenBuffer;
  }

  /** Quanto si vede il riquadro `quad` in ognuno dei suoi vertici, riga per riga. */
  setSeen(quad: number, values: ArrayLike<number>): void {
    this._seen.set(values, quad * VERTICES);
  }

  update(ms: number): void {
    (this._pulse.uniforms as { uPulse: Float32Array }).uPulse[3] = (ms / BEAT_MS) % 1;
    this._seenBuffer.update();
  }

  override destroy(): void {
    const { geometry, shader } = this;
    super.destroy();
    geometry.destroy(true);
    shader?.destroy();
  }
}
