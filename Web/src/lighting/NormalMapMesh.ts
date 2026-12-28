import { Container, GlProgram, GpuProgram, Mesh, MeshGeometry, Shader, Texture, UniformGroup } from "pixi.js";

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
/**
 * Il B della mappa dei piedi: come arriva la luce allo sprite (`lighting/piedi.ts`, ComeLaLuce). Le due
 * voci `…SenzaRiflesso` prendono la luce allo stesso modo, ma l'acqua non le specchia (`WaterMesh`).
 */
export const FOOT_KIND = { terra: 0x10, cima: 0x40, piede: 0x80, piedeSenzaRiflesso: 0x90, altezzaSenzaRiflesso: 0xe0, altezza: 0xff } as const;

/** La lanterna traforata: la luce fra una stella e l'altra, e quanto ne aggiunge una stella. In media resta quella di prima. */
const STARS_DIM = 0.6;
const STARS_BRIGHT = 1.9;
/**
 * Le cime dei muri stanno più in alto di ogni fiamma, che quindi non le tocca: le arriva solo la luce che rimbalza dalla
 * stanza, senza ombre, che cala piano con la distanza (TOPS_REACH, pixel della RT: una cella è 144). Senza, un blocco di muri
 * era un rettangolo nero dal bordo netto accanto al pavimento acceso; più forte, le cime sembrano pavimento.
 */
const TOPS_BOUNCE = 0.15;
const TOPS_REACH = 200;

