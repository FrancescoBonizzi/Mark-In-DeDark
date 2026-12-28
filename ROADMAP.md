# Roadmap del revamp grafico

Gli asset di Mark in DeDark furono disegnati a mano e in fretta. Si rifanno con immagini generate e riportate
alla griglia del gioco (`Web/strumenti/`): gli ambienti con OpenAI, partendo dall'asset di oggi come
riferimento; i personaggi con OpenAI per il primo frame (l'originale rifatto con lo stesso design) e Retro
Diffusion per tutte le animazioni, che Francesco rivede segnalando i frame da rigenerare. Gli originali dei primi sprite sono nel
backup locale `Backup videogiochi e grafiche/Mark in DeDark/`.

## Prossimo passo

**L'ultimo giro sulla grafica di tutti i livelli** (punto 6). Le nove ambientazioni sono disegnate e i 21 livelli sono definitivi, provati
a mano da Francesco il 24/12/2026. Suoni, musica e segnale del muro fragile sono approvati.

## Decisioni prese

- **La musica c'è solo all'aperto** (livelli 1, 2 e 21, dicembre 2026), di sottofondo: la parte lenta del preludio in do diesis
  minore di Rachmaninov, che ricomincia fino alla fine del livello e uscendo sfuma; il 2 la prende da metà, il
  21 comincia dalla chiusa e continua nella pagina di fine gioco, finché non la si lascia. Suona un pianoforte campionato, scelto da Francesco a orecchio contro il disco che Rachmaninov
  incise nel 1919. Le frasi rade fra lunghi silenzi, provate in partita, duravano troppo poco.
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
  pixel, celle 72×72), quelli non ancora rifatti i pixel da 4 unità di prima. I personaggi rifatti sono entrati su `main` il
  01/12/2026 con gli ambienti ancora alla grana vecchia: le due grane convivono finché la fase 4 non è finita.
- **Mark tiene la candela**; la lanterna schermata (i mostri seguono le candele posate, non la sua luce) è
  sospesa.
- **La discesa si vede**: un'ambientazione ogni 1-4 livelli, ognuna una tappa del rito col suo mostro di
  casa, sempre più cupa scendendo (`docs/AMBIENTAZIONI.md`). Il giardino innevato (ambientazione 1) e il primo piano del
  castello della grafica di prima (facciata e portone di pietra, tenuti in `Web/strumenti/riferimenti/castello-pixel`)
  sono il riferimento di stile.
- **Niente texture riciclate fra livelli**: il riuso e la mescolanza di texture di ambientazioni diverse, nati per
  fare le transizioni e allungare la varietà, si tolgono. Ogni ambientazione si disegna apposta, e la direzione
  artistica la decide la discesa, non ciò che c'è già nell'atlas.

## Fasi

Fatte e unite su `main`, col dettaglio nella storia di git: pixel art vera a misura nativa (fasi 1 e 1bis),
motore a 960×540 (pilota), i sei personaggi rifatti con la loro storia in `docs/STORIA.md`, la morte di Mark e la
sua ombra, calcolata dalla candela frame per frame (fase 3).
Le conversioni automatiche della fase 1bis (pacchi di candele, oggetti non
attraversabili, sangue, alone) sono una soluzione ponte: il ridisegno vero è nella fase 4.

### 4. Ambienti

- [x] La trappola riconoscibile (21/12/2026): una sola per tutte le ambientazioni, una lastra di granito sprofondata con la
  crepa nera a stella, al posto di quella dell'atrio con la stessa scacchiera del pavimento.
- [x] La candela posata a terra e i pacchi di candele (20/12/2026): la candela in una pozza di cera con la fiamma di
  Mark, e la sua stessa luce; i pacchi legati con un fiocco rosso, che al buio stacca.
- [x] Ombre per tutte le luci (20/12/2026): corretto il motore, che con più luci con ombre teneva solo l'ultima; nelle
  ombre resta il buio di fondo del livello, non il nero (scelta di Francesco).
- [x] Prestazioni delle ombre (21/12/2026): nei livelli 3-5 il fotogramma scende da 12-16 a 4,5-10 ms (Mac M6, Chrome,
  vecchia e nuova versione alternate sulla stessa scena). Ogni luce si disegna sulla lightmap solo nel riquadro che
  illumina, e le luci su pavimento e oggetti in una passata sola. Saltare le luci fuori schermo, la prima idea, cambiava
  l'immagine. Ciò che resta cresce con le luci in vista: circa metà sono maschere delle ombre e lightmap.
- [x] **Guida di stile della discesa**: `docs/AMBIENTAZIONI.md`. Le ambientazioni sono le tappe del rito, non luoghi
  realistici del castello, ognuno con il suo mostro di casa, i materiali, la palette e un'idea legata alla
  storia: giardino → cortile del castello → corridoio dei passi → galleria degli antenati → forgia → celle
  del silenzio → deposito della cera → Ventre del Padre, e il giardino cresciuto per il finale.
- [ ] Togliere il riuso delle texture fra ambientazioni e la mescolanza usata per le transizioni.
- [ ] Semplificare quanto serve disegnare per ogni ambientazione e quanto offre l'editor: all'epoca fu
  sovraingegnerizzato (per esempio le mattonelle grosse), e si può rivedere tutto. Ostacoli e bracieri diventano
  dell'ambientazione, e tutto resta piazzabile dall'editor.
  Deciso il 01/12/2026: si dipingono solo le celle percorribili (muri di bordo e riempimento scuro li mette il
  gioco; restano a mano le pareti interne); un solo pavimento con varianti a caso; il sentiero come elemento unico
  in autotile; ingresso e uscita in un pezzo solo; 6 muri speciali in una lista; una
  trappola sola (via il buco che uccide subito); via Buio e Trappola Goblin. I livelli esistenti si convertono
  una volta con uno script.
