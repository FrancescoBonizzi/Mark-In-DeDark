# CLAUDE.md

Il videogioco sta in `/Web`. La versione originale in C# non è più nel repository: si legge nel tag `csharp-finale`.

## Facts

- La storia (Mark, la prova, cosa sono i mostri) è in `docs/STORIA.md`: testi, livelli e grafica nuovi partono da
  lì, e una scelta nuova sulla storia la aggiorna nello stesso cambio. Ogni livello appartiene a
  un'ambientazione della discesa (`docs/AMBIENTAZIONI.md`), con i suoi materiali e il suo mostro di casa. L'ambientazione N ha
  la cartella `grafica/fine/Grounds/ambientazioneN`, e il suo numero è la riga 4 del `.mark`.
- Il funzionamento preciso della pipeline di rendering è qui: `docs/rendering/RENDERING_PIPELINE_PIXIJS.md`. Utilizzalo solo se ti chiedo cose inerenti questo aspetto.
- Per iterare in autonomia senza disturbarmi puoi inserire da solo dei debug console, e lanciare il test automatico `npx playwright test tests/debug-game.spec.ts`, questo fa girare il gioco sul livello 1 della campagna `default` e scrive tutto l'output della console in `debug/game-debug-output.txt`, così puoi fare tutto da solo e iterare a volontà. Un altro livello si apre con `LIVELLO=default/3` davanti al comando; `PORTA=5174` usa un server tutto suo, se la 5173 la tiene il server di un altro checkout. `npm run build` non si lancia mentre girano i test: riscrive i `src/generated*.ts`, il server ricarica la pagina e i test falliscono.

## Struttura dei file

- **Livelli:** `.mark` (testo pipe-delimited, formato V5, parsati da `grid/GridLoader.ts`; i valori sono in
  `grid/enums.ts`). Chi fa il livello dipinge solo le celle percorribili (pavimento, sentiero, trappola): muri verso
  il vuoto, massa dei muri attorno alle stanze, varianti del pavimento e pezzo del sentiero li sceglie il gioco.
  Mark parte dalla cella del muro Ingresso, l'uscita è la cella del muro Uscita.
- **Interfaccia di gioco** (`src/ui/GameHud.ts`, `TextBox.ts`, `GamePages.ts`): HTML sopra la canvas, dentro `#game-ui`, che
  `resize()` tiene grande come la canvas. Le misure nel CSS sono in pixel di gioco: `calc(N * var(--px))`. Pausa (Esc) e
  diario (T) fermano il mondo, R tenuto premuto ricomincia il livello in ogni momento della partita (anche in pausa e a Mark morto) ed è sempre acceso: il ticker gira ancora, ma il loop esce prima di aggiornare qualunque cosa.
- **Tavole delle regole** (`src/ui/ruleCards.ts`): prima dei livelli 4, 5, 7, 9, 11 e 16 una pagina in tre riquadri spiega la regola
  nuova, a partita ferma; riprovando non torna. I testi dicono numeri che stanno nel codice (i due passi dello Zombie, i tre secondi per
  spegnere una candela): cambiandoli lì si cambiano anche qui. Le immagini (`public/assets/images/regole/`) le fa
  `genera-immagini.py spiega-<nome>`, e la cornice la prende da `strumenti/riferimenti/tavola-scelta.png`.
- **Menu** (`src/ui/menuScene.ts`, `menuKeys.ts`): ogni pagina fuori dal gioco passa da `renderMenuScene`, che dà scena,
  voci e tasti (frecce, Invio, Esc); quelle da leggere (ricordi, crediti) hanno `isReading` e scorrono. Le scene
  (`public/assets/images/menu/`) le fa `genera-immagini.py menu-<nome>`. Dopo l'ultimo livello della campagna `gameover.ts`
  mostra la fine del gioco (scena `fine`), con la musica del livello che continua (`src/world/endingMusic.ts`). Livelli finiti,
  livelli aperti (il più lontano è quello di «Continua») e nastrini raccolti stanno in `localStorage` (`src/services/progress.ts`), solo per
  la campagna: un nastrino è livello, riga e colonna, quindi spostarlo lo fa tornare da trovare. Morto Mark non si cambia
  pagina: Invio riprova dal game over (`GameHud.showGameOver`). Una partita che non può cominciare (rete, WebGPU
  assente) finisce in `src/ui/problemPage.ts`.

## Suoni

