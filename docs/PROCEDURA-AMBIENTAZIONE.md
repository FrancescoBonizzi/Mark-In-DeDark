# Come si rifà un'ambientazione

La sequenza dei passi con cui è stato rifatto il giardino (ambientazione 1, dicembre 2026), da ripetere per ogni ambientazione
della discesa. Cosa disegnare lo dice la scheda dell'ambientazione in `docs/AMBIENTAZIONI.md`. Le immagini le genera
`strumenti/genera-immagini.py` e le riporta alla griglia `strumenti/pulisci-immagini.py`. Qui c'è l'ordine, con i comandi e i punti del
codice che ogni ambientazione tocca. I comandi si lanciano dalla cartella `Web/`, con Python `strumenti/.venv/bin/python`.

## 0. Prima di generare

0. **I livelli prima della grafica.** Si parte da livelli definitivi: i pezzi da disegnare si contano da lì (punto 2), e
   un livello cambiato dopo lascia pezzi inutili o mancanti. Se qualcosa di un livello stona con la scheda, si segnala a
   Francesco prima di generare.
1. **La scheda.** In `docs/AMBIENTAZIONI.md` l'ambientazione ha materiali, palette indicativa, elemento firma e critica.
   Se manca, si scrive e la si decide con Francesco prima di spendere una generazione.
2. **I pezzi che servono.** Si disegna solo ciò che i livelli dell'ambientazione usano: lo dicono i file `.mark`.
   Si contano terreni (colonna 3), oggetti (4) e muri (6-9):

   ```bash
   tail -n +5 public/assets/levels/default/N.mark | awk -F'|' '{t[$3]++; o[$4]++; for(i=6;i<=9;i++) w[$i]++}
     END {for(k in t) printf "terreno %s=%d\n",k,t[k]; for(k in o) printf "oggetto %s=%d\n",k,o[k];
          for(k in w) printf "muro %s=%d\n",k,w[k]}'
   ```

   I codici sono in `src/grid/enums.ts`. Un pezzo che nessun livello usa non si disegna, e l'editor non lo
   lascia piazzare: lo blocca da solo, perché l'ambientazione non ne ha l'immagine.
3. **La cartella.** Il numero dell'ambientazione è la riga 4 del `.mark`. Un'ambientazione rifatta prende la sua
   cartella `grafica/fine/Grounds/ambientazioneN/`. Le cartelle a grana pixel sono la grafica di prima,
   provvisoria, e il loro numero è solo un nome (vedi `CLAUDE.md`): un pezzo che si rifà si sposta da `pixel`
   a `fine`, non si copia, perché la build si ferma se un nome compare in tutte e due le grane.

4. **Gli strumenti per ambientazione.** Le voci di `genera-immagini.py` di un'ambientazione nuova hanno il prefisso
   `aN-` (le grezze non finiscono nelle cartelle di un'altra); le tabelle per ambientazione sono `SENTIERI`
   (`genera-immagini.py`), `SOGLIA_BLU_NEVE` e `PEZZI_LUCE` (`pulisci-immagini.py`). Ogni volta che si tocca uno
   strumento: `luce` su una copia di ogni ambientazione già fatta (la cartella deve chiamarsi `ambientazioneN`) e
   `diff -rq` vuoto.
5. **Riferimenti con la stessa impaginazione.** Se una voce ha due immagini di riferimento, vanno incollate allo
   stesso modo (`siepe_di_oggi`): il modello segue la seconda, e un pezzo impaginato più piccolo esce più stretto del
   muro (fessure nere fra i pezzi). Per un pezzo già scelto: `pulisci-immagini.py muro … ingombro`.

6. **Come disegna il modello.** Vale per ogni voce nuova di `genera-immagini.py`:
   - il riferimento riempie tutta la tela, perché un bordo vuoto diventa una cornice scura; la grana si chiede con «as if
     the whole image were only 72 pixels wide»;
   - un materiale nuovo su una forma vecchia ha come guida una **sagoma neutra** (la neve scelta con la forma piatta
     grigia): col pezzo di oggi torna il pezzo di oggi;
   - le celle col sentiero ricevono la neve già scelta come secondo riferimento, o ognuna ha un bianco suo;
   - lastre o sassi che «affiorano» in una cella ripetuta diventano pietrisco a pois: un materiale composito si fa con due
     materiali puri e il passaggio nel sentiero;
   - per una ghiaia troppo regolare non si chiedono «toni piatti, niente rumore», che toglie il dettaglio: si dà come
     riferimento una cella già approvata.
7. **Leggibilità a 72 pixel, e al buio**: pochi elementi e grandi, che staccano dal fondo per luminosità e tinta e non per
   forma. Uno stemma è una figura sola a tinte piatte, un volto occupa almeno metà dell'altezza del pezzo, e di un oggetto
   che ne contiene altri vince la variante coi dettagli più grossi: tre paia di scarpe erano macchioline, due si leggono.
   Un pezzo si giudica e si propone a Francesco in uno scatto del gioco al buio, con Mark e la sua candela accanto, mai a
   luce piena. Se al buio diventa puntini, prima si appiattisce la normal (materiale `figurine`), poi si ridisegna.
   Che cosa disegnare e cosa no lo dicono le regole comuni di `AMBIENTAZIONI.md`.

8. **Oggetti animati** (catene, cancello fra le siepi): Retro Diffusion. I frame di OpenAI e lo sprite spostato a codice
   sembravano artigianali; a codice si fanno solo i battenti fra stipiti (§3).

## 1. Pavimento e sentiero

1. Celle del pavimento: `genera-immagini.py pavimento-cellK`, poi `pulisci-immagini.py ambientazione` (giardino), o
   per un'ambientazione nuova una cella ripetibile e `pulisci-immagini.py neve` (normal da luminosità sfumata: dal
   colore pixel per pixel la neve veniva a solchi). La neve è la stessa nevicata dappertutto all'aperto: cambia ciò
   che sta sotto e ciò che l'uomo ci fa (spalata, ammucchiata ai muri), non il tipo di neve. Le celle
   condividono una palette di 16 colori, e le varianti vengono scelte dal gioco in base alla posizione.