- [ ] I 21 livelli sono assegnati alle ambientazioni della discesa. Resta da dare a ogni ambientazione la sua riga in `LevelCustomization` (neve, luce ambiente: oggi ce l'hanno la 1, la 2 e la 9).
- [ ] Ogni ambientazione: celle, muri, muri speciali, ingresso e uscita, decal; normal e specular map ricavate a codice
  (`pulisci-immagini.py luce`: normal strutturali e lucido per materiale, fatto per il giardino il 02/12/2026).
  Ingresso e uscita con tutti i pezzi del giardino (cancello che si chiude, portone che si apre, lanterne al minimo e accese;
  catene e lucchetto sono comuni): sono la costante del gioco, vedi `docs/AMBIENTAZIONI.md`.
  - [x] 1 · Il giardino (02/12/2026, PR #10 e #11)
  - [x] 2 · Il cortile del castello (02/12/2026, PR #13 e #14)
  - [x] 3 · Il corridoio dei passi, l'atrio dei livelli 3-6 (17/12/2026, PR #18): anche ostacoli e lampade a olio
    dell'ambientazione, piazzabili dall'editor; il solco è dipinto lungo il percorso dei livelli 3-6
  - [x] 4 · La galleria degli antenati, livelli 7-8 (24/12/2026): tutta di damasco e noce, senza pietra; gli ostacoli
    della scheda non sono disegnati, perché i suoi livelli non ne hanno
  - [x] 5 · La forgia, livelli 9-10 (25/12/2026): ferro sulla terra nera di carbone, saracinesche, muri fragili con una parola
    incisa, armature e ceppi da bambino; disegnati solo i muri speciali che i suoi livelli usano (1-4)
  - [x] 6 · Le celle del silenzio, livelli 11-13 (25/12/2026): pozzanghere che specchiano chi c'era, lanterne che
    proiettano stelle al posto dei bracieri; disegnati solo i muri speciali che i suoi livelli usano (1-5)
  - [x] 7 · Il deposito della cera, livelli 14-18 (26/12/2026): scaffali di candele, e quelle alte si riaccendono al passaggio
    di Mark; disegnati solo i muri speciali che i suoi livelli usano (1, 3-6)
  - [x] 8 · Il Ventre del Padre, livelli 19-20 (27/12/2026): vene che battono verso la chiave, bambini nei muri e nelle colonne che si
    svegliano al passaggio di Mark, mani e volti sotto il pavimento; disegnati solo i muri speciali che i suoi livelli usano (1, 3, 5)
- [ ] Rifare le decal venute peggio.
- [x] I muri a sud di chi cammina coprono le gambe di Mark e la sua cella: restano così. Provato ad aprirli attorno a lui
  (28/12/2026), scartato da Francesco: i pezzi sparivano di colpo e sembrava un difetto. Il codice è nella PR #47, commit 268b57b8.
- [ ] Ridisegnare con lo stesso giro anche ciò che il punto 1bis ha solo convertito in automatico, così
  tutto ha la stessa mano: pacchi di candele, oggetti non
  attraversabili e sangue, comuni a tutte le ambientazioni, insieme alla prima ambientazione rifatta. Catene e lucchetto
  dell'uscita non si ridisegnano: sono comuni a tutte le ambientazioni (`Effects/Catene/`, `Effects/Lucchetto/`).
  Fatti (03/12/2026): la chiave dei livelli, d'ottone con l'impugnatura a baffi dello stemma (`Objects/key`), e i
  fiocchi di neve, un pixel lontano e 3×3 a croce e a X vicino alla camera (`Effects/snowflake*`).

### 5. Rifinitura finale: far capire la storia

Appunti di Francesco (01/12/2026), da riprendere quando le ambientazioni ci sono:

- Far capire bene tappe, mostri e idee delle ambientazioni mentre si passano i livelli è una bella sfida.
- [x] Il sistema di testi e diario non convinceva: alcuni giocatori passavano sopra alle celle coi testi e non li
  leggevano. Dal 22/12/2026 il testo sta in un riquadro grande che resta anche andando avanti, e il diario è una pagina
  che ferma il gioco.
- [x] I piccoli lore segreti (il fratello, il nastrino, chi erano i bambini) si vedono da vicino: un nastrino azzurro
  luccica a terra (oggetto Ricordo, 22/12/2026).

### 6. Ultimissimo passo: un altro giro sulla grafica di tutti i livelli

Chiesto da Francesco il 25/12/2026, da fare quando tutto il resto è finito:

- [x] Rigiocare i 21 livelli guardando solo la grafica, per capire dove si può arricchire in modo sensato e furbo
  (28/12/2026): pavimenti che specchiano, aria attorno alle fiamme, fuochi del loro colore,
  nebbia nelle celle, calore nella forgia. Provati e scartati: i muri che si aprono attorno a Mark (sparivano di colpo), il fiato di Mark nella neve (sembrava fumo della candela) e l'ombra ai
  piedi dei muri (al buio non si vede).
