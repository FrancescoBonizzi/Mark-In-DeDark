# Linee guida per il design dei livelli

## Meccaniche del gioco

Ogni meccanica deve essere **introdotta una alla volta**, non introdurre mai due meccaniche nuove nello stesso livello.

1. Prendo la chiave per aprire la porta di fine livello
2. Cerco di non farmi toccare dai mostri altrimenti muoio, ho bisogno di un giusto timing dei movimenti per passare in alcune aree
3. Piazzo una candela per attirare/distrarre/bloccare alcuni mostri e superarli
4. Piazzo una candela sulla trappola temporizzata così i mostri che si fermano per distruggerla fanno scattare la trappola e muoiono
5. Quando incontro lo Scheletro, cerco di passare quando è di spalle e non sono in linea di vista, altrimenti mi insegue, più veloce di me. Se mi insegue giro un angolo: quando non mi vede più, se ne va. La prima volta l'angolo deve stare a un paio di passi
6. Attiro il Taurus in alcune direzioni per fargli rompere un muro
7. Attiro un mostro nel buco lasciato da una trappola che ha ceduto, per liberarmi di lui. Vale per tutti, Taurus compreso, tranne il Ghost, che vola
8. Sto fermo immobile quando il fantasma sta per attraversarmi, così mi passa attraverso. Se camminiamo insieme, muoio. Quindi capisco che devo alternare momenti in cui cammino e momenti in cui aspetto (meccanica controintuitiva, ma per farla capire basta un testo)

## Misure

- **Piccoli e densi**: 60-140 celle, da uno a due minuti e mezzo giocati bene. Verso la fine cresce la difficoltà, non la strada: non ci sono salvataggi a metà, e morire in fondo a un livello lungo fa rifare tutto.
- **Candele**: quelle necessarie più una, così un errore è perdonato. Dove si passa anche senza se ne dà una sola, come aiuto: basta per un tentativo. Nessuna dove non servono (il solo Ghost non le insegue). Solo «La privazione» e «Il Ventre del Padre» danno quelle giuste e basta.
- **Un livello insegna, il successivo combina.** La prima volta che una meccanica compare, è l'unico modo di passare e sbagliare i tempi non uccide.

## Trigger di testo / Come veicolare la storia

I trigger di testo popolano il diario (che si apre con il tasto T), e servono per veicolare una storia. È fondamentale mettere i trigger legati alla storia in punti in cui il personaggio deve passare per forza, quindi corridoi da 1 cella, così non se li perde.

Un testo compare in un riquadro in basso la prima volta che Mark passa sulla cella; dopo si rilegge nel diario. Finché il riquadro è aperto i testi delle celle vicine si aggiungono sotto, e quando c'è stato il tempo di leggerli tutti si chiude in una volta: una frase si può spezzare su due o tre celle. Al massimo tre righe insieme, e un quarto testo aspetta che il primo sia stato letto: quindi non più di tre testi in celle vicine. Meglio frasi corte, una riga o due del riquadro (circa 100 caratteri). I tasti non si spiegano nei testi: li dice la riga in basso.

Un testo **facoltativo**, fuori strada, si segna con l'oggetto **Ricordo** nella stessa cella: un nastrino azzurro che luccica e fa una luce minima. Si vede solo passando vicino, quindi va dove il giocatore può scorgerlo dal percorso, e il diario dice quanti ne mancano. Ce n'è uno per livello, dal 2 al 17, e deve ripagare la deviazione: una cosa lasciata da qualcuno, che svela un fatto che la strada non dice. Cosa va in bianco e cosa in azzurro: `docs/STORIA.md`, «Il bianco e l'azzurro».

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
