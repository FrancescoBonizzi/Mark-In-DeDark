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

Fatte e unite su master, col dettaglio nella storia di git: pixel art vera a misura nativa (fasi 1 e 1bis),
motore a 960×540 (pilota), i sei personaggi rifatti con la loro storia in `docs/STORIA.md` e la morte di Mark.
Le conversioni automatiche della fase 1bis (pilastri dei pacchi 3-4, pacchi di candele, oggetti non
attraversabili, sangue, alone, lucchetto) sono una soluzione ponte: il ridisegno vero è nella fase 4.

### 3. Personaggi, ciò che resta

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

## Vincolo aperto

I livelli non sono ancora tutti progettati (`TODO_UMANI_LIVELLI.md`): la sequenza degli strati dipende da quanti
livelli ci saranno e da quali mostri usano.
