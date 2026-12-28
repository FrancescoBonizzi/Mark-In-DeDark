# Rendering Pipeline — Mark In DeDark (TypeScript / PixiJS 8)

Documento di riferimento aggiornato per la pipeline di rendering TypeScript/PixiJS 8.
Descrive ogni passo, ogni RenderTexture, ogni shader e ogni blend state della pipeline attuale.

---

## Panoramica concettuale

La pipeline produce tre layer sovrapposti:

1. **Ground Layer** — Pavimento illuminato con normal mapping diffuso + ambient tint
2. **Lightmap Layer** — Lightmap ombre morbide (blend multiply), scurisce il pavimento
3. **Objects Layer** — Muri, pilastri, personaggi illuminati con normal mapping diffuso

Il tutto è gestito da **12 RenderTexture** (`1920×1080` ciascuna), più le maschere delle ombre a un quarto (`480×270`, una per luce), e **1 mesh con shader proprio** (`NormalMapMesh`, una per luce) con dual shader WGSL/GLSL.
La pipeline include anche diagnostica runtime opzionale (`__MIDD_RENDER_DEBUG__`) usata per triage del Task 1.

---

## File principali

| File                                  | Responsabilità                                                    |
| ------------------------------------- | ----------------------------------------------------------------- |
| `Web/src/lighting/ShadowSystem.ts`    | Orchestratore pipeline — gestisce tutte le RT e il loop per-frame |
| `Web/src/lighting/NormalMapMesh.ts`   | La luce di una sorgente: mesh con shader WGSL (WebGPU) + GLSL (WebGL2) |
| `Web/src/lighting/MarkLight.ts`       | Sorgente luminosa — posizione, colore animato, parametri shader   |
| `Web/src/lighting/lampLight.ts`       | Colori e moto della luce delle lucine, per ambientazione          |
| `Web/src/lighting/Sunlight.ts`       | Il sole del giardino cresciuto: una luce uguale ovunque, senza ombre |
| `Web/src/lighting/WaterMesh.ts`       | L'acqua delle pozzanghere: mesh con shader WGSL + GLSL (fase 6b)  |
| `Web/src/lighting/PolishMesh.ts`      | Il riflesso sui pavimenti lucidi: mesh con shader WGSL + GLSL (fase 6c) |
| `Web/src/lighting/AirMesh.ts`         | Alone, fumo e polvere attorno alle fiamme: mesh con shader WGSL + GLSL (fase 6c) |
| `Web/src/lighting/MistMesh.ts`        | La nebbia bassa delle celle del silenzio: mesh con shader WGSL + GLSL (fase 6c) |
| `Web/src/lighting/HeatMesh.ts`        | L'aria che trema sopra i bracieri della forgia: mesh con shader WGSL + GLSL (fase 6c) |
| `Web/src/lighting/smokeNoise.ts`      | Il rumore di fumo e nebbia, in WGSL e GLSL |
| `Web/src/lighting/OwnLightMesh.ts`    | La luce propria degli oggetti, sommata senza la sua alfa (fase 5c) |
| `Web/src/lighting/screenMesh.ts`      | La base di queste mesh: un rettangolo grande quanto lo schermo, alla grana del gioco |
| `Web/src/lighting/WallsInFront.ts`    | I muri che si aprono attorno a Mark quando gli stanno davanti (fase 4) |
| `Web/src/world/Puddles.ts`            | Dove stanno le pozzanghere, gocce e cerchi dei passi              |
| `Web/src/world/WallCandles.ts`        | Le candele dei muri che si riaccendono: una luce senza ombre per muro, solo se accesa |
| `Web/src/lighting/Hull.ts`            | Occluder rettangolare — calcola poligoni shadow per la lightmap   |
| `Web/src/grid/LevelCustomization.ts`  | Configurazione per-livello dei colori ambient                     |
| `Web/src/world/Camera.ts`             | Camera 2D — zoom 1/2, a passi di un pixel di gioco, espone worldContainer |

---

## Campi di default di ShadowSystem

Valori dichiarati nella classe (prima che `LevelCustomization` li sovrascriva):

```typescript
ambientColor = 0x000000; // colore ambient lightmap
ambientAlpha = 1.0; // opacità ambient lightmap
normalMapAmbienceColor = { r: 0, g: 0, b: 0 };
```

---

## Dalla RT allo schermo

Le RT restano 1920×1080 a risoluzione 1, quindi luce e ombre hanno la grana di mezzo pixel di gioco.
`resize()` in `gamebootstrap.ts` calcola quanti pixel del dispositivo per pixel di gioco ci stanno nel
contenitore (fit). Se fit è intero, il renderer va a risoluzione fit/2, il backing store è 960·fit×540·fit e la
canvas è `pixelated`. Se non lo è, il gioco si disegna all'intero superiore n (backing store 960n×540n) e la
canvas riempie il contenitore ridotta dal browser con `image-rendering: auto`: in una finestra 1080p (fit
circa 1,85) i bordi dei pixel si ammorbidiscono appena, mentre a ×1 il gioco sarebbe 960×540. A 640×360 lo
stesso riempimento era stato scartato perché sfumava oltre un terzo dei bordi.

La canvas è posizionata su pixel interi del dispositivo, e lo stage è spostato di 1/(4n) px di RT perché
con n dispari nessun pixel del dispositivo campioni esattamente sul bordo fra due texel della RT. Gli
sprite degli atlas sono pixel art a misura nativa: gli atlas `fine` e `ambientazioni` hanno `meta.scale` 0.375 (un pixel = 8/3 di
unità, una cella da 72 px vale 192 unità), l'atlas `pixel` degli asset non ancora rifatti 0.25 (un frame da
32 px vale 128 unità).

Ogni passata delle RT porta gli sprite del container con l'angolo su un pixel di gioco
(`snapChildren` in `world/pixelGrid.ts`) e li rimette alla posizione logica subito dopo il disegno.
Particelle della torcia, fumo delle candele dei muri, neve (`worldIndicatorsContainer`, sopra luci e ombre) e Mark che
muore (spappolato o caduto in trappola: una copia in `playerDeathContainer`, sopra il buio del game over) stanno
sullo stage fuori dalle RT e si agganciano da sé. Fa eccezione l'alone, che è luce:
texture a pixel agganciata come le altre, ma con scala libera e quindi pixel diseguali.

Limite: su schermi con densità non intera (es. dpr 3 con n = 2) la misura CSS non è esprimibile
esattamente e può comparire una riga o colonna doppia.

## Parametri globali

| Parametro              | Valore           | Note                              |
| ---------------------- | ---------------- | --------------------------------- |
| Canvas logica          | 1920×1080 px     | `RENDER_W/H` in `pixelGrid.ts`; backing store 960n×540n, vedi «Dalla RT allo schermo» |
| Tutte le RenderTexture | 1920×1080 px     | Risoluzione 1, a prescindere dallo schermo; le maschere delle ombre 480×270 |
| Camera zoom            | 3/4 fisso        | `ZOOM` in `Camera.ts`: 1 pixel di gioco = 8/3 di unità di mondo = 2 px di RT |
| Area visibile          | 960×540 px di gioco | 2560×1440 unità di mondo       |
| Camera pivot           | (0, 0)           |                                   |
| Light texture size     | 256×256 px       | Gradient radiale pre-renderizzato |

---

