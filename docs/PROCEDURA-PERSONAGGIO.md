# Come si rifà un personaggio

La sequenza con cui sono stati rifatti Mark e i mostri. La storia sta in `docs/STORIA.md`, gli ambienti in
`docs/PROCEDURA-AMBIENTAZIONE.md`. I comandi si lanciano dalla cartella `Web/`, con Python
`strumenti/.venv/bin/python`; ogni strumento ha l'uso in testa.

Un personaggio è una voce in `PERSONAGGI` (`strumenti/anima-personaggio.py`: scheda, prompt, prefisso dei frame, tela), non
uno script clonato. Il design parte dai testi dei livelli in cui compare: lo Zombie porta il vestito di Mark strappato
perché è uno dei bambini mandati giù prima di lui. Se il disegno nuovo smentisce un testo, si riscrivono insieme.

## 1. Scheda

Fronte, lato e schiena: `genera-immagini.py`, poi `pulisci-immagini.py scheda`. È l'originale rifatto da OpenAI con lo
stesso design, stessa posa e stessi colori: i ridisegni «nuovi» a Francesco non piacciono. Storia e scheda si possono provare
insieme, due concetti × due prove (così il Goblin).

- **Si guarda ingrandita prima di mostrarla e di animarla**: il modello disegna più alto del chiesto (un Goblin da 48 esce da
  53-55) e la riduzione toglie righe. Se spariscono i piedi, Retro Diffusion li taglia in tutte le animazioni.
- Gli occhi si controllano a parte, confrontando la forma fra le viste.
- Un dettaglio sbagliato si fa rigenerare dicendo dove sbaglia. L'eccezione è un dettaglio a cavallo di mezzo pixel del
  modello, come l'occhio di profilo di Mark: va in `RITOCCHI` (`pulisci-immagini.py`), che si riapplica a ogni rilancio.
- Francesco la approva in un finto in scena: lo sprite incollato su uno scatto vero del livello.

**La tela** ha almeno 8 righe libere sopra la testa, perché le animazioni salgono fino a 7 righe sopra la scheda, e righe
vuote sotto, così i piedi stanno sempre 24 pixel sotto il centro (`Personaggio.sotto`) e hitbox e ombre non cambiano
riferimento. Lo Zombie, alto 64, si anima su 64×80 e sta in gioco su 64×96.

## 2. Animazioni

Retro Diffusion partendo dalla scheda, per ogni vista: `anima-personaggio.py <personaggio> costo`, poi `genera`. Una su due può
fallire in modo visibile (alone opaco, gambe che non passano sotto il busto): si rigenera, non si ritocca.

- **Camminata**: parte dalla posa ferma, quindi da sola scatta a fine giro. Si chiedono 16 frame, due generazioni per
  vista, e `ciclo` trova il tratto che si chiude; un foglio senza tratti sotto la mediana si scarta. Vale per tutte le
  direzioni.
- **Fermo di Mark**: `subtle_motion` con «almost still», solo petto e fiamma, uguale per le tre viste. Lo stile `idle` fa
  ondeggiare capelli e corpo.
- **Fermo dei nemici**: è il primo frame della camminata. `monta … ruota` fa partire il ciclo dal frame più simile alla
  scheda, altrimenti il nemico fermo resta a metà passo. Il Ghost invece fluttua anche da fermo (`idleMoves`).
- **Attacco**: 8 frame da 75 ms (150 il Ghost). Il prompt descrive il colpo dell'originale, altrimenti il mostro alza le mani a caso: un
  braccio caricato dietro, un fendente solo, un arco bianco e spesso che parte dalla mano e la segue; di schiena l'arco sta
  oltre il corpo e se ne vedono le punte. **Senza scia un attacco non si legge**, nemmeno la cornata del Taurus. Un arco del
  colore sbagliato si riporta al bianco con `RICOLORA`, se quel colore non compare altrove nella figura. Le parti dure vanno
  dette («the horns are solid hard bone and never bend»), o si piegano.
