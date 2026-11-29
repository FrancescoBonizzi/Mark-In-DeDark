"""Genera le immagini grezze della pixel art con l'API di OpenAI (stesso giro di CiufCiufGame).

Uso (dalla cartella Web/, serve Pillow):
  python3 strumenti/genera-immagini.py elenco
  python3 strumenti/genera-immagini.py <id> [quante]

Le chiamate partono in parallelo; le grezze finiscono in strumenti/.grezze/<id>/ (esclusa da git) e i token
consumati in strumenti/.grezze/consumi.jsonl. Le riporta alla griglia del gioco strumenti/pulisci-immagini.py.
La chiave si legge da ~/.config/ciufciuf/openai.key, la stessa di CiufCiufGame, e non si stampa mai.

I prompt stanno qui e le regole di stile in docs/prompt-pixel-art.md: un solo posto da cui partono le immagini.
"""
import base64
import io
import json
import sys
import time
import urllib.error
import urllib.request
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

from PIL import Image

MODELLO = "gpt-image-2.6-sunburst"
CHIAVE = Path.home() / ".config" / "ciufciuf" / "openai.key"
QUI = Path(__file__).resolve().parent
GREZZE = QUI / ".grezze"
PIXEL = QUI.parent / "grafica" / "pixel"
RIFERIMENTI = QUI / "riferimenti"

# Il gioco è buio: i personaggi devono staccare dal nero. Niente contorno nero (si mangia i pixel interni a 32
# pixel): i bordi sono la tinta più scura di ciascun colore, come nel Mark disegnato a mano.
STILE = (
    "Pixel art game sprite, 16-bit era style, for a dark top-down adventure set in an old castle at night. "
    "Three-quarter top-down view. Big chunky pixels on a perfectly regular coarse grid. "
    "NO black outline: every edge is drawn with a darker shade of that area's own color (selective outline). "
    "Bright, saturated, high-contrast colors with clear highlights, so the character stands out on a black "
    "background; flat shading with 3 tones per material, light from the top-left, no gradients, no dithering, "
    "no anti-aliasing, no blur, no text, no ground shadow, fully transparent background. "
)
# Mark come nelle grezze piaciute (cappuccio, tasche, capelli spettinati) con i colori di oggi. In mano una
# lanterna schermata: i mostri inseguono le candele posate, non la sua luce, che deve vedersi poco.
MARK = (
    "The character is Mark, a 10-year-old boy with chibi proportions: a big head (about a third of his height), "
    "messy chestnut-brown hair, a light peach face with clear eyes, a hooded jacket in the same bright green as "
    "in the first image with chest pockets, navy-blue trousers, red-brown boots: use exactly the colors of the "
    "first image. In one hand, raised up next to his head as if lighting the way, he holds a shielded lantern "
    "made of shiny golden brass, with closed shutters and two bright glowing orange-yellow slits on its front: "
    "the lantern must be clearly visible and brighter than anything else on him. "
    "No candle, no torch, no open flame. "
)
# Il modello disegna con pixel di 11-12 pixel d'immagine qualunque misura gli si chieda, e la figura alta quanto
# quella del riferimento: le pose di oggi ingrandite ×INGRANDIMENTO fanno uscire Mark alto circa 32 suoi pixel.
INGRANDIMENTO = 12
GRIGLIA_32 = (
    "Each figure is a 32 by 32 pixel sprite scaled up 12 times: every pixel is a perfect square of one flat "
    "color, the boy exactly as tall as in the first image. Few pixels, so every detail is simplified and bold. "
)


def png(im: Image.Image) -> bytes:
    b = io.BytesIO()
    im.save(b, "PNG")
    return b.getvalue()


def ingrandito(nome: str, fattore: int) -> Image.Image:
    im = Image.open(PIXEL / f"{nome}.png").convert("RGBA")
    return im.resize((im.width * fattore, im.height * fattore), Image.NEAREST)


