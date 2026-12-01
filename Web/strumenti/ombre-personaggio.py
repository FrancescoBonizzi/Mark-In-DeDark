"""Calcola l'ombra che la candela di Mark fa del suo corpo, una per ogni suo frame di fermo e camminata (atlas `fine`).

Uso (dalla cartella Web/, serve Pillow):
  python3 strumenti/ombre-personaggio.py
      → grafica/fine/Player/player_shadow_<vista>_<azione>_<n>.png

Il modello. A terra lo schermo è una pianta: x come nello sprite, y la profondità (verso chi guarda cresce). La luce è
la fiamma: sta dove la mostra il frame, alta H sopra il terreno (circa 42 pixel, all'altezza della guancia) e di fianco
al corpo, dalla parte della mano sinistra di Mark. Un punto del corpo alto h, che a terra sta in G, fa ombra in
L + (G - L) * H / (H - h), con L il punto di terra sotto la fiamma: a h = 0 il fattore è 1, quindi i piedi toccano la
loro ombra, e da lì l'ombra si allontana dalla candela allargandosi. Ciò che sta più in alto della fiamma non fa ombra
a terra.

Il corpo si ricava dallo sprite riga per riga, come ovali visti dall'alto: sotto i fianchi ogni tratto è una gamba
(da fermo il piede disegnato più in alto è più lontano, non sollevato: vedi `gambe`); sopra, un solo ovale largo quanto
i fianchi (busto e testa). Le braccia restano fuori: sono sottili quanto la fiamma è
larga, quindi fanno solo penombra, e il braccio che regge la candela, proiettato, metteva una macchia scura proprio
sotto la luce.

La fiamma non è un punto: si campiona in più punti e si fa la media, così il bordo dell'ombra è netto ai piedi e sempre
più sfumato allontanandosi (penombra), come in un'ombra vera. L'ombra poi si attenua come la luce che toglie: una
candela alta H illumina il terreno a distanza r in proporzione a (1 + (r/H)^2)^(-3/2), e dove quella luce è poca
toglierla non cambia niente. In teoria l'ombra continuerebbe fino a dove arriva la candela; qui finisce a RAGGIO, dove
quella legge l'ha già ridotta a un decimo.

Ogni vista ha un ritaglio fisso (RITAGLI): il gioco disegna l'ombra spostata del centro del ritaglio rispetto al centro
di Mark (SHADOW_OFFSETS in src/characters/Player.ts). Lo strumento si ferma, prima di scrivere, se l'ombra esce da un
ritaglio o se i centri non coincidono con quelli scritti in Player.ts.
"""
import re
from pathlib import Path

from PIL import Image, ImageChops, ImageDraw

WEB = Path(__file__).resolve().parent.parent
CARTELLA = WEB / "grafica/fine/Player"
PLAYER_TS = WEB / "src/characters/Player.ts"
PIEDI = 64                  # riga dei piedi nella tela di Mark (64×80, centro 32, 40)
COLORE = (7, 7, 31)         # quello delle ombre originali; il gioco la tinge di nero

# Profondità della fiamma rispetto ai piedi (pixel, + verso chi guarda). Mark tiene la candela nella sinistra, un po'
# avanti: di fronte viene verso chi guarda, di schiena si allontana; di lato (rivolto a destra) la sinistra è il lato
# lontano.
PROFONDITA_FIAMMA = {"front": 4.0, "back": -4.0, "side": -4.0}
# Punti della fiamma (scarti in x, profondità, altezza): il centro, le sei estremità e gli otto angoli interni di una
# fiamma larga 3 pixel e alta 5.
CAMPIONI = ([(0.0, 0.0, 0.0)]
            + [(sx * 1.5, 0.0, 0.0) for sx in (-1, 1)] + [(0.0, sz * 1.5, 0.0) for sz in (-1, 1)]
            + [(0.0, 0.0, sh * 2.5) for sh in (-1, 1)]
            + [(sx * 1.0, sz * 1.0, sh * 1.7) for sx in (-1, 1) for sz in (-1, 1) for sh in (-1, 1)])

