# Linee guida per il design dei livelli

## Meccaniche del gioco

Ogni meccanica deve essere **introdotta una alla volta**, non introdurre mai due meccaniche nuove nello stesso livello.

1. Prendo la chiave per aprire la porta di fine livello
2. Cerco di non farmi toccare dai mostri altrimenti muoio, ho bisogno di un giusto timing dei movimenti per passare in alcune aree
3. Piazzo una candela per attirare/distrarre/bloccare alcuni mostri e superarli
4. Piazzo una candela sulla trappola temporizzata così i mostri che si fermano per distruggerla fanno scattare la trappola e muoiono. Se non serve da qualche livello, prima di renderla obbligatoria la si fa ripassare con mostri già noti
5. Quando incontro lo Scheletro, cerco di passare quando non guarda verso di me: vede solo dritto davanti a sé, quindi gli si passa anche di fianco. Se mi vede mi insegue, più veloce di me. Se mi insegue giro un angolo: quando non mi vede più, se ne va. La prima volta l'angolo deve stare a un paio di passi
6. Attiro il Taurus in alcune direzioni per fargli rompere un muro. Prima lo vedo succedere: il primo muro si apre da solo mentre passo, il secondo lo apro apposta
7. Attiro un mostro nel buco lasciato da una trappola che ha ceduto, per liberarmi di lui. Vale per tutti, Taurus compreso, tranne il Ghost, che vola. Il buco resta aperto: chi insegue ci cammina dentro, quindi ci si mette dall'altra parte e ci si fa vedere
8. Sto fermo immobile quando il fantasma sta per attraversarmi, così mi passa attraverso. Se camminiamo insieme, muoio. Quindi capisco che devo alternare momenti in cui cammino e momenti in cui aspetto (meccanica controintuitiva, ma per farla capire basta un testo)

## Misure

- **Piccoli e densi**: 60-140 celle, da uno a due minuti e mezzo giocati bene. Verso la fine cresce la difficoltà, non la strada: non ci sono salvataggi a metà, e morire in fondo a un livello lungo fa rifare tutto.
- **Candele**: quelle necessarie più una, così un errore è perdonato. Dove si passa anche senza se ne dà una sola, come aiuto: basta per un tentativo. Nessuna dove non servono (il solo Ghost non le insegue). Darne quelle giuste e basta è un'eccezione, per un livello che ha la scarsità come tema.
- **Un livello insegna, il successivo combina.** La prima volta che una meccanica compare, è l'unico modo di passare e sbagliare i tempi non uccide.

## Il percorso

- **Sempre avanti.** Un ostacolo superato non si risupera: chiave e uscita stanno in fondo, una dopo l'altra. Tornare indietro dopo la fatica di arrivare è frustrante. Si torna sui propri passi solo per un ricordo, o per il vicolo corto della chiave quando il vicolo è la prova.
- **La difficoltà sale a gradini piccoli.** Il primo ostacolo di un livello è più facile dell'ultimo del livello prima, e mai due nemici addosso al primo incrocio.
- **Una meccanica nuova si vede prima di doverla usare.** Il giocatore non sa ciò che sa chi ha fatto il livello: se per proseguire serve un gesto mai visto, o visto dieci livelli prima, pensa di essere bloccato. La prima volta succede da sé, camminando dove si camminerebbe comunque, e senza rischio; la seconda è lui a farla succedere.
- **Fra un riparo e l'altro, poca strada.** Un riparo è un posto dove si può aspettare per sempre: una nicchia, una cornice con la grata, un angolo. Nei passaggi a tempo, fra due ripari:
  - al massimo 8-10 celle allo scoperto;
  - il momento buono dura almeno 2 secondi all'inizio di un livello, almeno 1,2 dopo, e si riconosce guardando (il nemico si gira, sparisce dietro un angolo);
  - si aspetta al massimo una dozzina di secondi.

  Da dove vengono: 8 celle con 5 secondi di margine sono state giudicate un buon tempismo; 9 celle con 1,2 secondi, come primo ostacolo, troppo ostiche; 23 celle senza ripari, impossibili.
