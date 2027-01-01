# Mark in DeDark

**Uno stealth dall'alto, al buio, con una sola candela in mano.**

### [▶ Gioca ora sul web](https://imaginesoftware.it/mark-play/)

Gratis, nel browser, da un computer con la tastiera e l'ultima versione di Chrome o di Safari. Nessuna installazione, nessuna pubblicità, nessun tracciamento.

![Mark con la candela in mano fra gli scaffali di candele, mentre due Zombie pattugliano i corridoi attorno](docs/screenshots/mark-in-dedark-game-screenshot-1.jpg)

_Mio padre mi ha stretto la mano troppo forte... come al solito._

Mark è un bambino mandato giù, da solo, per una prova di coraggio: scendere fino in fondo al castello e uscirne uomo. Prima di lui ne sono scesi altri, e non sono tornati. La discesa dura **21 livelli**, dal giardino innevato al Ventre del Padre, e ogni luogo ha i suoi materiali e la sua luce. Dentro il castello, quasi ogni luogo ha anche il suo mostro.

![Il menu di Mark in DeDark: Mark di spalle davanti al portone socchiuso del castello](docs/screenshots/mark-in-dedark-menu.jpg)

## Come si gioca

In ogni livello trovi la chiave e raggiungi l'uscita senza farti prendere.

- **La candela che hai in mano** non si spegne mai, e illumina solo ciò che ti sta attorno.
- **Le candele che raccogli** si posano a terra come esca, per attirare, distrarre o bloccare i mostri. Sono contate, e ogni livello parte senza.
- **Le lastre crepate** reggono chi ci passa e cedono sotto chi si ferma. Vale per te, ma anche per quasi tutti i mostri.
- **I nastrini azzurri**, fuori strada, sono ricordi lasciati da chi è sceso prima: raccontano ciò che la strada non dice.

| Tasto | Cosa fa |
| --- | --- |
| Frecce | muovi Mark |
| Spazio | posa una candela, o riprende quella su cui sta Mark se nessun mostro l'ha vista |
| R (tenuto premuto) | ricomincia il livello |
| T | apre il diario |
| Esc | mette in pausa |

## I mostri

Ogni mostro ha un suo modo di cacciare e un suo punto debole.

- **Zombie**: va avanti e indietro senza mai deviare, se non per una candela. Basta studiarne il ritmo.
- **Scheletro**: vede solo dritto davanti a sé. Se ti scopre ti insegue, più veloce di te, finché non giri un angolo.
- **Taurus**: carica in linea retta e non sa fermarsi. Sfonda i muri fragili, e a volte serve proprio quello.
- **Ghost**: attraversa i muri e prende solo chi si muove. Resta immobile e tornerà al suo giro.
- **Goblin**: sa sempre dove sei e non smette di inseguirti, ma davanti a una candela si distrae.

![Uno Zombie e un Ghost nel Ventre del Padre, ognuno con la propria luce colorata](docs/screenshots/mark-in-dedark-monsters.jpg)

## Dietro le quinte: un 2D che finge il 3D

L'immagine nasce da tre strati: il pavimento, una _lightmap_ di sole ombre, gli oggetti (muri, pilastri, personaggi). Pavimento e oggetti sono illuminati con il **normal mapping**, così sprite piatti sembrano scolpiti dalla luce. Le **ombre morbide** sono calcolate in tempo reale, con un sistema che deriva dalla libreria [Penumbra](https://github.com/discosultan/penumbra), riscritta per TypeScript e PixiJS. Sopra lavorano altri shader: pavimenti lucidi e pozzanghere che specchiano, fumo e polvere attorno alle fiamme, nebbia, aria che trema sui bracieri.

Il funzionamento completo è in [`docs/rendering/RENDERING_PIPELINE_PIXIJS.md`](docs/rendering/RENDERING_PIPELINE_PIXIJS.md).

![Mark accanto a una lastra crepata: la fiamma e i candelabri si specchiano nel pavimento lucido](docs/screenshots/mark-in-dedark-candle-dark.jpg)

## Avviarlo in locale

Serve [Node.js](https://nodejs.org) 20.19 o successivo; della versione 22, almeno la 22.12.

```bash
cd Web
npm install
npm run dev
```

Il gioco risponde su `http://localhost:5173/mark-play/`, lo stesso percorso che ha sul sito. `npm run build` produce la versione statica in `Web/dist`.

## Editor dei livelli

Il gioco include un editor per creare e provare i livelli nel browser: si apre dal menu, alla voce «Editor dei livelli». I livelli sono file di testo `.mark`, in [`Web/public/assets/levels/default`](Web/public/assets/levels/default); come si progettano è in [`docs/LEVEL_DESIGN_GUIDELINES.md`](docs/LEVEL_DESIGN_GUIDELINES.md).

## Com'è fatto

Il gioco è in [`Web/`](Web): [TypeScript](https://www.typescriptlang.org), [PixiJS 8](https://pixijs.com) per la grafica, [Howler.js](https://howlerjs.com) per l'audio, [Navigo](https://github.com/krasimir/navigo) per le pagine, [Vite](https://vite.dev) per la build e [Playwright](https://playwright.dev) per i test di debug.

| Cartella | Cosa contiene |
| --- | --- |
| [`Web/src`](Web/src) | il codice del gioco e dell'editor |
| [`Web/grafica`](Web/grafica) | gli sprite, una PNG per fotogramma, da cui si generano gli atlas |
| [`Web/suoni`](Web/suoni) | le registrazioni da cui si generano gli effetti sonori e il pianoforte |
| [`Web/strumenti`](Web/strumenti) | gli script Python che generano e impacchettano sprite e suoni |
| [`docs`](docs) | storia, ambientazioni, linee guida dei livelli e pipeline di rendering |

`docs/STORIA.md` racconta tutta la trama, finale compreso: meglio leggerla dopo aver giocato.

Il gioco è nato all'università come progetto multiplayer in C#, con [MonoGame](https://github.com/MonoGame): quella versione è nel tag [`csharp-finale`](https://github.com/FrancescoBonizzi/Mark-In-DeDark/tree/csharp-finale/Csharp), e la sua storia è sulla [pagina del progetto](https://imaginesoftware.it/open-source-projects/mark-in-dedark).

## Crediti

- Gioco e codice: Francesco Bonizzi
- Direzione artistica e grafica originale: [Marco Oppici](https://www.linkedin.com/in/marco-oppici-b43471187)
- Musica: Preludio in do diesis minore op. 3 n. 2 di Sergej Rachmaninov, col pianoforte campionato da [FreePats](https://freepats.zenvoid.org)
- Registrazioni dei suoni: gli autori elencati in [`Web/suoni/FONTI.md`](Web/suoni/FONTI.md)

## Licenza

Codice, grafica e audio sono rilasciati sotto [licenza MIT](LICENSE). Penumbra, il font VT323 e le registrazioni da cui nascono i suoni restano sotto le loro licenze, riportate in [`THIRD-PARTY-NOTICES.md`](THIRD-PARTY-NOTICES.md).

Questo è un progetto personale e non accetto contributi. Il codice è qui perché chiunque possa prenderlo e proseguire per conto suo: fai pure un fork.
