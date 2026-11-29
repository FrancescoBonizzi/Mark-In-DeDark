"""Riporta le grezze di genera-immagini.py alla griglia del gioco.

Uso (dalla cartella Web/, serve Pillow):
  python3 strumenti/pulisci-immagini.py scheda <file grezzo> <cartella di uscita>
  python3 strumenti/pulisci-immagini.py pavimento <file grezzo> <cella di uscita, es. grafica/fine/Grounds/pacco1/cell1>

Il generatore disegna su una griglia di pixel grossi ma irregolare (da 8 a 15 pixel d'immagine, che cambiano
da riga a riga). Dividere la figura in fasce uguali taglia a metà quei pixel e ne mescola i colori: occhi e
faccia si impastano. Qui invece si ritrovano i bordi veri dei pixel disegnati (dove il colore cambia), si
prende un colore per ogni pixel del generatore e, se la figura viene più alta della misura del gioco, si
tolgono le righe e le colonne quasi uguali alla vicina, che portano meno disegno.
"""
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


def togli_righe(im: Image.Image, quante: int) -> Image.Image:
    """Toglie `quante` righe, ogni volta quella più simile alla precedente: porta meno disegno."""
    for _ in range(quante):
        px = im.load()
        r = min(range(1, im.height), key=lambda y: sum(px[x, y] != px[x, y - 1] for x in range(im.width)))
        out = Image.new("RGBA", (im.width, im.height - 1))
        out.paste(im.crop((0, 0, im.width, r)), (0, 0))
        out.paste(im.crop((0, r + 1, im.width, im.height)), (0, r))
        im = out
    return im


def scheda(grezza: Path, uscita: Path) -> None:
    """Le tre viste di Mark fermo (fronte, lato verso destra, schiena) a LATO×LATO, stessa scala per tutte: la
    più alta occupa tutte le righe, i piedi stanno sull'ultima riga, il corpo è centrato."""
    viste = figure(Image.open(grezza).convert("RGBA"))
    if len(viste) != 3:
        raise SystemExit(f"{grezza.name}: attese 3 figure, trovate {len(viste)}")
    native = [campiona(v, bordi(profilo(v, False)), bordi(profilo(v, True))) for v in viste]
    scala = LATO / max(n.height for n in native)
    uscita.mkdir(parents=True, exist_ok=True)
    for nome, nativa in zip(("front", "side", "back"), native):
        l, a = min(LATO, round(nativa.width * scala)), min(LATO, round(nativa.height * scala))
        figura = togli_righe(nativa, nativa.height - a)
        figura = togli_righe(figura.transpose(Image.TRANSPOSE), figura.width - l).transpose(Image.TRANSPOSE)
        tela = Image.new("RGBA", (LATO, LATO))
        tela.paste(figura, ((LATO - figura.width) // 2, LATO - figura.height))
        pt = tela.load()
        for dove, da in RITOCCHI.get(grezza.name, {}).get(nome, {}).items():
            pt[dove] = pt[da]
        tela.save(uscita / f"{nome}.png")
        print(f"{nome}: {nativa.width}×{nativa.height} pixel del generatore → {figura.width}×{figura.height}")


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


def mappe(cella: Image.Image) -> tuple[Image.Image, Image.Image]:
    """Normal e specular a codice, con la convenzione delle celle di oggi (misurata sul pacco 1): la luminanza fa
    da altezza, R = -dL/dx e G = +dL/dy (y invertita), deviazione circa 18 attorno a 128, B pieno; specular
    scuro con riflessi sui pixel più chiari. Le derivate girano attorno ai bordi, così le mappe si ripetono come
    la cella."""
    l = cella.size[0]
    lum = [[luminanza(cella.getpixel((x, y))) for x in range(l)] for y in range(l)]
    dx = [[lum[y][(x + 1) % l] - lum[y][(x - 1) % l] for x in range(l)] for y in range(l)]
    dy = [[lum[(y + 1) % l][x] - lum[(y - 1) % l][x] for x in range(l)] for y in range(l)]
    tutti = [v for r in dx + dy for v in r]
    media = sum(tutti) / len(tutti)
    dev = (sum((v - media) ** 2 for v in tutti) / len(tutti)) ** 0.5 or 1
    k = 18.5 / dev
    normale = Image.new("RGB", (l, l))
    specular = Image.new("RGB", (l, l))
    # Riflessi solo sui pixel più chiari del colore di fondo: con la sola soglia di percentile, dove il fondo è il
    # colore più chiaro (la neve) si accendevano tutte le zone uniformi, bordi della cella compresi.
    fondo = luminanza(Counter(cella.getpixel((x, y)) for y in range(l) for x in range(l)).most_common(1)[0][0])
    soglia = max(sorted(v for r in lum for v in r)[int(l * l * 0.97)], fondo + 6)
    for y in range(l):
        for x in range(l):
            r = max(0, min(255, round(128 - k * dx[y][x])))
            g = max(0, min(255, round(128 + k * dy[y][x])))
            normale.putpixel((x, y), (r, g, 255))
            s = 200 if lum[y][x] >= soglia else 8
            specular.putpixel((x, y), (s, s, s))
    return normale, specular


def pavimento(grezza: Path, uscita: Path) -> None:
    """Una cella del pavimento: grezza 1024 di genera-immagini.py → cella 72×72 con le sue normal e specular."""
    # Le grezze rese ripetibili (genera-immagini.py ripetibile-cella) hanno la stessa tela.
    im = Image.open(grezza).crop((BORDO_GREZZA, BORDO_GREZZA, 1024 - BORDO_GREZZA, 1024 - BORDO_GREZZA))
    cella = prevalente_a_blocchi(im, CELLA)
    normale, specular = mappe(cella)
    uscita.parent.mkdir(parents=True, exist_ok=True)
    cella.save(uscita.with_suffix(".png"))
    normale.save(uscita.with_name(uscita.stem + "_normal.png"))
    specular.save(uscita.with_name(uscita.stem + "_spec.png"))
    print(f"{uscita.stem}: {CELLA}×{CELLA} con normal e specular")


if __name__ == "__main__":
    if len(sys.argv) == 4 and sys.argv[1] == "scheda":
        scheda(Path(sys.argv[2]), Path(sys.argv[3]))
    elif len(sys.argv) == 4 and sys.argv[1] == "pavimento":
        pavimento(Path(sys.argv[2]), Path(sys.argv[3]))
    else:
        raise SystemExit(__doc__)
