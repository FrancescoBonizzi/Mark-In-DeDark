# Le ambientazioni della discesa

La guida di stile degli ambienti (fase 4 della roadmap), decisa il 01/12/2026. Come si rifà un'ambientazione, passo per
passo: `docs/PROCEDURA-AMBIENTAZIONE.md`. Parte dalla storia
(`docs/STORIA.md`): la discesa non è un giro realistico del castello, è un percorso dentro la casa del padre, e
ogni ambientazione è una tappa della prova per «diventare uomo».

- **Ogni mostro ha un'ambientazione di casa**: nasce nella tappa in cui quel modo di fallire avviene, così luogo e
  mostro si imparano insieme. Non è esclusivo: dopo continua a scendere con Mark e si mescola agli altri.
- **La trappola è la stessa ovunque**: è una botola della prova, di una pietra che non è di nessuna ambientazione.
- Le palette sono indicative: i colori veri escono dalle prime generazioni. Scendendo la luce cala e i colori
  si spengono; la forgia e il Ventre del Padre virano al rosso, quindi «cupo» sì, «freddo» non alla lettera.

| # | Ambientazione | Livelli | Mostro di casa | Materiali | Palette indicativa |
|---|---|---|---|---|---|
| 1 | Il giardino | 1 | nessuno: si impara a muoversi | neve, ghiaia, siepi di bosso, cancello di ferro battuto | `#dfe8f0` `#8fa3b8` `#2f4a3a` `#4a4f57` `#1d2a44` |
| 2 | Il cortile del castello | 2 | nessuno nuovo | neve, lastricato di pietra grigia, muretti innevati, facciata di pietra del castello, portone di legno scuro | `#dfe8f0` `#a59f8f` `#6b6a66` `#3b2a20` |
| 3 | Il corridoio dei passi | 3-6 | Zombie: obbedire | marmo a scacchiera crema e vino col solco consumato, calcare a corsi, panche e scarpe di bambino | `#beb3a5` `#510914` `#b5a48d` `#554c41` `#371415` |
| 4 | La galleria degli antenati | 7-8 | Scheletro: essere guardati | ritratti, damasco, noce, oro annerito | `#7a6a3a` `#4a1f26` `#4c4e55` `#1e1b1f` |
| 5 | La forgia | 9-10 | Taurus: la rabbia | lastre di ferro, terra nera di carbone, mattoni anneriti, refrattario chiaro, armature e ceppi da bambino | `#6a5a52` `#5a2a22` `#433c3b` `#7d6f52` `#19181a` |
| 6 | Le celle del silenzio | 11-13 | Ghost: la paura | pietra umida, porte basse, graffi per contare i giorni | `#b9c2bd` `#4f6466` `#2b3d3f` `#121617` |
| 7 | Il deposito della cera | 14-18 | Goblin: l'avidità di luce | cera colata, mozziconi a migliaia, candelabri vuoti | `#9c8a5e` `#5e5240` `#2a2621` `#141210` |
| 8 | Il Ventre del Padre | 19-20 | tutti, nessuno nuovo | pietra che sembra carne, archi come costole, piombo | `#5b5f66` `#3a1416` `#1c0d0e` `#0b0909` |
| 9 | Il giardino cresciuto | 21 | nessuno: è come il livello 1 | erba alta e fiori, siepi non più tagliate, terra battuta, ferro arrugginito | `#5f8f2e` `#2f5a3a` `#c98a4a` `#8a4a2a` |

## L'idea di ogni ambientazione

Le frasi qui sotto sono materiale da tenere: si piazzano nei livelli (testi, decal, dettagli degli asset).

1. **Il giardino.** Nella neve solo impronte di bambini che entrano, nessuna che esce. Il padre resta fuori dal
   cancello.
2. **Il cortile del castello.** Ancora fuori, nella neve, ma la pietra prende il posto delle siepi: è il passaggio
   fra il giardino e il castello. Sulla facciata, attorno al portone, maschere da uomo adulto: baffi, mascella dura.
   Qui si lascia la faccia da bambino. Il livello 2 ha già «prima di rimettersi la maschera da uomo?».
3. **Il corridoio dei passi.** Il pavimento è scavato in un solco solo, percorso da generazioni; fuori dal solco
   la pietra è intatta. Gli automi camminano per dovere: «Nessuno di loro ha mai trovato la strada fuori perché
   nessuno ha mai osato guardare altrove».
4. **La galleria degli antenati.** I ritratti dei padri hanno tutti la stessa faccia, e gli occhi bucati:
   dietro, qualcuno guarda. Lo sguardo è la meccanica dello Scheletro, che vede solo dritto.
