# Roadmap del revamp grafico

Gli asset di Mark in DeDark furono disegnati a mano e in fretta. Si rifanno con immagini generate e riportate
alla griglia del gioco (`Web/strumenti/`): gli ambienti con OpenAI, partendo dall'asset di oggi come
riferimento; i personaggi con OpenAI per il primo frame (l'originale rifatto con lo stesso design) e Retro
Diffusion per tutte le animazioni, che Francesco rivede segnalando i frame da rigenerare. Gli originali dei primi sprite sono nel
backup locale `Backup videogiochi e grafiche/Mark in DeDark/`.

## Decisioni prese

- **Area visibile 960×540 pixel di gioco** (prima 640×360: Mark a 32 pixel non reggeva il dettaglio), stessa
  porzione di mondo. Riempie la finestra: a ingrandimento intero quando ci sta, altrimenti disegnata
  all'intero superiore e ridotta sfumando (in una finestra 1080p, a ×1 sarebbe stata minuscola; scelto in
  partita). In origine gli sprite erano ingranditi ×4 dentro gli atlas e lo zoom 8/15 rendeva ogni pixel di
  gioco largo 2,13 pixel: pixel diseguali.
- **La luce resta come prima**: luci, ombre e normal map si calcolano su RT da 1920×1080, cioè a mezzo pixel
  di gioco, e restano più morbide degli sprite. L'alone ha la texture a pixel ma scala libera.
- **Ogni sprite su pixel interi di gioco**, personaggi in movimento compresi: si disegnano agganciati, la
  logica resta continua. Gli effetti non cambiano misura né ruotano: oggetti da raccogliere che galleggiano
  di un pixel, caduta nella trappola che sprofonda, sangue in tre misure disegnate.
- **Una grana alla fine, due durante il lavoro**: gli asset rifatti hanno pixel da 8/3 di unità (Mark alto 56
  pixel, celle 72×72), quelli non ancora rifatti i pixel da 4 unità di prima. I personaggi rifatti sono entrati su master il
  01/12/2026 con gli ambienti ancora alla grana vecchia: le due grane convivono finché la fase 4 non è finita.
- **Mark tiene la candela**; la lanterna schermata (i mostri seguono le candele posate, non la sua luce) è
  sospesa.
- **La discesa si vede**: uno strato di ambiente ogni 1-2 livelli, sempre più freddo e cupo scendendo. Il
  giardino innevato (pacco 1) e il primo piano del castello (pacco 2) sono il riferimento di stile.
- **Niente texture riciclate fra livelli**: il riuso e la mescolanza di texture di pacchi diversi, nati per
  fare le transizioni e allungare la varietà, si tolgono. Ogni strato si disegna apposta, e la direzione
  artistica la decide la discesa, non ciò che c'è già nell'atlas.

## Fasi

### 1. Tecnico: pixel art vera

- [x] Estrarre ogni frame dagli atlas, ridurlo a misura nativa (÷4) e versionarlo come sorgente
  (`Web/grafica/`, come si gestisce in `CLAUDE.md`).