const wgslSource = /* wgsl */ `
const FOOT_SCALE: f32 = ${FOOT_SCALE}.0;
const FOOT_OFFSET: f32 = ${FOOT_OFFSET}.0;
const STARS_DIM: f32 = ${STARS_DIM};
const STARS_BRIGHT: f32 = ${STARS_BRIGHT};
const TOPS_BOUNCE: f32 = ${TOPS_BOUNCE.toFixed(3)};
const TOPS_REACH: f32 = ${TOPS_REACH}.0;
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

struct NormalMapUniforms {
    uLightPosition: vec4<f32>,   // xy = screen pos (pixels), z = height, w = 1 se vola sopra i muri
    uLightColor:    vec4<f32>,   // rgb = light colour (0-1), a = unused
    uLightParams:   vec4<f32>,   // x = distanceSq, y = opacity, z = giro della lanterna traforata (rad), w = 1 se c'è
    uAmbientColor:  vec4<f32>,   // rgb = ambient (0-1), a = unused
    uSpecParams:    vec4<f32>,   // x = 1 se la specular è accesa, yzw = direzione verso chi guarda
    uOcclusion:     vec4<f32>,   // x = 1 se c'è la maschera delle ombre, y = 1 se c'è la mappa dei piedi, z = altezza dei muri (px)
    uLightFloor:    vec4<f32>,   // xy = pavimento sotto la fiamma (px), z = altezza della fiamma (px), w = 1 se c'è
    uNormalMapSize: vec2<f32>,   // xy = normal map size in pixels
};

@group(0) @binding(0) var<uniform> globalUniforms: GlobalUniforms;
@group(1) @binding(0) var<uniform> localUniforms: LocalUniforms;

@group(2) @binding(0) var<uniform> normalMapUniforms: NormalMapUniforms;
@group(2) @binding(1) var uNormalMap:        texture_2d<f32>;
@group(2) @binding(2) var uNormalMapSampler: sampler;
@group(2) @binding(3) var uSpecMap:          texture_2d<f32>;
@group(2) @binding(4) var uSpecMapSampler:   sampler;
@group(2) @binding(5) var uShadowMask:        texture_2d<f32>;
@group(2) @binding(6) var uShadowMaskSampler: sampler;
@group(2) @binding(7) var uFootMap:           texture_2d<f32>;
@group(2) @binding(8) var uFootMapSampler:    sampler;
@group(2) @binding(9) var uTexture:           texture_2d<f32>;
@group(2) @binding(10) var uSampler:          sampler;

struct VSOutput {
    @builtin(position) position: vec4<f32>,
    @location(0) uv: vec2<f32>,
};

@vertex
fn mainVertex(@location(0) aPosition: vec2<f32>, @location(1) aUV: vec2<f32>) -> VSOutput {
    let mvp = globalUniforms.uProjectionMatrix * globalUniforms.uWorldTransformMatrix * localUniforms.uTransformMatrix;
    return VSOutput(vec4<f32>((mvp * vec3<f32>(aPosition, 1.0)).xy, 0.0, 1.0), aUV);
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

/**
 * La lanterna traforata: stelle di luce che le girano attorno. Ogni direzione dalla lampada cade in una casella di 30°
 * di giro e di altezza, con una stella di misura sua; fra una e l'altra resta la luce che filtra.
 */
fn lanternStars(d: vec3<f32>, phase: f32) -> f32 {
    let turn = (atan2(d.y, d.x) - phase) / 6.2831853 * 12.0;
    let rise = atan2(d.z, max(length(d.xy), 0.001)) / 6.2831853 * 12.0;
    let row  = floor(rise);
    let u    = turn + row * 0.37 + 24.0;
    let col  = floor(u) % 12.0;
    let q    = vec2<f32>(fract(u), fract(rise)) - 0.5;
    let size = 0.2 + 0.2 * fract(sin(col * 12.9898 + row * 78.233) * 43758.547);
    let r    = length(q) / (1.0 + 0.35 * cos(5.0 * atan2(q.y, q.x) + col));
    let star = STARS_DIM + STARS_BRIGHT * (1.0 - smoothstep(size * 0.55, size, r));
    // Quasi a piombo sopra e sotto la lampada le caselle si stringono in uno spruzzo di punte: lì la luce è unita.
    return mix(1.0, star, smoothstep(0.55, 0.85, length(d.xy) / max(length(d), 0.001)));
}

@fragment
fn mainFragment(@location(0) uv: vec2<f32>) -> @location(0) vec4<f32> {
    let diffuse = textureSample(uTexture, uSampler, uv);
    let pixelPos = uv * normalMapUniforms.uNormalMapSize;

    // Tutte le texture si leggono prima dell'uscita anticipata: WGSL vuole textureSample in un flusso uniforme, e dopo
    // un return che dipende dal pixel il modulo non compila.
    let normalMapUv   = uv;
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
    let visibility = select(1.0 - shadow * normalMapUniforms.uOcclusion.x, normalMapUniforms.uLightPosition.w, isCima);
    var isTop      = isCima;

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
        isTop = n.z > 0.9 && altezza > lf.z;
        n = faceUpright(n);
        // Anche chi guarda torna nel mondo vero: la VISTA è girata verso il cielo come le facce.
        view = faceUpright(view);
    }
    let lightDir = normalize(lightVec);

    // Lambertian diffuse
    let nDotL = max(dot(n, lightDir), 0.0);

    // Inverse-square attenuation (unclamped)
    let actualDistSq = dot(lightVec, lightVec);
    var attenuation  = max(normalMapUniforms.uLightParams.x / max(actualDistSq, 1.0), 0.0);
    if (normalMapUniforms.uLightParams.w > 0.5) { attenuation = attenuation * lanternStars(-lightVec, normalMapUniforms.uLightParams.z); }

    // lit = diffuse * (ambient + lightColor * nDotL² * attenuation * opacity * visibility)
    var lit = diffuse.rgb * (normalMapUniforms.uAmbientColor.rgb + normalMapUniforms.uLightColor.rgb * nDotL * nDotL * attenuation * normalMapUniforms.uLightParams.y * visibility);

    if (isTop && normalMapUniforms.uLightPosition.w < 0.5) {
        let far = (pixelPos - normalMapUniforms.uLightPosition.xy) / TOPS_REACH;
        let fade = 1.0 / (1.0 + dot(far, far));
        lit = lit + diffuse.rgb * normalMapUniforms.uLightColor.rgb * TOPS_BOUNCE * fade * fade * normalMapUniforms.uLightParams.y;
    }

    // Riflesso (Blinn-Phong) dalla specular degli oggetti: R = intensità, G = lucentezza 1..64. Non passa dal colore
    // del pixel: è la luce che rimbalza. Saltato senza specular (R = 0), così pow(0, 0) non entra mai.
    if (normalMapUniforms.uSpecParams.x > 0.5 && specSample.r > 0.0 && nDotL > 0.0) {
        let h = normalize(lightDir + view);
        let shininess = 1.0 + specSample.g * 63.0;
        let spec = specSample.r * pow(max(dot(n, h), 0.0), shininess) * attenuation * normalMapUniforms.uLightParams.y * visibility;
        lit = lit + normalMapUniforms.uLightColor.rgb * spec;
    }
    // L'alfa la scrive solo la passata della luce di fondo: sommata a ogni luce, un pixel semitrasparente diventava pieno.
    // La radice perché la fusione "add" di Pixi in WebGPU moltiplica l'alfa per sé stessa; in WebGL no.
    return vec4<f32>(lit, select(0.0, sqrt(diffuse.a), normalMapUniforms.uLightParams.x <= 0.0));
}
`;