FIANCHI = 18            # altezza sopra i piedi (pixel) dove le gambe diventano busto
GAMBA = 3.0             # mezza profondità di una gamba
PIEDE_LONTANO_MAX = 10  # da fermo, di quanti pixel al più un piede poggiato sta sopra la riga dei piedi
BUSTO = {"front": 6.0, "back": 6.0, "side": 8.0}   # mezza profondità del busto: da davanti a dietro, o da spalla a spalla
# Mezza larghezza massima del busto nello sprite. Di lato il tratto dei fianchi comprende il braccio che pende e
# verrebbe più spesso che largo: si ferma poco oltre lo spessore che il busto ha visto di fronte.
BUSTO_MAX = {"front": 9.0, "back": 9.0, "side": 7.0}
FATTORE_MAX = 10.0      # oltre, il punto cade fuori da RAGGIO qualunque sia la sua distanza dalla fiamma

RAGGIO = 72.0           # distanza da sotto la fiamma (pixel) dove l'ombra finisce: una cella
FORZA = 1.0             # opacità dell'ombra piena sotto la fiamma; il gioco la moltiplica per la sua (0,9)

LAVORO = (224, 224)             # tela di calcolo, centrata sul centro di Mark
OX, OY = 112 - 32, 112 - 40     # da coordinate di Mark a coordinate della tela di calcolo
# Ritaglio di ogni vista in coordinate di Mark (x0, y0, x1, y1), lati pari: il centro cade su un pixel intero.
RITAGLI = {
    "front": (-24, 22, 42, 82),     # centro a (-23, +12) dal centro di Mark
    "back": (22, 46, 88, 104),      # centro a (+23, +35)
    "side": (-28, 38, 46, 110),     # centro a (-23, +34), rivolto a destra
}


def tratti(a: Image.Image, y: int) -> list[tuple[int, int]]:
    """I tratti continui di sprite nella riga `y`: (inizio, fine escluso)."""
    out: list[tuple[int, int]] = []
    inizio = None
    for x in range(a.width + 1):
        pieno = x < a.width and a.getpixel((x, y)) >= 128
        if pieno and inizio is None:
            inizio = x
        elif not pieno and inizio is not None:
            out.append((inizio, x))
            inizio = None
    return out


def fiamma(frame: Image.Image) -> tuple[float, float]:
    """Il centro della fiamma nel frame: i pixel gialli e opachi. Senza fiamma solleva ValueError."""
    pts = [(x, y) for y in range(frame.height) for x in range(frame.width)
           if (p := frame.getpixel((x, y)))[3] > 200 and p[0] > 220 and p[1] > 150 and p[2] < 120]
    if len(pts) < 4:
        raise ValueError("fiamma non trovata: il modello dell'ombra parte da lì")
    return sum(p[0] + 0.5 for p in pts) / len(pts), sum(p[1] + 0.5 for p in pts) / len(pts)


def fianchi(a: Image.Image, vista: str) -> tuple[float, float]:
    """Asse del corpo e mezza larghezza: il tratto più largo nelle righe subito sopra FIANCHI."""
    asse, mezzo = a.width / 2, 0.0
    for y in range(PIEDI - FIANCHI - 6, PIEDI - FIANCHI):
        for x0, x1 in tratti(a, y):
            if (x1 - x0) / 2 > mezzo:
                asse, mezzo = (x0 + x1) / 2, (x1 - x0) / 2
    return asse, min(mezzo, BUSTO_MAX[vista])


