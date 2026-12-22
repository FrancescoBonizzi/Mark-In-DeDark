# Linee guida per il design dei livelli

## Meccaniche del gioco

Ogni meccanica deve essere **introdotta una alla volta**, non introdurre mai due meccaniche nuove nello stesso livello.

1. Prendo la chiave per aprire la porta di fine livello
2. Cerco di non farmi toccare dai mostri altrimenti muoio, ho bisogno di un giusto timing dei movimenti per passare in alcune aree
3. Piazzo una candela per attirare/distrarre/bloccare alcuni mostri e superarli
4. Piazzo una candela sulla trappola temporizzata così i mostri che si fermano per distruggerla fanno scattare la trappola e muoiono
5. Piazzo una candela/attiro mostri facendomi seguire dietro alle porte che si aprono e si chiudono manualmente (tasto E) così li rinchiudo (quali sono i mostri che possono aprire le porte in autonomia?)
6. Quando incontro lo skeleton, cerco di passare quando è di spalle e non sono in linea di vista, altrimenti mi insegue. Se mi insegue, devo uscire dalla sua linea di vista così non vedendomi più se ne va
7. Attiro il Taurus in alcune direzioni per fargli rompere un muro
8. Attiro il Taurus nel buco lasciato da una trappola che ha ceduto, per liberarmi di lui (e altri mostri forse? Se non erro gli altri le evitano)
9. Attiro il Taurus contro altri nemici così se li carica, li ammazza
10. Sto fermo immobile quando il fantasma mi sta per attraversa, così mi passa attraverso. Se camminiamo insieme, muoio. Quindi capisco perché devo fare dei momenti in cui cammino e devi momenti in cui aspetto che mi attraversi e riprendo. (meccanica contro intruitiva ma per farla capire basta un testo)

## Trigger di testo / Come veicolare la storia

I trigger di testo popolano il diario (che si apre con il tasto T), e servono per veicolare una storia. È fondamentale mettere i trigger legati alla storia in punti in cui il personaggio deve passare per forza, quindi corridoi da 1 cella, così non se li perde.

Un testo compare in un riquadro in basso la prima volta che Mark passa sulla cella; dopo si rilegge nel diario. Finché il riquadro è aperto i testi delle celle vicine si aggiungono sotto, e quando c'è stato il tempo di leggerli tutti si chiude in una volta: una frase si può spezzare su due o tre celle. Al massimo tre righe insieme, e un quarto testo aspetta che il primo sia stato letto: quindi non più di tre testi in celle vicine. Meglio frasi corte, una riga o due del riquadro (circa 100 caratteri). I tasti non si spiegano nei testi: li dice la riga in basso.

Un testo **facoltativo**, fuori strada, si segna con l'oggetto **Ricordo** nella stessa cella: un nastrino azzurro che luccica e fa una luce minima. Si vede solo passando vicino, quindi va dove il giocatore può scorgerlo dal percorso, e il diario dice quanti ne mancano. Al massimo uno o due per livello, mai sui testi che servono a capire la storia.

Chi è Mark, perché è laggiù e cosa sono i mostri: `docs/STORIA.md`. I testi nuovi partono da lì.

## Principi

### Non fare mai un livello dove la soluzione è "cerca nel buio"

Il buio è uno strumento di tensione, narrativo ed estetico, il senso del gioco è capire le meccaniche e superare i mostri, non cercare le cose in un labirinto cieco. Usa luci ambientali (bracieri) per illuminare i punti di riferimento, strade, bivi importanti.

Il buio dev'essere sempre attraversabile, non tutta la mappa.

Eviterei vicoli ciechi se non sono stanze in cui c'è da prendere qualcosa.

## La candela in mano è inesauribile

Il giocatore ha **sempre** una candela accesa in mano che illumina il suo intorno. Questa luce è **inesauribile** e non si spegne mai da sola. Le candele raccoglibili nella mappa servono esclusivamente a essere **piazzate a terra** per distrarre i nemici.

## Pacchetti candela vs candela singola

Non dare mai troppe candele al player, altrimenti ne piazza 10 e passa dove vuole. Devono essere centellinate in modo tale che se sbagli, ricominci.

Non mettere mai pacchi di candele in zone prive di nemici. Le candele si usano esclusivamente per distrarre i nemici: piazzarle in un corridoio vuoto non ha senso dal punto di vista del gameplay.

I pacchi di candele non hanno una luce loro: al buio si vedono solo se qualcosa li illumina. Mettili vicino a una fonte di luce (un braciere, una lanterna) quando devono farsi trovare; lontano dalle luci, se trovarli fa parte della sfida.

## Ogni livello è autonomo — nessun carry-over

**L'inventario del giocatore si azzera a ogni livello.** Le candele raccolte in un livello non vengono portate in quello successivo: ogni livello inizia sempre con inventario vuoto. Di conseguenza, ogni livello deve essere progettato come un sistema chiuso: le candele presenti nella mappa sono esattamente quelle disponibili per quel livello, né di più né di meno. Non ha senso lasciare candele "di riserva per dopo" — o servono in quel livello, o non devono esserci.

---

## I nemici

### Zombie

- **Personalità:** patrugliante lento e meccanico — va avanti e indietro senza deviare
- **Spegne candele:** sì, le insegue se sono vicine
- **Vede il giocatore:** no (patrol puro)
- **Luce propria:** sì

### Scheletro

- **Personalità:** patrugliante con visuale lineare — ti insegue se ti vede in linea retta
- **Spegne candele:** sì, se sono nel suo raggio di ricerca
- **Vede il giocatore:** sì, su linea orizzontale o verticale senza ostacoli
- **Luce propria:** sì

### Taurus

- **Personalità:** guardiano lento che carica in linea retta quando ti vede. Abbatte i muri rompibili nella sua traiettoria.
- **Spegne candele:** sì, caricandole quando le vede in linea retta
- **Vede il giocatore:** sì, solo su linea orizzontale o verticale
- **Luce propria:** sì

### Ghost

- **Personalità:** attraversa i muri, attacca solo se il giocatore si muove (se sta fermo non gli fa niente). Se il giocatore si muove entro 4 celle, il Ghost lo segue attraverso i muri, pulsando e più veloce di lui (0,45 s per cella contro 0,6; per il suo giro 1 s); appena si ferma, torna al suo giro
- **Spegne candele:** sì, molto velocemente
- **Attraversa i muri:** sì
- **Luce propria:** sì

### Goblin

- **Personalità:** conosce sempre la posizione del giocatore e lo insegue. La sua velocità è fissa di proposito: farlo accelerare a ogni candela usata diventava troppo punitivo.
- **Spegne candele:** sì, le cerca attivamente
- **Luce propria:** sì
