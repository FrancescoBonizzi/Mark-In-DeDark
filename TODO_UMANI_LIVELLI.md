# LEVEL_TASKS.md — Tracker livelli Mark In DeDark

La campagna ha 21 livelli, tutti nel gioco. I primi 6 sono finiti; dal 7 al 21 (🟨) sono bozze con la grafica di prima,
finite dal giocatore automatico. Francesco li ha provati il 24/12/2026: approvati tutti, tranne l'11 e il 13 da riprovare: nell'11 è cambiato il giro del Ghost, nel 13 il Ghost restava fermo per un difetto. Aspettano la grafica della loro ambientazione. Misure e candele valgono per tutti e stanno
in `docs/LEVEL_DESIGN_GUIDELINES.md` («Misure»): 60-140 celle, le candele necessarie più una, o una sola dove si passa anche senza.

È Mark che parla, una o due righe del riquadro, senza spiegare i tasti. Un trigger scatta su una cella, non su un evento:
«dopo aver girato l'angolo» vuol dire la cella dietro l'angolo. I testi segnati **Ricordo** sono i nastrini azzurri, uno
per livello, fuori strada; fra parentesi il filo a cui appartengono (`docs/STORIA.md`, «Il bianco e l'azzurro»).

### Livello 7 — "I soldati di polvere" 🟨

ambientazione 4 · La galleria degli antenati | **2 Scheletri** | Meccanica: visuale in linea retta, e girare l'angolo per farsi dimenticare

**Candele:** una sola, d'aiuto: si passa anche senza

Prima lo si guarda da fuori, da una cornice vuota: fa la guardia a una stanza e vede solo dritto. Si passa in due passi, da un angolo all'altro. Un secondo gira nel corridoio lungo, dove ci si nasconde dietro una grata e in una nicchia; chiave e uscita vengono dopo. Quando vede Mark è più veloce di lui (0,5 s per cella contro 0,6), quindi c'è sempre un angolo vicino, e lì si impara a perderlo.

_Testi (ogni riga = trigger separato):_

> "Fa la guardia a una stanza vuota." _(davanti alla cornice)_
> "Guarda solo dritto. Gli hanno insegnato così." _(passo successivo)_
> "Se non mi vede, mi dimentica. Come mio padre." _(dietro il primo angolo)_
> **Ricordo (i bambini):** "Un foglio di turni. C'è solo il suo nome, su ogni riga. Nessuno gli ha mai dato il cambio." _(corridoio laterale)_

### Livello 8 — "La sorveglianza" 🟨

ambientazione 4 · La galleria degli antenati | **1 Scheletro + 1 Zombie** | Meccanica: combinazione: prima uno sguardo, poi lo Zombie

**Candele:** una sola, d'aiuto: si passa anche senza

La strada dello Scheletro, con una nicchia dietro la grata a metà; un riposo con la candela; la corsia dello Zombie, poi chiave e uscita. Un ostacolo per tipo: il secondo Scheletro, uguale al primo, stancava.

_Testi (ogni riga = trigger separato):_

> "Qui coprono tutti i corridoi." _(nel corridoio centrale)_
> "Quasi tutti." _(passo successivo)_
> **Ricordo (il padre):** "Mio padre da bambino, in un ritratto. Stringe una coperta con due lettere: E.V." _(fuori strada)_

### Livello 9 — "La rabbia cieca" 🟨

ambientazione 5 · La forgia | **2 Taurus** | Meccanica: il Taurus carica in linea retta e sfonda i muri fragili

**Candele:** una sola, d'aiuto: si passa anche senza

Due corsie larghe due celle, ciascuna con un Taurus in fondo e il muro fragile in cima, fra due bracieri. La prima si attraversa per proseguire: il Taurus vede Mark, carica, lo manca e sfonda il muro da solo. Così si impara, senza dover indovinare. Oltre il muro c'è la seconda corsia, e quello lo si fa aprire apposta. Sul muro è incisa una parola sola, grande: «ZITTO» (da disegnare).

_Testi (ogni riga = trigger separato):_

> "C'è un muro con scritto «ZITTO». Dalle crepe esce una luce rossa." _(prima della prima corsia)_
> "Quando vede qualcosa, parte dritto. Nemmeno i muri lo fermano." _(dopo averla attraversata)_
> "Non sa fermarsi. Nessuno gliel'ha insegnato." _(oltre il muro sfondato)_
> "Un altro muro che brucia dentro. E un altro che respira." _(prima della seconda corsia)_
> "Se mi vede da qui, lo apre lui." _(passo successivo)_
> "Tutta quella forza, e non gli è servita per uscire." _(zona sicura dopo il secondo muro)_
> **Ricordo (i bambini):** "Un quaderno a brandelli. La stessa riga cento volte: «i maschi non piangono»." _(fuori strada)_

### Livello 10 — "I guardiani rotti" 🟨

ambientazione 5 · La forgia | **1 Taurus + 1 Zombie** | Meccanica: farsi caricare apposta, per aprirsi la strada

**Candele:** una sola, d'aiuto: si passa anche senza

La strada è chiusa da un muro con scritto «FORTE» (da disegnare): Mark si mette in linea fra le due colonne, si scansa dietro una e il Taurus lo apre. Oltre il muro ci sono l'anello dello Zombie, la chiave e l'uscita: ci si arriva solo di lì, e nella sala non si torna.

_Testi (ogni riga = trigger separato):_

> "In fondo alla sala c'è scritto «FORTE»." _(vicino al muro fragile)_
> "Se si arrabbia con me, lo apre lui." _(entrando nella sala)_
> **Ricordo (i bambini):** "Un tamburo di latta sfondato a pugni. Sotto, una scritta da grande: «bravo»." _(fuori strada)_

### Livello 11 — "Trattieni il fiato" 🟨

ambientazione 6 · Le celle del silenzio | **2 Ghost** | Meccanica: stare fermi e farsi attraversare

**Candele:** nessuna: il Ghost non le insegue

Un corridoio largo una cella, e il Ghost che lo percorre tutto, partendo verso Mark: non c'è altro modo che fermarsi e lasciarsi passare attraverso. Prosegue per un pezzo anche oltre l'ingresso, nel muro, così non torna subito indietro. Poi una stanza sicura, e un secondo che taglia la strada della chiave passando dai muri. La prima volta che un Ghost sente Mark, qui e nelle altre celle, compare anche «Mi ha sentito. Se mi fermo, mi perde.»; chi muore preso da lui legge sotto il game over «Prende solo chi si muove.».

_Testi (ogni riga = trigger separato):_

> "Va avanti e indietro, e non c'è altra strada." _(salendo verso il corridoio)_
> "Se non mi muovo, non mi sente." _(passo successivo)_
> "Mi è passato attraverso. Era freddo, e tremava." _(nella stanza sicura)_
> **Ricordo (il fratello):** "Numeri incisi nel muro. È la conta di mio fratello: si ferma a trentuno, e poi ricomincia." _(nella stanza sicura)_

### Livello 12 — "Il senso di colpa" 🟨

ambientazione 6 · Le celle del silenzio | **1 Ghost** | Meccanica: fermarsi per sopravvivere

**Candele:** nessuna: il Ghost non le insegue

Una stanza sola al centro, da attraversare a tratti; chiave e uscita sono dall'altra parte. Semplice apposta: la tensione è stare fermi mentre passa.

_Testi (ogni riga = trigger separato):_

> "Qui può arrivare da ogni parte." _(corridoio obbligato prima della stanza)_
> "Fermo. Fermo. Fermo." _(entrando nella stanza)_
> "Si è nascosto così bene che nessuno è più venuto a cercarlo." _(dopo il Ghost, zona sicura)_
> **Ricordo (il fratello):** "Un cavallino di legno. Ne avevamo due uguali." _(vicolo prima della stanza)_

### Livello 13 — "Fermo nel caos" 🟨

ambientazione 6 · Le celle del silenzio | **1 Ghost + 2 Zombie** | Meccanica: combinazione: gli Zombie costringono a muoversi, il Ghost a stare fermi

**Candele:** una sola, d'aiuto: si passa anche senza

Due corsie, ciascuna col suo Zombie, e in mezzo il corridoio che il Ghost attraversa. La geometria offre sempre almeno un punto in cui fermarsi è sicuro. Il ricordo sta poco prima dell'uscita: è dove si chiude il filo del fratello.

_Testi (ogni riga = trigger separato):_

> "Se corro mi sente lui. Se sto fermo mi prendono loro." _(nella stanza centrale)_
> **Ricordo (il fratello):** "Il nastrino di mio fratello. Novantanove, cento. Tana per te: adesso puoi uscire." _(poco prima dell'uscita)_

### Livello 14 — "La privazione" 🟨

ambientazione 7 · Il deposito della cera | **2 Scheletri** | Meccanica: pochissime candele

**Candele:** quelle necessarie, e basta

Due varchi, ciascuno con uno Scheletro che copre tutto il corridoio: senza posare una candela nella rientranza non si passa, e le candele sono due. Chiave e uscita sono oltre il secondo. A metà c'è una pausa senza mostri: è lì che Mark si fa la domanda.

_Testi (ogni riga = trigger separato):_

> "Mio padre è davvero uscito di qua, o l'ha solo raccontato?" _(nella pausa)_
> "Se lo sapeva, è un mostro. Se non lo sapeva, è un bugiardo." _(passo successivo)_
> "L'ultima candela." _(sull'ultima candela disponibile)_
> "Devo farla bastare." _(davanti al secondo varco)_
> **Ricordo (il padre):** "Una lettera mai spedita. Dice solo: «papà, tu come hai fatto?»." _(zona buia)_

### Livello 15 — "Chi si ferma cade" 🟨

ambientazione 7 · Il deposito della cera | **1 Zombie + 1 Scheletro** | Meccanica: la candela sulla trappola, obbligatoria

**Candele:** tre: ne basta una

Una lastra sulla strada dello Zombie, che si può anche solo schivare: serve a ricordare come funziona. Poi la chiave, in fondo a un vicolo di nove celle che lo Scheletro percorre tutto: distrarlo non dà il tempo di entrare e uscire, bisogna farlo cadere nella lastra accanto all'imbocco. La si raggiunge senza passare davanti a lui.

_Testi (ogni riga = trigger separato):_

> "Una lastra crepata. Chi ci si ferma sopra, cade." _(prima della prima lastra)_
> "Un corridoio solo, e se lo tiene lui." _(prima della sala)_
> "Era un bambino. E io gli preparo una trappola." _(passo successivo)_
> "Non fa più la guardia a niente." _(nel vicolo della chiave)_
> **Ricordo (i bambini):** "Una corda che scende in una botola. In cima, due candele consumate: l'ha aspettato a lungo." _(sotto la sala)_

### Livello 16 — "La fame di luce" 🟨

ambientazione 7 · Il deposito della cera | **1 Goblin** | Meccanica: un inseguitore che sa sempre dove sei

**Candele:** quelle necessarie più una

Il Goblin è più lento di Mark (0,8 s per cella contro 0,6): in una mappa larga non farebbe paura. Lo si aggira in un anello e si arriva alla trappola, in una saletta fra due bracieri: candela sopra, e ci cade. La chiave sta in fondo a un vicolo di quattro celle: con lui ancora vivo non se ne esce. L'uscita è più avanti.

_Testi (ogni riga = trigger separato):_

> "Non vuole me. Vuole la mia luce." _(vedendo il Goblin)_
> "Vede solo la luce. Non guarda dove mette i piedi." _(prima della trappola)_
> **Ricordo (i bambini):** "Una candela con un nome inciso. L'ha consumata fino all'ultima lettera." _(fuori strada)_

### Livello 17 — "Il cacciatore instancabile" 🟨

ambientazione 7 · Il deposito della cera | **1 Goblin + 3 Zombie** | Meccanica: combinazione: gli Zombie occupano le vie di fuga

**Candele:** due, d'aiuto: si passa anche senza, ma di misura

Il Goblin parte alle spalle, a cinque celle. Davanti due anelli: nel primo uno Zombie, e si sceglie il lato libero; nel secondo due, opposti, e bisogna aspettare il momento col Goblin che arriva. La chiave sta in fondo a un vicolo di quattro celle: ci si entra solo con abbastanza vantaggio, o lasciandogli una candela.

_Testi (ogni riga = trigger separato):_

> "Ne ha bruciate tante, e ha ancora freddo." _(vicino all'uscita)_
> **Ricordo (i bambini):** "Mozziconi in fila, dal più lungo al più corto. Li contava per addormentarsi." _(fuori strada)_

### Livello 18 — "Una buca per due" 🟨

ambientazione 7 · Il deposito della cera | **1 Goblin + 1 Zombie + 1 Scheletro** | Meccanica: il buco resta aperto, e chi insegue ci cammina dentro

**Candele:** quelle necessarie più una

Il ponte verso i livelli del Ventre. Il Goblin parte alle spalle, uno Zombie taglia il corridoio, e si arriva a una sala con una lastra sola. La candela ci fa cadere il Goblin; il corridoio della chiave però lo tiene uno Scheletro, e distrarlo non basta a passare tranquilli. La soluzione non è scritta: mettersi in linea con lui dall'altra parte del buco. Quando vede Mark corre dritto, e ci finisce dentro.

_Testi (ogni riga = trigger separato):_

> "Non smette mai. Nemmeno io." _(all'inizio)_
> "Una lastra sola, e loro sono due." _(prima della sala)_
> "Correva verso di me. Non ha guardato per terra." _(nel corridoio dello Scheletro)_
> **Ricordo (i bambini):** "Due nomi legati con lo stesso nastrino. Sono scesi per mano." _(sopra la sala)_

### Livello 19 — "Tutti in riga" 🟨

ambientazione 8 · Il Ventre del Padre | **2 Zombie + 2 Scheletri + 1 Taurus + 1 Goblin** | Meccanica: tutti insieme, una stanza alla volta

**Candele:** una sola, d'aiuto: si passa anche senza

Stanza degli Zombie, corridoio del primo Scheletro con una nicchia a metà, strada del secondo, sala del Taurus, anello del Goblin con chiave e uscita. Il Goblin entra solo alla fine: è chiuso dietro un muro fragile, e finché non ha una strada verso Mark gira a caso; lo libera il Taurus quando Mark si fa aprire la via.

_Testi (ogni riga = trigger separato):_

> "Tutti in riga, come ci volevano." _(nella zona centrale)_
> "Nessuno di loro voleva scendere." _(passo successivo)_
> **Ricordo (il padre):** "L'elenco dei prossimi. C'è il mio nome, e l'inchiostro è vecchio di anni." _(fuori strada)_

### Livello 20 — "Il Ventre del Padre" 🟨

ambientazione 8 · Il Ventre del Padre | **mix completo** | Meccanica: massima pressione, spazi stretti

**Candele:** quelle necessarie, e basta

Zombie e Ghost, il varco dello Scheletro (prima candela), la galleria del Taurus, larga due celle, che apre il muro in fondo e libera il Goblin: lo si fa cadere nella trappola (seconda candela) o si corre. Poi il muro coi nomi di chi è arrivato fin lì, la chiave e l'uscita.

_Testi (ogni riga = trigger separato):_

> "Chi arriva fin qui lascia il nome." _(davanti al muro dei nomi)_
> "Quello di mio padre non c'è." _(passo successivo)_
> "La chiave è pesantissima." _(sulla chiave)_
> "Sa di piombo." _(passo successivo)_
> "Sono diventato quello che volevano." _(vicino all'uscita)_
> **Ricordo (il padre):** "Li ho letti tutti. Di quelli che ci mandano qui, nemmeno uno." _(in fondo al muro dei nomi)_

### Livello 21 — "Il giardino vuoto" 🟨

ambientazione «Il giardino in cenere» (`docs/AMBIENTAZIONI.md`) | **Nessun mostro** | Meccanica: finale narrativo

**Candele:** nessuna

La mappa del livello 1 al contrario, 34 celle: Mark entra dal cancello e arriva dove il padre gli aveva stretto la mano. La neve è cenere, le siepi sono bruciate. Mark esce da solo, uguale per tutti: aver trovato tutti i nastrini non cambia il finale (scelta di Francesco, 22/12/2026).

_Testi (ogni riga = trigger separato):_

> "Il nome di mio fratello è ancora qui." _(al cancello)_
> "Non è neve. È cenere." _(al centro)_
> "Qui mi aveva stretto la mano." _(dove c'era il padre)_
> "Sono un uomo. Non c'è più nessuno a cui dirlo." _(ultima cella)_
> **Ricordo (il padre):** "Una cassetta di chiavi di piombo, tutte uguali. Nessuna ha mai aperto niente." _(vicino all'ingresso)_
> **Ricordo (la madre):** "Impronte di donna fino al cancello. Vanno e tornano, vanno e tornano. Poi non tornano più." _(al centro)_
> **Ricordo (il padre):** "La giacca di mio padre. Nella tasca c'è ancora il suo nastrino azzurro." _(vicino all'uscita)_