5. **La forgia.** I muri fragili sono «muri di carta»: mattoni con incisa una parola sola dei padri, «ZITTO»,
   «TACI». Il Taurus li sfonda: la forza che gli hanno insegnato distrugge proprio quelle parole.
6. **Le celle del silenzio.** Qui si chiudeva chi piangeva: le lacrime sono diventate sale sui muri e pozzanghere, e
   nell'acqua si vede chi c'era. Il Ghost è chi si è nascosto immobile così a lungo da diventare aria.
7. **Il deposito della cera.** Le candele di tutti i bambini scesi prima: la cera ha sepolto i pavimenti, e quelle spente
   troppo presto si riaccendono quando passa Mark. La luce è la più scarsa del gioco: il livello 14 si chiama già «La privazione».
8. **Il Ventre del Padre.** Il castello è vivo e ha un cuore: la chiave. Le vene battono verso di lei, e muri e
   colonne hanno dentro i bambini murati, che si svegliano quando passa Mark.
9. **Il giardino cresciuto.** Il giardino del livello 1, di giorno, dopo tantissimo tempo: ci è cresciuto sopra tutto.
   Non c'è più nessuno, nemmeno i mostri. È il livello più bello e il più triste.

## Regole comuni a tutte le ambientazioni

- **Cambia il materiale, non il segnale.** Un muro fragile o un'uscita si riconoscono in ogni ambientazione dalla stessa sagoma e dallo stesso segno. Il segno del muro fragile è la luce rossa che esce dalle sue crepe: i mattoni dentro sono ancora roventi (`WallBreakable`, la mette il gioco da sé). Nessun altro muro fa luce così, e non ha la crepa a stella, che è della trappola. Sfondato, crolla per tutta la sua larghezza e lascia i mattoni accesi a terra. Se il giocatore deve imparare di nuovo cosa è pericoloso a ogni ambientazione, la varietà diventa ingiusta.
- **La trappola è un oggetto solo, uguale in tutte le ambientazioni** (scelta di Francesco, 21/12/2026), come catene e lucchetto: uccide, e il giocatore la impara una volta sola. È una lastra di granito grigio sprofondata nel pavimento, con il bordo chiaro scheggiato e una crepa nera a stella; cede dopo che ci si ferma sopra e lascia un pozzo dello stesso granito (`Grounds/trap/`, `Grounds/trapHole/`). Si disegna solo dal bordo in dentro: attorno si vede il pavimento dell'ambientazione. Dalle crepe sale un chiarore pallido (`TimedBreakableTrap`), così si riconosce da qualche passo anche al buio, e del buco si vede il bordo. Un pavimento nuovo si prova con la trappola sopra, alla luce della candela: se non stacca, cambia il pavimento. Il buco come trappola a sé, piazzabile dall'editor, è tolto (01/12/2026): nessun livello lo usava.
- **Per ambientazione: 6 muri speciali, in un'unica lista dell'editor.** Ognuno è un muro intero col suo disegno: di solito uno bucato per vedere oltre, uno con l'elemento firma, gli altri con le idee più forti della scheda (ritratti, scritte, crepe). Le macchie di sangue a terra restano a parte. Aggiungerne uno dopo costa una generazione.
- **Il sentiero è un elemento solo**: chi disegna il livello dipinge le celle di sentiero e il gioco sceglie il pezzo guardando le vicine (dritto, curva, T, incrocio, terminale). Ogni ambientazione disegna solo il materiale del suo sentiero: la siepe e la ghiaia del giardino, il solco del corridoio dei passi. Il Ventre non ha sentiero: ha le vene.
- **Ingresso e uscita sono la costante del gioco**: ogni ambientazione li ridisegna nella sua materia, ma tutti hanno gli stessi pezzi e gli stessi momenti. Il cancello d'ingresso aperto e chiuso, che si richiude alle spalle di Mark girando sui cardini (`IngressoChiusura/`); il portone d'uscita chiuso, aperto e i fotogrammi in cui si apre (`UscitaApertura/`: aprirsi di scatto stonava), fatti a codice dai pezzi fermi (`porta-animata`) o, per il cancello fra le siepi, da Retro Diffusion; le due lanterne ai lati, al minimo (una luce flebile, perché le catene si intravedano al buio) e accese. Catene e lucchetto sopra l'uscita sono uguali in tutte le ambientazioni (`Effects/Catene/`, con la caduta, ed `Effects/Lucchetto/`), così si riconoscono come elemento di gioco: ruggine a maglie grosse e ottone, che staccano da qualunque portone. Presa la chiave, la telecamera va al portone e si accendono le lanterne; arrivato Mark, le catene cadono mentre il lucchetto svanisce (un'animazione del lucchetto non si vedeva: Mark gli sta davanti), poi il portone si apre.
- **La massa è la cima del muro che le sta davanti.** Il vuoto che tocca una stanza mostra, per una cella, la cima dei muri vista dall'alto, poi sfuma nel nero (nel giardino cresciuto no: è giorno, e le chiome riempiono lo schermo). Ogni ambientazione ha la massa del suo muro normale (`Massa/`) e una per ogni altro materiale dei suoi muri (`Massa/<materiale>/`), con la tabella di quali muri sono di quel materiale (`MATERIALE_DEI_MURI` in `LevelConfig.ts`): così nessun livello, comunque disegnato, mette siepe dietro una facciata di pietra. Nel giardino: siepe dietro le siepi. Nel cortile: la cima dei muretti innevati dietro i muri, la cima delle mura (camminamento innevato e merli) dietro la facciata del castello e il portone.
- **La luce rispetta la forma e il materiale.** Ogni muro e oggetto dell'ambientazione ha la normal strutturale (la cima e la neve guardano il cielo, la faccia guarda chi gioca: una candela dietro un muro non ne illumina la faccia) e il lucido del suo materiale (l'ottone brilla molto, ferro, ruggine e neve un po', la pietra appena, le foglie quasi niente). I muri a mattoni o a conci hanno i bordi dei blocchi smussati verso le fughe: senza, una facciata è un piano unico e sembra dipinta. Le fa `pulisci-immagini.py luce`, con una riga per pezzo che dice dove finisce la cima e di che materiale è ciò che il colore non distingue.
- **Restano comuni** candele e pacchi di candele, chiave, sangue e alone: sono la lingua del giocatore, e la candela è quella di Mark.
- **Si disegna solo ciò che i livelli dell'ambientazione usano.** L'editor blocca i pulsanti dei pezzi che l'ambientazione non ha (muri speciali, fragile, sentiero, lucina, ostacoli, arredi a muro), così un livello non può chiedere un pezzo che non esiste; per usarne uno nuovo, prima lo si disegna. Chi disegna un livello sceglie fra gli elementi dell'ambientazione, mai fra quelli di un'altra.
- **I muri speciali bucati tornano in ogni ambientazione:** finestre, grate, varchi che lasciano vedere dall'altra parte, con la luce e i mostri oltre. Ogni ambientazione ha i suoi (sotto, alla voce «Muri speciali»). Fanno eccezione la forgia, chiusa (la luce che esce dai muri lì è solo quella dei muri fragili), e il deposito della cera, dove ogni muro è uno scaffale pieno.
- **Ostacoli e bracieri sono dell'ambientazione**; ci sono anche gli **arredi a muro** (due): appoggiati al muro sopra la cella, alti quanto il muro, ci si passa davanti, e si piazzano solo sotto un muro. Un ostacolo chiude la sua cella ai passi e ai percorsi dei mostri, ma non è un muro: non gli nascono pilastri attorno.
- **Gli addobbi si attraversano.** Un oggetto isolato che ferma i passi non si capisce (le incudini della forgia): ciò che arreda sta per terra e ci si cammina sopra, o contro il muro e ci si passa davanti. Dove il livello deve chiudere una cella, la chiude un blocco di muro. Fanno eccezione le colonne del Ventre, alte e larghe quanto un muro: si capisce da lontano che non ci si passa. Le voci «Ostacoli» delle schede ancora da fare si leggono così: idee per oggetti a terra e arredi.
- **Ogni addobbo racconta la critica della sua ambientazione**, e si capisce senza spiegazioni. Un oggetto generico del mestiere (sacco, rastrelliera, statua) non basta; quelli dell'addestramento sono a misura di bambino, e la misura da sola non si legge: serve accanto una cosa da bambino (l'orso nei ceppi) o la figura intera (elmo, corazza, stivali).
- **Le scritte sui muri sono incise a mano**: storte, irregolari, una parola corta. Le disegna il modello; un carattere tipografico a codice sembra stampato.
- **Pavimento e muro sono di materiali e tinte diversi**, o al buio si confondono. Il materiale firma dell'ambientazione torna in tutti e due, ma come inserto (le fasce di ferro fra i mattoni, i mattoni dove manca una lastra).
- **Il rosso acceso è del muro fragile**: fiamme e luci dell'ambientazione restano su arancio, giallo o freddo.
- **Una fiamma nuda si muove**: fotogrammi veri e faville. Una candela o una luce dietro un vetro può tenere fermo il disegno.
- **La luce si muove come l'oggetto che la fa** (Francesco: «ballerina»): trema e balla la fiamma, gira la lanterna che gira, e con
  lei le ombre. Quanto, per ogni ambientazione, sta in `src/lighting/lampLight.ts`.
