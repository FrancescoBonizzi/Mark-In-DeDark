# Roadmap del revamp grafico

Gli asset di Mark in DeDark furono disegnati a mano e in fretta. Si rifanno con immagini generate dall'API di
OpenAI e ripulite a codice, con lo stesso giro di CiufCiufGame (`Web/strumenti/genera-immagini.py`,
`pulisci-immagini.py`, `docs/prompt-pixel-art.md` in quel repository). Gli originali dei primi sprite sono nel
backup locale `Backup videogiochi e grafiche/Mark in DeDark/`.

## Decisioni prese

- **Area visibile 640×360 pixel di gioco**, ingrandita di un fattore intero (×2 a 720p, ×3 a 1080p, ×4 a
  1440p). Oggi gli sprite sono ingranditi ×4 dentro gli atlas e lo zoom della camera 8/15 rende ogni pixel di
  gioco largo 2,13 pixel di schermo: pixel diseguali.
- **La luce resta liscia**: luci, ombre e normal map si calcolano alla risoluzione dello schermo, come oggi.
- **Una grana sola**: personaggi a 32×32 pixel di gioco, celle a 48×48, nessun asset con pixel più piccoli.
- **La discesa si vede**: uno strato di ambiente ogni 1-2 livelli, sempre più freddo e cupo scendendo. Il
  giardino innevato (pacco 1) e il primo piano del castello (pacco 2) sono il riferimento di stile.
- **Niente texture riciclate fra livelli**: il riuso e la mescolanza di texture di pacchi diversi, nati per
  fare le transizioni e allungare la varietà, si tolgono. Ogni strato si disegna apposta, e la direzione
  artistica la decide la discesa, non ciò che c'è già nell'atlas.

## Fasi

### 1. Tecnico: pixel art vera

- [ ] Estrarre ogni frame dagli atlas attuali, ridurlo a misura nativa (÷4) e versionarlo come sorgente.
- [ ] Impacchettare i sorgenti in un solo atlas, con JSON e manifest dei pacchi letti da gioco e level editor.
- [ ] Camera a 640×360 pixel di gioco con scala intera, posizione agganciata alla griglia dei pixel.
- [ ] Verificare che il gioco resti identico a parte la scala (screenshot prima/dopo).

### 1bis. Le immagini non pixel art

- [ ] Le 12 immagini che non sono pixel art ×4 (alone delle luci, sangue, fumo, pacchi di candele, pilastri
  dei pacchi 3-4 a grana 2, normal map delle trappole, oggetti non attraversabili da 38 e 76 px): capire
  come portarle a grana di gioco (ridisegnarle, generarle, o disegnare a codice gli effetti come l'alone)
  e chiudere il secondo atlas, così ne resta uno solo.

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