## RenderTexture inventory

```
_groundRT              1920×1080 Ground sprites base (opaque black BG)
_groundNormalRT        1920×1080 Normal map sprites del pavimento (BG nero)
_groundSpecularRT      1920×1080 Specular map sprites del pavimento (BG nero)
_specularLightmaskRT   1920×1080 Glow sprites da tutte le luci (BG nero)
_specularMaskedRT      1920×1080 specular × lightmask (pixel multiply)
_normalMappedGroundRT  1920×1080 Ground NM accumulato + specular masked (additive)
_objectsRT             1920×1080 Muri/pilastri/personaggi base
_objectsNormalRT       1920×1080 Normal map muri/pilastri/personaggi (BG neutro 0x8080FF)
_objectsSpecularRT     1920×1080 Specular di muri e oggetti (R intensità, G lucentezza; nero = non riflette)
_normalMappedObjectsRT 1920×1080 Objects base + illuminazione diffusa e riflesso accumulati
_lightmap              1920×1080 Lightmap ombre (ambient fill + luce radiale - ombre + glow mask additivi)
_footRT                1920×1080 Piedi degli oggetti: y di schermo del punto su cui poggia ogni pixel (vedi fase 4b)
_maskScratchRT         480×270   Ombre di una luce prima della sfocatura (fase 2d)
_shadowMaskRTs[i]      480×270   Maschera delle ombre della luce i, sfocata: R = quanto il pavimento è in ombra
_water.maskRT          960×540   Forma dell'acqua: alfa = quanto è fonda, colore = la luce che le arriva (solo con pozzanghere)
_water.extraRT         960×540   Chi si specchia diverso da com'è, già capovolto (solo con pozzanghere)
_wallsInFront: target  1920×1080 I muri davanti a Mark, bucati attorno a lui (solo se ce ne sono)
_lightTexture          256×256   Gradient radiale bianco pre-renderizzato (statico)
```

---

## Stage layout finale

> **Dipendenza di costruzione**: `Camera` deve essere costruita **prima** di `ShadowSystem`.
> Il costruttore di Camera chiama `app.stage.addChild(this._world)` (posizione 0).
> Il costruttore di ShadowSystem usa `addChildAt(x, 0/1/2)`, spostando `_world` in
> posizione [4]. Se l'ordine fosse invertito, il layout sarebbe errato.

Dopo la costruzione di `ShadowSystem`, `app.stage` contiene:

```
app.stage
  [0] _normalMappedGroundSprite   blendMode='normal'    ground + NM lighting
  [1] _lightmapSprite             blendMode='multiply'  lightmap ombre
  [2] floorGlowContainer          (luce propria del pavimento: il battito delle vene, mani e volti sotto la pelle)
  [3] _normalMappedObjectsSprite  blendMode='normal'    objects + NM lighting (con pozzanghere o pavimento lucido, prima c'è WaterMesh o PolishMesh e gli indici scalano di uno)
  [ ] HeatMesh                    (solo nella forgia, subito sopra gli oggetti)
  [4] camera._world               (particelle della torcia: disegnate direttamente, fuori dalle RT e senza luce)
  [ ] MistMesh                    (solo nelle celle del silenzio)
  [5] AirMesh                     blendMode='add'       alone, fumo e polvere attorno alle fiamme (non di giorno)
  [6] worldIndicatorsContainer    (neve: sopra luci e ombre, va al nero con la morte)
```

La neve se la calcola da sé (`SnowingManager`), fiocco per fiocco, con
lo stesso modello del pavimento: ambiente del livello più le luci a quadrato inverso, per il cerchio della lightmap.
Non riceve le ombre dei muri.

> **Critico**: il lightmap in posizione [1] usa `multiply` quindi scurisce SOLO il ground ([0]).
> Gli objects ([3]) sono sopra il lightmap e **non** vengono scuriti dalle ombre.
> Questo è comportamento intenzionale: i muri/personaggi emergono sempre nel buio. Le ombre dei muri li tagliano
> già nella fase 6, luce per luce, con la maschera letta al loro piede (fasi 2d e 4b).

---

## Container interni della pipeline

```
_groundContainer          Sprites pavimento (aggiunto da GameGrid)
_groundNormalContainer    Sprites normal map pavimento (aggiunto da GameGrid)
_groundSpecularContainer  Sprites specular map pavimento (aggiunto da GameGrid)

_objectsContainer         Sprites muri, pilastri, personaggi
_objectsNormalContainer   Sprites normal map muri, pilastri
```

> **Nota**: nelle fasi 4 e 5 il codice crea un Container temporaneo (`tmp`) con
> `sortableChildren=true` che wrappa `_objectsContainer` / `_objectsNormalContainer`
> per il render. La proprietà è sul `tmp`, non sui container originali. Poiché `tmp`
> ha un unico figlio, `sortableChildren` non ha effetto pratico sul sorting interno;
> l'ordinamento degli sprite dentro `_objectsContainer` dipende dalla proprietà
> `sortableChildren` del container stesso, impostata da chi lo crea (es. `GameGrid`).

---

## Pipeline per-frame: `ShadowSystem.update(app, deltaMS)`

**File**: `ShadowSystem.ts:156`

Firma: `update(app: Application, deltaMS: number): void`
Il renderer viene ottenuto da `app.renderer` all'interno del metodo.

All'inizio dell'update viene letto un config debug globale opzionale:

```typescript
window.__MIDD_RENDER_DEBUG__ = {
  enabled: true,
  logEveryNFrames: 120,
  singleLightIndex: undefined,
  forceAmbient: undefined,
  disableMultiply: false,
  sampleLuma: false,
};
```

Effetti principali del debug config:

- `disableMultiply`: forza `_lightmapSprite.blendMode = 'normal'` per isolare il compositing.
- `singleLightIndex`: processa una sola luce in tutti i pass.
- `forceAmbient`: override temporaneo dell'ambient normal map.
- `sampleLuma`: stima luminanza media di RT chiave e log periodico.

### Fase 0 — Animazione luci

```typescript
for (const light of this.lights) light.update(deltaMS);
```

Ogni luce fa ping-pong del colore tra `color1` e `color2` con periodo 3000ms. Poi si muove come l'oggetto che la porta:
- `flicker` toglie intensità, `sway` sposta `position` attorno al suo posto (unità di mondo, solo luci ferme): con lei si
  spostano normal mapping e ombre;
- `spinMs` è il giro di una lanterna traforata, che proietta stelle (`lanternStars` nello shader).

I valori delle lucine e delle luci del portone d'uscita sono in `lampLight.ts`, per ambientazione. Le lanterne del portone non girano:
dove le lucine lo fanno, tremano e ballano come una lucina qualunque.

---

### Fase 1 — Ground base → `_groundRT`

```
1. Fill nero (0x000000) sul canvas intero → _groundRT (clear=true)
2. Render _groundContainer con camera transform → _groundRT (clear=false)
```

Background opaco nero garantisce che i pixel non coperti dal pavimento siano neri.
La camera transform viene replicata su un Container temporaneo clonando:

- `position`, `scale`, `pivot` da `camera.worldContainer`

---

### Fase 2 — Ground normals → `_groundNormalRT`

```
1. Fill nero (0x000000) → _groundNormalRT (clear=true)
2. Render _groundNormalContainer con camera transform → _groundNormalRT (clear=false)
```