- **Una fiamma fa luce del suo colore**, sui muri e a terra: una luce bianca accanto a un fuoco arancione sembra un faretto.
- **Un pavimento lucido specchia** chi ci sta sopra (atrio, forgia, deposito della cera): lo accende `floorPolish` in
  `src/grid/LevelCustomization.ts`, e dove la pietra è lucida lo dice la sua `_spec`.
- **Le cime dei muri sono tutte la stessa pietra della massa**, coi bordi che combaciano: una fascia nera o un cambio di tinta fra
  cima, pilastro e massa si vede appena passa una luce.

## La critica

La discesa racconta in tre tempi la mascolinità che i padri impongono: prima la promessa, poi l'addestramento, infine il conto. Il conto è per i maschi stessi: la cosa non sta in piedi nemmeno per loro e porta a solitudine, isolamento, suicidio.

1. **La promessa** (giardino, cortile, corridoio): diventerai un uomo vero. Maschere, baffi, regole, obbedienza.
2. **L'addestramento** (galleria, forgia): i modelli da imitare e la forza da costruire. Ritratti, trofei, armi, muscoli, le frasi contro le emozioni. Le donne sono cancellate.
3. **Il conto** (celle, deposito, Ventre, giardino cresciuto): chi non piange resta solo, chi si isola si spegne, e alla fine non resta nessuno.