// ---------------------------------------------------------------------------
// GLSL vertex
// ---------------------------------------------------------------------------
const glslVert = /* glsl */ `
precision highp float;

in vec2 aPosition;
in vec2 aUV;
out vec2 vTextureCoord;

uniform mat3 uProjectionMatrix;
uniform mat3 uWorldTransformMatrix;
uniform mat3 uTransformMatrix;

void main(void) {
    mat3 mvp = uProjectionMatrix * uWorldTransformMatrix * uTransformMatrix;
    gl_Position = vec4((mvp * vec3(aPosition, 1.0)).xy, 0.0, 1.0);
    vTextureCoord = aUV;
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
const float STARS_DIM = ${STARS_DIM};
const float STARS_BRIGHT = ${STARS_BRIGHT};
const float TOPS_BOUNCE = ${TOPS_BOUNCE.toFixed(3)};
const float TOPS_REACH = ${TOPS_REACH}.0;

uniform sampler2D uTexture;
uniform sampler2D uNormalMap;
uniform sampler2D uSpecMap;
uniform sampler2D uShadowMask;
uniform sampler2D uFootMap;

uniform highp vec4 uLightPosition;   // xy = screen pos (pixels), z = height, w = 1 se vola sopra i muri
uniform highp vec4 uLightColor;      // rgb = light colour (0-1)
uniform highp vec4 uLightParams;     // x = distanceSq, y = opacity, z = giro della lanterna traforata (rad), w = 1 se c'è
uniform highp vec4 uAmbientColor;    // rgb = ambient (0-1)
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

// Come lanternStars nel WGSL.
float lanternStars(vec3 d, float phase) {
    float turn = (atan(d.y, d.x) - phase) / 6.2831853 * 12.0;
    float rise = atan(d.z, max(length(d.xy), 0.001)) / 6.2831853 * 12.0;
    float row  = floor(rise);
    float u    = turn + row * 0.37 + 24.0;
    float col  = mod(floor(u), 12.0);
    vec2 q     = vec2(fract(u), fract(rise)) - 0.5;
    float size = 0.2 + 0.2 * fract(sin(col * 12.9898 + row * 78.233) * 43758.547);
    float r    = length(q) / (1.0 + 0.35 * cos(5.0 * atan(q.y, q.x) + col));
    float star = STARS_DIM + STARS_BRIGHT * (1.0 - smoothstep(size * 0.55, size, r));
    return mix(1.0, star, smoothstep(0.55, 0.85, length(d.xy) / max(length(d), 0.001)));
}

void main(void) {
    vec2 uv = vTextureCoord;
    vec4 diffuse = texture(uTexture, uv);

    // Early-out: same threshold as WGSL to avoid black-halo accumulation on semi-transparent edges.
    if (diffuse.a < 0.5) { finalColor = vec4(0.0); return; }

    vec2 pixelPos = uv * uNormalMapSize;
    vec2 normalMapUv = uv;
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
    float visibility = isCima ? uLightPosition.w : 1.0 - texture(uShadowMask, maskUv).r * uOcclusion.x;
    bool isTop = isCima;

    vec3 n = normalSample.rgb * 2.0 - 1.0;
    n.y = -n.y;
    n = normalize(n);

    vec3 lightVec = vec3(uLightPosition.xy - pixelPos, uLightPosition.z);
    vec3 view = uSpecParams.yzw;
    // In altezza: come nel WGSL.
    if (hasFoot && foot.b > 0.75 && uLightFloor.w > 0.5) {
        float altezza = clamp(maskY - pixelPos.y, 0.0, uOcclusion.z);
        lightVec = vec3(uLightFloor.x - pixelPos.x, uLightFloor.y - maskY, uLightFloor.z - altezza);
        isTop = n.z > 0.9 && altezza > uLightFloor.z;
        n = faceUpright(n);
        view = faceUpright(view);
    }
    vec3 lightDir = normalize(lightVec);

    float nDotL = max(dot(n, lightDir), 0.0);

    float actualDistSq = dot(lightVec, lightVec);
    float attenuation  = max(uLightParams.x / max(actualDistSq, 1.0), 0.0);
    if (uLightParams.w > 0.5) attenuation *= lanternStars(-lightVec, uLightParams.z);

    // lit = diffuse * (ambient + lightColor * nDotL² * attenuation * opacity * visibility)
    vec3 lit = diffuse.rgb * (uAmbientColor.rgb + uLightColor.rgb * nDotL * nDotL * attenuation * uLightParams.y * visibility);

    if (isTop && uLightPosition.w < 0.5) {
        vec2 far = (pixelPos - uLightPosition.xy) / TOPS_REACH;
        float fade = 1.0 / (1.0 + dot(far, far));
        lit += diffuse.rgb * uLightColor.rgb * TOPS_BOUNCE * fade * fade * uLightParams.y;
    }

    // Riflesso (Blinn-Phong): come nel WGSL.
    if (uSpecParams.x > 0.5 && specSample.r > 0.0 && nDotL > 0.0) {
        vec3 h = normalize(lightDir + view);
        float shininess = 1.0 + specSample.g * 63.0;
        float spec = specSample.r * pow(max(dot(n, h), 0.0), shininess) * attenuation * uLightParams.y * visibility;
        lit += uLightColor.rgb * spec;
    }
    finalColor = vec4(lit, uLightParams.x <= 0.0 ? diffuse.a : 0.0);
}
`;