**Colore di clear**: `0x000000` = normale (0,0,0) → decodificata come (-1,-1,-1).
I pixel senza normal map sprite ricevono un vettore normale non valido.
Questo è accettabile: le zone di pavimento non coperte da normal map sprite non
producono illuminazione nello shader (early-out su alpha < 0.01 nel fragment).

---

### Fase 2a — Ground specular → `_groundSpecularRT`

```
1. Fill nero (0x000000) → _groundSpecularRT (clear=true)
2. Render _groundSpecularContainer con camera transform → _groundSpecularRT (clear=false)
```

Contiene le specular map sprites dei tile Terra (texture `cell_spec`).
Pixel neri = nessuna specularità. Il container è popolato da `GameGrid` con le stesse
posizioni dei tile diffuse (`Z_GROUND`).

---

### Fase 2b — Specular lightmask → `_specularLightmaskRT`

```
1. Fill nero (0x000000) → _specularLightmaskRT (clear=true)
2. Per ogni light con isGlowEnabled=true:
   - Sprite(Effects/glow) a position + deltaForGround (world space)
   - anchor(0.5), scale(glowScale per-livello), blendMode='normal'
   - Render con camera transform → _specularLightmaskRT (clear=false)
```

Produce una maschera luminosa attorno alle sorgenti di luce, usata per controllare
dove appare la specularità del pavimento.

---

### Fase 2c — Specular masked → `_specularMaskedRT`

```
1. Render _specularLightmaskRT → _specularMaskedRT (clear=true, normal blend) ← lightmask come base
2. Render _groundSpecularRT con blendMode='multiply' → _specularMaskedRT (clear=false)
   → risultato = specular * lightmask (pixel per pixel)
```

Il risultato contiene specularità solo nelle aree illuminate dalle sorgenti di luce.

---

### Fase 2d — Maschere delle ombre → `_shadowMaskRTs[i]`

Senza, la luce delle passate 3 e 6 dipende solo dalla distanza: passa i muri e accende muri, massa, personaggi e
(dove il buio di fondo non è nero, ambientazioni 1 e 2) pavimento dall'altra parte.

```
Per ogni luce i (enabled, castsShadows, con la portata × 1.75 che tocca lo schermo):
  ombre = _shadowsOf(light): gli stessi hull e poligoni della fase 7, riempiti di bianco, in un Graphics
  Render ombre con la camera ridotta a un quarto → _maskScratchRT (clear trasparente)
  Blur (strength = max(1, sourceRadius × 0.15 × k / 4)) → _shadowMaskRTs[i]
```

Gli hull pieni della fase 7 qui non ci sono: l'interno di un muro lo vede ogni luce che arriva al muro, da qualunque
lato, ed è lì che poggiano i muri (fase 4b). Quale faccia si accende lo decidono le normal. Una luce fuori schermo non
ha maschera e la fase 7 si calcola le ombre da sé. Debug: `disableLightOcclusion` toglie le maschere.

---

### Fase 3 — Normal-map ground → `_normalMappedGroundRT`

```
a) Fill nero (0x000000) → _normalMappedGroundRT (clear=true)

b) _groundLights.next() → mesh dell'ambiente (setAmbientColor(normalMapAmbienceColor), luce spenta): una volta sola

c) Per ogni light (enabled=true):
   sx, sy = _worldToScreen(light.position + light.deltaForGround, cameraWorld)
   z = light.z × k   (k = zoom / LIGHT_CALIBRATION_ZOOM; distanze² × k², blur × k)

   mesh = _groundLights.next()                   ← legge _groundRT e _groundNormalRT, blendMode='add'
   mesh.setLight(sx, sy, z, light.colorNormalVec3, light.distanceSquaredForGround, light.opacity)
   mesh.setShadowMask(_shadowMaskRTs[i] o null)  ← il pavimento la legge al suo posto (niente piedi)

   Render _groundLights.container → _normalMappedGroundRT (clear=false)   ← tutte le luci in una passata sola

d) Composite finale specular:
   Sprite(_specularMaskedRT).blendMode='add'
   Render → _normalMappedGroundRT (clear=false)           ← aggiunge specularità illuminata
```

**delta offset pavimento**: `deltaForGround = { x:0, y:+100 }` (default per tutte le luci).
Simula che la luce stia sopra e dietro la sorgente visiva rispetto al piano del pavimento.

---

### Fase 4 — Objects base → `_objectsRT`

```
Render _objectsContainer con camera transform → _objectsRT (clear=true)
```

Pattern identico alla fase 1 ma per il layer oggetti. Il Container temporaneo usato
per wrappare `_objectsContainer` ha `sortableChildren=true` (vedi nota nella sezione
"Container interni").

**I muri davanti a Mark** (`WallsInFront`, non di giorno). Muri, pilastri, massa e ciò che ci sta appeso sono segnati con
`segnaMuro` (`lighting/piedi.ts`), loro e le loro normal. Quelli con lo zIndex sopra Mark che toccano il buco attorno alle
sue gambe e coprono pavimento (`segnaMuro` dice quale) non si disegnano con gli altri; i fianchi di un corridoio restano interi:

```
1. Scena senza quei muri → RT della fase
2. Copie di quei muri, poi il buco (blendMode='erase') → RT di appoggio
3. RT di appoggio, poi le copie di ciò che sta davanti a loro (un mostro, un altro muro) → RT della fase
```

Si ripete da 2 solo se un muro bucato copre qualcosa di ridisegnato in 3. Vale per le fasi 4, 4b, 5, 5b e 5c; nella 4b il bordo del
buco è netto, perché il piede è un numero scritto nel colore. Costo misurato (Mac M6, WebGL): 0,3-1,3 ms a fotogramma.

---

### Fase 4b — Piedi degli oggetti → `_footRT`

```
1. Clear trasparente → _footRT
2. A ogni sprite di _objectsContainer con un piede (`lighting/piedi.ts`): texture → la sua sagoma bianca
   (`lighting/sagome.ts`, una tela per fotogramma, fatta la prima volta che serve) e tint = y di schermo del piede,
   (y + 1024) × 4 in R e G; B dice come arriva la luce (FOOT_KIND): pieno in altezza, a metà col piede, a un quarto
   cima. Tutti gli altri: tint nero (senza piede), così coprono il piede di chi hanno dietro.
3. Render con camera e ordinamento → _footRT; texture e tint tornano nel finally
```

