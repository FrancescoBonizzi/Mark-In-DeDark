# LEVEL_TASKS.md — Tracker livelli Mark In DeDark

I testi sono stati riscritti il 22/12/2026: è Mark che parla, una o due righe del riquadro, senza spiegare i tasti. Quelli
segnati **Ricordo** sono facoltativi: fuori strada, con l'oggetto Ricordo nella stessa cella.

### Livello 6 — "L'esca" ⬜

ambientazione 4 · La galleria degli antenati | **2 Zombie** | Meccanica: candela piazzata sulla trappola temporizzata = kill

**Bounding box:** 1315 righe × 3038 colonne
**Candele:** 3

Stretto corridoio con trappola temporizzata ben visibile. Gli zombie pattugliano dall'altra parte. L'unico modo per passare è piazzare una candela sulla trappola: lo zombie si ferma a distruggerla, la copertura cede e lui cade.

_Testi (ogni riga = trigger separato):_

> "Se si ferma lì sopra, il pavimento cede." _(vedendo la trappola con zombie in pattuglia)_
> "Devo dargli un motivo per fermarsi." _(stesso punto)_
> "Cercava la luce. Come me." _(dopo la prima uccisione riuscita)_

### Livello 7 — "I soldati di polvere" ⬜

ambientazione 4 · La galleria degli antenati | **1 Scheletro** | Meccanica: visuale lineare (line-of-sight)

**Bounding box:** 1316 righe × 3038 colonne
**Candele:** 4

Stanza aperta centrale per rendere evidente la visuale dello scheletro. Corridoi laterali come percorso alternativo.

_Testi (ogni riga = trigger separato):_

> "Fa la guardia a una stanza vuota." _(entrando nella stanza)_
> "Guarda solo dritto." _(vicino allo scheletro)_
> "Gli hanno insegnato così." _(passo successivo)_
> **Ricordo:** "Tacche di carbone sul muro. Qualcuno contava i giorni, poi ha smesso." _(corridoio laterale)_

### Livello 8 — "La sorveglianza" ⬜

ambientazione 4 · La galleria degli antenati | **2 Scheletri + 1 Zombie** | Meccanica: perdere la line-of-sight, LOS multipla, angoli ciechi

**Bounding box:** 1417 righe × 3240 colonne
**Candele:** 4

56 stanze con corridoi incrociati. Se lo scheletro ti vede devi uscire dalla sua linea di vista per farlo disinteressare. Angoli ciechi sfruttabili.

_Testi (ogni riga = trigger separato):_

> "Qui coprono tutti i corridoi." _(nel corridoio centrale)_
> "Quasi tutti." _(stesso punto)_
> "Se non mi vede, mi dimentica. Come mio padre." _(dopo aver rotto la linea di vista la prima volta)_

### Livello 9 — "La rabbia cieca" ⬜

ambientazione 5 · La forgia | **1 Taurus** | Meccanica: carica del Taurus, muri rompibili (lui sfonda)

**Bounding box:** 1316 righe × 2836 colonne
**Candele:** 3

Corridoio principale con muro fragile visivamente distinto. Il Taurus pattuglia dall'altra parte — la carica e lo sfondamento sono il momento didattico centrale. Il player osserva: il Taurus carica, il muro cede.

_Testi (ogni riga = trigger separato):_

> "Qualcosa respira dall'altra parte del muro." _(prima del muro fragile)_
> "Non sa fermarsi. Nessuno gliel'ha insegnato." _(dopo il muro sfondato)_
> "Tutta quella forza, e non gli è servita per uscire." _(zona sicura dopo il muro)_

### Livello 10 — "I guardiani rotti" ⬜

ambientazione 5 · La forgia | **1 Taurus + 2 Zombie** | Meccanica: attirare il Taurus per fargli sfondare un muro voluto dal player

**Bounding box:** 1417 righe × 3038 colonne
**Candele:** 3

56 stanze. Il percorso è bloccato da un muro fragile strategico: il player deve posizionarsi in modo che il Taurus carichi in quella direzione. Una trappola che cede può comparire come pericolo ambientale passivo, senza pretesa didattica (la trappola a morte istantanea piazzabile è stata tolta il 01/12/2026).

_Testi (ogni riga = trigger separato):_

> "Questo muro ha già preso dei colpi." _(vicino al muro fragile strategico)_
> "Se si arrabbia con me, lo apre lui." _(quando il player è in linea con il muro)_

### Livello 11 — "Il senso di colpa" ⬜

ambientazione 6 · Le celle del silenzio | **1 Ghost** | Meccanica: fermarsi per sopravvivere

**Bounding box:** 1315 righe × 2835 colonne
**Candele:** 3

Arena centrale ampia con corridoi di accesso stretti da 1 cella. Livello volutamente semplice — la tensione è psicologica.

_Testi (ogni riga = trigger separato):_

> "Se non mi muovo, non mi sente." _(corridoio obbligato prima della stanza del Ghost)_
> "Fermo. Fermo. Fermo." _(entrando nella stanza)_
> "Si è nascosto così bene che nessuno è più venuto a cercarlo." _(dopo il Ghost, zona sicura)_
> **Ricordo:** "Un cavallino di legno, dietro una pietra. È ancora caldo di mani." _(vicolo prima della stanza del Ghost)_

### Livello 12 — "Fermo nel caos" ⬜

