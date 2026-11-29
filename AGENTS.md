# AGENTS.md

Questo repository contiene due versioni dello stesso videgioco:

- La versione legacy C# è in `/Csharp`
- La nuova versione (web) è in `/Web`

Lavoriamo solo sulla versione web.

## Facts

- Il funzionamento preciso della pipeline di rendering è qui: `docs/rendering/RENDERING_PIPELINE_PIXIJS.md`. Utilizzalo solo se ti chiedo cose inerenti questo aspetto.
- Per iterare in autonomia senza disturbarmi puoi inserire da solo dei debug console, e lanciare il test automatico `npx playwright test tests/debug-game.spec.ts`, questo fa girare il gioco sul livello 1 della campagna `default` e scrive tutto l'output della console in `debug/game-debug-output.txt`, così puoi fare tutto da solo e iterare a volontà. Il livello si cambia nell'URL di `page.goto` nel test.
- Ogni build genera anche un manifest per i livelli per popolare le pagine HTML

## Tech Stack

- Vite
- Typescript
- PixiJs
- Howler
- Navigo

## Setup commands

- `npm run dev` per eseguire il gioco
- `npm run build` per creare un bundle

## Struttura dei file

- **Assets pubblici:** `Web/public/assets/` (atlas, suoni, livelli)
- **Livelli:** `.mark` (testo pipe-delimited, parsati da `grid/GridLoader.ts`)
- **Level Editor Web**: `Web/src/pages/leveleditor/` — editor visuale integrato per creare e modificare i file `.mark` direttamente nel browser

## Sprite e atlas

Gli sprite sono pixel art. Le sorgenti stanno in `Web/grafica/`, una PNG per frame, e il percorso senza
`.png` è il nome del frame che il codice cerca (es. `Web/grafica/pixel/Bubu/bubu_front_walking_1.png` →
`Bubu/bubu_front_walking_1`):

- `Web/grafica/pixel/`: pixel art a misura nativa, un pixel dell'immagine = un pixel di gioco = 4 unità di
  mondo. Ogni asset nuovo va qui: un personaggio 32×32, una cella 48×48, con normal e specular map
  (`_normal`, `_spec`) della stessa misura.
- `Web/grafica/lisce/`: le poche immagini sfumate rimaste (alone, sangue, fumo…), a misura piena. Vanno
  ridisegnate come pixel art (`ROADMAP.md`, punto 1bis); non aggiungerne.

Gli atlas in `Web/public/assets/images/spriteSheets/` sono generati, non si toccano a mano. Dopo ogni
modifica a `Web/grafica/` (dalla cartella `Web/`):

```bash
python3 -m venv strumenti/.venv && strumenti/.venv/bin/pip install pillow   # una volta sola
strumenti/.venv/bin/python strumenti/impacchetta-sprite.py
```

Si committano insieme sorgenti e atlas. `npm run dev` e `npm run build` si fermano se un atlas non
corrisponde più alle sorgenti. Immagini con gli stessi pixel condividono il rettangolo: il level editor
riconosce così il frame segnaposto dei pacchi, quindi un segnaposto si ridisegna in tutte le sue copie o
in nessuna.

A schermo si vedono sempre 640×360 pixel di gioco, ingranditi di un intero n (`resize()` in
`Web/src/pages/gamebootstrap.ts`, dettagli in `docs/rendering/RENDERING_PIPELINE_PIXIJS.md`).