def pose_di_oggi() -> Image.Image:
    """Mark fermo di oggi di fronte, di lato e di schiena, in fila su una tela 1536×1024: dà pose e
    inquadratura, non lo stile."""
    tela = Image.new("RGBA", (1536, 1024))
    for i, d in enumerate(("front", "side", "back")):
        fig = ingrandito(f"Player/player_{d}_iddle_1", INGRANDIMENTO)
        tela.paste(fig, (64 + i * 480, (1024 - fig.height) // 2))
    return tela


def stile() -> Image.Image:
    return Image.open(RIFERIMENTI / "stile-mark.png").convert("RGBA")


def pose_di_oggi_48() -> Image.Image:
    """Come pose_di_oggi, ingrandite ×17: il modello disegna con pixel di 11-12 pixel d'immagine e la figura alta
    quanto quella del riferimento, quindi Mark esce alto circa 48 suoi pixel."""
    tela = Image.new("RGBA", (1536, 1024))
    for i, d in enumerate(("front", "side", "back")):
        fig = ingrandito(f"Player/player_{d}_iddle_1", 17)
        tela.paste(fig, (-16 + i * 512, (1024 - fig.height) // 2))
    return tela


# Il Mark originale ridisegnato a 48 pixel: stesso personaggio, stessa candela, solo più dettaglio.
ORIGINALE_48 = (
    "Pixel art game sprite sheet, 16-bit era style. Redraw these exact three sprites of the same boy (facing the "
    "viewer, facing right, seen from behind) as higher-resolution pixel art: each sprite becomes a 48 by 48 pixel "
    "sprite, so there are more pixels for detail. Keep EXACTLY the same character design, the same pose, the same "
    "proportions, the same colors and palette, the same hair, the same green jacket, the same lit candle held up "
    "in the same hand, the same position and size of each figure in the image. Do not redesign anything and do "
    "not add new elements: only refine the drawing with the extra pixels (cleaner face, folds, highlights). "
    "No black outline where the original has none, no gradients, no dithering, no anti-aliasing, no blur, no "
    "text, fully transparent background. "
)

# Pavimento a 72 pixel per cella (grana 960×540): la cella di oggi (48) ingrandita ×21 come riferimento, e la
# grana chiesta come in CiufCiuf («come se l'immagine fosse larga N pixel»), perché di suo il modello disegna più
# grosso. Bordi: il sentiero deve toccare i lati alla stessa posizione e larghezza della cella di oggi.
CELLE = {1: "plain snow ground with a few soft blue shadow marks",
         2: "a crossroads: a dark green mossy path crossing the snow in four directions",
         3: "a dark green mossy path crossing the snow horizontally, from the left edge to the right edge",
         4: "a dark green mossy path crossing the snow vertically, from the top edge to the bottom edge"}
PAVIMENTO = (
    "Pixel art floor tile for a dark top-down adventure game, seen from straight above. Redraw this exact tile as "
    "higher-resolution pixel art: VERY FINE pixel art, drawn exactly as if the whole image were only 72 pixels "
    "wide and 72 pixels tall, then scaled up: every single pixel is a perfect square of one flat color about 14 "
    "image pixels wide. Keep EXACTLY the same layout, the same colors and palette, the same position and width of "
    "the path where it touches each edge of the tile, so the tile still joins seamlessly with its neighbours and "
    "with itself when repeated. Only refine it with more detail (snow texture, moss clumps, soft snowy edges). "
    "No outline, no gradients, no dithering, no anti-aliasing, no blur, no text, the tile fills the whole image. "
)


def cella_di_oggi(i: int):
    def f() -> Image.Image:
        tela = Image.new("RGBA", (1024, 1024))
        tela.paste(ingrandito(f"Grounds/pacco1/cell{i}", 21), (8, 8))
        return tela
    return f


# id -> (prompt, formato, immagini di riferimento). Con riferimenti la chiamata è un edit.
ASSET = {
    "mark-originale-48": (ORIGINALE_48, "1536x1024", [pose_di_oggi_48]),
    "mark-scheda": (
        STILE + MARK + GRIGLIA_32
        + "Character design sheet: the same boy three times in one row, standing still: facing the viewer, "
        "facing right, and seen from behind. Keep the poses, the layout, the size and the colors of the first "
        "image; take only the amount of detail (hood, pockets, hair) from the second image. The lantern is in "
        "the same hand where the first image holds the light.",
        "1536x1024",
        [pose_di_oggi, stile],
    ),
    **{f"pavimento-cell{i}": (PAVIMENTO + "The tile shows " + d + ".", "1024x1024", [cella_di_oggi(i)])
       for i, d in CELLE.items()},
}


def multipart(campi: dict[str, str], file: list[tuple[str, bytes]]) -> tuple[bytes, str]:
    confine = f"----mark{time.time_ns()}"
    parti = [f'--{confine}\r\nContent-Disposition: form-data; name="{k}"\r\n\r\n{v}\r\n'.encode()
             for k, v in campi.items()]
    for i, (nome, dati) in enumerate(file):
        parti.append(f'--{confine}\r\nContent-Disposition: form-data; name="{nome}"; filename="{i}.png"\r\n'
                     f"Content-Type: image/png\r\n\r\n".encode() + dati + b"\r\n")
    parti.append(f"--{confine}--\r\n".encode())
    return b"".join(parti), f"multipart/form-data; boundary={confine}"


def invia(percorso: str, dati: bytes, tipo: str) -> dict:
    richiesta = urllib.request.Request(
        f"https://api.openai.com/v1/{percorso}", data=dati,
        headers={"Authorization": f"Bearer {CHIAVE.read_text().strip()}", "Content-Type": tipo},
    )
    try:
        with urllib.request.urlopen(richiesta, timeout=600) as r:
            return json.load(r)
    except urllib.error.HTTPError as e:
        errore = json.loads(e.read() or b"{}").get("error") or {}
        # Credito finito: va riconosciuto, non ritentato.
        if errore.get("code") in ("insufficient_quota", "billing_hard_limit_reached"):
            raise SystemExit(f"CREDITO ESAURITO ({errore.get('code')}): {errore.get('message')}")
        raise SystemExit(f"Errore HTTP {e.code}: {errore.get('code')} {errore.get('message')}")


def chiama(id_asset: str, n: int) -> Path:
    prompt, formato, riferimenti = ASSET[id_asset]
    campi = {"model": MODELLO, "prompt": prompt, "size": formato, "quality": "high", "n": "1",
             "background": "opaque" if id_asset.startswith("pavimento") else "transparent",
             "output_format": "png"}
    if riferimenti:
        dati, tipo = multipart(campi, [("image[]", png(f())) for f in riferimenti])
        risposta = invia("images/edits", dati, tipo)
    else:
        risposta = invia("images/generations", json.dumps(campi).encode(), "application/json")
    cartella = GREZZE / id_asset
    cartella.mkdir(parents=True, exist_ok=True)
    file = cartella / f"{time.strftime('%Y%m%d-%H%M%S')}-{n}.png"
    file.write_bytes(base64.b64decode(risposta["data"][0]["b64_json"]))
    with (GREZZE / "consumi.jsonl").open("a") as f:
        f.write(json.dumps({"id": id_asset, "file": file.name, "modello": MODELLO, "formato": formato,
                            "usage": risposta.get("usage")}) + "\n")
    return file


def main() -> None:
    if len(sys.argv) < 2 or sys.argv[1] == "elenco":
        print("\n".join(ASSET))
        return
    id_asset = sys.argv[1]
    if id_asset not in ASSET:
        raise SystemExit(f"id sconosciuto: {id_asset} (vedi 'elenco')")
    quante = int(sys.argv[2]) if len(sys.argv) > 2 else 1
    with ThreadPoolExecutor(quante) as ex:
        for file in ex.map(lambda n: chiama(id_asset, n), range(1, quante + 1)):
            print(file.relative_to(QUI.parent))


if __name__ == "__main__":
    main()