Gli mp3 in `Web/public/assets/sounds/` e `Web/src/generatedSounds.ts` sono generati, non si toccano a mano: li fa
`strumenti/genera-suoni.py` (stesso `.venv` degli sprite, più `numpy`; serve `ffmpeg`) dalle registrazioni CC0 in
`Web/suoni/` e da sintesi. Si committano insieme. Una registrazione nuova si aggiunge a `Web/suoni/FONTI.md`, solo se
la licenza permette di ridistribuirla. Un suono è una funzione `@suono` del generatore più il suo volume in
`src/services/sounds.ts`; un suono in ciclo ha il nome che finisce in `Loop`. In gioco: `SoundManagerInstance.play(nome, posizione)` nel punto dell'evento; passi e voci
dei mostri li fa `src/world/WorldSounds.ts`, il pianoforte dei livelli all'aperto (1, 2 e 21) `src/world/LevelMusic.ts`,
vento e uccelli del 21 `src/world/GardenAir.ts`.

## Sprite e atlas

Gli sprite sono pixel art. Le sorgenti stanno in `Web/grafica/`, una PNG per frame, e il percorso senza
`.png` è il nome del frame che il codice cerca (es. `Web/grafica/fine/Goblin/goblin_front_walking_1.png` →
`Goblin/goblin_front_walking_1`). Il gioco mostra 960×540 pixel di gioco e ha due grane:
- `Web/grafica/fine/`: quasi tutto, un pixel dell'immagine = un pixel di gioco = 8/3 di unità di mondo
  (atlas a scala 0.375). Mark è alto 56 pixel su una tela 64×80, il Goblin 48 sulla stessa tela, Zombie e Scheletro 64 su una tela 64×96, il Taurus 80 su una tela 96×128, il Ghost 56 su una tela 64×80: i piedi stanno sempre 24 righe sotto
  il centro della tela. Una cella è 72×72.
- `Web/grafica/pixel/`: i pochi sprite comuni rimasti alla grana di 640×360 (sangue, alone, ostacoli e braciere di ripiego), un
  pixel = 4 unità (scala 0.25), una cella 48×48.
Normal e specular map (`_normal`, `_spec`) hanno la misura del loro frame. Nei muri e negli oggetti a grana fine la
normal è strutturale (cima e neve verso il cielo, faccia verso chi gioca) e la `_spec` dice il materiale: R =
intensità, G = lucentezza; le fa `pulisci-immagini.py luce <cartella dell'ambientazione>`, da rilanciare per ultimo
dopo ogni altro sottocomando che tocca l'ambientazione (tranne `vano-trasparente`, che viene dopo). Un asset rifatto si sposta da
`pixel` a `fine`, non si copia: la build si ferma se un nome compare in entrambi. Niente immagini sfumate: la pixel art non si scala né
si ruota se non a multipli di 90°, quindi una variante di misura si disegna come frame a sé (es.
`Effects/blood_decal_1..3`).

Gli atlas in `Web/public/assets/images/spriteSheets/` sono generati, non si toccano a mano: `pixel` e, per la grana fine, `ambientazioni`
(le cartelle `Grounds/ambientazioneN`) e `fine` (tutto il resto), perché in un foglio solo superava 4096×4096. Dopo ogni
modifica a `Web/grafica/` (dalla cartella `Web/`):

```bash
python3 -m venv strumenti/.venv && strumenti/.venv/bin/pip install pillow   # una volta sola
strumenti/.venv/bin/python strumenti/impacchetta-sprite.py
```

Col server di sviluppo già acceso, dopo l'impacchettamento serve `npm run generate-manifest`: il manifest si
rigenera solo all'avvio, e senza il gioco cerca l'atlas col nome vecchio e non carica il livello.

L'ordine dei passi per rifare un'ambientazione intera, coi comandi e i punti del codice da toccare, è in
`docs/PROCEDURA-AMBIENTAZIONE.md`; quello per un personaggio in `docs/PROCEDURA-PERSONAGGIO.md`. Come si rifanno gli asset (ambienti con OpenAI; personaggi con OpenAI per il primo frame e Retro Diffusion
per le animazioni): `Web/strumenti/genera-immagini.py`, `pulisci-immagini.py`, `anima-personaggio.py`, ognuno con
l'uso in testa. L'ombra di Mark non è disegnata: `ombre-personaggio.py` la calcola dalla fiamma per ogni frame di
fermo e camminata, e va rilanciato quando quei frame cambiano (gli `SHADOW_OFFSETS` di `Player.ts` sono i centri
dei suoi ritagli: lo strumento si ferma se non coincidono). È penombra, quindi sfumata per costruzione.

Si committano insieme sorgenti e atlas. `npm run dev` e `npm run build` si fermano se un atlas non
corrisponde più alle sorgenti. Immagini con gli stessi pixel condividono il rettangolo.