def gambe(a: Image.Image, fermo: bool) -> list[tuple[float, float, float, float, float]]:
    """Gli ovali delle gambe, riga per riga: (altezza, centro x, mezza larghezza, mezza profondità, profondità).

    Una riga più in alto nello sprite è di norma un punto più alto da terra. Ma da fermo tutti e due i piedi poggiano:
    il piede disegnato più in alto (di lato, quello lontano) è più in profondità, non sollevato. Letto come altezza,
    restava sospeso e la sua ombra cadeva lontano da lui. Per ogni tratto si scende fino al fondo della sua gamba: se
    da fermo quel fondo sta sopra la riga dei piedi di `d` pixel, la gamba va dal fianco (profondità 0) al piede
    (profondità -d, altezza 0). Oltre PIEDE_LONTANO_MAX non è un piede (la mano che pende) e resta dov'è.
    """
    cima = PIEDI - FIANCHI
    fondo: dict[tuple[int, int, int], int] = {}
    for y in range(PIEDI - 1, cima - 1, -1):
        for x0, x1 in tratti(a, y):
            sotto = [fondo[(y + 1, c0, c1)] for c0, c1 in (tratti(a, y + 1) if y + 1 < PIEDI else []) if c0 < x1 and x0 < c1]
            fondo[(y, x0, x1)] = max(sotto) if sotto else y
    out = []
    for (y, x0, x1), giu in fondo.items():
        salita = PIEDI - (y + 0.5)
        d = PIEDI - 1 - giu
        if fermo and 0 < d <= PIEDE_LONTANO_MAX:
            t = max(0.0, (salita - d) / (FIANCHI - d))
            h, z = FIANCHI * t, -d * (1 - t)
        else:
            h, z = salita, 0.0
        out.append((h, (x0 + x1) / 2, (x1 - x0) / 2, GAMBA, z))
    return out


def busto(a: Image.Image, vista: str, asse: float, mezzo: float) -> list[tuple[float, float, float, float, float]]:
    """Gli ovali di busto e testa sopra i fianchi, uno per riga, larghi al più quanto i fianchi (le braccia fuori)."""
    out = []
    for y in range(PIEDI - FIANCHI):
        dentro = [(max(x0, asse - mezzo), min(x1, asse + mezzo)) for x0, x1 in tratti(a, y)]
        dentro = [(x0, x1) for x0, x1 in dentro if x1 - x0 >= 1]
        if dentro:
            x0, x1 = min(d[0] for d in dentro), max(d[1] for d in dentro)
            out.append((PIEDI - (y + 0.5), (x0 + x1) / 2, (x1 - x0) / 2, BUSTO[vista], 0.0))
    return out


def ombra(frame: Image.Image, vista: str, fermo: bool) -> Image.Image:
    a = frame.getchannel("A")
    fx, fy = fiamma(frame)
    alto = PIEDI - fy
    lx, lz = fx, PROFONDITA_FIAMMA[vista]
    asse, mezzo = fianchi(a, vista)
    ovali = gambe(a, fermo) + busto(a, vista, asse, mezzo)

    # Quanta fiamma è coperta in ogni punto del terreno: un'ombra netta per campione, poi la media.
    coperta = Image.new("L", LAVORO, 0)
    quota = 255 // len(CAMPIONI)
    for dx, dz, dh in CAMPIONI:
        sx, sz, sh = lx + dx, lz + dz, alto + dh
        strato = Image.new("L", LAVORO, 0)
        disegno = ImageDraw.Draw(strato)
        for h, c, rx, rz, z in ovali:
            if h >= sh - 0.5:
                continue
            k = sh / (sh - h)
            if k > FATTORE_MAX:
                continue
            cx, cz = sx + (c - sx) * k, sz + (z - sz) * k
            disegno.ellipse((cx - rx * k + OX, PIEDI + cz - rz * k + OY, cx + rx * k + OX, PIEDI + cz + rz * k + OY),
                            fill=quota)
        coperta = ImageChops.add(coperta, strato)

    # L'ombra si attenua come la luce della candela a terra, e si azzera a RAGGIO.
    def luce(r: float) -> float:
        return (1 + (r / alto) ** 2) ** -1.5
    fondo = luce(RAGGIO)
    attenua = Image.new("L", LAVORO, 0)
    px = attenua.load()
    for y in range(LAVORO[1]):
        for x in range(LAVORO[0]):
            r = ((x + 0.5 - OX - lx) ** 2 + (y + 0.5 - OY - PIEDI - lz) ** 2) ** 0.5
            if r < RAGGIO:
                px[x, y] = round(255 * FORZA * (luce(r) - fondo) / (1 - fondo))
    # 255 // 15 * 15 = 255: la copertura piena resta piena.
    alfa = ImageChops.multiply(coperta, attenua)
    out = Image.new("RGBA", LAVORO, (*COLORE, 0))
    out.putalpha(alfa)
    return out


