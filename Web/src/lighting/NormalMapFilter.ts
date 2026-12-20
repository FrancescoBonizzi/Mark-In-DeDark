import { Filter, GlProgram, GpuProgram, Texture, UniformGroup } from "pixi.js";

// ---------------------------------------------------------------------------
// WGSL shader (WebGPU) — vertex + fragment in one source
// ---------------------------------------------------------------------------
/**
 * Mappa dei piedi: la y del piede (pixel della RT) si scrive in R e G come (y + FOOT_OFFSET) × FOOT_SCALE, 16 bit
 * in quarti di pixel, e B pieno dice che il piede c'è. Copre da −1024 a 15359: un piede fuori dallo schermo resta
 * leggibile, e la maschera lo prende al bordo.
 */
export const FOOT_SCALE = 4;
export const FOOT_OFFSET = 1024;
/** Il B della mappa dei piedi: come arriva la luce allo sprite (`lighting/piedi.ts`, ComeLaLuce). */
export const FOOT_KIND = { cima: 0x40, piede: 0x80, altezza: 0xff } as const;

const wgslSource = /* wgsl */ `
const FOOT_SCALE: f32 = ${FOOT_SCALE}.0;
const FOOT_OFFSET: f32 = ${FOOT_OFFSET}.0;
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
    uOcclusion:     vec4<f32>,   // x = 1 se c'è la maschera delle ombre, y = 1 se c'è la mappa dei piedi, z = altezza dei muri (px)
    uLightFloor:    vec4<f32>,   // xy = pavimento sotto la fiamma (px), z = altezza della fiamma (px), w = 1 se c'è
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
@group(1) @binding(5) var uShadowMask:        texture_2d<f32>;
@group(1) @binding(6) var uShadowMaskSampler: sampler;
@group(1) @binding(7) var uFootMap:           texture_2d<f32>;
@group(1) @binding(8) var uFootMapSampler:    sampler;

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

/**
 * Le normal strutturali (x est, y sud, z cielo) hanno la faccia dei muri girata di 45° verso il cielo, perché lo shader
 * di schermo la vedesse da una luce davanti (FACCIA in pulisci-immagini.py). In tre dimensioni la faccia è verticale:
 * l'angolo verso sud (0 la cima, 45° la faccia) raddoppia fino a 45° e poi cresce di 45°: la cima resta com'è, lo
 * spigolo che la raccorda va a metà, la faccia torna a 90° coi suoi mattoni smussati.
 */
fn faceUpright(n: vec3<f32>) -> vec3<f32> {
    let r = length(n.yz);
    let a = atan2(n.y, n.z);
    let t = a + clamp(a, 0.0, 0.78539816);
    return normalize(vec3<f32>(n.x, r * sin(t), r * cos(t)));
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

    // Quanto della luce arriva al pavimento sotto il pixel: al suo piede se la mappa dei piedi ce l'ha (B pieno),
    // altrimenti al pixel stesso. R e G sono la y del piede in quarti di pixel, spostata di FOOT_OFFSET.
    // La RT moltiplica il colore per l'alfa: il bordo semitrasparente di uno sprite torna al suo colore pieno.
    let footRaw    = textureSample(uFootMap, uFootMapSampler, normalMapUv);
    let foot       = vec4<f32>(footRaw.rgb / max(footRaw.a, 0.0001), footRaw.a);
    let footY      = (foot.r * 65280.0 + foot.g * 255.0) / FOOT_SCALE - FOOT_OFFSET;
    // B: 0 senza piede, 1/4 cima (sempre al buio), 1/2 piede, 1 in altezza.
    let onMap      = normalMapUniforms.uOcclusion.y > 0.5;
    let hasFoot    = onMap && foot.b > 0.375;
    let isCima     = onMap && foot.b > 0.125 && foot.b <= 0.375;
    let maskY      = select(pixelPos.y, footY, hasFoot);
    let maskUv     = clamp(vec2<f32>(pixelPos.x, maskY) / max(normalMapUniforms.uNormalMapSize, vec2<f32>(1.0, 1.0)), vec2<f32>(0.0), vec2<f32>(1.0));
    let shadow     = textureSample(uShadowMask, uShadowMaskSampler, maskUv).r;
    let visibility = select(1.0 - shadow * normalMapUniforms.uOcclusion.x, 0.0, isCima);

    // Early-out for transparent/semi-transparent pixels.
    // Threshold of 0.5 avoids accumulating black from semi-transparent sprite edges
    // that, with additive blending over multiple light passes, create a "black halo".
    if (diffuse.a < 0.5) { return vec4<f32>(0.0); }

    // Decode normal from [0,1] → [-1,1], flip Y for screen-space convention
    var n = normalSample.rgb * 2.0 - 1.0;
    n.y = -n.y;
    n = normalize(n);

    // Light vector from pixel to light in screen-space (xy in pixels, z = height)
    var lightVec = vec3<f32>(normalMapUniforms.uLightPosition.xy - pixelPos, normalMapUniforms.uLightPosition.z);
    var view = normalMapUniforms.uSpecParams.yzw;

    // In altezza (muri a nord e a sud e pilastri, B pieno nella mappa dei piedi): il pixel sta sul suo piede, alto
    // quanto dista da lui sullo schermo fino alla cima del muro, che sta alla sua altezza; la fiamma sul pavimento sotto
    // di lei, alla sua altezza. La faccia torna verticale (vedi FACCIA).
    let lf = normalMapUniforms.uLightFloor;
    if (hasFoot && foot.b > 0.75 && lf.w > 0.5) {
        let altezza = clamp(footY - pixelPos.y, 0.0, normalMapUniforms.uOcclusion.z);
        lightVec = vec3<f32>(lf.x - pixelPos.x, lf.y - footY, lf.z - altezza);
        n = faceUpright(n);
        // Anche chi guarda torna nel mondo vero: la VISTA è girata verso il cielo come le facce.
        view = faceUpright(view);
    }
    let lightDir = normalize(lightVec);

    // Lambertian diffuse
    let nDotL = max(dot(n, lightDir), 0.0);

    // Inverse-square attenuation (unclamped — mirrors C# shader behaviour)
    let actualDistSq = dot(lightVec, lightVec);
    let attenuation  = max(normalMapUniforms.uLightParams.x / max(actualDistSq, 1.0), 0.0);

    // C#: output = texColor * vertexColor * (AmbientColor + nDotL² * attenuation * LightColor * opacity)
    var lit = diffuse.rgb * (normalMapUniforms.uAmbientColor.rgb + normalMapUniforms.uLightColor.rgb * nDotL * nDotL * attenuation * normalMapUniforms.uLightParams.y * visibility);

    // Riflesso (Blinn-Phong) dalla specular degli oggetti: R = intensità, G = lucentezza 1..64. Non passa dal colore
    // del pixel: è la luce che rimbalza. Saltato senza specular (R = 0), così pow(0, 0) non entra mai.
    if (normalMapUniforms.uSpecParams.x > 0.5 && specSample.r > 0.0 && nDotL > 0.0) {
        let h = normalize(lightDir + view);
        let shininess = 1.0 + specSample.g * 63.0;
        let spec = specSample.r * pow(max(dot(n, h), 0.0), shininess) * attenuation * normalMapUniforms.uLightParams.y * visibility;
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

const float FOOT_SCALE = ${FOOT_SCALE}.0;
const float FOOT_OFFSET = ${FOOT_OFFSET}.0;

uniform sampler2D uTexture;
uniform sampler2D uNormalMap;
uniform sampler2D uSpecMap;
uniform sampler2D uShadowMask;
uniform sampler2D uFootMap;

uniform highp vec4 uInputSize;
uniform highp vec4 uInputClamp;

uniform highp vec4 uLightPosition;   // xy = screen pos (pixels), z = height
uniform highp vec4 uLightColor;      // rgb = light colour (0-1)
uniform highp vec4 uLightParams;     // x = distanceSq, y = opacity
uniform highp vec4 uAmbientColor;    // rgb = ambient (0-1) — C#: AmbientColor inside shader
uniform highp vec4 uSpecParams;     // x = 1 se la specular è accesa, yzw = direzione verso chi guarda
uniform highp vec4 uOcclusion;      // x = 1 se c'è la maschera delle ombre, y = 1 se c'è la mappa dei piedi, z = altezza dei muri (px)
uniform highp vec4 uLightFloor;     // xy = pavimento sotto la fiamma (px), z = altezza della fiamma (px), w = 1 se c'è
uniform highp vec2 uNormalMapSize;   // xy = normal map size in pixels

// Come faceUpright nel WGSL.
vec3 faceUpright(vec3 n) {
    float r = length(n.yz);
    float a = atan(n.y, n.z);
    float t = a + clamp(a, 0.0, 0.78539816);
    return normalize(vec3(n.x, r * sin(t), r * cos(t)));
}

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

    // Quanto della luce arriva al pavimento sotto il pixel: come nel WGSL.
    vec4 footRaw = texture(uFootMap, normalMapUv);
    vec4 foot = vec4(footRaw.rgb / max(footRaw.a, 0.0001), footRaw.a);
    float maskY = pixelPos.y;
    bool hasFoot = uOcclusion.y > 0.5 && foot.b > 0.375;
    bool isCima = uOcclusion.y > 0.5 && foot.b > 0.125 && foot.b <= 0.375;
    if (hasFoot) maskY = (foot.r * 65280.0 + foot.g * 255.0) / FOOT_SCALE - FOOT_OFFSET;
    vec2 maskUv = clamp(vec2(pixelPos.x, maskY) / max(uNormalMapSize, vec2(1.0)), 0.0, 1.0);
    float visibility = isCima ? 0.0 : 1.0 - texture(uShadowMask, maskUv).r * uOcclusion.x;

    vec3 n = normalSample.rgb * 2.0 - 1.0;
    n.y = -n.y;
    n = normalize(n);

    vec3 lightVec = vec3(uLightPosition.xy - pixelPos, uLightPosition.z);
    vec3 view = uSpecParams.yzw;
    // In altezza: come nel WGSL.
    if (hasFoot && foot.b > 0.75 && uLightFloor.w > 0.5) {
        float altezza = clamp(maskY - pixelPos.y, 0.0, uOcclusion.z);
        lightVec = vec3(uLightFloor.x - pixelPos.x, uLightFloor.y - maskY, uLightFloor.z - altezza);
        n = faceUpright(n);
        view = faceUpright(view);
    }
    vec3 lightDir = normalize(lightVec);

    float nDotL = max(dot(n, lightDir), 0.0);

    float actualDistSq = dot(lightVec, lightVec);
    float attenuation  = max(uLightParams.x / max(actualDistSq, 1.0), 0.0);

    // C#: output = texColor * vertexColor * (AmbientColor + nDotL² * attenuation * LightColor * opacity)
    vec3 lit = diffuse.rgb * (uAmbientColor.rgb + uLightColor.rgb * nDotL * nDotL * attenuation * uLightParams.y * visibility);

    // Riflesso (Blinn-Phong): come nel WGSL.
    if (uSpecParams.x > 0.5 && specSample.r > 0.0 && nDotL > 0.0) {
        vec3 h = normalize(lightDir + view);
        float shininess = 1.0 + specSample.g * 63.0;
        float spec = specSample.r * pow(max(dot(n, h), 0.0), shininess) * attenuation * uLightParams.y * visibility;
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
      uOcclusion: { value: new Float32Array([0, 0, 0, 0]), type: "vec4<f32>" },
      uLightFloor: { value: new Float32Array([0, 0, 0, 0]), type: "vec4<f32>" },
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
        uShadowMask: emptySource,
        uShadowMaskSampler: emptySource.style,
        uFootMap: emptySource,
        uFootMapSampler: emptySource.style,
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

  /**
   * Maschera delle ombre della luce della passata (R = quanto è in ombra, alla stessa inquadratura della normal map,
   * a qualunque risoluzione), oppure null: la luce arriva ovunque. Va impostata a ogni passata.
   */
  setShadowMask(texture: Texture | null): void {
    const u = this._normalMapUniforms.uniforms as { uOcclusion: Float32Array };
    u.uOcclusion[0] = texture ? 1 : 0;
    const source = (texture ?? Texture.EMPTY).source;
    this.resources["uShadowMask"] = source;
    this.resources["uShadowMaskSampler"] = source.style;
  }

  /**
   * Mappa dei piedi (stessa misura della normal map, vedi FOOT_SCALE), oppure null: ogni pixel prende la maschera al
   * suo posto, come il pavimento.
   */
  setFootMap(texture: Texture | null): void {
    const u = this._normalMapUniforms.uniforms as { uOcclusion: Float32Array };
    u.uOcclusion[1] = texture ? 1 : 0;
    const source = (texture ?? Texture.EMPTY).source;
    this.resources["uFootMap"] = source;
    this.resources["uFootMapSampler"] = source.style;
  }

  /**
   * Il pavimento sotto la fiamma (pixel della RT) e la sua altezza sullo schermo, per i pixel in altezza della mappa
   * dei piedi; null: anche loro prendono la luce sul piano dello schermo. Va impostato a ogni passata.
   */
  /** Quanto è alta sullo schermo la cima dei muri, in pixel della RT. */
  setWallHeight(px: number): void {
    (this._normalMapUniforms.uniforms as { uOcclusion: Float32Array }).uOcclusion[2] = px;
  }

  setLightFloor(floor: { x: number; y: number; height: number } | null): void {
    const u = this._normalMapUniforms.uniforms as { uLightFloor: Float32Array };
    u.uLightFloor[0] = floor?.x ?? 0;
    u.uLightFloor[1] = floor?.y ?? 0;
    u.uLightFloor[2] = floor?.height ?? 0;
    u.uLightFloor[3] = floor ? 1 : 0;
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