- **La trappola si deve vedere da qualche passo.** Un muro a nord o a sud copre metà della cella: la lastra va dove sopra e sotto di lei si cammina (una sala, un corridoio verticale), con un braciere accanto. E mai dove il buco chiuderebbe l'unica strada: il giocatore ci attira un mostro appena ha imparato a farlo, anche dove non serve, e resta bloccato.
- **Mai lo stesso ostacolo due volte di fila** nello stesso livello: il secondo corridoio uguale al primo stanca e non insegna.
- **Per rendere obbligata una mossa, il mostro fa la guardia al vicolo della chiave**: distrarlo basta a passare, non a entrare e tornare. Il vicolo dev'essere lungo: una candela all'imbocco ferma un mostro 3 secondi, e con quattro celle si fa in tempo a uscire (con nove no).
- **Il ricordo si prende dove si può respirare**: mai in un vicolo con un inseguitore alle spalle, né sulla strada di un nemico.

## Trigger di testo / Come veicolare la storia

I trigger di testo popolano il diario (che si apre con il tasto T), e servono per veicolare una storia. È fondamentale mettere i trigger legati alla storia in punti in cui il personaggio deve passare per forza, quindi corridoi da 1 cella, così non se li perde.

Un testo compare in un riquadro in basso la prima volta che Mark passa sulla cella; dopo si rilegge nel diario. Finché il riquadro è aperto i testi delle celle vicine si aggiungono sotto, e quando c'è stato il tempo di leggerli tutti si chiude in una volta: una frase si può spezzare su due o tre celle. Al massimo tre righe insieme, e un quarto testo aspetta che il primo sia stato letto: quindi non più di tre testi in celle vicine. Sono pensieri di Mark, in prima persona: mai la descrizione di un narratore, e senza due punti, che nessuno pensa. L'italiano è corretto anche quando parla un bambino: congiuntivi e tempi verbali a posto. Meglio frasi corte, una riga o due del riquadro (circa 100 caratteri). I tasti non si spiegano nei testi: li dice la riga in basso. Le regole nemmeno: una regola nuova ha la sua tavola in tre riquadri prima del livello che la introduce (`Web/src/ui/ruleCards.ts`), che parla a chi gioca; spostando il livello si sposta anche la tavola.

Un testo **facoltativo**, fuori strada, si segna con l'oggetto **Ricordo** nella stessa cella: un nastrino azzurro che luccica e fa una luce minima. Si vede solo passando vicino, quindi va dove il giocatore può scorgerlo dal percorso, e il diario dice quanti ne mancano. Ce n'è uno per livello, dal secondo in poi, e deve ripagare la deviazione: è un pezzo della lettera del fratello, una storia parallela che va avanti di livello in livello. Cosa va in bianco e cosa in azzurro: `docs/STORIA.md`, «Il bianco e l'azzurro».

Chi è Mark, perché è laggiù e cosa sono i mostri: `docs/STORIA.md`. I testi nuovi partono da lì.

## Principi

### Non fare mai un livello dove la soluzione è "cerca nel buio"

Il buio è uno strumento di tensione, narrativo ed estetico, il senso del gioco è capire le meccaniche e superare i mostri, non cercare le cose in un labirinto cieco. Usa luci ambientali (bracieri) per illuminare i punti di riferimento, strade, bivi importanti.

Dalla cella di partenza si vede almeno un braciere nella direzione giusta, e così dove la strada gira e al buio non si capisce dove va. Si controlla giocando al buio, non sulla mappa dell'editor: lo schermo mostra circa 13 × 7 celle.

Il buio dev'essere sempre attraversabile, non tutta la mappa.

Eviterei vicoli ciechi se non sono stanze in cui c'è da prendere qualcosa.

### Gli addobbi