/** I programmi sono gli stessi per ogni luce: compilati una volta sola. */
let programs: { gpuProgram: GpuProgram; glProgram: GlProgram } | null = null;

/**
 * La luce di una sorgente sulla scena (pavimento o oggetti): un rettangolo grande quanto la RT, sommato a quelli delle
 * altre luci nella stessa passata.
 *
 * NOTE: è una mesh e non un filtro perché un filtro ricopia prima tutta la scena in una texture sua, a ogni luce.
 */
export class NormalMapMesh extends Mesh<MeshGeometry, Shader> {
  private readonly _normalMapUniforms: UniformGroup;

  /** `scene` è la RT da illuminare, `normalMap` le sue normal: stessa misura. */
  constructor(scene: Texture, normalMap: Texture) {
    programs ??= {
      gpuProgram: GpuProgram.from({
        vertex: { source: wgslSource, entryPoint: "mainVertex" },
        fragment: { source: wgslSource, entryPoint: "mainFragment" },
      }),
      glProgram: GlProgram.from({ vertex: glslVert, fragment: glslFrag, name: "normal-map-mesh" }),
    };
    const { width, height } = scene;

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
      uNormalMapSize: { value: new Float32Array([width, height]), type: "vec2<f32>" },
    });

    const emptySource = Texture.EMPTY.source;

    super({
      geometry: new MeshGeometry({
        positions: new Float32Array([0, 0, width, 0, width, height, 0, height]),
        uvs: new Float32Array([0, 0, 1, 0, 1, 1, 0, 1]),
        indices: new Uint32Array([0, 1, 2, 0, 2, 3]),
      }),
      shader: new Shader({
        ...programs,
        resources: {
          normalMapUniforms,
          uTexture: scene.source,
          uSampler: scene.source.style,
          uNormalMap: normalMap.source,
          uNormalMapSampler: normalMap.source.style,
          uSpecMap: emptySource,
          uSpecMapSampler: emptySource.style,
          uShadowMask: emptySource,
          uShadowMaskSampler: emptySource.style,
          uFootMap: emptySource,
          uFootMapSampler: emptySource.style,
        },
      }),
    });
    this.blendMode = "add";

    this._normalMapUniforms = normalMapUniforms;
  }

  /** Update ambient color before the per-light loop. */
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

  /** Il giro della lanterna traforata che proietta stelle (null: una luce uguale tutt'attorno) e se la luce vola sopra i muri. */
  setLightKind(spinPhase: number | null, isAboveWalls: boolean): void {
    const u = this._normalMapUniforms.uniforms as { uLightPosition: Float32Array; uLightParams: Float32Array };
    u.uLightPosition[3] = isAboveWalls ? 1 : 0;
    u.uLightParams[2] = spinPhase ?? 0;
    u.uLightParams[3] = spinPhase === null ? 0 : 1;
  }

  /**
   * Specular della passata: la texture (stessa misura della normal map) e la direzione verso chi guarda, oppure
   * null per spegnerla.
   */
  setSpecular(texture: Texture | null, view: { x: number; y: number; z: number } = { x: 0, y: 0, z: 1 }): void {
    const u = this._normalMapUniforms.uniforms as { uSpecParams: Float32Array };
    const k = Math.hypot(view.x, view.y, view.z) || 1;
    u.uSpecParams[0] = texture ? 1 : 0;
    u.uSpecParams[1] = view.x / k;
    u.uSpecParams[2] = view.y / k;
    u.uSpecParams[3] = view.z / k;
    const source = (texture ?? Texture.EMPTY).source;
    this.shader!.resources["uSpecMap"] = source;
    this.shader!.resources["uSpecMapSampler"] = source.style;
  }

  /**
   * Maschera delle ombre della luce della passata (R = quanto è in ombra, alla stessa inquadratura della normal map,
   * a qualunque risoluzione), oppure null: la luce arriva ovunque.
   */
  setShadowMask(texture: Texture | null): void {
    const u = this._normalMapUniforms.uniforms as { uOcclusion: Float32Array };
    u.uOcclusion[0] = texture ? 1 : 0;
    const source = (texture ?? Texture.EMPTY).source;
    this.shader!.resources["uShadowMask"] = source;
    this.shader!.resources["uShadowMaskSampler"] = source.style;
  }

  /**
   * Mappa dei piedi (stessa misura della normal map, vedi FOOT_SCALE), oppure null: ogni pixel prende la maschera al
   * suo posto, come il pavimento.
   */
  setFootMap(texture: Texture | null): void {
    const u = this._normalMapUniforms.uniforms as { uOcclusion: Float32Array };
    u.uOcclusion[1] = texture ? 1 : 0;
    const source = (texture ?? Texture.EMPTY).source;
    this.shader!.resources["uFootMap"] = source;
    this.shader!.resources["uFootMapSampler"] = source.style;
  }

  /** Quanto è alta sullo schermo la cima dei muri, in pixel della RT. */
  setWallHeight(px: number): void {
    (this._normalMapUniforms.uniforms as { uOcclusion: Float32Array }).uOcclusion[2] = px;
  }

  /**
   * Il pavimento sotto la fiamma (pixel della RT) e la sua altezza sullo schermo, per i pixel in altezza della mappa
   * dei piedi; null: anche loro prendono la luce sul piano dello schermo.
   */
  setLightFloor(floor: { x: number; y: number; height: number } | null): void {
    const u = this._normalMapUniforms.uniforms as { uLightFloor: Float32Array };
    u.uLightFloor[0] = floor?.x ?? 0;
    u.uLightFloor[1] = floor?.y ?? 0;
    u.uLightFloor[2] = floor?.height ?? 0;
    u.uLightFloor[3] = floor ? 1 : 0;
  }

  /** La geometria e lo shader sono solo suoi: la mesh da sola non li libera. I programmi restano, li usano tutte. */
  override destroy(): void {
    const { geometry, shader } = this;
    super.destroy();
    geometry.destroy(true);
    shader?.destroy();
  }
}

/** Le luci di una passata, una mesh ciascuna, riusate da un fotogramma all'altro e disegnate con un render solo. */
export class NormalMapPass {
  readonly container = new Container();
  private readonly _meshes: NormalMapMesh[] = [];
  private _used = 0;

  constructor(
    private readonly _scene: Texture,
    private readonly _normalMap: Texture,
  ) {}

  begin(): void {
    this._used = 0;
  }

  /** La mesh della prossima luce. WARNING: ha ancora i valori del fotogramma prima, vanno impostati tutti. */
  next(): NormalMapMesh {
    let mesh = this._meshes[this._used];
    if (!mesh) {
      mesh = new NormalMapMesh(this._scene, this._normalMap);
      this._meshes.push(mesh);
      this.container.addChild(mesh);
    }
    mesh.visible = true;
    this._used++;
    return mesh;
  }

  /** Nasconde le mesh avanzate: da chiamare prima di disegnare `container`. */
  end(): void {
    for (let i = this._used; i < this._meshes.length; i++) this._meshes[i]!.visible = false;
  }

  destroy(): void {
    for (const mesh of this._meshes) mesh.destroy();
    this.container.destroy();
  }
}
