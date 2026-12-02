import { Filter, GlProgram, GpuProgram, Texture, UniformGroup } from "pixi.js";

// ---------------------------------------------------------------------------
// WGSL shader (WebGPU) — vertex + fragment in one source
// ---------------------------------------------------------------------------
const wgslSource = /* wgsl */ `
struct GlobalFilterUniforms {
    uInputSize:    vec4<f32>,
    uInputPixel:   vec4<f32>,
    uInputClamp:   vec4<f32>,
    uOutputFrame:  vec4<f32>,
    uGlobalFrame:  vec4<f32>,
    uOutputTexture:vec4<f32>,
};

struct NormalMapUniforms {
    uLightPosition: vec4<f32>,   // xy = screen pos (pixels), z = height, w = unused
    uLightColor:    vec4<f32>,   // rgb = light colour (0-1), a = unused
    uLightParams:   vec4<f32>,   // x = distanceSq, y = opacity, zw = unused
    uAmbientColor:  vec4<f32>,   // rgb = ambient (0-1), a = unused — C#: AmbientColor inside shader
    uSpecParams:    vec4<f32>,   // x = 1 se la specular è accesa, yzw = direzione verso chi guarda
    uNormalMapSize: vec2<f32>,   // xy = normal map size in pixels
};

@group(0) @binding(0) var<uniform> gfu: GlobalFilterUniforms;
@group(0) @binding(1) var uTexture:  texture_2d<f32>;
@group(0) @binding(2) var uSampler:  sampler;

@group(1) @binding(0) var<uniform> normalMapUniforms: NormalMapUniforms;
@group(1) @binding(1) var uNormalMap:        texture_2d<f32>;
@group(1) @binding(2) var uNormalMapSampler: sampler;
@group(1) @binding(3) var uSpecMap:          texture_2d<f32>;
@group(1) @binding(4) var uSpecMapSampler:   sampler;

struct VSOutput {
    @builtin(position) position: vec4<f32>,
    @location(0) uv: vec2<f32>,
};

fn filterVertexPosition(aPosition: vec2<f32>) -> vec4<f32> {
    var pos = aPosition * gfu.uOutputFrame.zw + gfu.uOutputFrame.xy;
    pos.x = pos.x * (2.0 / gfu.uOutputTexture.x) - 1.0;
    pos.y = pos.y * (2.0 * gfu.uOutputTexture.z / gfu.uOutputTexture.y) - gfu.uOutputTexture.z;
    return vec4<f32>(pos, 0.0, 1.0);
}

fn filterTextureCoord(aPosition: vec2<f32>) -> vec2<f32> {
    return aPosition * (gfu.uOutputFrame.zw * gfu.uInputSize.zw);
}

@vertex
fn mainVertex(@location(0) aPosition: vec2<f32>) -> VSOutput {
    return VSOutput(filterVertexPosition(aPosition), filterTextureCoord(aPosition));
}

@fragment
fn mainFragment(@location(0) uv: vec2<f32>) -> @location(0) vec4<f32> {
    let clampedUv = clamp(uv, gfu.uInputClamp.xy, gfu.uInputClamp.zw);
    let diffuse = textureSample(uTexture, uSampler, clampedUv);

    // Pixel position in screen-space — correct regardless of filter pool texture size
    let pixelPos = clampedUv * gfu.uInputSize.xy;

    // Sample normal map with corrected UV for the separate RenderTexture. Tutte le texture si leggono prima
    // dell'uscita anticipata: WGSL vuole textureSample in un flusso uniforme, e dopo un return che dipende dal
    // pixel il modulo non compila.
    let normalMapUv   = pixelPos / max(normalMapUniforms.uNormalMapSize, vec2<f32>(1.0, 1.0));
    let normalSample  = textureSample(uNormalMap, uNormalMapSampler, normalMapUv);
    let specSample    = textureSample(uSpecMap, uSpecMapSampler, normalMapUv);

    // Early-out for transparent/semi-transparent pixels.
    // Threshold of 0.5 avoids accumulating black from semi-transparent sprite edges
    // that, with additive blending over multiple light passes, create a "black halo".
    if (diffuse.a < 0.5) { return vec4<f32>(0.0); }

    // Decode normal from [0,1] → [-1,1], flip Y for screen-space convention
    var n = normalSample.rgb * 2.0 - 1.0;
    n.y = -n.y;
    n = normalize(n);

    // Light vector from pixel to light in screen-space (xy in pixels, z = height)
    let lightVec = vec3<f32>(normalMapUniforms.uLightPosition.xy - pixelPos, normalMapUniforms.uLightPosition.z);
    let lightDir = normalize(lightVec);

    // Lambertian diffuse
    let nDotL = max(dot(n, lightDir), 0.0);

    // Inverse-square attenuation (unclamped — mirrors C# shader behaviour)
    let actualDistSq = dot(lightVec, lightVec);
    let attenuation  = max(normalMapUniforms.uLightParams.x / max(actualDistSq, 1.0), 0.0);

    // C#: output = texColor * vertexColor * (AmbientColor + nDotL² * attenuation * LightColor * opacity)
    var lit = diffuse.rgb * (normalMapUniforms.uAmbientColor.rgb + normalMapUniforms.uLightColor.rgb * nDotL * nDotL * attenuation * normalMapUniforms.uLightParams.y);

    // Riflesso (Blinn-Phong) dalla specular degli oggetti: R = intensità, G = lucentezza 1..64. Non passa dal colore
    // del pixel: è la luce che rimbalza. Saltato senza specular (R = 0), così pow(0, 0) non entra mai.
    if (normalMapUniforms.uSpecParams.x > 0.5 && specSample.r > 0.0 && nDotL > 0.0) {
        let h = normalize(lightDir + normalMapUniforms.uSpecParams.yzw);
        let shininess = 1.0 + specSample.g * 63.0;
        let spec = specSample.r * pow(max(dot(n, h), 0.0), shininess) * attenuation * normalMapUniforms.uLightParams.y;
        lit = lit + normalMapUniforms.uLightColor.rgb * spec;
    }
    return vec4<f32>(lit, diffuse.a);
}
`;