- Un livello è arredato lungo tutta la strada, non solo all'inizio.
- Gli addobbi si attraversano. Per chiudere una cella si usa un blocco di muro, non un oggetto.
- Un arredo a muro è largo quanto la cella: sta al centro di una parete, mai accanto a un muro perpendicolare o a un pilastro, che coprirebbe. Dove non c'è posto va un muro speciale, col disegno al centro.
- Fra due pilastri un muro speciale si vede solo al centro: ci va un disegno stretto, o il muro resta normale.
- Niente addobbi su testi, chiave, candele e ricordi, né davanti a un muro fragile.
- Nelle celle del silenzio le pozzanghere le mette il gioco. Un pezzo che nell'acqua si vede diverso (la gabbia, il lettino, la nicchia, la finestra) vuole pavimento libero davanti, meglio due celle: senza posto per la pozza il suo riflesso non c'è.
- Un addobbo si deve vedere: vicino a un braciere, o dove Mark ci passa accanto con la candela.

## La candela in mano è inesauribile

Il giocatore ha **sempre** una candela accesa in mano che illumina il suo intorno. Questa luce è **inesauribile** e non si spegne mai da sola. Le candele raccoglibili nella mappa servono esclusivamente a essere **piazzate a terra** per distrarre i nemici.

## Pacchetti candela vs candela singola

Non dare mai troppe candele al player, altrimenti ne piazza 10 e passa dove vuole. Devono essere centellinate in modo tale che se sbagli, ricominci (tenendo premuto R). Una candela che nessun mostro ha visto però si riprende, con Spazio standoci sopra: sbagliare la distanza non costa niente, sprecarla sì.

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

- **Personalità:** patrugliante con visuale lineare — ti insegue se ti vede in linea retta, e basta un angolo per seminarlo
- **Spegne candele:** sì, se sono nel suo raggio di ricerca
- **Vede il giocatore:** sì, ma solo dritto davanti a sé, senza ostacoli in mezzo: né di fianco né alle spalle, nemmeno mentre insegue
- **Luce propria:** sì

### Taurus

- **Personalità:** guardiano lento che carica in linea retta quando ti vede. Abbatte i muri rompibili nella sua traiettoria.
- **Spegne candele:** sì, caricandole quando le vede in linea retta
- **Vede il giocatore:** sì, su linea orizzontale o verticale, davanti e ai lati; non alle spalle
- **Tempi:** un secondo di preparazione, poi 0,1 s per cella: correre via lungo la sua linea non basta mai, bisogna uscirne di lato. Chi viene travolto muore sul colpo. Mentre carica Mark la telecamera si sposta verso di lui, quindi la corsia può essere più alta dello schermo
- **Come si usa:** il corridoio in cui carica è largo 2 celle, o ha una rientranza ogni 2-3; mai un corridoio lungo da una cella. Il muro fragile sta in fondo alla sua linea, con un braciere per lato e mai davanti: fa luce da sé dalle crepe, ma il giocatore deve notarlo da lontano
- **Luce propria:** sì

### Ghost

- **Personalità:** attraversa i muri, attacca solo se il giocatore si muove (se sta fermo non gli fa niente). Se il giocatore si muove entro 4 celle, il Ghost lo segue attraverso i muri, pulsando e più veloce di lui (0,45 s per cella contro 0,6; per il suo giro 1 s); quando si ferma, il Ghost fa ancora uno o due passi rallentando, senza mai finirgli addosso, ascolta per 0,7 s e torna al suo giro
- **Spegne candele:** sì, molto velocemente
- **Attraversa i muri:** sì, e anche il vuoto: le tappe del suo giro possono stare in celle isolate, lontano dalle stanze
- **Come si usa:** il suo giro è lungo, almeno una quindicina di celle: con uno corto torna subito indietro, e per sfuggirgli bisogna stargli attaccati. La prima volta parte verso Mark
- **Luce propria:** sì

### Goblin

- **Personalità:** conosce sempre la posizione del giocatore e lo insegue. La sua velocità è fissa di proposito: farlo accelerare a ogni candela usata diventava troppo punitivo.
- **Spegne candele:** sì, le cerca attivamente
- **Luce propria:** sì
