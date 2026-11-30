"""I pezzi in cui Mark si spappola, tagliati dalla sua scheda di fronte (stessa grana e stessi colori del gioco), con
il sangue sui monconi. Le budella non sono sulla scheda: quelle dell'originale, alla loro misura (ingrandite
sarebbero una terza grana, e più grandi del busto).

Stampa anche dove sta il centro di ogni pezzo rispetto al centro del frame di Mark in gioco (64×80, piedi sulla
riga 64), in pixel di gioco: i valori di PIECES in src/effects/BodyExplosion.ts.

Uso (dalla cartella Web/): python3 strumenti/pezzi-morte.py [cartella di uscita]
    di base scrive in grafica/fine/Player/Death/player_<pezzo>.png
"""
import sys
from pathlib import Path
from PIL import Image

QUI = Path(__file__).resolve().parent
SCHEDA = QUI / "riferimenti" / "mark-scheda" / "front.png"
BUDELLA = QUI / "riferimenti" / "mark-originale" / "player_guts.png"
SANGUE = (190, 30, 36, 255)  # il rosso vivo scelto per il sangue di Mark


def pezzo_di(x: int, y: int) -> str:
    """A quale pezzo appartiene un pixel della scheda 56×56 (piedi in fondo, candela a destra)."""
    if (x >= 42 and y <= 33) or (x >= 40 and 7 <= y <= 33) or (x >= 37 and 18 <= y <= 33):
        return "armR"  # il braccio con la candela e la sua fiamma; a sinistra della colonna 42, in alto, capelli
    if x <= 16 and y >= 17:
        return "armL"
    if y <= 20:
        return "head"
    if y <= 34:
        return "torso"
    return "legL" if x < 28 else "legR"


# Le giunture vere: solo lì il taglio diventa un moncone. Fra le due gambe, o fra testa e braccia che si
# sfiorano, il taglio non è una ferita.
GIUNTURE = {frozenset(c) for c in (("head", "torso"), ("torso", "armL"), ("torso", "armR"), ("torso", "legL"),
                                    ("torso", "legR"))}


# La scheda 56×56 sta nel frame di gioco 64×80 spostata di (4, 8): piedi sulla riga 64, figura centrata.
SCHEDA_NEL_FRAME = (4, 8)
CENTRO_FRAME = (32, 40)


def taglia(scheda: Image.Image) -> dict[str, tuple[Image.Image, tuple[float, float]]]:
    px = scheda.load()
    w, h = scheda.size
    dove = {(x, y): pezzo_di(x, y) for y in range(h) for x in range(w) if px[x, y][3] > 0}
    pezzi = {}
    for nome in sorted(set(dove.values())):
        im = Image.new("RGBA", scheda.size)
        p = im.load()
        for (x, y), n in dove.items():
            if n != nome:
                continue
            # Moncone: il pixel che toccava un altro pezzo diventa sangue, scuro sul bordo esterno
            vicini = [dove.get((x + dx, y + dy)) for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1))]
            if any(v is not None and frozenset((v, nome)) in GIUNTURE for v in vicini):
                p[x, y] = SANGUE
            else:
                p[x, y] = px[x, y]
        l, t, r, b = im.getchannel("A").getbbox()
        centro = ((l + r) / 2 + SCHEDA_NEL_FRAME[0] - CENTRO_FRAME[0], (t + b) / 2 + SCHEDA_NEL_FRAME[1] - CENTRO_FRAME[1])
        pezzi[nome] = (im.crop((l, t, r, b)), centro)
    # Le budella partono dal centro del busto
    pezzi["guts"] = (Image.open(BUDELLA).convert("RGBA"), pezzi["torso"][1])
    return pezzi


if __name__ == "__main__":
    uscita = Path(sys.argv[1]) if len(sys.argv) > 1 else QUI.parent / "grafica" / "fine" / "Player" / "Death"
    uscita.mkdir(parents=True, exist_ok=True)
    for nome, (im, (cx, cy)) in taglia(Image.open(SCHEDA).convert("RGBA")).items():
        im.save(uscita / f"player_{nome}.png")
        print(f'    {{ name: "{nome}", x: {cx}, y: {cy} }},  // {im.width}×{im.height}')