// ---------------------------------------------------------------------------
// GLSL vertex (standard PixiJS filter vertex)
// ---------------------------------------------------------------------------
const glslVert = /* glsl */ `
precision highp float;
precision highp int;

in vec2 aPosition;
out vec2 vTextureCoord;

uniform highp vec4 uInputSize;
uniform highp vec4 uOutputFrame;
uniform highp vec4 uOutputTexture;

vec4 filterVertexPosition(void) {
    vec2 position = aPosition * uOutputFrame.zw + uOutputFrame.xy;
    position.x = position.x * (2.0 / uOutputTexture.x) - 1.0;
    position.y = position.y * (2.0 * uOutputTexture.z / uOutputTexture.y) - uOutputTexture.z;
    return vec4(position, 0.0, 1.0);
}

vec2 filterTextureCoord(void) {
    return aPosition * (uOutputFrame.zw * uInputSize.zw);
}

void main(void) {
    gl_Position  = filterVertexPosition();
    vTextureCoord = filterTextureCoord();
}
`;

// ---------------------------------------------------------------------------
// GLSL fragment (WebGL2)
// ---------------------------------------------------------------------------
const glslFrag = /* glsl */ `
precision highp float;
precision highp int;

in vec2 vTextureCoord;
out vec4 finalColor;

uniform sampler2D uTexture;
uniform sampler2D uNormalMap;
uniform sampler2D uSpecMap;

uniform highp vec4 uInputSize;
uniform highp vec4 uInputClamp;

uniform highp vec4 uLightPosition;   // xy = screen pos (pixels), z = height
uniform highp vec4 uLightColor;      // rgb = light colour (0-1)
uniform highp vec4 uLightParams;     // x = distanceSq, y = opacity
uniform highp vec4 uAmbientColor;    // rgb = ambient (0-1) — C#: AmbientColor inside shader
uniform highp vec4 uSpecParams;     // x = 1 se la specular è accesa, yzw = direzione verso chi guarda
uniform highp vec2 uNormalMapSize;   // xy = normal map size in pixels

void main(void) {
    vec2 uv = clamp(vTextureCoord, uInputClamp.xy, uInputClamp.zw);
    vec4 diffuse = texture(uTexture, uv);

    // Early-out: same threshold as WGSL to avoid black-halo accumulation on semi-transparent edges.
    if (diffuse.a < 0.5) { finalColor = vec4(0.0); return; }

    // Pixel position in screen-space — correct regardless of filter pool texture size
    vec2 pixelPos = uv * uInputSize.xy;

    // Sample normal map with corrected UV for the separate RenderTexture
    vec2 normalMapUv   = pixelPos / max(uNormalMapSize, vec2(1.0));
    vec4 normalSample  = texture(uNormalMap, normalMapUv);
    vec4 specSample    = texture(uSpecMap, normalMapUv);

    vec3 n = normalSample.rgb * 2.0 - 1.0;
    n.y = -n.y;
    n = normalize(n);

    vec3 lightVec = vec3(uLightPosition.xy - pixelPos, uLightPosition.z);
    vec3 lightDir = normalize(lightVec);

    float nDotL = max(dot(n, lightDir), 0.0);

    float actualDistSq = dot(lightVec, lightVec);
    float attenuation  = max(uLightParams.x / max(actualDistSq, 1.0), 0.0);

    // C#: output = texColor * vertexColor * (AmbientColor + nDotL² * attenuation * LightColor * opacity)
    vec3 lit = diffuse.rgb * (uAmbientColor.rgb + uLightColor.rgb * nDotL * nDotL * attenuation * uLightParams.y);

    // Riflesso (Blinn-Phong): come nel WGSL.
    if (uSpecParams.x > 0.5 && specSample.r > 0.0 && nDotL > 0.0) {
        vec3 h = normalize(lightDir + uSpecParams.yzw);
        float shininess = 1.0 + specSample.g * 63.0;
        float spec = specSample.r * pow(max(dot(n, h), 0.0), shininess) * attenuation * uLightParams.y;
        lit += uLightColor.rgb * spec;
    }
    finalColor = vec4(lit, diffuse.a);
}
`;