def centri_nel_gioco() -> dict[str, tuple[int, int]]:
    """Gli spostamenti scritti in Player.ts, `direzione: px(x, y)`, in pixel di gioco."""
    testo = PLAYER_TS.read_text(encoding="utf-8")
    return {m[1]: (int(m[2]), int(m[3])) for m in re.finditer(r"^\s*(up|left|right|down): px\((-?\d+), (-?\d+)\),", testo, re.M)}


def main() -> None:
    per_vista: dict[str, list[tuple[Path, Image.Image]]] = {}
    for f in sorted(CARTELLA.glob("player_*_*_*.png")):
        parti = f.stem.split("_")
        if len(parti) != 4 or parti[2] not in ("iddle", "walking"):
            continue
        _, vista, azione, i = parti
        try:
            im = ombra(Image.open(f).convert("RGBA"), vista, azione == "iddle")
        except ValueError as e:
            raise SystemExit(f"{f.name}: {e}")
        per_vista.setdefault(vista, []).append((CARTELLA / f"player_shadow_{vista}_{azione}_{i}.png", im))
    if set(per_vista) != set(RITAGLI):
        raise SystemExit(f"Viste trovate in {CARTELLA}: {sorted(per_vista)}; attese {sorted(RITAGLI)}.")

    # Tutti i controlli prima di scrivere: un errore a metà lascerebbe ombre di due modelli diversi.
    centri: dict[str, tuple[int, int]] = {}
    for vista, frames in per_vista.items():
        box = None
        for _, im in frames:
            b = im.getchannel("A").point(lambda v: 255 if v >= 4 else 0).getbbox()
            if b:
                box = b if box is None else (min(box[0], b[0]), min(box[1], b[1]), max(box[2], b[2]), max(box[3], b[3]))
        assert box is not None
        usato = (box[0] - OX, box[1] - OY, box[2] - OX, box[3] - OY)
        r = RITAGLI[vista]
        if (r[2] - r[0]) % 2 or (r[3] - r[1]) % 2:
            raise SystemExit(f"{vista}: il ritaglio {r} ha un lato dispari, il centro cadrebbe a mezzo pixel.")
        if usato[0] < r[0] or usato[1] < r[1] or usato[2] > r[2] or usato[3] > r[3]:
            raise SystemExit(f"{vista}: l'ombra occupa {usato} (coordinate di Mark), fuori dal ritaglio {r}. "
                             "Allarga RITAGLI e riporta i centri in SHADOW_OFFSETS di src/characters/Player.ts.")
        centri[vista] = ((r[0] + r[2]) // 2 - 32, (r[1] + r[3]) // 2 - 40)
        print(f"{vista}: {len(frames)} ombre, occupato {usato}, ritaglio {r}, centro a {centri[vista]} dal centro di Mark")
    attesi = {"up": centri["back"], "down": centri["front"], "right": centri["side"],
              "left": (-centri["side"][0], centri["side"][1])}
    if centri_nel_gioco() != attesi:
        raise SystemExit(f"SHADOW_OFFSETS in {PLAYER_TS.name} vale {centri_nel_gioco()}, i ritagli danno {attesi}.")

    # Via le ombre di prima, anche quelle di frame che non esistono più.
    for vecchia in CARTELLA.glob("player_shadow_*.png"):
        vecchia.unlink()
    for vista, frames in per_vista.items():
        r = RITAGLI[vista]
        for dest, im in frames:
            im.crop((r[0] + OX, r[1] + OY, r[2] + OX, r[3] + OY)).save(dest)


if __name__ == "__main__":
    main()