2. Celle ripetibili: `genera-immagini.py ripetibile-cella <K> <grezza>` sposta la cella di mezza misura e chiede di
   togliere la giuntura, lungo i soli assi su cui la cella si ripete (la neve su entrambi, il sentiero lungo il suo verso,
   l'incrocio mai). L'edit è senza maschera: con la maschera la fascia resta nera o trasparente.
3. Sentiero in autotile: `genera-immagini.py sentiero-incrocio`, e da lì le 16 forme con
   `genera-immagini.py forma-sentiero <NESO> <incrocio>`, ognuna dalla sua sagoma: col solo incrocio come riferimento una
   su tre esce sbagliata, e incollarne i bracci a codice dà angoli squadrati. Si scartano quelle con la ghiaia dove la
   sagoma non ne ha. Restano centrate: alla riga dei piedi le abbassa `pulisci-immagini.py sentiero`
   (`ABBASSA_SENTIERO`), che le porta anche nell'ambientazione (con `intera` tiene la neve disegnata accanto; per un'ambientazione nuova l'incrocio si passa come
   `aN-sentiero-incrocio/<file>`, e si fanno solo le forme che i livelli usano).
   Un materiale regolare (lastre, assi, piastrelle) generato forma per forma non combacia fra le celle: si generano
   invece gruppi di 2×2 celle che si ripetono su sé stessi (`genera-immagini.py a2-sentiero-gruppo-<gruppo>`), e
   `pulisci-immagini.py sentiero … a2-` ne taglia le celle, tiene la neve disegnata e mette la lastra scelta
   allineata al mondo. Più grezze di un gruppo danno le varianti `sentiero_<NESO>_K`. Un gruppo di soli rettilinei il
   modello lo disegna come un sentiero solo: le varianti dei rettilinei vengono da più gruppi «croce».

4. Un pavimento senza celle: un disegno solo di N×N celle, ripetuto. Il lato va in `FLOOR_SHEET_SIDE` (`src/grid/LevelConfig.ts`) e le celle
   si numerano per righe (`pavimento_1..N²`), come fa `ventre`. Mescolate a caso, si vedevano gli agganci.
   Lì il sentiero è trasparente fuori dal suo materiale e il gioco lo posa sopra. Anche la massa può essere un disegno solo
   (`MASS_SHEET_COLUMNS`, come fa `cresciuto`): riempie lo schermo attorno alle stanze e non sfuma nel nero.