// ---------------------------------------------------------------------------
// NormalMapFilter class
// ---------------------------------------------------------------------------

export class NormalMapFilter extends Filter {
  private readonly _normalMapUniforms: UniformGroup;

  constructor() {
    const gpuProgram = GpuProgram.from({
      vertex: { source: wgslSource, entryPoint: "mainVertex" },
      fragment: { source: wgslSource, entryPoint: "mainFragment" },
    });

    const glProgram = GlProgram.from({
      vertex: glslVert,
      fragment: glslFrag,
      name: "normal-map-filter",
    });

    const normalMapUniforms = new UniformGroup({
      uLightPosition: {
        value: new Float32Array([0, 0, 75, 0]),
        type: "vec4<f32>",
      },
      uLightColor: { value: new Float32Array([1, 1, 1, 0]), type: "vec4<f32>" },
      uLightParams: {
        value: new Float32Array([640000, 1, 0, 0]),
        type: "vec4<f32>",
      },
      uAmbientColor: {
        value: new Float32Array([0, 0, 0, 0]),
        type: "vec4<f32>",
      },
      uSpecParams: { value: new Float32Array([0, 0, 0, 1]), type: "vec4<f32>" },
      uNormalMapSize: { value: new Float32Array([1, 1]), type: "vec2<f32>" },
    });

    const emptySource = Texture.EMPTY.source;

    super({
      gpuProgram,
      glProgram,
      resources: {
        normalMapUniforms,
        uNormalMap: emptySource,
        uNormalMapSampler: emptySource.style,
        uSpecMap: emptySource,
        uSpecMapSampler: emptySource.style,
      },
    });

    this._normalMapUniforms = normalMapUniforms;
  }

  /** Update ambient color before the per-light loop. Mirrors C# AmbientColor uniform. */
  setAmbientColor(color: { r: number; g: number; b: number }): void {
    const u = this._normalMapUniforms.uniforms as {
      uAmbientColor: Float32Array;
    };
    u.uAmbientColor[0] = color.r;
    u.uAmbientColor[1] = color.g;
    u.uAmbientColor[2] = color.b;
  }

  /** Update light parameters before each render. */
  setLight(
    screenX: number,
    screenY: number,
    z: number,
    color: { r: number; g: number; b: number },
    distanceSq: number,
    opacity: number,
  ): void {
    const u = this._normalMapUniforms.uniforms as {
      uLightPosition: Float32Array;
      uLightColor: Float32Array;
      uLightParams: Float32Array;
    };
    u.uLightPosition[0] = screenX;
    u.uLightPosition[1] = screenY;
    u.uLightPosition[2] = z;
    u.uLightColor[0] = color.r;
    u.uLightColor[1] = color.g;
    u.uLightColor[2] = color.b;
    u.uLightParams[0] = distanceSq;
    u.uLightParams[1] = opacity;
  }

  /**
   * Specular della passata: la texture (stessa misura della normal map) e la direzione verso chi guarda, oppure
   * null per spegnerla. Va impostata a ogni passata: il filtro è condiviso fra pavimento e oggetti.
   */
  setSpecular(texture: Texture | null, view: { x: number; y: number; z: number } = { x: 0, y: 0, z: 1 }): void {
    const u = this._normalMapUniforms.uniforms as { uSpecParams: Float32Array };
    const k = Math.hypot(view.x, view.y, view.z) || 1;
    u.uSpecParams[0] = texture ? 1 : 0;
    u.uSpecParams[1] = view.x / k;
    u.uSpecParams[2] = view.y / k;
    u.uSpecParams[3] = view.z / k;
    const source = (texture ?? Texture.EMPTY).source;
    this.resources["uSpecMap"] = source;
    this.resources["uSpecMapSampler"] = source.style;
  }

  /** Swap the normal map texture used by the filter. */
  setNormalMap(texture: Texture): void {
    const u = this._normalMapUniforms.uniforms as {
      uNormalMapSize: Float32Array;
    };
    u.uNormalMapSize[0] = texture.source.width || 1;
    u.uNormalMapSize[1] = texture.source.height || 1;
    this.resources["uNormalMap"] = texture.source;
    this.resources["uNormalMapSampler"] = texture.source.style;
  }
}
