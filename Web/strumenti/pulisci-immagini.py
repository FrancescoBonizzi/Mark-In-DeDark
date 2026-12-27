"""Riporta le grezze di genera-immagini.py alla griglia del gioco.

Uso (dalla cartella Web/, serve Pillow):
  python3 strumenti/pulisci-immagini.py scheda <file grezzo> <cartella di uscita> [altezza, 56 se manca]
  python3 strumenti/pulisci-immagini.py ambientazione <cartella di uscita> <grezza cell1> <grezza cell2> …
  python3 strumenti/pulisci-immagini.py muro <grezza> <pezzo originale> <uscita.png> [ingombro]   (ritaglio sulla parte disegnata)
  python3 strumenti/pulisci-immagini.py striscia <grezza> <originale 1..N> <uscita 1..N>   (fotogrammi in fila)
  python3 strumenti/pulisci-immagini.py lucina <lucina pulita> <cartella dell'ambientazione, es. grafica/fine/Grounds/ambientazione1>
  python3 strumenti/pulisci-immagini.py lanterna-portone <lanterna pulita> <cartella dell'ambientazione> [lampada]   (`lampada`: la lampada a olio, vetro solo sopra la fiamma)
  python3 strumenti/pulisci-immagini.py candela <grezza> <cartella> <alto>
  python3 strumenti/pulisci-immagini.py pacchi <grezza> <cartella> <alto del pacco da 3>
  python3 strumenti/pulisci-immagini.py oggetto <grezza> <uscita.png> <alto> <tela largo> <tela alto> <riga base>
  python3 strumenti/pulisci-immagini.py sentiero <cartella di uscita> <pavimento approvato> <grezza dell'incrocio | prefisso coi gruppi, es. a2->
  python3 strumenti/pulisci-immagini.py porta-animata <cancello|portone> <chiusura|apertura> <cartella dell'ambientazione> <chiuso> <aperto>
  python3 strumenti/pulisci-immagini.py vano-trasparente <cartella dell'ambientazione>   (dopo porta-animata e luce: il nero oltre la porta diventa trasparente)
  python3 strumenti/pulisci-immagini.py uniforma-porta <cancello|portone> <chiuso> <aperto> <uscita>   (aperto con stipiti e arco del chiuso)
  python3 strumenti/pulisci-immagini.py arco <pezzo aperto> <righe> <wall_uscita_up.png>
  python3 strumenti/pulisci-immagini.py neve <cartella dell'ambientazione> <grezza ripetibile della neve>
  python3 strumenti/pulisci-immagini.py marmo <cartella dell'ambientazione>   (pavimento di marmo: PAVIMENTO_MARMO)
  python3 strumenti/pulisci-immagini.py galleria grafica/fine/Grounds/ambientazione4   (tutta la galleria dalle grezze scelte, luce compresa)
  python3 strumenti/pulisci-immagini.py forgia grafica/fine/Grounds/ambientazione5   (tutta la forgia dalle grezze scelte, luce compresa)
  python3 strumenti/pulisci-immagini.py celle grafica/fine/Grounds/ambientazione6   (tutte le celle, come la forgia)
  python3 strumenti/pulisci-immagini.py cera grafica/fine/Grounds/ambientazione7   (tutto il deposito della cera, come la forgia)
  python3 strumenti/pulisci-immagini.py ventre grafica/fine/Grounds/ambientazione8   (tutto il Ventre del Padre, come la forgia)
  python3 strumenti/pulisci-immagini.py cresciuto grafica/fine/Grounds/ambientazione9   (tutto il giardino cresciuto, come la forgia)
  python3 strumenti/pulisci-immagini.py speciale-atrio <grezza di a3-speciale-…> <png di uscita> [regola]   (con `regola`, la incide sulla lapide)
  python3 strumenti/pulisci-immagini.py porta-atrio <grezza di a3-porta-…> <png di uscita>
  python3 strumenti/pulisci-immagini.py arredo-atrio <grezza di a3-arredo-…> <png di uscita>   (arredo a muro, base sull'ultima riga)
  python3 strumenti/pulisci-immagini.py muri-atrio <cartella dell'ambientazione> <calcare|ocra> [zoccolo]   (corsi a codice)
  python3 strumenti/pulisci-immagini.py massa-atrio <cartella dell'ambientazione> <calcare|ocra>   (la cima dei muri vista dall'alto)
  python3 strumenti/pulisci-immagini.py solco <cartella dell'ambientazione>   (il solco consumato nel marmo, dopo marmo)
  python3 strumenti/pulisci-immagini.py trappola <grezza di trappola-lastra> <grezza di trappola-pozzo> grafica/fine/Grounds
  python3 strumenti/pulisci-immagini.py massa-mura <cartella di uscita> <grezza> <x del ritaglio> …
  python3 strumenti/pulisci-immagini.py sfuma-massa grafica/fine/Grounds/MassaSfuma
  python3 strumenti/pulisci-immagini.py massa <cartella dell'ambientazione> <grezza 1> <grezza 2[@x,y]> …
  python3 strumenti/pulisci-immagini.py catene grafica/fine/Effects/Catene <cartella delle catene grigie> <foglio RD della caduta> <portone su cui è animata>
  python3 strumenti/pulisci-immagini.py chiave <grezza> grafica/fine/Objects
  python3 strumenti/pulisci-immagini.py nastrino <foglio RD di anima-porta.py nastrino> grafica/fine/Objects/Ricordo
  python3 strumenti/pulisci-immagini.py fiocchi grafica/fine/Effects
  python3 strumenti/pulisci-immagini.py lucchetto grafica/fine/Effects/Lucchetto <catene col lucchetto>
  python3 strumenti/pulisci-immagini.py cancello <cartella dell'ambientazione> <cancello chiuso disegnato> <foglio RD della chiusura>
  python3 strumenti/pulisci-immagini.py luce <cartella dell'ambientazione>   (normal strutturali e specular: sempre per ultimo)

Il generatore disegna su una griglia di pixel grossi ma irregolare (da 8 a 15 pixel d'immagine, che cambiano
da riga a riga). Dividere la figura in fasce uguali taglia a metà quei pixel e ne mescola i colori: occhi e
faccia si impastano. Qui invece si ritrovano i bordi veri dei pixel disegnati (dove il colore cambia), si
prende un colore per ogni pixel del generatore e, se la figura viene più alta della misura del gioco, si
tolgono le righe e le colonne quasi uguali alla vicina, che portano meno disegno.
"""
import bisect
import math
import sys
from collections import Counter
from pathlib import Path

from PIL import Image

LATO = 56  # tela di Mark: 56×56 pixel di gioco (misura nativa del modello), piedi sull'ultima riga

# Ritocchi a mano dopo la pulizia, per grezza e per vista: (x, y) sulla tela -> pixel da cui copiare il colore.
# Servono dove il modello ha disegnato un dettaglio a cavallo di mezzo pixel suo (l'occhio di profilo, largo un
# pixel e mezzo): nessuna regola automatica lo rende intero senza spezzare altro.
RITOCCHI: dict[str, dict[str, dict[tuple[int, int], tuple[int, int]]]] = {
    # Mark, variante 2: occhio di profilo a rettangolo 2×3 come quelli di fronte (2×4), non a L.
    "20261129-195840-2.png": {"side": {(27, 18): (26, 18)}},
}
PASSO_MIN, PASSO_MAX = 8, 15  # misura di un pixel del generatore, in pixel d'immagine


def figure(im: Image.Image) -> list[Image.Image]:
    """Le figure di un foglio, da sinistra a destra, ciascuna ritagliata sul suo contenuto pieno."""
    alfa = im.getchannel("A").point(lambda a: 255 if a >= 128 else 0)
    colonne = [alfa.crop((x, 0, x + 1, im.height)).getbbox() is not None for x in range(im.width)]
    tratti, inizio = [], None
    for x, piena in enumerate(colonne + [False]):
        if piena and inizio is None:
            inizio = x
        elif not piena and inizio is not None:
            if x - inizio > 20:  # briciole del generatore
                tratti.append((inizio, x))
            inizio = None
    return [im.crop((a, 0, b, im.height)).crop(alfa.crop((a, 0, b, im.height)).getbbox()) for a, b in tratti]


def profilo(im: Image.Image, verticale: bool) -> list[int]:
    """Quanto cambia il colore fra una colonna (o riga) e la precedente: alto sui bordi dei pixel disegnati."""
    px = im.load()
    l, a = im.size
    if verticale:
        return [0] + [sum(sum(abs(px[x, y][i] - px[x, y - 1][i]) for i in range(4)) for x in range(l))
                      for y in range(1, a)]
    return [0] + [sum(sum(abs(px[x, y][i] - px[x - 1, y][i]) for i in range(4)) for y in range(a))
                  for x in range(1, l)]


def bordi(g: list[int]) -> list[int]:
    """Bordi dei pixel: da 0 alla fine, con passi fra PASSO_MIN e PASSO_MAX che cadono dove il colore cambia di
    più (programmazione dinamica sul profilo)."""
    n = len(g)
    meno = float("-inf")
    migliore, prima = [meno] * (n + 1), [-1] * (n + 1)
    migliore[0] = 0
    for x in range(1, n + 1):
        gx = g[x] if x < n else 0
        for d in range(PASSO_MIN, PASSO_MAX + 1):
            if x - d >= 0 and migliore[x - d] + gx > migliore[x]:
                migliore[x], prima[x] = migliore[x - d] + gx, x - d
    fine = max(range(max(0, n - PASSO_MAX), n + 1), key=lambda x: migliore[x])
    out, x = {n, fine}, fine
    while x > 0:
        x = prima[x]
        out.add(x)
    return sorted(out)


def luminanza(c) -> float:
    return 0.299 * c[0] + 0.587 * c[1] + 0.114 * c[2]


def codifica_normal(nx: float, ny: float, nz: float) -> tuple[int, int, int]:
    """Una normale in coordinate di schermo (y verso il basso, verso chi gioca; z verso l'alto) nei colori che lo
    shader (NormalMapMesh) decodifica: n = rgb*2-1 con la y girata, quindi g = (1-ny)/2. Unico punto di codifica:
    g < 128 vuol dire che la superficie guarda a sud."""
    k = (nx * nx + ny * ny + nz * nz) ** .5
    return round((nx / k + 1) * 127.5), round((1 - ny / k) * 127.5), round((nz / k + 1) * 127.5)


def campiona(im: Image.Image, bx: list[int], by: list[int]) -> Image.Image:
    """Un pixel per cella della griglia: il colore prevalente della cella, salvo un dettaglio scuro.

    La griglia del generatore è storta a tratti, e un bordo di cella può cadere a metà di un dettaglio largo un
    pixel (l'occhio di profilo): ognuna delle due celle ne ha solo una parte e vincerebbe la pelle. Se un colore
    molto più scuro del prevalente occupa almeno un terzo della cella, vince lui: occhi, bocca e pieghe restano.
    """
    px = im.load()
    out = Image.new("RGBA", (len(bx) - 1, len(by) - 1), (0, 0, 0, 0))
    po = out.load()
    for j in range(len(by) - 1):
        for i in range(len(bx) - 1):
            x0, x1, y0, y1 = bx[i], bx[i + 1], by[j], by[j + 1]
            cs = [px[x, y] for y in range(y0, y1) for x in range(x0, x1)]
            pieni = [c for c in cs if c[3] >= 128]
            if len(pieni) * 2 < len(cs):
                continue
            gruppi: dict[tuple[int, int, int], list] = {}
            for c in pieni:
                gruppi.setdefault((c[0] // 12, c[1] // 12, c[2] // 12), []).append(c)
            medie = {k: tuple(sum(c[q] for c in v) // len(v) for q in range(3)) for k, v in gruppi.items()}
            prevalente = max(gruppi, key=lambda k: len(gruppi[k]))
            scuri = [k for k in gruppi if len(gruppi[k]) * 3 >= len(pieni)
                     and luminanza(medie[k]) < luminanza(medie[prevalente]) - 60]
            scelto = min(scuri, key=lambda k: luminanza(medie[k])) if scuri else prevalente
            po[i, j] = (*medie[scelto], 255)
    return out


PIEDI = 8  # righe in fondo alla figura che la riduzione non tocca
TESTA = 20  # righe in cima (orecchie, occhi) che la riduzione non tocca

def togli_righe(im: Image.Image, quante: int, salva_sopra: int = 0, salva_sotto: int = 0) -> Image.Image:
    """Toglie `quante` righe, ogni volta quella più simile alla precedente: porta meno disegno. Le prime
    `salva_sopra` e le ultime `salva_sotto` righe non si toccano: le righe dei piedi e delle orecchie hanno pochi
    pixel, quindi poche differenze, e venivano tolte per prime (il Goblin, ridotto da 55 a 48 righe, era rimasto
    senza piedi; salvati i piedi, perdeva le orecchie e l'occhio di lato). Si toglie dal corpo."""
    for _ in range(quante):
        px = im.load()
        r = min(range(1 + salva_sopra, im.height - salva_sotto), key=lambda y: sum(px[x, y] != px[x, y - 1] for x in range(im.width)))
        out = Image.new("RGBA", (im.width, im.height - 1))
        out.paste(im.crop((0, 0, im.width, r)), (0, 0))
        out.paste(im.crop((0, r + 1, im.width, im.height)), (0, r))
        im = out
    return im


def scheda(grezza: Path, uscita: Path, lato: int = LATO) -> None:
    """Le tre viste ferme di un personaggio (fronte, lato verso destra, schiena) a lato×lato, stessa scala per
    tutte: la più alta occupa tutte le righe, i piedi stanno sull'ultima riga, il corpo è centrato. Mark è alto
    56 (LATO), lo Zombie 64."""
    LATO = lato
    viste = figure(Image.open(grezza).convert("RGBA"))
    if len(viste) != 3:
        raise SystemExit(f"{grezza.name}: attese 3 figure, trovate {len(viste)}")
    native = [campiona(v, bordi(profilo(v, False)), bordi(profilo(v, True))) for v in viste]
    scala = LATO / max(n.height for n in native)
    uscita.mkdir(parents=True, exist_ok=True)
    for nome, nativa in zip(("front", "side", "back"), native):
        l, a = min(LATO, round(nativa.width * scala)), min(LATO, round(nativa.height * scala))
        figura = togli_righe(nativa, nativa.height - a, TESTA, PIEDI)
        figura = togli_righe(figura.transpose(Image.TRANSPOSE), figura.width - l).transpose(Image.TRANSPOSE)
        tela = Image.new("RGBA", (LATO, LATO))
        tela.paste(figura, ((LATO - figura.width) // 2, LATO - figura.height))
        pt = tela.load()
        for dove, da in RITOCCHI.get(grezza.name, {}).get(nome, {}).items():
            pt[dove] = pt[da]
        tela.save(uscita / f"{nome}.png")
        print(f"{nome}: {nativa.width}×{nativa.height} pixel del generatore → {figura.width}×{figura.height}")


def oggetto(grezza: Path, uscita: Path, alto: int, tela: tuple[int, int], base: int) -> None:
    """Un oggetto solo (una figura nella grezza) alto `alto` pixel di gioco, centrato su una tela `tela` con
    l'ultima riga sulla riga `base`: per gli oggetti in piedi la base sta 24 righe sotto il centro, come i piedi
    dei personaggi."""
    viste = figure(Image.open(grezza).convert("RGBA"))
    if len(viste) != 1:
        raise SystemExit(f"{grezza.name}: attesa una figura, trovate {len(viste)}")
    nativa = campiona(viste[0], bordi(profilo(viste[0], False)), bordi(profilo(viste[0], True)))
    nativa = nativa.crop(nativa.getbbox())
    # Righe e colonne tolte a passo regolare, non le più simili alla vicina come per i personaggi: in un oggetto
    # snello le più simili sono quelle del palo, che sparirebbe.
    figura = nativa.resize((max(1, round(nativa.width * alto / nativa.height)), alto), Image.NEAREST)
    t = Image.new("RGBA", tela)
    t.paste(figura, ((tela[0] - figura.width) // 2, base - figura.height))
    uscita.parent.mkdir(parents=True, exist_ok=True)
    t.save(uscita)
    print(f"{nativa.width}×{nativa.height} pixel del generatore → {figura.width}×{figura.height}")


# La fiammella della candela di Mark (scheda di fronte, fermo): i suoi colori e quelli del filo di fumo. La candela posata
# la prende da lì, fotogramma per fotogramma, così le due fiamme sono la stessa.
FIAMMA_DI_MARK = {(229, 149, 54), (243, 184, 56), (237, 228, 193), (139, 84, 87), (164, 113, 113)}
STOPPINO_DI_MARK = (93, 74, 69)
FIAMMA_FONDO = (128, 128, 255, 255)  # la fiamma è luce: normal verso chi guarda, non prende rilievo


def _ridotta(vista: Image.Image) -> Image.Image:
    nativa = campiona(vista, bordi(profilo(vista, False)), bordi(profilo(vista, True)))
    return nativa.crop(nativa.getbbox())


def _salva_con_normal(im: Image.Image, normal: Image.Image, cartella: Path, nome: str) -> None:
    cartella.mkdir(parents=True, exist_ok=True)
    im.save(cartella / f"{nome}.png")
    normal.save(cartella / f"{nome}_normal.png")


def candela(grezza: Path, cartella: Path, alto: int) -> None:
    """La candela posata a terra: il corpo (senza fiamma) dalla grezza, alto `alto`, su una tela 48×48 con la base
    sull'ultima riga, cioè 24 righe sotto il centro come i piedi; sopra lo stoppino, in ognuno degli 8 fotogrammi, la
    fiamma del fotogramma fermo di Mark con lo stesso numero, allineata sul suo stoppino. Stampa dove sta la fiamma,
    per la luce di `Candle.ts`."""
    viste = figure(Image.open(grezza).convert("RGBA"))
    if len(viste) != 1:
        raise SystemExit(f"{grezza.name}: attesa una figura, trovate {len(viste)}")
    nativa = _ridotta(viste[0])
    corpo = nativa.resize((max(1, round(nativa.width * alto / nativa.height)), alto), Image.NEAREST)
    tela = Image.new("RGBA", (48, 48))
    tela.paste(corpo, ((48 - corpo.width) // 2, 48 - corpo.height))
    pc = tela.load()
    # Lo stoppino: il pixel più scuro delle prime due righe piene del corpo.
    cima = 48 - corpo.height
    sx, sy = min(((x, y) for y in (cima, cima + 1) for x in range(48) if pc[x, y][3] >= 128),
                 key=lambda q: sum(pc[q][:3]))
    normal_corpo = normal_dalla_sagoma(tela)
    centri = []
    for i in range(1, 9):
        mark = Image.open(Path(__file__).resolve().parent.parent / "grafica" / "fine" / "Player" / f"player_front_iddle_{i}.png").convert("RGBA")
        pm = mark.load()
        # Lo stoppino è il pixel di quel colore che ha sotto la cera (lo stesso colore c'è anche nei capelli, sopra il bordo giallo del cappuccio).
        stoppino = [(x, y) for y in range(mark.height - 1) for x in range(40, 56) if pm[x, y][:3] == STOPPINO_DI_MARK
                    and pm[x, y][3] > 0 and pm[x, y + 1][3] > 0 and pm[x, y + 1][0] > 170 and pm[x, y + 1][2] > 140]
        my = min(y for _, y in stoppino)
        mx = min(x for x, y in stoppino if y == my)
        im, normal = tela.copy(), normal_corpo.copy()
        pi, pn = im.load(), normal.load()
        fiamma = []
        for y in range(my):
            for x in range(38, 58):
                if pm[x, y][3] > 0 and pm[x, y][:3] in FIAMMA_DI_MARK:
                    dx, dy = x - mx + sx, y - my + sy
                    if 0 <= dx < 48 and 0 <= dy < 48:
                        pi[dx, dy] = pm[x, y]
                        pn[dx, dy] = FIAMMA_FONDO
                        if pm[x, y][:3] in {(229, 149, 54), (243, 184, 56), (237, 228, 193)}:
                            fiamma.append((dx, dy))
        centri.append((sum(x for x, _ in fiamma) / len(fiamma), sum(y for _, y in fiamma) / len(fiamma)))
        _salva_con_normal(im, normal, cartella, f"candle_{i}")
    cx = sum(c[0] for c in centri) / 8 - 24 + 0.5
    cy = sum(c[1] for c in centri) / 8 - 24 + 0.5
    print(f"corpo {corpo.width}×{corpo.height}; fiamma al centro in media a ({cx:+.1f}, {cy:+.1f}) pixel dal centro "
          f"della tela = ({cx * 8 / 3:+.0f}, {cy * 8 / 3:+.0f}) unità")


def pacchi(grezza: Path, cartella: Path, alto: int) -> None:
    """I pacchi da 1, 2 e 3 candele da un foglio con le tre figure da sinistra a destra, ridotti con la stessa scala
    (il pacco da 3 alto `alto`), su tele 72×72 con la base 24 righe sotto il centro."""
    viste = figure(Image.open(grezza).convert("RGBA"))
    if len(viste) != 3:
        raise SystemExit(f"{grezza.name}: attese tre figure, trovate {len(viste)}")
    native = [_ridotta(v) for v in viste]
    scala = alto / native[2].height
    for n, nativa in enumerate(native, 1):
        figura = nativa.resize((max(1, round(nativa.width * scala)), max(1, round(nativa.height * scala))),
                               Image.NEAREST)
        t = Image.new("RGBA", (72, 72))
        t.paste(figura, ((72 - figura.width) // 2, 60 - figura.height))
        _salva_con_normal(t, normal_dalla_sagoma(t), cartella, f"candle_pack_{n}")
        print(f"candle_pack_{n}: {nativa.width}×{nativa.height} → {figura.width}×{figura.height}")


def normal_dalla_sagoma(im: Image.Image) -> Image.Image:
    """Normal ricavata dalla sagoma, riga per riga, come un cilindro: verso i lati la superficie si gira, così una
    luce di lato illumina un fianco solo."""
    px = im.load()
    normal = Image.new("RGBA", im.size)
    pn = normal.load()
    for y in range(im.height):
        xs = [x for x in range(im.width) if px[x, y][3] > 0]
        if not xs:
            continue
        a, b = min(xs), max(xs)
        meta = max(1.0, (b - a + 1) / 2)
        for x in xs:
            nx = max(-0.9, min(0.9, (x + 0.5 - (a + b + 1) / 2) / meta))
            nz = (1 - nx * nx) ** 0.5
            pn[x, y] = (round((nx + 1) * 127.5), 128, round((nz + 1) * 127.5), 255)
    return normal


VETRO_SPENTO = (52, 58, 74)  # vetro di notte senza fiamma dietro: scuro e freddo come il ferro


FIAMMELLA = 0.55  # la candela al minimo: la colonna della fiamma tiene i suoi colori, a questa luminosità


def candela_al_minimo(accesa: Image.Image) -> Image.Image:
    """Il braccio con la candela scoperta (la galleria): non c'è vetro da spegnere, la fiamma si riduce a una goccia sullo
    stoppino, coi suoi colori."""
    out = accesa.copy()
    po = out.load()
    # la fiamma finisce dove comincia lo stoppino, il primo pixel scuro sotto il suo punto più chiaro: la cera è calda e
    # chiara come lei, e il colore non le divide
    cx, cy = max(((x, y) for y in range(out.height) for x in range(out.width) if e_fiamma(po[x, y]) and y < out.height // 2),
                 key=lambda q: (luminanza(po[q]), q[1]))
    centro, fondo = min(((x, y) for x in range(cx - 2, cx + 3) for y in range(cy, out.height)
                         if po[x, y][3] and luminanza(po[x, y]) < 90), key=lambda q: (q[1], abs(q[0] - cx)))
    fiamma = [(x, y) for y in range(fondo + 1) for x in range(out.width) if e_fiamma(po[x, y])]
    for x, y in fiamma:
        largo = {0: 1, 1: 1, 2: 1, 3: 0, 4: 0}.get(fondo - y, -1)
        if abs(x - centro) > largo:
            po[x, y] = (0, 0, 0, 0)
    return out


def lanterna_portone(sorgente: Path, cartella: Path, lampada: bool = False, scoperta: bool = False, fredda: bool = False,
                     sporge: bool = False) -> None:
    """La lanterna del portone d'uscita accesa (com'è disegnata) e al minimo: il vetro acceso diventa vetro scuro,
    e resta solo la colonna della candela, smorzata. È la sorgente della luce flebile che il portone fa prima della
    chiave. Normal dalla sagoma, una per tutte e due. Con `lampada` (la lampada a olio dell'atrio) il vetro è solo il
    camino, dalla fiamma in su: sotto ci sono il serbatoio e le fasce d'ottone, caldi e chiari come la fiamma. Con `fredda`
    (la lanterna delle stelle) non c'è fiamma: al minimo la luce azzurra dei buchi resta, molto più debole. Con `sporge` (il
    braccio del Ventre) la normal guarda quasi solo avanti: l'estremità, tonda, voltava le spalle al portone e restava nera."""
    accesa = Image.open(sorgente).convert("RGBA")
    accesa = accesa.crop(accesa.getbbox())
    spenta = accesa.copy()
    pa, ps = accesa.load(), spenta.load()
    fiamma = [(x, y) for y in range(accesa.height) for x in range(accesa.width) if e_fiamma(pa[x, y])]
    if fredda:
        for y in range(accesa.height):
            for x in range(accesa.width):
                c = pa[x, y]
                if c[2] > c[0] + 14 and c[2] > 70:
                    ps[x, y] = tuple(round(v * FIAMMELLA) for v in c[:3]) + (c[3],)
        fiamma = []
    candela, riga = max(fiamma, key=lambda q: luminanza(pa[q]), default=(0, 0))
    vetro_spento = VETRO_SPENTO
    if lampada:
        fiamma = [(x, y) for x, y in fiamma if y <= riga + 1]
        # il camino spento è il suo stesso vetro chiaro, come in cima dove la fiamma non arriva: col vetro scuro della
        # lanterna di ferro sembrava una bottiglia
        cima = [pa[x, y] for y in range(min(y for _, y in fiamma)) for x in range(accesa.width) if pa[x, y][3] >= 128]
        vetro_spento = tuple(round(sum(c[i] for c in cima) / len(cima) * .7) for i in range(3))
    if scoperta:
        spenta, fiamma = candela_al_minimo(accesa), []
    for x, y in fiamma:
        c = pa[x, y]
        if x == candela:
            ps[x, y] = tuple(round(v * FIAMMELLA) for v in c[:3]) + (c[3],)
        else:
            k = 1.25 if luminanza(c) > 200 else 1.0
            ps[x, y] = tuple(min(255, round(v * k)) for v in vetro_spento) + (c[3],)
    cartella.mkdir(parents=True, exist_ok=True)
    # Il braccio è disegnato a destra: questa è la lanterna sinistra del portone. Quella destra è lo specchio, con
    # la sua normal (specchiare la normal sola girerebbe la luce: va invertita la componente x).
    normal = normal_dalla_sagoma(accesa)
    if scoperta:  # fuori dalla sagoma al minimo resta la normal del muro: al buio la fiamma alta, che non c'è, ci si stampava nera
        normal.paste((0, 0, 0, 0), mask=spenta.getchannel("A").point(lambda v: 255 if v < 128 else 0))
    if sporge:
        r, g, b, a = normal.split()
        normal = Image.merge("RGBA", (r.point(lambda v: round(128 + (v - 128) * .2)), g.point(lambda v: round(128 + (v - 128) * .4)), b.point(lambda v: max(v, 225)), a))
    specchio = Image.FLIP_LEFT_RIGHT
    normal_destra = normal.transpose(specchio)
    pn = normal_destra.load()
    for y in range(normal_destra.height):
        for x in range(normal_destra.width):
            r, g, b, a = pn[x, y]
            if a:
                pn[x, y] = (255 - r, g, b, a)
    for lato, im_a, im_s, n in (("sinistra", accesa, spenta, normal),
                                ("destra", accesa.transpose(specchio), spenta.transpose(specchio), normal_destra)):
        im_a.save(cartella / f"uscita_lanterna_{lato}_accesa.png")
        im_s.save(cartella / f"uscita_lanterna_{lato}_minimo.png")
        # Una normal sola per lato, accesa o al minimo.
        n.save(cartella / f"uscita_lanterna_{lato}_normal.png")


TREMOLIO = [1.0, 0.9, 1.06, 0.84, 1.0, 1.1, 0.94]  # luminosità della fiamma nei 7 frame della lucina


def e_fiamma(c) -> bool:
    """Vetro acceso, fiamma e candela: i caldi chiari (il ferro e la neve sono freddi o scuri)."""
    return c[3] > 0 and c[0] > 120 and c[0] > c[2] + 40


# La luce della lucina (`BrazierLit.ts`) vista dal suo sprite, in pixel di gioco: sta 46 unità sopra il centro
# (LIGHT_OFFSET_Y -50 più deltaForWall +4), alta z 45 e con distanceSquaredForWall 7556, in pixel di RT tarati a
# zoom 8/15 (MarkLight.ts). Un pixel di gioco è 8/3 di unità.
LUCINA_LUCE_SU = 46 * 3 / 8
LUCINA_LUCE_Z = 45 / (8 / 15) * 3 / 8
LUCINA_LUCE_D2 = 7556 / (8 / 15) ** 2 * (3 / 8) ** 2


def guadagno_della_lucina(normal: Image.Image) -> list[list[float]]:
    """Quanto la luce della lucina schiarisce ogni pixel del suo sprite: nDotL² × distanceSquared / distanza², come
    `NormalMapMesh.ts` senza la luce d'ambiente (nera nell'atrio, appena blu nel giardino). Accanto alla fiamma vale fino a 3,7, e uno sprite disegnato
    coi colori che deve avere usciva bianco; misurato a schermo coi grigi uniformi, combacia entro il 4%."""
    pn = normal.load()
    lx, ly = normal.width / 2, normal.height / 2 - LUCINA_LUCE_SU
    righe = []
    for y in range(normal.height):
        riga = []
        for x in range(normal.width):
            r, g, b, a = pn[x, y]
            if a == 0:
                riga.append(0.0)
                continue
            n = (r / 127.5 - 1, -(g / 127.5 - 1), b / 127.5 - 1)
            ln = math.sqrt(sum(v * v for v in n)) or 1.0
            v = (lx - (x + 0.5), ly - (y + 0.5), LUCINA_LUCE_Z)
            d2 = sum(t * t for t in v)
            ndl = max(0.0, sum(n[i] * v[i] for i in range(3)) / ln / math.sqrt(d2))
            riga.append(ndl * ndl * LUCINA_LUCE_D2 / d2)
        righe.append(riga)
    return righe


def colori_della_lucina(im: Image.Image, normal: Image.Image) -> Image.Image:
    """I colori disegnati di un fotogramma della lucina, prima che `lucina` li dividesse per la sua luce."""
    guadagno = guadagno_della_lucina(normal)
    fuori = im.copy()
    px = fuori.load()
    for y in range(im.height):
        for x in range(im.width):
            c = px[x, y]
            g = max(1.0, guadagno[y][x])
            px[x, y] = tuple(min(255, round(v * g)) for v in c[:3]) + (c[3],)
    return fuori


def lucina(sorgente: Path, cartella: Path) -> None:
    """Dalla lucina pulita (oggetto) i 7 frame del braciere, la sua normal e l'ombra.

    Frame: la fiamma e il vetro che illumina cambiano luminosità; il resto è fermo. I colori sono divisi per quanto la
    luce della lucina stessa li schiarisce (`guadagno_della_lucina`), così nel gioco escono come sono disegnati.
    Normal: dalla sagoma, riga per riga, come un cilindro (il palo e la gabbia sono tondi o squadrati, e una
    normal che si gira verso i lati basta perché la candela di Mark li illumini da un lato solo).
    Ombra: la lanterna illumina sé stessa dall'interno, quindi non getta l'ombra lunga di un oggetto colpito da
    fuori; sotto la fiamma la base della gabbia nasconde la luce, e a terra resta un disco piccolo attorno al
    piede del palo, sfumato ai bordi (penombra). È la stessa in tutti i frame: la fiamma si muove poco."""
    im = Image.open(sorgente).convert("RGBA")
    px = im.load()
    oggetti = cartella / "Objects" / "Brazier"
    oggetti.mkdir(parents=True, exist_ok=True)
    normal = normal_dalla_sagoma(im)
    guadagno = guadagno_della_lucina(normal)
    fiamma = {(x, y) for y in range(im.height) for x in range(im.width) if e_fiamma(px[x, y])}
    for n, k in enumerate(TREMOLIO, 1):
        f = im.copy()
        pf = f.load()
        for y in range(im.height):
            for x in range(im.width):
                c = px[x, y]
                m = (k if (x, y) in fiamma else 1.0) / max(1.0, guadagno[y][x])
                pf[x, y] = tuple(min(255, round(c[q] * m)) for q in range(3)) + (c[3],)
        f.save(oggetti / f"brazier_lit_{n}.png")
    normal.save(oggetti / "brazier_normal.png")
    ombre = cartella / "Shadows" / "Brazier"
    ombre.mkdir(parents=True, exist_ok=True)
    piede = [x for x in range(im.width) if px[x, max(y for y in range(im.height) if any(px[i, y][3] for i in range(im.width)))][3] > 0]
    raggio = (max(piede) - min(piede) + 1) / 2 + 3
    ombra = Image.new("RGBA", (CELLA, CELLA))
    po = ombra.load()
    cx, cy = CELLA / 2, CELLA / 2 + 24  # il piede del palo sta 24 righe sotto il centro, come i piedi di Mark
    for y in range(CELLA):
        for x in range(CELLA):
            # Disco schiacciato in prospettiva (vista di tre quarti), pieno al centro e sfumato negli ultimi 2 pixel.
            d = ((x + 0.5 - cx) ** 2 + ((y + 0.5 - cy) * 2) ** 2) ** 0.5
            if d < raggio:
                po[x, y] = (0, 0, 0, round(255 * min(1.0, (raggio - d) / 2)))
    for n in range(1, len(TREMOLIO) + 1):
        ombra.save(ombre / f"brazier_shadow_{n}.png")


FUOCO_FOTOGRAMMI = 8  # il foglio di Retro Diffusion è di 16, ma dal nono ricomincia da capo


def fuoco(sorgente: Path, foglio: Path, cartella: Path) -> None:
    """Dopo `lucina`, per un braciere a fiamma nuda: i fotogrammi col fuoco che si muove, preso dal foglio di Retro Diffusion
    (`anima-porta.py genera braciere-…`). Il foglio ridisegna anche il ferro, che tremolerebbe: dal foglio viene solo il fuoco,
    il resto è la lucina pulita. La normal copre solo ciò che è pieno in ogni fotogramma: dove la fiamma a volte non c'è si
    vede il muro, e stampata lì la sua normal vi lascerebbe una fiamma scura."""
    im, sh = Image.open(sorgente).convert("RGBA"), Image.open(foglio).convert("RGBA")
    largo, alto = sh.width // 4, im.height
    if sh.height % alto or largo < im.width:
        raise SystemExit(f"{foglio}: atteso un foglio a 4 colonne alto un multiplo di {alto}, trovato {sh.size}")
    dx = (largo - im.width) // 2
    fr = [sh.crop((i % 4 * largo + dx, i // 4 * alto, i % 4 * largo + dx + im.width, (i // 4 + 1) * alto))
          for i in range(FUOCO_FOTOGRAMMI)]
    orlo = max(y for y in range(alto) for x in range(im.width) if im.getpixel((x, y))[0] > 200 and im.getpixel((x, y))[1] > 110)
    e_fuoco = lambda c: c[3] > 0 and c[0] > 170 and c[1] > 60 and c[0] > c[2] + 60
    puliti = []
    for f in fr:
        out = im.copy()
        for y in range(orlo + 1):
            for x in range(im.width):
                c = f.getpixel((x, y))
                if e_fuoco(c):
                    out.putpixel((x, y), c)
                elif e_fuoco(im.getpixel((x, y))):  # dietro la fiamma: ciò che si vede quando si sposta, o niente
                    dietro = [g.getpixel((x, y)) for g in fr if g.getpixel((x, y))[3] and not e_fuoco(g.getpixel((x, y)))]
                    out.putpixel((x, y), min(dietro, key=luminanza) if dietro else (0, 0, 0, 0))
        puliti.append(out)
    fermo = im.copy()
    for y in range(alto):
        for x in range(im.width):
            if any(p.getpixel((x, y))[3] == 0 for p in puliti):
                fermo.putpixel((x, y), (0, 0, 0, 0))
    normal = normal_dalla_sagoma(fermo)
    # la fiamma fuori dalla normal prende la luce come il muro che ha dietro
    muro = normal.copy()
    k = (FACCIA[0] ** 2 + FACCIA[1] ** 2) ** .5
    for y in range(alto):
        for x in range(im.width):
            if normal.getpixel((x, y))[3] == 0:
                muro.putpixel((x, y), codifica_normal(0, FACCIA[0] / k, FACCIA[1] / k) + (255,))
    guadagno = guadagno_della_lucina(muro)
    oggetti = cartella / "Objects" / "Brazier"
    for f in oggetti.glob("brazier_lit_*.png"):
        f.unlink()
    for n, p in enumerate(puliti, 1):
        for y in range(alto):
            for x in range(im.width):
                c = p.getpixel((x, y))
                p.putpixel((x, y), tuple(min(255, round(v / max(1.0, guadagno[y][x]))) for v in c[:3]) + (c[3],))
        p.save(oggetti / f"brazier_lit_{n}.png")
    normal.save(oggetti / "brazier_normal.png")


CELLA = 72  # una cella del pavimento in pixel di gioco a 960×540
BORDO_GREZZA = 8  # genera-immagini.py incolla la cella di riferimento a 8 pixel dal bordo della tela da 1024


def prevalente_a_blocchi(im: Image.Image, lato: int) -> Image.Image:
    """Riduce a lato×lato col colore prevalente di ogni blocco, escludendo 2 pixel di margine per lato.

    Per le celle il modello disegna più fine della misura chiesta (griglia ricostruita a 106-128 pixel): la
    ricostruzione della griglia irregolare darebbe una misura sbagliata, i blocchi fissi danno quella giusta.
    """
    im = im.convert("RGB")
    px = im.load()
    out = Image.new("RGB", (lato, lato))
    po = out.load()
    for j in range(lato):
        for i in range(lato):
            x0, x1 = i * im.width // lato + 2, (i + 1) * im.width // lato - 2
            y0, y1 = j * im.height // lato + 2, (j + 1) * im.height // lato - 2
            cs = [px[x, y] for y in range(y0, y1) for x in range(x0, x1)]
            k = Counter((c[0] // 8, c[1] // 8, c[2] // 8) for c in cs).most_common(1)[0][0]
            sel = [c for c in cs if (c[0] // 8, c[1] // 8, c[2] // 8) == k]
            po[i, j] = tuple(sum(c[q] for c in sel) // len(sel) for q in range(3))
    return out


COLORI_NEVE = 16  # una palette sola per la neve delle celle di un'ambientazione: stesso bianco in tutte
SOGLIA_NEVE = 120  # luminanza: sopra è neve (bianco e ombre azzurre 130-220), sotto muschio ed erba (30-110)
RILIEVO_A_MANO = Path(__file__).resolve().parent / "riferimenti" / "pavimento-oggi"


def senza_puntini(cella: Image.Image, neve: set, soglia: int = 5, giri: int = 2) -> Image.Image:
    """Toglie i puntini isolati dalla neve: un pixel di neve diverso dal colore di neve che hanno almeno `soglia`
    degli 8 vicini prende quel colore. Il generatore sparge pixel singoli che una persona non disegnerebbe. I
    vicini si contano oltre il bordo dalla parte opposta, come quando la cella si ripete. Erba e muschio non si
    toccano: lì i pixel sparsi sono il dettaglio."""
    l = cella.size[0]
    for _ in range(giri):
        px = cella.load()
        out = cella.copy()
        po = out.load()
        for y in range(l):
            for x in range(l):
                if px[x, y] not in neve:
                    continue
                vicini = Counter(px[(x + dx) % l, (y + dy) % l] for dx in (-1, 0, 1) for dy in (-1, 0, 1)
                                 if dx or dy)
                colore, quanti = vicini.most_common(1)[0]
                if quanti >= soglia and colore in neve and px[x, y] != colore:
                    po[x, y] = colore
        cella = out
    return cella


def ambientazione(uscita: Path, grezze: list[Path]) -> None:
    """Le celle di un'ambientazione (grezze di genera-immagini.py, nell'ordine cell1, cell2, …) a 72×72, approvate da
    Francesco il 30/11/2026:
    - la neve su una palette comune di COLORI_NEVE colori senza retinatura, poi via i puntini isolati (con una
      palette per cella i toni non combaciavano e i puntini restavano, fatti di tinte quasi uguali);
    - erba e muschio restano come li ha disegnati il generatore: nella palette comune perdevano ogni dettaglio
      («una tinta verde piatta»);
    - normal e specular disegnate a mano delle celle originali (48), portate a 72 con interpolazione: il
      rilievo ricavato dal colore trasformava ogni macchia in un solco e la neve sembrava plastica."""
    celle = [prevalente_a_blocchi(Image.open(g).crop((BORDO_GREZZA, BORDO_GREZZA, 1024 - BORDO_GREZZA,
                                                      1024 - BORDO_GREZZA)), CELLA) for g in grezze]
    tinte_neve = [c.getpixel((x, y)) for c in celle for y in range(CELLA) for x in range(CELLA)
                  if luminanza(c.getpixel((x, y))) >= SOGLIA_NEVE]
    campione = Image.new("RGB", (len(tinte_neve), 1))
    campione.putdata(tinte_neve)
    palette = campione.quantize(colors=COLORI_NEVE, method=Image.Quantize.MEDIANCUT, dither=Image.Dither.NONE)
    neve = {tuple(palette.getpalette()[k * 3:k * 3 + 3]) for k in range(COLORI_NEVE)}
    uscita.mkdir(parents=True, exist_ok=True)
    for i, c in enumerate(celle, 1):
        quantizzata = c.quantize(palette=palette, dither=Image.Dither.NONE).convert("RGB")
        cella = c.copy()
        for y in range(CELLA):
            for x in range(CELLA):
                if luminanza(c.getpixel((x, y))) >= SOGLIA_NEVE:
                    cella.putpixel((x, y), quantizzata.getpixel((x, y)))
        senza_puntini(cella, neve).save(uscita / f"cell{i}.png")
        for mappa in ("_normal", "_spec"):
            Image.open(RILIEVO_A_MANO / f"cell{i}{mappa}.png").convert("RGB").resize(
                (CELLA, CELLA), Image.BILINEAR).save(uscita / f"cell{i}{mappa}.png")
        print(f"cell{i}: {CELLA}×{CELLA}, neve su {COLORI_NEVE} colori, erba intatta, rilievo a mano")


MASCHERE_SENTIERO = ["0", "N", "E", "S", "O", "NE", "NS", "NO", "ES", "EO", "SO", "NES", "NEO", "NSO", "ESO", "NESO"]
BANDA_BORDO = 3  # pixel di gioco imposti su ogni lato, perché le forme si raccordino fra loro e col pavimento


def e_neve(c) -> bool:
    """Neve e sue ombre sono azzurre; la ghiaia è grigio-bruna: si distinguono dal blu, non dalla luminanza."""
    return c[2] - c[0] > 25


# Quanto blu serve per dire neve, per prefisso degli id dell'ambientazione. Il lastricato del cortile è grigio freddo:
# un suo pixel su quattro ha il blu fra 25 e 35 (misurato sulle grezze del 02/12/2026), la sua neve mai sotto 59.
SOGLIA_BLU_NEVE = {"": 25, "a2-": 45}


# I piedi dei personaggi stanno 24 pixel sotto il centro della cella (riga 60 di 72): la fascia orizzontale del
# sentiero va lì. Le grezze la disegnano al centro e la si abbassa qui: chiedere al modello forme già in basso
# (`incrocio-in-basso`) non regge, metà delle forme torna al centro e i pezzi non combaciano (01/12/2026). Per prefisso
# degli id dell'ambientazione: il sentiero del cortile è largo due terzi di cella (righe 12-60 nella grezza) e scendere
# di 20 lo porterebbe fuori dalla cella, quindi scende di 9 (righe 21-69): i piedi stanno nella sua parte bassa.
ABBASSA_SENTIERO = {"": 20, "a2-": 9}
# Allargamento a codice, per lato, copiando la ghiaia poco dentro il bordo. Andava sui sassolini fitti del primo
# giro; sul sentiero calpestato riempie le chiazze di neve di un marrone piatto: zero, la larghezza la decide il
# prompt.
ALLARGA_SENTIERO = 0


# Sentieri di lastre regolari (il cortile, dal 03/12/2026): generate forma per forma, le lastre non combaciavano fra
# le celle (fughe sfalsate, larghezze diverse, gobbe a ogni cella), e con una griglia regolare si vede subito. Dalle
# grezze si tiene la neve (bordi spalati, cumuli, chiazze rimaste); le lastre sono quelle della grezza scelta, ridotta a
# una cella e allineata al mondo con le fughe sui bordi del sentiero, e la larghezza resta entro pochi pixel da quella
# voluta.
# Le forme vengono da gruppi di 2×2 celle generati insieme (`genera-immagini.py a2-sentiero-gruppo-…`), così bordi di
# neve e chiazze continuano da una cella all'altra; generate una per una non combaciavano. Per prefisso, le grezze
# scelte di ogni gruppo: disposizione dei gruppi, larghezza e lastre scelte si leggono da genera-immagini.py, che le
# ha usate per generarle. Una forma che compare più volte dà più varianti (`sentiero_EO`, `sentiero_EO_2`, …), che il
# gioco sceglie dalla posizione.
SENTIERO_A_GRUPPI = {"a2-": {"croce": ["20261203-095901-1.png", "20261203-100255-4.png", "20261203-100301-3.png"],
                             "curve": ["20261203-095901-1.png"],
                             "fine": ["20261203-095856-2.png"]}}


def generatore():
    """genera-immagini.py come modulo: lì stanno le scelte con cui le grezze sono state fatte."""
    import importlib.util
    spec = importlib.util.spec_from_file_location("genera_immagini", Path(__file__).resolve().parent / "genera-immagini.py")
    modulo = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(modulo)
    return modulo


def riquadro_sentiero(larghezza: float, abbassa_di: int):
    """Il sentiero nella cella (x0, x1, y0, y1): la larghezza chiesta alle sagome, centrata, poi abbassata."""
    meta = round(CELLA * larghezza / 2)
    return CELLA // 2 - meta, CELLA // 2 + meta, CELLA // 2 - meta + abbassa_di, CELLA // 2 + meta + abbassa_di
SBORDO_MAX = 3  # di quanto la pietra può uscire dal riquadro
NUCLEO = 5  # dentro il riquadro, oltre questa distanza dal bordo è pietra, salvo le chiazze di neve chiuse
BORDO_DISEGNATO = 2  # pixel di pietra lungo la neve che restano quelli della grezza
CHIAZZA_MIN = 4  # pixel di neve chiusa nella pietra che fanno una chiazza; sotto, sono briciole e torna pietra


def lastre_allineate(grezza: Path, riquadro) -> Image.Image:
    """La grezza delle lastre (ripetibile, con le fughe sui bordi e ogni 24 pixel) a una cella, con la fuga del bordo
    tenuta una volta sola (affiancata diventava doppia) e spostata sui bordi del sentiero."""
    lastre = prevalente_a_blocchi(Image.open(grezza).convert("RGB"), CELLA)
    for i in range(CELLA):
        lastre.putpixel((CELLA - 1, i), lastre.getpixel((CELLA - 2, i)))
    for i in range(CELLA):
        lastre.putpixel((i, CELLA - 1), lastre.getpixel((i, CELLA - 2)))
    x0, _, y0, _ = riquadro
    out = Image.new("RGB", (CELLA, CELLA))
    for y in range(CELLA):
        for x in range(CELLA):
            out.putpixel((x, y), lastre.getpixel(((x - x0) % CELLA, (y - y0) % CELLA)))
    return out


def con_lastre(ghiaia: Image.Image, maschera: str, riquadro, lastre: Image.Image, e_neve) -> Image.Image:
    """La forma con la pietra sostituita dalle lastre allineate e contenuta fra il riquadro ristretto di NUCLEO e
    allargato di SBORDO_MAX (margini che si stringono fino a zero verso i bordi della cella); la neve disegnata resta
    (bordi e chiazze chiuse)."""
    x0, x1, y0, y1 = riquadro

    def dentro(x, y, m):
        """(x, y) nel sentiero ideale della maschera, col riquadro allargato di m (negativo: ristretto)."""
        if x0 - m <= x < x1 + m and y0 - m <= y < y1 + m:
            return True
        if x0 - m <= x < x1 + m and (("N" in maschera and y < y1) or ("S" in maschera and y >= y0)):
            return True
        if y0 - m <= y < y1 + m and (("O" in maschera and x < x1) or ("E" in maschera and x >= x0)):
            return True
        return False

    tutte = [(x, y) for y in range(CELLA) for x in range(CELLA)]
    pietra = {p for p in tutte if ghiaia.getpixel(p)[3] and not e_neve(ghiaia.getpixel(p))}
    # chiazze: neve chiusa nella pietra disegnata, che non tocca la neve fuori dal sentiero ideale
    neve_dentro = {p for p in tutte if p not in pietra and dentro(*p, 0)}
    chiazze, visti = set(), set()
    for p in neve_dentro:
        if p in visti:
            continue
        gruppo, coda, aperta = {p}, [p], False
        visti.add(p)
        while coda:
            x, y = coda.pop()
            for q in ((x + 1, y), (x - 1, y), (x, y + 1), (x, y - 1)):
                if not (0 <= q[0] < CELLA and 0 <= q[1] < CELLA):
                    # sul bordo della cella la vicina in partita è un altro pezzo: la chiazza resterebbe tagliata dritta
                    aperta = True
                    continue
                if q in neve_dentro:
                    if q not in visti:
                        visti.add(q)
                        gruppo.add(q)
                        coda.append(q)
                elif q not in pietra:
                    aperta = True
        if not aperta and len(gruppo) >= CHIAZZA_MIN:
            chiazze |= gruppo
    def margine(x, y, massimo):
        """Il margine concesso cresce dal bordo della cella verso l'interno: sul bordo il sentiero è il riquadro
        esatto, così ogni forma combacia con qualunque vicina."""
        return min(massimo, min(x, y, CELLA - 1 - x, CELLA - 1 - y) // 2)

    finale = {p for p in tutte if dentro(*p, margine(*p, SBORDO_MAX))
              and (p in pietra or dentro(*p, -margine(*p, NUCLEO))) and p not in chiazze}
    # Il bordo della pietra resta quello disegnato (pietra bagnata più scura, briciole di neve): con le lastre fin sul
    # bordo il sentiero sembrava ritagliato con le forbici.
    bordo = {(x, y) for x, y in finale if (x, y) in pietra and any(
        (x + dx, y + dy) not in finale and 0 <= x + dx < CELLA and 0 <= y + dy < CELLA
        for dx in range(-BORDO_DISEGNATO, BORDO_DISEGNATO + 1) for dy in range(-BORDO_DISEGNATO, BORDO_DISEGNATO + 1))}
    out = Image.new("RGBA", (CELLA, CELLA))
    for p in tutte:
        if p in bordo:
            out.putpixel(p, ghiaia.getpixel(p))
        elif p in finale:
            out.putpixel(p, (*lastre.getpixel(p), 255))
        elif ghiaia.getpixel(p)[3] and e_neve(ghiaia.getpixel(p)):
            out.putpixel(p, ghiaia.getpixel(p))
    return out


ALONE_NEVE = 4  # pixel di neve disegnata tenuti attorno alla ghiaia
FORZA_RILIEVO_GHIAIA = 2.5  # quanto sporgono i sassi: altezza = luminosità, pendenza moltiplicata per questo


def rilievo_ghiaia(cella: Image.Image, normal: Image.Image, e_ghiaia) -> None:
    """Normal della ghiaia ricavate dalla luminosità: i sassi chiari sporgono, la terra scura sta sotto. Il rilievo
    dal colore era stato scartato per la neve («troppo plastica»), che qui tiene quello disegnato a mano: vale
    solo sui pixel di ghiaia."""
    h = [[luminanza(cella.getpixel((x, y))) / 255 for x in range(CELLA)] for y in range(CELLA)]
    for y in range(CELLA):
        for x in range(CELLA):
            if not e_ghiaia(x, y):
                continue
            dx = h[y][min(CELLA - 1, x + 1)] - h[y][max(0, x - 1)]
            dy = h[min(CELLA - 1, y + 1)][x] - h[max(0, y - 1)][x]
            # chiaro a destra guarda a ovest, chiaro sotto guarda a nord
            normal.putpixel((x, y), codifica_normal(-dx * FORZA_RILIEVO_GHIAIA, -dy * FORZA_RILIEVO_GHIAIA, 1.0))


def brina_fra_le_pietre(ghiaia: Image.Image, sassi: set) -> set:
    """I pixel azzurri chiusi fra le pietre (almeno 5 vicini su 8 sono pietra): brina e briciole di neve nelle fughe,
    che restano col colore disegnato. Presi per neve, diventavano la neve del pavimento e il lastricato del cortile
    sembrava bucherellato. Il giardino non la usa: le sue grezze sono già approvate così."""
    out = set()
    for y in range(CELLA):
        for x in range(CELLA):
            if (x, y) in sassi or not ghiaia.getpixel((x, y))[3]:
                continue
            vicini = sum((x + dx, y + dy) in sassi for dx in (-1, 0, 1) for dy in (-1, 0, 1) if dx or dy)
            if vicini >= 5:
                out.add((x, y))
    return out


def scrivi_forma(uscita: Path, nome: str, ghiaia: Image.Image, pavimento, palette_neve, tinte, e_neve, prefisso: str,
                 intera: bool) -> None:
    """La forma del sentiero `sentiero_<nome>` sul pavimento: pietra della ghiaia, neve disegnata solo nell'alone, rilievo."""
    pav, pav_n, pav_s = pavimento
    cella, normal, spec = pav.copy(), pav_n.copy(), pav_s.copy()
    neve_q = ghiaia.convert("RGB").quantize(palette=palette_neve, dither=Image.Dither.NONE).convert("RGB")
    # La neve disegnata dal modello resta solo nell'alone attorno alla ghiaia (l'innesto); altrove vale quella
    # del pavimento, che si ripete senza giunture: tenerla tutta lasciava righe dritte sui bordi delle celle.
    sassi = {(x, y) for y in range(CELLA) for x in range(CELLA)
             if ghiaia.getpixel((x, y))[3] and not e_neve(ghiaia.getpixel((x, y)))}
    brina = brina_fra_le_pietre(ghiaia, sassi) if prefisso else set()
    alone = {(x + dx, y + dy) for x, y in sassi for dx in range(-ALONE_NEVE, ALONE_NEVE + 1)
             for dy in range(-ALONE_NEVE, ALONE_NEVE + 1) if dx * dx + dy * dy <= ALONE_NEVE * ALONE_NEVE}
    for y in range(CELLA):
        for x in range(CELLA):
            c = ghiaia.getpixel((x, y))
            if not c[3]:
                continue
            if e_neve(c) and (x, y) not in alone and (x, y) not in brina:
                continue
            if e_neve(c) and (x, y) not in brina:
                cella.putpixel((x, y), neve_q.getpixel((x, y)))  # neve disegnata, colori del pavimento
            else:
                cella.putpixel((x, y), c[:3])
                normal.putpixel((x, y), (128, 128, 255))
                spec.putpixel((x, y), (0, 0, 0))
    if intera:
        cella = senza_puntini(cella, set(tinte))
    rilievo_ghiaia(cella, normal, lambda x, y: (x, y) in sassi or (x, y) in brina)
    cella.save(uscita / f"sentiero_{nome}.png")
    normal.save(uscita / f"sentiero_{nome}_normal.png")
    spec.save(uscita / f"sentiero_{nome}_spec.png")


def sentiero(uscita: Path, pavimento: Path, incrocio_scelto: str, intera: bool = False) -> None:
    """Le 16 forme del sentiero (grezze più recenti in .grezze/sentiero-<maschera>, l'incrocio scelto in
    .grezze/sentiero-incrocio) a 72×72. Dalle grezze si prendono **solo i sassi**: la neve è quella del pavimento
    approvato, pixel per pixel, con il suo rilievo, così accanto al sentiero è identica a quella intorno
    (la neve ridisegnata dal modello era diversa e, col rilievo piatto, piatta).
    - la ghiaia scende di ABBASSA_SENTIERO pixel (secondo l'ambientazione), dove camminano i piedi; il tratto che resta scoperto in alto,
      se c'è il braccio nord, si prende dal fondo del braccio vero dell'incrocio (ripetere una riga dava strisce);
    - su ogni lato, per BANDA_BORDO pixel, la ghiaia è quella dell'incrocio se il braccio c'è e nessuna se non
      c'è: ogni forma si raccorda con le vicine qualunque sia la sua grezza;
    - rilievo: quello del pavimento sulla neve, piatto e senza lucido sulla ghiaia.
    Con `intera` si tiene anche la neve disegnata dal modello accanto al sentiero (riportata ai colori del
    pavimento), come per le celle d'erba approvate: l'innesto nella neve resta quello del disegno.
    L'incrocio si dà come nome del file (giardino) o come `<prefisso>sentiero-incrocio/<file>` per le altre
    ambientazioni («a2-sentiero-incrocio/…»); per un'ambientazione coi gruppi (SENTIERO_A_GRUPPI) si dà solo il prefisso
    («a2-»): le forme si cercano nelle cartelle con lo stesso prefisso, e una forma mai
    generata non si scrive (il gioco ripiega sul pavimento; si disegna solo ciò che i livelli usano)."""
    grezze = Path(__file__).resolve().parent / ".grezze"
    if incrocio_scelto in SENTIERO_A_GRUPPI:
        return sentiero_da_gruppi(uscita, pavimento, incrocio_scelto, grezze)
    cartella_incrocio, _, incrocio_scelto = incrocio_scelto.rpartition("/")
    cartella_incrocio = cartella_incrocio or "sentiero-incrocio"
    prefisso = cartella_incrocio.removesuffix("sentiero-incrocio")
    if prefisso in SENTIERO_A_GRUPPI:
        raise SystemExit(f"il sentiero di «{prefisso}» viene dai gruppi: passa solo il prefisso, «{prefisso}»")
    if prefisso not in SOGLIA_BLU_NEVE:
        raise SystemExit(f"prefisso «{prefisso}» senza soglia di blu: aggiungilo a SOGLIA_BLU_NEVE")
    soglia = SOGLIA_BLU_NEVE[prefisso]
    abbassa_di = ABBASSA_SENTIERO[prefisso]

    def e_neve(c) -> bool:
        return c[2] - c[0] > soglia

    def ultima(cartella: str) -> Path | None:
        """La grezza più recente di quella forma fra quelle fatte dall'incrocio scelto."""
        fatte = sorted((grezze / cartella).glob(f"*-da-{Path(incrocio_scelto).stem}.png"))
        return fatte[-1] if fatte else None

    def riduci(f: Path) -> Image.Image:
        return prevalente_a_blocchi(Image.open(f).convert("RGB").crop(
            (BORDO_GREZZA, BORDO_GREZZA, 1024 - BORDO_GREZZA, 1024 - BORDO_GREZZA)), CELLA)

    def abbassa(im: Image.Image, nord: Image.Image | None) -> Image.Image:
        """La ghiaia (pixel non neve) spostata in giù; sopra, il fondo del braccio di `nord` se c'è."""
        out = Image.new("RGBA", (CELLA, CELLA))
        for y in range(CELLA):
            sy = y - abbassa_di
            fonte = im
            if sy < 0:
                if nord is None:
                    continue
                fonte, sy = nord, sy + CELLA
            for x in range(CELLA):
                c = fonte.getpixel((x, sy))
                if intera or not e_neve(c):
                    out.putpixel((x, y), (*c, 255))
        return out

    pav = Image.open(pavimento).convert("RGB")
    base = pavimento.with_suffix("")
    pav_n = Image.open(f"{base}_normal.png").convert("RGB")
    pav_s = Image.open(f"{base}_spec.png").convert("RGB")
    def allarga(g: Image.Image) -> Image.Image:
        for _ in range(ALLARGA_SENTIERO):
            prima = g.copy()
            for y in range(CELLA):
                for x in range(CELLA):
                    if prima.getpixel((x, y))[3]:
                        continue
                    for dx, dy in ((0, 1), (0, -1), (1, 0), (-1, 0)):
                        x1, y1 = x + dx, y + dy
                        if 0 <= x1 < CELLA and 0 <= y1 < CELLA and prima.getpixel((x1, y1))[3]:
                            # il sasso tre passi più dentro, se c'è: ripete la tessitura invece di una tinta sola
                            x2, y2 = x + 3 * dx, y + 3 * dy
                            dentro = 0 <= x2 < CELLA and 0 <= y2 < CELLA and prima.getpixel((x2, y2))[3]
                            g.putpixel((x, y), prima.getpixel((x2, y2) if dentro else (x1, y1)))
                            break
        return g

    tinte = sorted({pav.getpixel((x, y)) for y in range(CELLA) for x in range(CELLA)})
    palette_neve = Image.new("P", (1, 1))
    palette_neve.putpalette([v for t in tinte for v in t] + [0, 0, 0] * (256 - len(tinte)))
    incrocio_grezzo = riduci(grezze / cartella_incrocio / incrocio_scelto)
    incrocio = allarga(abbassa(incrocio_grezzo, incrocio_grezzo))
    b = BANDA_BORDO
    lati = {"N": (0, 0, CELLA, b), "S": (0, CELLA - b, CELLA, CELLA), "O": (0, 0, b, CELLA), "E": (CELLA - b, 0, CELLA, CELLA)}
    vuoto = Image.new("RGBA", (CELLA, CELLA))
    uscita.mkdir(parents=True, exist_ok=True)
    fatte = 0
    for m in MASCHERE_SENTIERO:
        grezza = None if m == "NESO" else ultima(f"{prefisso}sentiero-{m}")
        if m != "NESO" and grezza is None:
            if not prefisso:
                raise SystemExit(f"manca la grezza della forma {m} fatta da {incrocio_scelto}")
            # le ambientazioni nuove fanno solo le forme che i livelli usano: una forma vecchia non resta accanto
            for vecchio in uscita.glob(f"sentiero_{m}*.png"):
                vecchio.unlink()
            continue
        fatte += 1
        ghiaia = incrocio.copy() if m == "NESO" else allarga(abbassa(riduci(grezza),
                                                                     incrocio_grezzo if "N" in m else None))
        for lato, box in lati.items():
            ghiaia.paste((incrocio if lato in m else vuoto).crop(box), box[:2])
        for box in ((0, 0, b, b), (CELLA - b, 0, CELLA, b), (0, CELLA - b, b, CELLA), (CELLA - b, CELLA - b, CELLA, CELLA)):
            ghiaia.paste(vuoto.crop(box), box[:2])
        scrivi_forma(uscita, m, ghiaia, (pav, pav_n, pav_s), palette_neve, tinte, e_neve, prefisso, intera)
    print(f"{fatte} forme in {uscita}")


def sentiero_da_gruppi(uscita: Path, pavimento: Path, prefisso: str, grezze: Path) -> None:
    """Le forme del sentiero da gruppi di 2×2 celle generati insieme (SENTIERO_A_GRUPPI). Ogni gruppo ridotto a 144×144
    si sposta in giù di ABBASSA_SENTIERO righe girando sul bordo (si ripete su sé stesso, quindi resta continuo) e si
    taglia nelle sue celle; poi pietra e neve come in `sentiero`. Si scrivono solo le forme dei gruppi."""
    def e_neve(c) -> bool:
        return c[2] - c[0] > SOGLIA_BLU_NEVE[prefisso]

    abbassa_di = ABBASSA_SENTIERO[prefisso]
    g = generatore()
    disposizioni = g.GRUPPI_SENTIERO[prefisso]
    riquadro = riquadro_sentiero(g.LARGHEZZA_SENTIERO[prefisso], abbassa_di)
    lastre = lastre_allineate(grezze / g.LASTRE_SENTIERO[prefisso], riquadro)
    forme: dict[str, list[Image.Image]] = {}
    for gruppo, nomi in SENTIERO_A_GRUPPI[prefisso].items():
        celle = disposizioni[gruppo]
        for nome in nomi:
            tela = prevalente_a_blocchi(Image.open(grezze / f"{prefisso}sentiero-gruppo-{gruppo}" / nome).convert("RGB"),
                                        2 * CELLA)
            giu = Image.new("RGB", tela.size)
            giu.paste(tela, (0, abbassa_di))
            giu.paste(tela.crop((0, 2 * CELLA - abbassa_di, 2 * CELLA, 2 * CELLA)), (0, 0))
            for gy, riga in enumerate(celle):
                for gx, m in enumerate(riga):
                    if m != "0":
                        forme.setdefault(m, []).append(
                            giu.crop((gx * CELLA, gy * CELLA, (gx + 1) * CELLA, (gy + 1) * CELLA)).convert("RGBA"))
    pav = Image.open(pavimento).convert("RGB")
    base = pavimento.with_suffix("")
    pav_n = Image.open(f"{base}_normal.png").convert("RGB")
    pav_s = Image.open(f"{base}_spec.png").convert("RGB")
    tinte = sorted({pav.getpixel((x, y)) for y in range(CELLA) for x in range(CELLA)})
    palette_neve = Image.new("P", (1, 1))
    palette_neve.putpalette([v for t in tinte for v in t] + [0, 0, 0] * (256 - len(tinte)))
    uscita.mkdir(parents=True, exist_ok=True)
    import re
    for vecchio in uscita.glob("sentiero_*.png"):  # anche le varianti in più di un giro precedente
        if re.fullmatch(r"sentiero_([NESO]+|0)(_\d+)?(_normal|_spec)?", vecchio.stem):
            vecchio.unlink()
    for m, celle in forme.items():
        for k, cella in enumerate(celle, 1):
            ghiaia = con_lastre(cella, m, riquadro, lastre, e_neve)
            nome = m if k == 1 else f"{m}_{k}"
            scrivi_forma(uscita, nome, ghiaia, (pav, pav_n, pav_s), palette_neve, tinte, e_neve, prefisso, False)
    print(f"{sum(map(len, forme.values()))} pezzi di {len(forme)} forme in {uscita}, "
          f"dai gruppi {', '.join(SENTIERO_A_GRUPPI[prefisso])}")


# Rilievo della neve: dossi e avvallamenti larghi e tondi. Ricavato pixel per pixel dal colore, ogni ombra azzurra
# diventava uno scalino e la neve del cortile sembrava «una lastra di ghiaccio strana» coi solchi (02/12/2026): qui
# l'altezza è la luminosità sfumata di RAGGIO_RILIEVO_NEVE pixel, quindi segue le ombre ma senza bordi.
RAGGIO_RILIEVO_NEVE = 5
FORZA_RILIEVO_NEVE = 14.0
LUCIDO_NEVE = 8  # specular del pavimento di neve, come quella del giardino


def neve(cartella: Path, grezza: Path) -> None:
    """Il pavimento di neve di un'ambientazione, da una grezza ripetibile: `Pavimento/pavimento_1` con la neve su una
    palette di COLORI_NEVE colori e senza i puntini isolati (come le celle del giardino), la normal dalla luminosità
    sfumata (dossi tondi, le ombre azzurre sono gli avvallamenti) e la specular grigia bassa del giardino. Il giardino
    tiene invece il rilievo disegnato a mano delle celle di prima (`ambientazione`)."""
    cella = prevalente_a_blocchi(Image.open(grezza).convert("RGB").crop(
        (BORDO_GREZZA, BORDO_GREZZA, 1024 - BORDO_GREZZA, 1024 - BORDO_GREZZA)), CELLA)
    palette = cella.quantize(colors=COLORI_NEVE, method=Image.Quantize.MEDIANCUT, dither=Image.Dither.NONE)
    tinte = {tuple(palette.getpalette()[k * 3:k * 3 + 3]) for k in range(COLORI_NEVE)}
    cella = senza_puntini(palette.convert("RGB"), tinte)
    from PIL import ImageFilter
    # la cella si ripete: si sfuma su tre per tre celle e si tiene quella in mezzo, così i bordi combaciano
    grigia = cella.convert("L")
    tre = Image.new("L", (CELLA * 3, CELLA * 3))
    for ox in range(3):
        for oy in range(3):
            tre.paste(grigia, (ox * CELLA, oy * CELLA))
    sfumata = tre.filter(ImageFilter.GaussianBlur(RAGGIO_RILIEVO_NEVE)).crop((CELLA, CELLA, 2 * CELLA, 2 * CELLA))
    h = [[sfumata.getpixel((x, y)) / 255 for x in range(CELLA)] for y in range(CELLA)]
    normal = Image.new("RGB", (CELLA, CELLA))
    for y in range(CELLA):
        for x in range(CELLA):
            # la cella si ripete: i vicini oltre il bordo sono quelli del lato opposto
            dx = h[y][(x + 1) % CELLA] - h[y][(x - 1) % CELLA]
            dy = h[(y + 1) % CELLA][x] - h[(y - 1) % CELLA][x]
            normal.putpixel((x, y), codifica_normal(-dx * FORZA_RILIEVO_NEVE, -dy * FORZA_RILIEVO_NEVE, 1.0))
    uscita = cartella / "Pavimento"
    uscita.mkdir(parents=True, exist_ok=True)
    cella.save(uscita / "pavimento_1.png")
    normal.save(uscita / "pavimento_1_normal.png")
    Image.new("RGB", (CELLA, CELLA), (LUCIDO_NEVE,) * 3).save(uscita / "pavimento_1_spec.png")
    print(f"pavimento_1: {CELLA}×{CELLA}, neve su {COLORI_NEVE} colori")


# Il pavimento di marmo (ambientazione 3): il modello disegna il materiale, una lastra senza fughe; qui si tagliano le
# lastre e si compongono le celle, con le fughe a codice, così combaciano in qualunque ordine delle varianti. Ogni cella
# disegna solo la fuga in alto e a sinistra: affiancate, ogni fuga resta di un pixel.
# Disposizioni: le lastre di una riga, (larghezza, altezza) in pixel di gioco, e quale materiale prende ciascuna
# (indice nell'ordine dei materiali sulla riga di comando). Nessuna lastra attraversa il bordo della cella: le varianti
# sono scelte dalla posizione, e una lastra a cavallo di due varianti avrebbe le venature spezzate.
DISPOSIZIONI_MARMO = {
    "lastre": [[(72, 72, 0)]],
    "scacchi": [[(36, 36, 0), (36, 36, 1)], [(36, 36, 1), (36, 36, 0)]],
    "corsi": [[(72, 36, 0)], [(36, 36, 0), (36, 36, 0)]],
}
# Il pavimento di marmo di ogni ambientazione: disposizione e grezze di ogni materiale (`genera-immagini.py
# a3-pavimento-marmo-…`). L'atrio (ambientazione 3): scacchiera crema e rosso vino, scelta da Francesco il 17/12/2026 sulle
# foto del gioco fra questa, lastre grandi crema e marmo miele a corsi.
PAVIMENTO_MARMO = {
    3: ("scacchi", [[f"a3-pavimento-marmo-crema/{f}" for f in ("20261217-093825-3.png", "20261217-093826-2.png",
                                                                 "20261217-093829-1.png")],
                    [f"a3-pavimento-marmo-vino/{f}" for f in ("20261217-093820-1.png", "20261217-093823-2.png",
                                                                "20261217-093825-3.png")]]),
}
VARIANTI_MARMO = 8
COLORI_MARMO = 16  # per materiale
# Specular del pavimento (grigia, moltiplica l'alone delle luci): il marmo lucido riflette, la fuga no, lo smusso poco.
LUCIDO_MARMO, LUCIDO_SMUSSO, LUCIDO_FUGA = 170, 80, 0  # a 55 il lucido non si vedeva (17/12/2026)
CHIARO_MASSIMO = 190
SMUSSO = 0.55  # inclinazione della riga di bordo di ogni lastra verso la fuga, come nei muri a conci


def marmo(cartella: Path) -> None:
    """`Pavimento/pavimento_1..VARIANTI_MARMO` con normal e specular, dal marmo dell'ambientazione (PAVIMENTO_MARMO)."""
    import random
    numero = int(cartella.name.removeprefix("ambientazione"))
    if numero not in PAVIMENTO_MARMO:
        raise SystemExit(f"{cartella}: l'ambientazione {numero} non ha il marmo in PAVIMENTO_MARMO")
    disposizione, grezze_per_materiale = PAVIMENTO_MARMO[numero]
    grezze = Path(__file__).resolve().parent / ".grezze"
    materiali = [[grezze / g for g in lista] for lista in grezze_per_materiale]
    righe = DISPOSIZIONI_MARMO[disposizione]
    caso = random.Random(3)
    # Ogni materiale: le sue lastre ridotte a CELLA×CELLA, sulla sua palette.
    sorgenti: list[list[Image.Image]] = []
    for grezze in materiali:
        # Media del blocco e non colore prevalente: il modello disegna le venature più sottili di un pixel di gioco, e il
        # colore prevalente le spezzava in puntini; la media le tiene continue, più tenui, e la palette le riporta piatte.
        celle = [Image.open(g).convert("RGB").crop((BORDO_GREZZA, BORDO_GREZZA, 1024 - BORDO_GREZZA, 1024 - BORDO_GREZZA))
                 .resize((CELLA, CELLA), Image.BOX) for g in grezze]
        foglio = Image.new("RGB", (CELLA * len(celle), CELLA))
        for i, c in enumerate(celle):
            foglio.paste(c, (i * CELLA, 0))
        q = foglio.quantize(colors=COLORI_MARMO, method=Image.Quantize.MEDIANCUT, dither=Image.Dither.NONE).convert("RGB")
        # Il marmo chiaro si tiene sotto CHIARO_MASSIMO di luminanza: accanto a una candela il gioco satura, e un crema
        # quasi bianco diventava una lastra bianca senza venature (17/12/2026).
        chiaro = max(sum(c[q] * w for q, w in enumerate((.299, .587, .114))) for c in q.get_flattened_data())
        if chiaro > CHIARO_MASSIMO:
            q = q.point(lambda v: round(v * CHIARO_MASSIMO / chiaro))
        sorgenti.append([q.crop((i * CELLA, 0, (i + 1) * CELLA, CELLA)) for i in range(len(celle))])
    # La fuga: il tono più scuro di ogni materiale, scurito ancora.
    fughe = []
    for lastre in sorgenti:
        scuro = min((c for l in lastre for c in l.get_flattened_data()), key=sum)
        fughe.append(tuple(round(v * .55) for v in scuro))

    def lastra(m: int, w: int, h: int) -> Image.Image:
        im = caso.choice(sorgenti[m]).rotate(90 * caso.randrange(4))
        if caso.random() < .5:
            im = im.transpose(Image.FLIP_LEFT_RIGHT)
        x, y = caso.randrange(CELLA - w + 1), caso.randrange(CELLA - h + 1)
        return im.crop((x, y, x + w, y + h))

    uscita = cartella / "Pavimento"
    uscita.mkdir(parents=True, exist_ok=True)
    for vecchio in uscita.glob("pavimento_*.png"):
        vecchio.unlink()
    for k in range(1, VARIANTI_MARMO + 1):
        cella = Image.new("RGB", (CELLA, CELLA))
        normal = Image.new("RGB", (CELLA, CELLA), codifica_normal(0, 0, 1))
        spec = Image.new("RGB", (CELLA, CELLA), (LUCIDO_MARMO,) * 3)
        y0 = 0
        for riga in righe:
            x0 = 0
            for w, h, m in riga:
                cella.paste(lastra(m, w, h), (x0, y0))
                for x in range(x0, x0 + w):
                    for y in range(y0, y0 + h):
                        if x == x0 or y == y0:  # la fuga: in alto e a sinistra di ogni lastra
                            cella.putpixel((x, y), fughe[m])
                            spec.putpixel((x, y), (LUCIDO_FUGA,) * 3)
                            continue
                        nx = -SMUSSO if x == x0 + 1 else SMUSSO if x == x0 + w - 1 else 0
                        ny = -SMUSSO if y == y0 + 1 else SMUSSO if y == y0 + h - 1 else 0
                        if nx or ny:
                            normal.putpixel((x, y), codifica_normal(nx, ny, 1.0))
                            spec.putpixel((x, y), (LUCIDO_SMUSSO,) * 3)
                x0 += w
            y0 += riga[0][1]
        cella.save(uscita / f"pavimento_{k}.png")
        normal.save(uscita / f"pavimento_{k}_normal.png")
        spec.save(uscita / f"pavimento_{k}_spec.png")
    print(f"pavimento_1..{VARIANTI_MARMO}: marmo a {disposizione}, {len(materiali)} materiali")


# Il parquet della galleria degli antenati (ambientazione 4): il modello disegna il legno, una tavola senza giunture
# (`genera-immagini.py a4-legno-…`); la spina di pesce la compone il codice, coi listelli dritti (scelta di Francesco,
# 24/12/2026): in diagonale una fuga larga un pixel è fatta di pixel che si toccano solo per lo spigolo, e si vedeva a
# puntini. Il disegno si ripete ogni cella perché larghezza e lunghezza dividono CELLA, e CELLA è il doppio della
# lunghezza. Una tavola che attraversa il bordo della cella è la stessa in tutte le varianti, altrimenti si spezzerebbe a
# ogni giuntura: cambiano solo quelle tutte dentro.
PARQUET_LARGA, PARQUET_LUNGA = 9, 36
PARQUET_VARIANTI = 8
COLORI_PARQUET = 16
PARQUET_TONO = (.86, 1.1)  # ogni tavola ha un tono suo, o la spina di pesce al buio non si legge
LUCIDO_PARQUET = 70  # cera vecchia: meno del marmo dell'atrio (LUCIDO_MARMO)
# Rovere color miele per il pavimento (scelta di Francesco, 24/12/2026); le cime dei muri sono di noce, come le boiserie.
PARQUET_LEGNO = {4: [f"a4-legno-miele/{f}" for f in ("20261224-161912-1.png", "20261224-161912-2.png")]}
CIME_LEGNO = {4: [f"a4-legno-noce/{f}" for f in ("20261224-161904-1.png", "20261224-161909-2.png")]}


def tavola_del_parquet(x: int, y: int) -> tuple[tuple[int, int, int], int, int]:
    """La tavola del pixel (x, y), anche fuori dalla cella: (verso, angolo x, angolo y), e il punto lungo e di traverso."""
    w, l = PARQUET_LARGA, PARQUET_LUNGA
    # Il reticolo della spina di pesce è generato da (w, w) e (l, -l); ogni passo ha una tavola per verso.
    for m in range((x - y) // (2 * l) - 2, (x - y) // (2 * l) + 3):
        for verso, (a, b), (lx, ly) in ((0, (0, 0), (l, w)), (1, (0, w), (w, l))):
            for k in range((x - m * l - a) // w - l // w, (x - m * l - a) // w + 1):
                x0, y0 = k * w + m * l + a, k * w - m * l + b
                if x0 <= x < x0 + lx and y0 <= y < y0 + ly:
                    dx, dy = x - x0, y - y0
                    return (verso, x0, y0), (dx if verso == 0 else dy), (dy if verso == 0 else dx)
    raise AssertionError(f"nessuna tavola in {x, y}")


def parquet(cartella: Path) -> None:
    """`Pavimento/pavimento_1..PARQUET_VARIANTI` con normal e specular, dal legno dell'ambientazione (PARQUET_LEGNO)."""
    import random
    numero = int(cartella.name.removeprefix("ambientazione"))
    grezze = [Path(__file__).resolve().parent / ".grezze" / g for g in PARQUET_LEGNO[numero]]
    celle = [Image.open(g).convert("RGB").crop((BORDO_GREZZA, BORDO_GREZZA, 1024 - BORDO_GREZZA, 1024 - BORDO_GREZZA))
             .resize((CELLA, CELLA), Image.BOX) for g in grezze]
    foglio = Image.new("RGB", (CELLA * len(celle), CELLA))
    for i, c in enumerate(celle):
        foglio.paste(c, (i * CELLA, 0))
    foglio = foglio.quantize(colors=COLORI_PARQUET, method=Image.Quantize.MEDIANCUT, dither=Image.Dither.NONE).convert("RGB")
    sorgenti = [foglio.crop((i * CELLA, 0, (i + 1) * CELLA, CELLA)) for i in range(len(celle))]
    fuga = tuple(round(v * .5) for v in min(foglio.get_flattened_data(), key=sum))

    # Le tavole della cella: quella che esce da un lato rientra dall'altro, quindi ha un nome solo.
    pixel = {}
    attraversa = set()
    for y in range(CELLA):
        for x in range(CELLA):
            (verso, x0, y0), lungo, largo = tavola_del_parquet(x, y)
            nome = (verso, x0 % CELLA, y0 % CELLA)
            pixel[x, y] = (nome, lungo, largo)
            if (x0 // CELLA, y0 // CELLA) != (0, 0):
                attraversa.add(nome)
    uscita = cartella / "Pavimento"
    uscita.mkdir(parents=True, exist_ok=True)
    for vecchio in uscita.glob("pavimento_*.png"):
        vecchio.unlink()
    nomi = sorted({n for n, _, _ in pixel.values()})

    def taglio(caso):
        return (caso.choice(sorgenti), caso.randrange(CELLA - PARQUET_LUNGA), caso.randrange(CELLA - PARQUET_LARGA),
                caso.uniform(*PARQUET_TONO))

    fissi = {n: taglio(random.Random(f"fissa {n}")) for n in nomi}
    for k in range(1, PARQUET_VARIANTI + 1):
        tagli = {n: fissi[n] if n in attraversa else taglio(random.Random(f"{k} {n}")) for n in nomi}
        cella = Image.new("RGB", (CELLA, CELLA))
        normal = Image.new("RGB", (CELLA, CELLA), codifica_normal(0, 0, 1))
        spec = Image.new("RGB", (CELLA, CELLA), (LUCIDO_PARQUET,) * 3)
        for (x, y), (nome, lungo, largo) in pixel.items():
            if lungo == 0 or largo == 0:
                cella.putpixel((x, y), fuga)
                spec.putpixel((x, y), (0, 0, 0))
                continue
            im, ox, oy, tono = tagli[nome]
            c = im.getpixel((ox + lungo, oy + largo))
            cella.putpixel((x, y), tuple(min(255, round(v * tono)) for v in c))
            # il bordo lungo guarda la fuga accanto
            lato = -1 if largo in (1, 2) else 1 if largo >= PARQUET_LARGA - 2 else 0
            if lato:
                s = lato * SMUSSO
                nx, ny = (0, s) if nome[0] == 0 else (s, 0)
                normal.putpixel((x, y), codifica_normal(nx, ny, 1.0))
                spec.putpixel((x, y), (LUCIDO_PARQUET // 2,) * 3)
        cella.save(uscita / f"pavimento_{k}.png")
        normal.save(uscita / f"pavimento_{k}_normal.png")
        spec.save(uscita / f"pavimento_{k}_spec.png")
    print(f"pavimento_1..{PARQUET_VARIANTI}: parquet a spina di pesce, {len(nomi)} tavole, "
          f"{len(nomi) - len(attraversa)} cambiano da una variante all'altra")


CIMA_GALLERIA_ASSE = 24  # le assi di noce che chiudono i muri visti dall'alto, larghe quanto il muro verticale


# La galleria degli antenati, tutta: pezzo → grezza scelta (`genera-immagini.py a4-…`). Il muro è il damasco scelto da
# Francesco (24/12/2026); quasi sempre intero, a volte macchiato, di rado strappato: il gioco sceglie a sorte fra i file.
GALLERIA_MURI = ["a4-muro-damasco/20261224-161913-1.png"] * 3 + ["a4-muro-consumata-macchie/20261224-162710-1.png",
                 "a4-muro-consumata-macchie/20261224-162708-2.png", "a4-muro-consumata-strappo/20261224-162712-1.png"]
GALLERIA_PILASTRO = "a4-pilastro/20261224-162700-2.png"
GALLERIA_SPECIALI = {1: "a4-speciale-1/20261224-165601-1.png", 2: "a4-speciale-2/20261224-162718-2.png",
                     3: "a4-speciale-3/20261224-162714-1.png", 4: "a4-speciale-4/20261224-162718-2.png"}
TELA_BUCATA = ((17, 54), (18, 53))  # colonne e righe della tela dentro la cornice dello speciale 1
GALLERIA_PORTE = {"ingresso": ("a4-porta-wall_ingresso_closed/20261224-162714-1.png",
                               "a4-porta-wall_ingresso_open/20261224-162822-2.png"),
                  "uscita": ("a4-porta-wall_uscita_closed/20261224-162708-1.png",
                             "a4-porta-wall_uscita_open/20261224-162822-2.png")}
GALLERIA_LUCINA = "a4-oggetto-lucina/20261224-162658-2.png"
GALLERIA_LANTERNA = "a4-oggetto-lanterna/20261224-162658-1.png"
GALLERIA_CADUTO = "a4-oggetto-object_passable_1/20261224-162704-2.png"


def ricomponi(cartella: Path, numero: int, scelte: list[str]) -> None:
    """Svuota la cartella dell'ambientazione per rifarla da capo, solo se è la sua e se ci sono tutte le grezze: non stanno nel
    repository, e senza non la si potrebbe rifare."""
    import shutil
    if cartella.name != f"ambientazione{numero}":
        raise SystemExit(f"{cartella}: serve la cartella ambientazione{numero}")
    mancanti = sorted({g for g in scelte if not (Path(__file__).resolve().parent / ".grezze" / g).is_file()})
    if mancanti:
        raise SystemExit("mancano le grezze: " + ", ".join(mancanti))
    if cartella.exists():
        shutil.rmtree(cartella)


def arco_davanti(cartella: Path, porta: str, nome: str) -> None:
    """`wall_<porta>_up`, l'arco che passa davanti a Mark sotto la porta: solo ciò che sta fermo nel pezzo chiuso, fino a dove
    l'arco arriva agli stipiti."""
    im, tela = Image.open(cartella / f"wall_{porta}_closed.png").convert("RGBA"), Image.new("RGBA", ARCO_TELA)
    for y in range(FERMI_PORTE[nome][3]):
        for x in range(CELLA):
            if fermo_porta(nome, x, y):
                tela.putpixel((x, y + ARCO_SOPRA), im.getpixel((x, y)))
    tela.save(cartella / f"wall_{porta}_up.png")


def galleria(cartella: Path) -> None:
    """Tutta l'ambientazione 4 dalle grezze scelte, luce compresa: si rilancia da capo a ogni scelta cambiata."""
    import tempfile
    grezze = Path(__file__).resolve().parent / ".grezze"
    ricomponi(cartella, 4, [*PARQUET_LEGNO[4], *CIME_LEGNO[4], *GALLERIA_MURI, GALLERIA_PILASTRO, *GALLERIA_SPECIALI.values(),
                            *(g for coppia in GALLERIA_PORTE.values() for g in coppia), GALLERIA_LUCINA, GALLERIA_LANTERNA,
                            GALLERIA_CADUTO])
    parquet(cartella)
    cime_galleria(cartella)
    muro = cartella / "RandomWalls" / "wall_horizontal_1.png"
    for k, g in enumerate(GALLERIA_MURI, 1):
        # i bordi di tutti i pezzi sono quelli del primo, così si affiancano in qualunque ordine
        pezzo_atrio(grezze / g, cartella / "RandomWalls" / f"wall_horizontal_{k}.png", muro if k > 1 else None)
    pezzo_stretto(grezze / GALLERIA_PILASTRO, cartella / "RandomPillars" / "pillar_1.png", 30)
    for k, g in GALLERIA_SPECIALI.items():
        pezzo_atrio(grezze / g, cartella / "SpecialWalls" / f"wall_special_{k}.png", muro, intaglio=True)
    # i buchi della tela marcia: sul bordo il magenta si mescola al bruno, e resterebbe un alone viola
    bucato = cartella / "SpecialWalls" / "wall_special_1.png"
    im = Image.open(bucato).convert("RGBA")
    for y in range(*TELA_BUCATA[1]):
        for x in range(*TELA_BUCATA[0]):
            c = im.getpixel((x, y))
            if c[2] > c[1] + 10 and c[0] > c[1] + 20:
                im.putpixel((x, y), (0, 0, 0, 0))
    im.save(bucato)
    # il drappo del lutto: accanto a un candelabro la luce moltiplica i colori fino a quasi quattro volte, e il nero
    # disegnato diventava un lenzuolo grigio
    drappo = cartella / "SpecialWalls" / "wall_special_4.png"
    im = Image.open(drappo).convert("RGBA")
    im.putdata([tuple(round(v * .55) for v in c[:3]) + (c[3],) if max(c[:3]) - min(c[:3]) < 16 else c
                for c in im.get_flattened_data()])
    im.save(drappo)
    for porta, (chiusa, aperta) in GALLERIA_PORTE.items():
        nome = f"galleria-{porta}"
        c, a = (cartella / f"wall_{porta}_{stato}.png" for stato in ("closed", "open"))
        pezzo_atrio(grezze / chiusa, c, intaglio=True)
        pezzo_atrio(grezze / aperta, a, intaglio=True)
        porta_animata(nome, "chiusura" if porta == "ingresso" else "apertura", cartella, c, a)
        arco_davanti(cartella, porta, nome)
    with tempfile.TemporaryDirectory() as t:
        oggetto(grezze / GALLERIA_LUCINA, Path(t) / "lucina.png", 56, (48, 80), 64)
        lucina(Path(t) / "lucina.png", cartella)
        oggetto(grezze / GALLERIA_LANTERNA, Path(t) / "lanterna.png", 24, (32, 32), 28)
        # la piastra sullo stipite e la candela verso la tappezzeria: sull'oro dello stipite la fiamma non si vedeva
        lanterna = Path(t) / "lanterna.png"
        Image.open(lanterna).transpose(Image.FLIP_LEFT_RIGHT).save(lanterna)
        lanterna_portone(lanterna, cartella, scoperta=True)
    oggetto(grezze / GALLERIA_CADUTO, cartella / "Objects" / "object_passable_1.png", 42, (72, 80), 50)  # in alto: a 66 il muro a sud ne copriva metà
    luce(cartella)
    vano_trasparente(cartella)


def pezzo_stretto(grezza: Path, uscita: Path, largo: int) -> None:
    """Come `pezzo_atrio`, per un pezzo più stretto della cella: l'ingombro è tutto ciò che non è magenta."""
    im = Image.open(grezza).convert("RGBA")
    magenta = lambda c: c[0] > 170 and c[2] > 170 and c[1] < 110
    maschera = Image.new("L", im.size)
    maschera.putdata([0 if magenta(c) else 255 for c in im.get_flattened_data()])
    im = im.crop(maschera.getbbox())
    passo_x, passo_y = im.width / largo, im.height / CELLA
    out = Image.new("RGBA", (largo, CELLA))
    for j in range(CELLA):
        for i in range(largo):
            cs = list(im.crop((int(i * passo_x) + 2, int(j * passo_y) + 2, int((i + 1) * passo_x) - 2,
                               int((j + 1) * passo_y) - 2)).get_flattened_data())
            pieni = [c for c in cs if not magenta(c)]
            if len(pieni) * 2 < len(cs):
                continue
            k = Counter((c[0] // 8, c[1] // 8, c[2] // 8) for c in pieni).most_common(1)[0][0]
            sel = [c for c in pieni if (c[0] // 8, c[1] // 8, c[2] // 8) == k]
            out.putpixel((i, j), tuple(sum(c[t] for c in sel) // len(sel) for t in range(3)) + (255,))
    uscita.parent.mkdir(parents=True, exist_ok=True)
    out.save(uscita)


def cime_galleria(cartella: Path) -> None:
    """`RandomWalls/wall_vertical_1..2` e `Massa/massa_1..4`: la cima dei muri della galleria vista dall'alto, assi di
    noce scure come la fascia in cima ai pezzi di muro. Ogni bordo della cella è una fuga, come in `massa_atrio`,
    così le varianti si affiancano in qualunque ordine. Normal e lucido: `luce`."""
    import random
    numero = int(cartella.name.removeprefix("ambientazione"))
    sorgenti = [Image.open(Path(__file__).resolve().parent / ".grezze" / g).convert("RGB")
                .crop((BORDO_GREZZA, BORDO_GREZZA, 1024 - BORDO_GREZZA, 1024 - BORDO_GREZZA)).resize((CELLA, CELLA), Image.BOX)
                .quantize(colors=COLORI_PARQUET, method=Image.Quantize.MEDIANCUT, dither=Image.Dither.NONE).convert("RGB")
                for g in CIME_LEGNO[numero]]
    fuga = (16, 9, 8, 255)

    def asse(caso, w: int) -> Image.Image:
        y = caso.randrange(CELLA - CIMA_GALLERIA_ASSE + 1)
        im = caso.choice(sorgenti).crop((0, y, CELLA, y + CIMA_GALLERIA_ASSE))
        if caso.random() < .5:
            im = im.transpose(Image.FLIP_LEFT_RIGHT)
        x, t = caso.randrange(CELLA - w + 1), TONO_CIMA * caso.uniform(.9, 1.1)
        im = im.crop((x, 0, x + w, CIMA_GALLERIA_ASSE)).point(lambda v: round(v * t)).convert("RGBA")
        for x in range(w):
            im.putpixel((x, 0), fuga)
        for y in range(CIMA_GALLERIA_ASSE):
            im.putpixel((0, y), fuga)
        return im

    muri, massa_dir = cartella / "RandomWalls", cartella / "Massa"
    for d, schema in ((muri, "wall_vertical_*.png"), (massa_dir, "massa_*.png")):
        d.mkdir(parents=True, exist_ok=True)
        for vecchio in d.glob(schema):
            vecchio.unlink()
    for k in range(1, 3):
        im = asse(random.Random(20 + k), CELLA).transpose(Image.ROTATE_270)
        for y in range(CELLA):  # i due fianchi
            im.putpixel((0, y), fuga)
            im.putpixel((CIMA_GALLERIA_ASSE - 1, y), fuga)
        im.save(muri / f"wall_vertical_{k}.png")
    for k in range(1, 5):
        caso = random.Random(60 + k)
        im = Image.new("RGBA", (CELLA, CELLA))
        for y0 in range(0, CELLA, CIMA_GALLERIA_ASSE):
            taglio = caso.choice((CELLA, 24, 36, 48))
            im.paste(asse(caso, taglio), (0, y0))
            if taglio < CELLA:
                im.paste(asse(caso, CELLA - taglio), (taglio, y0))
        im.save(massa_dir / f"massa_{k}.png")
    print(f"cime dei muri di noce: {muri}, {massa_dir}")


# La forgia (ambientazione 5): il modello disegna i materiali, un pezzo solo senza giunture (`genera-immagini.py
# a5-materiale-…`); lastre, mattoni, chiodi e carbone li compone il codice. Pavimento scelto da Francesco (25/12/2026): lastre di
# ferro sulla terra nera di carbone, e mattoni refrattari chiari dove una lastra manca. I mattoni rossi solo nei muri: a terra
# anche loro, pavimento e muro si confondevano.
FORGIA_FERRO = [f"a5-materiale-ferro/{f}" for f in ("20261225-173526-2.png", "20261225-173527-1.png")]
FORGIA_TERRA = ["a5-materiale-terra/20261225-175735-2.png"]
FORGIA_REFRATTARIO = [f"a5-materiale-refrattario/{f}" for f in ("20261225-175727-2.png", "20261225-175831-1.png")]
MATTONE_LARGO, MATTONE_ALTO = 24, 11
FERRO_TONO, REFRATTARIO_TONO = (.85, 1.05), (.5, .68)
COLORI_FORGIA = 16  # per materiale
LUCIDO_FERRO, LUCIDO_MATTONE, LUCIDO_TERRA, LUCIDO_SCAGLIA = 35, 12, 4, 120
FORGIA_VARIANTI = 8
# Le lastre di ogni variante, (x, y, largo, alto): tutte dentro la cella, quindi le varianti si affiancano in qualunque ordine.
FORGIA_LASTRE = {
    1: [(2, 3, 68, 65)],
    2: [(3, 2, 66, 32), (1, 37, 69, 33)],
    3: [(2, 2, 32, 67), (37, 4, 33, 66)],
    4: [(2, 3, 44, 66), (49, 2, 21, 32)],
    5: [(3, 3, 67, 31), (2, 37, 32, 32)],
    6: [(2, 2, 40, 31), (3, 36, 66, 33)],
    7: [(37, 2, 33, 32), (2, 37, 31, 33), (36, 37, 34, 32)],
    8: [(3, 2, 67, 33)],
}
FORGIA_RIPARI = {5: (38, 37, 32, 33), 7: (2, 2, 32, 33), 8: (3, 38, 66, 33)}
FORGIA_CARBONI = 5  # pezzi per variante, sulla terra scoperta; le scaglie di ferro sono il doppio


def materiale_forgia(grezze: list[str]) -> list[Image.Image]:
    """Le grezze di un materiale ridotte a CELLA×CELLA su una palette comune."""
    celle = [Image.open(Path(__file__).resolve().parent / ".grezze" / g).convert("RGB")
             .crop((BORDO_GREZZA, BORDO_GREZZA, 1024 - BORDO_GREZZA, 1024 - BORDO_GREZZA)).resize((CELLA, CELLA), Image.BOX)
             for g in grezze]
    foglio = Image.new("RGB", (CELLA * len(celle), CELLA))
    for i, c in enumerate(celle):
        foglio.paste(c, (i * CELLA, 0))
    foglio = foglio.quantize(colors=COLORI_FORGIA, method=Image.Quantize.MEDIANCUT, dither=Image.Dither.NONE).convert("RGB")
    return [foglio.crop((i * CELLA, 0, (i + 1) * CELLA, CELLA)) for i in range(len(celle))]


def ritaglio_forgia(caso, sorgenti: list[Image.Image], w: int, h: int, tono: float) -> Image.Image:
    im = caso.choice(sorgenti).rotate(90 * caso.randrange(4))
    x, y = caso.randrange(CELLA - w + 1), caso.randrange(CELLA - h + 1)
    return im.crop((x, y, x + w, y + h)).point(lambda v: min(255, round(v * tono)))


def chiodo(cella: Image.Image, normal: Image.Image | None, x: int, y: int) -> None:
    """Un chiodo ribattuto di 3×3 pixel con angolo in (x, y): la testa tonda sporge, con l'ombra sotto a destra."""
    base = cella.getpixel((x, y))
    for j in range(3):
        for i in range(3):
            k = 1.35 if (i, j) == (0, 0) or (i, j) == (1, 0) or (i, j) == (0, 1) else .6 if i + j >= 3 else 1.1
            cella.putpixel((x + i, y + j), tuple(min(255, round(v * k)) for v in base[:3]) + tuple(base[3:]))
            if normal:
                normal.putpixel((x + i, y + j), codifica_normal((i - 1) * .7, (j - 1) * .7, 1.0))


def terra_battuta(sorgente: Image.Image, dentro: Image.Image) -> Image.Image:
    """Una cella di terra che si ripete: lungo i bordi `sorgente` spostata di mezza cella (lì è continua con sé stessa), e
    all'interno `dentro`, lungo un confine mosso. Tutte le varianti hanno così gli stessi bordi."""
    out = Image.new("RGB", (CELLA, CELLA))
    for y in range(CELLA):
        for x in range(CELLA):
            bordo = min(x, y, CELLA - 1 - x, CELLA - 1 - y) < 7 + 2 * math.sin(x * .9) + 2 * math.sin(y * 1.3)
            out.putpixel((x, y), sorgente.getpixel(((x + CELLA // 2) % CELLA, (y + CELLA // 2) % CELLA)) if bordo
                         else dentro.getpixel((x, y)))
    return out


def pavimento_forgia(cartella: Path) -> None:
    """`Pavimento/pavimento_1..FORGIA_VARIANTI` con normal e specular."""
    import random

    from PIL import ImageFilter
    ferro, refrattario = materiale_forgia(FORGIA_FERRO), materiale_forgia(FORGIA_REFRATTARIO)
    terra = materiale_forgia(FORGIA_TERRA)[0]
    uscita = cartella / "Pavimento"
    uscita.mkdir(parents=True, exist_ok=True)
    for vecchio in uscita.glob("pavimento_*.png"):
        vecchio.unlink()
    for k in range(1, FORGIA_VARIANTI + 1):
        caso = random.Random(500 + k)
        cella = terra_battuta(terra, terra.rotate(90 * (k % 4)))
        # il rilievo della terra, dalla luminosità sfumata: dal colore pixel per pixel ogni granello diventa un solco
        largo = Image.new("L", (CELLA * 3, CELLA * 3))
        for i in range(9):
            largo.paste(cella.convert("L"), (i % 3 * CELLA, i // 3 * CELLA))
        alto = largo.filter(ImageFilter.GaussianBlur(1.5)).crop((CELLA - 1, CELLA - 1, CELLA * 2 + 1, CELLA * 2 + 1)).load()
        normal = Image.new("RGB", (CELLA, CELLA))
        for y in range(CELLA):
            for x in range(CELLA):
                normal.putpixel((x, y), codifica_normal((alto[x, y + 1] - alto[x + 2, y + 1]) / 24,
                                                        (alto[x + 1, y] - alto[x + 1, y + 2]) / 24, 1.0))
        spec = Image.new("RGB", (CELLA, CELLA), (LUCIDO_TERRA,) * 3)
        coperti = set()  # i pixel della cella sotto lastre e mattoni

        def mattone(x0: int, y0: int, w: int) -> None:
            """Un mattone refrattario con la fuga in alto e a sinistra e il bordo smussato."""
            im = ritaglio_forgia(caso, refrattario, w, MATTONE_ALTO, caso.uniform(*REFRATTARIO_TONO))
            fuga = tuple(round(v * .35) for v in min(im.get_flattened_data(), key=sum))
            for j in range(MATTONE_ALTO):
                for i in range(w):
                    p = (x0 + i, y0 + j)
                    bordo = i == 0 or j == 0
                    nx = -SMUSSO if i == 1 else SMUSSO if i == w - 1 else 0
                    ny = -SMUSSO if j == 1 else SMUSSO if j == MATTONE_ALTO - 1 else 0
                    cella.putpixel(p, fuga if bordo else im.getpixel((i, j)))
                    normal.putpixel(p, codifica_normal(0, 0, 1) if bordo else codifica_normal(nx, ny, 1.0))
                    spec.putpixel(p, (0 if bordo else LUCIDO_MATTONE,) * 3)
                    coperti.add(p)

        def lastra(x0: int, y0: int, w: int, h: int) -> None:
            """Una lastra di ferro posata: spigoli smussati, un pixel d'ombra a destra e sotto, quattro chiodi."""
            im = ritaglio_forgia(caso, ferro, w, h, caso.uniform(*FERRO_TONO))
            for j in range(h + 1):
                for i in range(w + 1):
                    p = (x0 + i, y0 + j)
                    if p[0] >= CELLA or p[1] >= CELLA:
                        continue
                    coperti.add(p)
                    if i == w or j == h:
                        cella.putpixel(p, tuple(round(v * .4) for v in cella.getpixel(p)))
                        continue
                    if i in (0, w - 1) and j in (0, h - 1):
                        continue  # gli angoli battuti
                    nx = -SMUSSO if i == 0 else SMUSSO if i == w - 1 else 0
                    ny = -SMUSSO if j == 0 else SMUSSO if j == h - 1 else 0
                    tono = 1.18 if i == 0 or j == 0 else .72 if i == w - 1 or j == h - 1 else 1
                    cella.putpixel(p, tuple(min(255, round(v * tono)) for v in im.getpixel((i, j))))
                    normal.putpixel(p, codifica_normal(nx, ny, 1.0))
                    spec.putpixel(p, (LUCIDO_FERRO,) * 3)
            for cx in (x0 + 3, x0 + w - 6):
                for cy in (y0 + 3, y0 + h - 6):
                    chiodo(cella, normal, cx, cy)

        def sparsi(quanti: int, disegno: dict[tuple[int, int], tuple[int, int, int]], lucido: int) -> None:
            """`quanti` pezzetti sulla terra scoperta, lontani dal bordo della cella: di là c'è un'altra variante."""
            posti = [(x, y) for y in range(1, CELLA - 4) for x in range(1, CELLA - 4)
                     if all((x + i, y + j) not in coperti for i, j in disegno)]
            for x, y in caso.sample(posti, min(quanti, len(posti))):
                for (i, j), c in disegno.items():
                    cella.putpixel((x + i, y + j), c)
                    spec.putpixel((x + i, y + j), (lucido,) * 3)

        if k in FORGIA_RIPARI:
            x0, y0, w, h = FORGIA_RIPARI[k]
            for riga in range(h // MATTONE_ALTO):
                x = 0
                while x < w:
                    largo_m = min(w - x, MATTONE_LARGO // 2 if x == 0 and riga % 2 else MATTONE_LARGO)
                    if 0 < w - x - largo_m < 6:  # niente schegge in fondo alla fila
                        largo_m = w - x
                    mattone(x0 + x, y0 + riga * MATTONE_ALTO, largo_m)
                    x += largo_m
        for riquadro in FORGIA_LASTRE[k]:
            lastra(*riquadro)
        nero, luce_carbone, bruno = (12, 11, 13), (74, 72, 80), (24, 21, 22)
        sparsi(FORGIA_CARBONI, {(0, 0): luce_carbone, (1, 0): bruno, (2, 0): nero, (0, 1): bruno, (1, 1): nero, (2, 1): nero,
                                (1, 2): nero}, LUCIDO_MATTONE)
        sparsi(FORGIA_CARBONI * 2, {(0, 0): (112, 118, 128), (1, 0): (78, 84, 94)}, LUCIDO_SCAGLIA)
        cella.save(uscita / f"pavimento_{k}.png")
        normal.save(uscita / f"pavimento_{k}_normal.png")
        spec.save(uscita / f"pavimento_{k}_spec.png")
    print(f"pavimento_1..{FORGIA_VARIANTI}: lastre di ferro, terra e refrattario")


# Il muro della forgia, scelto da Francesco (25/12/2026): mattoni e fascia chiodata di «fasce», e in basso le lastre di «lamiere» ma
# più basse. Le lastre si accorciano togliendo le righe di mezzo, mai ridimensionando: restano i chiodi in cima e in fondo.
FORGIA_MURO = "a5-muro-fasce/20261225-173531-1.png"
FORGIA_ZOCCOLI = [("a5-muro-lamiere/20261225-173539-1.png", 41, 68), ("a5-muro-lamiere/20261225-173538-3.png", 36, 69),
                  ("a5-muro-lamiere/20261225-173530-2.png", 36, 68)]  # grezza, prima riga delle lastre, riga dopo l'ultima
FORGIA_ZOCCOLO_ALTO = 20
FORGIA_CORSI = (22, 52)  # le righe dei mattoni fra la fascia e lo zoccolo


def muri_forgia(cartella: Path) -> None:
    """`RandomWalls/wall_horizontal_1..6`: tre zoccoli, ognuno coi mattoni come sono e specchiati."""
    import tempfile
    grezze, uscita = Path(__file__).resolve().parent / ".grezze", cartella / "RandomWalls"
    uscita.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory() as t:
        pezzo_atrio(grezze / FORGIA_MURO, Path(t) / "muro.png")
        muro = Image.open(Path(t) / "muro.png").convert("RGBA")
        for n, (grezza, su, giu) in enumerate(FORGIA_ZOCCOLI):
            pezzo_atrio(grezze / grezza, Path(t) / "zoccolo.png")
            lastre = Image.open(Path(t) / "zoccolo.png").convert("RGBA")
            meta = (FORGIA_ZOCCOLO_ALTO - 1) // 2
            for specchio in (False, True):
                im = muro.copy()
                if specchio:
                    corsi = muro.crop((0, FORGIA_CORSI[0], CELLA, FORGIA_CORSI[1]))
                    im.paste(corsi.transpose(Image.FLIP_LEFT_RIGHT), (0, FORGIA_CORSI[0]))
                y0 = CELLA - FORGIA_ZOCCOLO_ALTO
                im.paste(lastre.crop((0, su, CELLA, su + meta + 1)), (0, y0))
                im.paste(lastre.crop((0, giu - meta, CELLA, giu)), (0, y0 + meta + 1))
                im.save(uscita / f"wall_horizontal_{1 + n + (len(FORGIA_ZOCCOLI) if specchio else 0)}.png")


CIMA_FORGIA_TONO = .62  # il ferro in cima ai muri, scuro come la fascia dei pezzi disegnati


def cime_forgia(cartella: Path) -> None:
    """`RandomWalls/wall_vertical_1..2` e `Massa/massa_1..4`: la cima dei muri vista dall'alto, lastre di ferro chiodate. Ogni
    bordo della cella è una fuga, così le varianti si affiancano in qualunque ordine. Normal e lucido: `luce`."""
    import random
    ferro = materiale_forgia(FORGIA_FERRO)
    fuga = (14, 11, 10)

    def lastra(caso, w: int, h: int) -> Image.Image:
        im = ritaglio_forgia(caso, ferro, w, h, CIMA_FORGIA_TONO * caso.uniform(.92, 1.08))
        for i in range(w):
            im.putpixel((i, 0), fuga)
        for j in range(h):
            im.putpixel((0, j), fuga)
        for x in (3, w - 5):
            for y in (3, h - 5):
                chiodo(im, None, x, y)
        return im

    muri, massa_dir = cartella / "RandomWalls", cartella / "Massa"
    for d, schema in ((muri, "wall_vertical_*.png"), (massa_dir, "massa_*.png")):
        d.mkdir(parents=True, exist_ok=True)
        for vecchio in d.glob(schema):
            vecchio.unlink()
    for k in range(1, 3):
        caso, im = random.Random(520 + k), Image.new("RGB", (24, CELLA))
        for y in ((0, 36) if k == 2 else (0,)):
            im.paste(lastra(caso, 24, 36 if k == 2 else CELLA), (0, y))
        for y in range(CELLA):
            im.putpixel((23, y), fuga)
        im.save(muri / f"wall_vertical_{k}.png")
    for k in range(1, 5):
        caso, im = random.Random(560 + k), Image.new("RGB", (CELLA, CELLA))
        for y in (0, 36):
            taglio = caso.choice((CELLA, 24, 36, 48))
            im.paste(lastra(caso, taglio, 36), (0, y))
            if taglio < CELLA:
                im.paste(lastra(caso, CELLA - taglio, 36), (taglio, y))
        im.save(massa_dir / f"massa_{k}.png")
    print(f"cime dei muri di ferro: {muri}, {massa_dir}")


FORGIA_PILASTRO = "a5-pilastro/20261225-175727-3.png"
FORGIA_SPECIALI = {1: "a5-speciale-attrezzi/20261225-181706-2.png", 2: "a5-speciale-cappa/20261225-181703-1.png",
                   3: "a5-speciale-maschere/20261225-181658-2.png", 4: "a5-speciale-corazza/20261225-181702-2.png"}
FORGIA_FRAGILE = "a5-fragile-intero/20261225-175739-4.png"
# Le parole dei padri sui muri fragili: la prima è `wall_horizontal_breakable`, la seconda `wall_horizontal_breakable_2`. Le disegna
# il modello: incise dal codice erano troppo regolari per essere scavate a mano (Francesco, 25/12/2026).
FORGIA_SCRITTE = ["a5-scritta-zitto-scalpello/20261225-181659-1.png", "a5-scritta-taci-scalpello/20261225-183243-2.png"]
FRAGILE_LASTRA = (13, 27, 59, 53)  # l'intonaco con la parola: solo questo viene dalla scritta, il resto è il pezzo liscio
SCRITTA_GIU = 5  # più in basso di com'è disegnata: la luce dei mattoni nasce subito sopra, e bruciava mezza parola
SCRITTA_FONDO = (24, 17, 16)  # senza grana: con quella del disegno le lettere si perdevano
SCRITTA_BRACE = ((255, 176, 70), (255, 206, 104))  # le lettere, bordo e cuore
FORGIA_PORTE = {"ingresso": "a5-porta-wall_ingresso_closed/20261225-175741-1.png",
                "uscita": "a5-porta-wall_uscita_closed/20261225-175737-1.png"}
FORGIA_LUCINA = "a5-oggetto-lucina/20261225-173954-3.png"
FORGIA_FUOCO = "porte-rd/braciere-forgia-20261225-184811-9185192e.png"
FORGIA_LANTERNA = "a5-oggetto-lanterna/20261225-173952-1.png"
# Le varianti dell'oggetto a terra: il gioco ne sceglie una dalla posizione
FORGIA_CATENE = {1: "a5-oggetto-terra-catena-orso/20261225-183239-2.png", 2: "a5-oggetto-terra-catena-scarpa/20261225-183235-2.png"}
FORGIA_ARREDI = {1: "a5-arredo-banco/20261225-181651-2.png", 2: "a5-arredo-armature/20261225-183234-1.png"}
FRAGILE_VARCO = (13, 59)  # le colonne fra i due stipiti che restano in piedi


def fragile_forgia(cartella: Path, disegno: Path, scritte: list[Path]) -> None:
    """I muri fragili con la parola, e il muro sfondato: gli stessi stipiti, coi mattoni rotti attaccati."""
    import random
    im = Image.open(disegno).convert("RGBA")
    for n, scritta in enumerate(scritte, 1):
        out = im.copy()
        lastra = Image.open(scritta).convert("RGBA").crop(FRAGILE_LASTRA)
        lettere = {(x, y) for y in range(6, lastra.height - 4) for x in range(1, lastra.width - 1)
                   if lastra.getpixel((x, y))[0] > 185 and lastra.getpixel((x, y))[1] > 95}
        # i pixel soli sono crepe fra i mattoni, non lettere
        lettere = {(x, y) for x, y in lettere if sum((x + i, y + j) in lettere for i in (-1, 0, 1) for j in (-1, 0, 1)) > 2}
        for y in range(lastra.height):
            for x in range(lastra.width):
                r, g, b, a = lastra.getpixel((x, y))
                if (x, y) in lettere:
                    cuore = (x, y - 1) in lettere and (x, y + 1) in lettere
                    lastra.putpixel((x, y), SCRITTA_BRACE[cuore] + (255,))
                elif r < 120 or 7 < y < lastra.height - 5:  # l'intonaco, annerito
                    lastra.putpixel((x, y), SCRITTA_FONDO + (a,))
        x0, y0 = FRAGILE_LASTRA[:2]
        out.paste(im.crop((x0, y0 - SCRITTA_GIU, x0 + lastra.width, y0)), (x0, y0))  # i mattoni sopra scendono con lei
        out.paste(lastra, (x0, y0 + SCRITTA_GIU))
        if n == 1:  # il muro sfondato è uno per tutte le parole: negli stipiti resta l'intonaco nero, senza pezzi di lettere
            sfondato = out.copy()
            for x, y in lettere:
                sfondato.putpixel((x0 + x, y0 + SCRITTA_GIU + y), SCRITTA_FONDO + (255,))
        out.save(cartella / f"wall_horizontal_breakable{'' if n == 1 else f'_{n}'}.png")
    muro_sfondato(cartella, sfondato, im)


def muro_sfondato(cartella: Path, rotto: Image.Image, intero: Image.Image) -> None:
    """Il muro fragile crollato, con gli stipiti in piedi, e i pezzi di lato, intero e in due monconi, coi mattoni di `intero`."""
    import random
    caso = random.Random(5)
    for lato in (0, 1):
        sporge = 1.0
        for y in range(CELLA):
            if y % 3 == 0:  # denti alti tre pixel, più larghi verso terra
                sporge = caso.uniform(0, 2) + 7 * (y / CELLA) ** 2
            for x in range(FRAGILE_VARCO[0], CELLA // 2):
                if x - FRAGILE_VARCO[0] >= sporge:
                    rotto.putpixel((x if lato == 0 else FRAGILE_VARCO[0] + FRAGILE_VARCO[1] - 1 - x, y), (0, 0, 0, 0))
    rotto.save(cartella / "wall_horizontal_broken.png")
    # di lato si vede solo la cima: gli stessi mattoni, girati, al posto delle lastre fra due monconi
    lato = Image.open(cartella / "RandomWalls" / "wall_vertical_1.png").convert("RGBA")
    mattoni = intero.crop((FRAGILE_VARCO[0] + 1, 53, FRAGILE_VARCO[0] + 45, CELLA - 1)).transpose(Image.ROTATE_90)
    x0, y0 = (lato.width - mattoni.width) // 2, (CELLA - mattoni.height) // 2
    lato.paste(mattoni, (x0, y0))
    lato.save(cartella / "wall_vertical_breakable.png")
    denti = [caso.randrange(1, 6) for _ in range(lato.width // 3 + 1)]
    for pezzo, tiene in (("B", lambda x, y: y < y0 + denti[x // 3]), ("A", lambda x, y: y >= CELLA - y0 - denti[-1 - x // 3])):
        moncone = Image.new("RGBA", lato.size)
        for y in range(CELLA):
            for x in range(lato.width):
                if tiene(x, y):
                    moncone.putpixel((x, y), lato.getpixel((x, y)))
        moncone.save(cartella / f"wall_vertical_broken_{pezzo}.png")


# La riga a cui arriva il bordo basso della saracinesca aperta. Dell'ingresso spuntano le punte sotto l'arco; l'uscita sparisce
# tutta, o Mark che ci passa sotto le camminerebbe davanti: sopra di lui si disegna solo l'arco.
SARACINESCA_ALZATA = {"ingresso": 17, "uscita": 10}


def saracinesca(porta: str, cartella: Path, di: str = "forgia") -> None:
    """Da `wall_<porta>_closed` il pezzo aperto e i fotogrammi, a codice: la saracinesca sale dietro l'arco tutta d'un pezzo. Il
    nero fra le sbarre e sotto il bordo diventa trasparente: oltre la porta il gioco disegna il pavimento."""
    nome = f"{di}-{porta}"
    file = cartella / f"wall_{porta}_closed.png"
    c = Image.open(file).convert("RGBA")
    if porta == "ingresso":  # le sbarre: il nero dipinto fra l'una e l'altra
        for y in range(CELLA):
            for x in range(CELLA):
                if not fermo_porta(nome, x, y) and max(c.getpixel((x, y))[:3]) < SBARRE_NERO:
                    c.putpixel((x, y), (0, 0, 0, 0))
        c.save(file)

    def alzata(quanto: int) -> Image.Image:
        out = c.copy()
        for y in range(CELLA):
            for x in range(CELLA):
                if not fermo_porta(nome, x, y):
                    out.putpixel((x, y), c.getpixel((x, y + quanto)) if y + quanto < CELLA else (0, 0, 0, 0))
        return out

    tutta = CELLA - SARACINESCA_ALZATA[porta]
    alzata(tutta).save(cartella / f"wall_{porta}_open.png")
    fr = [alzata(round(tutta * k / (FOTOGRAMMI_PORTA + 1))) for k in range(1, FOTOGRAMMI_PORTA + 1)]
    uscita, base = ((cartella / "IngressoChiusura", "wall_ingresso_chiusura") if porta == "ingresso"
                    else (cartella / "UscitaApertura", "wall_uscita_apertura"))
    uscita.mkdir(exist_ok=True)
    for i, f in enumerate(fr[::-1] if porta == "ingresso" else fr, 1):
        f.save(uscita / f"{base}_{i}.png")


SBARRE_NERO = 14


def schiarisci(file: Path, quanto: float, muro: Path | None = None) -> None:
    """Ferro su ferro, al buio: con i colori del modello la roba si confondeva con ciò che ha dietro. Con `muro` schiarisce solo i
    pixel chiari che dal muro si discostano, cioè l'oggetto e non le sue ombre."""
    im = Image.open(file).convert("RGBA")
    px, pm = im.load(), Image.open(muro).convert("RGBA").load() if muro else None
    for y in range(im.height):
        for x in range(im.width):
            c = px[x, y]
            if pm is None or (luminanza(c) > 60 and sum(abs(u - v) for u, v in zip(c[:3], pm[x, y][:3])) > 40):
                px[x, y] = tuple(min(255, round(v * quanto)) for v in c[:3]) + (c[3],)
    im.save(file)


def forgia(cartella: Path) -> None:
    """Tutta l'ambientazione 5 dalle grezze scelte, luce compresa: si rilancia da capo a ogni scelta cambiata."""
    import tempfile
    grezze = Path(__file__).resolve().parent / ".grezze"
    ricomponi(cartella, 5, [*FORGIA_FERRO, *FORGIA_TERRA, *FORGIA_REFRATTARIO, FORGIA_MURO, *(z[0] for z in FORGIA_ZOCCOLI),
                            FORGIA_PILASTRO, *FORGIA_SPECIALI.values(), FORGIA_FRAGILE, *FORGIA_SCRITTE, *FORGIA_PORTE.values(),
                            FORGIA_LUCINA, FORGIA_FUOCO, FORGIA_LANTERNA, *FORGIA_CATENE.values(), *FORGIA_ARREDI.values()])
    pavimento_forgia(cartella)
    cime_forgia(cartella)
    muri_forgia(cartella)
    muro = cartella / "RandomWalls" / "wall_horizontal_1.png"
    pezzo_stretto(grezze / FORGIA_PILASTRO, cartella / "RandomPillars" / "pillar_1.png", 30)
    for k, g in FORGIA_SPECIALI.items():
        pezzo_atrio(grezze / g, cartella / "SpecialWalls" / f"wall_special_{k}.png", muro)
        schiarisci(cartella / "SpecialWalls" / f"wall_special_{k}.png", 1.1 if k == 3 else 1.35, muro)  # le maschere, già chiare, accanto a un braciere bruciavano
    for porta, g in FORGIA_PORTE.items():
        pezzo_atrio(grezze / g, cartella / f"wall_{porta}_closed.png")
        arco_davanti(cartella, porta, f"forgia-{porta}")
        saracinesca(porta, cartella)
    with tempfile.TemporaryDirectory() as t:
        pezzo_atrio(grezze / FORGIA_FRAGILE, Path(t) / "fragile.png", muro)
        scritte = [Path(t) / f"scritta_{n}.png" for n in range(len(FORGIA_SCRITTE))]
        for g, scritta in zip(FORGIA_SCRITTE, scritte):
            pezzo_atrio(grezze / g, scritta, muro)
        fragile_forgia(cartella, Path(t) / "fragile.png", scritte)
        oggetto(grezze / FORGIA_LUCINA, Path(t) / "lucina.png", 52, (48, 80), 64)
        lucina(Path(t) / "lucina.png", cartella)
        fuoco(Path(t) / "lucina.png", grezze / FORGIA_FUOCO, cartella)
        lanterna = Path(t) / "lanterna.png"
        oggetto(grezze / FORGIA_LANTERNA, lanterna, 24, (32, 32), 28)
        Image.open(lanterna).transpose(Image.FLIP_LEFT_RIGHT).save(lanterna)  # la fiamma verso il muro, come nella galleria
        lanterna_portone(lanterna, cartella, scoperta=True)
    for k, g in FORGIA_CATENE.items():
        catena = cartella / "Objects" / f"object_passable_{k}.png"
        oggetto(grezze / g, catena, 30, (72, 80), 52)
        schiarisci(catena, {1: 1.6, 2: 2.2}[k])  # il rosso degli scarponcini rende meno del giallo dell'orso, alla candela
    for k, g in FORGIA_ARREDI.items():
        arredo_atrio(grezze / g, cartella / "Objects" / f"arredo_a_muro_{k}.png")
        schiarisci(cartella / "Objects" / f"arredo_a_muro_{k}.png", {1: 1.25, 2: 1.6}[k])
    luce(cartella)


# Le celle del silenzio (ambientazione 6): muro di pietra bagnata col sale, lastroni da prigione, lanterne delle stelle, pozzanghere
# (scelte di Francesco, 25/12/2026). Come nella forgia il modello disegna i materiali, il codice taglia le lastre.
CELLE_LASTRONE = [f"a6-materiale-lastrone/{f}" for f in ("20261225-195722-1.png", "20261225-195722-2.png")]
CELLE_TERRA = [f"a6-materiale-cemento/{f}" for f in ("20261225-195720-1.png", "20261225-195725-2.png")]
CELLE_SALE = [f"a6-materiale-sale/{f}" for f in ("20261225-192146-2.png", "20261225-192151-1.png")]
CELLE_CIMA = [f"a6-materiale-ardesia/{f}" for f in ("20261225-192141-2.png", "20261225-192144-1.png")]
CELLE_MURI = [f"a6-muro-pietra/{f}" for f in ("20261225-192152-1.png", "20261225-192151-2.png", "20261225-192147-3.png")]
CELLE_PILASTRO = "a6-pilastro/20261225-202222-1.png"
CELLE_PORTE = {"ingresso": "a6-porta-wall_ingresso_closed/20261225-202230-1.png",
               "uscita": "a6-porta-wall_uscita_closed/20261225-202229-1.png"}
CELLE_LANTERNA = "a6-oggetto-lanterna/20261225-202219-2.png"
CELLE_LUCINA = "a6-oggetto-lucina-lanterna/20261225-195630-1.png"
CELLE_STELLE = "porte-rd/luce-lanterna-20261225-200004-68b6f2b8.png"
# Muro → (grezza, quanto schiarirla). Dove c'è anche in CELLE_RIFLESSI, l'acqua mostra quella.
CELLE_SPECIALI = {1: ("a6-speciale-sagoma/20261225-195553-1.png", 1.35), 2: ("a6-speciale-disegno/20261225-195546-2.png", 1.25),
                  3: ("a6-speciale-manine-vuota/20261225-200707-1.png", 1.2), 4: ("a6-speciale-metro/20261225-195549-1.png", 1.15),
                  5: ("a6-speciale-giorni/20261225-200718-1.png", 1.2)}
CELLE_RIFLESSI = {1: ("a6-speciale-sagoma/20261225-195553-1.png", 1.0), 3: ("a6-speciale-manine/20261225-195548-1.png", 1.2)}
CELLE_STIVALI = "a6-speciale-sagoma-vuota/20261225-200411-2.png"  # ai piedi della nicchia, dove nell'acqua c'è il bambino
CELLE_POSTO = (28, 54, 45, 68)
# Arredo → (grezza nella stanza, grezza nell'acqua, larghezza, quanto schiarirla)
CELLE_ARREDI = {1: ("a6-arredo-gabbia-orso/20261225-200404-2.png", "a6-arredo-gabbia/20261225-195537-1.png", 66, 1.7),
                2: ("a6-arredo-lettino/20261225-195620-1.png", "a6-arredo-lettino-bimbo/20261225-200408-2.png", 62, 1.25)}
CELLE_TERRA_OGGETTI = {1: ("a6-oggetto-terra-barchette/20261225-195632-2.png", 26, 1.6),
                       2: ("a6-oggetto-terra-orso-seduto/20261225-195931-3.png", 38, 1.25),
                       3: ("a6-oggetto-terra-bambola/20261225-195702-2.png", 32, 1.4)}
CELLE_BAMBINO = "a6-oggetto-riflesso-bambino/20261225-195705-2.png"  # il Ghost nell'acqua
CELLE_VARIANTI = 8
CELLE_FUGA = (8, 12, 14)  # fra le lastre di ardesia delle cime
CELLE_GRATE = (3, 6)  # le varianti del pavimento con lo scolo; le tacche dei giorni stanno nelle dispari
GRATA_FERRO, GRATA_BUIO = (72, 68, 66), (5, 7, 8)
# Le forme delle pozze, (largo, alto) in pixel di gioco: `Puddles.ts` mette la quinta sotto i pezzi che hanno un riflesso loro.
CELLE_POZZE = ((66, 46), (134, 68), (130, 112), (68, 62), (68, 104))


def tono(im: Image.Image, k: float) -> Image.Image:
    r, g, b, a = im.convert("RGBA").split()
    return Image.merge("RGBA", [*(z.point(lambda v: min(255, round(v * k))) for z in (r, g, b)), a])


def pavimento_celle(cartella: Path) -> None:
    """`Pavimento/pavimento_1..8` con normal e specular: lastroni consumati sulle misure delle lastre della forgia, il sale
    nelle fughe, lo scolo e i giorni contati."""
    import random
    lastrone, terra = materiale_forgia(CELLE_LASTRONE), materiale_forgia(CELLE_TERRA)
    sale = materiale_forgia(CELLE_SALE)[0].point(lambda v: round(v * .62))
    uscita = cartella / "Pavimento"
    uscita.mkdir(parents=True, exist_ok=True)
    piano = codifica_normal(0, 0, 1)
    for k in range(1, CELLE_VARIANTI + 1):
        caso = random.Random(800 + k)
        cella = ritaglio_forgia(caso, terra, CELLA, CELLA, .32)
        normal, spec = Image.new("RGB", (CELLA, CELLA), piano), Image.new("RGB", (CELLA, CELLA))
        lastre = FORGIA_LASTRE[k] + ([FORGIA_RIPARI[k]] if k in FORGIA_RIPARI else [])
        grande = max(lastre, key=lambda r: r[2] * r[3])
        scolo = min((r for r in lastre if min(r[2:]) >= 20), key=lambda r: r[2] * r[3]) if k in CELLE_GRATE else None
        for lastra in lastre:
            x0, y0, w, h = lastra
            im = ritaglio_forgia(caso, lastrone, w, h, caso.uniform(.62, .82))
            for j in range(h):
                for i in range(w):
                    if min(i, w - 1 - i) + min(j, h - 1 - j) < caso.choice((1, 2, 4)):
                        continue  # gli angoli consumati
                    nx = -SMUSSO if i == 0 else SMUSSO if i == w - 1 else 0
                    ny = -SMUSSO if j == 0 else SMUSSO if j == h - 1 else 0
                    luce_bordo = 1.14 if i == 0 or j == 0 else .62 if i == w - 1 or j == h - 1 else 1
                    c = tuple(min(255, round(v * luce_bordo)) for v in im.getpixel((i, j)))
                    if lastra == scolo and 2 < i < w - 3 and 2 < j < h - 3:
                        c = GRATA_FERRO if (i - 3) % 5 < 2 or j in (3, h - 4) else GRATA_BUIO
                    cella.putpixel((x0 + i, y0 + j), c)
                    normal.putpixel((x0 + i, y0 + j), codifica_normal(nx, ny, 1))
                    spec.putpixel((x0 + i, y0 + j), (20, 20, 20))
            if lastra == grande and k % 2:
                tacche(caso, cella, lastra)
        for _ in range(14):  # il sale nelle fughe, a grumi
            x, y = caso.randrange(3, CELLA - 6), caso.randrange(3, CELLA - 4)
            for dx in range(caso.randrange(3, 8)):
                for dy in range(caso.choice((1, 2, 2))):
                    p = (x + dx, y + dy)
                    if max(p) < CELLA - 2 and normal.getpixel(p) == piano and sum(cella.getpixel(p)) < 150:
                        cella.putpixel(p, sale.getpixel(p))
        for im, coda in ((cella, ""), (normal, "_normal"), (spec, "_spec")):
            im.save(uscita / f"pavimento_{k}{coda}.png")


def tacche(caso, cella: Image.Image, lastra: tuple[int, int, int, int]) -> None:
    """I giorni contati, graffiati su una lastra: quattro segni, a volte col quinto di traverso."""
    x0, y0, w, h = lastra
    quanti = caso.choice((3, 5, 5))
    x, y = x0 + caso.randrange(6, max(7, w - 22)), y0 + caso.randrange(6, max(7, h - 16))
    segni = [((x + i * 4 + j // 5, y + j + caso.choice((0, 0, 1))), .45) for i in range(min(quanti, 4)) for j in range(9)]
    if quanti == 5:
        segni += [((x - 2 + i, y + 7 - i // 3), .4) for i in range(17)]
    for (px, py), k in segni:
        if x0 + 2 < px < x0 + w - 2 and y0 + 2 < py < y0 + h - 2:
            cella.putpixel((px, py), tuple(round(v * k) for v in cella.getpixel((px, py))))


def lastre_della_cima(grezze: list[str], fuga: tuple[int, int, int], grigio: float, toni: tuple[float, float]):
    """La cima dei muri a lastre di un'ambientazione: una funzione che ne taglia una."""
    pietra = [Image.blend(im, im.convert("L").convert("RGB"), grigio) for im in materiale_forgia(grezze)]

    def lastra(caso, w: int, h: int) -> Image.Image:
        im = ritaglio_forgia(caso, pietra, w, h, caso.uniform(*toni))  # chiara: la tocca solo la luce di rimbalzo
        im.paste(fuga, (0, 0, w, 1))
        im.paste(fuga, (0, 0, 1, h))
        return im

    return lastra


def lastre_di_ardesia():
    return lastre_della_cima(CELLE_CIMA, CELLE_FUGA, .45, (1.0, 1.25))


def cime_a_lastre(cartella: Path, lastra, fuga: tuple[int, int, int]) -> None:
    """La striscia di cima di muri, pilastri e muri speciali, della stessa pietra della massa: quella disegnata dal modello
    ha un'altra tinta, e si vedeva il cambio di pietra."""
    import random
    pezzi = [f for g in ("RandomWalls/wall_horizontal_?.png", "RandomPillars/pillar_?.png", "SpecialWalls/wall_special_?.png") for f in sorted(cartella.glob(g))]
    for n, file in enumerate(pezzi):
        im = Image.open(file).convert("RGBA")
        im.paste(lastra(random.Random(80 + n), im.width, CIMA_MURO).convert("RGBA"), (0, 0))
        if im.width < CELLA:  # il pilastro sta sopra la cima dei muri: la sua fuga serve anche a destra
            im.paste(fuga + (255,), (im.width - 1, 0, im.width, CIMA_MURO))
        im.save(file)


def muri_celle(cartella: Path) -> None:
    """`RandomWalls/` e `Massa/`: i muri di pietra col sale, e la loro cima di ardesia vista dall'alto."""
    grezze = Path(__file__).resolve().parent / ".grezze"
    for n, g in enumerate(CELLE_MURI, 1):
        file = cartella / "RandomWalls" / f"wall_horizontal_{n}.png"
        pezzo_atrio(grezze / g, file)
        im = Image.open(file).convert("RGBA")
        for y in range(64, CELLA):  # il marmo rosso rimasto al piede dal muro preso a modello
            for x in range(CELLA):
                r, g_, b, _ = im.getpixel((x, y))
                if r > g_ * 1.2 and r + g_ + b < 240:
                    im.putpixel((x, y), (20, 30, 32, 255))
        im.save(file)
    muri_dall_alto(cartella, lastre_di_ardesia(), CELLE_FUGA)


def muri_dall_alto(cartella: Path, lastra, fuga: tuple[int, int, int]) -> None:
    """I muri laterali e la massa, che si vedono solo dall'alto: le lastre della cima."""
    import random
    for k in (1, 2):
        caso, im = random.Random(k), Image.new("RGB", (24, CELLA))
        taglio = caso.choice((28, 40))
        im.paste(lastra(caso, 24, taglio), (0, 0))
        im.paste(lastra(caso, 24, CELLA - taglio), (0, taglio))
        im.paste(fuga, (23, 0, 24, CELLA))  # la fuga verso la massa, quando sta alla sua destra
        im.save(cartella / "RandomWalls" / f"wall_vertical_{k}.png")
    (cartella / "Massa").mkdir(parents=True, exist_ok=True)
    for k in range(1, 5):
        caso, im = random.Random(40 + k), Image.new("RGB", (CELLA, CELLA))
        for y, h in ((0, 30), (30, 42)):
            taglio = caso.choice((22, 34, 46))
            im.paste(lastra(caso, taglio, h), (0, y))
            im.paste(lastra(caso, CELLA - taglio, h), (taglio, y))
        im.save(cartella / "Massa" / f"massa_{k}.png")


def arredo_celle(grezza: Path, largo: int) -> Image.Image:
    """Come `arredo_atrio`, ma a blocchi fissi: la stanza e il suo riflesso sono due grezze, e la griglia ricostruita su
    ognuna sposterebbe di un pixel i pezzi che devono combaciare."""
    im = Image.open(grezza).convert("RGBA")
    im.putdata([(0, 0, 0, 0) if c[0] > 140 and c[2] > 140 and c[1] < min(c[0], c[2]) - 50 else c for c in im.get_flattened_data()])
    v = max(figure(im), key=lambda f: f.width * f.height)
    passo_x, passo_y = v.width / largo, v.height / ARREDO_BASE
    out = Image.new("RGBA", (ARREDO_LARGO, ARREDO_BASE))
    for j in range(ARREDO_BASE):
        for i in range(largo):
            x, y = int(i * passo_x) + 1, int(j * passo_y) + 1
            cs = list(v.crop((x, y, max(x + 1, int((i + 1) * passo_x) - 1), max(y + 1, int((j + 1) * passo_y) - 1))).get_flattened_data())
            pieni = [c for c in cs if c[3] > 128]
            if len(pieni) * 2 < len(cs):
                continue
            k = Counter((c[0] // 24, c[1] // 24, c[2] // 24) for c in pieni).most_common(1)[0][0]
            sel = [c for c in pieni if (c[0] // 24, c[1] // 24, c[2] // 24) == k]
            c = tuple(sum(c[t] for c in sel) // len(sel) for t in range(3))
            if not (c[0] > c[1] + 35 and c[2] > c[1] + 35):  # il viola dei bordi
                out.putpixel(((ARREDO_LARGO - largo) // 2 + i, j), c + (255,))
    return out


def lucina_celle(cartella: Path) -> None:
    """La lanterna delle stelle: dal foglio di Retro Diffusion si prende solo la luce che esce dai buchi, la latta resta ferma.
    La latta è schiarita, e attorno ai buchi prende l'azzurro: scura com'è disegnata, al buio spariva."""
    import tempfile
    grezze = Path(__file__).resolve().parent / ".grezze"
    with tempfile.TemporaryDirectory() as t:
        oggetto(grezze / CELLE_LUCINA, Path(t) / "lucina.png", 50, (72, 80), 64)
        lucina(Path(t) / "lucina.png", cartella)
        base = Image.open(Path(t) / "lucina.png").convert("RGBA")
    foglio = Image.open(grezze / CELLE_STELLE).convert("RGBA")
    w, h = base.size
    fredda = lambda c: c[3] > 0 and c[2] > c[0] + 14 and c[2] > 70
    guadagno = guadagno_della_lucina(normal_dalla_sagoma(base))
    oggetti = cartella / "Objects" / "Brazier"
    for n in range(FOTOGRAMMI_STELLE):
        x0, y0 = n % (foglio.width // w) * w, n // (foglio.width // w) * h
        f = foglio.crop((x0, y0, x0 + w, y0 + h))
        out = Image.new("RGBA", base.size)
        for y in range(h):
            for x in range(w):
                c = base.getpixel((x, y))
                if not c[3]:
                    continue
                q = f.getpixel((x, y))
                if y < 54 and q[3] and (fredda(c) or fredda(q)):
                    c = q
                if not fredda(c):
                    vicina = sum(fredda(f.getpixel((x + i, y + j))) for i in (-1, 0, 1) for j in (-1, 0, 1) if 0 <= x + i < w and 0 <= y + j < h)
                    c = (*(min(255, round(v * LATTA_CHIARA + vicina * a)) for v, a in zip(c[:3], (2, 3, 6))), 255)
                else:
                    c = (*(min(255, round(v * STELLE_CHIARE)) for v in c[:3]), 255)
                g = max(1.0, guadagno[y][x] * .8)
                out.putpixel((x, y), (*(min(255, round(v / g)) for v in c[:3]), 255))
        out.save(oggetti / f"brazier_lit_{n + 1}.png")


FOTOGRAMMI_STELLE = 16
LATTA_CHIARA, STELLE_CHIARE = 1.25, 1.4


def pozze_celle(cartella: Path) -> None:
    """`Pozzanghere/pozza_K`, dove l'alfa è quanto è fonda l'acqua, e `bordo_K`, il sale che resta dove si è asciugata."""
    import random
    sale = materiale_forgia(CELLE_SALE)[0].point(lambda v: round(v * .62))
    uscita = cartella / "Pozzanghere"
    uscita.mkdir(parents=True, exist_ok=True)
    for k, (w, h) in enumerate(CELLE_POZZE, 1):
        caso = random.Random(90 + k)
        onde = [(caso.uniform(0, 6.3), caso.uniform(.05, .13)) for _ in range(4)]
        pozza = Image.new("RGBA", (w, h))
        for y in range(h):
            for x in range(w):
                u, v = (x - w / 2 + .5) / (w / 2), (y - h / 2 + .5) / (h / 2)
                a, r = math.atan2(v, u), math.hypot(u, v)
                raggio = .84 + sum(m * math.sin((i + 2) * a + fase) for i, (fase, m) in enumerate(onde)) + .03 * math.sin(9 * a + k)
                if r < raggio:
                    pozza.putpixel((x, y), (255, 255, 255, 255 if r < raggio - .09 else 150))
        pozza.save(uscita / f"pozza_{k}.png")
        piena = lambda x, y: 0 <= x < w and 0 <= y < h and pozza.getpixel((x, y))[3] > 0
        bordo = Image.new("RGBA", (w + 8, h + 8))
        for y in range(h + 8):
            for x in range(w + 8):
                if piena(x - 4, y - 4):
                    bordo.putpixel((x, y), (8, 14, 16, 150))
                    continue
                d = min((math.hypot(i, j) for i in range(-4, 5) for j in range(-4, 5) if piena(x - 4 + i, y - 4 + j)), default=9)
                onda = 1.2 + 1.4 * math.sin(x * .31 + k) * math.sin(y * .43 + x * .17)
                if d <= onda + .6:
                    bordo.putpixel((x, y), sale.getpixel((x % CELLA, y % CELLA)) + (255,))
                elif d <= onda + 2:  # il pavimento bagnato subito fuori
                    bordo.putpixel((x, y), (10, 12, 12, 110))
        bordo.save(uscita / f"bordo_{k}.png")


def celle(cartella: Path) -> None:
    """Tutta l'ambientazione 6 dalle grezze scelte, luce compresa: si rilancia da capo a ogni scelta cambiata. I pezzi
    `X_riflesso` sono ciò che le pozzanghere mostrano al posto di `X`."""
    import tempfile
    grezze = Path(__file__).resolve().parent / ".grezze"
    ricomponi(cartella, 6, [*CELLE_LASTRONE, *CELLE_TERRA, *CELLE_SALE, *CELLE_CIMA, *CELLE_MURI, CELLE_PILASTRO, *CELLE_PORTE.values(),
                            CELLE_LANTERNA, CELLE_LUCINA, CELLE_STELLE, *(g for g, _ in CELLE_SPECIALI.values()),
                            *(g for g, _ in CELLE_RIFLESSI.values()), CELLE_STIVALI, *(g for a in CELLE_ARREDI.values() for g in a[:2]),
                            *(o[0] for o in CELLE_TERRA_OGGETTI.values()), CELLE_BAMBINO])
    pavimento_celle(cartella)
    muri_celle(cartella)
    pozze_celle(cartella)
    muro = cartella / "RandomWalls" / "wall_horizontal_1.png"
    pezzo_stretto(grezze / CELLE_PILASTRO, cartella / "RandomPillars" / "pillar_1.png", 30)
    speciali = cartella / "SpecialWalls"
    for coda, pezzi in (("", CELLE_SPECIALI), ("_riflesso", CELLE_RIFLESSI)):
        for k, (g, quanto) in pezzi.items():
            pezzo_atrio(grezze / g, speciali / f"wall_special_{k}{coda}.png", muro)
            if k == 1 and not coda:
                stivali_celle(grezze / CELLE_STIVALI, speciali / "wall_special_1.png")
            schiarisci(speciali / f"wall_special_{k}{coda}.png", quanto, muro)
    cime_a_lastre(cartella, lastre_di_ardesia(), CELLE_FUGA)
    for porta, g in CELLE_PORTE.items():
        pezzo_atrio(grezze / g, cartella / f"wall_{porta}_closed.png")
        arco_davanti(cartella, porta, f"celle-{porta}")
        saracinesca(porta, cartella, "celle")
    with tempfile.TemporaryDirectory() as t:
        lanterna = Path(t) / "lanterna.png"
        oggetto(grezze / CELLE_LANTERNA, lanterna, 27, (32, 32), 30)
        tono(Image.open(lanterna), 1.5).save(lanterna)
        lanterna_portone(lanterna, cartella, fredda=True)
    lucina_celle(cartella)
    oggetti = cartella / "Objects"
    for k, (stanza, acqua, largo, quanto) in CELLE_ARREDI.items():
        tono(arredo_celle(grezze / stanza, largo), quanto).save(oggetti / f"arredo_a_muro_{k}.png")
        tono(arredo_celle(grezze / acqua, largo), quanto).save(oggetti / f"arredo_a_muro_{k}_riflesso.png")
    for k, (g, alto, quanto) in CELLE_TERRA_OGGETTI.items():
        file = oggetti / f"object_passable_{k}.png"
        oggetto(grezze / g, file, alto, (72, 80), 58)
        tono(Image.open(file), quanto).save(file)
    bambino = oggetti / "riflesso_ghost.png"
    oggetto(grezze / CELLE_BAMBINO, bambino, 44, (72, 58), 58)
    tono(Image.open(bambino), 1.55).save(bambino)
    luce(cartella)


# Il deposito della cera (ambientazione 7): scaffali di candele spente, cera colata a terra. Il modello disegna muri e materiali,
# il pavimento lo compone il codice.
CERA_COLATA = [f"a7-materiale-cera/{f}" for f in ("20261226-092219-1.png", "20261226-092223-2.png")]
CERA_PIETRA = [f"a7-materiale-pietra/{f}" for f in ("20261226-092220-1.png", "20261226-092223-2.png")]
CERA_CIMA = [f"a7-materiale-nerofumo/{f}" for f in ("20261226-092217-1.png", "20261226-092218-2.png")]
CERA_MURI = ["a7-muro-scaffali/20261226-092232-4.png", "a7-muro-colate/20261226-092227-3.png", "a7-muro-scaffali/20261226-092229-1.png"]
CERA_PILASTRO = "a7-pilastro/20261226-092939-1.png"
CERA_SPECIALI = {1: "a7-speciale-sola/20261226-092947-1.png", 3: "a7-speciale-nomi/20261226-092952-3.png",
                 4: "a7-speciale-padri/20261226-092942-2.png", 5: "a7-speciale-spegnitoio-candela/20261226-093245-1.png",
                 6: "a7-speciale-due/20261226-092946-3.png"}
CERA_PORTE = {"ingresso": ("a7-porta-wall_ingresso_closed/20261226-092950-2.png", "a7-porta-wall_ingresso_open/20261226-093117-2.png"),
              "uscita": ("a7-porta-wall_uscita_closed/20261226-092944-2.png", "a7-porta-wall_uscita_open/20261226-093116-1.png")}
CERA_LUCINA = "a7-oggetto-lucina/20261226-092935-3.png"
CERA_FUOCO = "porte-rd/candele-cera-20261226-093122-a4026c92.png"
CERA_LANTERNA = "a7-oggetto-lanterna/20261226-092936-2.png"
# altezza e tono, più chiaro dello scaffale: al buio devono staccarsene; il calderone dove si rifonde la cera, gli stampi con le candele per i prossimi bambini
CERA_ARREDI = {1: ("a7-oggetto-arredo-calderone/20261226-093126-1.png", 62, 1.8), 2: ("a7-oggetto-arredo-stampi/20261226-093121-2.png", 48, 1.35)}
CERA_A_TERRA = {1: ("a7-oggetto-terra-cesta/20261226-092934-1.png", 24, 1.9), 2: ("a7-oggetto-terra-torta/20261226-092945-1.png", 36, 1.8),
                3: ("a7-oggetto-terra-scarpa/20261226-092935-1.png", 30, 1.8)}
# WARNING: il gioco mette le fiammelle sugli stoppini delle candele alte dei muri normali e speciali (`WICKS` in src/world/WallCandles.ts):
# cambiando una grezza vanno rimisurati.
CERA_VARIANTI = 8
CERA_CON_PIETRA = (3, 6)  # le varianti in cui affiora la pietra: buchi in ogni cella sembravano una pelle maculata
CERA_FUGA = (9, 7, 6)
CERA_TONO = (.6, .53, .45)  # la cera a terra resta più scura delle candele: al buio devono staccare Mark, i pacchi e la trappola


def onde_periodiche(caso, quante: int, fitte: int):
    """Un campo liscio che si ripete ogni CELLA pixel, fra -1 e 1 circa."""
    onde = []
    while len(onde) < quante:
        kx, ky = caso.randint(-fitte, fitte), caso.randint(-fitte, fitte)
        if kx or ky:
            onde.append((kx, ky, caso.uniform(0, 6.3), caso.uniform(.5, 1)))
    somma = sum(m for *_, m in onde) * .6
    return lambda x, y: sum(m * math.sin(6.2832 * (kx * x + ky * y) / CELLA + f) for kx, ky, f, m in onde) / somma


def pavimento_cera(cartella: Path) -> None:
    """`Pavimento/pavimento_1..8` con normal e specular: tre colate di cera una sull'altra, coi mozziconi rimasti dentro, e in
    qualche cella la pietra che affiora. Lungo i bordi le colate sono le stesse in tutte le varianti, così continuano da una cella all'altra."""
    import random
    cere, pietre = materiale_forgia(CERA_COLATA), materiale_forgia(CERA_PIETRA)
    uscita = cartella / "Pavimento"
    uscita.mkdir(parents=True, exist_ok=True)
    comune = [onde_periodiche(random.Random(n), 4, 1) for n in (701, 702)]
    for k in range(1, CERA_VARIANTI + 1):
        caso = random.Random(710 + k)
        mie = [onde_periodiche(caso, 4, n) for n in (1, 2)]
        buco = (caso.randrange(28, 44), caso.randrange(28, 44), caso.uniform(0, 6.3))
        cera, pietra = (terra_battuta(m[0], caso.choice(m).rotate(180 * caso.randrange(2))) for m in (cere, pietre))

        def alta(n: int, x: float, y: float) -> float:
            bordo = min(x, y, CELLA - 1 - x, CELLA - 1 - y)
            q = min(1, max(0, (bordo - 3) / 14))
            return comune[n](x, y) * (1 - q) + mie[n](x, y) * q

        def strato(x: int, y: int) -> int:
            """0 la pietra, da 1 a 3 le colate."""
            x, y = x % CELLA, y % CELLA
            if k in CERA_CON_PIETRA:
                dx, dy = x - buco[0], y - buco[1]
                giro = math.atan2(dy, dx)
                if math.hypot(dx * .7, dy) < 13 + 3 * math.sin(giro * 2 + buco[2]) + 2 * math.sin(giro * 5 + buco[2]):
                    return 0
            return 1 + (alta(0, x, y) > .1) + (alta(1, x, y) > .45)

        s = [[strato(x, y) for x in range(-1, CELLA + 2)] for y in range(-1, CELLA + 2)]
        cella, normal, spec = (Image.new("RGB", (CELLA, CELLA)) for _ in range(3))
        for y in range(CELLA):
            for x in range(CELLA):
                qui, su, giu, sx, dx = s[y + 1][x + 1], s[y][x + 1], s[y + 2][x + 1], s[y + 1][x], s[y + 1][x + 2]
                if qui:
                    # il bordo di una colata è tondo: chiaro verso l'alto a sinistra, scuro verso il basso a destra
                    morbido = min(su, giu, sx, dx) > 0
                    chiaro, scuro = (1.05, .93) if morbido else (1.14, .76)
                    k_luce = chiaro if su < qui or sx < qui else scuro if giu < qui or dx < qui else .84 + .08 * qui
                    c = tuple(round(v * t * k_luce) for v, t in zip(cera.getpixel((x, y)), CERA_TONO))
                else:
                    fuga = (x + 18 * (y // 36)) % 36 == 0 or y % 36 == 0
                    ombra = .5 if su > 0 or sx > 0 else 1
                    c = tuple(round(v * ombra * (.45 if fuga else 1.0)) for v in pietra.getpixel((x, y)))
                cella.putpixel((x, y), c)
                # lo spessore di una colata è di pochi millimetri: col rilievo di una lastra i bordi sembravano crepe
                spigolo = SMUSSO * .15 if min(su, giu, sx, dx) else SMUSSO
                nx, ny = ((dx < qui) - (sx < qui)) * spigolo, ((giu < qui) - (su < qui)) * spigolo
                normal.putpixel((x, y), codifica_normal(nx, ny, 1))
                spec.putpixel((x, y), (34, 34, 34) if qui else (8, 8, 8))
        for _ in range(caso.choice((1, 2, 3))):
            mozzicone(caso, cella, normal, s)
        for im, coda in ((cella, ""), (normal, "_normal"), (spec, "_spec")):
            im.save(uscita / f"pavimento_{k}{coda}.png")


MOZZICONE = (" ooo ", "ochho", "ohshc", "ochhc", " dcc ", "  d  ")


def mozzicone(caso, cella: Image.Image, normal: Image.Image, s: list[list[int]]) -> None:
    """Un mozzicone annegato nella cera, visto dall'alto: l'orlo, la cera scavata, lo stoppino bruciato."""
    x0, y0 = caso.randrange(12, CELLA - 18), caso.randrange(12, CELLA - 18)
    if not all(s[y0 + 1 + j][x0 + 1 + i] for j in range(6) for i in range(5)):
        return
    tinte = {"o": (146, 128, 98), "c": (112, 95, 70), "h": (84, 69, 50), "s": (14, 10, 8), "d": (58, 47, 34)}
    for j, riga in enumerate(MOZZICONE):
        for i, t in enumerate(riga):
            if t in tinte:
                cella.putpixel((x0 + i, y0 + j), tinte[t])
                normal.putpixel((x0 + i, y0 + j), codifica_normal((i - 2) * .25, (j - 2) * .25, 1))


# Le fiammelle delle candele sugli scaffali: la brace dello stoppino, la fiamma che prende, i quattro fotogrammi in cui balla.
FIAMMELLE = (
    ("     ", "     ", "     ", "     ", "     ", "     ", "  r  "),
    ("     ", "     ", "     ", "     ", "  o  ", "  y  ", "  r  "),
    ("     ", "  o  ", "  y  ", " oyo ", " ywy ", " ywy ", "  r  "),
    ("     ", "   o ", "  y  ", " oyo ", " yww ", " ywy ", "  r  "),
    ("  o  ", "  o  ", "  y  ", "  yo ", " ywy ", " ywy ", "  r  "),
    ("     ", " o   ", "  y  ", " oyo ", " wwy ", " ywy ", "  r  "),
)
TINTE_FIAMMELLA = {"r": (226, 98, 40), "o": (255, 150, 52), "y": (255, 214, 104), "w": (255, 250, 222)}
FUMO_FOTOGRAMMI = 10
FUMO_TELA = (9, 26)


def fiammelle(cartella: Path) -> None:
    """`Fiammelle/`: `fiammella_1..6`, con la normal piatta (ricevono la luce da davanti), e `fumo_1..10`, il filo che sale da
    uno stoppino appena spento. Il fumo sta sopra il buio e sfuma per davvero: è l'unico pezzo con l'alfa continua."""
    uscita = cartella / "Fiammelle"
    uscita.mkdir(parents=True, exist_ok=True)
    for n, righe in enumerate(FIAMMELLE, 1):
        im, normal, spec = (Image.new("RGBA", (5, 7)) for _ in range(3))
        for y, riga in enumerate(righe):
            for x, t in enumerate(riga):
                if t in TINTE_FIAMMELLA:
                    im.putpixel((x, y), TINTE_FIAMMELLA[t] + (255,))
                    normal.putpixel((x, y), codifica_normal(0, 0, 1) + (255,))
                    # tutto riflesso, senza una direzione: con la stessa luce la fiamma brilla il doppio della cera
                    spec.putpixel((x, y), (255, 0, 0, 255))
        im.save(uscita / f"fiammella_{n}.png")
        spec.save(uscita / f"fiammella_{n}_spec.png")
        normal.save(uscita / f"fiammella_{n}_normal.png")
    w, h = FUMO_TELA
    for n in range(FUMO_FOTOGRAMMI):
        im = Image.new("RGBA", FUMO_TELA)
        t = (n + 1) / FUMO_FOTOGRAMMI
        testa, coda = min(1, t * 1.9), max(0, (t - .45) / .55)  # il filo sale, poi si stacca dallo stoppino e svanisce
        for y in range(h):
            alto = 1 - y / (h - 1)
            if not coda <= alto <= testa:
                continue
            x = round(w // 2 + math.sin(alto * 7 - t * 5) * 3.2 * alto)
            alfa = (1 - t * .75) * (1 - .55 * alto) * (.6 if alto > testa - .1 else 1)
            im.putpixel((min(w - 1, max(0, x)), y), (188, 180, 172, round(255 * alfa)))
        im.save(uscita / f"fumo_{n + 1}.png")


def lastre_di_nerofumo():
    return lastre_della_cima(CERA_CIMA, CERA_FUGA, .2, (1.25, 1.6))


def muri_cera(cartella: Path) -> None:
    """`RandomWalls/` e `Massa/`: gli scaffali, e la loro cima di pietra annerita vista dall'alto."""
    grezze = Path(__file__).resolve().parent / ".grezze"
    primo = cartella / "RandomWalls" / "wall_horizontal_1.png"
    for n, g in enumerate(CERA_MURI, 1):
        pezzo_atrio(grezze / g, cartella / "RandomWalls" / f"wall_horizontal_{n}.png", primo if n > 1 else None)
    muri_dall_alto(cartella, lastre_di_nerofumo(), CERA_FUGA)


def con_ombra_attorno(im: Image.Image, largo: int = 2) -> Image.Image:
    """L'arredo con l'ombra che fa sullo scaffale: senza, le sue candele si confondevano con quelle dietro."""
    out = im.copy()
    for y in range(im.height):
        for x in range(im.width):
            if im.getpixel((x, y))[3] == 0 and any(
                    0 <= x + dx < im.width and 0 <= y + dy < im.height and im.getpixel((x + dx, y + dy))[3]
                    for dx in range(-largo, largo + 1) for dy in range(-largo, largo + 1) if abs(dx) + abs(dy) <= largo):
                out.putpixel((x, y), (13, 10, 9, 255))
    return out


def cera(cartella: Path) -> None:
    """Tutta l'ambientazione 7 dalle grezze scelte, luce compresa: si rilancia da capo a ogni scelta cambiata."""
    import tempfile
    grezze = Path(__file__).resolve().parent / ".grezze"
    ricomponi(cartella, 7, [*CERA_COLATA, *CERA_PIETRA, *CERA_CIMA, *CERA_MURI, CERA_PILASTRO, *CERA_SPECIALI.values(),
                            *(g for coppia in CERA_PORTE.values() for g in coppia), CERA_LUCINA, CERA_FUOCO, CERA_LANTERNA,
                            *(a[0] for a in (*CERA_ARREDI.values(), *CERA_A_TERRA.values()))])
    pavimento_cera(cartella)
    muri_cera(cartella)
    fiammelle(cartella)
    pezzo_stretto(grezze / CERA_PILASTRO, cartella / "RandomPillars" / "pillar_1.png", 30)
    muro = cartella / "RandomWalls" / "wall_horizontal_1.png"
    for k, g in CERA_SPECIALI.items():
        pezzo_atrio(grezze / g, cartella / "SpecialWalls" / f"wall_special_{k}.png", muro)
    # sopra una lucina la luce moltiplica i colori: cono e candela bruciavano in una macchia bianca sola
    file = cartella / "SpecialWalls" / "wall_special_5.png"
    im = Image.open(file).convert("RGBA")
    for y in range(CIMA_MURO + 1, 45):
        for x in range(27, 46):
            c = im.getpixel((x, y))
            if luminanza(c) > 46:  # non il fondo dello scaffale, o resta un riquadro scuro
                im.putpixel((x, y), tuple(round(v * .65) for v in c[:3]) + (255,))
    im.save(file)
    cime_a_lastre(cartella, lastre_di_nerofumo(), CERA_FUGA)
    for porta, (chiusa, aperta) in CERA_PORTE.items():
        nome = f"cera-{porta}"
        c, a = (cartella / f"wall_{porta}_{stato}.png" for stato in ("closed", "open"))
        pezzo_atrio(grezze / chiusa, c)
        pezzo_atrio(grezze / aperta, a)
        porta_animata(nome, "chiusura" if porta == "ingresso" else "apertura", cartella, c, a)
        arco_davanti(cartella, porta, nome)
    with tempfile.TemporaryDirectory() as t:
        oggetto(grezze / CERA_LUCINA, Path(t) / "lucina.png", 56, (48, 80), 64)
        lucina(Path(t) / "lucina.png", cartella)
        fuoco(Path(t) / "lucina.png", grezze / CERA_FUOCO, cartella)
        lanterna = Path(t) / "lanterna.png"
        oggetto(grezze / CERA_LANTERNA, lanterna, 24, (32, 32), 28)
        Image.open(lanterna).transpose(Image.FLIP_LEFT_RIGHT).save(lanterna)  # la piastra sullo stipite, la candela verso il muro
        lanterna_portone(lanterna, cartella, scoperta=True)
    oggetti = cartella / "Objects"
    for nome, pezzi, tela, base in (("arredo_a_muro", CERA_ARREDI, (ARREDO_LARGO, ARREDO_BASE), ARREDO_BASE),
                                    ("object_passable", CERA_A_TERRA, (72, 80), 50)):  # 50, in alto: il muro a sud ne copre metà
        for k, (g, alto, quanto) in pezzi.items():
            file = oggetti / f"{nome}_{k}.png"
            oggetto(grezze / g, file, alto, tela, base)
            im = tono(Image.open(file), quanto)
            (con_ombra_attorno(im) if nome == "arredo_a_muro" else im).save(file)
    luce(cartella)
    vano_trasparente(cartella)


# Il Ventre del Padre (ambientazione 8): pietra come carne, costole d'osso, vene di piombo che il gioco fa pulsare e bambini
# murati che si svegliano quando passa Mark.
VENTRE_PAVIMENTO = "a8-pavimento-fibre/20261227-111013-1.png"
VENTRE_CARNE = "a8-pavimento-fibre/20261227-111014-2.png"  # cime, massa e carne attorno ai bambini
VENTRE_MURI = ["a8-muro-costole-reali/20261227-111008-2.png", "a8-muro-vene-reali/20261227-111002-1.png",
               "a8-muro-costole-reali/20261227-111008-3.png", "a8-muro-vene-reali/20261227-111023-3.png"]
VENTRE_PILASTRO = "a8-pilastro/20261227-104535-1.png"
# Il muro speciale, col bambino sveglio, e il foglio di Retro Diffusion in cui si riaddormenta: nel gioco si legge al contrario.
VENTRE_BAMBINI = {1: ("a8-prova-membrana/20261227-104257-2.png", "porte-rd/ventre-membrana-20261227-104434-f47baf01.png"),
                  3: ("a8-sveglio-fuso/20261227-105119-3.png", "porte-rd/ventre-fuso-20261227-105219-e325a186.png"),
                  5: ("a8-sveglio-controluce/20261227-105125-2.png", "porte-rd/ventre-controluce-20261227-105219-0e36d7fc.png")}
VENTRE_COLONNE = {1: "porte-rd/ventre-colonna-fuso-20261227-112742-70655875.png", 2: "porte-rd/ventre-colonna-controluce-20261227-112733-c09ef36f.png",
                  3: "porte-rd/ventre-colonna-membrana-20261227-112656-ea2bbbc2.png"}
VENTRE_COLONNE_FERME = {1: "colonna-fuso", 2: "colonna-controluce", 3: "colonna-membrana"}  # in strumenti/riferimenti/ventre
VENTRE_PORTE = {"ingresso": ("a8-porta-wall_ingresso_closed/20261227-112538-3.png", "a8-porta-wall_ingresso_open/20261227-112655-1.png"),
                "uscita": ("a8-porta-wall_uscita_closed/20261227-112534-2.png", "a8-porta-wall_uscita_open/20261227-112648-1.png")}
VENTRE_FRAGILE = "a8-fragile/20261227-112711-2.png"
VENTRE_LUCINA = "a8-oggetto-lucina/20261227-112525-2.png"
VENTRE_FUOCO = "porte-rd/braciere-ventre-20261227-112703-cbe8818b.png"
VENTRE_LANTERNA = "a8-oggetto-lanterna/20261227-112521-1.png"
# Quale tocca a un livello lo dice la posizione: con tre disegni il 19 ha i soldatini e il 20 la poltrona, con due avevano lo stesso.
VENTRE_A_TERRA = {1: ("a8-oggetto-terra-sedia/20261227-112528-2.png", 58, 2.3), 2: ("a8-oggetto-terra-soldatini/20261227-112521-2.png", 44, 2.1),
                  3: ("a8-oggetto-terra-soldatini/20261227-112523-1.png", 44, 1.8)}
VENTRE_MANO = "porte-rd/ventre-mano-20261227-111253-4da19e04.png"
VENTRE_LATO = 4  # il pavimento è un disegno solo di 4×4 celle, che si ripete


def e_piombo(c) -> bool:
    """Le vene sono grigie e fredde: la carne è molto più rossa che blu, l'osso molto più giallo."""
    return c[3] > 0 and c[2] >= c[0] * .86 and max(c[:3]) - min(c[:3]) < 24 and luminanza(c) > 24


def carne_continua(grezza: str, quanto: float) -> Image.Image:
    """La grezza ridotta a 4×4 celle, che si ripete senza giunture: ai bordi sfuma nella copia spostata di mezzo disegno, che
    lì è continua."""
    from PIL import ImageFilter
    n = VENTRE_LATO * CELLA
    im = (Image.open(Path(__file__).resolve().parent / ".grezze" / grezza).convert("RGB").resize((n, n), Image.BOX)
          .filter(ImageFilter.UnsharpMask(1, 60, 0)))
    px, out = im.load(), Image.new("RGB", (n, n))
    for y in range(n):
        for x in range(n):
            k = min(1, max(0, (min(x, y, n - 1 - x, n - 1 - y) - 2) / 26))
            a, b = px[x, y], px[(x + n // 2) % n, (y + n // 2) % n]
            out.putpixel((x, y), tuple(min(255, round((p * k + q * (1 - k)) * quanto)) for p, q in zip(a, b)))
    return out.quantize(colors=96, method=Image.Quantize.MEDIANCUT, dither=Image.Dither.NONE).convert("RGB")


def cime_di_carne(carne: Image.Image, quante: int) -> list[Image.Image]:
    """Celle che si affiancano in qualunque ordine: la prima si ripete da sola, le altre ne hanno lo stesso bordo. Le chiazze più
    larghe di una fibra si tolgono, o ogni giuntura si vede come un gradino di luce."""
    from PIL import ImageFilter
    chiazze, medio = carne.filter(ImageFilter.GaussianBlur(9)), sum(map(luminanza, carne.get_flattened_data())) / (carne.width * carne.height)
    piana = Image.new("RGB", carne.size)
    for y in range(carne.height):
        for x in range(carne.width):
            q = medio / max(1, luminanza(chiazze.getpixel((x, y))))
            piana.putpixel((x, y), tuple(min(255, round(v * q)) for v in carne.getpixel((x, y))))
    carne = piana
    lato = lambda im, x, y: im.getpixel((x % CELLA, y % CELLA))
    out: list[Image.Image] = []
    for n in range(quante):
        sua = carne.crop((n * CELLA, CELLA, (n + 1) * CELLA, 2 * CELLA))
        cella = Image.new("RGB", (CELLA, CELLA))
        for y in range(CELLA):
            for x in range(CELLA):
                k = min(1, max(0, (min(x, y, CELLA - 1 - x, CELLA - 1 - y) - 2) / 22))
                bordo = out[0].getpixel((x, y)) if out else lato(sua, x + CELLA // 2, y + CELLA // 2)
                cella.putpixel((x, y), tuple(round(p * k + q * (1 - k)) for p, q in zip(sua.getpixel((x, y)), bordo)))
        out.append(cella)
    return out


def carne_attorno(muro: Path, carne: Image.Image) -> None:
    """La carne e le costole attorno a un bambino, della stessa materia degli altri muri: resta l'ombreggiatura del disegno, e il
    bambino, dentro l'ovale, non si tocca."""
    im = Image.open(muro).convert("RGBA")
    for y in range(CIMA_MURO, CELLA):
        for x in range(CELLA):
            if ((x - 36) / 22) ** 2 + ((y - 40) / 28) ** 2 <= 1:
                continue
            c, l = im.getpixel((x, y)), luminanza(im.getpixel((x, y)))
            fibra = carne.getpixel((x + 90, y + 100))
            if c[1] > c[0] * .72:  # osso: più giallo, coi pori della fibra
                poro = min(1.08, max(.72, luminanza(fibra) / 62))
                nuovo = (l * 1.1 * poro, l * .87 * poro, l * .6 * poro)
            else:
                ombra = min(1, l / 62)
                nuovo = tuple(v * ombra for v in fibra)
            im.putpixel((x, y), tuple(min(255, round(v)) for v in nuovo) + (255,))
    im.save(muro)


def sotto_la_pelle(cartella: Path, pavimento: Image.Image) -> None:
    """`SottoPelle/mano_<1..7>` e `volto_1`: chi preme da sotto il pavimento. Prende i colori del pavimento, scelti per luminosità,
    e verso il bordo svanisce, così sta su ogni cella; di quanto affiora lo decide il gioco (`src/world/HandsBelow.ts`)."""
    from PIL import ImageFilter
    grezze, uscita = Path(__file__).resolve().parent / ".grezze", cartella / "SottoPelle"
    uscita.mkdir(parents=True)
    scala = sorted(pavimento.get_flattened_data(), key=luminanza)
    volto = Image.open(Path(__file__).resolve().parent / "riferimenti" / "ventre" / "volto.png")
    pezzi = [(f"mano_{n}", f, (36, 36, 23, 24)) for n, f in enumerate(fotogrammi_rd(grezze / VENTRE_MANO)[:13:2], 1)]
    for nome, f, (cx, cy, rx, ry) in [*pezzi, ("volto_1", volto, (37, 38, 27, 29))]:
        f = f.convert("RGB")
        ordine = sorted(luminanza(c) for c in f.get_flattened_data())
        # La luce è quella che le arriva da sotto la pelle: solo su ciò che sporge, dita e lineamenti.
        out, calda, sfumata = Image.new("RGBA", f.size), Image.new("RGB", f.size), f.filter(ImageFilter.GaussianBlur(.6))
        for y in range(CELLA):
            for x in range(CELLA):
                k = min(1, max(0, (1 - math.hypot((x - cx) / rx, (y - cy) / ry)) / .35))
                if not k:
                    continue
                posto = bisect.bisect_left(ordine, luminanza(f.getpixel((x, y)))) / len(ordine)
                c = scala[min(len(scala) - 1, int(posto * len(scala)))]
                out.putpixel((x, y), tuple(min(255, round(v * (.7 + .75 * posto))) for v in c) + (round(255 * k),))
                sporge = bisect.bisect_left(ordine, luminanza(sfumata.getpixel((x, y)))) / len(ordine)
                calda.putpixel((x, y), (round(255 * k * max(0, (sporge - .35) / .65) ** 1.6),) * 3)
        out.save(uscita / f"{nome}.png")
        calda.save(uscita / f"{nome}_luce.png")
        rilievo = f.filter(ImageFilter.GaussianBlur(.8)).convert("RGBA")
        normale = normal_dal_rilievo(rilievo, 3)
        normale.putalpha(out.getchannel("A"))
        normale.save(uscita / f"{nome}_normal.png")


def luce_delle_vene(cartella: Path) -> None:
    """`X_luce`: di ogni muro, le sole vene di piombo; il gioco le accende col battito. Le macchie grigie piccole sono carne."""
    for file in sorted(cartella.glob("RandomWalls/wall_horizontal_?.png")):
        im = Image.open(file).convert("RGBA")
        piombo = {(x, y) for y in range(CIMA_MURO, im.height) for x in range(im.width) if e_piombo(im.getpixel((x, y)))}
        out = Image.new("RGBA", im.size)
        while piombo:
            macchia, coda = [], [piombo.pop()]
            while coda:
                x, y = coda.pop()
                macchia.append((x, y))
                for v in [(x + a, y + b) for a in (-1, 0, 1) for b in (-1, 0, 1)]:
                    if v in piombo:
                        piombo.remove(v)
                        coda.append(v)
            if len(macchia) >= 14:
                for p in macchia:
                    out.putpixel(p, im.getpixel(p))
        out.save(file.with_name(file.stem + "_luce.png"))


def risveglio(fermo: Image.Image, foglio: Path, ovale: tuple[int, int, int, int], uscita: Path, nome: str, alto: int = CELLA) -> None:
    """`<nome>_<1..16>`, dal sonno a sveglio, e `_luce`, il solo ovale, che si scalda da dentro. Retro Diffusion ridisegna tutto il
    pezzo con pochi colori: del foglio resta ciò che si muove nell'ovale (centro e raggi), il resto è `fermo`, il disegno del modello."""
    fr = [f.convert("RGBA") for f in fotogrammi_rd(foglio, CELLA, alto)]
    cx, cy, rx, ry = ovale
    for n, f in enumerate(reversed(fr), 1):
        pezzo, calda = fermo.copy(), Image.new("RGBA", f.size)
        for y in range(f.height):
            for x in range(f.width):
                if math.hypot((x - cx) / rx, (y - cy) / ry) > 1 or not CIMA_MURO < y < f.height - 4 or not fermo.getpixel((x, y))[3]:
                    continue
                c, sveglio = f.getpixel((x, y)), fr[0].getpixel((x, y))
                if c[3] and max(abs(p - q) for p, q in zip(c[:3], sveglio[:3])) > 24:
                    pezzo.putpixel((x, y), c)
                c = pezzo.getpixel((x, y))
                # il caldo viene da dentro: pieno dove il disegno è chiaro (volto, mani), spento verso il bordo
                lontano = math.hypot((x - cx) / rx, (y - cy + 2) / ry)
                quanto = min(1.7, (luminanza(c) / 88) ** 1.3) * min(1, max(0, (1.08 - lontano) / .6))
                calda.putpixel((x, y), tuple(min(255, round(v * quanto)) for v in c[:3]) + (255,))
        pezzo.save(uscita / f"{nome}_{n}.png")
        calda.save(uscita / f"{nome}_{n}_luce.png")


def bambini(cartella: Path) -> None:
    """`Bambini/bambino_<speciale>_<1..16>`: il risveglio nei muri, fra le due costole."""
    grezze = Path(__file__).resolve().parent / ".grezze"
    uscita = cartella / "Bambini"
    uscita.mkdir(parents=True, exist_ok=True)
    for k, (_, foglio) in VENTRE_BAMBINI.items():
        speciale = cartella / "SpecialWalls" / f"wall_special_{k}.png"
        risveglio(Image.open(speciale).convert("RGBA"), grezze / foglio, (36, 40, 22, 28), uscita, f"bambino_{k}")
        Image.open(uscita / f"bambino_{k}_1.png").save(speciale)


def colonne(cartella: Path) -> None:
    """`Colonne/colonna_<k>_<1..16>`, il risveglio, e `colonna_<k>`, che dorme e porta normal e lucido di tutti: cambia poco, e una
    normal per fotogramma riempiva l'atlas. `Objects/object_unpassable_1` è la prima, per l'editor."""
    import tempfile
    qui, uscita = Path(__file__).resolve().parent, cartella / "Colonne"
    uscita.mkdir()
    (cartella / "Objects").mkdir(exist_ok=True)
    with tempfile.TemporaryDirectory() as d:
        for k, foglio in VENTRE_COLONNE.items():
            fermo = Image.open(qui / "riferimenti" / "ventre" / f"{VENTRE_COLONNE_FERME[k]}.png").convert("RGBA")
            risveglio(fermo, qui / ".grezze" / foglio, (36, 48, 26, 35), Path(d), "c", fermo.height)
            for n in range(1, 17):
                for coda in ("", "_luce"):
                    tela = Image.new("RGBA", COLONNA_TELA)
                    tela.paste(Image.open(Path(d) / f"c_{n}{coda}.png"), (0, COLONNA_TELA[1] // 2 + 24 - COLONNA_PIEDE))
                    tela.save(uscita / f"colonna_{k}_{n}{coda}.png")
            Image.open(uscita / f"colonna_{k}_1.png").save(uscita / f"colonna_{k}.png")
    Image.open(uscita / "colonna_1.png").save(cartella / "Objects" / "object_unpassable_1.png")


COLONNA_TELA = (72, 152)
COLONNA_PIEDE = 102  # la riga del piede nei fogli delle colonne


def ventre(cartella: Path) -> None:
    """Tutta l'ambientazione 8 dalle grezze scelte, luce compresa: si rilancia da capo a ogni scelta cambiata."""
    import tempfile
    from PIL import ImageFilter
    grezze = Path(__file__).resolve().parent / ".grezze"
    ricomponi(cartella, 8, [VENTRE_PAVIMENTO, VENTRE_CARNE, *VENTRE_MURI, VENTRE_PILASTRO, *VENTRE_COLONNE.values(), VENTRE_MANO,
                            *(g for b in (*VENTRE_BAMBINI.values(), *VENTRE_PORTE.values()) for g in b), VENTRE_FRAGILE, VENTRE_LUCINA,
                            VENTRE_FUOCO, VENTRE_LANTERNA, *(g for g, *_ in VENTRE_A_TERRA.values())])
    (cartella / "Pavimento").mkdir(parents=True)
    pavimento, lato = carne_continua(VENTRE_PAVIMENTO, .72), VENTRE_LATO * CELLA
    # Il rilievo si calcola sul disegno ripetuto attorno a sé, o ogni cella avrebbe il bordo piatto.
    largo = Image.new("RGB", (lato * 3, lato * 3))
    for n in range(9):
        largo.paste(pavimento, (n % 3 * lato, n // 3 * lato))
    normale = normal_dal_rilievo(largo.crop((lato - 8, lato - 8, lato * 2 + 8, lato * 2 + 8)).filter(ImageFilter.GaussianBlur(1.1)).convert("RGBA"), 6)
    for k in range(VENTRE_LATO ** 2):
        x, y = k % VENTRE_LATO * CELLA, k // VENTRE_LATO * CELLA
        file = cartella / "Pavimento" / f"pavimento_{k + 1}.png"
        pavimento.crop((x, y, x + CELLA, y + CELLA)).save(file)
        normale.crop((x + 8, y + 8, x + 8 + CELLA, y + 8 + CELLA)).convert("RGB").save(file.with_name(f"pavimento_{k + 1}_normal.png"))
        Image.new("RGB", (CELLA, CELLA), (24, 24, 24)).save(file.with_name(f"pavimento_{k + 1}_spec.png"))
    sotto_la_pelle(cartella, pavimento)
    carne = carne_continua(VENTRE_CARNE, 1)
    primo = cartella / "RandomWalls" / "wall_horizontal_1.png"
    for n, g in enumerate(VENTRE_MURI, 1):
        pezzo_atrio(grezze / g, cartella / "RandomWalls" / f"wall_horizontal_{n}.png")
    cime = cime_di_carne(carne, 4)
    (cartella / "Massa").mkdir(parents=True)
    for k, im in enumerate(cime, 1):
        im.save(cartella / "Massa" / f"massa_{k}.png")
    for k in (1, 2):
        cime[k].crop((0, 0, 24, CELLA)).save(cartella / "RandomWalls" / f"wall_vertical_{k}.png")
    pezzo_stretto(grezze / VENTRE_PILASTRO, cartella / "RandomPillars" / "pillar_1.png", 30)
    for k, (g, _) in VENTRE_BAMBINI.items():
        muro = cartella / "SpecialWalls" / f"wall_special_{k}.png"
        pezzo_atrio(grezze / g, muro, primo)
        carne_attorno(muro, carne)
    cime_a_lastre(cartella, lambda caso, w, h: cime[0].crop((0, 0, w, h)), cime[0].getpixel((0, 0)))
    bambini(cartella)
    luce_delle_vene(cartella)
    colonne(cartella)
    for porta, (chiusa, aperta) in VENTRE_PORTE.items():
        nome = f"ventre-{porta}"
        c, a = (cartella / f"wall_{porta}_{stato}.png" for stato in ("closed", "open"))
        pezzo_atrio(grezze / chiusa, c)
        pezzo_atrio(grezze / aperta, a)
        porta_animata(nome, "chiusura" if porta == "ingresso" else "apertura", cartella, c, a)
        arco_davanti(cartella, porta, nome)
    with tempfile.TemporaryDirectory() as d:
        fragile = cartella / "wall_horizontal_breakable.png"
        pezzo_atrio(grezze / VENTRE_FRAGILE, fragile, primo)
        im = Image.open(fragile).convert("RGBA")
        im.paste(cime[0].crop((0, 0, CELLA, CIMA_MURO)), (0, 0))
        im.save(fragile)
        muro_sfondato(cartella, im.copy(), im)
        oggetto(grezze / VENTRE_LUCINA, Path(d) / "lucina.png", 58, (48, 80), 64)
        lucina(Path(d) / "lucina.png", cartella)
        fuoco(Path(d) / "lucina.png", grezze / VENTRE_FUOCO, cartella)
        lanterna = Path(d) / "lanterna.png"
        oggetto(grezze / VENTRE_LANTERNA, lanterna, 24, (32, 32), 28)
        Image.open(lanterna).transpose(Image.FLIP_LEFT_RIGHT).save(lanterna)  # il braccio esce dallo stipite verso il muro
        lanterna_portone(lanterna, cartella, scoperta=True, sporge=True)
    for k, (g, alto, quanto) in VENTRE_A_TERRA.items():
        file = cartella / "Objects" / f"object_passable_{k}.png"
        oggetto(grezze / g, file, alto, (72, 80), 47)  # le loro celle hanno un muro a sud, che ne copre metà
        tono(Image.open(file), quanto).save(file)
    luce(cartella)
    vano_trasparente(cartella)


# --- Il giardino cresciuto (ambientazione 9) -----------------------------------------------------------------------

CRESCIUTO_PRATO = "a9-pavimento-fiori/20261227-140430-1.png"
CRESCIUTO_CHIOME = ["a9-pavimento-chioma/20261227-140431-1.png", "a9-pavimento-chioma/20261227-140428-2.png"]  # affiancate: una sola si vedeva ripetere
# I piani della scena, dal più lontano: luminosità media, contrasto, saturazione, e la tinta che li sposta verso il freddo o il caldo. Come
# nell'aria vera, chi è lontano è sbiadito e freddo e chi è vicino pieno e caldo: al contrario, le siepi accanto a Mark sembravano in fondo.
# Il prato resta sotto i colori pieni di ciò che conta (Mark, nastrini, chiave, cancelli), o i nastrini spariscono fra i fiori.
CRESCIUTO_PIANI = {"chiome": (62, .2, .42), "siepi": (74, .85, .9), "lati": (62, .6, .85), "prato": (104, .55, .74), "ciuffi": (112, .72, .8)}
CRESCIUTO_TINTE = {"chiome": (.86, 1, 1.1), "siepi": (1.02, 1.02, .68), "lati": (1.02, 1.02, .68)}
FRANGIA = 12  # pixel in cui il bordo di una chioma si apre in foglie
CRESCIUTO_SOLCO = "a9-solco/20261227-140657-1.png"
CRESCIUTO_SIEPI = ["a9-siepe-selvatica/20261227-140419-1.png", "a9-siepe-rose/20261227-140420-1.png", "a9-siepe-edera/20261227-140422-1.png",
                   "a9-siepe-alta/20261227-140417-1.png", "a9-siepe-selvatica/20261227-140419-2.png", "a9-siepe-rose/20261227-140426-2.png",
                   "a9-siepe-edera/20261227-140418-2.png", "a9-siepe-alta/20261227-140420-2.png"]
CRESCIUTO_PILASTRI = [("a9-siepe-alta/20261227-140417-1.png", 40), ("a9-siepe-rose/20261227-140420-1.png", 12)]  # grezza, prima colonna
CRESCIUTO_CANCELLI = {"ingresso": ("a9-cancello-wall_ingresso_closed/20261227-140434-2.png", "a9-cancello-wall_ingresso_open/20261227-140657-1.png"),
                      "uscita": ("a9-cancello-wall_uscita_closed/20261227-140422-2.png", "a9-cancello-wall_uscita_open/20261227-140656-2.png")}
CRESCIUTO_LANTERNA = "a9-oggetto-lanterna/20261227-140657-2.png"
CRESCIUTO_CAVALLINO = "a9-oggetto-cavallino/20261227-140708-1.png"
CRESCIUTO_A_TERRA = [("a9-oggetto-giacca/20261227-140702-2.png", 39), ("a9-oggetto-cassetta/20261227-140656-1.png", 42)]  # grezza, altezza
CRESCIUTO_CIUFFI = {"spighe": 30, "erba": 20, "margherite": 28, "papaveri": 30, "fiordalisi": 28, "soffione": 27}  # alti così, in pixel di gioco
FARFALLE = [((246, 176, 48), (178, 88, 26)), ((240, 240, 226), (150, 158, 150)), ((104, 150, 240), (48, 74, 160))]  # ala, bordo dell'ala
# Aperta, a metà, chiusa: a ala, b bordo, c corpo.
FARFALLA = [["bb...bb", "baa.aab", "baacaab", ".bacab.", ".bacab.", "..b.b.."],
            [".......", ".bb.bb.", ".bacab.", ".bacab.", "..bcb..", "......."],
            ["...b...", "..ba...", "..bac..", "...ac..", "...bc..", "......."]]
SEME = [".s.s.", "s.s.s", "..g..", "..g..", "..c.."]  # s seta, g gambo, c seme
CIUFFO_TELA = (48, 40)
CIUFFO_PIEGHE = 4  # fotogrammi per parte: 0 è dritto, ±4 è l'erba che Mark sposta passando
CIUFFO_CORSA = 9  # di quanti pixel si sposta la punta di un ciuffo alto come la tela, alla piega più forte
SOLCO_ERBA_ALTO = 50  # la riga della cella su cui corre il solco: poco sopra i piedi di Mark, che stanno a 60
SOLCO_ERBA_META = 13  # mezza altezza della fascia presa dalla grezza, bordi d'erba compresi
SBORDO_SIEPE = 6  # righe disegnate sopra la cella: la cima cresciuta dei cancelli, che il pezzo `_up` porta con sé


def sulla_tela(grezza: str) -> Image.Image:
    """Una grezza nata da un riferimento ×12 posato a (80, 80): blocchi fissi, colore prevalente, trasparenza a maggioranza. Sopra la cella
    restano le `SBORDO_SIEPE` righe in cui i rami escono dal pezzo."""
    im = Image.open(Path(__file__).resolve().parent / ".grezze" / grezza).convert("RGBA")
    out = Image.new("RGBA", (CELLA, CELLA + SBORDO_SIEPE))
    for y in range(out.height):
        for x in range(CELLA):
            x0, y0 = 80 + x * 12, 80 + (y - SBORDO_SIEPE) * 12
            cs = list(im.crop((x0 + 2, y0 + 2, x0 + 10, y0 + 10)).get_flattened_data())
            pieni = [c for c in cs if c[3] >= 128]
            if len(pieni) * 2 < len(cs):
                continue
            k = Counter((c[0] // 10, c[1] // 10, c[2] // 10) for c in pieni).most_common(1)[0][0]
            sel = [c for c in pieni if (c[0] // 10, c[1] // 10, c[2] // 10) == k]
            out.putpixel((x, y), tuple(sum(c[t] for c in sel) // len(sel) for t in range(3)) + (255,))
    return out


def verde_continuo(grezza: str, seme: int, bordo: str | None = None) -> Image.Image:
    """La grezza ridotta a 4×4 celle, che si ripete senza giunture. Verso i bordi passa a macchie nella copia di `bordo` (di suo, sé stessa)
    spostata di mezzo disegno, che lì è continua: sfumare le due farebbe erba doppia e sfocata. Fogli con lo stesso `bordo` si affiancano."""
    import random
    from PIL import ImageFilter
    n = VENTRE_LATO * CELLA
    ridotta = lambda g: (Image.open(Path(__file__).resolve().parent / ".grezze" / g).convert("RGB").resize((n, n), Image.BOX)
                         .filter(ImageFilter.UnsharpMask(1, 70, 0)))
    im, comune = ridotta(grezza), ridotta(bordo or grezza).load()
    caso = random.Random(seme)
    macchie = Image.new("L", (n // 6, n // 6))
    macchie.putdata([caso.randrange(256) for _ in range(macchie.width * macchie.height)])
    macchie = macchie.resize((n, n), Image.BICUBIC)
    px, pm, out = im.load(), macchie.load(), Image.new("RGB", (n, n))
    for y in range(n):
        for x in range(n):
            k = (min(x, y, n - 1 - x, n - 1 - y) - 2) / 24
            out.putpixel((x, y), px[x, y] if k > pm[x, y] / 255 else comune[(x + n // 2) % n, (y + n // 2) % n])
    # MAXCOVERAGE tiene i colori rari: con gli altri metodi i fiori diventavano color erba.
    return out.quantize(colors=200, method=Image.Quantize.MAXCOVERAGE, kmeans=4, dither=Image.Dither.NONE).convert("RGB")


def rilievo_continuo(foglio: Image.Image, sfuma: float, forza: float) -> Image.Image:
    """La normal di un foglio che si ripete: calcolata sul foglio ripetuto attorno a sé, o ogni bordo sarebbe piatto."""
    from PIL import ImageFilter
    w, h = foglio.size
    largo = Image.new("RGB", (w * 3, h * 3))
    for k in range(9):
        largo.paste(foglio, (k % 3 * w, k // 3 * h))
    vicino = largo.crop((w - 8, h - 8, w * 2 + 8, h * 2 + 8)).filter(ImageFilter.GaussianBlur(sfuma)).convert("RGBA")
    return normal_dal_rilievo(vicino, forza).crop((8, 8, 8 + w, 8 + h)).convert("RGB")


def a_celle(foglio: Image.Image, normal: Image.Image, cartella: Path, nome: str, spec: int | None = None) -> None:
    cartella.mkdir(parents=True, exist_ok=True)
    colonne = foglio.width // CELLA
    for k in range(colonne * (foglio.height // CELLA)):
        x, y = k % colonne * CELLA, k // colonne * CELLA
        box = (x, y, x + CELLA, y + CELLA)
        foglio.crop(box).save(cartella / f"{nome}_{k + 1}.png")
        normal.crop(box).save(cartella / f"{nome}_{k + 1}_normal.png")
        if spec is not None:
            Image.new("RGB", (CELLA, CELLA), (spec, spec, spec)).save(cartella / f"{nome}_{k + 1}_spec.png")


def solco_nell_erba(cartella: Path) -> None:
    """Il sentiero della madre: solo la terra battuta e l'erba che ci si piega sopra, trasparente attorno, da posare sul prato. I pezzi dritti
    sono quattro, uno per colonna del foglio, così corre continuo; le curve lo piegano lungo un quarto di ellisse."""
    im = Image.open(Path(__file__).resolve().parent / ".grezze" / CRESCIUTO_SOLCO).convert("RGB").resize((VENTRE_LATO * CELLA,) * 2, Image.BOX)
    n = im.width
    terra = lambda c: c[0] > c[1] + 6 and c[0] > 90
    righe = [sum(terra(im.getpixel((x, y))) for x in range(n)) for y in range(n // 3, n * 2 // 3)]
    centro = n // 3 + round(sum(k * r for k, r in enumerate(righe)) / sum(righe))
    fascia = Image.new("RGBA", (n, SOLCO_ERBA_META * 2))
    di_terra = [[terra(im.getpixel((x, centro - SOLCO_ERBA_META + y))) for x in range(n)] for y in range(fascia.height)]
    for y in range(fascia.height):
        for x in range(n):
            # Un pixel d'erba oltre la terra è l'ombra del bordo: senza, il solco sembra un nastro posato.
            if any(0 <= y + b < fascia.height and di_terra[y + b][(x + a) % n] for a in (-1, 0, 1) for b in (-1, 0, 1)):
                fascia.putpixel((x, y), im.getpixel((x, centro - SOLCO_ERBA_META + y)) + (255,))

    def preso(lungo: float, attraverso: float) -> tuple[int, int, int, int]:
        y = math.floor(attraverso + SOLCO_ERBA_META)
        return fascia.getpixel((math.floor(lungo) % n, y)) if 0 <= y < fascia.height else (0, 0, 0, 0)

    def pezzo(da: str, quale: int) -> Image.Image:
        out = Image.new("RGBA", (CELLA, CELLA))
        for y in range(CELLA):
            for x in range(CELLA):
                cx, cy = x + .5, y + .5
                if da in ("EO", "E", "O"):
                    c = preso(x + quale * CELLA, cy - SOLCO_ERBA_ALTO)
                    fine = {"EO": 99, "E": x - 22, "O": 49 - x}[da]
                elif da in ("NS", "N", "S"):
                    c = preso(y + quale * CELLA, cx - CELLA / 2)
                    fine = {"NS": 99, "N": 60 - y, "S": y - 30}[da]
                else:
                    # il quarto di ellisse fra il centro del lato nord (o sud) e la riga del solco sul lato est (o ovest)
                    alto = SOLCO_ERBA_ALTO if da[0] == "N" else CELLA - SOLCO_ERBA_ALTO
                    dx, dy = (CELLA - cx if da[1] == "E" else cx) / (CELLA / 2), (cy if da[0] == "N" else CELLA - cy) / alto
                    r, a = math.hypot(dx, dy), math.atan2(dy, dx)
                    raggio = math.hypot(CELLA / 2 * math.cos(a), alto * math.sin(a))
                    c, fine = preso(a * (CELLA / 2 + alto) / 2, (r - 1) * raggio), 99
                # un solco che finisce si perde nell'erba, a ciuffi
                if c[3] and (fine > 14 or fine > (x * 7 + y * 13 + x * y) % 14):
                    out.putpixel((x, y), c)
        return out

    (cartella / "Sentiero").mkdir(parents=True)

    def salva(nome: str, parti: list[Image.Image]) -> None:
        out = parti[0]
        for p in parti[1:]:
            out.alpha_composite(p)
        file = cartella / "Sentiero" / f"sentiero_{nome}.png"
        out.save(file)
        normal_dal_rilievo(out, 2.5).save(file.with_name(f"sentiero_{nome}_normal.png"))

    for maschera in MASCHERE_SENTIERO:
        if maschera == "EO":
            for k in range(VENTRE_LATO):
                salva("EO" if k == 0 else f"EO_{k + 1}", [pezzo("EO", k)])
            continue
        if maschera == "0":
            parti = ["E", "O"]
        elif len(maschera) == 2 or len(maschera) == 1:
            parti = [{"ES": "SE"}.get(maschera, maschera)]
        else:
            parti = [p for p in ("NS", "EO") if all(l in maschera for l in p)]
            parti += [p for p in ("N", "S", "E", "O") if p in maschera and not any(p in q for q in parti)]
        salva(maschera, [pezzo(p, 0) for p in parti])


def sul_piano(im: Image.Image, piano: str, media: float | None = None) -> Image.Image:
    """Porta l'immagine alla luminosità, al contrasto e alla saturazione del suo piano (`CRESCIUTO_PIANI`). `media`: la luminosità di partenza,
    se `im` è un pezzo di un insieme che deve restare in proporzione. Ogni azzurro e viola di fiore passa al rosa: l'azzurro è dei nastrini."""
    import colorsys
    chiaro, contrasto, saturazione = CRESCIUTO_PIANI[piano]
    tinta = CRESCIUTO_TINTE.get(piano, (1, 1, 1))
    media = media_luce(im) if media is None else media
    fatti: dict[tuple[int, ...], tuple[int, ...]] = {}

    def tono(c: tuple[int, ...]) -> tuple[int, ...]:
        h, s, v = colorsys.rgb_to_hsv(*(q / 255 for q in c[:3]))
        if .52 < h < .82 and s > .25 and v > .3:
            c = (*(round(q * 255) for q in colorsys.hsv_to_rgb(.88, s * .7, v)), *c[3:])
        l = luminanza(c)
        nuova = chiaro + (l - media) * contrasto
        k = nuova / max(l, 1)
        colore = saturazione * min(1, l / 24)  # il quasi nero, schiarito, prendeva un blu acceso che nel disegno non si vede
        return (*(max(0, min(255, round((nuova + (q * k - nuova) * colore) * t))) for q, t in zip(c[:3], tinta)), *c[3:])

    out = im.copy()
    out.putdata([fatti.setdefault(c, tono(c)) if c not in fatti else fatti[c] for c in im.get_flattened_data()])
    return out


def foglie_calde(im: Image.Image) -> Image.Image:
    """Le foglie attorno a un cancello con la tinta delle siepi; ferro, pietra e rose restano com'erano."""
    import colorsys

    def tono(c: tuple[int, ...]) -> tuple[int, ...]:
        h, s, _ = colorsys.rgb_to_hsv(*(q / 255 for q in c[:3]))
        return (*(min(255, round(q * t)) for q, t in zip(c[:3], CRESCIUTO_TINTE["siepi"])), *c[3:]) if .2 < h < .56 and s > .2 else c

    out = im.copy()
    out.putdata([tono(c) for c in im.get_flattened_data()])
    return out


def media_luce(*pezzi: Image.Image) -> float:
    l = [luminanza(c) for im in pezzi for c in im.convert("RGBA").get_flattened_data() if c[3]]
    return sum(l) / len(l)


def con_lati_comuni(im: Image.Image, comune: Image.Image, seme: int, largo: int = 14) -> Image.Image:
    """Ai due lati la siepe passa, a macchie di foglie, nella parte centrale di `comune`, che lì è continua: così le siepi si affiancano in
    qualunque ordine."""
    import random
    caso, out = random.Random(seme), im.copy()
    macchie = Image.new("L", (CELLA // 4, CELLA // 4))
    macchie.putdata([caso.randrange(256) for _ in range(macchie.width * macchie.height)])
    macchie = macchie.resize((CELLA, CELLA), Image.BICUBIC)
    for y in range(CELLA):
        for x in range(CELLA):
            if (min(x, CELLA - 1 - x) - 1) / largo < macchie.getpixel((x, y)) / 255:
                out.putpixel((x, y), comune.getpixel(((x + CELLA // 2) % CELLA, y)))
    return out


def a_frangia(im: Image.Image, dal_bordo) -> None:
    """Apre in foglie il bordo di una chioma: verso l'orlo restano solo i pixel al sole, che sono le foglie, e il buio fra loro sparisce."""
    chiaro = sorted(luminanza(c) for c in im.get_flattened_data())
    for y in range(im.height):
        for x in range(im.width):
            d = dal_bordo(x, y)
            if d < FRANGIA and luminanza(im.getpixel((x, y))) < chiaro[int(len(chiaro) * .85 * (1 - d / FRANGIA))]:
                im.putpixel((x, y), (0, 0, 0, 0))


def siepi_dall_alto(cartella: Path, cima: Image.Image) -> None:
    """I muri laterali, di cui si vede solo la cima, coi bordi di foglie: le foglie della massa, coi colori delle siepi."""
    for k in (1, 2):
        im = cima.crop((k * 90, 0, k * 90 + 24, CELLA)).convert("RGBA")
        a_frangia(im, lambda x, y: min(x, 23 - x))
        im.save(cartella / "RandomWalls" / f"wall_vertical_{k}.png")


def oggetto_fitto(grezza: Path, uscita: Path, alto: int, tela: tuple[int, int], base: int) -> None:
    """Come `oggetto`, per un disegno molto più fitto dei pixel che avrà: ogni pixel è la media della sua zona. Con un pixel ogni tanti la giacca e il
    muschio diventavano un tappeto di puntini. Un orlo scuro la stacca dall'erba."""
    from PIL import ImageFilter
    im = Image.open(grezza).convert("RGBA")
    im = im.crop(im.getchannel("A").point(lambda a: 255 if a >= 128 else 0).getbbox())
    piccola = im.resize((round(im.width * alto / im.height), alto), Image.BOX)
    colori = piccola.convert("RGB").filter(ImageFilter.UnsharpMask(1, 60, 0))
    pieno = lambda x, y: 0 <= x < piccola.width and 0 <= y < alto and piccola.getpixel((x, y))[3] >= 128
    t = Image.new("RGBA", tela)
    x0, y0 = (tela[0] - piccola.width) // 2, base - alto
    for y in range(alto):
        for x in range(piccola.width):
            if pieno(x, y):
                orlo = not all(pieno(x + a, y + b) for a, b in ((-1, 0), (1, 0), (0, -1), (0, 1)))
                t.putpixel((x0 + x, y0 + y), (*(round(c * (.45 if orlo else 1)) for c in colori.getpixel((x, y))), 255))
    t.save(uscita)


def ciuffi(cartella: Path) -> None:
    """I ciuffi d'erba alta, dritti e piegati dal vento o da chi passa: ogni riga si sposta di pixel interi, tanto più quanto è alta, e la punta
    piegata si abbassa."""
    import tempfile
    grezze = Path(__file__).resolve().parent / ".grezze"
    (cartella / "Ciuffi").mkdir(parents=True)
    for nome, alto in CRESCIUTO_CIUFFI.items():
        with tempfile.TemporaryDirectory() as d:
            file = Path(d) / "ciuffo.png"
            oggetto(sorted((grezze / f"a9-ciuffo-{nome}").glob("*.png"))[0], file, alto, CIUFFO_TELA, CIUFFO_TELA[1])
            fermo = sul_piano(Image.open(file).convert("RGBA"), "ciuffi")
        for piega in range(-CIUFFO_PIEGHE, CIUFFO_PIEGHE + 1):
            im = Image.new("RGBA", CIUFFO_TELA)
            for y in range(CIUFFO_TELA[1]):
                su = (CIUFFO_TELA[1] - 1 - y) / CIUFFO_TELA[1]
                spinta = CIUFFO_CORSA * piega / CIUFFO_PIEGHE * su ** 1.6
                giu = round(abs(spinta) * .35)
                im.alpha_composite(fermo.crop((0, y, CIUFFO_TELA[0], y + 1)), (0, min(CIUFFO_TELA[1] - 1, y + giu))) if round(spinta) == 0 else \
                    im.paste(fermo.crop((max(0, -round(spinta)), y, CIUFFO_TELA[0] - max(0, round(spinta)), y + 1)),
                             (max(0, round(spinta)), min(CIUFFO_TELA[1] - 1, y + giu)))
            im.save(cartella / "Ciuffi" / f"{nome}_{piega + CIUFFO_PIEGHE}.png")


def vita(cartella: Path) -> None:
    """Farfalle e semi di soffione: pochi pixel, disegnati qui sopra a mano perché a questa misura il modello non arriva."""
    (cartella / "Vita").mkdir(parents=True)

    def disegna(righe: list[str], colori: dict, nome: str) -> None:
        im = Image.new("RGBA", (len(righe[0]), len(righe)))
        for y, riga in enumerate(righe):
            for x, c in enumerate(riga):
                if c != ".":
                    im.putpixel((x, y), (*colori[c], 255))
        im.save(cartella / "Vita" / f"{nome}.png")

    for k, (ala, bordo) in enumerate(FARFALLE, 1):
        for f, righe in enumerate(FARFALLA, 1):
            disegna(righe, {"a": ala, "b": bordo, "c": (46, 34, 30)}, f"farfalla_{k}_{f}")
    disegna(SEME, {"s": (255, 255, 250), "g": (226, 226, 208), "c": (120, 92, 60)}, "seme")


def cresciuto(cartella: Path) -> None:
    """Tutta l'ambientazione 9 dalle grezze scelte, luce compresa: si rilancia da capo a ogni scelta cambiata."""
    import tempfile
    grezze = Path(__file__).resolve().parent / ".grezze"
    ricomponi(cartella, 9, [CRESCIUTO_PRATO, *CRESCIUTO_CHIOME, CRESCIUTO_SOLCO, *CRESCIUTO_SIEPI, *(g for g, _ in CRESCIUTO_PILASTRI),
                            *(g for c in CRESCIUTO_CANCELLI.values() for g in c), CRESCIUTO_LANTERNA])
    prato, lato = verde_continuo(CRESCIUTO_PRATO, 9), VENTRE_LATO * CELLA
    chioma = Image.new("RGB", (lato * len(CRESCIUTO_CHIOME), lato))
    for n, g in enumerate(CRESCIUTO_CHIOME):
        chioma.paste(verde_continuo(g, 10 + n, CRESCIUTO_CHIOME[0]), (n * lato, 0))
    prato = sul_piano(prato, "prato")
    cima = sul_piano(chioma, "lati")  # guardano il cielo, e il sole le schiarisce più della faccia delle siepi
    chioma = sul_piano(chioma, "chiome")
    a_celle(prato, rilievo_continuo(prato, 1.2, 3), cartella / "Pavimento", "pavimento", 6)
    a_celle(chioma, rilievo_continuo(chioma, .4, 5), cartella / "Massa", "massa")
    # Le celle a sud di una stanza coprono il piede della sua siepe: col bordo alto dritto si vedeva il taglio.
    for file in [f for f in sorted((cartella / "Massa").glob("massa_*.png")) if not f.stem.endswith("_normal")]:
        im = Image.open(file).convert("RGBA")
        a_frangia(im, lambda x, y: y)
        im.save(file.with_name(f"sud_{file.stem.removeprefix('massa_')}.png"))
        normal = Image.open(file.with_name(f"{file.stem}_normal.png")).convert("RGBA")
        normal.putalpha(im.getchannel("A"))
        normal.save(file.with_name(f"sud_{file.stem.removeprefix('massa_')}_normal.png"))
    solco_nell_erba(cartella)
    for d in ("RandomWalls", "RandomPillars"):
        (cartella / d).mkdir()
    dalla_cella = lambda im: im.crop((0, SBORDO_SIEPE, CELLA, CELLA + SBORDO_SIEPE))
    siepi = [dalla_cella(sulla_tela(g)) for g in CRESCIUTO_SIEPI]
    media_siepi = media_luce(*siepi)
    siepi = [sul_piano(im, "siepi", media_siepi) for im in siepi]
    for n, im in enumerate(siepi, 1):
        con_lati_comuni(im, siepi[0], n).save(cartella / "RandomWalls" / f"wall_horizontal_{n}.png")
    siepi_dall_alto(cartella, cima)
    for n, (g, x0) in enumerate(CRESCIUTO_PILASTRI, 1):
        im = sul_piano(dalla_cella(sulla_tela(g)), "siepi", media_siepi).crop((x0, 0, x0 + 30, CELLA))
        for y in range(CELLA):
            stretto = 3 + (y * 7 + n) % 3 - (y % 5 == 0) + max(0, 16 - y) // 2
            for x in range(30):
                if min(x, 29 - x) < stretto:
                    im.putpixel((x, y), (0, 0, 0, 0))
        im.save(cartella / "RandomPillars" / f"pillar_{n}.png")
    for porta, stati in CRESCIUTO_CANCELLI.items():
        nome = f"cresciuto-{porta}"
        intero = foglie_calde(sulla_tela(stati[0]))
        c, a = (cartella / f"wall_{porta}_{stato}.png" for stato in ("closed", "open"))
        dalla_cella(intero).save(c)
        dalla_cella(foglie_calde(sulla_tela(stati[1]))).save(a)
        porta_animata(nome, "chiusura" if porta == "ingresso" else "apertura", cartella, c, a)
        arco_davanti(cartella, porta, nome)
        su = Image.open(cartella / f"wall_{porta}_up.png").convert("RGBA")
        su.paste(intero.crop((0, 0, CELLA, SBORDO_SIEPE)), (0, ARCO_SOPRA - SBORDO_SIEPE))
        su.save(cartella / f"wall_{porta}_up.png")
    with tempfile.TemporaryDirectory() as d:
        lanterna = Path(d) / "lanterna.png"
        oggetto(grezze / CRESCIUTO_LANTERNA, lanterna, 24, (32, 32), 28)
        Image.open(lanterna).transpose(Image.FLIP_LEFT_RIGHT).save(lanterna)  # il braccio esce dallo stipite verso la siepe
        lanterna_portone(lanterna, cartella, scoperta=True)
    (cartella / "Objects").mkdir(exist_ok=True)
    oggetto_fitto(grezze / CRESCIUTO_CAVALLINO, cartella / "Objects" / "arredo_a_muro_1.png", 66, (CELLA, 66), 66)
    for k, (g, alto) in enumerate(CRESCIUTO_A_TERRA, 1):
        oggetto_fitto(grezze / g, cartella / "Objects" / f"object_passable_{k}.png", alto, (72, 80), 52)  # in alto: il muro a sud ne copre metà
    ciuffi(cartella)
    vita(cartella)
    luce(cartella)


def stivali_celle(grezza: Path, nicchia: Path) -> None:
    """La nicchia vuota: al posto del bambino il buio e i suoi stivali. La grezza vuota intera non va: il modello, togliendo il
    bambino, aveva cambiato anche la sagoma dell'uomo."""
    import tempfile
    with tempfile.TemporaryDirectory() as t:
        pezzo_atrio(grezza, Path(t) / "stivali.png")
        stivali = Image.open(Path(t) / "stivali.png").convert("RGBA")
    im = Image.open(nicchia).convert("RGBA")
    x0, y0, x1, y1 = CELLE_POSTO
    for y in range(y0, y1):
        for x in range(x0, x1):
            c = stivali.getpixel((x, y))
            im.putpixel((x, y), c if c[0] > 70 and c[1] < 70 else im.getpixel((x, y0 - 1)))  # il buio della nicchia, che scende
    im.save(nicchia)


# I muri dell'atrio (ambientazione 3): il modello disegna solo la pietra, un blocco senza fughe (`genera-immagini.py
# a3-pietra-…`); i corsi li compone il codice, come le lastre del pavimento. Generati interi, i pezzi uscivano più larghi
# che alti e con le fughe larghe come piastrelle. Misure dei pezzi di prima × 1,5: cima di 12 righe vista dall'alto, poi
# la faccia. I primi corsi tutti uguali erano «un pelo troppo regolari» (Francesco, 17/12/2026): ora i corsi hanno altezze
# un poco diverse, uguali in tutti i pezzi perché si affianchino, e i blocchi lunghezze diverse da un pezzo all'altro. Il
# blocco che scavalca il bordo del pezzo è fisso per corso (stesse fughe ai due lati in ogni variante): in qualunque
# ordine i pezzi combaciano.
CIMA_MURO = 12
# La cima sta più in alto della candela, che non la raggiunge: la pietra lassù è nel buio, come la massa dietro.
# Convenzione, perché lo shader illumina la cima come il pavimento: il colore scuro la tiene in ombra.
TONO_CIMA = .45
CORSI_MURO = [13, 11, 12, 13, 11]  # dall'alto, 60 righe di faccia
CORSI_SU_ZOCCOLO = [12, 10, 11, 11, 10]  # 54 righe, sopra lo zoccolo
ZOCCOLO_ALTO = 6  # mezzo corso: «più basso» (Francesco)
BLOCCO_MIN, BLOCCO_MAX = 20, 44
COLORI_PIETRA = 16
MURI_ATRIO = {  # materiale -> grezze della pietra
    "calcare": [f"a3-pietra-calcare/{f}" for f in ("20261217-102651-3.png", "20261217-102655-1.png",
                                                     "20261217-102705-2.png")],
    "ocra": [f"a3-pietra-ocra/{f}" for f in ("20261217-102658-3.png", "20261217-102701-1.png",
                                               "20261217-102705-2.png")],
}
# Lo zoccolo: un marmo rosso levanto, più scuro del vino del pavimento («non identico al pavimento»).
ZOCCOLO_ATRIO = [f"a3-zoccolo-marmo/{f}" for f in ("20261217-104018-1.png", "20261217-104020-2.png",
                                                    "20261217-104022-3.png")]


def pietra_ridotta(grezze: list[str]) -> list[Image.Image]:
    """Le grezze di un materiale ridotte a CELLA×CELLA (media del blocco) su una palette comune, sotto CHIARO_MASSIMO."""
    cartella = Path(__file__).resolve().parent / ".grezze"
    celle = [Image.open(cartella / g).convert("RGB").crop((BORDO_GREZZA, BORDO_GREZZA, 1024 - BORDO_GREZZA,
                                                            1024 - BORDO_GREZZA)).resize((CELLA, CELLA), Image.BOX)
             for g in grezze]
    foglio = Image.new("RGB", (CELLA * len(celle), CELLA))
    for i, c in enumerate(celle):
        foglio.paste(c, (i * CELLA, 0))
    q = foglio.quantize(colors=COLORI_PIETRA, method=Image.Quantize.MEDIANCUT, dither=Image.Dither.NONE).convert("RGB")
    chiaro = max(luminanza(c) for c in q.get_flattened_data())
    if chiaro > CHIARO_MASSIMO:
        q = q.point(lambda v: round(v * CHIARO_MASSIMO / chiaro))
    return [q.crop((i * CELLA, 0, (i + 1) * CELLA, CELLA)) for i in range(len(celle))]


def lunghezze(caso, totale: int) -> list[int]:
    """Blocchi fra BLOCCO_MIN e BLOCCO_MAX che riempiono esattamente `totale`."""
    out = []
    while totale > BLOCCO_MAX:
        n = caso.randint(BLOCCO_MIN, min(BLOCCO_MAX, totale - BLOCCO_MIN))
        out.append(n)
        totale -= n
    return out + [totale] if totale else out


def fabbrica_muri(materiale: str, zoccolo: bool):
    """Gli attrezzi per comporre i muri dell'atrio: `blocco`, `muro` (un pezzo orizzontale intero), la fuga, i corsi."""
    import random
    from types import SimpleNamespace
    sorgenti = pietra_ridotta(MURI_ATRIO[materiale])
    marmo_z = pietra_ridotta(ZOCCOLO_ATRIO) if zoccolo else None
    fuga = tuple(round(v * .5) for v in min((c for s in sorgenti for c in s.get_flattened_data()), key=sum))
    corsi = CORSI_SU_ZOCCOLO if zoccolo else CORSI_MURO
    # Per ogni corso, le due fughe fisse vicine ai bordi: la prima dopo il bordo sinistro, l'ultima prima del destro.
    fisso = random.Random(7)
    bordi = []
    for _ in corsi:
        a = fisso.randint(4, 26)  # la parte del blocco a cavallo che sta a sinistra
        a_cavallo = fisso.randint(max(BLOCCO_MIN, a + 8), BLOCCO_MAX - 4)
        bordi.append((a, CELLA - (a_cavallo - a)))

    def blocco(caso, w: int, h: int, sorg, tono=(.88, 1.06), crepe: bool = True) -> Image.Image:
        """Un blocco: un ritaglio della pietra girato a caso, con un tono suo, qualche scheggia, a volte un'incrinatura."""
        im = caso.choice(sorg).rotate(180 * caso.randrange(2))
        if caso.random() < .5:
            im = im.transpose(Image.FLIP_LEFT_RIGHT)
        x, y = caso.randrange(CELLA - w + 1), caso.randrange(CELLA - h + 1)
        im = im.crop((x, y, x + w, y + h))
        t = caso.uniform(*tono)
        im = im.point(lambda v: min(255, round(v * t)))
        metà = lambda q: tuple(round((a + b) / 2) for a, b in zip(im.getpixel(q), fuga))
        for _ in range(caso.randrange(4)):  # schegge agli spigoli
            q = (caso.choice([0, 1, w - 2, w - 1]) if w > 3 else 0, caso.choice([0, h - 1]))
            im.putpixel(q, metà(q))
        if crepe and w > 12 and h > 8 and caso.random() < .12:  # un'incrinatura sottile, quasi dritta
            x, y = caso.randrange(3, w - 3), caso.randrange(1, 3)
            while y < h - 1 and 0 < x < w - 1:
                im.putpixel((x, y), metà((x, y)))
                x += caso.choice((-1, 0, 0, 0))
                y += 1
        return im

    def muro(seme: int) -> Image.Image:
        caso = random.Random(seme)
        im = Image.new("RGBA", (CELLA, CELLA))
        # la cima vista dall'alto: le pietre di coronamento, nel buio, con la fuga davanti a separarla dalla faccia
        x0 = 0
        for n in lunghezze(caso, CELLA):
            im.paste(blocco(caso, n, CIMA_MURO, sorgenti, crepe=False).point(lambda v: round(v * TONO_CIMA)), (x0, 0))
            for y in range(CIMA_MURO):
                im.putpixel((x0, y), fuga + (255,))
            x0 += n
        y0 = CIMA_MURO
        for c, h in enumerate(corsi):
            a, b = bordi[c]
            tagli = [0, a]
            for n in lunghezze(caso, b - a):
                tagli.append(tagli[-1] + n)
            tagli.append(CELLA)
            for x0, x1 in zip(tagli, tagli[1:]):
                im.paste(blocco(caso, x1 - x0, h, sorgenti), (x0, y0))
                if x0:
                    for y in range(y0, y0 + h):
                        im.putpixel((x0, y), fuga + (255,))
            for x in range(CELLA):
                im.putpixel((x, y0), fuga + (255,))  # la fuga sopra ogni corso
            y0 += h
        if marmo_z:
            # lo zoccolo: lastre lunghe quanto il pezzo, lucide; la fuga sopra lo separa dal calcare
            im.paste(blocco(caso, CELLA, ZOCCOLO_ALTO, marmo_z, (.95, 1.02), crepe=False), (0, y0))
            for x in range(CELLA):
                im.putpixel((x, y0), fuga + (255,))
            for y in range(y0, CELLA):
                im.putpixel((0, y), fuga + (255,))
        return im

    return SimpleNamespace(blocco=blocco, muro=muro, fuga=fuga, corsi=corsi, sorgenti=sorgenti, zoccolo=marmo_z)


def muri_atrio(cartella: Path, materiale: str, zoccolo: bool) -> None:
    """`RandomWalls/wall_horizontal_1..4`, `wall_vertical_1..2` e `RandomPillars/pillar_1..2`.
    Le normal e il lucido li fa poi `luce`."""
    import random
    f = fabbrica_muri(materiale, zoccolo)
    blocco, muro, fuga, corsi, sorgenti = f.blocco, f.muro, f.fuga, f.corsi, f.sorgenti
    uscita_muri, uscita_pilastri = cartella / "RandomWalls", cartella / "RandomPillars"
    for d in (uscita_muri, uscita_pilastri):
        d.mkdir(parents=True, exist_ok=True)
        for vecchio in d.glob("*.png"):
            vecchio.unlink()
    for k in range(1, 5):
        muro(10 + k).save(uscita_muri / f"wall_horizontal_{k}.png")
    # Il muro che corre verso il basso si vede solo dall'alto: la cima, a pietre di coronamento in colonna.
    for k in range(1, 3):
        caso = random.Random(20 + k)
        im = Image.new("RGBA", (24, CELLA))
        y0 = 0
        for n in lunghezze(caso, CELLA):
            im.paste(blocco(caso, 24, n, sorgenti, crepe=False).point(lambda v: round(v * TONO_CIMA)), (0, y0))
            for x in range(24):
                im.putpixel((x, y0), fuga + (255,))
            y0 += n
        for y in range(CELLA):  # i due fianchi
            im.putpixel((0, y), fuga + (255,))
            im.putpixel((23, y), fuga + (255,))
        im.save(uscita_muri / f"wall_vertical_{k}.png")
    # Il pilastro: gli stessi corsi del muro, un blocco per corso, largo quanto lui.
    for k in range(1, 3):
        im = muro(30 + k).crop((0, 0, 30, CELLA))
        caso = random.Random(40 + k)
        y0 = CIMA_MURO
        for h in corsi:
            im.paste(blocco(caso, 30, h, sorgenti), (0, y0))
            for x in range(30):
                im.putpixel((x, y0), fuga + (255,))
            y0 += h
        for y in range(CELLA):
            im.putpixel((0, y), fuga + (255,))
            im.putpixel((29, y), fuga + (255,))
        im.save(uscita_pilastri / f"pillar_{k}.png")
    print(f"muri dell'atrio in {materiale}{' con lo zoccolo' if zoccolo else ''}: {uscita_muri}, {uscita_pilastri}")

MASSA_ATRIO_CORSO = 24  # la massa dell'atrio: corsi di pietre di coronamento larghi quanto la cima del muro verticale
MASSA_ATRIO_VARIANTI = 4


def massa_atrio(cartella: Path, materiale: str) -> None:
    """`Massa/massa_1..MASSA_ATRIO_VARIANTI`: la cima dei muri vista dall'alto, le stesse pietre di coronamento della
    cima dei pezzi di muro, nel buio. Corsi alti MASSA_ATRIO_CORSO e la fuga sulla prima riga e sulla prima colonna:
    ogni bordo della cella è una fuga, così le varianti si affiancano in qualunque ordine. Normal e lucido: `luce`."""
    import random
    f = fabbrica_muri(materiale, False)
    uscita = cartella / "Massa"
    uscita.mkdir(parents=True, exist_ok=True)
    for vecchio in uscita.glob("massa_*.png"):
        vecchio.unlink()
    for k in range(1, MASSA_ATRIO_VARIANTI + 1):
        caso = random.Random(60 + k)
        im = Image.new("RGBA", (CELLA, CELLA))
        for y0 in range(0, CELLA, MASSA_ATRIO_CORSO):
            x0 = 0
            for n in lunghezze(caso, CELLA):
                im.paste(f.blocco(caso, n, MASSA_ATRIO_CORSO, f.sorgenti, crepe=False).point(lambda v: round(v * TONO_CIMA)),
                         (x0, y0))
                for y in range(y0, y0 + MASSA_ATRIO_CORSO):
                    im.putpixel((x0, y), f.fuga + (255,))
                x0 += n
            for x in range(CELLA):
                im.putpixel((x, y0), f.fuga + (255,))
        im.save(uscita / f"massa_{k}.png")
    print(f"massa dell'atrio in {materiale}: {uscita}")


# I muri speciali dell'atrio (scheda 3: feritoia, grata, nicchia con le scarpe di bambino, lapide con la regola, crepe,
# arazzo), tutti interi: il modello li ridisegna sul muro MURO_DEGLI_SPECIALI (`genera-immagini.py a3-speciale-…`), qui
# si riportano alla griglia. Fatti a codice uscivano piatti, «un po' arcade» (Francesco, 17/12/2026). Il magenta è dove
# si vede oltre il muro (feritoia, grata) e diventa trasparente. Le due colonne ai lati tornano quelle del muro di
# partenza, che ha i bordi dei corsi di tutti i muri dell'atrio: così il pezzo si affianca a qualunque muro.
MURO_DEGLI_SPECIALI = "RandomWalls/wall_horizontal_2"
# Strette perché la regola stia tutta fra i pilastri: dove il muro finisce o fa angolo il gioco mette un pilastro largo
# 30 pixel (PillarFactory.ts) che copre i primi e gli ultimi 15 pixel del pezzo.
LETTERE_REGOLA = {
    "N": ["#..#", "##.#", "##.#", "#.##", "#.##", "#..#", "#..#"],
    "O": [".##.", "#..#", "#..#", "#..#", "#..#", "#..#", ".##."],
    "V": ["#...#", "#...#", "#...#", ".#.#.", ".#.#.", ".#.#.", "..#.."],
    "L": ["#...", "#...", "#...", "#...", "#...", "#...", "####"],
    "T": ["###", ".#.", ".#.", ".#.", ".#.", ".#.", ".#."],
    "A": [".##.", "#..#", "#..#", "####", "#..#", "#..#", "#..#"],
    "R": ["###.", "#..#", "#..#", "###.", "#.#.", "#..#", "#..#"],
    "I": ["#", "#", "#", "#", "#", "#", "#"],
}
SOTTO_I_PILASTRI = 15  # le colonne di ogni lato che un pilastro può coprire
# La regola dell'atrio (docs/AMBIENTAZIONI.md, scheda 3), corta perché si legga. La incide il codice: a questa grana
# il modello non scrive lettere leggibili, e la lapide la disegna liscia.
REGOLA_INCISA = ["NON", "VOLTARTI"]


def pezzo_atrio(grezza: Path, uscita: Path, muro: Path | None = None, regola: bool = False, intaglio: bool = False) -> None:
    """Un pezzo dell'atrio disegnato dal modello (`genera-immagini.py a3-…`) alla griglia di 72: blocchi fissi, colore
    prevalente, magenta trasparente. Con `muro`, le due colonne per lato tornano quelle del muro di partenza. Con
    `intaglio` l'oro prende la media del blocco: gli ori intagliati hanno foglie più fini di un pixel di gioco, e il colore
    prevalente ne faceva puntini."""
    magenta = lambda c: c[0] > 170 and c[2] > 170 and c[1] < 110
    im = Image.open(grezza).convert("RGBA")
    px = im.load()
    # l'ingombro del pezzo: le colonne e le righe che non sono magenta (il riferimento era a 80..944)
    xs = [x for x in range(im.width) if sum(not magenta(px[x, y]) for y in range(300, 700, 10)) > 20]
    ys = [y for y in range(im.height) if sum(not magenta(px[x, y]) for x in range(300, 700, 10)) > 20]
    x0, y0 = xs[0], ys[0]
    passo_x, passo_y = (xs[-1] + 1 - x0) / CELLA, (ys[-1] + 1 - y0) / CELLA
    bordi = Image.open(muro).convert("RGBA") if muro else None
    out = Image.new("RGBA", (CELLA, CELLA))
    for j in range(CELLA):
        for i in range(CELLA):
            if bordi and (i < 2 or i >= CELLA - 2):
                out.putpixel((i, j), bordi.getpixel((i, j)))
                continue
            box = (int(x0 + i * passo_x) + 2, int(y0 + j * passo_y) + 2,
                   int(x0 + (i + 1) * passo_x) - 2, int(y0 + (j + 1) * passo_y) - 2)
            cs = list(im.crop(box).get_flattened_data())
            pieni = [c for c in cs if not magenta(c)]
            if len(pieni) * 2 < len(cs):
                continue  # si vede oltre
            k = Counter((c[0] // 8, c[1] // 8, c[2] // 8) for c in pieni).most_common(1)[0][0]
            sel = [c for c in pieni if (c[0] // 8, c[1] // 8, c[2] // 8) == k]
            if intaglio and sum(c[2] < c[0] * .45 and c[1] > c[0] * .55 for c in pieni) * 2 > len(pieni):
                sel = pieni
            out.putpixel((i, j), tuple(sum(c[t] for c in sel) // len(sel) for t in range(3)) + (255,))
    if regola:
        incidi_regola(out, bordi)
    uscita.parent.mkdir(parents=True, exist_ok=True)
    out.save(uscita)
    print(f"{grezza.name} → {uscita}")


ARREDO_LARGO, ARREDO_BASE = 72, 84  # come ARREDO_TELA e ARREDO_BASE di genera-immagini.py


def arredo_atrio(grezza: Path, uscita: Path) -> None:
    """Un arredo a muro dell'atrio (`genera-immagini.py a3-arredo-…`) alla griglia del gioco. Il modello non tiene
    l'impaginazione del riferimento (disegna l'arredo grande quanto l'immagine), quindi si ritaglia l'arredo, se ne
    ricostruisce la griglia e lo si porta a 72 di larghezza, a passo regolare come gli oggetti. Esce su una tela
    72×ARREDO_BASE con la base sull'ultima riga: in gioco la base sta 48 pixel sotto il bordo alto della cella
    (`WallFurniture.ts`), e un arredo alto ARREDO_BASE arriva alla cima del muro."""
    im = Image.open(grezza).convert("RGBA")
    px = im.load()
    for y in range(im.height):
        for x in range(im.width):
            c = px[x, y]
            # anche il rosa dei bordi, dove il modello sfuma il magenta nel legno: restava un filo sotto la base
            if c[0] > 140 and c[2] > 140 and c[1] < min(c[0], c[2]) - 50:
                px[x, y] = (0, 0, 0, 0)
    viste = figure(im)
    v = max(viste, key=lambda f: f.width * f.height)  # schegge di magenta mal tolto restano figure a parte
    nativa = campiona(v, bordi(profilo(v, False)), bordi(profilo(v, True)))
    nativa = nativa.crop(nativa.getbbox())
    # Più alto del muro coprirebbe chi cammina nella fila sopra (le scarpiere impilate del livello 3): si schiaccia
    # alla cima del muro. Il modello le disegna alte 1,3-1,4 volte la larghezza anche se chiesto 7:6.
    alto = min(ARREDO_BASE, round(nativa.height * ARREDO_LARGO / nativa.width))
    figura = nativa.resize((ARREDO_LARGO, alto), Image.NEAREST)
    pf = figura.load()
    for y in range(figura.height):
        for x in range(figura.width):
            r, g, b, _ = pf[x, y]
            if min(r, b) > 30 and g < min(r, b) * .75 and abs(r - b) < 60:  # lo stesso rosa, scurito dall'ombra dei piedi
                pf[x, y] = (0, 0, 0, 0)
    out = Image.new("RGBA", (ARREDO_LARGO, ARREDO_BASE))
    out.paste(figura, (0, ARREDO_BASE - figura.height))
    uscita.parent.mkdir(parents=True, exist_ok=True)
    out.save(uscita)
    print(f"{grezza.name}: {nativa.width}×{nativa.height} pixel del generatore → 72×{alto}")


def incidi_regola(im: Image.Image, muro: Image.Image) -> None:
    """La regola al centro della lapide: la lapide è dove il pezzo si discosta dal muro di partenza in quasi tutta la
    riga e la colonna. Lettere scure con un labbro chiaro sotto, come un solco inciso con la luce dall'alto."""
    diversa = lambda x, y: sum(abs(a - b) for a, b in zip(im.getpixel((x, y))[:3], muro.getpixel((x, y))[:3])) > 40
    righe = [y for y in range(CELLA) if sum(diversa(x, y) for x in range(CELLA)) > CELLA // 3]
    colonne = [x for x in range(CELLA) if sum(diversa(x, y) for y in righe) > len(righe) * 2 // 3]
    if not righe or not colonne:
        raise SystemExit("incidi_regola: lapide non trovata")
    cx, cy = (colonne[0] + colonne[-1] + 1) // 2, (righe[0] + righe[-1]) // 2  # verso l'alto: sotto c'è il labbro
    larghezza = lambda riga: sum(len(LETTERE_REGOLA[ch][0]) + 1 for ch in riga) - 1
    alto = 8 * len(REGOLA_INCISA) - 1
    scuro = lambda c, k: tuple(max(0, min(255, round(v * k))) for v in c[:3]) + (255,)
    tratti = set()
    for n, riga in enumerate(REGOLA_INCISA):
        x, y = cx - larghezza(riga) // 2, cy - alto // 2 + 8 * n
        for ch in riga:
            for j, r in enumerate(LETTERE_REGOLA[ch]):
                tratti |= {(x + i, y + j) for i, q in enumerate(r) if q == "#"}
            x += len(LETTERE_REGOLA[ch][0]) + 1
    xs = [x for x, _ in tratti]
    if max(xs) - min(xs) >= colonne[-1] - colonne[0] - 6:
        raise SystemExit("incidi_regola: la regola non sta nella lapide")
    if min(xs) < SOTTO_I_PILASTRI or max(xs) >= CELLA - SOTTO_I_PILASTRI:
        raise SystemExit("incidi_regola: un pilastro coprirebbe la regola")
    for x, y in tratti:
        if (x, y + 1) not in tratti:
            im.putpixel((x, y + 1), scuro(im.getpixel((x, y + 1)), 1.1))
    for x, y in tratti:
        im.putpixel((x, y), scuro(im.getpixel((x, y)), .45))

# Il solco dell'atrio (ambientazione 3): il sentiero è il marmo stesso consumato da generazioni di passi, fatto a codice
# sulle celle vere del pavimento. Generato, il modello disegnava una fascia velata col contorno netto o schiariva quadrati
# interi (17/12/2026). L'usura segue il cammino: piena al centro, in tre gradini verso i lati, con un bordo appena mosso
# lontano dai bordi della cella (lì è dritta, perché ogni braccio combaci col pezzo accanto). Il marmo consumato perde il
# lucido: più opaco, più chiaro e meno saturo (il rosso vino si fa rosa polveroso), con le fughe piene di polvere, un filo
# di sporco ai lati e qualche graffio nel verso del passo. Nelle curve chi cammina taglia l'angolo: il solco curva.
SOLCO_META = 18  # mezza larghezza: il solco è largo mezza cella
SOLCO_GIU = 12  # il braccio orizzontale è abbassato verso i piedi (righe 30-66; i piedi stanno a 60)
SOLCO_VARIANTI = 4  # una per pavimento_1..4
SOLCO_FOSCHIA, SOLCO_POLVERE, SOLCO_SPORCO = (214, 204, 188), (150, 138, 122), (40, 30, 25)
SOLCO_DRITTO = 8  # pixel dal bordo della cella in cui l'onda del bordo si spegne
SOLCO_SPENTO, SOLCO_POLVERE_SOPRA = .45, .32  # quanto il marmo consumato perde colore e si vela di polvere
SOLCO_SPORCO_QUANTO = .08
SOLCO_PIENO = .7  # dove l'usura è piena, in frazione della mezza larghezza; verso il bordo cala in due gradini
SOLCO_ONDA = 1.2  # pixel di cui il bordo ondeggia, lontano dai bordi della cella
LUCIDO_SOLCO = 12  # il marmo consumato è opaco
FORZA_SOLCO = 2.0  # pendenza della conca nella normal: il solco è profondo pochi millimetri, quindi appena inclinato


def solco(cartella: Path) -> None:
    """`Sentiero/sentiero_<NESO>[_K]` (tutte e 16 le forme, SOLCO_VARIANTI varianti) con normal e specular, consumando
    le celle `Pavimento/pavimento_1..SOLCO_VARIANTI` già fatte da `marmo`."""
    import random
    import re
    cy = CELLA // 2 + SOLCO_GIU
    fine = {"N": (36, -1), "S": (36, CELLA), "O": (-1, cy), "E": (CELLA, cy)}

    def tratti(m: str) -> list:
        if m in ("NE", "ES", "SO", "NO"):  # curva di Bézier dal centro: le uscite restano sull'asse del braccio
            a, b = fine[m[0]], fine[m[1]]
            pts = [((1 - t) ** 2 * a[0] + 2 * (1 - t) * t * 36 + t * t * b[0],
                    (1 - t) ** 2 * a[1] + 2 * (1 - t) * t * cy + t * t * b[1]) for t in [i / 40 for i in range(41)]]
            return list(zip(pts, pts[1:]))
        if m == "0":
            return [((36, cy), (36.01, cy))]
        return [((36, cy), fine[l]) for l in m]

    def distanza(px: float, py: float, a, b) -> float:
        dx, dy = b[0] - a[0], b[1] - a[1]
        t = max(0.0, min(1.0, ((px - a[0]) * dx + (py - a[1]) * dy) / (dx * dx + dy * dy)))
        return math.hypot(px - (a[0] + t * dx), py - (a[1] + t * dy))

    def mescola(a, b, t: float):
        return tuple(round(p + (q - p) * t) for p, q in zip(a, b))

    forme = ["0"] + ["".join(l for i, l in enumerate("NESO") if bit >> i & 1) for bit in range(1, 16)]
    uscita = cartella / "Sentiero"
    uscita.mkdir(parents=True, exist_ok=True)
    for vecchio in uscita.glob("sentiero_*.png"):
        if re.fullmatch(r"sentiero_([NESO]+|0)(_\d+)?(_normal|_spec)?", vecchio.stem):
            vecchio.unlink()
    for k in range(1, SOLCO_VARIANTI + 1):
        base = cartella / "Pavimento" / f"pavimento_{k}"
        pulito = Image.open(f"{base}.png").convert("RGB")
        normal_p = Image.open(f"{base}_normal.png").convert("RGB")
        spec_p = Image.open(f"{base}_spec.png").convert("RGB")
        fuga = min(pulito.get_flattened_data(), key=sum)
        for m in forme:
            caso = random.Random(f"{m}-{k}")
            fase = caso.uniform(0, 2 * math.pi)
            segmenti = tratti(m)

            def usura(x: int, y: int, mosso: bool = True) -> tuple[float, float]:
                d = min(distanza(x + .5, y + .5, a, b) for a, b in segmenti)
                if mosso:  # un'onda lenta, che si spegne verso i bordi della cella: lì ogni braccio è dritto
                    piano = min(1.0, min(x, y, CELLA - 1 - x, CELLA - 1 - y) / SOLCO_DRITTO)
                    d += SOLCO_ONDA * piano * math.sin(.17 * x + .13 * y + fase)
                u = d / SOLCO_META
                return (1.0 if u < SOLCO_PIENO else 2 / 3 if u < .85 else 1 / 3 if u < 1 else 0.0), u  # tre gradini

            im, spec = pulito.copy(), spec_p.copy()
            prof = [[0.0] * CELLA for _ in range(CELLA)]
            for y in range(CELLA):
                for x in range(CELLA):
                    w, u = usura(x, y)
                    prof[y][x] = max(0.0, 1 - u * u)  # la conca è continua: i gradini sono solo nel colore
                    c = pulito.getpixel((x, y))
                    if w > 0:
                        if sum(abs(a - b) for a, b in zip(c, fuga)) < 30:
                            c = mescola(c, SOLCO_POLVERE, .75 * w)
                        else:
                            g = sum(c) / 3
                            c = mescola(c, mescola(mescola(c, (g, g, g), SOLCO_SPENTO), SOLCO_FOSCHIA, SOLCO_POLVERE_SOPRA), w)
                        s0 = spec_p.getpixel((x, y))[0]
                        spec.putpixel((x, y), (round(s0 + (LUCIDO_SOLCO - s0) * w),) * 3)
                    if 1 <= u < 1 + 1.2 / SOLCO_META:  # un filo di sporco appena fuori dal cammino
                        c = mescola(c, SOLCO_SPORCO, SOLCO_SPORCO_QUANTO)
                    im.putpixel((x, y), c)
            for _ in range(9):  # graffi nel verso del passo, dove l'usura è piena
                lato = caso.choice(m if m != "0" else "N")
                lun = caso.randint(3, 7)
                if lato in "NS":
                    x, y = 36 + caso.randint(-9, 8), caso.randint(3, CELLA - 4 - lun)
                    punti = [(x, y + i) for i in range(lun)]
                else:
                    x, y = caso.randint(3, CELLA - 4 - lun), cy + caso.randint(-9, 8)
                    punti = [(x + i, y) for i in range(lun)]
                for q in punti:
                    if usura(*q, mosso=False)[0] == 1:
                        im.putpixel(q, mescola(im.getpixel(q), (255, 250, 240), .10))
            # la normal: la conca è più bassa dove è più consumata; fuori dalla cella continua come sul suo bordo
            normal = normal_p.copy()
            h = lambda a, b: prof[min(max(b, 0), CELLA - 1)][min(max(a, 0), CELLA - 1)]
            for y in range(CELLA):
                for x in range(CELLA):
                    dx, dy = h(x + 1, y) - h(x - 1, y), h(x, y + 1) - h(x, y - 1)
                    if dx or dy:  # l'altezza è -prof: dove si consuma verso est la parete scende verso est e guarda a est
                        normal.putpixel((x, y), codifica_normal(dx * FORZA_SOLCO, dy * FORZA_SOLCO, 1.0))
            nome = m if k == 1 else f"{m}_{k}"
            im.save(uscita / f"sentiero_{nome}.png")
            normal.save(uscita / f"sentiero_{nome}_normal.png")
            spec.save(uscita / f"sentiero_{nome}_spec.png")
    print(f"{len(forme)} forme × {SOLCO_VARIANTI} varianti in {uscita}")

# La trappola, una sola per tutte le ambientazioni (scelta di Francesco, 21/12/2026: uccide, e il giocatore la impara una
# volta sola). Lastra e pozzo li disegna il modello (`genera-immagini.py trappola-lastra` e `trappola-pozzo`); qui si
# riducono alla griglia e si ricavano a codice i fotogrammi. Fuori dal bordo di pietra è trasparente: si vede il pavimento.
TRAPPOLA_BORDO = (6, 6, 66, 68)  # il bordo di pietra nella cella: x0, y0, x1, y1 esclusi
TRAPPOLA_BOCCA = (8, 10, 64, 67)  # dentro il bordo e la sua riga d'ombra; l'ultima riga la conosce anche InstantlyDieTrap.ts, che ci taglia chi cade
TRAPPOLA_CREPA = 12  # sotto questa luminosità è la crepa, che divide la lastra nei pezzi che cadono
TRAPPOLA_BUIO_PER_FOTOGRAMMA = .07  # il pozzo si scurisce mentre qualcuno ci cade (Grounds/trapHole/1..10)


def griglia_fissa(grezza: Path, dentro: tuple[int, int, int, int]) -> Image.Image:
    """Una grezza nata da un riferimento ×12 posato a (80, 80): blocchi fissi, colore prevalente; fuori da `dentro` niente."""
    im = Image.open(grezza).convert("RGB")
    out = Image.new("RGBA", (CELLA, CELLA))
    for y in range(dentro[1], dentro[3]):
        for x in range(dentro[0], dentro[2]):
            x0, y0 = 80 + x * 12, 80 + y * 12
            blocco_ = im.crop((x0 + 2, y0 + 2, x0 + 10, y0 + 10)).quantize(4, dither=Image.Dither.NONE).convert("RGB")
            out.putpixel((x, y), Counter(blocco_.get_flattened_data()).most_common(1)[0][0] + (255,))
    return out


def trappola(grezza_lastra: Path, grezza_pozzo: Path, grounds: Path) -> None:
    """`trap/` (lastra ferma e che affonda, 7 fotogrammi di crollo, bordo rimasto) e `trapHole/1..10` (il pozzo)."""
    x0, y0, x1, y1 = TRAPPOLA_BOCCA
    lastra, fondo = griglia_fissa(grezza_lastra, TRAPPOLA_BORDO), griglia_fissa(grezza_pozzo, TRAPPOLA_BOCCA)

    def scurisci(c, k: float):
        return tuple(round(v * k) for v in c[:3]) + (c[3],)

    trap, buchi = grounds / "trap", grounds / "trapHole"
    trap.mkdir(parents=True, exist_ok=True)
    buchi.mkdir(parents=True, exist_ok=True)
    lastra.save(trap / "trap_1.png")
    # normal e specular neutre, comuni a tutti i fotogrammi: coprono quelle del pavimento, che si vede solo fuori dal bordo
    for mappa, colore in (("normal", (128, 128, 255, 255)), ("spec", (0, 0, 0, 255))):
        im = Image.new("RGBA", (CELLA, CELLA))
        im.paste(colore, TRAPPOLA_BORDO)
        im.save(trap / f"trap_{mappa}.png")
    affonda = lastra.copy()  # la lastra scende di un pixel sotto il piede: in cima si apre il buio
    affonda.paste(lastra.crop((x0, y0, x1, y1 - 1)), (x0, y0 + 1))
    affonda.paste((0, 0, 0, 255), (x0, y0, x1, y0 + 1))
    affonda.save(trap / "trap_2.png")
    bordo = lastra.copy()
    bordo.paste((0, 0, 0, 0), TRAPPOLA_BOCCA)
    bordo.save(trap / "trap_broken.png")
    for k in range(1, 11):
        f = Image.new("RGBA", fondo.size)
        for y in range(y0, y1):
            for x in range(x0, x1):
                f.putpixel((x, y), scurisci(fondo.getpixel((x, y)), 1 - TRAPPOLA_BUIO_PER_FOTOGRAMMA * (k - 1)))
        f.save(buchi / f"{k}.png")

    # il crollo: i pezzi sono quelli che la crepa disegnata separa; cadono uno dopo l'altro scurendosi, e quel che scende
    # oltre il bordo sud della bocca finisce dietro al bordo
    da_vedere = {(x, y) for y in range(y0, y1) for x in range(x0, x1)
                 if max(lastra.getpixel((x, y))[:3]) > TRAPPOLA_CREPA}
    pezzi: list[list[tuple[int, int]]] = []
    while da_vedere:
        pila, pezzo = [min(da_vedere)], []
        da_vedere.discard(pila[0])
        while pila:
            x, y = pila.pop()
            pezzo.append((x, y))
            for q in ((x + 1, y), (x - 1, y), (x, y + 1), (x, y - 1)):
                if q in da_vedere:
                    da_vedere.discard(q)
                    pila.append(q)
        pezzi.append(pezzo)
    pezzi.sort(key=len, reverse=True)
    for f in range(1, 8):
        im = Image.new("RGBA", (CELLA, CELLA))
        if f <= 2:  # sotto la lastra ancora intera è buio: la parete del pozzo si scopre quando i pezzi scendono
            im.paste((0, 0, 0, 255), TRAPPOLA_BOCCA)
        for i, pezzo in enumerate(pezzi):
            dt = max(0, f - 1 - (i * 2) % 3)  # il primo pezzo parte subito, gli altri entro il terzo fotogramma
            dy, k = round(2.2 * dt * dt), max(0.0, 1 - .2 * dt)
            for x, y in pezzo:
                if y + dy < y1:
                    im.putpixel((x, y + dy), scurisci(lastra.getpixel((x, y)), k))
        im.save(trap / f"trap_breaking_{f}.png")
    print(f"trappola in {trap} ({len(pezzi)} pezzi: {[len(p) for p in pezzi]}) e pozzo in {buchi}")


ARCO_SOPRA = 15  # l'arco si disegna 40 unità (15 pixel di gioco) sopra il portone: WallEsteticDoor
ARCO_TELA = (72, 88)  # la tela di wall_uscita_up, come quella del portone di pietra


def arco(pezzo: Path, righe: int, uscita: Path) -> None:
    """L'arco sopra un varco (`wall_uscita_up`), che il gioco disegna davanti a Mark quando ci passa sotto: le prime
    `righe` righe del pezzo aperto, alzate di ARCO_SOPRA. Ricavato dal pezzo, coincide con lui pixel per pixel; generato
    a parte, il cancello del giardino usciva con un disegno diverso."""
    im = Image.open(pezzo).convert("RGBA").crop((0, 0, Image.open(pezzo).width, righe))
    # Il buio del vano aperto non è arco: il gioco disegna l'arco anche sopra la porta chiusa, e lì restava una fascia
    # nera sotto l'arco (le porte dell'atrio hanno il vano nero pieno, non trasparente).
    im.putdata([(0, 0, 0, 0) if c[3] and luminanza(c) < 16 else c for c in im.get_flattened_data()])
    tela = Image.new("RGBA", ARCO_TELA)
    tela.paste(im, ((ARCO_TELA[0] - im.width) // 2, ARCO_SOPRA))
    tela.save(uscita)


def striscia_muro(grezza: Path, originali: list[Path], uscita: list[Path]) -> None:
    """I fotogrammi di un pezzo di muro animato, disegnati in fila nella stessa grezza (una figura per fotogramma),
    alla grana del pezzo originale ×1,5. Stessa scala per tutti, presa dal primo: altrimenti un fotogramma più
    stretto (un'anta di taglio) verrebbe ingrandito. Colore prevalente per blocco come pezzo_muro; normal = quelle
    dell'originale di ogni fotogramma portate alla misura nuova."""
    viste = figure(Image.open(grezza).convert("RGBA"))
    if len(viste) != len(originali):
        raise SystemExit(f"{grezza.name}: attese {len(originali)} figure, trovate {len(viste)}")
    o = Image.open(originali[0])
    largo, alto = o.width * 3 // 2, o.height * 3 // 2
    passo = max(v.width for v in viste) / largo
    for vista, originale, file in zip(viste, originali, uscita):
        l, a = round(vista.width / passo), round(vista.height / passo)
        out = Image.new("RGBA", (l, a))
        for j in range(a):
            for i in range(l):
                box = (int(i * passo) + 2, int(j * passo) + 2, int((i + 1) * passo) - 2, int((j + 1) * passo) - 2)
                cs = list(vista.crop(box).getdata())
                opachi = [c for c in cs if c[3] >= 128]
                if len(opachi) * 2 < len(cs):
                    continue
                kk = Counter((c[0] // 8, c[1] // 8, c[2] // 8) for c in opachi).most_common(1)[0][0]
                sel = [c for c in opachi if (c[0] // 8, c[1] // 8, c[2] // 8) == kk]
                out.putpixel((i, j), tuple(sum(c[q] for c in sel) // len(sel) for q in range(3)) + (255,))
        # Allineato in basso al centro come il pezzo originale, che tocca il fondo della sua tela.
        ob = Image.open(originale).getbbox()
        tela = Image.new("RGBA", (largo, alto))
        tela.paste(out, ((largo - l) // 2, round(ob[3] * 1.5) - a))
        file.parent.mkdir(parents=True, exist_ok=True)
        tela.save(file)
        normale = originale.with_name(originale.stem + "_normal.png")
        if normale.exists():
            n = Image.open(normale).convert("RGBA").resize((largo, alto), Image.BILINEAR)
            n.putalpha(tela.getchannel("A"))
            n.save(file.with_name(file.stem + "_normal.png"))


def pezzo_muro(grezza: Path, originale: Path, uscita: Path, ingombro: bool = False) -> None:
    """Un pezzo di muro (grezza di genera-immagini.py, riferimento = originale ×21 in alto al centro) alla grana 72:
    blocchi fissi di 14 pixel, colore prevalente e trasparenza a maggioranza; normal = quelle disegnate a mano
    dell'originale portate alla misura nuova con interpolazione, come per le celle del pavimento."""
    o = Image.open(originale)
    k = 1008 // o.height
    x0 = (1024 - o.width * k) // 2
    largo, alto = o.width * 3 // 2, o.height * 3 // 2
    im = Image.open(grezza).convert("RGBA")
    # Con `ingombro` il ritaglio è la parte disegnata della grezza: maschera e stemma del cortile hanno seguito
    # l'impaginazione del secondo riferimento (più piccolo, al centro) e, ritagliati sull'originale, restavano con
    # cinque colonne vuote per lato, che in partita erano fessure nere fra i pezzi della facciata.
    box = (im.getchannel("A").point(lambda a: 255 if a >= 128 else 0).getbbox() if ingombro
           else (x0, 8, x0 + o.width * k, 8 + o.height * k))
    im = im.crop(box)
    passo = im.width / largo
    out = Image.new("RGBA", (largo, alto))
    for j in range(alto):
        for i in range(largo):
            box = (int(i * passo) + 2, int(j * passo) + 2, int((i + 1) * passo) - 2, int((j + 1) * passo) - 2)
            cs = list(im.crop(box).getdata())
            opachi = [c for c in cs if c[3] >= 128]
            if len(opachi) * 2 < len(cs):
                continue
            kk = Counter((c[0] // 8, c[1] // 8, c[2] // 8) for c in opachi).most_common(1)[0][0]
            sel = [c for c in opachi if (c[0] // 8, c[1] // 8, c[2] // 8) == kk]
            out.putpixel((i, j), tuple(sum(c[q] for c in sel) // len(sel) for q in range(3)) + (255,))
    uscita.parent.mkdir(parents=True, exist_ok=True)
    out.save(uscita)
    normale = originale.with_name(originale.stem + "_normal.png")
    if normale.exists():
        n = Image.open(normale).convert("RGBA").resize((largo, alto), Image.BILINEAR)
        n.putalpha(out.getchannel("A"))
        n.save(uscita.with_name(uscita.stem + "_normal.png"))


# --- Porte: catene arrugginite, caduta e cancello animati da Retro Diffusion -------------------------------------
# Le catene grigie si confondevano col portone (stesso grigio-blu, stessa luminosità): ruggine calda per le catene,
# ottone per il lucchetto. Le rampe vanno dal più scuro al più chiaro; i pixel si assegnano per luminanza.
RUGGINE = [(26, 12, 8), (74, 34, 18), (134, 66, 28), (196, 122, 58), (240, 192, 128)]
OTTONE = [(42, 22, 4), (106, 62, 12), (176, 120, 32), (232, 184, 64), (255, 240, 160)]
FORZA_RILIEVO_FERRO = 2.0  # le maglie e il lucchetto sporgono dove sono chiari


def ricolora_catene(im: Image.Image) -> Image.Image:
    """Catene in ruggine: i livelli di luminanza del disegno divisi in parti uguali sulla rampa."""
    out = im.convert("RGBA")
    px = out.load()
    punti = [(x, y) for y in range(out.height) for x in range(out.width) if px[x, y][3]]
    livelli = sorted({luminanza(px[q]) for q in punti})
    mappa = {l: RUGGINE[min(len(RUGGINE) - 1, i * len(RUGGINE) // len(livelli))] for i, l in enumerate(livelli)}
    for q in punti:
        px[q] = mappa[luminanza(px[q])] + (px[q][3],)
    return out


def normal_dal_rilievo(im: Image.Image, forza: float) -> Image.Image:
    """Normal ricavata dalla luminosità (chiaro = sporge), sui soli pixel pieni: per il metallo, dove il disegno
    ha già i riflessi sulle parti in rilievo."""
    px = im.load()
    w, h = im.size
    alt = [[luminanza(px[x, y]) / 255 if px[x, y][3] else 0.0 for x in range(w)] for y in range(h)]
    normal = Image.new("RGBA", im.size)
    for y in range(h):
        for x in range(w):
            if not px[x, y][3]:
                continue
            dx = alt[y][min(w - 1, x + 1)] - alt[y][max(0, x - 1)]
            dy = alt[min(h - 1, y + 1)][x] - alt[max(0, y - 1)][x]
            # chiaro sotto vuol dire che la sporgenza guarda a nord
            normal.putpixel((x, y), codifica_normal(-dx * forza, -dy * forza, 1.0) + (255,))
    return normal


def fotogrammi_rd(foglio: Path, lato: int = 72, alto: int | None = None) -> list[Image.Image]:
    """I fotogrammi di un foglio di Retro Diffusion a 4 colonne, in ordine di lettura; `alto` se non sono quadrati."""
    sh = Image.open(foglio).convert("RGBA")
    alto = alto or lato
    return [sh.crop((x, y, x + lato, y + alto)) for y in range(0, sh.height, alto) for x in range(0, sh.width, lato)]


def piu_vicino(c, tavolozza):
    return min(tavolozza, key=lambda t: sum((a - b) ** 2 for a, b in zip(c[:3], t)))


def e_ruggine(c) -> bool:
    """Ruggine e ottone sono caldi; il portone di pietra e legno è grigio-blu."""
    return c[3] > 0 and c[0] > c[2] + 12


def e_ottone(c) -> bool:
    """L'ottone del lucchetto è giallo, la ruggine delle catene arancio scuro: si separano dal verde rispetto al rosso.
    I colori della rampa della ruggine non sono ottone, nemmeno il riflesso più chiaro, che è quasi giallo."""
    return (c[3] > 0 and c[0] > 90 and c[1] > 0.64 * c[0] and c[0] > c[2] + 40
            and tuple(c[:3]) not in RUGGINE)


def lucchetto(uscita: Path, catene_col_lucchetto: Path) -> None:
    """Il lucchetto comune a tutte le uscite (`Effects/Lucchetto/`), preso dalle catene del cortile (i suoi pixel
    d'ottone). Tela delle catene (72×72, sul portone): il gioco lo mette sopra il loro incrocio e lo fa svanire mentre
    cadono. Normal e specular come l'ottone dei pezzi."""
    uscita.mkdir(parents=True, exist_ok=True)
    for f in uscita.glob("*.png"):
        f.unlink()
    c = Image.open(catene_col_lucchetto).convert("RGBA")
    chiuso = Image.new("RGBA", c.size)
    pc, pk = c.load(), chiuso.load()
    for y in range(c.height):
        for x in range(c.width):
            if pc[x, y][3] and pc[x, y][:3] in OTTONE:
                pk[x, y] = pc[x, y]
    normal, spec = luce_pezzo(chiuso, None, "ottone")
    chiuso.save(uscita / "lucchetto.png")
    normal.save(uscita / "lucchetto_normal.png")
    spec.save(uscita / "lucchetto_spec.png")


# La chiave dei livelli (`genera-immagini.py chiave`): 36 pixel di gioco, al centro di una cella; il gioco la fa
# galleggiare. La vecchia era alta 54 a schermo, quasi quanto Mark (56): scelto da Francesco il 03/12/2026 di tenerla più
# piccola, i baffi si leggono già.
CHIAVE_ALTA = 36


def chiave(grezza: Path, cartella: Path) -> None:
    """`Objects/key` a grana fine, al centro di una tela di una cella, con normal e specular dell'ottone del lucchetto."""
    uscita = cartella / "key.png"
    oggetto(grezza, uscita, CHIAVE_ALTA, (CELLA, CELLA), (CELLA + CHIAVE_ALTA) // 2)
    im = Image.open(uscita).convert("RGBA")
    normal, spec = luce_pezzo(im, None, "ottone")
    normal.save(cartella / "key_normal.png")
    spec.save(cartella / "key_spec.png")


# Il nastrino dei ricordi segreti (22/12/2026): sciolto, da genera-immagini.py ricordo-sciolto 20261222-082829-3
# (`oggetto … 17 72 72 60`, in riferimenti/ricordo), col luccichio di anima-porta.py nastrino-20261222-082951-0bc487eb:
# un riflesso che corre sul raso, poi una stellina. Dal dodicesimo fotogramma il foglio è di nuovo fermo.
NASTRINO_FOTOGRAMMI = 11
# Lucido del raso e della stellina (R = intensità, G = lucentezza): la stellina è luce, il raso ne riflette poca
# o perde l'azzurro. La normal è piatta: la luce minima del nastro parte da lui.
RASO_SPEC = (30, 6, 0, 255)
LUCCICHIO_SPEC = (255, 1, 0, 255)


def nastrino(foglio: Path, cartella: Path) -> None:
    """`ricordo_1` è il nastro fermo del riferimento; gli altri gli mettono sopra solo i pixel quasi bianchi che il foglio
    accende: Retro Diffusion ridisegna anche il nastro, e tremolerebbe."""
    fermo = Image.open(Path(__file__).resolve().parent / "riferimenti" / "ricordo" / "nastrino.png").convert("RGBA")
    normal_ferma = Image.new("RGBA", fermo.size)
    normal_ferma.paste(FIAMMA_FONDO, mask=fermo.getchannel("A"))
    spec_ferma = Image.new("RGBA", fermo.size)
    spec_ferma.paste(RASO_SPEC, mask=fermo.getchannel("A"))
    for i, fr in enumerate(fotogrammi_rd(foglio)[:NASTRINO_FOTOGRAMMI], 1):
        im, normal, spec = fermo.copy(), normal_ferma.copy(), spec_ferma.copy()
        if i > 1:
            for y in range(fr.height):
                for x in range(fr.width):
                    c = fr.getpixel((x, y))
                    if c[3] > 0 and min(c[:3]) > 205:
                        im.putpixel((x, y), (*c[:3], 255))
                        normal.putpixel((x, y), FIAMMA_FONDO)
                        spec.putpixel((x, y), LUCCICHIO_SPEC)
        _salva_con_normal(im, normal, cartella, f"ricordo_{i}")
        spec.save(cartella / f"ricordo_{i}_spec.png")


# Fiocchi di neve dello strato vicino alla camera, disegnati a mano: 3×3, a croce e a X, centro bianco e punte di un
# azzurro chiaro. Il resto della neve è un pixel solo (`Effects/snowflake`).
FIOCCHI_VICINI = {"snowflake_vicino_1": (".a.", "aba", ".a."), "snowflake_vicino_2": ("a.a", ".b.", "a.a")}
TINTE_FIOCCO = {"b": (255, 255, 255, 255), "a": (205, 225, 245, 255), ".": (0, 0, 0, 0)}


def fiocchi(cartella: Path) -> None:
    cartella.mkdir(parents=True, exist_ok=True)
    for nome, righe in FIOCCHI_VICINI.items():
        im = Image.new("RGBA", (3, 3))
        for y, riga in enumerate(righe):
            for x, c in enumerate(riga):
                im.putpixel((x, y), TINTE_FIOCCO[c])
        im.save(cartella / f"{nome}.png")


def catena_in_caduta(fr: Image.Image, porta) -> Image.Image:
    """Le catene di un fotogramma di Retro Diffusion, ricolorate come le catene ferme: i livelli di luminanza divisi in
    parti uguali sulla rampa della ruggine, poi ogni pixel prende il livello più comune fra sé e i vicini e i pixel
    isolati spariscono. Col colore più vicino pixel per pixel le macchie di ruggine disegnate da Retro Diffusion
    diventavano puntini («sembrano pixel buttati lì»)."""
    pf = fr.convert("RGBA").load()
    w, h = fr.size
    punti = [(x, y) for y in range(h) for x in range(w)
             if e_ruggine(pf[x, y]) and not e_ottone(pf[x, y]) and not e_ruggine(porta[x, y])]
    out = Image.new("RGBA", fr.size)
    if not punti:
        return out
    livelli = sorted({luminanza(pf[q]) for q in punti})
    indice = {l: min(len(RUGGINE) - 1, i * len(RUGGINE) // len(livelli)) for i, l in enumerate(livelli)}
    liv = {q: indice[luminanza(pf[q])] for q in punti}
    po = out.load()
    for (x, y), l in liv.items():
        vicini = Counter(liv[(x + dx, y + dy)] for dx in (-1, 0, 1) for dy in (-1, 0, 1) if (x + dx, y + dy) in liv)
        if sum(vicini.values()) >= 3:
            po[x, y] = RUGGINE[vicini.most_common(1)[0][0]] + (255,)
    return out


def catene(uscita: Path, grigie: Path, caduta: Path, portone: Path) -> None:
    """Le catene comuni a tutte le uscite (`Effects/Catene/`), ricolorate in ruggine dalle grigie di `grigie/`, e la
    caduta, dal foglio di Retro Diffusion animato sopra `portone`. Del foglio si tiene solo la ruggine (il portone lo
    ridisegna e tremolerebbe), senza l'ottone e senza i pixel caldi che sono del portone fermo (i puntini di ruggine
    del cancello sembravano catena). Normal e specular come la ruggine dei pezzi."""
    # Svuota la cartella: con la forma vecchia del comando sarebbe stata quella di un'ambientazione.
    if uscita.name != "Catene":
        raise SystemExit(f"{uscita}: le catene vanno in grafica/fine/Effects/Catene")
    uscita.mkdir(parents=True, exist_ok=True)
    for f in uscita.glob("*.png"):
        f.unlink()
    porta = Image.open(portone).convert("RGBA").load()
    ferme = ricolora_catene(Image.open(grigie / "wall_uscita_catene.png"))
    # Il primo fotogramma è il portone dato a Retro Diffusion: in gioco sono le catene ferme.
    pezzi = [("catene", ferme)] + [(f"catene_caduta_{i}", catena_in_caduta(fr, porta))
                                   for i, fr in enumerate(fotogrammi_rd(caduta)[1:], start=1)]
    for nome, im in pezzi:
        normal, spec = luce_pezzo(im, None, "ruggine")
        im.save(uscita / f"{nome}.png")
        normal.save(uscita / f"{nome}_normal.png")
        spec.save(uscita / f"{nome}_spec.png")


def e_siepe(c) -> bool:
    """Siepe (verde) e neve (azzurra) del cancello: tutto ciò che non è il ferro dei battenti."""
    return c[3] > 0 and (c[1] > c[0] + 8 or c[2] - c[0] > 25)


def cancello(cartella: Path, chiuso: Path, chiusura: Path) -> None:
    """Il cancello d'ingresso che si chiude, dal foglio di Retro Diffusion generato partendo dal cancello aperto.
    Siepe e neve restano quelle del cancello chiuso disegnato (`chiuso`, con la sua `_normal` accanto), ferme in ogni
    fotogramma (Retro Diffusion le ridisegna con pochi colori e tremolano); dal foglio si prendono solo i battenti,
    riportati ai colori del ferro disegnato. Il primo fotogramma diventa il cancello aperto, l'ultimo il chiuso, così
    i tre stati hanno la stessa siepe."""
    normal_chiuso = Image.open(chiuso.with_name(chiuso.stem + "_normal.png")).convert("RGBA")
    chiuso = Image.open(chiuso).convert("RGBA")
    pc = chiuso.load()
    siepe = Image.new("RGBA", chiuso.size)
    ps = siepe.load()
    ferro = set()
    for y in range(chiuso.height):
        for x in range(chiuso.width):
            if e_siepe(pc[x, y]):
                ps[x, y] = pc[x, y]
            elif pc[x, y][3]:
                ferro.add(pc[x, y][:3])
    ferro = sorted(ferro)
    fr = fotogrammi_rd(chiusura)
    uscita = cartella / "IngressoChiusura"
    for f in uscita.glob("*.png"):
        f.unlink()
    nomi = (["wall_ingresso_open"] + [f"IngressoChiusura/wall_ingresso_chiusura_{i}" for i in range(1, len(fr) - 1)]
            + ["wall_ingresso_closed"])
    for nome, f in zip(nomi, fr):
        out = siepe.copy()
        pf, po = f.load(), out.load()
        battenti = Image.new("RGBA", f.size)
        pb = battenti.load()
        for y in range(f.height):
            for x in range(f.width):
                if pf[x, y][3] and not e_siepe(pf[x, y]) and not ps[x, y][3]:
                    pb[x, y] = po[x, y] = piu_vicino(pf[x, y], ferro) + (255,)
        normal = normal_chiuso.copy()
        pn, pr = normal.load(), normal_dal_rilievo(battenti, FORZA_RILIEVO_FERRO).load()
        for y in range(f.height):
            for x in range(f.width):
                if not ps[x, y][3]:
                    pn[x, y] = pr[x, y] if pb[x, y][3] else (0, 0, 0, 0)
        out.save(cartella / f"{nome}.png")
        normal.save(cartella / f"{nome}_normal.png")



# Porte fra due stipiti (il cancello fra giardino e cortile, il portone del castello): stipiti e arco stanno fermi, si
# muovono solo i battenti. Fermo e mobile si separano per posizione (gli stipiti e l'arco del pezzo chiuso), non per
# colore come la siepe del giardino: pietra grigia, ferro e legno scuri si confondono, e gli stipiti ridisegnati da Retro
# Diffusion tremavano. Per ogni porta: (colonna dove finisce lo stipite sinistro, colonna dove comincia il destro,
# righe dell'arco sopra i battenti).
# Con una quarta misura l'arco è curvo (le porte della galleria): la terza è la riga dell'arco al centro, la quarta quella
# dove arriva agli stipiti; il battente che gira tiene la cima curva.
FERMI_PORTE = {"cancello": (11, 61, 8), "portone": (11, 61, 12),
               "galleria-ingresso": (12, 60, 9, 17), "galleria-uscita": (12, 60, 10, 21),
               "forgia-ingresso": (12, 60, 11, 24), "forgia-uscita": (13, 60, 10, 24),
               "celle-ingresso": (12, 60, 14, 26), "celle-uscita": (13, 59, 14, 26),
               "cera-ingresso": (12, 60, 10, 21), "cera-uscita": (12, 60, 9, 20),
               "ventre-ingresso": (13, 60, 9, 26), "ventre-uscita": (13, 59, 9, 26),
               "cresciuto-ingresso": (12, 60, 8, 14), "cresciuto-uscita": (15, 56, 12, 30)}


def fermo_porta(porta: str, x: int, y: int) -> bool:
    sx, dx, arco, *spalla = FERMI_PORTE[porta]
    if x < sx or x >= dx:
        return True
    if spalla:
        meta = (dx - sx) / 2
        arco = spalla[0] - (spalla[0] - arco) * (1 - ((x + .5 - sx - meta) / meta) ** 2) ** .5
    return y < arco


def con_fermo_del_chiuso(porta: str, chiuso: Image.Image, altro: Image.Image) -> Image.Image:
    """`altro` con stipiti e arco di `chiuso`: aperto e chiuso devono avere gli stessi pixel fermi."""
    out = altro.copy()
    pc, po = chiuso.load(), out.load()
    for y in range(out.height):
        for x in range(out.width):
            if fermo_porta(porta, x, y):
                po[x, y] = pc[x, y]
    return out


FOTOGRAMMI_PORTA = 12


def fotogrammi_porta(porta: str, c: Image.Image, a: Image.Image) -> list[Image.Image]:
    """I fotogrammi fra chiuso e aperto, fatti a codice dai due pezzi disegnati: ogni battente del chiuso gira sul suo
    cardine, cioè si stringe verso il suo stipite (colonne tolte a passo regolare, mai sfumate), sopra il pezzo aperto
    (che sotto ha il buio e i battenti spalancati). I fogli di Retro Diffusion ridisegnavano i battenti con un'altra
    trama, o non arrivavano ad aperto: fra il pezzo disegnato e il primo o l'ultimo fotogramma c'era uno scatto."""
    sx, dx, arco = FERMI_PORTE[porta][:3]
    mezzo = (sx + dx) // 2
    fisso = c
    c = c.copy()
    for y in range(c.height):  # i pixel dell'arco curvo dentro il riquadro dei battenti non girano con loro
        for x in range(sx, dx):
            if y >= arco and fermo_porta(porta, x, y):
                c.putpixel((x, y), (0, 0, 0, 0))
    sinistro = c.crop((sx, arco, mezzo, c.height))
    destro = c.crop((mezzo, arco, dx, c.height))
    out = []
    for k in range(1, FOTOGRAMMI_PORTA + 1):
        f = a.copy()
        # un battente visto ruotare di un angolo t: largo cos(t), da chiuso (t=0) a spalancato (t=90°)
        largo = math.cos(math.pi / 2 * k / (FOTOGRAMMI_PORTA + 1))
        for battente, cardine in ((sinistro, sx), (destro, dx)):
            w = max(1, round(battente.width * largo))
            stretto = battente.resize((w, battente.height), Image.NEAREST)
            f.alpha_composite(stretto, (cardine if cardine == sx else cardine - w, arco))
        out.append(con_fermo_del_chiuso(porta, fisso, f))
    return out


def porta_animata(porta: str, verso: str, cartella: Path, chiuso: Path, aperto: Path) -> None:
    """Una porta fra stipiti che si muove, coi fotogrammi fatti a codice (`fotogrammi_porta`):
    - `chiusura`: l'ingresso che si richiude → `wall_ingresso_*` e `IngressoChiusura/` (da aperto a chiuso);
    - `apertura`: l'uscita che si apre → `wall_uscita_open` coi fermi del chiuso e `UscitaApertura/`.
    `aperto` e `chiuso` possono essere gli stessi file di uscita (vengono letti prima di scrivere)."""
    c = Image.open(chiuso).convert("RGBA")
    a = con_fermo_del_chiuso(porta, c, Image.open(aperto).convert("RGBA"))
    fr = fotogrammi_porta(porta, c, a)
    if verso == "chiusura":
        uscita, nome = cartella / "IngressoChiusura", "wall_ingresso_chiusura"
        fr = fr[::-1]
        c.save(cartella / "wall_ingresso_closed.png")
        a.save(cartella / "wall_ingresso_open.png")
    else:
        uscita, nome = cartella / "UscitaApertura", "wall_uscita_apertura"
        a.save(cartella / "wall_uscita_open.png")
    uscita.mkdir(exist_ok=True)
    for f in uscita.glob("*.png"):
        f.unlink()
    for i, f in enumerate(fr, start=1):
        f.save(uscita / f"{nome}_{i}.png")
    print(f"{porta}, {verso}: {len(fr)} fotogrammi in {uscita}")


def vano_trasparente(cartella: Path) -> None:
    """Oltre la porta aperta il gioco disegna il pavimento (`GameGrid._addThresholdFloors`): un vano dipinto di nero lo
    coprirebbe. Toglie il nero attaccato al centro in basso del vano, da pezzo aperto e fotogrammi, con normal e
    specular; il nero disegnato altrove (fughe, spigoli) resta."""
    pezzi = [cartella / f"wall_{p}_open.png" for p in ("ingresso", "uscita")]
    pezzi += [f for d in ("IngressoChiusura", "UscitaApertura") for f in (cartella / d).glob("*.png")]
    for f in pezzi:
        if f.stem.endswith(("_normal", "_spec")):
            continue
        im = Image.open(f).convert("RGBA")
        p = im.load()
        nero = lambda x, y: p[x, y][3] > 0 and max(p[x, y][:3]) <= VANO_NERO
        # Con la porta quasi chiusa il vano è una fessura: si parte da tutta la larghezza, non da un punto solo. E dalle
        # ultime righe, non solo dall'ultima: una soglia disegnata (la cera colata) chiuderebbe il vano in basso.
        coda = [(x, y) for y in range(im.height - VANO_SOGLIA, im.height) for x in range(im.width) if nero(x, y)]
        vano = set(coda)
        while coda:
            x, y = coda.pop()
            for v in ((x + 1, y), (x - 1, y), (x, y + 1), (x, y - 1)):
                if 0 <= v[0] < im.width and 0 <= v[1] < im.height and v not in vano and nero(*v):
                    vano.add(v)
                    coda.append(v)
        if not vano:
            # già tolto da un lancio di prima, o un fotogramma a porta chiusa; un pezzo aperto col vano pieno coprirebbe la soglia
            if f.stem.endswith("_open") and p[im.width // 2, im.height // 2][3]:
                raise SystemExit(f"{f}: oltre la porta aperta non c'è nero da togliere")
            continue
        for g in (f, f.with_name(f"{f.stem}_normal.png"), f.with_name(f"{f.stem}_spec.png")):
            if not g.exists():
                continue
            m = Image.open(g).convert("RGBA")
            for v in vano:
                m.putpixel(v, (0, 0, 0, 0))
            m.save(g)
        print(f"{f.name}: {len(vano)} pixel di vano")


VANO_NERO = 2  # il canale più alto del nero dipinto oltre la porta
VANO_SOGLIA = 4  # righe in basso in cui può esserci una soglia disegnata

MASSA_GREZZA = 128  # la grezza della massa è disegnata come 128×128 pixel di gioco
MASSA_RACCORDO = 16  # pixel lungo i bordi sinistro e alto dove la cella sfuma in ciò che la grezza ha oltre il bordo
MASSA_CORNICE = 4  # pixel lungo ogni bordo uguali in tutte le varianti: bastano perché si affianchino
MASSA_INNESTO = 8  # pixel in cui il resto di una variante sfuma nella cornice comune
FORZA_RILIEVO_MASSA = 1.5


def massa(cartella: Path, grezze: list[str]) -> None:
    """La massa dell'ambientazione (il vuoto attorno alle stanze): varianti di una cella che si ripetono senza giunture e
    si affiancano in qualunque ordine, in `Massa/massa_N` con le loro normal.

    Dalla prima grezza (a 128 pixel) si prende la cella in alto a sinistra; vicino ai bordi sinistro e alto i pixel
    vengono, con probabilità che sale verso il bordo, da ciò che la grezza disegna subito oltre il bordo destro e
    basso: il bordo sinistro continua il destro, l'alto continua il basso. Le altre varianti tengono la stessa
    cornice sottile e cambiano tutto il resto, preso da un'altra grezza e innestato sfumando: con una cella sola la
    stessa chiazza di neve si vedeva a griglia. Ogni grezza dopo la prima si scrive `file` (ne prende il centro) o
    `file@x,y` (l'angolo del ritaglio): ritagli diversi della stessa grezza danno cumuli diversi. Conviene una prima grezza calma (fogliame, neve rada), che fa da
    cornice, e grezze con cumuli diversi per le altre. Sorteggi a seme fisso: rilanciando escono le stesse celle."""
    import random
    caso = random.Random(72)
    base = prevalente_a_blocchi(Image.open(Path(grezze[0])), MASSA_GREZZA).convert("RGBA")
    pb = base.load()
    cornice = Image.new("RGBA", (CELLA, CELLA))
    pc = cornice.load()
    for y in range(CELLA):
        for x in range(CELLA):
            sx = x + CELLA if x < MASSA_RACCORDO and caso.random() < 1 - x / MASSA_RACCORDO else x
            sy = y + CELLA if y < MASSA_RACCORDO and caso.random() < 1 - y / MASSA_RACCORDO else y
            pc[x, y] = pb[sx, sy]
    uscita = cartella / "Massa"
    uscita.mkdir(exist_ok=True)
    for f in uscita.glob("*.png"):
        f.unlink()
    for n, voce in enumerate(grezze, start=1):
        cella = cornice.copy()
        if n > 1:
            file, _, angolo = voce.partition("@")
            ox, oy = (int(v) for v in angolo.split(",")) if angolo else ((MASSA_GREZZA - CELLA) // 2,) * 2
            g = prevalente_a_blocchi(Image.open(Path(file)), MASSA_GREZZA).convert("RGBA").load()
            po = cella.load()
            for y in range(CELLA):
                for x in range(CELLA):
                    d = min(x, y, CELLA - 1 - x, CELLA - 1 - y) - MASSA_CORNICE
                    if d >= MASSA_INNESTO or (d >= 0 and caso.random() < d / MASSA_INNESTO):
                        po[x, y] = g[x + ox, y + oy]
        cella.save(uscita / f"massa_{n}.png")
        normal_dal_rilievo(cella, FORZA_RILIEVO_MASSA).save(uscita / f"massa_{n}_normal.png")


# La massa sfuma nel nero dove dà sul vuoto: un velo nero che si infittisce verso il vuoto, comune a tutti gli
# ambientazioni. È buio, come la penombra delle ombre: un'alfa continua, che non tocca i pixel del disegno. Il primo velo
# era un retino di pixel neri, e in partita si vedeva come puntini neri sulla neve (02/12/2026).
SFUMA_INIZIO = 6  # pixel dal bordo verso la stanza dove il velo comincia
SFUMA_FINE = 10  # pixel prima del bordo sul vuoto dove il velo è già nero pieno: il bordo della cella non si vede
SFUMA_CURVA = 1.4  # più alto, più a lungo si vede la siepe prima del nero


def sfuma_massa(uscita: Path) -> None:
    """I veli della massa: `sfuma_N|E|S|O` per un lato sul vuoto, `sfuma_NE|SE|SO|NO` per l'angolo sul vuoto fra
    due lati coperti. La cella di massa ne mette uno per ogni lato o angolo che dà sul vuoto."""
    uscita.mkdir(parents=True, exist_ok=True)
    lungo = CELLA - SFUMA_INIZIO - SFUMA_FINE

    def velo(nome: str, quanto) -> None:
        im = Image.new("RGBA", (CELLA, CELLA))
        for y in range(CELLA):
            for x in range(CELLA):
                t = max(0.0, min(1.0, quanto(x, y)))
                im.putpixel((x, y), (0, 0, 0, round(255 * t ** SFUMA_CURVA)))
        im.save(uscita / f"sfuma_{nome}.png")

    # Distanza dal lato opposto al vuoto, a partire da SFUMA_INIZIO.
    velo("N", lambda x, y: (CELLA - 1 - y - SFUMA_INIZIO) / lungo)
    velo("S", lambda x, y: (y - SFUMA_INIZIO) / lungo)
    velo("O", lambda x, y: (CELLA - 1 - x - SFUMA_INIZIO) / lungo)
    velo("E", lambda x, y: (x - SFUMA_INIZIO) / lungo)
    # Angolo: il nero entra dallo spigolo, in cerchio.
    for nome, (cx, cy) in {"NE": (CELLA, 0), "SE": (CELLA, CELLA), "SO": (0, CELLA), "NO": (0, 0)}.items():
        velo(nome, lambda x, y, cx=cx, cy=cy: 1 - (((x + .5 - cx) ** 2 + (y + .5 - cy) ** 2) ** .5) / lungo)



MERLI_ALTO = 22  # righe della fila dei merli in fondo alla grezza delle mura (a 128 pixel)
MERLO = (0, 18)  # colonne di un merlo con la sua fessura a sinistra: 4 di fila fanno una cella


def massa_mura(uscita: Path, grezza: Path, ritagli: list[int]) -> None:
    """La massa dietro una facciata: la cima delle mura vista dall'alto, camminamento in alto e merli sul bordo
    basso, che sta sopra la facciata. La massa è spessa una cella, quindi si ripete solo in orizzontale.

    Il camminamento viene dalla grezza (a 128 pixel) come `massa`: cornice comune che si raccorda a sinistra con ciò
    che la grezza disegna oltre il bordo destro, e varianti che cambiano l'interno, una per colonna di `ritagli`.
    I merli della grezza hanno un passo irregolare (17-23 pixel) che non divide la cella: se ne prende uno e se ne
    mettono 4 di fila, uguali in ogni variante."""
    import random
    caso = random.Random(72)
    g = prevalente_a_blocchi(Image.open(grezza), MASSA_GREZZA).convert("RGBA")
    pg = g.load()
    cammino = CELLA - MERLI_ALTO
    y0 = MASSA_GREZZA - MERLI_ALTO - cammino  # prima riga del camminamento nella grezza
    merlo = g.crop((MERLO[0], MASSA_GREZZA - MERLI_ALTO, MERLO[1], MASSA_GREZZA))
    cornice = Image.new("RGBA", (CELLA, CELLA))
    pc = cornice.load()
    for y in range(cammino):
        for x in range(CELLA):
            sx = x + CELLA if x < MASSA_RACCORDO and caso.random() < 1 - x / MASSA_RACCORDO else x
            pc[x, y] = pg[sx, y0 + y]
    for x in range(0, CELLA, merlo.width):
        cornice.paste(merlo, (x, cammino))
    uscita.mkdir(parents=True, exist_ok=True)
    for f in uscita.glob("*.png"):
        f.unlink()
    for n, ox in enumerate([None] + ritagli, start=1):
        cella = cornice.copy()
        if ox is not None:
            po = cella.load()
            for y in range(cammino):
                for x in range(CELLA):
                    d = min(x, y, CELLA - 1 - x, cammino - 1 - y) - MASSA_CORNICE
                    if d >= MASSA_INNESTO or (d >= 0 and caso.random() < d / MASSA_INNESTO):
                        po[x, y] = pg[x + ox, y0 + y]
        cella.save(uscita / f"massa_{n}.png")
        normal_dal_rilievo(cella, FORZA_RILIEVO_MASSA).save(uscita / f"massa_{n}_normal.png")



# --- Luce: normal strutturali e specular per materiale ------------------------------------------------------------
# Lo shader (NormalMapMesh) decodifica n = rgb*2-1 e gira la y: in coordinate di schermo (y verso il basso = verso
# chi gioca, z verso l'alto) il piano guarda il cielo, n = (0, 0, 1), e la faccia di un muro guarda chi gioca,
# n = (0, 1, 0): la illumina solo una luce che le sta davanti. Codifica: r = (nx+1)/2, g = (1-ny)/2, b = (nz+1)/2.
# La specular: R = intensità, G = lucentezza (1 + G/255 × 63, esponente di Blinn-Phong).
#
# Va lanciato per ultimo: `cancello`, `massa`, `massa-mura`, `muro`, `striscia`, `lucina`, `oggetto` e
# `lanterna-portone` riscrivono i loro disegni o le loro `_normal` (e alcuni svuotano la cartella), quindi dopo
# ognuno di loro si rilancia `luce`. Parte solo dal colore: due lanci danno gli stessi file.

# materiale -> (intensità, lucentezza, forza del rilievo fine)
MATERIALI = {
    # la fiamma e il vetro acceso fanno luce, non la riflettono
    "ottone": (1.0, 16, 2.0), "ruggine": (0.6, 6, 2.0), "ferro": (0.45, 12, 1.5), "fiamma": (0.0, 1, 0.5),
    "neve": (0.5, 12, 0.6), "pietra": (0.08, 6, 1.0), "legno": (0.05, 4, 0.8), "figurine": (0.03, 4, 0.2), "foglie": (0.03, 4, 0.8),
    "senza lucido": (0.0, 1, 1.0), "marmo": (0.35, 14, 0.8),
    # l'oro annerito delle cornici: col lucido dell'ottone, accanto a una lampada una cornice intera diventava bianca
    "oro vecchio": (0.3, 12, 0.6),
    # il ferro della forgia riempie mezzo muro: col lucido del ferro delle lanterne sarebbe uno specchio
    "ferro battuto": (0.22, 10, 1.2),
    # le celle: la pietra è sempre bagnata, il sale è opaco ma sfavilla appena
    "pietra bagnata": (0.3, 18, 1.2), "sale": (0.18, 8, 0.7),
    # la cera è appena lucida: senza la sua voce l'avorio passava per ottone e bruciava di bianco
    "cera": (0.1, 10, 0.9),
    # la carne di pietra del Ventre
    "carne": (0.16, 16, 1.0),
}
SPIGOLO = 3  # righe di passaggio arrotondato fra cima e faccia
# La faccia di un muro non è verticale pura: nella vista di tre quarti la riga di schermo di un pixel di faccia somma la
# profondità e l'altezza, e lo shader la tratta come profondità sola. Con la faccia verticale la candela tenuta
# davanti al muro, all'altezza del petto, la sfiorerebbe appena; inclinata a metà verso il cielo la illumina chi le sta
# davanti, mentre una luce chiaramente dietro (più in alto sullo schermo di quanto è alta) la lascia al buio.
FACCIA = (0.7, 0.7)  # (verso chi gioca, verso il cielo)
# I mattoni sono blocchi: il bordo accanto alla fuga si gira verso di lei, così la luce accende il bordo dalla sua
# parte e lascia in ombra l'altro. Senza, una facciata è un piano unico e i mattoni si illuminano tutti uguali.
SMUSSO_MATTONI = 40  # gradi
FUGA_ORIZZONTALE, FUGA_VERTICALE = 5, 4  # lunghezza minima del tratto scuro che fa una fuga

# Per ogni ambientazione, per ogni pezzo (percorso nella sua cartella, senza .png, con * per i fotogrammi): dove
# sta la cima, il materiale di ciò che il colore non riconosce, e se la normal resta quella della sagoma (oggetti
# tondi: solo la specular). Un'ambientazione nuova aggiunge qui le sue righe.
#   mattoni: True per i muri di pietra a corsi, i cui mattoni si smussano verso le fughe.
#   La massa non ha specular: i veli che la sfumano nel nero non hanno uno sprite di normal, e il riflesso ci
#   passerebbe sopra.
#   cima: "tutto" (visto dall'alto), ("righe", n) le prime n righe del pezzo, ("colonna", n) le prime n righe
#   piene di ogni colonna (le siepi, col bordo alto irregolare), None (solo faccia).
PEZZI_LUCE = {1: [  # il giardino
    ("RandomWalls/wall_vertical_*", "tutto", "foglie", False, False),
    ("RandomWalls/wall_horizontal_*", ("colonna", 8), "foglie", False, False),
    ("RandomPillars/pillar_*", ("colonna", 8), "foglie", False, False),
    ("wall_ingresso_closed", None, "ferro", False, False),
    ("wall_ingresso_open", None, "ferro", False, False),
    ("IngressoChiusura/wall_ingresso_chiusura_*", None, "ferro", False, False),
    ("Massa/massa_*", "tutto", "senza lucido", False, False),
    ("Objects/Brazier/brazier", None, "ferro", True, False),
    # l'uscita verso il cortile: il cancello fra i pilastri, con le lanterne sue
    ("wall_uscita_closed", None, "cancello", False, False),
    ("wall_uscita_open", None, "cancello", False, False),
    ("wall_uscita_up", None, "cancello", False, False),
    ("UscitaApertura/wall_uscita_apertura_*", None, "cancello", False, False),
    ("uscita_lanterna_*", None, "ferro", True, False),
], 2: [  # il cortile del castello: facciata, portone e lanterne sono nati per il giardino
    ("RandomWalls/wall_vertical_*", "tutto", "pietra", False, False),
    ("RandomWalls/wall_horizontal_*", ("colonna", 8), "pietra", False, True),
    ("RandomPillars/pillar_*", ("colonna", 8), "pietra", False, True),
    ("Massa/massa_*", "tutto", "senza lucido", False, False),
    ("SpecialWalls/wall_special_*", ("righe", 12), "pietra", False, True),
    ("wall_uscita_up", ("righe", 10), "pietra", False, False),
    ("wall_uscita_closed", None, "portone", False, False),
    ("wall_uscita_open", None, "portone", False, False),
    ("UscitaApertura/wall_uscita_apertura_*", None, "portone", False, False),
    ("Massa/mura/massa_*", "tutto", "senza lucido", False, False),
    ("uscita_lanterna_*", None, "ferro", True, False),
    ("wall_ingresso_closed", None, "cancello", False, False),
    ("wall_ingresso_open", None, "cancello", False, False),
    ("IngressoChiusura/wall_ingresso_chiusura_*", None, "cancello", False, False),
], 3: [  # l'atrio: calcare a corsi, lo zoccolo di marmo
    ("RandomWalls/wall_vertical_*", "tutto", "calcare", False, False),
    ("RandomWalls/wall_horizontal_*", ("righe", CIMA_MURO), "calcare", False, True),
    ("RandomPillars/pillar_*", ("righe", CIMA_MURO), "calcare", False, True),
    ("wall_ingresso_*", None, "porta-atrio", False, False),
    ("IngressoChiusura/wall_ingresso_chiusura_*", None, "porta-atrio", False, False),
    ("wall_uscita_*", None, "porta-atrio", False, False),
    ("UscitaApertura/wall_uscita_apertura_*", None, "porta-atrio", False, False),
    ("uscita_lanterna_*", None, "ferro", True, False),
    # il bronzo vecchio della lampada è opaco: col lucido del ferro, la fiamma subito sopra bruciava il collare
    ("Objects/Brazier/brazier", None, "senza lucido", True, False),
    # gli arredi a muro guardano chi gioca, solo la cima del dorso e della cornice guarda il cielo; il mucchio di scarpe
    # è basso e si vede dall'alto, come il pavimento
    ("Objects/arredo_a_muro_*", ("colonna", 3), "legno", False, False),
    ("Objects/object_passable_1", "tutto", "legno", False, False),
    ("Massa/massa_*", "tutto", "senza lucido", False, False),
    ("SpecialWalls/wall_special_*", ("righe", CIMA_MURO), "calcare", False, True),
    # la lana dell'arazzo non luccica; la base "stoffa" non distingue la pietra attorno, quindi niente smussi
    ("SpecialWalls/wall_special_6", ("righe", CIMA_MURO), "stoffa", False, False),
], 4: [  # la galleria degli antenati: tappezzeria, boiserie di noce, oro annerito
    ("RandomWalls/wall_vertical_*", "tutto", "legno", False, False),
    ("RandomWalls/wall_horizontal_*", ("righe", CIMA_MURO), "galleria", False, False),
    ("RandomPillars/pillar_*", ("righe", CIMA_MURO), "galleria", False, False),
    ("SpecialWalls/wall_special_*", ("righe", CIMA_MURO), "galleria", False, False),
    ("Massa/massa_*", "tutto", "senza lucido", False, False),
    ("wall_ingresso_*", None, "galleria", False, False),
    ("IngressoChiusura/wall_ingresso_chiusura_*", None, "galleria", False, False),
    ("wall_uscita_*", None, "galleria", False, False),
    ("UscitaApertura/wall_uscita_apertura_*", None, "galleria", False, False),
    ("uscita_lanterna_*", None, "ferro", True, False),
    ("Objects/Brazier/brazier", None, "senza lucido", True, False),
    ("Objects/object_passable_1", "tutto", "galleria", False, False),
], 5: [  # la forgia: mattoni anneriti e ferro chiodato
    ("RandomWalls/wall_vertical_*", "tutto", "forgia", False, False),
    ("RandomWalls/wall_horizontal_*", ("righe", CIMA_MURO), "forgia", False, True),
    ("RandomPillars/pillar_*", ("righe", CIMA_MURO), "forgia", False, False),
    ("SpecialWalls/wall_special_*", ("righe", CIMA_MURO), "forgia", False, True),
    ("wall_horizontal_breakable*", ("righe", CIMA_MURO), "forgia", False, True),
    ("wall_horizontal_broken", ("righe", CIMA_MURO), "forgia", False, True),
    ("wall_vertical_br*", "tutto", "forgia", False, False),
    ("Massa/massa_*", "tutto", "senza lucido", False, False),
    ("wall_ingresso_*", None, "forgia", False, False),
    ("IngressoChiusura/wall_ingresso_chiusura_*", None, "forgia", False, False),
    ("wall_uscita_*", None, "forgia", False, False),
    ("UscitaApertura/wall_uscita_apertura_*", None, "forgia", False, False),
    ("uscita_lanterna_*", None, "ferro", True, False),
    ("Objects/Brazier/brazier", None, "senza lucido", True, False),
    ("Objects/arredo_a_muro_1", ("colonna", 3), "forgia", False, False),
    ("Objects/arredo_a_muro_2", ("colonna", 3), "figurine", False, False),
    # quasi senza rilievo: figure piccole e fitte, che col rilievo del ferro o del legno diventavano un groviglio di puntini
    ("Objects/object_passable_*", "tutto", "figurine", False, False),
], 6: [  # le celle: pietra bagnata, sale, ferro. I pezzi `_riflesso` non hanno luce loro: li illumina l'acqua
    ("RandomWalls/wall_vertical_*", "tutto", "senza lucido", False, False),
    ("RandomWalls/wall_horizontal_*", ("righe", CIMA_MURO), "celle", False, True),
    ("RandomPillars/pillar_*", ("righe", CIMA_MURO), "celle", False, False),
    ("SpecialWalls/wall_special_?", ("righe", CIMA_MURO), "celle", False, False),
    ("Massa/massa_*", "tutto", "senza lucido", False, False),
    ("wall_ingresso_*", None, "celle", False, False),
    ("IngressoChiusura/wall_ingresso_chiusura_*", None, "celle", False, False),
    ("wall_uscita_*", None, "celle", False, False),
    ("UscitaApertura/wall_uscita_apertura_*", None, "celle", False, False),
    ("uscita_lanterna_*", None, "ferro", True, False),
    ("Objects/Brazier/brazier", None, "senza lucido", True, False),
    ("Objects/arredo_a_muro_?", ("colonna", 3), "figurine", False, False),
    ("Objects/object_passable_*", "tutto", "figurine", False, False),
], 7: [  # il deposito: cera su legno annerito
    ("RandomWalls/wall_vertical_*", "tutto", "senza lucido", False, False),
    ("RandomWalls/wall_horizontal_*", ("righe", CIMA_MURO), "cera", False, False),
    ("Massa/massa_*", "tutto", "senza lucido", False, False),
    ("RandomPillars/pillar_*", ("righe", CIMA_MURO), "cera", False, False),
    ("SpecialWalls/wall_special_[1356]", ("righe", CIMA_MURO), "cera", False, False),
    ("SpecialWalls/wall_special_4", ("righe", CIMA_MURO), "padri", False, False),
    ("wall_ingresso_*", None, "cera", False, False),
    ("wall_uscita_*", None, "cera", False, False),
    ("IngressoChiusura/*", None, "cera", False, False),
    ("UscitaApertura/*", None, "cera", False, False),
    ("uscita_lanterna_*", None, "ferro", True, False),
    ("Objects/Brazier/brazier", None, "cera", True, False),
    ("Objects/arredo_a_muro_?", ("colonna", 3), "cera", False, False),
    ("Objects/object_passable_*", "tutto", "figurine", False, False),
], 8: [  # il Ventre: carne di pietra appena umida, osso opaco, vene di piombo
    ("RandomWalls/wall_vertical_*", "tutto", "senza lucido", False, False),
    ("RandomWalls/wall_horizontal_?", ("righe", CIMA_MURO), "ventre", False, False),
    ("Massa/massa_*", "tutto", "senza lucido", False, False),
    ("RandomPillars/pillar_?", ("righe", CIMA_MURO), "ventre", False, False),
    ("SpecialWalls/wall_special_?", ("righe", CIMA_MURO), "figurine", False, False),
    ("Bambini/bambino_?_*", ("righe", CIMA_MURO), "figurine", False, False),
    ("Objects/object_unpassable_1", ("colonna", 12), "figurine", False, False),
    ("Colonne/colonna_?", ("colonna", 12), "figurine", False, False),
    ("wall_ingresso_*", None, "ventre", False, False),
    ("wall_uscita_*", None, "ventre", False, False),
    ("IngressoChiusura/*", None, "ventre", False, False),
    ("UscitaApertura/*", None, "ventre", False, False),
    ("uscita_lanterna_*", None, "ferro", True, False),
    ("wall_horizontal_br*", ("righe", CIMA_MURO), "ventre", False, False),
    ("wall_vertical_br*", "tutto", "ventre", False, False),
    ("Objects/Brazier/brazier", None, "senza lucido", True, False),
    ("Objects/object_passable_*", "tutto", "figurine", False, False),
], 9: [  # il giardino cresciuto: foglie, pietra e ruggine sono tutte opache, il volume sta nel disegno
    ("RandomWalls/wall_vertical_*", "tutto", "prato", False, False),
    ("RandomWalls/wall_horizontal_*", ("colonna", 6), "prato", False, False),
    ("RandomPillars/pillar_*", ("colonna", 6), "prato", False, False),
    ("wall_ingresso_*", None, "prato", False, False),
    ("wall_uscita_*", None, "prato", False, False),
    ("IngressoChiusura/*", None, "prato", False, False),
    ("UscitaApertura/*", None, "prato", False, False),
    ("uscita_lanterna_*", None, "prato", True, False),
    ("Ciuffi/*", None, "prato", False, False),
    ("Objects/arredo_a_muro_1", None, "prato", False, False),
    ("Objects/object_passable_*", None, "prato", False, False),
]}


def materiale_luce(c, base: str) -> str:
    """Il materiale di un pixel dal suo colore; ciò che il colore non separa (pietra e ferro sono lo stesso
    grigio-blu) prende il materiale di base del pezzo. La base "portone" è pietra, col grigio più scuro che è il legno
    dei battenti."""
    rgb = tuple(c[:3])
    if rgb in OTTONE:
        return "ottone"
    if rgb in RUGGINE:
        return "ruggine"
    r, g, b = rgb
    lum = luminanza(c)
    if base == "prato":  # di giorno il colore non dice il materiale: foglie al sole e ruggine passavano per ottone, i fiordalisi per neve
        return "foglie"
    if base == "stoffa":  # l'arazzo: il filo d'oro luccica un poco, la lana no
        return "ottone" if r > b + 40 and lum > 110 else "senza lucido"
    if base == "figurine":  # figure piccole di più materiali: divise per colore, il pelo dell'orso diventava ottone
        return base
    if base == "galleria":  # tappezzeria opaca, legno, oro: l'oro ha tanto verde quanto rosso, il legno la metà
        if b < r * .4 and g > r * .6 and lum > 70:  # il viso dei ritratti ha più blu
            return "oro vecchio"
        return "senza lucido" if r > g * 3 else "legno"
    if base == "forgia":  # il ferro è grigio-bruno, il cotto e la ruggine hanno molto più rosso; la brace è luce
        if r > 170 and r > b + 90:
            return "fiamma"
        # l'intonaco del muro fragile, il legno e il cuoio sono opachi come il cotto
        return "pietra" if r > g * 1.45 or (r > b + 35 and lum > 70) else "ferro battuto"
    if base == "celle":  # il sale è chiaro e senza colore, la pietra è più verde e blu che rossa, il resto è tela, legno e ferro
        if lum > 135 and max(rgb) - min(rgb) < 45:
            return "sale"
        return "pietra bagnata" if b > r + 8 or g > r + 8 else "senza lucido"
    if base == "padri" and r > b * 1.9 and lum > 70:  # i portacandele lucidati, l'unico metallo che brilla
        return "ottone"
    if base in ("cera", "padri"):  # la cera è chiara e calda; legno, nerofumo e pietra sono scuri e opachi
        return "cera" if lum > 62 else "senza lucido"
    if base == "ventre" and r > 170 and r > b + 90:  # le crepe roventi del muro fragile
        return "fiamma"
    if base == "ventre":  # l'osso e il volto sono opachi, la carne è umida, il piombo delle vene un poco lucido
        return "ferro battuto" if b > r + 4 else "carne" if r > g * 1.35 else "senza lucido"
    if base == "calcare":  # l'atrio: il crema e l'ocra della pietra sono caldi e chiari come l'ottone; il vino è marmo
        return "marmo" if r > g + 40 and lum < 100 else "pietra"
    if base == "porta-atrio":  # ingresso e uscita dell'atrio: calcare, zoccolo di marmo, battenti di legno, ferro e ottone
        if r > g + 40 and lum < 100:
            return "marmo"
        if lum < 16:
            return "senza lucido"  # il buio oltre la porta aperta: col lucido del ferro si accendeva di grigio
        saturo = (max(rgb) - min(rgb)) / max(max(rgb), 1)
        if lum >= 90:
            return "ottone" if saturo > .45 else "pietra"  # il crema della pietra è caldo ma poco saturo
        return "legno" if r > b + 15 else "ferro"
    if b > r + 12 and lum > 120:
        return "neve"
    if r > b + 40 and lum > 110:
        # caldo e chiaro: nei pezzi di ferro che portano un lume (lanterne, bracieri) è la fiamma; altrove è oro (i
        # baffi dello stemma del cortile, che come fiamma restavano senza lucido)
        return "fiamma" if base == "ferro" else "ottone"
    if g > r + 6 and g >= b:
        return "foglie"
    if base == "portone":
        return "legno" if lum < 60 else "pietra"
    if base == "cancello":  # il cancello fra giardino e cortile: ferro scuro fra pilastri di pietra
        return "ferro" if lum < 70 else "pietra"
    return base


def fughe(im: Image.Image, pietra: list[list[bool]]) -> list[list[bool]]:
    """Le fughe fra i mattoni: pixel di pietra scuri (sotto il 60% della luminosità mediana della pietra del pezzo)
    in un tratto continuo di almeno FUGA_ORIZZONTALE pixel in orizzontale o FUGA_VERTICALE in verticale, e sottile
    nell'altra direzione (al massimo 2 pixel): le ombre disegnate dentro i mattoni sono larghe e restano fuori."""
    px = im.load()
    w, h = im.size
    valori = sorted(luminanza(px[x, y]) for y in range(h) for x in range(w) if pietra[y][x])
    if not valori:
        return [[False] * w for _ in range(h)]
    soglia = valori[len(valori) // 2] * 0.6
    scuro = [[pietra[y][x] and luminanza(px[x, y]) < soglia for x in range(w)] for y in range(h)]

    def tratto(x, y, dx, dy):
        n = 1
        for verso in (-1, 1):
            k = 1
            while 0 <= x + verso * k * dx < w and 0 <= y + verso * k * dy < h and scuro[y + verso * k * dy][x + verso * k * dx]:
                n += 1
                k += 1
        return n

    fuga = [[scuro[y][x] and ((tratto(x, y, 1, 0) >= FUGA_ORIZZONTALE and tratto(x, y, 0, 1) <= 2)
                              or (tratto(x, y, 0, 1) >= FUGA_VERTICALE and tratto(x, y, 1, 0) <= 2))
             for x in range(w)] for y in range(h)]
    # Gli incroci (lunghi nei due versi) e la malta accanto all'ombra di un mattone non passano il test di
    # sottigliezza: un pixel scuro che tocca una fuga è fuga anche lui, altrimenti diventerebbe il bordo di un mattone.
    vicini = ((1, 0), (-1, 0), (0, 1), (0, -1))
    return [[fuga[y][x] or (scuro[y][x] and any(0 <= x + dx < w and 0 <= y + dy < h and fuga[y + dy][x + dx]
                                                for dx, dy in vicini))
             for x in range(w)] for y in range(h)]


# Le basi che materiale_luce divide in più materiali: quale dei loro è la pietra dei mattoni.
MATTONI_DELLA_BASE = {"calcare": "pietra", "forgia": "pietra", "celle": "pietra bagnata"}


def luce_pezzo(im: Image.Image, cima, base: str, mattoni: bool = False) -> tuple[Image.Image, Image.Image]:
    """Normal strutturale e specular di un pezzo; nei muri a mattoni, mattoni smussati verso le fughe."""
    px = im.load()
    w, h = im.size
    mat = [[materiale_luce(px[x, y], base) if px[x, y][3] >= 128 else None for x in range(w)] for y in range(h)]
    alt = [[luminanza(px[x, y]) / 255 for x in range(w)] for y in range(h)]
    if cima == "tutto":
        fine_cima = [h] * w
    elif cima is None:
        fine_cima = [0] * w
    elif cima[0] == "righe":
        fine_cima = [cima[1]] * w
    else:  # ("colonna", n): dal primo pixel pieno di ogni colonna
        fine_cima = []
        for x in range(w):
            y0 = next((y for y in range(h) if mat[y][x]), h)
            fine_cima.append(y0 + cima[1])

    def pendenza(x, y, dx, dy):
        """Differenza di altezza fra i due vicini, solo se sono dello stesso materiale (il bordo fra due
        materiali non è un rilievo)."""
        m = mat[y][x]
        a = (x - dx, y - dy) if 0 <= x - dx < w and 0 <= y - dy < h and mat[y - dy][x - dx] == m else (x, y)
        b = (x + dx, y + dy) if 0 <= x + dx < w and 0 <= y + dy < h and mat[y + dy][x + dx] == m else (x, y)
        return alt[b[1]][b[0]] - alt[a[1]][a[0]]

    faccia = [[bool(mat[y][x]) and y >= fine_cima[x] + SPIGOLO and mat[y][x] != "neve" for x in range(w)]
              for y in range(h)]
    pietra = MATTONI_DELLA_BASE.get(base, base)  # il materiale che materiale_luce dà ai mattoni del pezzo
    fuga = (fughe(im, [[faccia[y][x] and mat[y][x] == pietra for x in range(w)] for y in range(h)]) if mattoni
            else [[False] * w for _ in range(h)])
    k_f = (FACCIA[0] ** 2 + FACCIA[1] ** 2) ** .5
    fuori = (0.0, FACCIA[0] / k_f, FACCIA[1] / k_f)  # fuori dalla faccia
    su = (0.0, -FACCIA[1] / k_f, FACCIA[0] / k_f)  # su per la faccia
    cos_s, sin_s = math.cos(math.radians(SMUSSO_MATTONI)), math.sin(math.radians(SMUSSO_MATTONI))

    def smusso(x, y):
        """Il bordo di un mattone accanto alle fughe, girato verso di loro; None se non tocca fughe."""
        verso_x = (x < w - 1 and fuga[y][x + 1]) - (x > 0 and fuga[y][x - 1])
        verso_su = (y > 0 and fuga[y - 1][x]) - (y < h - 1 and fuga[y + 1][x])
        if not verso_x and not verso_su:
            return None
        k = (verso_x ** 2 + verso_su ** 2) ** .5
        return tuple(fuori[i] * cos_s + ((verso_x / k) * (i == 0) + (verso_su / k) * su[i]) * sin_s for i in range(3))

    normal = Image.new("RGBA", im.size)
    spec = Image.new("RGBA", im.size)
    for y in range(h):
        for x in range(w):
            m = mat[y][x]
            if not m:
                continue
            intensita, lucentezza, forza = MATERIALI[m]
            # solo la pietra si smussa: edera o metallo sopra un muro a mattoni tengono il loro rilievo
            bordo = smusso(x, y) if faccia[y][x] and m == pietra and not fuga[y][x] else None
            if fuga[y][x] or bordo:  # la fuga è incassata e liscia, il bordo del mattone guarda la fuga
                normal.putpixel((x, y), codifica_normal(*(bordo or fuori)) + (255,))
                spec.putpixel((x, y), (round(intensita * 255), round((lucentezza - 1) / 63 * 255), 0, 255))
                continue
            hx, hy = pendenza(x, y, 1, 0) * forza, pendenza(x, y, 0, 1) * forza
            if y < fine_cima[x] or m == "neve":
                n = (-hx, -hy, 1.0)  # piano: chiaro a destra guarda a ovest, chiaro sotto guarda a nord
            elif y < fine_cima[x] + SPIGOLO:
                n = (-hx, 0.45, 0.9)
            else:  # faccia: chiaro sotto vuol dire che la superficie, salendo, rientra
                n = (-hx, FACCIA[0] - hy * FACCIA[1], FACCIA[1] + hy * FACCIA[0])
            normal.putpixel((x, y), codifica_normal(*n) + (255,))
            spec.putpixel((x, y), (round(intensita * 255), round((lucentezza - 1) / 63 * 255), 0, 255))
    return normal, spec


def luce(cartella: Path) -> None:
    """Normal strutturali e specular di tutti i pezzi dell'ambientazione elencati in PEZZI_LUCE: accanto a ogni disegno `X`
    scrive `X_normal` e `X_spec`. Gli oggetti tondi con più stati (`X_accesa`/`X_minimo`, `X_lit_1..N`) hanno una
    normal sola dalla sagoma, `X_normal`: la tengono e prendono solo `X_spec`, dal primo stato, nera dove un altro
    stato copre pixel che il primo lascia vuoti (la fiamma che si allunga), così ci copre il riflesso di ciò che ha
    dietro. Si ferma su una riga che non trova pezzi: un refuso lascerebbe la normal vecchia senza dirlo."""
    numero = int(cartella.name.removeprefix("ambientazione"))
    if numero not in PEZZI_LUCE:
        raise SystemExit(f"{cartella}: l'ambientazione {numero} non ha righe in PEZZI_LUCE")
    fatti = 0
    for schema, cima, base, solo_spec, mattoni in PEZZI_LUCE[numero]:
        if solo_spec:
            coppie = []
            for file_normal in sorted(cartella.glob(f"{schema}_normal.png")):
                radice = file_normal.with_name(file_normal.name[:-len("_normal.png")])
                stati = sorted(radice.parent.glob(radice.name + "_*.png"))
                stati = [p for p in stati if not p.stem.endswith(("_normal", "_spec"))]
                if not stati:
                    raise SystemExit(f"{file_normal}: manca il disegno")
                coppie.append((stati, radice))
        else:
            coppie = [([p], p.with_suffix("")) for p in sorted(cartella.glob(f"{schema}.png"))
                      if not p.stem.endswith(("_normal", "_spec", "_luce"))]
        if not coppie:
            raise SystemExit(f"{cartella}: nessun pezzo per la riga {schema!r} di PEZZI_LUCE")
        for stati, radice in coppie:
            primo = next((p for p in stati if p.stem.endswith(("_accesa", "_lit_1"))), stati[0])
            im = Image.open(primo).convert("RGBA")
            if radice.name == "brazier":
                # la lucina ha i colori divisi per la sua luce (`lucina`): il materiale si legge da quelli disegnati,
                # o fiamma e vetro acceso, scuriti, passerebbero per ferro e rifletterebbero la luce della lucina
                im = colori_della_lucina(im, Image.open(radice.with_name("brazier_normal.png")).convert("RGBA"))
            normal, spec = luce_pezzo(im, cima, base, mattoni)
            file_spec = radice.with_name(radice.name + "_spec.png")
            if not solo_spec:
                normal.save(radice.with_name(radice.name + "_normal.png"))
            elif Image.open(radice.with_name(radice.name + "_normal.png")).size != im.size:
                raise SystemExit(f"{radice}: la normal non ha la misura del disegno")
            if base == "senza lucido":
                file_spec.unlink(missing_ok=True)
                fatti += 1
                continue
            ps = spec.load()
            for altro in stati:
                pa = Image.open(altro).convert("RGBA").load()
                for y in range(im.height):
                    for x in range(im.width):
                        if pa[x, y][3] >= 128 and ps[x, y][3] == 0:
                            ps[x, y] = (0, 0, 0, 255)
            if radice.name.startswith("uscita_lanterna_") or radice.name == "brazier":
                # come la normal (`lanterna_portone`, `fuoco`): dove a volte non c'è niente si vede il muro, e il riflesso è il suo
                pn = Image.open(radice.with_name(radice.name + "_normal.png")).convert("RGBA").load()
                for y in range(im.height):
                    for x in range(im.width):
                        if pn[x, y][3] == 0:
                            ps[x, y] = (0, 0, 0, 0)
            spec.save(file_spec)
            fatti += 1
    print(f"luce: {fatti} pezzi")


if __name__ == "__main__":
    if len(sys.argv) in (4, 5) and sys.argv[1] == "scheda":
        scheda(Path(sys.argv[2]), Path(sys.argv[3]), *(int(x) for x in sys.argv[4:]))
    elif len(sys.argv) in (5, 6) and sys.argv[1] == "sentiero":
        sentiero(Path(sys.argv[2]), Path(sys.argv[3]), sys.argv[4], sys.argv[5:] == ["intera"])
    elif len(sys.argv) in (4, 5) and sys.argv[1] == "lanterna-portone" and sys.argv[4:] in ([], ["lampada"]):
        lanterna_portone(Path(sys.argv[2]), Path(sys.argv[3]), sys.argv[4:] == ["lampada"])
    elif len(sys.argv) == 4 and sys.argv[1] == "lucina":
        lucina(Path(sys.argv[2]), Path(sys.argv[3]))
    elif len(sys.argv) == 5 and sys.argv[1] == "candela":
        candela(Path(sys.argv[2]), Path(sys.argv[3]), int(sys.argv[4]))
    elif len(sys.argv) == 5 and sys.argv[1] == "pacchi":
        pacchi(Path(sys.argv[2]), Path(sys.argv[3]), int(sys.argv[4]))
    elif len(sys.argv) == 8 and sys.argv[1] == "oggetto":
        oggetto(Path(sys.argv[2]), Path(sys.argv[3]), int(sys.argv[4]), (int(sys.argv[5]), int(sys.argv[6])), int(sys.argv[7]))
    elif len(sys.argv) >= 6 and sys.argv[1] == "striscia" and len(sys.argv) % 2 == 1:
        n = (len(sys.argv) - 3) // 2
        striscia_muro(Path(sys.argv[2]), [Path(x) for x in sys.argv[3:3 + n]], [Path(x) for x in sys.argv[3 + n:]])
    elif len(sys.argv) in (5, 6) and sys.argv[1] == "muro" and sys.argv[5:] in ([], ["ingombro"]):
        pezzo_muro(Path(sys.argv[2]), Path(sys.argv[3]), Path(sys.argv[4]), sys.argv[5:] == ["ingombro"])
    elif len(sys.argv) >= 4 and sys.argv[1] == "massa-mura":
        massa_mura(Path(sys.argv[2]), Path(sys.argv[3]), [int(x) for x in sys.argv[4:]])
    elif len(sys.argv) == 3 and sys.argv[1] == "sfuma-massa":
        sfuma_massa(Path(sys.argv[2]))
    elif len(sys.argv) >= 4 and sys.argv[1] == "massa":
        massa(Path(sys.argv[2]), sys.argv[3:])
    elif len(sys.argv) == 6 and sys.argv[1] == "catene":
        catene(Path(sys.argv[2]), Path(sys.argv[3]), Path(sys.argv[4]), Path(sys.argv[5]))
    elif len(sys.argv) == 4 and sys.argv[1] == "nastrino":
        nastrino(Path(sys.argv[2]), Path(sys.argv[3]))
    elif len(sys.argv) == 4 and sys.argv[1] == "chiave":
        chiave(Path(sys.argv[2]), Path(sys.argv[3]))
    elif len(sys.argv) == 3 and sys.argv[1] == "fiocchi":
        fiocchi(Path(sys.argv[2]))
    elif len(sys.argv) == 4 and sys.argv[1] == "lucchetto":
        lucchetto(Path(sys.argv[2]), Path(sys.argv[3]))
    elif len(sys.argv) == 5 and sys.argv[1] == "cancello":
        cancello(Path(sys.argv[2]), Path(sys.argv[3]), Path(sys.argv[4]))
    elif len(sys.argv) == 3 and sys.argv[1] == "luce":
        luce(Path(sys.argv[2]))
    elif len(sys.argv) == 7 and sys.argv[1] == "porta-animata" and sys.argv[2] in FERMI_PORTE and sys.argv[3] in ("chiusura", "apertura"):
        porta_animata(sys.argv[2], sys.argv[3], Path(sys.argv[4]), Path(sys.argv[5]), Path(sys.argv[6]))
    elif len(sys.argv) == 3 and sys.argv[1] == "vano-trasparente":
        vano_trasparente(Path(sys.argv[2]))
    elif len(sys.argv) == 6 and sys.argv[1] == "uniforma-porta" and sys.argv[2] in FERMI_PORTE:
        con_fermo_del_chiuso(sys.argv[2], Image.open(sys.argv[3]).convert("RGBA"), Image.open(sys.argv[4]).convert("RGBA")).save(sys.argv[5])
    elif len(sys.argv) == 5 and sys.argv[1] == "arco":
        arco(Path(sys.argv[2]), int(sys.argv[3]), Path(sys.argv[4]))
    elif len(sys.argv) == 3 and sys.argv[1] == "solco":
        solco(Path(sys.argv[2]))
    elif len(sys.argv) == 5 and sys.argv[1] == "trappola":
        trappola(*map(Path, sys.argv[2:5]))
    elif len(sys.argv) in (4, 5) and sys.argv[1] == "speciale-atrio" and sys.argv[4:] in ([], ["regola"]):
        uscita = Path(sys.argv[3])
        pezzo_atrio(Path(sys.argv[2]), uscita, uscita.parent.parent / f"{MURO_DEGLI_SPECIALI}.png", sys.argv[4:] == ["regola"])
    elif len(sys.argv) == 4 and sys.argv[1] == "arredo-atrio":
        arredo_atrio(Path(sys.argv[2]), Path(sys.argv[3]))
    elif len(sys.argv) == 4 and sys.argv[1] == "porta-atrio":
        pezzo_atrio(Path(sys.argv[2]), Path(sys.argv[3]))
    elif len(sys.argv) == 4 and sys.argv[1] == "massa-atrio" and sys.argv[3] in MURI_ATRIO:
        massa_atrio(Path(sys.argv[2]), sys.argv[3])
    elif len(sys.argv) in (4, 5) and sys.argv[1] == "muri-atrio" and sys.argv[4:] in ([], ["zoccolo"]):
        muri_atrio(Path(sys.argv[2]), sys.argv[3], sys.argv[4:] == ["zoccolo"])
    elif len(sys.argv) == 3 and sys.argv[1] == "galleria":
        galleria(Path(sys.argv[2]))
    elif len(sys.argv) == 3 and sys.argv[1] == "forgia":
        forgia(Path(sys.argv[2]))
    elif len(sys.argv) == 3 and sys.argv[1] == "celle":
        celle(Path(sys.argv[2]))
    elif len(sys.argv) == 3 and sys.argv[1] == "ventre":
        ventre(Path(sys.argv[2]))
    elif len(sys.argv) == 3 and sys.argv[1] == "cresciuto":
        cresciuto(Path(sys.argv[2]))
    elif len(sys.argv) == 3 and sys.argv[1] == "cera":
        cera(Path(sys.argv[2]))
    elif len(sys.argv) == 3 and sys.argv[1] == "marmo":
        marmo(Path(sys.argv[2]))
    elif len(sys.argv) == 4 and sys.argv[1] == "neve":
        neve(Path(sys.argv[2]), Path(sys.argv[3]))
    elif len(sys.argv) >= 4 and sys.argv[1] == "ambientazione":
        ambientazione(Path(sys.argv[2]), [Path(g) for g in sys.argv[3:]])
    else:
        raise SystemExit(__doc__)