5. La `_spec` di un pavimento è un grigio (quanto riflette l'alone), non il formato R e G dei muri: colorata, tinge ogni luce a terra.

## 2. Muri, pilastri, muri speciali

1. Muri normali e pilastri (`genera-immagini.py siepe-…` nel giardino), poi `pulisci-immagini.py muro` o
   `striscia` per i fotogrammi in fila.
2. I muri speciali dei soli slot usati: vedi `AMBIENTAZIONI.md`, regola dei 6 muri speciali. Il
   giro approvato è quello dell'atrio: il modello ridisegna l'oggetto sul muro normale già scelto, col volume nel
   disegno (`genera-immagini.py a3-speciale-…`, tre varianti per pezzo), e `pulisci-immagini.py speciale-atrio` lo
   riporta alla griglia e rende trasparente il magenta dove si vede oltre. I pezzi fatti a codice erano piatti, e le
   scritte a codice troppo regolari: anche quelle le disegna il modello (`FORGIA_SCRITTE`). Ciò che deve leggersi sta fra le colonne 15 e 57: dove il muro finisce o fa angolo un pilastro copre
   i primi e gli ultimi 15 pixel del pezzo.
3. Si guarda tutto in partita prima di andare avanti.

Dalla galleria (ambientazione 4) un comando solo ricompone tutta l'ambientazione dalle grezze scelte, luce e vano
trasparente compresi: `pulisci-immagini.py galleria grafica/fine/Grounds/ambientazione4`. Le scelte stanno nelle tabelle
`GALLERIA_*`, e cambiare una grezza è cambiare una riga. Un'ambientazione nuova prende questa forma, come la forgia
(`pulisci-immagini.py forgia`, tabelle `FORGIA_*`) le celle (`celle`, tabelle `CELLE_*`), il deposito
della cera (`cera`, tabelle `CERA_*`), il Ventre (`ventre`, tabelle `VENTRE_*`) e il giardino cresciuto (`cresciuto`, tabelle `CRESCIUTO_*`).

La cima di muri, pilastri e muri speciali (le prime 12 righe) è fatta della stessa pietra della massa: quella che disegna il modello
ha un'altra tinta (`cime_celle`). Se è una striscia dritta alta 12 righe, l'ambientazione va in `TOPS_OFFSET`
(`src/grid/LevelConfig.ts`): massa e muri laterali salgono fino a lì, o fra le due resta una fascia nera. Si controlla alzando
`TOPS_BOUNCE` a 2,5 in `NormalMapMesh.ts`, solo per guardare.

Pilastri: il gioco li mette da sé agli angoli dei muri, quindi servono anche se il `.mark` non li nomina. Muri
verticali: servono anche loro (senza, il gioco ripiega su un muro orizzontale).

## 3. Ingresso e uscita: la costante del gioco

Gli stessi pezzi e gli stessi momenti in ogni ambientazione (`AMBIENTAZIONI.md`), nella materia dell'ambientazione:

1. Ingresso aperto e chiuso, uscita chiusa, aperta e arco: `porta-wall_ingresso_*`, `porta-wall_uscita_*`.
2. Il cancello che si chiude: `anima-porta.py genera cancello` (Retro Diffusion, 0,25 $), poi
   `pulisci-immagini.py cancello` (siepe), oppure per una porta fra stipiti `porta-animata <cancello|portone> chiusura`, che fa i fotogrammi a codice dai pezzi chiuso e aperto (i battenti girano sui cardini; i fogli di Retro Diffusion ridisegnavano i battenti con un'altra trama e scattavano); stipiti e arco in `FERMI_PORTE` (per un arco curvo, anche la riga a cui scende ai lati). Ogni porta
   nuova è una voce di `ANIMAZIONI` in `anima-porta.py` col suo primo fotogramma; `anima-porta.py costo` prima di
   spendere. Aperto e chiuso devono avere gli stessi pixel fermi (`uniforma-porta`), e l'arco sopra si ricava dal
   pezzo aperto (`arco`). L'uscita che si apre: `porta-animata … apertura`. Il vano aperto dev'essere
   trasparente, perché oltre la porta il gioco disegna il pavimento (`GameGrid`): se il modello l'ha dipinto di nero, per ultimo
   `vano-trasparente <cartella dell'ambientazione>`. Una porta che sale invece di girare (le saracinesche della forgia) ha bisogno solo del
   pezzo chiuso: aperto e fotogrammi li fa `saracinesca`.
3. Catene e lucchetto non si disegnano: sono gli stessi in tutte le ambientazioni (`Effects/Catene/`,
   `Effects/Lucchetto/`). Il portone deve solo lasciarli leggere: non arancio ruggine né giallo ottone.
   Gli ori intagliati hanno foglie più fini di un pixel di gioco: `pezzo_atrio(…, intaglio=True)`, o vengono a puntini.
4. Le lanterne del portone, al minimo e accese: `lanterna-portone`, poi `pulisci-immagini.py lanterna-portone`. La fiamma sta
   dal lato del muro, non davanti allo stipite; la sua lucina la mette il gioco (`Exit.ts`).

## 4. Massa, lucina e oggetti

1. La massa del muro normale e una per ogni altro materiale dei muri: `massa-…`, `massa-mura-…`, poi
   `pulisci-immagini.py massa` e `massa-mura`. Se la cima dei muri è fatta a blocchi, la massa può essere le stesse
   pietre viste dall'alto (`massa-atrio`). In `MATERIALE_DEI_MURI` (`src/grid/LevelConfig.ts`) va la riga
   dell'ambientazione con i muri di ogni materiale.
2. La lucina, se i livelli la usano: `lanterna-…` (nell'atrio `a3-oggetto-lucina`), poi `pulisci-immagini.py
   lucina`, che divide i colori per quanto la luce della lucina schiarisce il suo stesso sprite. Una fiamma nuda si anima:
   `anima-porta.py genera braciere-…`, poi la funzione `fuoco` di `pulisci-immagini.py` tiene del foglio solo il fuoco (come
   nella forgia). Il gioco conta da sé i `brazier_lit_N`. Colori e moto della sua luce sono una riga di `LAMPS`
   (`src/lighting/lampLight.ts`): il colore è quello della fiamma disegnata, e `glow` lo porta anche nel bagliore a terra.
3. Ostacoli (`Objects/object_unpassable_1..2`, `object_passable_1`, con le varianti `object_passable_2`, … scelte dalla posizione) e arredi a muro (`Objects/arredo_a_muro_1..2`)
   sotto la cartella dell'ambientazione: l'editor li sblocca quando ci sono. Gli ostacoli con `pulisci-immagini.py oggetto`, i piedi 24 righe sotto il centro come quelli di Mark; un
   oggetto in una cella con un muro a sud resta coperto dal muro, che si apre solo attorno a Mark. Gli arredi il modello li
   disegna partendo dal muro e dal pavimento veri (`a3-arredo-…`), poi `pulisci-immagini.py arredo-atrio`: 72 di
   larghezza, al massimo 84 di altezza (la cima del muro), base sull'ultima riga. Si giudicano in una scena finta col muro e Mark accanto.
   Dove si mettono nei livelli: `LEVEL_DESIGN_GUIDELINES.md`, «Gli addobbi».
4. Un pezzo che nell'acqua si vede diverso ha accanto `X_riflesso`, stessa misura (il Ghost ha `Objects/riflesso_ghost`): i due disegni
   devono combaciare, quindi il secondo nasce dal primo con un edit (`A6_COPPIE`). Il gioco specchia da sé tutto il resto, dove
   l'ambientazione ha le sue `Pozzanghere/pozza_K` e `bordo_K`.
5. La trappola non si disegna: è la stessa in tutte le ambientazioni (`pulisci-immagini.py trappola`). Si controlla in
   gioco che stacchi dal pavimento nuovo alla luce della candela.

## 5. Luce: sempre per ultima

1. In `PEZZI_LUCE` (`strumenti/pulisci-immagini.py`) si aggiungono le righe dell'ambientazione. Per ogni pezzo vanno
   indicati:
   - dove finisce la cima (le prime righe, le prime righe di ogni colonna, tutto se visto dall'alto, niente);
   - il materiale di ciò che il colore non distingue;
   - se la normal resta quella della sagoma, come per gli oggetti tondi;
   - se è un muro a mattoni o a conci: lo strumento riconosce le fughe (tratti scuri sottili) e smussa verso di
     loro il bordo di ogni mattone, così la candela dà volume ai blocchi invece di illuminare un piano unico.
     Va guardato il riconoscimento sulle facciate nuove (edera, grate e ombre disegnate lo confondono un poco).
2. `pulisci-immagini.py luce grafica/fine/Grounds/ambientazioneN`. Va rilanciato dopo ogni altro sottocomando
   che tocca l'ambientazione, perché quelli riscrivono le loro `_normal`. Due lanci danno gli stessi file.

## 6. Nel gioco

1. `strumenti/impacchetta-sprite.py`, poi `npm run generate-manifest` se il server è acceso.
2. `src/grid/LevelCustomization.ts`: luce ambiente, neve e alone dell'ambientazione, legati al suo numero.
   La grana fine sta in due fogli da 4096×4096 al massimo, il limite di `impacchetta-sprite.py`: `ambientazioni` e `fine`, tutto il resto.
   Dopo il giardino cresciuto `ambientazioni` usa circa 3250 righe (il `y + h` più alto dei frame nel json).
3. I livelli dell'ambientazione col suo numero (riga 4 del `.mark`).

## 7. Verifica e scelta

1. Foto del gioco alle stesse pose, prima e dopo: davanti e dietro un muro, davanti e di lato al portone prima
   della chiave. Una pagina di confronto per Francesco, che sceglie guardando il gioco.
2. Livelli dell'ambientazione senza errori in console, test dell'editor
   (`npx playwright test tests/debug-leveleditor.spec.ts`), `npm run build`.
3. Le animazioni le guarda Francesco, che segnala i fotogrammi da rigenerare.
