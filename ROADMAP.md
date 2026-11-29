# Roadmap del revamp grafico

Gli asset di Mark in DeDark furono disegnati a mano e in fretta. Si rifanno con immagini generate dall'API di
OpenAI e ripulite a codice, con lo stesso giro di CiufCiufGame (`Web/strumenti/genera-immagini.py`,
`pulisci-immagini.py`, `docs/prompt-pixel-art.md` in quel repository). Gli originali dei primi sprite sono nel
backup locale `Backup videogiochi e grafiche/Mark in DeDark/`.

## Decisioni prese

- **Area visibile 640×360 pixel di gioco**, uguale per tutti, ingrandita di un intero n di pixel del
  dispositivo; la canvas riempie la finestra con lo «sharp bilinear» (il pezzo che manca a n si colma con un
  ingrandimento lineare). Prima gli sprite erano ingranditi ×4 dentro gli atlas e lo zoom 8/15 rendeva ogni
  pixel di gioco largo 2,13 pixel: pixel diseguali.
- **La luce resta come prima**: luci, ombre e normal map si calcolano su RT da 1280×720, cioè a mezzo pixel
  di gioco, e restano più morbide degli sprite.
- **Una grana sola**: personaggi a 32×32 pixel di gioco, celle a 48×48, nessun asset con pixel più piccoli.
- **La discesa si vede**: uno strato di ambiente ogni 1-2 livelli, sempre più freddo e cupo scendendo. Il
  giardino innevato (pacco 1) e il primo piano del castello (pacco 2) sono il riferimento di stile.
- **Niente texture riciclate fra livelli**: il riuso e la mescolanza di texture di pacchi diversi, nati per
  fare le transizioni e allungare la varietà, si tolgono. Ogni strato si disegna apposta, e la direzione
  artistica la decide la discesa, non ciò che c'è già nell'atlas.

## Fasi

### 1. Tecnico: pixel art vera

- [x] Estrarre ogni frame dagli atlas, ridurlo a misura nativa (÷4) e versionarlo come sorgente
  (`Web/grafica/`, come si gestisce in `AGENTS.md`).
- [x] Impacchettare le sorgenti: un atlas di pixel art e uno delle 12 immagini lisce (chiuso dal punto 1bis).
- [x] Camera a 640×360 pixel di gioco con scala intera, posizione agganciata alla griglia dei pixel.
- [x] Verificare che il gioco resti identico a parte la scala (screenshot prima/dopo).
- [ ] **Check visuale umano**: sharp bilinear (predefinito) contro intera con bordi neri; si cambia con
  `CANVAS_SCALE_MODE` in `Web/src/pages/gamebootstrap.ts`.

### 1bis. Le immagini non pixel art

- [ ] Le 12 immagini che non sono pixel art ×4 (alone delle luci, sangue, fumo, pacchi di candele, pilastri
  dei pacchi 3-4 a grana 2, normal map delle trappole, oggetti non attraversabili da 38 e 76 px): capire
  come portarle a grana di gioco (ridisegnarle, generarle, o disegnare a codice gli effetti come l'alone)
  e chiudere il secondo atlas, così ne resta uno solo.
- [ ] Effetti con scale e rotazioni libere (pulsazione di chiave e pacco candele, particelle della torcia,
  neve, sangue, caduta in trappola): portarli a passi di pixel di gioco. Particelle e neve oggi sono
  disegnate fuori dalle RT, sopra tutto e senza luce. Controllare a schermo se la neve nasce davvero al
  bordo inferiore della vista (`SnowingManager`, da `camera.y`).
- [ ] Decidere se i personaggi in movimento si agganciano al pixel di gioco: oggi si muovono a passi di
  mezzo pixel, e al bordo contro il pavimento i pixel appaiono sfasati di mezzo pixel.

### 2. Pilota

- [ ] Mark, il personaggio principale (24 frame di fermo e camminata in 3 direzioni, più 29 pezzi della
  morte), e un pacco di pavimento, generati partendo dai frame di oggi: si giudica subito dal livello 1.
- [ ] Giudicare in partita, al buio, la coerenza fra i fotogrammi delle animazioni.

### 3. Personaggi

- [ ] Una scheda per personaggio (colore dominante, sagoma, tratti riconoscibili) approvata prima di generare.
- [ ] Goblin, Skeleton, Taurus, Zombie: ridisegnati senza perdere identità e colore dominante.
- [ ] Ghost: un concept nuovo scelto fra varianti, prima delle animazioni (oggi è una palla).
- [ ] **Bubu: decidere prima se resta.** Il timore è che i mostri siano troppi e il gioco diventi
  disomogeneo; se ne parla prima di rifarlo, e dopo aver finito di progettare i livelli.
- [ ] Normal map piatte dei personaggi rigenerate dall'alfa; pezzi della morte e ombre rifatti.

### 4. Ambienti

- [ ] **Parlarne prima di rifare i livelli**: la guida di stile della discesa, con la sequenza degli strati,
  i materiali e la palette di ciascuno.
  - Scendere non deve voler dire ambienti piatti, tutti uguali ma più scuri: ogni strato è un luogo
    riconoscibile del castello. Prima traccia: giardino → ingresso e bel salone → camere → cucine → segrete
    → fogne → catacombe → abisso.
  - Ogni strato ha almeno un'idea originale legata alla storia (la prova di coraggio di Mark nel castello),
    non il luogo comune del genere. Esempio: nell'abisso i cadaveri sono murati dentro le colonne.
- [ ] Togliere il riuso delle texture fra pacchi e la mescolanza usata per le transizioni.
- [ ] Ogni strato: celle, muri, muri speciali, porte e decal; normal e specular map ricavate a codice.
- [ ] Rifare le decal venute peggio.
- [ ] Riassegnare i livelli agli strati (oggi tre livelli su cinque della campagna usano il pacco 3) e
  legare `LevelCustomization` (neve, luce ambiente) allo strato invece che al numero del livello.

## Vincolo aperto

I livelli non sono ancora tutti progettati (`TODO_UMANI_LIVELLI.md`): la sequenza degli strati e il destino del
Bubu dipendono da quanti livelli ci saranno e da quali mostri usano.