ambientazione 6 · Le celle del silenzio | **1 Ghost + 2 Zombie** | Meccanica: Ghost in combinazione con pericoli che forzano il movimento

**Bounding box:** 1518 righe × 3340 colonne
**Candele:** 4

56 stanze. Gli zombie forzano il movimento, il Ghost attacca se ci si muove. La geometria deve offrire sempre almeno una finestra di immobilità.

_Testi (ogni riga = trigger separato):_

> "Se corro mi sente lui. Se sto fermo mi prendono loro." _(nella stanza centrale)_

### Livello 13 — "Il fuoco che trattiene" ⬜

ambientazione 6 · Le celle del silenzio | **2 Zombie** | Meccanica: da ripensare (titolo compreso)

**Bounding box:** 1518 righe × 3441 colonne
**Candele:** 5

67 stanze. Testi da scrivere insieme alla nuova meccanica.

### Livello 14 — "La privazione" ⬜

ambientazione 7 · Il deposito della cera | **2 Scheletri** | Meccanica: scarsità critica di risorse

**Bounding box:** 1518 righe × 3441 colonne
**Candele:** 2

67 stanze con zone buie sparse. Le ultime candele sono in posizioni scomode. Questo è anche il primo momento di vera pausa narrativa prima del tratto finale.

_Testi (ogni riga = trigger separato):_

> "L'ultima candela." _(sull'ultima candela disponibile)_
> "Devo farla bastare." _(passo successivo)_
> "Mio padre è davvero uscito di qua, o l'ha solo raccontato?" _(in una zona di pausa)_
> "Se lo sapeva, è un mostro. Se non lo sapeva, è un bugiardo." _(stesso punto)_
> **Ricordo:** "Una candela con un nome inciso. L'ha consumata fino all'ultima lettera." _(zona buia)_

### Livello 15 — "La fame di luce" ⬜

ambientazione 7 · Il deposito della cera | **1 Goblin** (da solo) | Meccanica: inseguitore onnisciente

**Bounding box:** 1620 righe × 3542 colonne
**Candele:** 2

Mappa ampia con corridoi larghi. Il Goblin è distante dallo spawn: il player ha qualche secondo di vantaggio. Conosce sempre la posizione del giocatore e lo insegue senza deviare.

_Testi (ogni riga = trigger separato):_

> "Non vuole me. Vuole la mia luce." _(vedendo il Goblin)_
> "Ovunque vada, la vede." _(qualche stanza dopo)_

### Livello 16 — "Il cacciatore instancabile" ⬜

ambientazione 7 · Il deposito della cera | **1 Goblin + 2 Zombie** | Meccanica: Goblin in combinazione

**Bounding box:** 1620 righe × 3542 colonne
**Candele:** 2

89 stanze con corridoi più stretti del livello 15. Gli zombie occupano le vie di fuga.

_Testi (ogni riga = trigger separato):_

> "Ne ha bruciate tante, e ha ancora freddo." _(vicino all'uscita)_

### Livello 17 — "Tutto insieme" ⬜

ambientazione 8 · Il Ventre del Padre | **2 Zombie + 2 Scheletri + 1 Taurus** | Meccanica: orchestrazione completa

**Bounding box:** 1821 righe × 3843 colonne
**Candele:** 4

1012 stanze. Mix completo senza Goblin — prova di maturità prima del finale.

_Testi (ogni riga = trigger separato):_

> "Tutti in riga, come ci volevano." _(nella zona centrale)_
> "Nessuno di loro voleva scendere." _(stesso punto)_

### Livello 18 — "La prova definitiva" ⬜

ambientazione 8 · Il Ventre del Padre | **2 Zombie + 2 Scheletri + 1 Taurus + 1 Goblin** | Meccanica: tutto insieme

**Bounding box:** 1822 righe × 3944 colonne
**Candele:** 3

1012 stanze con percorso ad anello — il player può sempre fuggire in avanti.

_Testi (ogni riga = trigger separato):_

> "Adesso so cos'erano, uno per uno." _(zona di ingresso, prima della mischia)_
> "Avevano tutti la mia giacca." _(stesso punto)_

### Livello 19 — "Il Ventre del Padre" ⬜

ambientazione 8 · Il Ventre del Padre | **Mix completo** | Meccanica: massima pressione, architettura claustrofobica

**Bounding box:** 1922 righe × 4044 colonne
**Candele:** 2

1012 stanze compresse, corridoi prevalentemente da 1 cella. Zone buie estese.

_Testi (ogni riga = trigger separato):_

> "La chiave è pesantissima." _(sulla chiave)_
> "Sa di piombo." _(passo successivo)_
> "Sono diventato quello che volevano." _(vicino all'uscita)_

### Livello 20 — "Il giardino vuoto" ⬜

ambientazione «Il giardino in cenere» (`docs/AMBIENTAZIONI.md`) | **Nessun mostro**: come il livello 1 | Finale narrativo

**Bounding box:** 2022 righe × 4044 colonne
**Candele:** 2

Il giardino del livello 1, devastato: la neve è cenere, le siepi bruciate, il cancello aperto. Non c'è più nessuno, nemmeno i mostri, e il contrasto con il livello 1 è anche visivo.

_Testi (ogni riga = trigger separato):_

> "Non è neve. È cenere." _(appena fuori)_
> "Il villaggio non c'è più." _(stesso punto)_
> "Ho passato l'inferno per un mondo che non esiste più." _(al centro dell'area — colpo finale)_
