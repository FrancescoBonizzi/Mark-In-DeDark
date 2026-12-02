"""Disegna l'impronta di Mark sulla neve: `grafica/fine/Effects/footprint_<direzione>.png`, normal e specular.

Uso (dalla cartella Web/):
    strumenti/.venv/bin/python strumenti/disegna-impronte.py
    strumenti/.venv/bin/python strumenti/impacchetta-sprite.py

Un pixel dell'immagine = un pixel di gioco. La suola è simmetrica, quindi vale per tutti e due i piedi; c'è un
frame per direzione del passo (punta in alto, in basso, a sinistra, a destra) invece di ruotare lo sprite, perché
ruotando una normal map le sue pareti guarderebbero dalla parte sbagliata.

- Colore: il fondo è neve pressata in ombra, più scuro del tono d'ombra più cupo della neve del giardino
  (`Grounds/ambientazione1/cell1`, 96,159,202): col tono della neve si confondeva con le sue macchie azzurre. Così
  l'impronta si legge anche dove la illumina solo l'ambiente, che non ha direzione.
- Normal map: dalla forma come buca profonda un pixel. Le pareti interne guardano verso il centro, così la
  candela ne illumina il lato opposto a sé e lascia in ombra quello vicino; il fondo è piatto. Convenzione di
  NormalMapFilter: rosso verso destra, verde verso l'alto dello schermo, blu verso la camera.
- Specular: spenta. La neve fresca luccica (`cell1_spec` arriva a 187), quella pressata no: senza, nella buca
  brillerebbe ancora la neve sotto.
"""

from pathlib import Path

from PIL import Image

# Suola: `#` è buca. Punta larga in alto, arco stretto, tacco.
SUOLA = [
    ".##.",
    "####",
    "####",
    "####",
    ".##.",
    ".##.",
    "####",
    ".##.",
]
FONDO = (72, 118, 172)
# Il valore di fondo della specular della neve, senza i suoi luccichii.
SPECULARE = (8, 8, 8)
# Lato forte dell'inclinazione delle pareti: 0,7 è circa 45°.
PENDENZA = 0.7

CARTELLA = Path(__file__).resolve().parent.parent / "grafica" / "fine" / "Effects"


def ruotata(forma: list[str], quarti: int) -> list[str]:
    """La forma ruotata di `quarti` × 90° in senso orario."""
    for _ in range(quarti):
        forma = ["".join(forma[len(forma) - 1 - y][x] for y in range(len(forma))) for x in range(len(forma[0]))]
    return forma


# Direzione del passo → quarti di giro in senso orario dalla punta in alto.
DIREZIONI = {"up": 0, "right": 1, "down": 2, "left": 3}


def disegna(forma: list[str]) -> tuple[Image.Image, Image.Image, Image.Image]:
    def buca(x: int, y: int) -> bool:
        return 0 <= y < len(forma) and 0 <= x < len(forma[0]) and forma[y][x] == "#"

    larghezza, altezza = len(forma[0]), len(forma)
    colore = Image.new("RGBA", (larghezza, altezza), (0, 0, 0, 0))
    normale = Image.new("RGBA", (larghezza, altezza), (0, 0, 0, 0))
    speculare = Image.new("RGBA", (larghezza, altezza), (0, 0, 0, 0))

    for y in range(altezza):
        for x in range(larghezza):
            if not buca(x, y):
                continue
            colore.putpixel((x, y), (*FONDO, 255))
            speculare.putpixel((x, y), (*SPECULARE, 255))
            # Una parete per ogni lato che confina con la neve intatta: guarda verso l'interno della buca.
            destra = (1 if not buca(x - 1, y) else 0) - (1 if not buca(x + 1, y) else 0)
            alto = (1 if not buca(x, y + 1) else 0) - (1 if not buca(x, y - 1) else 0)
            nx, ny, nz = destra * PENDENZA, alto * PENDENZA, 1.0
            lunghezza = (nx * nx + ny * ny + nz * nz) ** 0.5
            nx, ny, nz = nx / lunghezza, ny / lunghezza, nz / lunghezza
            normale.putpixel(
                (x, y),
                (round(127.5 + 127.5 * nx), round(127.5 + 127.5 * ny), round(127.5 + 127.5 * nz), 255),
            )

    return colore, normale, speculare


def main() -> None:
    CARTELLA.mkdir(parents=True, exist_ok=True)
    for direzione, quarti in DIREZIONI.items():
        colore, normale, speculare = disegna(ruotata(SUOLA, quarti))
        colore.save(CARTELLA / f"footprint_{direzione}.png")
        normale.save(CARTELLA / f"footprint_{direzione}_normal.png")
        speculare.save(CARTELLA / f"footprint_{direzione}_spec.png")
    print(f"scritte {len(DIREZIONI)} impronte con normal e specular in {CARTELLA}")


if __name__ == "__main__":
    main()