Le donne, bersaglio principale della manosfera, ci sono per assenza: tolte, cancellate, tenute lontane. Il suicidio si evoca e non si mostra mai: niente metodi, solo la metafora delle candele spente.

## Le schede

### 1 · Il giardino (livello 1 · nessun mostro)

**Elemento firma.** Nella neve, solo impronte di bambini che entrano. Le impronte grandi del padre arrivano al cancello e tornano indietro.

**La critica.** Le impronte della madre si fermano molto prima del cancello, più indietro di quelle del padre: lei è stata tenuta lontana.

- **Pavimento**: neve battuta, sentieri di ghiaia, aiuole sepolte
- **Muri**: siepi di bosso potate squadrate: il giardino è un labirinto
- **Pilastri**: statue di pietra coperte di neve, colonnine con vasi
- **Muri speciali**: cancellata di ferro fra due siepi, arco di rami, siepe con un varco da cui si vede il castello illuminato, quando un livello li usa. La facciata del castello disegnata finora fra gli speciali del giardino (finestra con la grata, edera, neve al piede) la usava solo il livello 2: è del cortile
- **Muro fragile**: siepe secca di rami intrecciati
- **Ingresso e uscita**: cancelletti di ferro battuto; ingresso dal cancello principale; uscita dal cancello di ferro battuto fra due pilastri di pietra che dà sul cortile, con le sue lanterne (il portone di pietra del castello è del cortile)
- **Ostacoli**: panchine innevate, fontana gelata, carriola abbandonata
- **Bracieri**: lanterne da giardino su palo
- **Decal**: impronte di bambini, foglie secche, rose morte nella neve

### 2 · Il cortile del castello (livello 2 · nessun mostro nuovo)

Deciso il 02/12/2026: il livello 1 è il giardino, il livello 2 il cortile da cui si entra nel castello, dal livello 3 si è dentro. Un misto fra il giardino e l'ingresso del castello: ancora all'aperto, con neve, luna e nevicata come il livello 1, ma di pietra.

**Elemento firma.** Sulla facciata, attorno al portone d'uscita, maschere da uomo adulto con baffi e mascella dura. Sotto ognuna, un gancio vuoto: qui si lascia la faccia da bambino, davanti alla porta da cui si entra nel castello. Sui muri normali non ci sono: ripetute dappertutto stancano e perdono forza.

**La critica.** Lo stemma della casata è un paio di baffi: l'eredità dei padri è un'apparenza. Sopra il portone: «Qui si entra bambini, si esce uomini». Non è disegnata (a questa grana le lettere non stanno sul portone): la legge Mark, come testo del livello davanti all'uscita. Le maschere hanno tutte i baffi.