- [x] Impacchettare le sorgenti in un atlas solo (fino al punto 1bis ce n'era un secondo per le immagini lisce).
- [x] Camera a 640×360 pixel di gioco con scala intera, posizione agganciata alla griglia dei pixel.
- [x] Verificare che il gioco resti identico a parte la scala (screenshot prima/dopo).
- [x] Check visuale umano fra sharp bilinear e scala intera: scelta la scala intera.

### 1bis. Le immagini non pixel art

- [x] Le immagini che non erano pixel art ×4: pilastri dei pacchi 3-4, pacchi di candele, oggetti non
  attraversabili e sangue convertiti in automatico (colore prevalente per blocco 4×4: soluzione ponte, il
  ridisegno vero è nella fase 4); alone ridotto a pixel; tolti fumo e normal map delle trappole, che nessuno
  leggeva. Resta un atlas solo.
- [x] Effetti a passi di pixel di gioco: chiave e pacchi galleggiano di un pixel, particelle e fiocchi sono
  quadrati da 1-2 pixel, sangue ruotato di 90° o specchiato, caduta nella trappola che sprofonda e svanisce,
  scuotimento della camera a pixel interi. La neve nasceva sotto la vista e non si vedeva: corretta.
- [x] Personaggi e oggetti agganciati al pixel di gioco nel disegno, con la logica continua.
- [x] Lucchetto dell'uscita a pixel, chiuso (acciaio) e aperto (oro), disegnato sopra il buio perché si legga
  sempre. Da ridisegnare col giro OpenAI insieme agli altri oggetti (fase 4).

### 2. Pilota

- [x] Scelto il processo, dopo il confronto fra OpenAI, PixelLab e Retro Diffusion: OpenAI per ambienti e
  primo frame dei personaggi, Retro Diffusion per le animazioni (PixelLab scattava; il Pixel Fixer di Retro
  Diffusion deformava; Retro Diffusion sul pavimento non reggeva i raccordi).
- [x] Motore a 960×540, atlas `fine` accanto a `pixel`, hitbox dei personaggi indipendente dal disegno.
- [x] Mark: fermo in 3 direzioni (8 frame), camminate in ciclo lunghe una cella (12 frame di lato, 8 verso il
  giocatore, 10 di schiena), alla grana nuova.
- [x] Le 4 celle del pacco 1 a 72 pixel.
- [x] Ombre di Mark: quelle a 32 adattate alla figura nuova, ingrandite intorno ai piedi; approvate in partita.

### 3. Personaggi

- [ ] Per ogni personaggio il primo frame di fronte, lato e schiena: l'originale rifatto da OpenAI, approvato
  prima delle animazioni, come per Mark (ricetta nella skill `asset-pixel-art-generati`).
- [x] Zombie: alto 64 col vestito di Mark strappato (uno dei bambini mandati giù prima di lui), camminata in ciclo
  lunga una cella e attacco col fendente bianco dell'originale.
- [x] I testi del livello 3 riscritti per lo Zombie col vestito di Mark: la giacca come quella del fratello.
- [x] Scheletro: alto 64, ossa coi brandelli della giacca di Mark e una candela con la fiamma viola; camminata in
  ciclo che accelera quando insegue, attacco col fendente bianco.
- [x] Taurus: alto 80, un ragazzo che la rabbia ha trasformato in toro dentro la giacca di Mark scoppiata;
  camminata, preparazione, corsa della carica e cornata con la scia bianca; luce rosso-arancio sul corpo.
- [x] Vista dei mostri come nell'originale: vedono Mark davanti a sé, non alle spalle (nel porting era invertita).
- [x] Goblin: alto 48, l'avidità di luce: la giacca di Mark troppo grande piena di mozziconi rubati, una candela
  rubata in mano e la clava; camminata in ciclo e colpo di clava con l'arco bianco (provato nel demo 9).
- [x] Ghost: la paura (docs/STORIA.md), un lenzuolo che era la giacca di Mark col cappuccio calato, alto 56; volo e
  attacco da Retro Diffusion, fluttua anche da fermo; se Mark si muove entro 4 celle lo segue, se si ferma torna al giro; 2 colpi (demo 10).
- [x] Bubu tolto dal gioco (decisione del 30/11/2026): codice, sprite, editor e documenti.
- [ ] Normal map piatte dei personaggi rigenerate dall'alfa; ombre rifatte.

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
- [ ] Ridisegnare con lo stesso giro anche ciò che il punto 1bis ha solo convertito in automatico, così
  tutto ha la stessa mano: i pilastri dei pacchi 3-4 con il loro strato; pacchi di candele, oggetti non
  attraversabili, sangue, alone dei bracieri e lucchetto dell'uscita, comuni a tutti gli strati, insieme al primo strato rifatto.
- [ ] Riassegnare i livelli agli strati (oggi tre livelli su cinque della campagna usano il pacco 3) e
  legare `LevelCustomization` (neve, luce ambiente) allo strato invece che al numero del livello.

### In fondo al revamp

- [x] La morte per mano dei mostri: dopo i 3 colpi Mark si spappola, un'animazione sola vista di fronte per ogni
  direzione (Retro Diffusion, `anima-personaggio.py mark … death front`); l'ultimo frame resta sul nero con la
  scritta. Tolte la morte in piedi e l'esplosione in pezzi tagliati dalla scheda, provata e scartata.

## Vincolo aperto

I livelli non sono ancora tutti progettati (`TODO_UMANI_LIVELLI.md`): la sequenza degli strati dipende da quanti
livelli ci saranno e da quali mostri usano.