- **Morte**: `custom_action`, 16 frame da 150 ms, una sola di fronte per tutte le direzioni, col prompt che ne descrive la
  fine. La morte in piedi e i pezzi della scheda fatti volare dal codice non sono piaciuti.
- **Azioni** (il Taurus che si prepara alla carica, il volo del Ghost): `custom_action`, una per vista. La corsa del
  Taurus è una camminata al galoppo (`walking`).
- **Mark a mani vuote** (`mark-mani-vuote`, livello 21): una scheda a sé, le stesse tre viste senza candela, e da lì fermo e camminate. Il
  gesto di posarla (`mark place`) parte invece dalla scheda di sempre; la candela che resta a terra è ritagliata dai suoi ultimi frame,
  così non cambia misura quando Mark si rialza.
- **Quadrupedi**: di schiena escono gambe umane e zampe in fuori; «bull legs with hooves, the hind legs bend backward at
  the hock», «the legs never splay outward».

Prima di mostrarli, un controllo meccanico dei fogli: nessun frame tocca la riga 0 o le colonne del bordo, e i piedi restano
sulla stessa riga. Il giro di Mark è costato circa 20 generazioni, meno di 3 $.

## 3. Scelta

Una pagina con, per ogni vista, le varianti accanto all'animazione di oggi: in GIF sul posto (×4) e **in movimento su due celle
alla velocità del gioco**, dove si vedono scatti e pattinamento. Una casella per variante più «Nessuna», una nota e «Copia la
risposta»; dal secondo giro solo le scelte rimaste. Gli errori li segnala Francesco guardando.

## 4. Nel gioco

1. `monta`: i frame vanno in `grafica/fine/<Personaggio>/` e si tolgono da `pixel`, perché la build si ferma sui doppioni.
2. Nel codice del personaggio: numero di frame, durate, punti di luce (fiamma, occhi) misurati sulla scheda. Per Mark anche
   `strumenti/ombre-personaggio.py`.
3. `impacchetta-sprite.py`, poi `npm run generate-manifest` se il server è acceso.

Ciò che si rompe quando la figura cambia misura (numeri e perché nei commenti di `Character.ts`, `MarkLight.ts` e dei nemici in
`src/characters/enemies/`):

- **Un ciclo di camminata per cella**: durata del frame = tempo per cella / frame del ciclo (Mark: 12 di lato, 10 su,
  8 giù). Un ciclo che copre due celle fa pattinare i piedi, e un tocco singolo ne mostra metà.
- **La camminata non passa per il fermo fra una cella e l'altra**: il fermo parte all'update dopo l'arrivo, solo se non è
  ripartita una mossa; altrimenti ogni mossa riparte dal frame 0.
- **Chi accelera (inseguimento) fa pattinare i piedi**: il ciclo scorre in proporzione alla velocità, tranne quando l'IA ha
  preso in mano le animazioni.
- **La luce propria si ritara sugli sprite nuovi**: si sposta il punto da cui illumina la figura (`deltaForWall`,
  `spriteDeltas`), non la luce. Una luce satura copre i colori del costume: meglio una tinta tenue.
- **L'ombra della candela è fisica**: parte dai piedi, va dal lato opposto alla fiamma e sfuma. La fiamma è una sorgente estesa
  (un punto dà un cono dai bordi netti), braccia e candela restano fuori, il piede lontano è più profondo e non più alto, e
  l'ombra si ferma a una distanza finita.

## 5. Verifica in partita

Scritta prima di guardare:

- per ogni direzione un tocco singolo mostra il ciclo intero e poi il fermo; tenendo premuto il ciclo scorre senza ripartire
  (nome e frame dell'animazione a ogni rAF, con un aggancio temporaneo da togliere);
- nessun errore in console; scatti delle ombre;
- per un'IA a vista (carica, inseguimento) il mostro sta al centro di una cella con spazio libero, **rivolto verso Mark**, e
  Mark al centro di una cella della stessa riga o colonna: a metà passo, di spalle o davanti a un muro non lo vede, e la prova
  non dice niente.

Poi Francesco prova in partita, e le lezioni nuove finiscono qui.