- **Pavimento**: la neve del giardino, posata piatta sul lastricato del cortile: è la stessa nevicata, cambia ciò che sta sotto. I cumuli stanno ai piedi dei muri, non nel pavimento (in una cella che si ripete diventerebbero pois); le lastre che affiorano dalla neve sono state provate e scartate, si leggevano come pietrisco sparso
- **Sentiero**: il lastricato spalato di una piazza: lastre di pietra grigia quasi quadrate in griglia (i ciottoli irregolari si leggevano come sassi nella neve), largo due terzi di cella, fra due bordi di neve, con chiazze di neve lasciate qua e là dalla spalatura
- **Muri**: muretti e mura di pietra grigia del cortile, con la neve in cima
- **Pilastri**: pilastri di pietra con la neve in cima
- **Muri speciali**: la facciata del castello attorno al portone d'uscita: 2 maschera coi baffi e il gancio vuoto sotto (accanto al portone), 3 lo stemma di famiglia: due baffi d'oro su uno scudo rosso sangue (una figura sola e grande, l'unica che a questa grana si legge; lo stemma scolpito grigio su grigio non si leggeva), 4 finestra con la grata. L'edera e la pietra con la neve al piede (5 e 6) sono state tolte perché nessun livello le usava: si ridisegnano quando un livello le chiede
- **Muro fragile**: un muretto di pietre a secco, crollato a metà
- **Ingresso e uscita**: l'ingresso è lo stesso cancello fra i pilastri da cui il livello 1 esce, visto dal cortile, che si richiude alle spalle di Mark; l'uscita è il portone del castello, legno massiccio col battente di ferro, fra stipiti di pietra scolpita
- **Ostacoli**: carri e botti innevati, un abbeveratoio gelato
- **Bracieri**: lanterne di ferro appese ai muri
- **Decal**: impronte di bambini che vanno tutte verso il portone, tracce di ruote nella neve

### 3 · Il corridoio dei passi (livelli 3-6 · Zombie)

**Elemento firma.** Il pavimento è scavato in un solco solo, percorso da generazioni; fuori dal solco la pietra è intatta. Lungo i muri, scarpe di bambino allineate.

**La critica.** Le regole incise lungo il solco: «Non voltarti», «Non chiedere», «Non farti comandare da una donna». Obbedire è il primo addestramento.

È l'atrio del castello: il pavimento è bello e lucido, e il solco è l'unica cosa consumata (Francesco, 17/12/2026).

- **Pavimento**: marmo lucido a scacchiera crema e vino; il solco è il marmo stesso consumato dai passi, opaco e
  velato di polvere (`pulisci-immagini.py marmo` e `solco`, a codice), e lo dipinge chi fa il livello col sentiero
- **Muri**: calcare a corsi irregolari, con uno zoccolo basso di marmo rosso levanto, diverso dal pavimento
  (`muri-atrio … calcare zoccolo`); la massa è la cima dei muri vista dall'alto, le stesse pietre di coronamento
- **Pilastri**: gli stessi corsi del muro, un blocco per corso
- **Muri speciali**, tutti interi: feritoia, grata, la nicchia con due paia di scarpe di bambino, la lapide «NON
  VOLTARTI», le crepe, l'arazzo
- **Muro fragile**: non ancora disegnato, i livelli 3-6 non lo usano
- **Ingresso e uscita**: il portone del cortile visto da dentro; l'uscita di rovere scuro a pannelli, con due lampade a
  olio di bronzo
- **Ostacoli**: nessuno. Arredi a muro: una panca di quercia col dorso alto (1) e una scarpiera di quercia alta quanto
  il muro, a caselle, con un paio di scarpe di bambino grandi per casella (2); passabile: un mucchio di scarpe di bambino
- **Bracieri**: lampade a olio a stelo di bronzo scuro, col camino di vetro
- **Decal**: impronte di scarpe sovrapposte nel solco, regole incise («cammina», «non voltarti»): da fare

### 4 · La galleria degli antenati (livelli 7-8 · Scheletro)

**Elemento firma.** I ritratti dei padri hanno tutti la stessa faccia, e gli occhi bucati: dietro, qualcuno guarda.

**La critica.** Le donne sono cancellate: i ritratti di madri e mogli hanno il volto raschiato, o sono girati contro il muro, e nell'albero di famiglia restano solo uomini. Alcune cornici dei padri hanno un drappo nero e date troppo vicine fra loro.

- **Pavimento**: parquet di rovere color miele a spina di pesce, coi listelli dritti: in diagonale le fughe si vedevano a puntini
- **Muri**: damasco bordeaux con lo zoccolo di noce, cima e massa di assi di noce. Niente pietra né mattoni in tutta la
  galleria (scelta di Francesco): ogni pezzo è disegnato sul damasco
- **Pilastri**: lesene di noce col capitello dorato. Un'armatura a ogni angolo si scambierebbe per un mostro
- **Muri speciali**: 1 il ritratto marcio, bucato dove c'era la faccia: al buio non si vede, e quando qualcuno passa dietro
  con una luce si accendono i buchi (idea di Francesco; vuoto del tutto, il parquet dietro sembrava dipinto); 2 il ritratto
  di donna col volto raschiato; 3 il padre coi baffi e gli occhi bucati, il più ripetuto; 4 il ritratto col drappo nero
- **Muro fragile**: il pannello dietro un ritratto caduto
- **Ingresso e uscita**: a due battenti: di noce l'ingresso, d'ebano in una cornice d'oro l'uscita, dove le catene si
  leggono. Ai lati, bracci di bronzo con una candela scoperta
- **Ostacoli** (nessuno nei livelli 7-8, non disegnati): busti di marmo, vetrine di trofei (coppe, medaglie, teste di cervo), poltrone coperte
- **Bracieri**: candelabri di bronzo a tre candele
- **Decal**: tappezzeria macchiata o strappata, ritratti caduti

### 5 · La forgia (livelli 9-10 · Taurus)

**Elemento firma.** I muri fragili sono «muri di carta»: mattoni con incisa una parola sola dei padri, «ZITTO», «TACI». Il Taurus li sfonda, e Mark le legge prima che cadano.

**La critica.** Qui si forgiano gli uomini, da piccoli: corazze coi muscoli già sbalzati nella misura di un bambino, armature minuscole coi baffi, ceppi con dentro un orso di pezza; sui muri fragili «ZITTO» e «TACI». Il Taurus è dove porta tutto questo: forza senza direzione.

- **Pavimento**: lastre di ferro chiodate di misure diverse, posate su terra battuta nera, con pezzi di carbone e scaglie di
  ferro; dove una lastra manca, mattoni refrattari chiari da focolare. Niente mattoni rossi a terra: col rosso anche lì,
  pavimento e muro si confondevano (scelta di Francesco)
- **Muri**: mattoni rosso scuro anneriti dal fumo, con una fascia di ferro chiodata in alto e uno zoccolo basso di lamiere;
  cima e massa di lastre di ferro
- **Pilastri**: colonne squadrate di ferro battuto
- **Muri speciali**, tutti chiusi (Francesco: qui va bene che non passi luce): 1 gli attrezzi del fabbro appesi a una sbarra; 2 il
  focolare spento, con la cenere; 3 tre maschere di ferro uguali, coi baffi; 4 la corazza coi muscoli di un uomo e, accanto,
  la stessa nella misura di un bambino
- **Muro fragile**: mattoni accesi e una parola sola, corta e in maiuscolo, larga quasi quanto il muro: a questa grana una
  frase non si legge. Sono due pezzi dell'editor, Fragile («ZITTO») e Fragile 2 («TACI»). Le lettere le disegna il
  modello, storte come da uno scalpello inesperto (quelle a codice erano troppo regolari); il codice le tiene chiare come
  brace su intonaco annerito, perché nella luce rossa del muro le lettere scure non si leggevano
- **Ingresso e uscita**: saracinesche che salgono e scendono dietro l'arco: a sbarre l'ingresso, di lastre quasi nere l'uscita,
  dove le catene si leggono. Ai lati, coppe di ferro con la fiamma scoperta
- **Ostacoli**: nessuno, un'incudine che ferma i passi non si capiva. Arredi a muro: il banco del fabbro (1) e tre armature
  complete da bambino, con l'elmo coi baffi (2). Sono larghi quanto la cella: vanno al centro di una parete, mai accanto a
  un muro perpendicolare o a un pilastro, che coprirebbero. Passabile: una catena coi ceppi, in due varianti che il gioco sceglie dalla
  posizione, attorno a un orso di pezza o alla caviglia di uno scarponcino rosso
- **Bracieri**: cesti di ferro pieni di brace, con la fiamma arancio e gialla: il rosso è del muro fragile. La fiamma è nuda,
  quindi si muove davvero (8 fotogrammi di Retro Diffusion), la sua luce trema e ne salgono faville. Il calore fa ondeggiare muro e pavimento
  dietro il fuoco
- **Decal**: bruciature di scintille, segni di trascinamento, impronte di zoccoli: da fare

### 6 · Le celle del silenzio (livelli 11-13 · Ghost)

**Elemento firma.** L'acqua ricorda. Qui si chiudeva chi piangeva: le lacrime sono diventate sale sui muri e pozzanghere a terra, e nelle pozzanghere si vede chi c'era. Nella stanza la gabbia ha dentro un orso e il lettino è vuoto; nell'acqua c'è il bambino. Il Ghost, riflesso, è il bambino che era.

**La critica.** Una prigione per bambini, chiusi in un'idea di uomo che non è la loro: sbarre e nicchie hanno la sagoma di un uomo grande coi baffi, e il bambino dentro è sempre troppo piccolo. Ogni cella è per uno solo. Triste e quieta, mai cruda.

- **Pavimento**: lastroni di pietra chiara e sporca, consumati, su terra battuta con le croste di sale; in alcuni uno scolo con la
  grata, in altri le tacche dei giorni. Chiaro e senza colore perché il muro è verde e blu
- **Pozzanghere** (`Pozzanghere/`): le mette il gioco, una sotto ogni pezzo che nell'acqua si vede diverso e altre a caso.
  Specchiano muri, luci e personaggi; ci cadono gocce, col loro suono, e i passi fanno cerchi e schizzano
- **Nebbia**: bassa, sul pavimento, prende la luce che c'è; si apre dove passa Mark e si richiude dietro di lui
- **Muri**: pietre grezze bagnate, verde-blu, con colature di sale bianco e il sale ammucchiato al piede; cima e massa di
  lastre di ardesia, la stessa per tutti e due
- **Pilastri**: le stesse pietre bagnate
- **Muri speciali**: 1 la nicchia a forma di uomo, con due stivaletti dove nell'acqua siede il bambino; 2 il disegno a gesso di un
  bambino per mano a un uomo, con la faccia dell'uomo scarabocchiata; 3 la finestra con le sbarre, a cui nell'acqua si
  aggrappano due manine; 4 il metro coi baffi in cima e le tacche tutte alla stessa altezza; 5 i giorni contati, con due
  manine di sale
- **Muro fragile**: non disegnato, i livelli 11-13 non lo usano
- **Ingresso e uscita**: saracinesche, come nella forgia, nella pietra bagnata. Ai lati dell'uscita due lanterne delle stelle
- **Ostacoli**: nessuno. Arredi a muro: la gabbia a forma di uomo coi baffi (1) e il lettino incatenato (2), tutti e due col bambino
  solo nell'acqua. Passabili: barchette fatte con le lettere mai spedite, l'orso con la bocca cucita, la bambola di pezza
  che qualcuno aveva nascosto sotto le pietre
- **Lucine**: nessun braciere. La lanterna delle stelle, la lucina da notte di un bambino: latta bucata a stelle e luna che
  gira e proietta stelle fredde, indaco, sul muro e sul pavimento. È l'unica ambientazione in cui la luce non è calda

### 7 · Il deposito della cera (livelli 14-18 · Goblin)

**Elemento firma.** Le candele di tutti i bambini scesi prima, sugli scaffali. Quelle alte, spente troppo presto, si riaccendono quando
Mark passa e si spengono dietro di lui. La cera ha sepolto i pavimenti.

**La critica.** Ogni candela è di un bambino, e aveva il suo nome inciso. Molte non si sono consumate: qualcuno le ha spente. È la metafora del suicidio, l'unica che il gioco usa.

- **Si riaccendono**: bastava che passasse qualcuno, e ognuna prende con un soffio. Si spengono con un filo di fumo; i mozziconi, arrivati in fondo, restano
  spenti. Fanno poca luce, non attirano i mostri, e accanto al Goblin si spengono. Il gioco non lo spiega mai
- **Pavimento**: cera colata a strati, calda, con qualche mozzicone affogato; in due varianti riaffiora la pietra
- **Muri**: scaffali di legno su due ripiani, carichi di candele e di cera che cola; cima e massa di lastre annerite dal fumo
- **Pilastri**: pietra annerita dal fumo, con la cera che ci cola sopra
- **Muri speciali**: 1 la nicchia di una candela sola; 3 due candele, una intera col nome inciso e un mozzicone a cui resta
  l'ultima lettera; 4 i candelieri dei padri, coi baffi d'ottone e le candele nuove, mai accese; 5 lo spegnitoio di ferro che cala
  su una candela piccola; 6 due candele legate con lo spago, fuse in un piede solo. Il 2 non è disegnato, i livelli 14-18 non
  lo usano, e nessuno è bucato
- **Muro fragile**: non disegnato, i livelli 14-18 non lo usano
- **Ingresso e uscita**: porte di legno incrostate di cera, con una candela su un braccio di ferro a ogni lato dell'uscita
- **Ostacoli**: nessuno. Arredi a muro: il calderone per fondere (1) e gli stampi da candele (2). Passabili: la cesta di
  mozziconi (1), la torta con le candeline (2), la scarpa affogata nella cera (3)
- **Bracieri**: un ceppo di candele fuse insieme, che arde basso

### 8 · Il Ventre del Padre (livelli 19-20 · tutti i mostri)

**Elemento firma.** La pietra è diventata carne, e il castello la tiene in vita coi bambini che ha murato. Le vene di piombo a terra e
nei muri battono come un cuore, e il battito corre verso la chiave: seguendole ci si arriva, anche attraverso il muro fragile. Il gioco
non lo dice mai. Nei muri e nelle colonne ci sono i bambini: dormono, e quando Mark gli passa accanto si svegliano, si scaldano da
dentro e tendono le mani. Da soli si riaddormentano. Dove lui cammina, da sotto il pavimento premono mani e volti.

**La critica.** Ciò che il padre chiama forza vive di chi ha tenuto dentro: ogni bambino è murato da solo, e basta che qualcuno passi
perché si svegli. Della sedia del padre resta la poltrona, rovesciata e presa dalle vene.

Macabro sì, cruento no: i bambini sono di pietra, vestiti e interi. Niente sangue né ferite.

- **Pavimento**: fibre di carne di pietra, un disegno solo di 4×4 celle. Le vene, le mani e i volti sotto la pelle li disegna il gioco
- **Muri**: costole d'osso vecchio fra le fibre, e in due varianti le vene di piombo, che si accendono col battito
- **Pilastri**: un osso
- **Muri speciali**: tre bambini. 1 quello che preme da sotto la membrana, 3 quello fuso nella parete, 5 quello in controluce dentro una
  vescica d'ambra. Il 2, il 4 e il 6 non sono disegnati, i livelli 19-20 non li usano, e nessuno è bucato
- **Muro fragile**: una cicatrice di pelle morta, chiusa male, in piastre grigie
- **Ingresso e uscita**: due costole ad arco, come una gola. L'ingresso si richiude come una cassa toracica; l'uscita ha i battenti di
  piombo, e a ogni lato un braccio di bambino che regge un mozzicone di candela
- **Ostacoli**: le colonne, coi tre bambini dei muri. Passabili: la poltrona del padre (1), i soldatini di piombo fusi insieme, con uno solo
  ancora in piedi (2 e 3)
- **Bracieri**: tre braccia di bambino intrecciate, che reggono il fuoco
- **Suoni**: il cuore si sente ovunque, dal lato della chiave, più forte vicino a lei

### 9 · Il giardino cresciuto (livello 21 · nessun mostro)

**Elemento firma.** Il giardino del livello 1, stessa pianta e stessi due cancelli, dopo che nessuno se n'è più occupato. È l'unico livello
di giorno. Il tempo passato si capisce guardando e non si dice mai in anni.

**La critica.** Il premio non è servito a nessuno: Mark è diventato quello che volevano, e chi lo voleva non c'è più. Ciò che i padri
tenevano tagliato è cresciuto lo stesso, ed è più bello.

- **Luce**: il sole, uguale ovunque, più l'azzurro del cielo. **Niente ombre** (scelta di Francesco: sull'erba mossa dal vento sfarfallavano).
  La candela di Mark ha la fiamma ma non illumina