Un'ambientazione (`Grounds/ambientazioneN/`) ha solo immagini vere, niente segnaposto: `Pavimento/pavimento_K` (varianti),
`Sentiero/sentiero_<NESO>` (il pezzo per le vicine di sentiero, `sentiero_0` se isolato, con varianti `sentiero_<NESO>_K` scelte dalla posizione), `Massa/massa_K` (varianti con la stessa cornice di 4 pixel, così si affiancano in
qualunque ordine: `pulisci-immagini.py massa`; verso il vuoto sfuma nel nero coi veli comuni
`Grounds/MassaSfuma/`; dietro i muri di un altro materiale `Massa/<materiale>/massa_K`, vedi `MATERIALE_DEI_MURI` in
`LevelConfig.ts`), e i sei muri
speciali `SpecialWalls/wall_special_K`, K = 1..6.
Ingresso e uscita: `wall_ingresso_{open,closed}` coi fotogrammi `IngressoChiusura/wall_ingresso_chiusura_N`,
`wall_uscita_{closed,open,up}` coi fotogrammi `UscitaApertura/wall_uscita_apertura_N` e le lanterne
`uscita_lanterna_{sinistra,destra}_{minimo,accesa,normal}`. Catene (con la caduta) e lucchetto sopra ogni uscita sono
gli stessi in tutte le ambientazioni (`Effects/Catene/`, `Effects/Lucchetto/`), e così la trappola col suo buco (`Grounds/trap/`, `Grounds/trapHole/`, trasparente
fuori dal bordo di pietra; la fa `pulisci-immagini.py trappola`): l'ambientazione non li ridisegna. Il
cancello che si chiude e il portone che si apre li fa `pulisci-immagini.py porta-animata` a codice dai pezzi fermi.
Dove un pezzo manca il gioco ripiega (pavimento, muro normale, vuoto nero) e l'editor ne blocca il pulsante. Un'ambientazione può anche sostituire uno sprite
comune (ostacoli, braciere e sua ombra) mettendolo allo stesso percorso sotto la sua cartella (gli arredi
a muro, `Objects/arredo_a_muro_N`, esistono solo così), es.
`Grounds/ambientazione1/Objects/Brazier/brazier_lit_1`: `getAmbientazioneTextures` in `Web/src/assets/AssetsLoader.ts`.
Le pozzanghere (`Pozzanghere/pozza_K` e `bordo_K`, oggi solo nelle celle del silenzio) le mette il gioco (`src/world/Puddles.ts`), e un
pezzo `X_riflesso` è ciò che l'acqua mostra al posto di `X`. Nel deposito della cera le candele alte dei muri si riaccendono
al passaggio di Mark (`src/world/WallCandles.ts`): la posizione degli stoppini è la tabella `WICKS`, misurata sui disegni, e va
rifatta quando cambiano. Colori e moto della luce delle lucine sono in `src/lighting/lampLight.ts`.
La nebbia delle celle e il calore della forgia sono `src/lighting/MistMesh.ts` e `HeatMesh.ts`. Gli shader sono solo WGSL: il
gioco gira solo in WebGPU, e bastano le ultime versioni di Chrome e Safari. Un Chromium lanciato senza scheda grafica non ce l'ha
(`--enable-gpu`).
Nel Ventre del Padre le vene le disegna il gioco all'avvio (`src/world/Veins.ts`, `veinDrawing.ts`: un albero solo, da ogni cella alla
chiave), il battito lo calcola uno shader (`src/lighting/PulseMesh.ts`, tempi in `src/world/Heart.ts`), i bambini di muri e colonne si
svegliano vicino a Mark (`src/world/WalledChildren.ts`) e mani e volti premono da sotto (`src/world/HandsBelow.ts`).
Un pezzo `X_luce` è ciò che di `X` si accende da sé.
Nel giardino cresciuto (ambientazione 9, livello 21) è giorno: luce del sole uguale ovunque e nessuna ombra (`src/lighting/Sunlight.ts`,
`isDaylight` in `LevelCustomization.ts`). Erba, fiori, farfalle, soffioni e la candela che Mark posa li mette il gioco
(`src/world/WildGarden.ts`): la posa nella prima cella di sentiero senza siepi a nord e a sud.

Ogni sprite del mondo si disegna con l'angolo su un pixel di gioco intero (`Web/src/world/pixelGrid.ts`,
usato da `ShadowSystem` prima di ogni passata e da particelle, neve e Mark che muore sopra il buio), mentre la
logica resta sulle posizioni continue. Il buio non è pixel art: i veli che fanno sfumare la massa nel nero hanno un'alfa continua (un retino di pixel neri
si vedeva come puntini sulla neve). Fa eccezione solo la scala dell'alone (`Effects/glow`), che è luce:
libera, quindi i suoi pixel restano diseguali anche se l'angolo si aggancia.

A schermo si vedono sempre 960×540 pixel di gioco (`Web/src/world/pixelGrid.ts`), che riempiono la finestra:
ingranditi di un intero quando ci sta, altrimenti disegnati all'intero superiore e ridotti sfumando
(`resize()` in `Web/src/pages/gamebootstrap.ts`, dettagli in `docs/rendering/RENDERING_PIPELINE_PIXIJS.md`).