In tre quarti un pixel della faccia di un muro, o della testa di un personaggio, sta sullo schermo più in alto del
punto su cui poggia, sopra il pavimento che c'è dietro: la fase 6 legge la maschera al piede. Hanno un piede muri e
pilastri (a metà della sagoma d'ombra, `GameGrid`), i personaggi (i piedi, `Character`), bracieri, oggetti di
passaggio, arredi a muro e lanterne dell'uscita. Senza piede (gli oggetti bassi) un pixel prende la maschera al suo
posto, come il pavimento.

Come arriva la luce (`ComeLaLuce` in `lighting/piedi.ts`):
- **altezza** (muri a nord e a sud, pilastri): la luce si calcola in tre dimensioni. Il pixel sta sul suo piede, alto
  quanto dista da lui sullo schermo fino a `ALTEZZA_MURI` (160 unità, la faccia a grana fine); la fiamma sta sul
  pavimento sotto di lei (`getPenumbraPosition`), alta quanto la sua `position` sopra quel punto (le luci col
  pavimento sopra la fiamma, come le lanterne del portone, usano la loro z). La faccia, che le normal strutturali
  girano di 45° verso il cielo, torna verticale (`faceUpright`). Così una cima più alta della fiamma resta buia, e una
  faccia con la fiamma dietro anche. Qui `deltaForWall` non serve.
- **piede** (personaggi, oggetti): la luce sul piano dello schermo, come sempre, tagliata dalla maschera al piede.
- **cima** (la massa attorno alle stanze, i muri est e ovest, che si vedono solo dall'alto): stanno all'altezza della
  cima dei muri, sopra ogni fiamma: la luce diretta non le tocca. Le accende solo chi vola sopra i muri
  (`isAboveWalls`, il Ghost).

Alle cime, comprese quelle dei muri a nord e a sud, arriva un poco di luce di rimbalzo (`TOPS_BOUNCE`, `TOPS_REACH` in
`NormalMapMesh.ts`), senza ombre: del tutto nere erano rettangoli dal bordo netto accanto al pavimento acceso. È bassa
apposta: più forte, le cime sembrano pavimento.

B ha anche `piedeSenzaRiflesso` e `altezzaSenzaRiflesso`: la luce è la stessa, ma l'acqua (fase 6b) non li specchia.

---

### Fase 5 — Objects normals → `_objectsNormalRT`

```
1. Fill neutro (0x8080FF) → _objectsNormalRT (clear=true)
2. Render _objectsNormalContainer con camera transform → _objectsNormalRT (clear=false)
```

**Colore di clear**: `0x8080FF` = normale (128,128,255) → decodificata come (0,0,1).
I pixel senza normal map sprite ricevono la normale piatta (0,0,1) = direttamente verso la camera. Questo produce
solo luce ambient nell'equazione: `nDotL` con direzione verticale è piccolo per luci laterali.
La chiave (`Objects/key`) ha normal strutturale e specular dell'ottone, come il lucchetto.

Le normal dei muri e degli oggetti a grana fine sono **strutturali** (`pulisci-immagini.py luce`): cima e neve
guardano il cielo, (0,0,1); la faccia guarda chi gioca, inclinata a metà verso l'alto, (0, 0.7, 0.7) in coordinate
di schermo con y verso il basso, perché nella vista di tre quarti la riga di un pixel di faccia somma profondità e
altezza; sopra, il rilievo fine dalla luminosità del disegno, e nei muri a mattoni il bordo di ogni mattone
girato di 40° verso la fuga. Una luce chiaramente dietro un muro non ne illumina la
faccia. Nel PNG: g < 128 = la normale guarda a sud (lo shader gira la y).

---

### Fase 5b — Objects specular → `_objectsSpecularRT`

```
1. Fill nero → _objectsSpecularRT (clear=true)
2. A ogni sprite di _objectsNormalContainer: texture → la sua _spec (mappa objectSpeculars di AssetsLoader,
   solo la grana fine) oppure, senza _spec, stessa texture con tint nero (la sagoma copre il riflesso dietro)
3. Render con camera e ordinamento → _objectsSpecularRT; texture e tint del momento tornano nel finally
```

Un oggetto che sta sopra un muro lucido deve avere lo sprite di normal, o il riflesso del muro gli passa sopra:
per questo l'arco del portone (`*_up`) ha il suo (`*_up_normal`). Debug: `disableObjectSpecular`,
`showObjectSpecular`.

---

### Fase 5c — Luce propria degli oggetti → `_objectsGlowRT`

Solo se `objectGlows` non è vuota (il Ventre del Padre: vene nei muri, bambini). Come la 5b, sugli sprite delle normal:

```
1. Chi è in objectGlows prende la texture che si accende e la sua tinta; gli altri tint nero, così chi sta davanti la copre
2. Render con camera e ordinamento → _objectsGlowRT
3. objectGlowMask, se ha figli, la moltiplica: è il battito nelle vene dei muri, pixel per pixel (PulseMesh)
4. OwnLightMesh: il solo colore di _objectsGlowRT si somma a _normalMappedObjectsRT prima delle luci, senza la sua alfa
```

La luce propria del pavimento (vene a terra, mani sotto la pelle) non passa di qui: sta in `floorGlowContainer`, sullo stage sopra
il pavimento già scurito dalla lightmap e sotto gli oggetti, quindi si vede anche dove non arriva nessuna luce.

---

### Fase 6 — Normal-map objects → `_normalMappedObjectsRT`

Identica alla fase 3, con quattro differenze:

```
- clear iniziale: Container vuoto con clear=true → sfondo TRASPARENTE (NON nero opaco)
  ⚠️ CRITICO: il nero opaco coprirebbe il pavimento.
- le mesh sono quelle di _objectsLights: leggono _objectsRT e _objectsNormalRT
- setSpecular: _objectsSpecularRT e la direzione di vista (sud e alto); il pavimento ha il suo riflesso (fasi 2a-2c)
- setFootMap(_footRT) e, per ogni luce, setShadowMask(_shadowMaskRTs[i] o null): la luce arriva a un pixel quanto
  arriva al pavimento sotto il suo piede
- light offset: light.deltaForWall (invece di light.deltaForGround)
- distance: light.distanceSquaredForWall (invece di distanceSquaredForGround)
```

**Sfondo trasparente**: i pixel senza oggetti rimangono alpha=0 e mostrano il pavimento sottostante.
I pixel di oggetti lontani dalle luci diventano nero opaco (0,0,0,1) — corretto: i muri bloccano il pavimento.

**delta offset muri**: `deltaForWall = { x:0, y:-60 }` (default). Vale per gli sprite col piede e per chi non ne ha;
muri a nord e a sud e pilastri prendono la luce in altezza (fase 4b) e non lo usano.
Simula che la luce stia davanti e sopra per i muri/pilastri verticali. Con le facce strutturali una luce spostata a
nord della faccia non la illumina: la candela di Mark usa (0, +30), l'uscita con le lanterne (0, −20), cioè il piede
del portone; senza lanterne resta (0, −110), dove la tarano le normal disegnate delle ambientazioni vecchie.

---

### Fase 6b — Acqua → `WaterMesh`

Solo se il livello ha pozzanghere, e solo se una è a schermo.

```
1. maskRT:  gli sprite di waterContainer, con la tinta della luce che arriva a ognuno (al buio l'acqua è nera)
2. extraRT: capovolti sotto il loro piede, i pezzi con un `X_riflesso` e il Ghost (saltata se non ce ne sono)
3. WaterMesh, sullo stage fra lightmap e oggetti: ogni pixel d'acqua risale lo schermo, fino a 170 pixel di gioco, cercando in
   _footRT il pixel di _normalMappedObjectsRT il cui piede sta a metà strada. Dove c'è extraRT vince lui, tranne contro un
   personaggio o un oggetto che gli sta davanti
```

Sta sopra la lightmap perché specchia la scena già illuminata: sotto, le ombre la scurirebbero due volte. Si specchia solo ciò
che si vede a schermo. I cerchi (`addRipple`) spostano il punto letto. Costo misurato nel livello 11 (Mac M6, WebGL): da
5,2-6,9 a 8,7-8,9 ms a fotogramma con l'acqua a schermo.

---

### Fase 6c — Pavimento lucido, calore, nebbia e aria → `PolishMesh`, `HeatMesh`, `MistMesh`, `AirMesh`

- **Pavimento lucido**, sullo stage fra lightmap e oggetti, dove `floorPolish` (`LevelCustomization.ts`) è più di zero: atrio, forgia
  e deposito della cera. Come l'acqua cerca in _footRT chi si specchia, ma solo dove _groundSpecularRT dice che la pietra è lucida, e il
  riflesso cala con la distanza dal piede. Il lucido delle altre ambientazioni resta solo un riflesso della luce.
- **Aria**, sopra gli oggetti e sotto la neve, tranne che di giorno: alone, fumo che scorre e pulviscolo attorno alle luci con `isFlame` (Mark,
  candele posate, lucine, lanterne dell'uscita, candele dei muri). Fino a 16, le più vicine al centro dello schermo. Fumo e polvere
  stanno nel mondo e non sullo schermo.

- **Calore**, sopra gli oggetti, dove `heatSources` ha dei fuochi (la forgia): la scena già illuminata riletta spostata di uno o due pixel
  interi, da 8 a 64 pixel sopra il fuoco. Lì il riflesso del pavimento non si vede.
- **Nebbia**, sopra gli oggetti e sotto l'aria, attorno a `mistAround` (le celle del silenzio): prende il colore della lightmap a terra, copre i
  primi 15 pixel di chi sta in piedi (da `_footRT`), non le cime dei muri. Candela posata, pacchi e chiave non hanno un piede per la luce: ne
  hanno uno solo per lei (`terra` in `piedi.ts`). Si apre dov'è Mark e si richiude in due secondi dove è passato.

Costo misurato (Mac M6, WebGL): 0,5-1,1 ms il riflesso, 1-1,2 ms l'aria, 0,3 ms il calore, meno di 0,1 ms la nebbia (dove non arriva luce non
calcola niente). Vanno tutti al nero con la morte.

---

### Fase 7 — Shadow lightmap → `_lightmap`

```
a) Fill ambient:
   Graphics.rect(0, 0, 1920, 1080).fill({ color: ambientColor, alpha: ambientAlpha })
   Render → _lightmap (clear=true)

b) Per ogni light (enabled=true, castsShadows=true: tutte dal 20/12/2026, tranne il fantasma che vola sopra i muri):
   1. `_lightmapFrame`: il riquadro della luce sulla RT, sfocatura compresa. Se non tocca lo schermo la luce si salta;
      altrimenti si disegna solo lì (512×512 un braciere, 1024×1024 la candela), non su tutto lo schermo.
      ⚠️ Col margine del filtro il lato è una potenza di 2: è la misura delle texture che PixiJS riusa fra un filtro e
      l'altro senza pulirle, e un riquadro più piccolo sfocherebbe nel bordo i resti di un'altra luce.
   2. Calcola `penumbraPos = light.getPenumbraPosition()`: x della fiamma e `floorY` (i piedi di chi la porta), o
      per una luce ferma il punto del suo bagliore (position + deltaForGround)
   3. Quanto la luce schiarisce il pavimento:
      - col bagliore (isGlowEnabled && drawInAdditionalLightMask: nemici, bracieri, chiave, uscita):
        Sprite(Effects/glow) a position + deltaForGround, scale=lightMaskScale, alpha 1, bianco
      - altrimenti (Mark e la candela posata): Sprite(_lightTexture) a penumbraPos, scale = radius / 256,
        tint = colore della luce MENO il buio di fondo, alpha = opacity. Sommato al buio di fondo dà il colore della
        luce al centro e lascia il buio di fondo nelle sue ombre.

   3. Se light.castsShadows && hulls.length > 0 (le ombre le ha già calcolate la fase 2d; se per quella luce non
      l'ha fatto, le calcola `_shadowsOf` qui):
         - Culling hull per-luce: seleziona hull entro 1.75 × la portata (radius, o mezzo bagliore)
            e limita a max `180` hull piu' vicini; per una luce ferma (floorY null) salta l'hull che contiene penumbraPos
            (le lanterne appese al portone d'uscita: da dentro, il muro oscurerebbe tutto)
         - Per ogni hull selezionato:
            polys = hull.computeShadowPolygons(penumbraPos.x, penumbraPos.y)
        Trapezoid bianchi in shadowGfx, disegnati neri (tint 0x000000)
         - Disegna bounds neri degli hull selezionati in hullFillGfx (anti self-shadow)

   4. Render perLightContainer dentro _lightmapBlurContainer → _lightmap (clear=false)
      _lightmapBlurFilter: strength = light.sourceRadius * 0.15 × k, quality 2, blendMode='add' (accumulo additivo),
      clipToViewport=false: ritagliato allo schermo, il riquadro perderebbe la sua misura.

c) Glow mask additivi sulla lightmap:
   Solo per le luci col bagliore che NON fanno ombre (oggi il fantasma):
   - Sprite(Effects/glow) a position + deltaForGround, scale=lightMaskScale, blendMode='add'
   Render glowContainer con camera transform → _lightmap (clear=false)
```

Questa fase 7c aggiunge una zona di luce brillante vicino a ogni sorgente di luce
sul lightmap.

---

## Shader: NormalMapMesh

**File**: `NormalMapMesh.ts`

Una mesh per luce e per layer, grande quanto la RT, riusata da un fotogramma all'altro da `NormalMapPass` (`begin`,
`next` per ogni luce, `end`, poi un render solo). Non è un filtro: un filtro di PixiJS ricopia prima tutta la scena in
una texture sua, a ogni luce.

**Valori default degli uniform alla costruzione**:

```typescript
uLightPosition: [0, 0, 75, 0]; // z=75 default
uLightColor: [1, 1, 1, 0]; // bianco
uLightParams: [640000, 1, 0, 0]; // distanceSq=640000, opacity=1
```

Questi vengono sovrascritti ad ogni frame da `setLight()`.

### WGSL (WebGPU)

**Uniform groups**:

```wgsl
// Group 0: uniform globali di PixiJS (proiezione); group 1: uniform locali della mesh (la sua trasformazione)
struct GlobalUniforms { uProjectionMatrix, uWorldTransformMatrix, uWorldColorAlpha, uResolution }
struct LocalUniforms  { uTransformMatrix, uColor, uRound }

// Group 2: Custom per-light uniforms
struct NormalMapUniforms {
    uLightPosition: vec4<f32>,  // xy=screen pos (pixels), z=height, w=1 se vola sopra i muri
    uLightColor:    vec4<f32>,  // rgb=[0-1], a=unused
    uLightParams:   vec4<f32>,  // x=distanceSq, y=opacity, z=giro della lanterna traforata, w=1 se c'è
   uAmbientColor:  vec4<f32>,  // rgb ambient
   uSpecParams:    vec4<f32>,  // x = specular accesa, yzw = direzione di vista
   uOcclusion:     vec4<f32>,  // x = c'è la maschera delle ombre, y = c'è la mappa dei piedi
   uNormalMapSize: vec2<f32>,  // normal map size in pixels
}
```

**Bindings**:

- `@group(0) @binding(0)` — globalUniforms
- `@group(1) @binding(0)` — localUniforms
- `@group(2) @binding(0)` — NormalMapUniforms
- `@group(2) @binding(1)` — uNormalMap (RT del layer normal map)
- `@group(2) @binding(2)` — uNormalMapSampler
- `@group(2) @binding(3..4)` — uSpecMap e sampler
- `@group(2) @binding(5..6)` — uShadowMask e sampler (maschera della luce, a qualunque risoluzione)
- `@group(2) @binding(7..8)` — uFootMap e sampler (stessa misura della normal map)
- `@group(2) @binding(9..10)` — uTexture e sampler (diffuse — la RT del layer)

**Vertex shader**: trasforma posizione → clip space con le matrici di PixiJS e passa le UV.

**Fragment shader**:

```wgsl
@fragment
fn mainFragment(@location(0) uv: vec2<f32>) -> @location(0) vec4<f32> {
    let diffuse = textureSample(uTexture, uSampler, uv);

    // Early-out per pixel trasparenti
    if (diffuse.a < 0.01) { return vec4<f32>(0.0); }

    // Posizione pixel in screen-space: la mesh copre tutta la RT
    let pixelPos = uv * normalMapUniforms.uNormalMapSize;
    let normalSample  = textureSample(uNormalMap, uNormalMapSampler, uv);

    // Decode: [0,1] → [-1,1], flip Y per convenzione screen-space
    var n = normalSample.rgb * 2.0 - 1.0;
    n.y = -n.y;   // ← CRITICO: flip Y: nella normal map il verde va verso l'alto, sullo schermo Y va verso il basso
    n = normalize(n);

    // Vettore luce: da pixel a luce in screen-space (xy in pixel, z = altezza)
    let lightVec = vec3<f32>(normalMapUniforms.uLightPosition.xy - pixelPos, normalMapUniforms.uLightPosition.z);
    let lightDir = normalize(lightVec);

    // Lambertian
    let nDotL = max(dot(n, lightDir), 0.0);

    // Attenuazione inverse-square (non clamped)
    let actualDistSq = dot(lightVec, lightVec);
    let attenuation  = max(normalMapUniforms.uLightParams.x / max(actualDistSq, 1.0), 0.0);

   // Formula finale: ambient + COSENO AL QUADRATO
   let lit = diffuse.rgb * (normalMapUniforms.uAmbientColor.rgb + normalMapUniforms.uLightColor.rgb * nDotL * nDotL * attenuation * normalMapUniforms.uLightParams.y);
    return vec4<f32>(lit, select(0.0, sqrt(diffuse.a), normalMapUniforms.uLightParams.x <= 0.0)); // l'alfa solo dalla passata dell'ambiente (radice: il blend "add" di WebGPU la eleva al quadrato)
}
```

### GLSL (WebGL2)

Identica logica del fragment WGSL, tradotta in GLSL ES 3.0.

Uniforms flat (nessun UBO struct):

```glsl
uniform sampler2D uTexture;
uniform sampler2D uNormalMap;
uniform highp vec4 uLightPosition;   // xy=screen pos, z=height
uniform highp vec4 uLightColor;      // rgb=[0-1]
uniform highp vec4 uLightParams;     // x=distanceSq, y=opacity
uniform highp vec4 uAmbientColor;
uniform highp vec2 uNormalMapSize;
```

Nota compatibilita' WebGL:

- il fragment non usa `textureSize(...)`; la size normal map arriva da uniform `uNormalMapSize`
- vertex e fragment dichiarano precision coerente (`highp`) per evitare link error dei uniform condivisi

---

## Formula di illuminazione (critica)

```
output_rgb = diffuse.rgb × (ambientColor + lightColor × nDotL² × (distanceSq / max(|lightVec|², 1)) × opacity × visibilità)
visibilità = 1 − maschera.r letta a (x del pixel, y del piede o del pixel); 0 per i pixel «cima» della fase 4b, 1 se la luce ha isAboveWalls
cime      = + diffuse.rgb × lightColor × TOPS_BOUNCE × opacity / (1 + (distanza / TOPS_REACH)²)², senza maschera
stelle    = con spinMs, l'attenuazione × lanternStars(direzione, spinPhase)
lightVec  = per i pixel «altezza» della fase 4b: (fiamma.x − x, pavimento della fiamma.y − piede.y, altezza fiamma − altezza pixel)
```

Dove:

- `nDotL = max(dot(normal, lightDir), 0)` — coseno dell'angolo luce-normale
- `nDotL²` — **coseno al quadrato**: contrasto più marcato rispetto a Lambertian puro
- `distanceSq / |lightVec|²` — attenuazione inverse-square non clamped

Con la specular accesa (solo oggetti) si somma il riflesso, che non passa dal colore del pixel:

```
riflesso = lightColor × R × (n·h)^(1 + G × 63) × (distanceSq / max(|lightVec|², 1)) × opacity × visibilità,  h = normalize(lightDir + vista)
```

Saltato dove R = 0 o nDotL = 0. In WGSL tutte le texture si campionano prima dell'uscita anticipata sui pixel
trasparenti: dopo, il modulo non compila (controllo di uniformità del flusso).

> **Nota**: il termine ambient è presente nello shader (`uAmbientColor`) e viene impostato
> prima del loop per-luce tramite `setAmbientColor()`.

---

## Classe MarkLight

**File**: `MarkLight.ts`

```typescript
position:       { x: number; y: number }  // World-space
color1, color2: number                     // Hex, per animazione ping-pong
currentColor:   number                     // Interpolato, usato per lightmap tint
opacity:        number                     // [0-1], moltiplicatore intensità
radius:         number                     // Raggio lightmap in world-space px
castsShadows:   boolean                    // Solo per lightmap (Hull occlusion)
enabled:        boolean                    // Toggle on/off
z:              number                     // Altezza simulata per NM, in px di RT a zoom 8/15
sourceRadius:   number                     // Raggio sorgente — blur = sourceRadius * 0.15

flicker, sway:  number                     // Tremolio e ballo della fiamma (fase 0)
spinMs:         number                     // Giro della lanterna traforata, 0 = nessuna stella
isAboveWalls:   boolean                    // Vola sopra i muri e ne accende le cime (Ghost)

deltaForGround: { x:0, y:+100 }           // Default offset per normal map pavimento
deltaForWall:   { x:0, y:-60  }           // Default offset per normal map muri
drawInAdditionalLightMask: boolean         // Contribuisce alla fase 7c (default: true)

_distanceSquared:        number            // Attenuation per ground NM
_distanceSquaredForWall: number            // Attenuation per wall NM (default = _distanceSquared)
_originalColor2:         number            // Backup del color2 originale
```

**Metodi**:

```typescript
setTemporaryColor(color: number): void  // Sovrascrive color2 (Skeleton rage, Taurus charge)
resetColor(): void                      // Ripristina _originalColor2 in color2
getPenumbraPosition(): { x, y }         // { position.x, floorY } o, senza floorY, position + deltaForGround
```

**Valori default del costruttore** (usati quando l'opzione non è specificata):

```typescript
x, y:         0
color1:       0xffaa44
color2:       0xff6600
opacity:      1
radius:       800
castsShadows: true
z:            obbligatorio
sourceRadius: 20          // blur = 20 * 0.15 = 3.0 px di RT a zoom 8/15
distanceSquared:        obbligatorio
distanceSquaredForWall: = distanceSquared (se non specificato)
```

**Animazione colore**: linear ping-pong tra `color1` e `color2`, periodo 3000ms.

**Taratura allo zoom**: `z`, le distanze al quadrato e il blur sono in pixel di RT tarati a
`LIGHT_CALIBRATION_ZOOM` (8/15, `MarkLight.ts`). `ShadowSystem.update` li moltiplica per k, k² e k
(k = zoom attuale / 8/15): nDotL, attenuazione e penombra restano le stesse rispetto al mondo a qualunque zoom.

### Parametri per entità

I valori del codice, tarati a zoom 8/15.

| Entità         | z   | radius | distanceSq | distanceSqWall | castsShadows | opacity | deltaForWall |
| -------------- | --- | ------ | ---------- | -------------- | ------------ | ------- | ------------ |
| **Player**¹    | 60  | 1200   | 9156       | 9156           | true         | 1.0     | **(0,+30)**  |
| **Skeleton**   | 31  | 300    | 2200       | **5000**       | true         | 0.5     | **(0,0)**    |
| **Zombie**     | 31  | 300    | 2200       | **5000**       | true         | 0.5     | **(0,-25)**  |
| **Goblin**     | 31  | 300    | 2200       | **5000**       | true         | 0.5     | **(0,0)**    |
| **Taurus**     | 31  | 300    | 2200       | **8000**       | true         | 0.5     | (0,-60)      |
| **Ghost**      | 64  | 300    | 6000       | **10000**      | false (vola sopra i muri) | 1.0     | **(0,-30)**  |
| **Candle**² ³  | 44  | 1200   | 9156       | 9156           | true         | 1.0     | **(0,0)**    |
| **BrazierLit**⁴ | 45 | 150    | 3236       | **7556**       | true         | 1.0     | **(0,+4)**   |

> ¹ **Additional lightmask**: il player imposta `drawInAdditionalLightMask=false`,
> quindi non contribuisce alla fase 7c.
>
> ² **Candle opacity dinamica**: durante l'animazione di morte della candela,
> `this.surroundingLight.opacity` viene abbassato gradualmente fino a 0 (`Candle.ts:85`).
> Il valore 1.0 in tabella è il valore iniziale.
>
> ³ **Candle**: è la stessa fiamma della candela di Mark (`lighting/candleFlame.ts`: colore,
> tremolio, attenuazione, metà intensità su sprite e muri), più bassa (z scalato con l'altezza della fiamma), illumina
> sprite e muri dalla fiamma stessa; sul pavimento il cerchio colorato di Mark, con le ombre che partono dalla base.
>
> ⁴ **La lucina e il suo sprite**: `BrazierLit` non disegna un alone sopra la fiamma (disegnato fra gli oggetti
> verrebbe illuminato come una superficie). La sua luce, a z 45 e
> 17 px sopra il centro, schiarisce lo sprite fino a 3,7 volte accanto alla fiamma: `pulisci-immagini.py lucina`
> divide i colori per quel guadagno (`guadagno_della_lucina`, la formula di `NormalMapMesh`), così la lampada
> esce come è disegnata. Se cambiano z, `distanceSquaredForWall`, `LIGHT_OFFSET_Y` o `deltaForWall` della
> lucina, vanno cambiate anche le costanti `LUCINA_LUCE_*` e rilanciato `lucina`.

### Colori luci per entità

| Entità         | color1                   | color2                        |
| -------------- | ------------------------ | ----------------------------- |
| Player, Candle | 0xFFC489 (fiamma, ~3500 K) | 0xFFBB78 (fiamma, ~3200 K)  |
| Skeleton       | 0xC476F0 (viola)         | 0x9159B2 (viola scuro)        |
| Zombie         | 0x8BEF5A (verde)         | 0x6DBC45 (verde scuro)        |
| Goblin         | 0xCAF076 (giallo-verde)  | 0xC3E27C (giallo-verde scuro) |
| Taurus         | 0xFF8C5A (rosso-arancio tenue) | 0xE07050 (rosso-arancio scuro) |
| Ghost          | 0x9CEEC0 (verde menta)   | 0xEFC0E3 (rosa)               |
| BrazierLit, cortile (amb. 2) | 0xFFC3A3 (bianco rosato) | 0xFFF7CF (bianco caldo) |
| BrazierLit, atrio, galleria, forgia (amb. 3-5) | il colore della loro fiamma, in `lampLight.ts` | |
| BrazierLit, celle (amb. 6) | 0x8FA2FF (indaco) | 0xBCC8FF (azzurro freddo) |

---

## Classe Hull (shadow caster)

**File**: `Hull.ts`

Rappresenta un occluder rettangolare in world-space (muri, pilastri).

**Vertici**: TL → BL → BR → TR (clockwise in screen coords, Y verso il basso).

**`computeShadowPolygons(lightX, lightY)`**:

- Per ogni edge del rettangolo (4 edge):
  - Calcola normale esterna CW: `normalX = -(p2.y - p1.y)`, `normalY = (p2.x - p1.x)`
  - Se back-facing (dot(normal, midpoint-light) > 0):
    - Proietta i vertici dell'edge di `FAR = 5000` pixel dalla luce
    - Restituisce trapezoid `[p1, p2, far2, far1]` come flat array
- Ritorna `number[][]` (array di poligoni flat) — il **disegno** è responsabilità di ShadowSystem (fase 7)

**Proprietà**:

- `enabled: boolean` — toggle per escludere l'hull dal calcolo
- `bounds: Rectangle` — usato da ShadowSystem per il fill anti-self-shadow (hullFillGfx)

---

## Configurazione per-livello

**File**: `LevelCustomization.ts`

```typescript
penumbraAmbientColor: number; // Hex — colore base lightmap (ombre)
penumbraAmbientAlpha: number; // Opacita' base lightmap
normalMapAmbienceColor: {
  r: number;
  g: number;
  b: number;
} // Tint ambient sul layer NM
```

| Ambientazione | penumbraAmbientColor | penumbraAmbientAlpha | normalMapAmbienceColor     |
| ------------- | -------------------- | -------------------- | -------------------------- |
| 1-2           | 0x686868 (grigio)    | 1.0                  | { r:0.11, g:0.10, b:0.22 } |
| 3-8           | 0x000000 (nero)      | 1.0                  | { r:0.00, g:0.00, b:0.00 } |
| 9 (giorno)    | 0xffffff (bianco)    | 1.0                  | { r:0.42, g:0.52, b:0.72 } |

Nella 9 (`isDaylight`) le fasi 3 e 6 aggiungono dopo l'ambiente una mesh sola per il sole (`shineSunOn`): una luce puntiforme così lontana
che i raggi sono paralleli, senza maschera delle ombre. La luce di Mark è spenta.

`glowScale`:

- Ambientazioni 1, 2 e 9: `2.0`
- Ambientazioni 3-8: `1.0`

---

## Trasformazione world → screen per le luci

**Metodo**: `ShadowSystem._worldToScreen()` (`ShadowSystem.ts:423`)

```typescript
sx = (wx - cw.pivot.x) * cw.scale.x + cw.position.x;
sy = (wy - cw.pivot.y) * cw.scale.y + cw.position.y;
```

Dove `cw = camera.worldContainer`:

- `cw.pivot` = (0, 0)
- `cw.scale` = (0.5, 0.5) — zoom fisso
- `cw.position` = posizione camera

---

## Light texture (gradient radiale pre-renderizzato)

**Metodo**: `ShadowSystem._createLightTexture(256)` (`ShadowSystem.ts:440`)

```
RT 256×256
24 cerchi concentrici dal raggio massimo al minimo
Ogni cerchio: blendMode='add', alpha = 1/24
Risultato: centro alpha ≈ 1.0, bordo alpha ≈ 0 (degradé lineare)
```

Viene scalata per ogni luce: `lightSprite.scale = light.radius / 256`.

---

## Camera

**File**: `Camera.ts`

```
zoom:        1/2 fisso
pivot:       (0, 0)
posizione:   _world.x/_world.y arrotondati a multipli di 2 px di RT (un pixel di gioco)
posizione iniziale: _world.x = 0, _world.y = app.screen.height (= 1080)
posizione runtime:  aggiornata ogni frame dal GameBootstrap tramite camera.x / camera.y setter
shake:       offset additivo su _world.x/_world.y
             attenuazione: _shakeIntensity -= 0.25 per frame
             angolo: incremento random 150–210° per frame
```

---

## Blend mode summary

| Operazione                                                               | Blend Mode | Formula     |
| ------------------------------------------------------------------------ | ---------- | ----------- |
| Accumulo NM per-luce su \_normalMappedGroundRT / \_normalMappedObjectsRT | `add`      | `dst + src` |
| Accumulo luce su \_lightmap                                              | `add`      | `dst + src` |
| \_lightmapSprite sullo stage                                             | `multiply` | `dst × src` |
| Light texture pre-render (256×256)                                       | `add`      | `dst + src` |
| Tutti gli altri                                                          | `normal`   | alpha blend |

---

## Sequenza completa per-frame (pseudocodice)

```
update()
├── Fase 0: animate lights
│
├── Fase 1: render _groundContainer → _groundRT  (black BG)
│
├── Fase 2: render _groundNormalContainer → _groundNormalRT  (black BG)
│
├── Fase 3: normal-map ground → _normalMappedGroundRT
│   ├── clear nero → _normalMappedGroundRT
│   ├── mesh dell'ambiente (normalMapAmbienceColor)
│   ├── for each enabled light: mesh con setLight(screen+deltaGround, z, color, distSqGround, opacity) e maschera
│   ├── render _groundLights.container → _normalMappedGroundRT  (no clear, tutte insieme, additive)
│   └── additive Sprite(_specularMaskedRT) → _normalMappedGroundRT
│
├── Fase 4: render _objectsContainer → _objectsRT  (clear)
│
├── Fase 5: render _objectsNormalContainer → _objectsNormalRT  (0x8080FF BG)
│
├── Fase 5c: luce propria → _objectsGlowRT, sommata a _normalMappedObjectsRT (solo se c'è)
│
├── Fase 6: normal-map objects → _normalMappedObjectsRT
│   ├── clear nero → _normalMappedObjectsRT
│   ├── mesh dell'ambiente (normalMapAmbienceColor)
│   ├── for each enabled light: mesh con setLight(screen+deltaWall, z, color, distSqWall, opacity), maschera e piedi
│   └── render _objectsLights.container → _normalMappedObjectsRT  (no clear, tutte insieme, additive)
│
├── Fase 6b: acqua → WaterMesh (solo con una pozzanghera a schermo)
├── Fase 6c: riflesso del pavimento → PolishMesh (solo dove è lucido); calore → HeatMesh (forgia); nebbia → MistMesh (celle); aria → AirMesh (non di giorno)
│
└── Fase 7: shadow lightmap → _lightmap
    ├── fill(ambientColor, ambientAlpha) → _lightmap  (clear)
    └── for each enabled light:
      ├── penumbraPos = getPenumbraPosition()
      ├── bagliore (o cerchio colore − buio di fondo per Mark e candela)
      ├── [if castsShadows] cull hulls vicini (non quello che contiene la luce) + shadow trapezoids + hull fills
      └── blur(sourceRadius × 0.15) additivo → _lightmap, nel solo riquadro della luce (saltata se è fuori schermo)

Stage compositing (automatico PixiJS):
  [0] _normalMappedGroundSprite   (normal blend)
  [1] _lightmapSprite             (multiply blend) ← scurisce solo il ground
  [2] _normalMappedObjectsSprite  (normal blend)
  [3] camera._world               (scene live — non gestita da ShadowSystem)
```

---

## Dettagli non ovvi e critici

1. **Y-flip in normal map shader**: `n.y = -n.y` serve perché le due convenzioni sono opposte: nelle normal map
   il verde alto guarda verso l'alto (`codifica_normal` in `pulisci-immagini.py`), sullo schermo la Y va verso il basso.

2. **Luci tarate a uno zoom fisso**: `z`, distanze² e blur sono in pixel di RT a zoom 8/15 e
   `ShadowSystem.update` li riporta allo zoom attuale (k, k², k). Cambiando lo zoom non si ritoccano le luci.

3. **Coseno al quadrato** (`nDotL * nDotL`): non è un'ottimizzazione, è una scelta di design
   visiva. Produce una caduta di luce più brusca all'aumentare
   dell'angolo di incidenza rispetto a Lambertian puro.

4. **Le luci fuori schermo contano ancora** nelle fasi 3 e 6: la caduta a quadrato inverso non ha un limite, e un
   braciere appena fuori campo schiarisce i muri in vista. Saltarle cambiava fino all'8% dei pixel (21/12/2026). Nella
   fase 7 invece la luce ha un bordo, e fuori da quello si salta senza differenze.

5. **Delta offset differenziati**: stessa luce ha offset diversi per ground vs wall.
   Questo simula la parallasse 2.5D del gioco isometrico — la luce "vede" il pavimento
   da una direzione e i muri da un'altra.

6. **Hull fill anti-self-shadow**: i bounds neri di ogni hull impediscono che il muro
   riceva luce dalla propria proiezione shadow (auto-shadow). Critico per evitare
   artefatti visivi ai bordi dei muri.

7. **Normal map neutra 0x8080FF**: decode → (0, 0, 1) = vettore verso la camera.
   Garantisce che le sprite senza normal map ricevano solo una piccola contribuzione
   di luce (proporzionale al cosine con la direzione della luce), ma non zero.

8. **Una RT per scopo**: nessuna RT è riusata fra passate diverse; i buffer della sfocatura li tiene PixiJS.

9. **Container temporaneo per camera transform** (`renderWithCameraTransform`):
   PixiJS non permette di passare una transform matrix direttamente a `renderer.render()`.
   Si crea un Container temporaneo con `position/scale/pivot` clonati da `_camera.worldContainer`,
   si aggiunge il child, si renderizza, si rimuove il child, si distrugge il Container.
   Le fasi 1 e 2 usano l'helper `renderWithCameraTransform`; le fasi 4 e 5 replicano
   lo stesso pattern manualmente (aggiungendo `tmp.sortableChildren = true` sul wrapper,
   che però non ha effetto pratico poiché il wrapper ha un solo figlio).

10. **ShadowSystem non aggiunge figli al `camera._world`**: tutti gli sprite di output
    vengono aggiunti direttamente ad `app.stage` (posizioni [0],[1],[2]).
    `camera._world` è in posizione [3] e contiene solo la scena live (eventualmente vuoto).

11. **Triage runtime integrato**: con `__MIDD_RENDER_DEBUG__` puoi isolare rapidamente
    pass problematici senza patch permanenti (single light, ambient override, disable multiply,
    log periodico luminanza).