- **Colori**: ogni piano ha i suoi, come nell'aria vera: le chiome attorno, lontane, sono sbiadite, fredde e quasi senza contrasto; le siepi
  accanto a Mark sono piene, scure e calde; il prato sta in mezzo. Al contrario sembravano le siepi in fondo. L'azzurro è solo dei nastrini
  e l'ottone solo della chiave: con la stessa forza ovunque i nastrini sparivano
- **Pavimento**: prato alto, un disegno solo di 4×4 celle
- **Sentiero**: il solco di terra che la madre ha scavato andando e tornando, posato trasparente sul prato
- **Muri**: siepi cresciute, alcune in fiore; attorno, le chiome continuano fin oltre lo schermo, senza nero
- **Muri speciali, muro fragile, bracieri**: non disegnati, il livello 21 non li usa
- **Ingresso e uscita**: i due cancelli del livello 1 arrugginiti e presi dai rovi, fra i pilastri di pietra e sotto l'arco di rose
- **Arredi e oggetti**: il cavallino a dondolo con un albero cresciuto dentro; la giacca del padre sotto il muschio (1) e la cassetta delle
  chiavi (2), accanto ai loro nastrini
- **Vita**: ciuffi d'erba e fiori che ondeggiano e si scostano al passaggio, farfalle che scappano, soffioni che si sfanno. All'inizio un
  abbaglio bianco: si esce dal buio di venti livelli
- **La candela**: dove la siepe si apre Mark la posa a terra accesa, e da lì cammina a mani vuote
- **Suoni**: vento nell'erba e uccelli lontani, molto piano sotto il pianoforte: è l'unico livello con un'aria di fondo
