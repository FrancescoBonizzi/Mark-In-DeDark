"""Genera le immagini grezze della pixel art con l'API di OpenAI (stesso giro di CiufCiufGame).

Uso (dalla cartella Web/, serve Pillow):
  python3 strumenti/genera-immagini.py elenco
  python3 strumenti/genera-immagini.py <id> [quante]
  python3 strumenti/genera-immagini.py forma-sentiero <maschera NESO> <grezza di sentiero-incrocio>   (solo il giardino)
  python3 strumenti/genera-immagini.py incrocio-in-basso <grezza di sentiero-incrocio>
  python3 strumenti/genera-immagini.py ripetibile-cella <numero della cella> <grezza di pavimento-cellN>

Le chiamate partono in parallelo; le grezze finiscono in strumenti/.grezze/<id>/ (esclusa da git) e i token
consumati in strumenti/.grezze/consumi.jsonl. Le riporta alla griglia del gioco strumenti/pulisci-immagini.py.
La chiave si legge da ~/.config/ciufciuf/openai.key, la stessa di CiufCiufGame, e non si stampa mai.

I prompt stanno qui, un solo posto da cui partono le immagini.
"""
import base64
import io
import json
import re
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
# Facciata e portone di pietra del castello della grafica di prima (grana 48): l'unica pietra che c'era.
CASTELLO_PIXEL = RIFERIMENTI / "castello-pixel"
# La pietra con la neve al piede, speciale 6 del cortile tolto perché nessun livello lo usava (18/12/2026): resta qui
# come riferimento della facciata, da cui partono muri e massa del cortile.
CORTILE_SPECIALI = RIFERIMENTI / "cortile-speciali"
# Il Mark da 32 pixel, rifatto e quindi uscito da grafica/pixel: resta qui come riferimento delle pose.
MARK_ORIGINALE = RIFERIMENTI / "mark-originale"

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


def ingrandito(nome: str, fattore: int, cartella: Path = PIXEL) -> Image.Image:
    im = Image.open(cartella / f"{nome}.png").convert("RGBA")
    return im.resize((im.width * fattore, im.height * fattore), Image.NEAREST)


def pose_di_oggi() -> Image.Image:
    """Mark fermo di oggi di fronte, di lato e di schiena, in fila su una tela 1536×1024: dà pose e
    inquadratura, non lo stile."""
    tela = Image.new("RGBA", (1536, 1024))
    for i, d in enumerate(("front", "side", "back")):
        fig = ingrandito(f"player_{d}_iddle_1", INGRANDIMENTO, MARK_ORIGINALE)
        tela.paste(fig, (64 + i * 480, (1024 - fig.height) // 2))
    return tela


def stile() -> Image.Image:
    return Image.open(RIFERIMENTI / "stile-mark.png").convert("RGBA")


def pose_di_oggi_48() -> Image.Image:
    """Come pose_di_oggi, ingrandite ×17: il modello disegna con pixel di 11-12 pixel d'immagine e la figura alta
    quanto quella del riferimento, quindi Mark esce alto circa 48 suoi pixel."""
    tela = Image.new("RGBA", (1536, 1024))
    for i, d in enumerate(("front", "side", "back")):
        fig = ingrandito(f"player_{d}_iddle_1", 17, MARK_ORIGINALE)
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


# La neve ripetibile approvata (grezza pavimento-cell1/20261129-224332-2-rip.png), copiata fuori da .grezze.
NEVE_SCELTA = RIFERIMENTI / "neve-scelta.png"


def neve_scelta() -> Image.Image:
    return Image.open(NEVE_SCELTA).convert("RGBA")


def cella_di_oggi(i: int):
    def f() -> Image.Image:
        tela = Image.new("RGBA", (1024, 1024))
        # Le celle di oggi (48 pixel) stanno fra i riferimenti: in grafica/ ci sono già quelle rifatte.
        cella = Image.open(RIFERIMENTI / "pavimento-oggi" / f"cell{i}.png").convert("RGBA")
        tela.paste(cella.resize((48 * 21, 48 * 21), Image.NEAREST), (8, 8))
        return tela
    return f


# Sentiero del giardino (`docs/AMBIENTAZIONI.md`): ghiaia nella neve, in autotile. Il gioco sceglie il pezzo dalle
# vicine (maschera NESO). Si genera l'incrocio a quattro bracci sulla neve già scelta, poi le altre forme come edit
# di quell'incrocio, così hanno tutte la stessa ghiaia.
# Terzo giro (01/12/2026). Il primo (sassolini fitti, bordi regolari) era «troppo preciso e regolare», il secondo
# (macchie grandi, toni piatti) «sotto il livello di quello con l'erba»: meno dettaglio e innesto nella neve meno
# naturale. Riferimento di dettaglio: la cella d'erba approvata il 30/11.
SENTIERO = (
    "a path through the snow made of grey-brown gravel stones of different sizes with small highlights, dark "
    "frozen earth between them and a few tufts of dry winter grass, with soft snow drifting over its edges so "
    "the path blends naturally into the snow, with an irregular outline and slightly uneven width"
)
ERBA_APPROVATA = RIFERIMENTI / "sentiero-erba-approvato.png"


def erba_approvata() -> Image.Image:
    """La cella d'erba approvata (72 pixel, a T) ingrandita ×14: livello di dettaglio e innesto nella neve."""
    tela = Image.new("RGBA", (1024, 1024))
    tela.paste(Image.open(ERBA_APPROVATA).convert("RGBA").resize((72 * 14, 72 * 14), Image.NEAREST), (8, 8))
    return tela


BRACCI = {"N": "the top edge", "E": "the right edge", "S": "the bottom edge", "O": "the left edge"}


def sagoma_incrocio(neve=None, larghezza: float = 1 / 3) -> Image.Image:
    """La neve scelta con un incrocio piatto grigio-bruno largo `larghezza` della cella (un terzo nel giardino): dà
    solo forma e larghezza. Con la siepe di oggi come riferimento il modello ridisegnava la siepe (verde, larga), non
    la ghiaia."""
    tela = (neve or neve_scelta)().resize((1024, 1024), Image.NEAREST)
    from PIL import ImageDraw
    d = ImageDraw.Draw(tela)
    a, b = round(512 - 512 * larghezza), round(512 + 512 * larghezza)
    d.rectangle((a, 0, b, 1023), fill=(122, 112, 100, 255))
    d.rectangle((0, a, 1023, b), fill=(122, 112, 100, 255))
    return tela


def incrocio_in_basso(incrocio: str) -> Path:
    """L'incrocio scelto con il braccio orizzontale portato in basso, dove camminano i piedi (riga 56 di 72): spostarlo
    a codice dopo tagliava la parte bassa delle forme generate al centro, e le curve non arrivavano più al bordo."""
    sorgente = GREZZE / "sentiero-incrocio" / incrocio
    prompt = (PAVIMENTO + "The first image is the tile to edit: " + SENTIERO + ", a crossroads in four directions. "
              "Move the horizontal arm of the cross down: its center line must be at 78% of the tile height, "
              "about one fifth of the tile above the bottom edge, still touching the left and right edges. The "
              "vertical arm stays where it is, from the top edge to the bottom edge. Keep exactly the same style, "
              "the same gravel, the same snow, the same colors and the same width of the path.")
    campi = {"model": MODELLO, "prompt": prompt, "size": "1024x1024", "quality": "high", "n": "1",
             "background": "opaque", "output_format": "png"}
    dati, tipo = multipart(campi, [("image[]", sorgente.read_bytes()), ("image[]", png(neve_scelta()))])
    risposta = invia("images/edits", dati, tipo)
    file = GREZZE / "sentiero-incrocio" / f"{time.strftime('%Y%m%d-%H%M%S')}-basso-da-{Path(incrocio).stem}-{time.time_ns() % 1000}.png"
    file.write_bytes(base64.b64decode(risposta["data"][0]["b64_json"]))
    with (GREZZE / "consumi.jsonl").open("a") as f:
        f.write(json.dumps({"id": "sentiero-incrocio-basso", "file": file.name, "modello": MODELLO,
                            "usage": risposta.get("usage")}) + "\n")
    return file


def sagoma_forma(maschera: str, neve=None) -> Image.Image:
    """La neve scelta con la forma voluta in grigio piatto: nodo centrale tondo e bracci larghi un terzo verso i lati
    della maschera. Senza, negli edit il modello teneva bracci dell'incrocio e confondeva i lati."""
    from PIL import ImageDraw
    tela = (neve or neve_scelta)().resize((1024, 1024), Image.NEAREST)
    d = ImageDraw.Draw(tela)
    t, c, g = 1024 // 3, 512, (122, 112, 100, 255)
    d.ellipse((c - t // 2 - 20, c - t // 2 - 20, c + t // 2 + 20, c + t // 2 + 20), fill=g)
    if "N" in maschera: d.rectangle((t, 0, 2 * t, c), fill=g)
    if "S" in maschera: d.rectangle((t, c, 2 * t, 1023), fill=g)
    if "O" in maschera: d.rectangle((0, t, c, 2 * t), fill=g)
    if "E" in maschera: d.rectangle((c, t, 1023, 2 * t), fill=g)
    return tela


def forma_sentiero(maschera: str, incrocio: str, prefisso: str = "") -> Path:
    """Una forma del sentiero: la sagoma della forma come guida, l'incrocio scelto (grezza in
    .grezze/<prefisso>sentiero-incrocio/) come riferimento di materiale e stile. Il prefisso è quello degli id
    dell'ambientazione («a2-»), vuoto per il giardino."""
    if prefisso not in SENTIERI:
        raise SystemExit(f"«{prefisso}» non fa le forme una per una: il suo sentiero viene dai gruppi "
                         f"«{prefisso}sentiero-gruppo-…» (vedi GRUPPI_SENTIERO)")
    materiale, neve = SENTIERI[prefisso]
    sorgente = GREZZE / f"{prefisso}sentiero-incrocio" / incrocio
    lati = [BRACCI[l] for l in "NESO" if l in maschera]
    forma = ("a small round patch in the middle, touching no edge" if not lati else
             "a path touching only " + " and ".join(lati) + ", nothing toward the other edges")
    prompt = (PAVIMENTO + "The first image is only a layout guide: draw the path exactly where its flat grey shape is "
              "(" + forma + "), with the same soft irregular snowy edges, never outside it and nowhere else. The "
              "second image shows the material and style to copy exactly: " + materiale + "; same colors, same "
              "stones, same detail, same width. The snow must be exactly the snow of the second image.")
    campi = {"model": MODELLO, "prompt": prompt, "size": "1024x1024", "quality": "high", "n": "1",
             "background": "opaque", "output_format": "png"}
    dati, tipo = multipart(campi, [("image[]", png(sagoma_forma(maschera, neve))), ("image[]", sorgente.read_bytes())])
    risposta = invia("images/edits", dati, tipo)
    cartella = GREZZE / f"{prefisso}sentiero-{maschera}"
    cartella.mkdir(parents=True, exist_ok=True)
    file = cartella / f"{time.strftime('%Y%m%d-%H%M%S')}-da-{Path(incrocio).stem}.png"
    file.write_bytes(base64.b64decode(risposta["data"][0]["b64_json"]))
    with (GREZZE / "consumi.jsonl").open("a") as f:
        f.write(json.dumps({"id": f"{prefisso}sentiero-{maschera}", "file": file.name, "modello": MODELLO,
                            "usage": risposta.get("usage")}) + "\n")
    return file


# Muri di siepe del giardino: i pezzi di oggi (grana 48, in riferimenti/siepe-oggi, con le normal disegnate
# a mano) ridisegnati con più dettaglio alla grana 72, stesso disegno: come per le celle del pavimento.
SIEPE_OGGI = RIFERIMENTI / "siepe-oggi"
SIEPE_PEZZI = {"wall_horizontal_1": 72, "wall_horizontal_2": 72, "wall_horizontal_3": 72, "wall_horizontal_4": 72,
               "wall_vertical_1": 24, "wall_vertical_2": 24, "pillar_1": 30, "pillar_2": 30}


def siepe_di_oggi(nome: str, cartella: Path = SIEPE_OGGI):
    def f() -> Image.Image:
        pezzo = Image.open(cartella / f"{nome}.png").convert("RGBA")
        k = 1008 // pezzo.height
        tela = Image.new("RGBA", (1024, 1024))
        tela.paste(pezzo.resize((pezzo.width * k, pezzo.height * k), Image.NEAREST), ((1024 - pezzo.width * k) // 2, 8))
        return tela
    return f


def prompt_siepe(nome: str) -> str:
    largo = SIEPE_PEZZI[nome]
    cosa = ("a vertical piece of hedge wall seen from the side" if "vertical" in nome else
            "a short hedge pillar" if "pillar" in nome else "a horizontal piece of hedge wall")
    return ("Pixel art wall piece for a dark top-down adventure game in three-quarter view: " + cosa + ", a trimmed "
            "boxwood hedge with snow on top, in a snowy castle garden at night. Redraw this exact piece as "
            "higher-resolution pixel art: VERY FINE pixel art, drawn exactly as if this piece were only "
            f"{largo} pixels wide and 72 pixels tall, then scaled up. Keep EXACTLY the same silhouette, the same "
            "layout, the same colors and palette, the same snow on top, the same position and size in the image; "
            "do not redesign anything, only refine it with the extra pixels (leaves, snow clumps, highlights). "
            "Where the piece touches its left and right edges it must stay the same, so pieces join side by side. "
            "No outline, no gradients, no dithering, no anti-aliasing, no blur, no text, fully transparent "
            "background where the original is transparent.")


# Facciata del castello (fatta per il giardino, oggi del cortile, ambientazione 2, negli slot 4-6): il livello 2 chiude la
# fila in alto con gli speciali attorno al portone
# d'uscita. Sono i pezzi di pietra della grafica di prima a grana pixel (grana 48, in riferimenti/castello-pixel),
# ridisegnati alla grana 72 come le siepi.
FACCIATA_OGGI = CASTELLO_PIXEL / "SpecialWalls"
FACCIATA_PEZZI = {
    "wall_special_2": "a window with a dark iron grate, framed by carved stone, set in the wall",
    "wall_special_3": "dark green ivy climbing over the stones",
    "wall_special_4": "plain stone blocks with a drift of snow piled at the foot",
}


def prompt_facciata(nome: str) -> str:
    return ("Pixel art wall piece for a dark top-down adventure game in three-quarter view: a piece of the stone "
            "facade of an old castle, seen from the snowy garden at night, with " + FACCIATA_PEZZI[nome] + ". "
            "Redraw this exact piece as higher-resolution pixel art: VERY FINE pixel art, drawn exactly as if this "
            "piece were only 72 pixels wide and 72 pixels tall, then scaled up. Keep EXACTLY the same layout, the "
            "same stone courses and their height, the same colors and palette, the same dark band on top, the same "
            "snow at the foot, the same position and size in the image; do not redesign anything, only refine it "
            "with the extra pixels (stone texture, chips, mortar, highlights). Where the piece touches its left and "
            "right edges the stone courses must stay at the same height, so pieces join side by side. No outline, "
            "no gradients, no dithering, no anti-aliasing, no blur, no text, fully transparent background where "
            "the original is transparent.")


# Ingresso e uscita del giardino: il cancello d'ingresso è quello di siepe di prima (ambientazione 1, tenuto in
# riferimenti/ingresso-oggi; i fotogrammi in gioco vengono da porta-cancello-striscia), il portone d'uscita è
# quello di pietra della grafica di prima (riferimenti/castello-pixel), la stessa pietra della facciata. Ridisegnati alla
# grana 72 come le siepi.
PORTE = {
    "wall_ingresso_closed": (RIFERIMENTI / "ingresso-oggi", "an arch of trimmed boxwood hedge with snow on top, "
                             "closed by a black wrought-iron garden gate"),
    "wall_ingresso_open": (RIFERIMENTI / "ingresso-oggi", "an arch of trimmed boxwood hedge with snow on top, its "
                           "black wrought-iron garden gate wide open, the two leaves swung back against the sides"),
    "wall_ingresso_up": (RIFERIMENTI / "ingresso-oggi", "the top of an arch of trimmed boxwood hedge with snow on "
                         "top, seen from below: only the arch, nothing under it"),
    "wall_uscita_closed": (CASTELLO_PIXEL, "the great door of an old castle: two heavy dark wooden "
                           "leaves with iron studs, closed, between carved stone jambs"),
    "wall_uscita_open": (CASTELLO_PIXEL, "the great door of an old castle wide open between carved "
                         "stone jambs, the two heavy wooden leaves swung inside, darkness beyond"),
    "wall_uscita_up": (CASTELLO_PIXEL, "the carved stone arch above the great door of an old castle, "
                       "with the dark top of the wall above it: only the arch, nothing under it"),
}


def prompt_porta(nome: str) -> str:
    return ("Pixel art wall piece for a dark top-down adventure game in three-quarter view, in a snowy castle garden "
            "at night: " + PORTE[nome][1] + ". Redraw this exact piece as higher-resolution pixel art: VERY FINE "
            "pixel art, drawn exactly as if this piece were 1.5 times as many pixels as the original, then scaled "
            "up. Keep EXACTLY the same silhouette, layout, colors and palette, the same position and size in the "
            "image; do not redesign anything, only refine it with the extra pixels. No outline, no gradients, no "
            "dithering, no anti-aliasing, no blur, no text, fully transparent background where the original is "
            "transparent.")


# Il frame a metà della chiusura del cancello: dalle grezze scelte del cancello aperto e chiuso (stessa tela, stessa
# scala), così resta lo stesso disegno.
def grezza_scelta(id_asset: str, nome: str):
    return lambda: Image.open(GREZZE / id_asset / nome).convert("RGBA")


CANCELLO_A_META = ("Pixel art wall piece for a dark top-down adventure game in three-quarter view: an arch of trimmed "
                   "boxwood hedge with snow on top and its black wrought-iron garden gate. The first image shows the "
                   "gate wide open, the second the same gate closed. Draw the SAME piece in between: the two gate "
                   "leaves half closed, swinging shut. Everything else (hedge arch, snow, colors, size, position in "
                   "the image, pixel size) exactly as in the two images. No outline, no gradients, no dithering, no "
                   "anti-aliasing, no blur, no text, fully transparent background.")


# Il cancello che si chiude, in una striscia sola: disegnati insieme, i fotogrammi restano lo stesso cancello (chiesti
# uno per volta il modello ne disegnava ogni volta uno diverso).
def striscia_cancello() -> Image.Image:
    tela = Image.new("RGBA", (1536, 1024))
    for i, nome in enumerate(("porta-wall_ingresso_open/20261201-223354-2.png",
                              "porta-wall_ingresso_closed/20261201-223354-2.png")):
        g = Image.open(GREZZE / nome).convert("RGBA").resize((512, 512), Image.NEAREST)
        tela.paste(g, (0 if i == 0 else 1024, 256))
    return tela


CANCELLO_CHE_SI_CHIUDE = ("Pixel art animation strip for a dark top-down adventure game in three-quarter view: the "
                          "same piece three times in one row, left to right. It is an arch of trimmed boxwood hedge "
                          "with snow on top and a black wrought-iron garden gate. Left: the gate wide open (as in the "
                          "image). Middle: the SAME gate with its two leaves half closed, swinging shut, each leaf "
                          "seen at an angle so it looks narrower. Right: the SAME gate closed (as in the image). The "
                          "hedge arch, the snow, the colors, the size and the pixel size are identical in all three; "
                          "only the gate leaves move. Nothing behind the gate: transparent. No outline, no "
                          "gradients, no dithering, no anti-aliasing, no blur, no text, fully transparent background.")

# Lanterna del portone d'uscita: appesa sopra il portone a un braccio di ferro, più piccola della lucina su palo
# perché le due non si confondano. Si disegna accesa; quella al minimo la ricava pulisci-immagini.py.
LANTERNA_PORTONE = ("Pixel art game object for a dark top-down adventure game in three-quarter view: a small old iron "
                    "wall lantern hanging from a short curled wrought-iron bracket, the kind fixed above a castle "
                    "door, with a cap of snow on its little roof. Inside the glass burns one candle with a warm "
                    "orange-yellow flame that makes the glass glow. Same style, palette and level of detail as the "
                    "reference images. The whole lantern with its bracket is small in the image, only about a "
                    "QUARTER of the image height, centered, with empty space all around. Chunky pixel art: every "
                    "pixel a perfect square of one flat color, about 10 image pixels wide. No outline, no gradients, "
                    "no dithering, no anti-aliasing, no blur, no text, no wall, no shadow, no light halo outside the "
                    "glass, fully transparent background.")


# Lucina del giardino: una lanterna su palo, alta quanto Mark. Riferimenti per stile e palette: un pezzo di facciata
# e uno di siepe già rifatti, così la lanterna appartiene allo stesso giardino.
# Massa del giardino: il vuoto attorno alle stanze, cioè la cima delle siepi vista dall'alto. Si disegna più grande
# di una cella (128 pixel) perché pulisci-immagini.py ne ricavi una cella che si ripete senza giunture. Ciuffi di neve
# piccoli e sparsi: le chiazze grandi della prima prova si vedevano ripetute a griglia.
MASSA = ("Pixel art texture for a dark top-down adventure game, seen from straight above: the flat top of a dense "
         "trimmed boxwood hedge in a snowy castle garden at night, as if looking down on the top of the hedge walls of "
         "the first image. Thick clumps of small dark green leaves, with many small scattered tufts of snow caught "
         "between the leaves (each tuft small, none wider than a tenth of the image, spread evenly, no big drifts), "
         "with the same snow colors as the second image. The texture fills the whole image edge to edge, evenly, with "
         "no border, no horizon, no center of interest, so it can be repeated as a seamless tile. VERY FINE pixel "
         "art, drawn exactly as if the whole image were only 128 pixels wide and 128 pixels tall, then scaled up: "
         "every pixel is a perfect square of one flat color 8 image pixels wide. Same colors and palette as the "
         "reference images. No outline, no gradients, no dithering, no anti-aliasing, no blur, no text.")


# Massa dietro la facciata del castello: la cima delle mura vista dall'alto, camminamento innevato con i merli sul
# bordo basso, quello che sta sopra la facciata. Si ripete solo in orizzontale (la massa è spessa una cella). Il
# pavimento fa da riferimento solo per i colori della neve: senza dirlo, il modello ne copia le chiazze grandi.
MASSA_MURA = ("Pixel art texture for a dark top-down adventure game in three-quarter view, seen from above: the top "
              "of a thick castle curtain wall in a snowy garden at night, made of the same grey stone blocks as the "
              "castle wall in the first image. Most of the image is the stone walkway on top of the wall: big worn "
              "flagstones with a thin layer of snow in the joints and many small scattered tufts of snow (each tuft "
              "small, none wider than a tenth of the image, no big drifts), the snow colors of the second image. Along the whole BOTTOM "
              "edge of the image runs a continuous row of stone merlons (battlements) seen from above and slightly "
              "from the front, evenly spaced, each merlon with a little snow on top; the row touches the bottom edge. "
              "The texture runs evenly from the left edge to the right edge, with no border on the sides, so it can "
              "be repeated horizontally as a seamless band. VERY FINE pixel art, drawn exactly as if the whole image "
              "were only 128 pixels wide and 128 pixels tall, then scaled up: every pixel is a perfect square of one "
              "flat color 8 image pixels wide. Same colors and palette as the reference images. No outline, no "
              "gradients, no dithering, no anti-aliasing, no blur, no text.")


MAGENTA = (255, 0, 255, 255)  # il colore che il modello usa per «qui si vede oltre»: lo toglie pulisci-immagini.py


def rifatto(nome: str, sfondo: tuple[int, int, int, int] = (0, 0, 0, 0), cartella: Path = QUI.parent / "grafica" / "fine"):
    def f() -> Image.Image:
        pezzo = Image.open(cartella / f"{nome}.png").convert("RGBA")
        tela = Image.new("RGBA", (1024, 1024), sfondo)
        tela.paste(pezzo.resize((pezzo.width * 12, pezzo.height * 12), Image.NEAREST), (80, 80))
        return tela
    return f


LANTERNA = ("Pixel art game object for a dark top-down adventure game in three-quarter top-down view: a single garden "
            "lantern on a slender black wrought-iron post, standing alone in the middle of the image, in a snowy castle "
            "garden at night. The lantern head is a small square cage of black iron with four glass panes and a "
            "pointed little roof with a cap of snow; inside it burns one candle with a warm orange-yellow flame that "
            "makes the glass glow. The post has a small square foot plate at the bottom. The lantern head is big compared "
            "to the post: it takes the top third of the height. The whole lantern is small in the image, only about "
            "HALF of the image height, centered, with empty space all around. Chunky pixel art: every pixel a "
            "perfect square of one flat color, about 10 image pixels wide. Same style, palette, light and level of detail as the "
            "reference images (stone and hedge of the same garden). No outline, no gradients, no dithering, no "
            "anti-aliasing, no blur, no text, no ground, no shadow, no light halo outside the glass, fully "
            "transparent background.")


# Lo Zombie da 32 pixel, primo frame della camminata nelle tre viste (da fermo il gioco mostra quello).
ZOMBIE_ORIGINALE = RIFERIMENTI / "zombie-originale"


def pose_zombie() -> Image.Image:
    """Lo Zombie di oggi di fronte, di lato e di schiena, ingrandito ×21 su una tela 1536×1024: il modello
    disegna la figura alta quanto il riferimento con pixel di 10-11 pixel d'immagine, quindi esce alto circa 64
    suoi pixel, la misura scelta (più alto di Mark, che ne ha 56)."""
    tela = Image.new("RGBA", (1536, 1024))
    for i, d in enumerate(("front", "side", "back")):
        fig = ingrandito(f"zombie_{d}_walking_1", 21, ZOMBIE_ORIGINALE)
        fig = fig.crop(fig.getchannel("A").getbbox())
        tela.alpha_composite(fig, (i * 512 + (512 - fig.width) // 2, (1024 - fig.height) // 2))
    return tela


ZOMBIE_SCHEDA = (
    "Pixel art game sprite sheet, 16-bit era style, for a dark top-down adventure set in an old castle at night. "
    "Redraw these exact three sprites of the same zombie (facing the viewer, facing right, seen from behind) as "
    "higher-resolution pixel art, drawn exactly as if each figure were 64 pixels tall, then scaled up: every pixel "
    "is a perfect square of one flat color, and each figure stays exactly as tall and as wide as in the image. "
    "Keep EXACTLY the same character design, the same pose, the same proportions, the same colors and palette: "
    "teal-green skin, red stitched scars across the bald head and face, glowing yellow eyes, open mouth, torn dark "
    "brown rags, arms reaching forward. Do not redesign anything and do not add new elements: only refine the "
    "drawing with the extra pixels (face, scars, folds of the rags, fingers, highlights). Standing still with both "
    "feet on the ground. NO black outline: edges are a darker shade of each area's own color. Flat shading with 3 "
    "tones per material, no gradients, no dithering, no anti-aliasing, no blur, no text, no ground shadow, fully "
    "transparent background. "
)

def zombie_scelto(n: int):
    """Una variante pulita del primo frame dello Zombie, ingrandita ×11 (alta circa 700 pixel d'immagine)."""
    def f() -> Image.Image:
        tela = Image.new("RGBA", (1536, 1024))
        for i, d in enumerate(("front", "side", "back")):
            fig = Image.open(GREZZE / "zombie-scheda" / f"pulita-{n}" / f"{d}.png").convert("RGBA")
            fig = fig.resize((fig.width * 11, fig.height * 11), Image.NEAREST)
            fig = fig.crop(fig.getchannel("A").getbbox())
            tela.alpha_composite(fig, (i * 512 + (512 - fig.width) // 2, (1024 - fig.height) // 2))
        return tela
    return f


def mark_scheda() -> Image.Image:
    """Le tre viste di Mark rifatto, ingrandite ×11, per i vestiti."""
    tela = Image.new("RGBA", (1536, 1024))
    for i, d in enumerate(("front", "side", "back")):
        fig = Image.open(RIFERIMENTI / "mark-scheda" / f"{d}.png").convert("RGBA")
        fig = fig.resize((fig.width * 11, fig.height * 11), Image.NEAREST)
        fig = fig.crop(fig.getchannel("A").getbbox())
        tela.alpha_composite(fig, (i * 512 + (512 - fig.width) // 2, (1024 - fig.height) // 2))
    return tela


# Nel giardino cresciuto Mark getta la candela e cammina a mani vuote: la scheda è quella approvata, cambia solo il braccio.
MARK_SENZA_CANDELA = (
    "Pixel art game sprite sheet, 16-bit era style. Draw the SAME three sprites of the same boy (facing the viewer, facing right, seen "
    "from behind), changing ONE thing only: he no longer holds a candle. Remove the candle, its flame and its smoke completely. The arm "
    "that held it up now hangs relaxed at his side, a mirror of his other arm, with an empty open hand level with the other hand. "
    "Without the candle light, the yellow rim light on that side of the hair, collar and jacket becomes the normal color of the same "
    "material. In the side view he stands still with both feet flat on the ground, both arms down along the body. Everything else stays "
    "EXACTLY the same: same face, same eyes, same hair shape, same dark green jacket, same navy sleeves and trousers, same red-brown boots, "
    "same proportions, same height, same pixel size, same position of each figure in the image. Do not redesign anything. No candle, no "
    "flame, no smoke, no object in his hands, no gradients, no dithering, no anti-aliasing, no blur, no text, no ground shadow, fully "
    "transparent background. "
)

# Lo Zombie è uno dei bambini mandati giù prima di Mark: porta i resti dei suoi stessi vestiti.
ZOMBIE_VESTITO = (
    "Pixel art game sprite sheet, 16-bit era style. Redraw the same three sprites of the zombie in the first image "
    "(facing the viewer, facing right, seen from behind), keeping EXACTLY his body, pose, proportions, size, "
    "teal-green skin, red stitched scars, glowing yellow eyes and open mouth, and the same pixel size. Change only "
    "his clothes: he wears what is left of the very same outfit as the boy in the second image, as if he had been "
    "sent down here long ago like that boy and never came back: the same bright green hooded jacket with chest "
    "pockets, now torn, ripped at the sleeves and hem, faded and stained with dirt, hanging in shreds; the same "
    "navy-blue trousers, torn at the knees; the same red-brown boots, worn out and split. The jacket must be "
    "clearly recognizable as the boy's jacket. No candle. NO black outline: edges are a darker shade of each "
    "area's own color. Flat shading with 3 tones per material, no gradients, no dithering, no anti-aliasing, no "
    "blur, no text, no ground shadow, fully transparent background. "
)

# Lo Scheletro da 32 pixel, primo frame della camminata nelle tre viste.
SCHELETRO_ORIGINALE = RIFERIMENTI / "scheletro-originale"


def pose_scheletro() -> Image.Image:
    """Come pose_zombie: ingrandito ×21, esce alto circa 64 pixel del modello."""
    tela = Image.new("RGBA", (1536, 1024))
    for i, d in enumerate(("front", "side", "back")):
        fig = ingrandito(f"skeleton_{d}_walking_1", 21, SCHELETRO_ORIGINALE)
        fig = fig.crop(fig.getchannel("A").getbbox())
        tela.alpha_composite(fig, (i * 512 + (512 - fig.width) // 2, (1024 - fig.height) // 2))
    return tela


# Lo Scheletro è uno dei bambini scesi molto prima di Mark: ne restano le ossa, pochi brandelli della stessa
# giacca e la sua candela, con la fiamma viola dell'originale.
SCHELETRO_SCHEDA = (
    "Pixel art game sprite sheet, 16-bit era style, for a dark top-down adventure set in an old castle at night. "
    "Redraw these exact three sprites of the same skeleton in the first image (facing the viewer, facing right, "
    "seen from behind) as higher-resolution pixel art, drawn exactly as if each figure were 64 pixels tall, then "
    "scaled up: every pixel is a perfect square of one flat color, and each figure stays exactly as tall and as "
    "wide as in the first image. Keep EXACTLY the same skeleton: the same bones, skull, glowing purple eye "
    "sockets, pose, proportions and bone colors, only refined with the extra pixels. Two changes only, because he "
    "is one of the boys sent down here long, long ago like the boy in the second image: a few faded, rotten "
    "shreds of that boy's same green hooded jacket still hang from his shoulders and ribs (just rags, most of the "
    "bones stay visible), and the purple flame he holds is now the flame of a short melted candle stub, like the "
    "boy's candle, held in the same hand, still burning with the same purple flame. NO black outline: edges are a "
    "darker shade of each area's own color. Flat shading with 3 tones per material, no gradients, no dithering, "
    "no anti-aliasing, no blur, no text, no ground shadow, fully transparent background. "
)

# Il Taurus da 32 pixel. È più grosso degli altri (circa 80 pixel di fronte) e di lato è lungo: le prove del concetto
# si fanno sulla sola vista di fronte, ingrandita ×27 (alta circa 840 pixel d'immagine, circa 80 del modello).
TAURUS_ORIGINALE = RIFERIMENTI / "taurus-originale"


def taurus_fronte() -> Image.Image:
    tela = Image.new("RGBA", (1024, 1024))
    fig = ingrandito("taurus_front_walking_1", 27, TAURUS_ORIGINALE)
    fig = fig.crop(fig.getchannel("A").getbbox())
    tela.alpha_composite(fig, ((1024 - fig.width) // 2, (1024 - fig.height) // 2))
    return tela


def mark_fronte() -> Image.Image:
    tela = Image.new("RGBA", (1024, 1024))
    fig = Image.open(RIFERIMENTI / "mark-scheda" / "front.png").convert("RGBA")
    fig = fig.resize((fig.width * 14, fig.height * 14), Image.NEAREST)
    fig = fig.crop(fig.getchannel("A").getbbox())
    tela.alpha_composite(fig, ((1024 - fig.width) // 2, (1024 - fig.height) // 2))
    return tela


# I Taurus sono ragazzi scesi come Mark che la rabbia ha trasformato in bestie, per superare la prova; non
# torneranno più come prima. Due modi di farlo vedere, da provare.
TAURUS_BASE = (
    "Pixel art game sprite, 16-bit era style, for a dark top-down adventure set in an old castle at night. Redraw "
    "this exact sprite of the same bull monster in the first image (facing the viewer, three-quarter top-down view) "
    "as higher-resolution pixel art, drawn exactly as if the figure were 80 pixels tall, then scaled up: every "
    "pixel is a perfect square of one flat color, and the figure stays exactly as tall and as wide as in the first "
    "image. Keep EXACTLY the same bull: dark purple-grey hide, white horns, glowing red eyes, same pose and "
    "proportions. He was once a boy like the one in the second image, sent down here, who turned into this beast "
    "out of rage and will never be the same again. "
)
TAURUS_FINE = (
    " NO black outline: edges are a darker shade of each area's own color. Flat shading with 3 tones per material, "
    "no gradients, no dithering, no anti-aliasing, no blur, no text, no ground shadow, fully transparent background. "
)
TAURUS_CONCETTI = {
    "a": "Show it with the boy's clothes: he still wears the boy's same green hooded jacket, burst open at the seams "
         "across his swollen shoulders and back, the sleeves ripped into shreds around his front legs, as if the "
         "boy's body had grown into the beast inside his clothes.",
    "b": "Show it with traces of the boy left on the beast: a tuft of the boy's same messy chestnut-brown hair "
         "between the horns, the boy's red-brown boots split open on the hind hooves, and a few scraps of the "
         "green jacket caught on the hide.",
}

def taurus_vista(d: str):
    """La vista `d` del Taurus di oggi, ingrandita ×27, da sola su una tela 1024×1024 (di lato è troppo lungo per
    stare in fila con le altre due)."""
    def f() -> Image.Image:
        tela = Image.new("RGBA", (1024, 1024))
        fig = ingrandito(f"taurus_{d}_walking_1", 27, TAURUS_ORIGINALE)
        fig = fig.crop(fig.getchannel("A").getbbox())
        tela.alpha_composite(fig, ((1024 - fig.width) // 2, (1024 - fig.height) // 2))
        return tela
    return f


def taurus_scelto() -> Image.Image:
    """La prova A1 scelta da Francesco: il design di riferimento per le tre viste."""
    return Image.open(RIFERIMENTI / "taurus-a1.png").convert("RGBA")


# Le tre viste del Taurus col design A1. Il bordo del cappuccio sulla fronte («sulla testa viene un verde
# strano») non deve esserci: il cappuccio strappato pende dietro il collo.
TAURUS_VISTA = (
    "Pixel art game sprite, 16-bit era style. Draw the same bull monster as in the first image, with EXACTLY the "
    "same design, colors, hide, horns, red eyes, size of pixels and the same torn green jacket burst open on his "
    "shoulders and back, {vista}. Keep the pose and the proportions of the second image. The torn hood of the "
    "jacket hangs behind his neck: no green and no jacket collar on his head or across his forehead. Drawn exactly "
    "as if the figure were {alto} pixels tall, then scaled up: every pixel is a perfect square of one flat color, "
    "the figure as big as in the second image."
) + TAURUS_FINE
TAURUS_VISTE = {"front": "facing the viewer, three-quarter top-down view", "side": "seen from the side, facing right",
                "back": "seen from behind, three-quarter top-down view"}

# Il Goblin da 32 pixel, primo frame della camminata nelle tre viste. Più piccolo di Mark: 48 pixel.
GOBLIN_ORIGINALE = RIFERIMENTI / "goblin-originale"


def pose_goblin() -> Image.Image:
    """Come pose_zombie, ma ingrandito ×16: esce alto circa 48 pixel del modello."""
    tela = Image.new("RGBA", (1536, 1024))
    for i, d in enumerate(("front", "side", "back")):
        fig = ingrandito(f"goblin_{d}_walking_1", 16, GOBLIN_ORIGINALE)
        fig = fig.crop(fig.getchannel("A").getbbox())
        tela.alpha_composite(fig, (i * 512 + (512 - fig.width) // 2, (1024 - fig.height) // 2))
    return tela


# Il Goblin è l'avidità di luce: un bambino sceso come Mark che ha bruciato tutte le sue candele e da allora dà la
# caccia a quelle degli altri. Due modi di farlo vedere, da provare.
GOBLIN_BASE = (
    "Pixel art game sprite sheet, 16-bit era style, for a dark top-down adventure set in an old castle at night. "
    "Redraw these exact three sprites of the same goblin in the first image (facing the viewer, facing right, seen "
    "from behind) as higher-resolution pixel art, drawn exactly as if each figure were 48 pixels tall, then scaled "
    "up: every pixel is a perfect square of one flat color, and each figure stays exactly as tall and as wide as in "
    "the first image. Keep EXACTLY the same goblin: green skin, big pointed ears with purple insides, purple eyes, "
    "the same pose, proportions and the club in the other hand, only refined with the extra pixels. He was once a "
    "boy like the one in the second image, sent down here, who burned all his candles and since then hunts the "
    "candles of others, greedy for light. "
)
GOBLIN_CONCETTI = {
    "a": "Show it with the boy's clothes: he wears what is left of the boy's same green hooded jacket, torn and too "
         "big for him, its pockets stuffed with stolen melted candle stubs, white wax dripped and caked all over "
         "it; the glowing thing he holds is now a stolen lit candle stub with the same yellow-green flame.",
    "b": "Show it with stolen candles: a belt and a strap across his chest full of stolen melted candle stubs, a "
         "torn scrap of the boy's same green hood on his head between the ears, wax drips on his skin; the glowing "
         "thing he holds is now a stolen lit candle stub with the same yellow-green flame.",
}

# Il Ghost da 32 pixel (una palla verde menta con gli occhi magenta), primo frame del volo nelle tre viste: dà
# solo i colori. La misura e le pose le dà Mark rifatto (56), perché il Ghost nuovo è un bambino come lui.
GHOST_ORIGINALE = RIFERIMENTI / "ghost-originale"


def colori_ghost() -> Image.Image:
    tela = Image.new("RGBA", (1536, 1024))
    for i, d in enumerate(("front", "side", "back")):
        fig = ingrandito(f"ghost_{d}_walking_1", 12, GHOST_ORIGINALE)
        fig = fig.crop(fig.getchannel("A").getbbox())
        tela.alpha_composite(fig, (i * 512 + (512 - fig.width) // 2, (1024 - fig.height) // 2))
    return tela


# Il Ghost è la paura: un bambino sceso come Mark che si è nascosto immobile al buio così a lungo da diventare
# aria; ora attacca chi si muove, come lui non osava fare. Due modi di farlo vedere, da provare.
GHOST_BASE = (
    "Pixel art game sprite sheet, 16-bit era style, for a dark top-down adventure set in an old castle at night. "
    "Draw three sprites of the same ghost, in the same layout, size and pixel size as the boy in the first image: "
    "facing the viewer, facing right, seen from behind. Drawn exactly as if each figure were 56 pixels tall, then "
    "scaled up: every pixel is a perfect square of one flat color, and each figure is as tall as the boy in the "
    "first image. The ghost was once a boy like him, sent down here, who hid motionless in the dark for so long "
    "that he turned into air. He floats a little above the ground: no feet, the lower body fades into a few "
    "ragged wisps. Use the colors of the second image: pale glowing mint green with darker green shades, and "
    "bright magenta eyes. Drawn with opaque pixels, no transparency effects. "
)
GHOST_CONCETTI = {
    "a": "Show it with the boy's clothes: the boy's same hooded jacket has become a long faded mint-green sheet "
         "draped over the ghost, the hood pulled low over the face so that only two glowing magenta eyes show in "
         "the dark under the hood; the sleeves hang empty and ragged, no hands visible.",
    "b": "Show the boy himself made of pale mint-green mist: the same messy hair, the outline of the same hooded "
         "jacket with its pockets, his arms wrapped tight around himself as if still hiding and afraid, glowing "
         "magenta eyes wide open; below the waist the body thins into wisps.",
}

# Ambientazione 2, il cortile del castello (scheda in docs/AMBIENTAZIONI.md): ancora all'aperto e nella neve, ma di
# pietra. Gli id hanno il prefisso «a2-», così le grezze non finiscono nelle cartelle del giardino.
def castello_pixel(nome: str):
    """Un pezzo della facciata di pietra di prima, ingrandito su una tela 1024: dà pietra e palette."""
    return siepe_di_oggi(nome, FACCIATA_OGGI)


# Lastre regolari di piazza al posto dei ciottoli (03/12/2026): i ciottoli irregolari si leggevano come sassi nella
# neve. Scelte da Francesco fra queste e le file sfalsate di lastre rettangolari: le quasi quadrate in griglia.
A2_LASTRE = (
    "Pixel art floor tile for a dark top-down adventure game, seen from straight above: the paving of an old castle "
    "square, swept clear of snow, at night. {disposizione} Cut grey stone with the colors of the castle wall in the "
    "first image: each slab flat, worn smooth, slightly different in tone from its neighbours, with a few fine cracks, "
    "chipped corners and small stains; thin dark joints filled with grit and frost, a few crumbs of snow in them. "
    "The joints are straight but hand-laid, not a perfect machine grid. The tile fills the whole image edge to edge "
    "evenly, with no border and no center of interest, and repeats seamlessly with itself: every joint that leaves "
    "one edge comes back at the same place on the opposite edge. VERY FINE pixel art, drawn exactly as if the whole "
    "image were only 72 pixels wide and 72 pixels tall, then scaled up: every single pixel is a perfect square of one "
    "flat color about 14 image pixels wide. No outline, no gradients, no dithering, no anti-aliasing, no blur, no text."
)
A2_DISPOSIZIONI = {
    "quadre": "Large almost-square slabs laid in a regular grid: exactly three slabs across and three down the tile, "
              "a few of them split in two by an old crack.",
}


# Ambientazione 3, il corridoio dei passi (scheda in docs/AMBIENTAZIONI.md): il primo interno, subito dopo il portone
# del cortile, quindi l'atrio di un castello ricco: marmo lucido, non pietra di servizio. Il solo percorso è il solco
# scavato da generazioni di passi, opaco e consumato in mezzo al lucido. Prefisso «a3-». Niente neve.
# Il marmo si genera come materiale, una lastra sola che riempie l'immagine; lastre, fughe e varianti le compone
# `pulisci-immagini.py marmo`, così le fughe combaciano fra le celle. Niente riflessi disegnati: il lucido lo fa la
# specular del pavimento attorno a ogni luce, mentre un riflesso dipinto si ripete uguale in ogni cella e non segue la
# candela (17/12/2026).
A3_MARMO = (
    "Pixel art texture for a dark top-down adventure game, seen from straight above: one single large slab of {marmo}, "
    "polished, filling the whole image edge to edge, with no joints, no border, no frame. Evenly and softly lit with "
    "NO reflections, NO highlights, NO shine spots, NO light gradient: the game adds the light itself. Natural marble "
    "veins of different thickness crossing the slab in irregular directions, a few small darker spots and clouds of "
    "tone, as in real marble. Subtle and calm: the slab is a floor, not a centerpiece. VERY FINE pixel art, drawn "
    "exactly as if the whole image were only 72 pixels wide and 72 pixels tall, then scaled up: every single pixel is "
    "a perfect square of one flat color about 14 image pixels wide. No outline, no gradients, no dithering, no "
    "anti-aliasing, no blur, no text."
)
A3_MARMI = {
    "crema": "warm cream-white marble with soft grey and faint gold veins",
    "vino": "deep wine-red marble, almost oxblood, with thin pale pink and dark veins",
}

# Il solco dell'atrio non si genera: due prove (17/12/2026), una con la sagoma grigia e una con la maschera a parte, davano
# una fascia velata col contorno netto o quadrati interi schiariti a sfumature, senza seguire la forma. È usura del marmo
# vero, a codice: `pulisci-immagini.py solco`.


# Il sentiero del cortile: il lastricato spalato, coi bordi di neve ammucchiata dalla pala. Dal 03/12/2026 lastre
# quasi quadrate in griglia (la variante B2 di a2-lastricato-quadre) al posto dei ciottoli irregolari, che si leggevano
# come sassi nella neve, e largo due terzi di cella invece di uno: una piazza spalata, non una striscia.
A2_SENTIERO = (
    "a wide path of old grey stone paving swept clear of snow through a snowy castle square, made of the large "
    "almost-square flagstones of the reference paving laid in a regular grid, exactly two slabs across the width of "
    "the path, damp and darker near its edges, with the shoveled snow banked up in soft low ridges along both sides, "
    "so the path blends naturally into the snow. The shoveling was uneven: here and there on the slabs lie clearly "
    "visible irregular patches of leftover trampled snow, each about as big as half a slab, some touching the snowy "
    "edges and some alone in the middle, and the snowy edges bulge in and out a little"
)
A2_LARGHEZZA_SENTIERO = 2 / 3
A2_LASTRE_SCELTE = "20261203-093246-2.png"  # a2-lastricato-quadre, la B2


# Gruppi di celle del sentiero del cortile, generati insieme in un'immagine 2×2 che si ripete su sé stessa: generate una per
# una, le forme avevano bordi diversi dove si toccano, e con le lastre regolari le tacche si vedevano a ogni cella
# (03/12/2026). Ogni gruppo è chiuso: ogni braccio arriva a un altro braccio, anche oltre il bordo dell'immagine.
A2_GRUPPI_SENTIERO = {"croce": [["NESO", "EO"], ["NS", "0"]],
                      "curve": [["S", "S"], ["NE", "NO"]],
                      "fine": [["S", "0"], ["N", "0"]]}
# Le varianti dei rettilinei vengono da altri gruppi «croce»: un gruppo di soli rettilinei (2×2 tutti EO o tutti NS) il
# modello lo disegnava come un sentiero solo, largo o girato (03/12/2026).


def sagoma_gruppo(gruppo: str) -> Image.Image:
    """La neve del cortile su 2×2 celle da 512 con le forme del gruppo in grigio piatto, larghe A2_LARGHEZZA_SENTIERO."""
    from PIL import ImageDraw
    cella = Image.open(QUI.parent / "grafica/fine/Grounds/ambientazione2/Pavimento/pavimento_1.png").convert("RGBA")
    tela = Image.new("RGBA", (1024, 1024))
    for gx in range(2):
        for gy in range(2):
            tela.paste(cella.resize((512, 512), Image.NEAREST), (gx * 512, gy * 512))
    d, g = ImageDraw.Draw(tela), (122, 112, 100, 255)
    for gy, riga in enumerate(A2_GRUPPI_SENTIERO[gruppo]):
        for gx, maschera in enumerate(riga):
            if maschera == "0":
                continue
            ox, oy, c = gx * 512, gy * 512, 256
            a, b = round(c - c * A2_LARGHEZZA_SENTIERO), round(c + c * A2_LARGHEZZA_SENTIERO)
            d.rectangle((ox + a, oy + a, ox + b, oy + b), fill=g)
            if "N" in maschera: d.rectangle((ox + a, oy, ox + b, oy + c), fill=g)
            if "S" in maschera: d.rectangle((ox + a, oy + c, ox + b, oy + 511), fill=g)
            if "O" in maschera: d.rectangle((ox, oy + a, ox + c, oy + b), fill=g)
            if "E" in maschera: d.rectangle((ox + c, oy + a, ox + 511, oy + b), fill=g)
    return tela


def prompt_gruppo_sentiero() -> str:
    return ("Pixel art floor for a dark top-down adventure game, seen from straight above: four floor tiles in a 2 by 2 "
            "grid, drawn as ONE continuous picture that repeats seamlessly with itself (what leaves the right edge comes "
            "back on the left edge, what leaves the bottom edge comes back on the top edge). It shows " + A2_SENTIERO +
            ". The first image is only a layout guide: draw the path exactly where its flat grey shape is, with "
            "irregular soft snowy edges that stay close to the grey shape, never far outside it and nowhere else; "
            "where the grey shape is cut by the image edge, the path continues on the opposite edge. The snow must be "
            "exactly the snow of the first image: same colors, same soft blue shadow marks. The second image is the "
            "stone paving to use: same flagstones, same colors, same size of the slabs relative to the grey shape (two "
            "slabs across the path). The third image shows the style of the snowy edges and of the leftover patches. "
            "VERY FINE pixel art, drawn exactly as if the whole image were only 144 pixels wide and 144 pixels tall, then "
            "scaled up: every single pixel is a perfect square of one flat color about 7 image pixels wide. No outline, "
            "no gradients, no dithering, no anti-aliasing, no blur, no text, the picture fills the whole image.")


def neve_cortile() -> Image.Image:
    """La neve del cortile su tutta la tela, come `neve_scelta`: con un margine vuoto la sagoma del sentiero ne usciva."""
    cella = Image.open(QUI.parent / "grafica/fine/Grounds/ambientazione2/Pavimento/pavimento_1.png").convert("RGBA")
    return cella.resize((1024, 1024), Image.NEAREST)


# Muri e pilastri del cortile: le sagome dei pezzi di siepe del giardino (stesse misure, così combaciano come quelli)
# ridisegnate in pietra, con la pietra della facciata del castello già fatta come riferimento. La neve sta in cima e si
# ammucchia ai piedi: sono i cumuli contro i muri, che nel pavimento ripetuto si moltiplicherebbero.
def prompt_muro_cortile(nome: str) -> str:
    largo = SIEPE_PEZZI[nome]
    cosa = ("a vertical piece of courtyard wall seen from the side" if "vertical" in nome else
            "a short square stone pillar" if "pillar" in nome else "a horizontal piece of courtyard wall")
    return ("Pixel art wall piece for a dark top-down adventure game in three-quarter view: " + cosa + " in the snowy "
            "courtyard of an old castle at night, built of big grey stone blocks like the castle wall in the second "
            "image, with a thick cap of snow on top and a soft drift of snow piled against its foot. The first image "
            "is only the shape to keep: draw the stone piece with EXACTLY the same silhouette, size and position in "
            "the image, the snow cap where its top is. Take the stone, the mortar, the snow colors and the pixel style "
            "from the second image. Rich detail: chipped blocks, frost in the joints, a few icicles. VERY FINE pixel "
            f"art, drawn exactly as if this piece were only {largo} pixels wide and 72 pixels tall, then scaled up. "
            "Where the piece touches its left and right edges the stone courses must stay at the same height, so "
            "pieces join side by side. No outline, no gradients, no dithering, no anti-aliasing, no blur, no text, "
            "fully transparent background where the first image is transparent.")


# Massa del cortile: la cima dei muri di pietra vista dall'alto, sotto la neve (come MASSA per le siepi del giardino).
A2_MASSA = ("Pixel art texture for a dark top-down adventure game, seen from straight above: the flat top of thick grey "
            "stone courtyard walls of an old castle at night, as if looking down on the top of the walls of the first "
            "image, almost all covered by a layer of snow: here and there the edges of the big capstones and a dark "
            "joint show through, with many small scattered tufts and soft hollows in the snow (each small, none wider "
            "than a tenth of the image, spread evenly, no big drifts), with the same snow colors as the second image. "
            "The texture fills the whole image edge to edge, evenly, with no border, no horizon, no center of "
            "interest, so it can be repeated as a seamless tile. VERY FINE pixel art, drawn exactly as if the whole "
            "image were only 128 pixels wide and 128 pixels tall, then scaled up: every pixel is a perfect square of "
            "one flat color 8 image pixels wide. Same colors and palette as the reference images. No outline, no "
            "gradients, no dithering, no anti-aliasing, no blur, no text.")


# I muri speciali nuovi della facciata del cortile (scheda: 2 maschera col gancio vuoto, 3 stemma), sulla stessa pietra
# della facciata già fatta: il primo riferimento è il pezzo di pietra semplice di prima (sagoma e corsi), il secondo
# lo stesso pezzo già rifatto (stile e colori), impaginato come il primo: incollato più piccolo al centro, il modello
# seguiva lui e il pezzo usciva più stretto del muro.
A2_FACCIATA = {
    # Primo giro: maschera piccola, «la faccia la farei un po' più grossa» (Francesco, 02/12/2026).
    "wall_special_2": "a BIG mask of a grown man's face hung on the wall, about half as tall as the whole piece and "
                      "clearly readable from afar: pale painted wood, a thick dark moustache, a hard square jaw, stern "
                      "empty eye holes; just under it an empty iron hook sticking out of the stone, where a child's "
                      "face would hang",
    # Primo giro: stemma scolpito con elmo e leone, grigio su grigio, «assolutamente illeggibile» a questa grana.
    # Deciso con Francesco (02/12/2026): scudo rosso sangue con due baffi d'oro, sarcastico, lega con le maschere.
    "wall_special_3": "the family coat of arms: a BIG heraldic shield fixed on the wall, filling most of the piece, its "
                      "field painted blood red, and on it a single huge golden handlebar moustache, bold and simple, "
                      "shiny gold with a few highlights. Flat simple shapes readable from far away, no small details, "
                      "no helmet, no crown, no animals, no letters",
}


def prompt_facciata_cortile(nome: str) -> str:
    return ("Pixel art wall piece for a dark top-down adventure game in three-quarter view: a piece of the stone "
            "facade of an old castle, seen from the snowy courtyard at night, with " + A2_FACCIATA[nome] + ", in the "
            "middle of the piece. Keep EXACTLY the layout of the first image: the same stone courses and their "
            "height, the same dark band on top, the same snow at the foot, the same position and size in the image; "
            "draw it in the style, colors and pixel size of the second image, which is the same piece already "
            "redrawn. VERY FINE pixel art, drawn exactly as if this piece were only 72 pixels wide and 72 pixels "
            "tall, then scaled up. Where the piece touches its left and right edges the stone courses must stay at "
            "the same height, so pieces join side by side. No outline, no gradients, no dithering, no anti-aliasing, "
            "no blur, no text, fully transparent background where the first image is transparent.")


# Il cancello fra giardino e cortile (deciso con Francesco il 02/12/2026): un solo cancello di ferro battuto fra due
# pilastri di pietra, visto dalle due parti. Dal giardino è l'uscita del livello 1 (prima era il portone del castello,
# passato al cortile), dal cortile è l'ingresso del livello 2. La sagoma è quella del portone di pietra di prima, così
# stipiti e lanterne stanno dove il gioco le aspetta (Exit.ts); la pietra è quella dei muri del cortile.
CANCELLO_STATI = {
    "wall_uscita_closed": "the two leaves of the gate are CLOSED, meeting in the middle",
    "wall_uscita_open": "the two leaves of the gate are wide OPEN, swung back flat against the pillars, and through "
                        "the opening only darkness",
    "wall_uscita_up": "only the top: the wrought-iron arch with its scrollwork spanning between the tops of the two "
                      "pillars, seen from below, nothing under it",
}


def prompt_cancello(nome: str, lato: str) -> str:
    return ("Pixel art wall piece for a dark top-down adventure game in three-quarter view, at night in the snow: the "
            "gateway between the snowy garden of an old castle and its courtyard, seen from " + lato + ". Two square "
            "grey stone gate pillars with a cap of snow, exactly where the two carved stone jambs are in the first "
            "image and just as wide and tall; between them a black wrought-iron double gate with tall straight bars, "
            "curled tops and a little rust, under a wrought-iron arch with scrollwork where the first image has its "
            "stone arch; " + CANCELLO_STATI[nome] + ". The stone, mortar and snow like the courtyard wall of the "
            "second image. Keep EXACTLY the silhouette, size and position of the first image. VERY FINE pixel art, "
            "drawn exactly as if this piece were 1.5 times as many pixels as the first image, then scaled up. No "
            "outline, no gradients, no dithering, no anti-aliasing, no blur, no text, fully transparent background "
            "where the first image is transparent.")


# Il pavimento del cortile: neve. Primi giri (02/12/2026): lastre lisce a griglia («pochissimi dettagli, niente di
# paragonabile al livello 1», e senza neve all'aperto); lastre che affiorano dalla neve, che in una cella ripetuta si
# leggevano come sassi sparsi a pois; neve increspata dal vento, scartata perché non ha senso fisico: è la stessa
# nevicata del giardino, e il cortile chiuso fra le mura è riparato dal vento. Qui la neve è quella del giardino, posata
# piatta sul lastricato: il cortile lo fanno il sentiero spalato, i cumuli ai muri e le impronte.
A2_PAVIMENTO = (
    "Pixel art floor tile for a dark top-down adventure game, seen from straight above: fresh snow lying on the flat "
    "stone paving of a sheltered castle courtyard at night. It is the same snow as the image: exactly the same "
    "colors, palette, pixel size and the same soft blue shadow marks, clearly visible, about as many as in the image "
    "but a little smaller and rounder, because the snow lies on flat paving instead of lumpy ground; here and there "
    "a faint straight hint of a paving joint under the snow. As rich in detail as the image. No stones showing, no footprints, no objects. The tile "
    "repeats seamlessly with itself: what leaves one edge comes back on the opposite edge. VERY FINE pixel art, drawn "
    "exactly as if the whole image were only 72 pixels wide and 72 pixels tall, then scaled up: every single pixel is "
    "a perfect square of one flat color about 14 image pixels wide. No outline, no gradients, no dithering, no "
    "anti-aliasing, no blur, no text, the tile fills the whole image."
)


# La chiave dei livelli (03/12/2026, scelta da Francesco): d'ottone come il lucchetto che apre, con l'impugnatura a
# forma dei baffi dello stemma della casata (l'eredità dei padri è un'apparenza, docs/STORIA.md). È la
# stessa in ogni livello, Ventre del Padre compreso.
CHIAVE_LIVELLO = (
    "Pixel art item sprite for a dark top-down adventure game: one old key standing upright, bow at the top and bit at "
    "the bottom, seen from the front, about twice as tall as it is wide. It is made of polished golden brass with "
    "exactly the colors of the padlock in the first image. Its bow is shaped like a pair of big curled handlebar "
    "moustaches, like the golden moustaches on the coat of arms of the second image, so the moustaches are clearly "
    "readable even when small. A sturdy round shaft and a simple chunky bit with two teeth. Bright warm highlights "
    "on the upper left, so it shines in the dark. Chunky pixel art, drawn exactly as if the key were only 40 pixels "
    "tall, then scaled up: every pixel a perfect square of one flat color. NO black outline: the edges use the "
    "darkest brass tone. No gradients, no dithering, no anti-aliasing, no blur, no text, no shadow, fully "
    "transparent background, only the key."
)


# La candela posata a terra e i pacchi di candele da raccogliere (20/12/2026), comuni a tutte le ambientazioni: le
# stesse candele di cera chiara che Mark tiene in mano (primo riferimento, la sua scheda di fronte). Senza fiamma: quella
# posata prende a codice la fiammella animata della candela di Mark (`pulisci-immagini.py candela`), così le due fiamme
# sono identiche. Dettagli pochi e grandi (Francesco: a questa grana, e al buio, si riconoscono).
# Scelte da Francesco (20/12/2026): candela-pozza 20261220-172423-1 (`candela … 28`), pacchi-nastro 20261220-172419-2
# (`pacchi … 42`, alti come i vecchi).
CANDELE = {
    "pozza": "ONE single tall wax candle standing upright in a small round puddle of melted wax on the floor, with a few "
             "thick drips running down its side; the wick is short, black and NOT lit",
    "piattino": "ONE single tall wax candle standing upright on a small round dish of dark wrought iron with a ring "
                "handle on one side, a few thick drips of wax on the candle and in the dish; the wick is short, black "
                "and NOT lit",
}
PACCHI = {
    "nastro": "tied together with a wide bright RED ribbon wound twice around the middle, with a bow",
    "spago": "tied together with thick rough hemp string wound around the middle, with a knot and two loose ends, "
             "standing on a small square of folded brown paper",
}
CERA = ("made of smooth pale cream-white wax with exactly the colors of the candle Mark holds in the first image "
        "(cream, warm ivory and a soft peach shade), thick and chunky, about a quarter as wide as tall")
PIXEL_OGGETTO = ("Rich pixel art with real volume: several tones for the wax, the lit side on the upper left and the "
                 "shaded side on the right. Soft diffuse light from above, no shiny highlights. Chunky pixel art: every "
                 "pixel a perfect square of one flat color, about 16 image pixels wide. NO black outline: the edges use "
                 "the darkest tone of each material. No gradients, no dithering, no anti-aliasing, no blur, no text, no "
                 "flame, no light halo, no floor, no shadow, fully transparent background.")


def prompt_candela(nome: str) -> str:
    return ("Pixel art game object for a dark top-down adventure game in three-quarter top-down view: "
            + CANDELE[nome] + ". The candle is " + CERA + ". It stands alone in the middle of the image, about HALF "
            "of the image height, centered, with empty space all around. " + PIXEL_OGGETTO)


def prompt_pacchi(nome: str) -> str:
    return ("Pixel art game items for a dark top-down adventure game in three-quarter top-down view: three separate "
            "bundles of unlit wax candles, side by side in a row with wide empty space between them, all the same "
            "style: on the left ONE single candle, in the middle TWO candles, on the right THREE candles; each bundle "
            "stands upright, " + PACCHI[nome] + ". The candles are " + CERA + ", with short black unlit wicks. Few big "
            "details, readable when small: the bundles are pickups the player must spot in the dark. Each bundle is "
            "about a third of the image height. " + PIXEL_OGGETTO)


# Il ricordo segreto (22/12/2026): il nastrino azzurro della storia (docs/STORIA.md), uno solo per tutte le ambientazioni,
# a terra nella cella del testo facoltativo. Azzurro come il fiocco che si appende alla porta quando nasce un maschio.
# Il pacco di candele è il riferimento del nastro e della grana: il suo fiocco è rosso, questo deve leggersi diverso.
RICORDO = {
    "fiocco": "ONE small baby-blue satin ribbon tied in a simple soft bow, lying on the floor as if someone had dropped "
              "it: two round loops, a small knot in the middle and two long loose tails that curl on the ground, one "
              "tail a little frayed at the end",
    "sciolto": "ONE baby-blue satin ribbon that has come undone, lying on the floor in one loose wide S-shaped curl, "
               "with one half-open loop left of the bow it used to be and two frayed ends",
}


def prompt_ricordo(nome: str) -> str:
    return ("Pixel art game item for a dark top-down adventure game in three-quarter top-down view: " + RICORDO[nome]
            + ". Wider than tall, about HALF of the image width, centered, with empty space all around. It is a child's "
            "ribbon, tender and a little worn. Bright saturated sky blue with almost white highlights on the upper "
            "left and a deeper blue in the folds, so it stands out on a dark floor. Same kind of ribbon and same pixel "
            "size as the ribbon in the image, but BLUE: no candle, no red. Few big details, readable when small. "
            "Chunky pixel art, drawn exactly as if the ribbon were only 28 pixels wide, then scaled up: every pixel a "
            "perfect square of one flat color. NO black outline: the edges use the darkest blue. No gradients, no "
            "dithering, no anti-aliasing, no blur, no text, no glow, no sparkles, no floor, no shadow, fully "
            "transparent background, only the ribbon.")


def scheda_mark() -> Image.Image:
    """Mark fermo di fronte ×12: la candela che ha in mano è il riferimento di cera e misura."""
    return rifatto("Player/player_front_iddle_1")()


# Muri dell'atrio (ambientazione 3): come il pavimento, si genera solo la pietra, senza fughe, e i corsi regolari li
# compone il codice (`pulisci-immagini.py muri-atrio`). Generati interi, i pezzi uscivano più larghi che alti (la sagoma
# di prima è un quadrato pieno, che non dice niente) e con le fughe larghe come piastrelle (17/12/2026).
A3_PIETRA = (
    "Pixel art texture for a dark top-down adventure game: the flat face of one single large block of {pietra}, seen "
    "straight on, matte, filling the whole image edge to edge, with no joints, no border, no frame. Evenly lit with "
    "NO highlights and NO light gradient: the game adds the light itself. Fine natural grain, a few tiny pits, faint "
    "tool marks of the chisel and soft clouds of tone, as in real cut stone. Calm: it is a wall, not a centerpiece. "
    "VERY FINE pixel art, drawn exactly as if the whole image were only 72 pixels wide and 72 pixels tall, then scaled "
    "up: every single pixel is a perfect square of one flat color about 14 image pixels wide. No outline, no "
    "gradients, no dithering, no anti-aliasing, no blur, no text."
)
A3_PIETRE = {
    "calcare": "pale cream limestone, a little warmer and less white than cream marble",
    "ocra": "warm ochre sandstone, worn by age",
}

# I muri speciali dell'atrio (scheda 3), ridisegnati dal modello sul muro di calcare già scelto. Fatti a codice uscivano
# «piattini, un po' arcade e poco tendenti al realistico» (Francesco, 17/12/2026): qui il modello dà il volume nel
# disegno (incavi in ombra, spigoli scolpiti, occlusione negli angoli), con una luce diffusa dall'alto e senza riflessi,
# perché la luce vera la mette il gioco. Dove si vede oltre il muro (feritoia, grata) il modello riempie di magenta, che
# `pulisci-immagini.py speciale-atrio` rende trasparente; la regola sulla lapide la incide il codice, perché a questa
# grana il modello non scrive lettere leggibili.
A3_SPECIALI = {
    "wall_special_1": "a narrow ARROW SLIT: a tall thin vertical opening that goes right THROUGH the thick wall, with "
                      "deep splayed stone sides that step inward in shadow toward the slit, a carved stone lintel and "
                      "a stone sill. The slit itself is a hole through the wall: fill the slit with flat pure magenta "
                      "#FF00FF",
    "wall_special_2": "a small ARCHED WINDOW with a heavy dark iron GRATE of thick vertical bars and two horizontal "
                      "bars, set deep in the thickness of the wall, with a carved stone frame and a stone sill. The "
                      "window is a hole through the wall: fill every gap between the bars with flat pure magenta "
                      "#FF00FF",
    "wall_special_3": "a deep ARCHED NICHE carved into the wall, dark inside, with a stone shelf as its floor; on the "
                      "shelf stand two pairs of CHILDREN'S SHOES, worn brown leather with a strap and a little brass "
                      "buckle, dusty, neatly lined up side by side and alike. The shoes are BIG and clearly readable: "
                      "each pair about a quarter of the piece wide, seen from the front-side so the shape of a shoe is "
                      "obvious",  # tre paia da un sesto, ridotte a 72 pixel, erano macchioline
    # Larga tre quarti, ai lati finiva sotto i pilastri che il gioco mette dove il muro finisce o fa angolo: 15
    # pixel per lato (PillarFactory.ts), e la regola restava tagliata.
    "wall_decal_4": "a rectangular PLAQUE of polished cream marble with a thin moulded carved frame, fixed to the wall "
                    "at mid height, exactly centered: its left edge at one fifth of the piece width and its right edge at "
                    "four fifths, so it is three fifths of the piece wide, with plain wall on both sides; about a third "
                    "of the piece tall. Its face is BLANK and smooth: NO letters, no "
                    "signs",
    "wall_decal_5": "a DEEP CRACK that splits the stone blocks from the top band down to the plinth, branching once or "
                    "twice, with chipped broken block edges along it and a few small fallen stone fragments at the "
                    "foot of the wall",
    "wall_decal_6": "a heavy red wool TAPESTRY hanging from a brass rod, with deep soft vertical folds, a gold border, a "
                    "gold square spiral labyrinth in the middle and gold fringes at the bottom, covering most of the "
                    "piece",
}


def prompt_speciale_atrio(nome: str) -> str:
    return ("Pixel art wall piece for a dark top-down adventure game in three-quarter view: the image shows a piece of "
            "the cream limestone wall of the entrance hall of an old castle, with a dark band on top (the top of the "
            "wall seen from above) and a low dark red marble plinth at the foot. Draw the SAME piece with "
            + A3_SPECIALI[nome] + ", in the middle of the piece. Rich, realistic pixel art with real volume and "
            "depth: recesses fall into shadow, carved edges have a lit side and a shaded side, ambient occlusion in "
            "the corners, several tones for every material. Soft diffuse light from above, no shiny highlights, no "
            "cast light: the game adds its own light. Keep EXACTLY the dark top band, the plinth, the size and the "
            "position of the piece, and keep the stone courses unchanged near the left and right edges, so pieces "
            "join side by side. VERY FINE pixel art, drawn exactly as if this piece were only 72 pixels wide and 72 "
            "pixels tall, then scaled up 12 times: every pixel a perfect square of one flat color. No outline, no "
            "gradients, no dithering, no anti-aliasing, no blur, no text, flat pure magenta #FF00FF outside the piece.")


# La trappola è una sola per tutte le ambientazioni (scelta di Francesco, 21/12/2026), come catene e lucchetto: uccide, e il
# giocatore la impara una volta sola. Per questo è di una pietra che non è di nessun pavimento. Il disegno è la prova
# scelta fra lastra crepata, grata e assi (`riferimenti/trappola/crepata`, nata dal marmo dell'atrio): qui cambia solo la
# materia. Il pezzo riempie la bocca e basta: `pulisci-immagini.py trappola` toglie tutto ciò che sta fuori dal bordo.
TRAPPOLA = (
    "Pixel art floor trap for a dark top-down adventure game, seen from above: a square slab that has SUNK and CRACKED "
    "below the floor, with a chipped stone rim around it, a dark shadow along the top side and a bold black star-shaped "
    "crack over a deep pit. Draw EXACTLY the same trap: same position, size, rim, shadow, same pieces, same black "
    "star-shaped crack with the same width and shape, same missing chips, same level of detail. Change ONLY the "
    "material: the whole slab and the rim become ONE single stone, a pale cold grey granite, with NO checkerboard, no marble, no red, no "
    "cream, no veins. The rim is the lightest part, clearly lighter than the slab, with chipped edges; the slab is a "
    "medium tone, each piece slightly tilted and so slightly different in tone, with light chipped edges along the "
    "cracks; the cracks and the pit are pure black. Rich, realistic pixel art with real volume and depth, several tones. "
    "Soft diffuse light from above, no shiny highlights, no cast light: the game adds its own light. VERY FINE pixel "
    "art, drawn exactly as if the piece were only 72 pixels wide and 72 pixels tall, then scaled up 12 times: every "
    "pixel a perfect square of one flat color. No outline, no gradients, no dithering, no anti-aliasing, no blur, no "
    "text. Everything outside the stone rim is flat pure magenta #FF00FF: no floor around the trap.")
# Il pozzo che resta quando la lastra è crollata: parte dalla lastra già in gioco, così il bordo è lo stesso.
TRAPPOLA_POZZO = (
    "Pixel art floor trap for a dark top-down adventure game, seen from above: a square cracked stone slab inside a "
    "chipped stone rim. Draw the same trap AFTER the slab has completely collapsed and fallen: an open square PIT. Keep "
    "EXACTLY the same rim: same position, size, stone and chipped edges. Inside the rim there is no slab, no rubble, "
    "nothing left: you look down into a deep shaft. The upper third of the opening shows the far wall of the shaft, "
    "built of three or four courses of big cut blocks of the same pale grey granite, lit at the top and falling "
    "quickly into darkness; the side walls are only thin slivers narrowing toward the bottom; all the rest, the lower "
    "two thirds, is pure flat black. Rich, realistic pixel art with real volume and depth, few big blocks. Soft "
    "diffuse light from above, no shiny highlights, no cast light. VERY FINE pixel art, drawn exactly as if the piece "
    "were only 72 pixels wide and 72 pixels tall, then scaled up 12 times: every pixel a perfect square of one flat "
    "color. No outline, no gradients, no dithering, no anti-aliasing, no blur, no text. Everything outside the stone "
    "rim is flat pure magenta #FF00FF: no floor around the trap.")


# Ingresso e uscita dell'atrio, col giro dei muri speciali. Primo riferimento la sagoma del portone di prima (riporta
# stipiti e arco dove FERMI_PORTE["portone"] e le lanterne di Exit.ts li aspettano), poi la materia: il calcare dei muri
# dell'atrio e, per l'ingresso, il portone del cortile, perché è la stessa porta vista da dentro.
CORRIDOIO_PIXEL = RIFERIMENTI / "corridoio-pixel"
A3_PORTE = {
    "wall_ingresso_closed": "between the jambs, the two heavy leaves of the castle's great door, the same door as in the "
                            "second image but seen from the INSIDE: the plain back of the leaves, massive dark wood "
                            "planks held by thick horizontal iron bands with big iron studs, CLOSED, meeting in the "
                            "middle",
    "wall_uscita_closed": "between the jambs, a tall double door of dark polished oak, CLOSED, meeting in the middle, "
                          "with deep square carved panels, brass studs and two brass ring handles",
}


def pezzo_pixel_72(nome: str, cartella: Path = CORRIDOIO_PIXEL):
    """Un pezzo della grana di prima portato a 72 di larghezza e poi ×12 su magenta, impaginato come `rifatto`: è solo
    la guida della sagoma."""
    def f() -> Image.Image:
        pezzo = Image.open(cartella / f"{nome}.png").convert("RGBA")
        pezzo = pezzo.resize((pezzo.width * 3 // 2, pezzo.height * 3 // 2), Image.NEAREST)
        tela = Image.new("RGBA", (1024, 1024), MAGENTA)
        tela.alpha_composite(pezzo.resize((pezzo.width * 12, pezzo.height * 12), Image.NEAREST), (80, 80))
        return tela
    return f


def prompt_porta_atrio(nome: str) -> str:
    return ("Pixel art wall piece for a dark top-down adventure game in three-quarter view, inside the entrance hall of "
            "an old castle: a great doorway in the cream limestone wall. Keep EXACTLY the silhouette, size and position "
            "of the first image: the two carved stone jambs, the arch on top, the doorway between them. "
            + A3_PORTE[nome] + ". The stone like the limestone wall of the last image: cream limestone, carved, with "
            "the dark red marble plinth at the foot of the jambs. Rich, realistic pixel art with real volume and "
            "depth: recesses fall into shadow, carved edges have a lit side and a shaded side, ambient occlusion in "
            "the corners, several tones for every material. Soft diffuse light from above, no shiny highlights, no "
            "cast light: the game adds its own light. VERY FINE pixel art, drawn exactly as if this piece were only "
            "72 pixels wide and 72 pixels tall, then scaled up 12 times: every pixel a perfect square of one flat "
            "color. No outline, no gradients, no dithering, no anti-aliasing, no blur, no text, flat pure magenta "
            "#FF00FF outside the piece.")


# Gli oggetti dell'atrio (scelta di Francesco per la varietà, 17/12/2026: «Panche, scarpe, lampade»): la lucina è una
# lampada a olio a stelo, gli ostacoli sono una panca, una rastrelliera di scarpe di bambino (non passabili) e un paio di
# scarpe lasciate a terra (passabile). Bronzo scuro e non ottone, per la stessa ragione delle lanterne dell'uscita.
A3_OGGETTI = {
    "lucina": ("a tall standing floor OIL LAMP, as tall as a child: a slender stand of dark aged bronze, almost black, on "
               "three small curled feet, and at the top a round dark bronze oil reservoir with a tall clear glass "
               "chimney; inside the chimney a small warm orange-yellow flame that makes the glass glow", "a quarter"),
    # Un paio solo, largo un quinto, era «minuscolo e impossibile da vedere, soprattutto nei corridoi» (Francesco,
    # 18/12/2026): un mucchio.
    "object_passable_1": ("a HEAP of many small CHILDREN'S SHOES of worn LIGHT TAN and pale brown leather, much lighter "
                          "than dark oak, with straps and little brass buckles: a dozen shoes thrown together in a low "
                          "untidy pile on the floor, some on their side, some upside down, a few loose ones around it, "
                          "seen from above at three-quarter view", "two thirds"),
}


def prompt_oggetto_atrio(nome: str) -> str:
    oggetto, larghezza = A3_OGGETTI[nome]
    return ("Pixel art game object for a dark top-down adventure game in three-quarter top-down view, inside the "
            "entrance hall of an old castle: " + oggetto + ", standing alone in the middle of the image. Same style, "
            "palette and level of detail as the reference images (a wall niche with children's shoes and a doorway of "
            "the same hall). Rich, realistic pixel art with real volume and depth: several tones for every material, "
            "recesses in shadow, ambient occlusion. Soft diffuse light from above, no shiny highlights, no cast light. "
            "The object is small in the image, about " + larghezza + " of the image width, centered, with empty space "
            "all around. Chunky pixel art: every pixel a perfect square of one flat color, about 10 image pixels wide. "
            "No outline, no gradients, no dithering, no anti-aliasing, no blur, no text, no floor, no shadow, fully "
            "transparent background.")


# Gli arredi a muro dell'atrio (Francesco, 18/12/2026: la scarpiera e la panca da ostacolo «sembrano dei giocattoli»,
# «sproporzionate rispetto ai muri»; le vuole architettoniche, appoggiate al muro e attraversabili davanti). Il modello
# le disegna sul pezzo vero del gioco, il muro dell'atrio con sotto il suo pavimento, alla misura in cui stanno in
# partita: il muro occupa le prime 72 righe, il bordo alto della cella è alla riga 36, la base dell'arredo alla riga 84
# (`WallFurniture.ts`). Quindi l'arredo è alto quanto il muro e profondo 12 pixel di pavimento. Tutto ciò che non è
# arredo torna magenta, che `pulisci-immagini.py arredo-atrio` rende trasparente. Il modello però non tiene l'impaginazione
# (disegna l'arredo grande quanto l'immagine) e senza proporzioni dette le scarpiere uscivano alte 1,4 volte la larghezza,
# più del muro: la scarpiera chiede 7:6, cioè 72×84.
# Scelte da Francesco (18/12/2026): scarpiera-caselle 20261218-131448-2, panca-schienale 20261218-131218-1, mucchio di
# scarpe 20261218-131324-1. Fra le scarpiere ha preferito quelle con le scarpe più grosse: a questa grana, e al buio, si
# riconoscono.
ARREDO_TELA = (72, 108)  # il muro (righe 0-71) e il resto della cella sotto (fino alla riga 107)
ARREDO_BASE = 84  # la riga sotto l'arredo: 48 pixel sotto il bordo alto della cella


def muro_e_pavimento() -> Image.Image:
    """Il muro dell'atrio con il pavimento della cella sotto, ×12 su una tela 1024×1536 di magenta."""
    fine = QUI.parent / "grafica" / "fine" / "Grounds" / "ambientazione3"
    pezzo = Image.new("RGBA", ARREDO_TELA, MAGENTA)
    pezzo.alpha_composite(Image.open(fine / "Pavimento" / "pavimento_1.png").convert("RGBA"), (0, 36))
    pezzo.alpha_composite(Image.open(fine / "RandomWalls" / "wall_horizontal_2.png").convert("RGBA"), (0, 0))
    tela = Image.new("RGBA", (1024, 1536), MAGENTA)
    tela.paste(pezzo.resize((pezzo.width * 12, pezzo.height * 12), Image.NEAREST), (80, 120))
    return tela


A3_ARREDI = {
    "scarpiera-cornice": "a TALL built-in SHOE CABINET of dark carved oak, as wide as the whole piece, standing on the "
                         "floor with its back against the wall and rising up to just below the dark top band of the "
                         "wall: a heavy moulded cornice on top, two carved pilasters at the sides, a plinth at the "
                         "bottom, and between them four open shelves; on every shelf a row of small children's shoes "
                         "of worn tan leather, all alike, neatly lined up, readable as shoes",
    "scarpiera-caselle": "a TALL wall of wooden PIGEONHOLES of dark oak, as wide as the whole piece, standing on the "
                         "floor with its back against the wall and rising up to just below the dark top band of the "
                         "wall: a grid of square cubbies, three across and four high, framed by a thick moulded "
                         "frame; in most cubbies one pair of small children's shoes of worn tan leather, a few cubbies "
                         "empty and dark, like a cloakroom of a boarding school",
    "scarpiera-arco": "a TALL SHOE CABINET of dark oak shaped like a church altar piece, as wide as the whole piece, "
                      "standing on the floor with its back against the wall and rising up to just below the dark top "
                      "band of the wall, with a round carved arch on top; inside the arch four shelves, on every "
                      "shelf a row of small children's shoes of worn tan leather, all alike, neatly lined up",
    "panca-schienale": "a heavy SETTLE BENCH of dark oak, as wide as the whole piece, standing on the floor with its "
                       "back against the wall: a thick seat at the height of a child's knee, a TALL panelled backrest "
                       "that rises to two thirds of the wall height, carved armrests at both ends; the plain wall "
                       "above the backrest stays visible",
    "panca-cassapanca": "a long heavy CHEST BENCH of dark oak, as wide as the whole piece, standing on the floor with "
                        "its back against the wall: a closed carved chest as seat, with iron hinges, and a tall "
                        "panelled backrest with a row of brass coat hooks, rising to two thirds of the wall height; on "
                        "two hooks hang small children's coats of dark grey wool; the plain wall above the backrest "
                        "stays visible",
}


def prompt_arredo_atrio(nome: str) -> str:
    return ("Pixel art for a dark top-down adventure game in three-quarter view: the image shows a piece of the cream "
            "limestone wall of the entrance hall of an old castle, with a dark band on top (the top of the wall seen "
            "from above) and a low dark red marble plinth at the foot, and below it a strip of the marble chessboard "
            "floor. Draw " + A3_ARREDI[nome] + "." + (" The cabinet is only a little taller than wide: its height is "
            "exactly 7/6 of its width, as wide as the image." if nome.startswith("scarpiera") else "") + " Its front edge stands on the floor a short step in front of the "
            "plinth; it covers the plinth. Same width, position and scale as the piece in the image. Rich, realistic "
            "pixel art with real volume and depth: recesses fall into shadow, carved edges have a lit side and a "
            "shaded side, ambient occlusion in the corners, several tones for every material. Soft diffuse light from "
            "above, no shiny highlights, no cast light: the game adds its own light. Then paint EVERYTHING that is "
            "not the furniture flat pure magenta #FF00FF: the wall, the plinth, the floor and the background all "
            "become magenta, only the furniture remains. VERY FINE pixel art, drawn exactly as if the image were only "
            "72 pixels wide, then scaled up 12 times: every pixel a perfect square of one flat color. No outline, no "
            "gradients, no dithering, no anti-aliasing, no blur, no text, no shadow on the floor.")


# Ambientazione 4, la galleria degli antenati (scheda in docs/AMBIENTAZIONI.md): la stanza più ricca del castello, dove i
# padri si fanno guardare. Prefisso «a4-». Il parquet si genera come legno, una tavola sola senza giunture: la spina di
# pesce la compone il codice, così le tavole combaciano fra le celle, come le lastre dell'atrio.
A4_LEGNO = (
    "Pixel art texture for a dark top-down adventure game, seen from straight above: the flat face of one single wide "
    "plank of {legno}, waxed, filling the whole image edge to edge, with the grain running HORIZONTALLY from the left "
    "edge to the right edge, with no joints, no nails, no border, no frame. Evenly lit with NO reflections, NO "
    "highlights, NO light gradient: the game adds the light itself. Long soft grain lines of different thickness, one "
    "or two small knots, soft streaks of darker and lighter tone, as in real old wood. Calm: it is a floor, not a "
    "centerpiece. VERY FINE pixel art, drawn exactly as if the whole image were only 72 pixels wide and 72 pixels "
    "tall, then scaled up: every single pixel is a perfect square of one flat color about 14 image pixels wide. No "
    "outline, no gradients, no dithering, no anti-aliasing, no blur, no text."
)
A4_LEGNI = {
    "noce": "warm mid-brown walnut",
    "miele": "old honey-brown oak darkened by age",
}

# I muri: la sagoma e le misure sono quelle del muro dell'atrio (cima scura vista dall'alto, faccia, piede), cambia la
# materia. Proposte da confrontare in scena prima di sceglierne una.
A4_MURI = {
    "damasco": "covered with old BORDEAUX RED DAMASK wallpaper with a big, simple, tone-on-tone floral damask motif, "
               "only slightly lighter than its ground, repeated exactly three times across the piece; at the foot a low "
               "wainscot of dark walnut, one sixth of the height, with a thin tarnished gold moulding along its top",
    "boiserie": "covered in its lower half by tall dark walnut WAINSCOT PANELS, exactly three square raised panels across "
                "the piece with carved mouldings, topped by a tarnished gold rail; the upper half is plain old bordeaux "
                "red velvet wallpaper with a faint tone-on-tone pattern",
    "righe": "covered with old wallpaper in wide vertical STRIPES, bordeaux red and darker oxblood, exactly six stripes "
             "across the piece, each pair separated by a very thin tarnished gold line; at the foot a low wainscot of "
             "dark walnut, one sixth of the height, with a thin tarnished gold moulding along its top",
}


def prompt_muro_galleria(nome: str) -> str:
    return ("Pixel art wall piece for a dark top-down adventure game in three-quarter view: the image shows a piece of "
            "a stone wall of an old castle, with a dark band on top (the top of the wall seen from above). Redraw it as "
            "a piece of the wall of the portrait gallery of the same castle, " + A4_MURI[nome] + ". No stone, no "
            "blocks, no pictures, no furniture. The dark band on top stays in the same place and just as tall, but it "
            "is now dark walnut wood. Rich, realistic pixel art with real volume: mouldings have a lit side and a "
            "shaded side, ambient occlusion under the top band and above the wainscot, the wallpaper a little faded "
            "and worn. Soft diffuse light from above, no shiny highlights, no cast light: the game adds its own light. "
            "Keep EXACTLY the size and the position of the piece. The piece repeats side by side with itself: what "
            "leaves its right edge comes back on its left edge. VERY FINE pixel art, drawn exactly as if this piece "
            "were only 72 pixels wide and 72 pixels tall, then scaled up 12 times: every pixel a perfect square of one "
            "flat color. No outline, no gradients, no dithering, no anti-aliasing, no blur, no text, flat pure magenta "
            "#FF00FF outside the piece.")


# Il muro scelto da Francesco (24/12/2026): il damasco, senza mattoni né pietra da nessuna parte. Tutto il resto della
# galleria si disegna su quel pezzo. `consumata` è lo stesso muro con la tappezzeria vecchia, per non ripeterlo uguale.
A4_CONSUMATA = {
    "strappo": "one long strip of the wallpaper has come unglued near the top and curls down, showing a narrow patch of "
               "bare dark wood boards behind it",
    "macchie": "the wallpaper is stained by old damp: two or three large soft darker blotches run down from the top band, "
               "and one small tear shows dark wood behind it",
}
VOLUME = ("Rich, realistic pixel art with real volume and depth: recesses fall into shadow, carved edges have a lit side "
          "and a shaded side, ambient occlusion in the corners, several tones for every material. Soft diffuse light from "
          "above, no shiny highlights, no cast light: the game adds its own light. ")
GRANA_72 = ("VERY FINE pixel art, drawn exactly as if this piece were only 72 pixels wide and 72 pixels tall, then scaled up "
            "12 times: every pixel a perfect square of one flat color. No outline, no gradients, no dithering, no "
            "anti-aliasing, no blur, no text, flat pure magenta #FF00FF outside the piece.")

# I quattro muri speciali che i livelli 7 e 8 usano (scheda 4). Il ritratto del padre è sempre lo stesso disegno: hanno
# tutti la stessa faccia, coi baffi dello stemma della casata.
CORNICE = "a BIG heavy carved picture frame of tarnished old gold, exactly centered, three fifths of the piece wide"
A4_SPECIALI = {
    "1": CORNICE + " and almost as tall as the wallpaper, with an old oil portrait of a man in a dark coat so ROTTEN and "
         "moth-eaten that he can hardly be recognized: blackened, stained, peeling canvas in dark browns and dull greens, a "
         "hint of a pale collar and of one shoulder. The canvas is full of HOLES that go right through the wall: one big "
         "ragged hole where the face was, and five or six smaller ragged holes of different sizes scattered around it, "
         "with frayed threads and curled torn edges in shadow. About two thirds of the picture is still canvas. Fill "
         "every hole with flat pure magenta #FF00FF",
    "2": CORNICE + " and almost as tall as the wallpaper, with an old oil portrait of a WOMAN, a mother, bust, in a pale blue "
         "dress with a white collar and dark hair gathered up, on a dark background. Her FACE has been violently SCRAPED "
         "AWAY: where the face was there is only one big raw pale patch of bare canvas with a few rough scratches across "
         "it. No eyes, no mouth, no features. No blood",
    "3": CORNICE + " and almost as tall as the wallpaper, with an old oil portrait of a stern FATHER, a grown man, only head "
         "and shoulders, the head BIG, filling half of the picture height: pale face, hard square jaw, a huge dark handlebar "
         "moustache, black hair combed flat, black coat with a white collar, on a dark brown background. His two EYES are "
         "CUT OUT of the canvas: two clean pure black holes, big and clearly visible, as if someone could look through "
         "them from behind",
    "4": CORNICE + " and almost as tall as the wallpaper, covered by a heavy BLACK mourning cloth draped over it, hanging in "
         "deep soft vertical folds with slightly lighter charcoal edges; the cloth hides the whole picture except the "
         "gold frame's top edge and its two bottom corners, which stick out",
}


def muro_galleria() -> Image.Image:
    return rifatto("Grounds/ambientazione4/RandomWalls/wall_horizontal_1", sfondo=MAGENTA)()


def prompt_pezzo_galleria(cosa: str) -> str:
    return ("Pixel art wall piece for a dark top-down adventure game in three-quarter view: the image shows a piece of the "
            "wall of the portrait gallery of an old castle: a dark walnut band on top (the top of the wall seen from "
            "above), bordeaux damask wallpaper, a low walnut wainscot at the foot. Draw the SAME piece with " + cosa + ". "
            + VOLUME + "Keep EXACTLY the dark top band, the wallpaper pattern and colors, the wainscot, the size and the "
            "position of the piece, and keep everything unchanged near the left and right edges, so pieces join side by "
            "side. No stone, no bricks. " + GRANA_72)


# Il pilastro: una lesena di noce. La scheda diceva armature vuote, ma il gioco mette un pilastro a ogni angolo dei muri, e
# una figura in piedi a ogni angolo, al buio, si scambierebbe per un mostro.
A4_PILASTRO = ("Pixel art wall piece for a dark top-down adventure game in three-quarter view: the first image is only the "
               "shape to keep, a narrow square pillar. Redraw it with EXACTLY the same silhouette, size and position as a "
               "carved PILASTER of dark walnut, the kind that ends a wall in the portrait gallery of the second image: the "
               "same dark walnut band on top as the wall, just as tall; under it a small carved capital with a thin line "
               "of tarnished gold; a tall plain shaft with ONE long recessed panel; at the foot a square base as tall as "
               "the wainscot of the wall. Sober, no figures, no flowers. Same wood colors and pixel size as the second "
               "image. " + VOLUME + GRANA_72.replace("72 pixels wide and 72", "30 pixels wide and 72"))


def sagoma_pilastro() -> Image.Image:
    tela = Image.new("RGBA", (1024, 1024), MAGENTA)
    tela.paste((92, 70, 58, 255), (332, 80, 692, 944))
    tela.paste((44, 32, 28, 255), (332, 80, 692, 224))
    return tela


# Ingresso e uscita: le due porte a battenti fra stipiti intagliati come cornici di quadro. I battenti dell'uscita sono quasi neri
# perché catene di ruggine e lucchetto d'ottone ci si leggano sopra.
A4_PORTE = {
    "wall_ingresso_closed": "between the jambs, a tall double door of dark walnut seen from the inside, CLOSED, meeting in "
                            "the middle, two plain recessed panels on each leaf, small black iron handles",
    "wall_uscita_closed": "between the jambs, a tall solemn double door of EBONY, very dark brown, almost black, CLOSED, "
                          "meeting in the middle, with three deep recessed panels on each leaf edged by a darker "
                          "moulding, small black iron ring handles; NO gold on the leaves",
}
A4_STIPITI = {"wall_ingresso_closed": "jambs and arch are carved dark walnut with a thin line of tarnished gold",
              "wall_uscita_closed": "jambs and arch are a huge heavy PICTURE FRAME of tarnished old gold, carved with leaves, "
                                    "as if the doorway itself were a portrait"}


def prompt_porta_galleria(nome: str) -> str:
    return ("Pixel art wall piece for a dark top-down adventure game in three-quarter view, inside the portrait gallery of an "
            "old castle: a great doorway in the wall. Keep EXACTLY the silhouette, size and position of the first image, "
            "which is only the shape to keep: the two jambs, the arch on top, the doorway between them. The "
            + A4_STIPITI[nome] + "; " + A4_PORTE[nome] + ". No stone. The wood, the gold and the wainscot at the foot of the "
            "jambs like the wall of the second image. " + VOLUME + GRANA_72)


OGGETTO_GALLERIA = ("Same style, palette and level of detail as the reference image (a wall of the same gallery, walnut, "
                    "bordeaux and tarnished gold). " + VOLUME + "The object is small in the image, about {largo} of the image "
                    "{lato}, centered, with empty space all around. Chunky pixel art: every pixel a perfect square of one "
                    "flat color, about 10 image pixels wide. No outline, no gradients, no dithering, no anti-aliasing, no "
                    "blur, no text, no wall, no floor, no shadow, no light halo, fully transparent background.")
# Bronzo scuro e non oro, come nell'atrio: `lucina` e `lanterna-portone` riconoscono la fiamma dai caldi chiari.
A4_OGGETTI = {
    "lucina": ("a tall standing floor CANDELABRUM, as tall as a child: a slender turned stand of very dark aged bronze, almost "
               "black, on three small curled feet, and at the top THREE short curved arms, each with one thick pale wax "
               "candle and a warm orange-yellow flame, the middle one a little higher; the three flames are big and close "
               "together", "HALF", "height"),
    "object_passable_1": ("a big old PORTRAIT that has FALLEN from the wall and lies flat on the floor, face up, seen from above "
                          "at three-quarter view, turned a little askew: a heavy tarnished gold frame broken at one corner, "
                          "with a splinter of frame lying beside it, and a dark canvas with a long torn flap; on the canvas "
                          "the pale face of a man with a big dark moustache, his eyes two black holes", "HALF", "width"),
    "lanterna": ("a small WALL SCONCE of very dark aged bronze, almost black, the kind fixed beside a door indoors: a small wall "
                 "plate on the left, a short curled arm going to the right, and at its end a little cup with one thick "
                 "pale wax candle and a warm orange-yellow flame, big and bright. No glass, no snow", "A QUARTER", "height"),
}


def prompt_oggetto_galleria(nome: str) -> str:
    cosa, largo, lato = A4_OGGETTI[nome]
    return ("Pixel art game object for a dark top-down adventure game in three-quarter top-down view, inside the portrait "
            "gallery of an old castle: " + cosa + ". " + OGGETTO_GALLERIA.format(largo=largo, lato=lato))


# Ambientazione 5, la forgia (scheda in docs/AMBIENTAZIONI.md): dove i padri forgiano la forza. Prefisso «a5-». Il pavimento si
# genera come materiale, un pezzo solo senza giunture, e lastre, mattoni e chiodi li compone il codice, come il marmo
# dell'atrio e il parquet della galleria.
A5_MATERIALI = {
    "ferro": "one single thick plate of old WROUGHT IRON, warm grey-brown, hammered by hand and worn by heavy boots, with "
             "soft irregular patches of brown rust and a few pale scuffs. No rivets, no bolts, no joints, no edges",
    "terra": "the BEATEN EARTH floor of an old smithy: hard packed dark earth, blackened by charcoal dust and grey ash, with "
             "scattered crumbs of black coal and dull blue-grey flakes of iron scale pressed into it, slightly uneven, trodden flat. No "
             "stones, no pebbles, no grass, no cracks, no tiles, no footprints",
    "refrattario": "one single piece of old FIRECLAY, the pale refractory clay that lines a hearth: dusty buff and ochre-grey, "
                   "baked and stained by grey ash and a few soft sooty clouds. No red, no mortar, no joints, no bricks pattern",
}
A5_MATERIALE = (
    "Pixel art texture for a dark top-down adventure game, seen from straight above: the flat face of {cosa}, filling the "
    "whole image edge to edge, with no border and no frame. Evenly lit with NO reflections, NO highlights, NO light "
    "gradient: the game adds the light itself. Mid tones, never black. Calm: it is a floor, not a centerpiece. VERY FINE "
    "pixel art, drawn exactly as if the whole image were only 72 pixels wide and 72 pixels tall, then scaled up: every "
    "single pixel is a perfect square of one flat color about 14 image pixels wide. No outline, no gradients, no "
    "dithering, no anti-aliasing, no blur, no text."
)

# I muri: sagoma e misure del muro dell'atrio, come nella galleria. Il rosso vivo è solo del muro fragile, quindi qui i
# mattoni sono spenti dalla fuliggine.
A5_MURI = {
    "fasce": "built of old SOOT-BLACKENED BRICKS, dark brown-red bricks laid in regular courses, and held together by TWO "
             "thick horizontal bands of dark wrought iron with big round rivets, one right under the top band and one at the "
             "foot of the wall; the dark band on top is made of thick dark iron plate",
    "lamiere": "covered in its lower half by big plates of dark wrought IRON, exactly three plates across the piece, "
               "overlapping, with big round rivets along their edges and brown rust in the corners; the upper half is old "
               "soot-blackened dark brown-red bricks laid in regular courses; the dark band on top is thick dark iron plate",
}


def prompt_muro_forgia(nome: str) -> str:
    return ("Pixel art wall piece for a dark top-down adventure game in three-quarter view: the image shows a piece of "
            "a stone wall of an old castle, with a dark band on top (the top of the wall seen from above). Redraw it as "
            "a piece of the wall of the FORGE of the same castle, " + A5_MURI[nome] + ". No pale stone, no marble, no "
            "tools, no fire, no glowing embers, no light from inside. The dark band on top stays in the same place and just "
            "as tall. " + VOLUME + "Keep EXACTLY the size and the position of the piece. The piece repeats side by side with "
            "itself: what leaves its right edge comes back on its left edge. " + GRANA_72)


def muro_forgia() -> Image.Image:
    return rifatto("Grounds/ambientazione5/RandomWalls/wall_horizontal_1", sfondo=MAGENTA)()


OGGETTO_FORGIA = ("Same style, palette and level of detail as the reference image (a wall of the same forge: soot-blackened "
                  "brick and dark wrought iron). " + VOLUME + "The object is small in the image, about {largo} of the image "
                  "{lato}, centered, with empty space all around. Chunky pixel art: every pixel a perfect square of one flat "
                  "color, about 10 image pixels wide. No outline, no gradients, no dithering, no anti-aliasing, no blur, no "
                  "text, no wall, no floor, no shadow, no light halo, fully transparent background.")
# La fiamma del braciere è arancio e gialla, mai rossa: la luce rossa è il segno del muro fragile.
A5_OGGETTI = {
    "lucina": ("a standing iron FORGE BRAZIER, as tall as a child: a deep round basket of thick dark wrought iron bars on three "
               "sturdy legs, heaped with coals, and above them ONE big lively flame, bright yellow at the heart and orange at "
               "the tips, one third of the whole height", "HALF", "height"),
    # ci si cammina sopra: roba bassa, come il mucchio di scarpe dell'atrio. L'orso e gli scarponcini dicono
    # che i ceppi sono di bambini: la misura da sola, a questa grana, non si capiva
    "terra-catena-scarpa": ("a heavy CHAIN of pale worn iron with big thick links lying on the floor in a loose curve, and at its end an "
                            "iron shackle locked around the ankle of ONE tiny worn child's ankle BOOT of bright red leather with pale "
                            "laces, standing empty; the other tiny red boot lies on its side next to it. The boots are big "
                            "and clear, seen from above at three-quarter view, much wider than tall", "TWO THIRDS", "width"),
    "terra-catena-orso": ("a heavy CHAIN of pale worn iron with big thick links lying on the floor in a loose curve, and at its end an "
                          "open iron shackle, and inside the loop of the chain a child's worn TEDDY BEAR sitting slumped: honey-yellow "
                          "plush, round ears, two black button eyes, one arm torn off. The bear is as tall as the heap is, big and "
                          "clear, seen from above at three-quarter view, wider than tall", "TWO THIRDS", "width"),
    "lanterna": ("a small iron CAGE LAMP, the kind bolted beside a workshop door: a small riveted wall plate on the left, a short "
                 "thick iron arm going to the right, and at its end a little open iron cup with a warm orange-yellow flame, big "
                 "and bright. No glass", "A QUARTER", "height"),
}


# Le celle del silenzio (ambientazione 6): qui si chiudeva chi piangeva, e le lacrime sono diventate sale. Come nella forgia il
# modello disegna i materiali senza giunture, e le lastre le compone `pulisci-immagini.py`.
A6_MATERIALI = {
    "ardesia": "one single slab of dark wet SLATE, deep blue-grey almost teal, split by hand, with soft uneven layers and a "
               "few slightly lighter worn patches where bare feet have walked. No joints, no edges, no cracks",
    "sale": "a thick crust of old SALT that has dried on a stone floor: dirty white and very pale blue-grey, lumpy, with small "
            "rounded crystals and a few darker damp hollows between them. No sand, no snow, no footprints",
    # il pavimento di una prigione, chiaro e senza colore perché il muro è verde e blu
    "lastrone": "one single big slab of worn PRISON FLOOR STONE, pale dirty warm grey limestone, scuffed smooth in the middle by "
                "years of small feet walking up and down, with damp darker stains, a few chips and hairline scratches. No joints, "
                "no edges, no writing",
    "cemento": "old rough trodden EARTH AND LIME floor of a dungeon, dirty warm grey-brown, uneven, with damp dark stains, tiny "
               "embedded pebbles and short scratches. No joints, no edges, no writing, no plants",
}
A6_MURI = {
    "pietra": "built of BIG ROUGH STONES of different sizes, uncut, dark blue-green and wet, fitted together with deep dark "
              "joints; from the joints long thick streaks of WHITE SALT run down like dried tears, exactly four streaks of "
              "different length, and at the foot of the wall the salt has piled up in a low lumpy white crust; the dark band on "
              "top is the same dark blue-green stone",
}


def prompt_muro_celle(nome: str) -> str:
    return ("Pixel art wall piece for a dark top-down adventure game in three-quarter view: the image shows a piece of "
            "a stone wall of an old castle, with a dark band on top (the top of the wall seen from above). Redraw it as "
            "a piece of the wall of the CELLS deep under the same castle, " + A6_MURI[nome] + ". Few big shapes, easy to read in the "
            "dark. No bricks, no regular blocks, no chains, no doors, no windows, no plants, no moss, no light from inside. "
            "The dark band on top stays in the same place and just as tall. " + VOLUME + "Keep EXACTLY the size and the "
            "position of the piece. The piece repeats side by side with itself: what leaves its right edge comes back on its left "
            "edge. " + GRANA_72)


def muro_celle() -> Image.Image:
    return rifatto("Grounds/ambientazione6/RandomWalls/wall_horizontal_1", sfondo=MAGENTA)()


def prompt_pezzo_celle(cosa: str) -> str:
    return ("Pixel art wall piece for a dark top-down adventure game in three-quarter view: the image shows a piece of the wall of "
            "the prison cells deep under an old castle, where children were locked up for crying: a dark band on top (the top of the "
            "wall seen from above), big rough wet blue-green stones, streaks of white salt like dried tears, a low crust of salt "
            "at the foot. Draw the SAME piece with " + cosa + ". Sad and quiet, never gory: no blood, no wounds. " + VOLUME +
            "Keep EXACTLY the dark top band, the stones, the salt at the foot, the size and the position of the piece, and keep "
            "everything unchanged near the left and right edges, so pieces join side by side. " + GRANA_72)


# Una prigione per bambini: li hanno chiusi in un'idea di uomo che non è la loro. Ogni pezzo lo dice da solo, senza testo.
A6_SPECIALI = {
    "sagoma": "a deep NICHE carved right through the stones, exactly centered, half of the piece wide and as tall as the wall face, "
              "cut in the exact outline of a BIG GROWN MAN standing at attention: round head, very broad square shoulders, thick arms, "
              "straight legs, black inside, with a thin clean pale chiseled edge all around so that the man shape is unmistakable. At "
              "the very bottom of that big black man shape sits ONE tiny CHILD hugging his knees, face hidden, in a pale "
              "green hooded jacket, far too small for the shape: he reaches only the knees of the man",
    "manine": "a small low square PRISON WINDOW, exactly centered, half of the piece wide, in a frame of pale cut stone, with FOUR thick "
              "vertical iron bars, pure black behind them; TWO small pale child's HANDS hold on to two of the bars, tiny fingers "
              "wrapped around them, clearly visible and light against the black. No face",
    "giorni": "exactly NINE big pale scratched TALLY GROUPS counting the days, each one four thick upright strokes crossed by a fifth slanted "
              "stroke, each group one sixth of the piece wide, crooked and uneven, scratched deep by a child with a nail, in three "
              "rows in the lower two thirds of the stones because the child could not reach higher; and under them, clear and white, TWO "
              "small child's HANDPRINTS of salt side by side, each one sixth of the piece wide",
    "disegno": "a big CHILD'S DRAWING in white chalk on the stones, naive wobbly lines, exactly centered, three quarters of the "
               "piece wide: a small smiling stick child holding the hand of a very big stick man with a moustache; the face of "
               "the big man has been furiously scribbled out with chalk, and the line of their joined hands is broken by a gap",
    "metro": "a wooden HEIGHT CHART fixed to the stones, exactly centered: a tall pale plank with notches, and at its top, near the top "
             "band, a heavy iron crown-like clamp in the shape of a curled black MOUSTACHE; down at the bottom third of the plank "
             "many little notches all crowded at the SAME low height, scratched again and again by a child who never got taller; "
             "next to the plank a tiny pair of high stilts made of two sticks leaning on the wall",
}
# Contro il muro, alti come lui: ci si passa davanti.
A6_ARREDI = {
    "gabbia": "one IRON CAGE as tall as the wall, standing against it, exactly centered: a cage made of pale riveted iron hoops and bars bent "
              "in the exact shape of a BIG GROWN MAN: a round barred head with a thick curled iron MOUSTACHE welded on it, enormous barred "
              "shoulders and chest, barred arms with closed fists, barred legs. Inside the big chest and belly of the cage, clearly "
              "visible behind few and widely spaced bars, sits ONE small sad CHILD hugging his knees, pale face, messy brown hair, bright "
              "green hooded jacket. The child fills less than half of the cage",
    "lettino": "a tiny iron COT for a small child, chained to the wall by two chains, exactly centered, seen from the front: a thin grey "
               "straw mattress with a hollow in the shape of a small curled-up child, a crumpled pale blue blanket, and on the pillow a "
               "honey-yellow TEDDY BEAR whose mouth is sewn shut with a big black X of thread",
}
A6_OGGETTI = {
    # la luce: niente fuoco, qui non c'è mai stato caldo
    "lucina-lanterna": ("a child's NIGHT LIGHT: a round lantern of dull tin on a short iron stand, pierced all over with small "
                        "holes in the shape of STARS and one crescent MOON, and from every hole comes a cold bright INDIGO-BLUE light, "
                        "almost white in the middle. No fire, no flame, no orange, no yellow", "HALF", "height"),
    # ai lati del portone d'uscita, il braccio a destra come le altre: lo strumento fa lo specchio e la versione al minimo
    "lanterna": ("a small child's NIGHT LIGHT hanging from a short plain iron bracket on its RIGHT side: a round lantern of pale dull tin with a "
                 "little ring on top, pierced with a few big holes in the shape of STARS and one crescent MOON, and from every hole "
                 "comes a cold bright INDIGO-BLUE light, almost white in the middle. Few and big holes. No fire, no flame, no "
                 "orange, no yellow", "HALF", "height"),
    # a terra, ci si cammina sopra
    "terra-barchette": ("THREE little PAPER BOATS folded from old handwritten letters, cream paper with thin lines of faded ink, one "
                        "with a broken red wax seal still on it, lying close together, one tipped on its side, seen from above at "
                        "three-quarter view, much wider than tall", "TWO THIRDS", "width"),
    "terra-orso-seduto": ("a child's worn TEDDY BEAR sitting slumped on the floor, seen from the front: honey-yellow plush, a VERY BIG "
                          "round head as large as its body, round ears, two big black button eyes, a big pale cream muzzle, and "
                          "across the whole muzzle ONE huge thick black X of thread that sews its mouth shut, as wide as the muzzle, four "
                          "bold straight strokes, the clearest thing in the picture; an iron shackle with a short chain around one foot", "HALF",
                          "height"),
    "terra-bambola": ("a RAG DOLL with yellow wool plaits and a faded pink dress lying face up on the floor, half covered by two loose stones that "
                      "had hidden her, one stone moved aside, seen from above at three-quarter view, much wider than tall", "TWO THIRDS",
                      "width"),
    # il riflesso del Ghost nelle pozzanghere: chi era prima
    "riflesso-bambino": ("ONE small sad CHILD about nine years old sitting on the ground and hugging his knees, seen from the front, looking at us "
                         "with big wet eyes, pale face, messy light brown hair, a green hooded jacket with a leather belt, short blue "
                         "trousers, red-brown boots", "HALF", "height"),
}


# L'acqua ricorda chi c'era: nella stanza il pezzo è vuoto, nel riflesso c'è il bambino. I due disegni devono combaciare, quindi
# il secondo nasce dal primo.
A6_COPPIA = ("Redraw this pixel art image EXACTLY as it is, same shape, size, position, colors and pixel size, pixel for pixel, with one "
             "single change: {cosa}. Everything else stays identical. Sad and quiet, never gory. No outline, no gradients, no "
             "dithering, no anti-aliasing, no blur, no text; what is flat pure magenta #FF00FF stays flat pure magenta.")
A6_COPPIE = {
    "arredo-gabbia-orso": ("a6-arredo-gabbia", "20261225-195537-1.png", "1024x1536",
                           "the child is gone; in his place, sitting on the floor of the cage behind the same bars, there is only a small "
                           "honey-yellow TEDDY BEAR, and the inside of the chest around it is dark and empty"),
    "speciale-sagoma-vuota": ("a6-speciale-sagoma", "20261225-195553-1.png", "1024x1024",
                              "the child is gone; the man-shaped niche is completely empty and black down to the salt, and at its "
                              "foot, where he sat, there is only a pair of tiny red-brown child's boots standing side by side"),
    "speciale-manine-vuota": ("a6-speciale-manine", "20261225-195548-1.png", "1024x1024",
                              "the two hands are gone; behind the same iron bars there is only black darkness"),
    "arredo-lettino-bimbo": ("a6-arredo-lettino", "20261225-195620-1.png", "1024x1536",
                             "a small CHILD with messy brown hair and a green hooded jacket lies asleep curled up in the hollow of the "
                             "mattress, hugging the teddy bear, half covered by the pale blue blanket"),
}


def prompt_oggetto_celle(nome: str) -> str:
    cosa, largo, lato = A6_OGGETTI[nome]
    return ("Pixel art game object for a dark top-down adventure game in three-quarter top-down view, inside the prison cells "
            "under an old castle, where children were locked up for crying: " + cosa + ". Sad and quiet, never gory. " +
            OGGETTO_FORGIA.replace("a wall of the same forge: soot-blackened brick and dark wrought iron",
                                   "a wall of the same prison: wet blue-green stone and white salt")
            .format(largo=largo, lato=lato))


def muro_e_pavimento_celle() -> Image.Image:
    return muro_e_pavimento_forgia("ambientazione6")


def prompt_arredo_celle(nome: str) -> str:
    return (prompt_arredo_forgia(nome, A6_ARREDI).replace("brick and iron wall of the forge of an old castle", "wet stone wall of the prison "
            "cells under an old castle, where children were locked up for crying").replace("iron-plate floor", "stone floor")
            .replace("worn oak, pale worn iron, tan leather. ", "pale worn iron, faded cloth. Sad and quiet, never gory. "))


# Le stesse due saracinesche della forgia (stesse misure, così `saracinesca` le alza), nella pietra e nel sale delle celle.
A6_PORTE = {
    "wall_ingresso_closed": "The jambs and the low heavy arch are big rough uncut wet blue-green STONES with deep dark joints, a few thick "
                            "streaks of white salt running down them like dried tears and a low crust of salt at the foot. Between "
                            "them a PORTCULLIS of pale worn grey iron, exactly where it is in the first image, with the SAME "
                            "bars in the same places; through the big square gaps between the bars only pure black #000000 darkness",
    "wall_uscita_closed": "The jambs and the low heavy arch are big square blocks of pale dirty salt-crusted grey STONE, paler than the "
                          "wall around, with streaks of white salt running down from the arch like dried tears. Between them the solid "
                          "door of a PRISON CELL that slides upward, exactly where the door is in the first image: thick nearly BLACK "
                          "iron plates with rivets, plain and dark, no handle, no lock, no chain, no gaps",
}


def prompt_porta_celle(nome: str) -> str:
    return ("Pixel art wall piece for a dark top-down adventure game in three-quarter view, inside the prison cells under an old castle: a "
            "gateway in the wall. Keep EXACTLY the silhouette, size and position of the first image, which is only the shape to keep: "
            "the two jambs, the arch on top, the doorway between them. " + A6_PORTE[nome] + ". No brick, no rust red, no fire, no "
            "light. The stone and the salt like the wall of the second image. " + VOLUME + GRANA_72)


A6_PILASTRO = ("Pixel art wall piece for a dark top-down adventure game in three-quarter view: the first image is only the shape to keep, a "
               "narrow square pillar. Redraw it with EXACTLY the same silhouette, size and position as a rough square PILLAR of FOUR big "
               "uncut wet blue-green stones piled one on the other, the corner of the prison wall of the second image: the same dark "
               "band on top as the wall, just as tall; deep dark joints between the stones; one single long streak of white SALT "
               "running down like a dried tear; at the foot the same low crust of white salt. Sober. Same colors and pixel size as "
               "the second image. " + VOLUME + GRANA_72.replace("72 pixels wide and 72", "30 pixels wide and 72"))


# Il deposito della cera (ambientazione 7): qui finiscono le candele dei bambini scesi prima. Ogni candela è uno di loro: i
# mozziconi sono arrivati in fondo, quelle alte le ha spente qualcuno, e si riaccendono quando Mark passa. Il modello disegna i
# muri spenti; le fiammelle le mette il gioco sugli stoppini.
A7_MATERIALI = {
    "cera": "one thick layer of old CANDLE WAX that was poured over a floor again and again and has gone solid: warm ivory and pale "
            "honey, dull, with soft rounded overlapping flows, a few smooth drips and tiny specks of black soot. No candles, no "
            "wicks, no footprints, no cracks",
    "pietra": "one single slab of dark old CELLAR STONE, warm dark grey-brown, almost black, rough, with soot in its pores and a few "
              "slightly lighter worn patches. No joints, no edges, no cracks",
    "nerofumo": "one single slab of STONE blackened by centuries of candle SOOT, very dark warm brown-black, velvety and matt, with a "
                "few slightly lighter grey-brown scuffs. No joints, no edges, no cracks",
}
A7_MURI = {
    "scaffali": "made of TWO deep wooden SHELVES of soot-blackened oak, one above the other, running from edge to edge, black dark behind them, "
                "crammed with CANDLES that are all OUT: thick ivory candles of very different heights standing side by side, most of "
                "them burnt down to low wide stubs, and on each shelf exactly TWO tall straight ones, hardly used, much taller "
                "than the rest, each with a clear black wick; wax has run over the front of the shelves in long pale drips; at the foot of the "
                "wall the wax has piled up in a low smooth crust",
    "colate": "made of TWO deep wooden SHELVES of soot-blackened oak, one above the other, running from edge to edge, black dark behind them, "
              "with CANDLES that are all OUT, half drowned in the wax of the others: big pale ivory cascades of wax hang from the "
              "shelves like curtains, low wide stubs stand in them, and on each shelf exactly TWO tall straight candles, "
              "hardly used, much taller than the rest, each with a clear black wick; at the foot of the wall the wax has piled up in a low "
              "smooth crust",
}


def prompt_muro_cera(nome: str) -> str:
    return ("Pixel art wall piece for a dark top-down adventure game in three-quarter view: the image shows a piece of "
            "a stone wall of an old castle, with a dark band on top (the top of the wall seen from above). Redraw it as "
            "a piece of the wall of the WAX STORE deep under the same castle, " + A7_MURI[nome] + ". Few big shapes, easy to read in the "
            "dark: each candle is at least one twelfth of the piece wide. NO flames, no light, nothing glows. No metal, no books, no "
            "bottles, no plants. The dark band on top stays in the same place and just as tall. " + VOLUME + "Keep EXACTLY the size and the "
            "position of the piece. The piece repeats side by side with itself: what leaves its right edge comes back on its left "
            "edge. " + GRANA_72)


def muro_cera() -> Image.Image:
    return rifatto("Grounds/ambientazione7/RandomWalls/wall_horizontal_1", sfondo=MAGENTA)()


def prompt_pezzo_cera(cosa: str) -> str:
    return ("Pixel art wall piece for a dark top-down adventure game in three-quarter view: the image shows a piece of the wall of "
            "the wax store deep under an old castle: a dark band on top (the top of the wall seen from above), two shelves of "
            "soot-blackened oak full of old candles that are all out, a crust of wax at the foot. Draw the SAME piece with " + cosa +
            ". NO flames, nothing glows. Sad and quiet, never gory. Everything that matters stays in the upper two thirds of the "
            "wall face. " + VOLUME + "Keep EXACTLY the dark top band, the size and the position of the piece, and keep the ends of the "
            "shelves unchanged near the left and right edges, so pieces join side by side. " + GRANA_72)


# I muri speciali che i livelli 14, 16, 17 e 18 usano (il loro numero nei `.mark` sta in `CERA_SPECIALI`).
A7_SPECIALI = {
    "sola": "a deep arched STONE NICHE in place of the middle of the shelves, exactly centered, half of the piece wide, edged by pale cut "
            "stone, black inside, and in it, alone, ONE single tall slender ivory CANDLE that is OUT, almost whole, with a black wick, standing "
            "on a small saucer: it is as tall as two thirds of the niche. Nothing else in the niche",
    "nomi": "a deep square STONE NICHE in place of the middle of the shelves, exactly centered, two thirds of the piece wide, black inside, "
            "with a plain pale stone ledge, and on the ledge TWO thick ivory CANDLES side by side, both OUT: the left one tall and whole, with "
            "a column of small letters carved by hand all down its side (unreadable, like tiny dark scratches), the right one burnt "
            "down to a low stub that still shows only the very last carved letter",
    "padri": "a tall row of THREE identical polished BRASS CANDLESTICKS on a clean shelf of dark oak in place of the old candles, exactly "
             "centered, together two thirds of the piece wide and as tall as half of the wall face: every candlestick has a stern "
             "curled brass MOUSTACHE as its handles, and carries a big white candle that is PERFECT, brand new, never lit, with a white "
             "wick. No wax drips here, no dust",
    "spegnitoio": "a huge black iron CANDLE SNUFFER, exactly centered, in the UPPER half of the wall face: the upper shelf is empty and clean in the "
                  "middle, and there stands ONE very small thin ivory candle; right above it, coming out of the wall on a thick black iron arm, an "
                  "enormous heavy iron cone, open at the bottom, a third of the piece wide, is coming down over it: the tip of the tiny candle is "
                  "already inside the cone, the rest of the candle is clearly seen below its rim. The whole cone and the candle stay "
                  "between the top band and the upper shelf. The lower shelf stays full of old candles",
    "due": "a deep arched STONE NICHE in place of the middle of the shelves, exactly centered, half of the piece wide, edged by pale cut "
           "stone, black inside, and in it TWO tall ivory CANDLES of slightly different height, both OUT, standing close and leaning against each "
           "other, tied together in the middle by a few turns of plain brown STRING, their wax melted into one single foot. No ribbon, no "
           "blue, no red",
}
A7_OGGETTI = {
    # la lucina: nessuna lanterna, sono mozziconi che ardono ancora
    "lucina": ("a tall MOUND of old melted candle WAX, as tall as a child, pale ivory and honey, narrow, grown drip after drip around "
               "a black iron candle stand, and on its top THREE thick short candle stubs still BURNING, close together, the middle one "
               "higher, each with a big bright warm orange-yellow flame; long smooth drips run down its sides to a wide foot", "HALF", "height"),
    "lanterna": ("a small wall SCONCE of plain black iron: a small wall plate on the left, a short straight arm going to the right, and at "
                 "its end a little black iron saucer overflowing with pale wax drips, with one thick short ivory candle and a warm "
                 "orange-yellow flame, big and bright. No glass", "A QUARTER", "height"),
    # a terra, ci si cammina sopra
    "terra-cesta": ("a small round WICKER BASKET tipped over on its side, spilling a dozen short burnt-down ivory CANDLE STUBS with "
                    "black wicks on the floor, seen from above at three-quarter view, much wider than tall. No flames", "TWO THIRDS", "width"),
    "terra-torta": ("a small round BIRTHDAY CAKE on a plate, white icing gone grey with dust, one slice missing, with NINE thin little "
                    "candles in pale colors standing on it, all OUT, never blown out by anybody: burnt down to different heights, their "
                    "wax run over the icing; seen from above at three-quarter view, much wider than tall. No flames", "TWO THIRDS", "width"),
    "terra-scarpa": ("ONE small child's ankle BOOT of red-brown leather with untied laces, standing half sunk in a wide low puddle of "
                     "solid ivory candle wax that has closed around it, seen from above at three-quarter view, much wider than tall",
                     "TWO THIRDS", "width"),
    # Contro il muro, larghi quasi quanto lui: ci si passa davanti. Chiesti sul muro, come nelle altre ambientazioni, il modello
    # si portava dietro lo scaffale.
    "arredo-calderone": ("a wide low iron CAULDRON on three short legs, seen from the front, full to the rim of old pale ivory WAX gone solid, long "
                         "drips down its sides, and in the wax, half sunk and leaning, a dozen old candle stubs thrown in to be melted "
                         "down again; a long wooden paddle stands in it. No fire under it, no steam", "THREE QUARTERS", "width"),
    "arredo-stampi": ("a sturdy oak TABLE seen from the front, much wider than deep, and on it, tilted towards us, a big shallow wooden MOULD TRAY with "
                      "SIX long upright grooves side by side: lying in FIVE of them one brand new slender white CANDLE each, all "
                      "identical, clean, with a short white wick, and the sixth groove is still EMPTY. No ribbons, no red, no lock, nothing "
                      "hanging", "THREE QUARTERS", "width"),
}


def prompt_oggetto_cera(nome: str) -> str:
    cosa, largo, lato = A7_OGGETTI[nome]
    return ("Pixel art game object for a dark top-down adventure game in three-quarter top-down view, inside the wax store under an old "
            "castle, where the candles of children who came before end up: " + cosa + ". Sad and quiet, never gory. " +
            OGGETTO_FORGIA.replace("a wall of the same forge: soot-blackened brick and dark wrought iron",
                                   "a wall of the same store: soot-blackened oak shelves and ivory candle wax")
            .format(largo=largo, lato=lato))


# Due battenti di legno fra stipiti di pietra: la cera del deposito li ha quasi sigillati. Quelli dell'uscita sono quasi neri
# perché catene di ruggine e lucchetto d'ottone ci si leggano sopra.
A7_PORTE = {
    "wall_ingresso_closed": "between the jambs, a double door of old soot-darkened brown oak planks seen from the inside, CLOSED, meeting in the "
                            "middle, with two black iron bands on each leaf and small black iron handles, a thin crust of ivory wax at its foot",
    "wall_uscita_closed": "between the jambs, a heavy solemn double door of nearly BLACK oak planks, CLOSED, meeting in the middle, with two black "
                          "iron bands on each leaf, plain and dark; NO wax on the leaves",
}


def prompt_porta_cera(nome: str) -> str:
    return ("Pixel art wall piece for a dark top-down adventure game in three-quarter view, inside the wax store under an old castle: a great "
            "doorway in the wall. Keep EXACTLY the silhouette, size and position of the first image, which is only the shape to keep: the "
            "two jambs, the arch on top, the doorway between them. The jambs and the arch are big blocks of warm dark grey-brown stone, "
            "blackened by soot, and thick pale ivory candle WAX has run down over the arch and along both jambs in long heavy drips; "
            + A7_PORTE[nome] + ". No candles, no flames, no light. The wax and the oak like the wall of the second image. " + VOLUME +
            GRANA_72)


A7_PORTA_APERTA = ("The image shows a doorway with a closed double door between two stone jambs covered in candle wax. Draw the SAME piece with "
                   "the SAME door, but its two leaves wide OPEN, swung back flat against the jambs, each leaf seen at a steep angle so it "
                   "looks narrow, and through the opening only pure black darkness, down to the bottom of the opening. Jambs, arch, "
                   "wax, wood, colors, size, position and pixel size exactly as in the image. No outline, no gradients, no "
                   "dithering, no anti-aliasing, no blur, no text, flat pure magenta #FF00FF outside the piece.")

A7_PILASTRO = ("Pixel art wall piece for a dark top-down adventure game in three-quarter view: the first image is only the shape to keep, a "
               "narrow square pillar. Redraw it with EXACTLY the same silhouette, size and position as a square PILLAR of warm dark "
               "grey-brown stone blackened by soot, between the shelves of the second image: the same dark band on top as the wall, "
               "just as tall; thick pale ivory candle WAX has run down over its front in three long heavy drips of different length, and "
               "at the foot it has piled up in the same low crust as the wall. No candles, no flames. Sober, few big shapes. Same colors "
               "and pixel size as the second image. " + VOLUME + GRANA_72.replace("72 pixels wide and 72", "30 pixels wide and 72"))


# Il Ventre del Padre (ambientazione 8): il castello è un corpo che vive dei bambini murati nelle sue colonne. Le vene di piombo sono del Padre,
# fredde e livide; il caldo è solo dei bambini. Niente rosso acceso, che è del muro fragile. I bambini sono di pietra, vestiti, col
# cappuccio del rito: macabro, mai sangue.
A8_CARNE = ("smooth dull wine-brown STONE that looks like the inside of a living body: soft swollen folds, polished like skin, warm dark "
            "mauve-brown, matt, never bright red")
# Le tinte unite sembravano «arcade» (Francesco, 27/12/2026): la carne ha fibre, pori, lividi, pieghe che scendono nel nero.
A8_REALE = ("old STONE that has become living FLESH, painted realistically with a lot of fine detail and a wide range of tones: bundles of tight muscle "
            "fibres that run in different directions, deep wrinkled creases that fall into near black, thin pale tendons, pores and small pits, "
            "colors that keep changing from place to place: dark oxblood, dusty mauve, bruised violet, greyish dead patches, a few ochre stains. "
            "Desaturated and dark, like an old master painting, never flat, never one single color, never bright red")
A8_PAVIMENTI = {
    "fibre": "the floor of a huge body: " + A8_REALE + ". Low wide swellings and hollows give it relief, trodden smooth and paler on top, and a few "
             "cracks show that it is still stone",
    "mani": "the floor of a huge body: " + A8_REALE + ". Low wide swellings give it relief; and here and there, scattered, from BELOW the skin a "
            "few small child HANDS with spread fingers and one small FACE with closed eyes faintly press up against it, stretched over by the "
            "skin, no color of their own, barely emerging, noticed only at a second look",
}


def prompt_pavimento_ventre(nome: str) -> str:
    return ("Pixel art texture for a dark top-down adventure game, seen from straight above: " + A8_PAVIMENTI[nome] + ". No veins, no blood, no "
            "organs, no holes, no objects. It fills the whole image edge to edge, with no border, no frame, no vignette, evenly lit from above with "
            "real depth: every crease has a shaded and a lit side, no reflections, no light gradient across the image. The texture is TILEABLE: "
            "what leaves the right edge comes back on the left edge, what leaves the bottom comes back on top. VERY FINE pixel art, drawn exactly "
            "as if the whole image were only 288 pixels wide and 288 pixels tall. No outline, no dithering, no anti-aliasing, no blur, no text.")


A8_MATERIALI = {
    "carne": "one single slab of " + A8_CARNE + ", with a few very soft shallow folds and slightly paler worn patches. No veins, no joints, "
             "no cracks, no blood, no holes",
    "vene": "one single slab of " + A8_CARNE + ", and under its surface a net of raised VEINS of dull blue-grey LEAD, branching like the veins on "
            "the back of an old hand: one thick vein and four or five thinner ones that split off it. No blood, no cracks, no holes",
    "osso": "one single slab of old STONE that looks like BONE: dusty grey-ivory, dark in its fine pores, worn smooth. No joints, no edges, no cracks",
}
A8_MURI = {
    "costole": "made of " + A8_CARNE + ", held by FOUR thick vertical curved RIBS of dusty grey-ivory bone-like stone, evenly spaced, that rise from the "
               "foot of the wall and bend forward under the top band like the ribs of a huge chest; between the ribs the stone skin sinks "
               "back into shadow, crossed by a few thin raised blue-grey LEAD veins",
    "vene": "made of " + A8_CARNE + " in big soft vertical folds, like a throat, with no straight line anywhere; over the folds climb raised VEINS of dull "
            "blue-grey LEAD, one thick trunk rising from the foot of the wall and splitting into four or five branches towards the top",
}


A8_MURI |= {
    "costole-reali": "made of " + A8_REALE + "; it is held by FOUR thick vertical curved RIBS of old bone, evenly spaced, that rise from the foot of the "
                     "wall and bend forward under the top band like the ribs of a huge chest: the bone is cracked, stained, porous, yellow-grey with dark "
                     "brown in its cracks, and thin wet membranes stretch from the ribs to the flesh; between the ribs the flesh sinks back into deep "
                     "shadow, its fibres pulled tight, crossed by a few thin raised blue-grey LEAD veins",
    "vene-reali": "made of " + A8_REALE + ", in big heavy hanging folds like the inside of a throat, with no straight line anywhere; over the folds climb "
                  "raised knotted VEINS of dull blue-grey LEAD, half sunk in the flesh, one thick trunk rising from the foot of the wall and splitting "
                  "into four or five branches towards the top, each with a dark line of shadow beside it",
}


def prompt_muro_ventre(nome: str) -> str:
    return ("Pixel art wall piece for a dark top-down adventure game in three-quarter view: the image shows a piece of a stone wall of an old "
            "castle, with a dark band on top (the top of the wall seen from above). Redraw it as a piece of the wall of the deepest place "
            "under the same castle, called the FATHER'S BELLY, " + A8_MURI[nome] + ". Macabre and solemn, never gory: no blood, no organs, no teeth. Few "
            "big shapes, easy to read in the dark. Nothing glows. The dark band on top stays in the same place and just as tall. " + VOLUME +
            "Keep EXACTLY the size and the position of the piece. The piece repeats side by side with itself: what leaves its right edge "
            "comes back on its left edge. " + GRANA_72)


# Tre modi di murare un bambino, da confrontare nel gioco: lo stesso bambino addormentato, sul muro e in una colonna.
A8_BAMBINI = {
    "membrana": "a CHILD walled up INSIDE, pressing outwards from behind the stone skin as if it were a stretched membrane: the big round face, with closed "
                "eye hollows, small nose and open mouth, and TWO small open HANDS with spread fingers beside it, all bulging in strong relief under "
                "the taut smooth skin, which stretches in tight folds between the face and the hands. The skin is unbroken: we never see the "
                "child, only his shape pushing from the other side",
    "fuso": "a small CHILD grown INTO the stone, half swallowed by it: his big pale head with closed eyes, asleep, in the raised HOOD of a faded green "
            "jacket, one shoulder and one arm in its sleeve hanging out, small open hand; everything else has already become part of the wall. "
            "He is turning into dusty grey stone, and blue-grey lead VEINS run from the wall over his cheek, his sleeve and his hand, holding him "
            "like roots",
    "controluce": "a big smooth oval BLISTER of thin translucent stone skin, the color of dark amber and old rose, like a hand held in front of a lamp, and "
                  "curled up INSIDE it the clear dark SILHOUETTE of a small hooded child, knees drawn up, head bowed, and ONE small hand with spread "
                  "fingers resting flat against the inside of the skin, darker and sharper than the rest because it touches it. Thin veins cross "
                  "the blister",
}
A8_TONO = "Macabre, sad and unsettling, never gory: no blood, no wounds, no bones of the child, no teeth. The child is fully dressed. "


def prompt_bambino_nel_muro(nome: str) -> str:
    return ("Pixel art wall piece for a dark top-down adventure game in three-quarter view: the image shows a piece of the wall of the deepest place "
            "under an old castle, the Father's Belly: a dark band on top (the top of the wall seen from above), stone like the inside of a body, "
            "bone-like stone ribs, lead veins. Draw the SAME piece with " + A8_BAMBINI[nome] + ". He is exactly centered between two ribs that open wide "
            "to make room for him, and he is BIG: he fills the whole height of the wall face and at least half of its width, the head alone a "
            "third of the piece wide, so he is understood at a glance in the dark. " + A8_TONO + "Nothing glows. " + VOLUME +
            "Keep EXACTLY the dark top band, the size and the position of the piece, and keep everything unchanged near the left and right edges, so "
            "pieces join side by side. " + GRANA_72)


def prompt_colonna(nome: str) -> str:
    return ("Pixel art game object for a dark top-down adventure game in three-quarter top-down view: one single free-standing thick COLUMN that holds up "
            "the castle, in the deepest place under it, the Father's Belly. It is made of the same materials as the wall in the reference image: dull "
            "wine-brown stone like living flesh, bone-like grey-ivory ribs that climb around it, blue-grey lead veins that rise from its wide foot. "
            "A broad round capital seen slightly from above on top. The WHOLE front of the shaft, from the capital to the foot, is " + A8_BAMBINI[nome] + ". He is "
            "HUGE compared to the column: he fills all of its shaft, his head alone is three quarters as wide as the column, so he is "
            "understood at a glance in the dark. The column is swollen around him. " + A8_TONO + "Nothing glows. Nothing behind it, "
            "no floor, no shadow on the ground. The column is squat and massive, only one and a half times taller than wide, centered, and fills the image height. " + VOLUME +
            "VERY FINE pixel art, drawn exactly as if the image were only 100 pixels tall, then scaled up 10 times: every pixel a perfect square of "
            "one flat color. NO black outline: edges are a darker shade of their own color. No gradients, no dithering, no anti-aliasing, no blur, "
            "no text, fully transparent background.")


# Lo stesso pezzo col bambino sveglio: l'ultima posa del risveglio, che Retro Diffusion disegna con pochi colori.
A8_SVEGLI = {
    "fuso": ("20261227-104257-2.png", "the child is AWAKE: his eyes are wide OPEN, two big pale shining eyes with dark pupils looking straight at "
             "the viewer, frightened; his mouth is a little open; and his arm is lifted, the open HAND with spread fingers reaching out towards the "
             "viewer in front of his chest, asking for help. Same hood, same face, same clothes, same veins"),
    "controluce": ("20261227-104301-1.png", "the child inside the blister has turned to face the viewer: a clear dark hooded silhouette from the "
                   "front, head and shoulders close to the skin, BOTH small open hands with spread fingers pressed flat against the inside of the skin at "
                   "the two sides of his head, almost black and very sharp; two faint pale eyes shine under the hood; the skin around him is brighter amber"),
}


def muro_ventre() -> Image.Image:
    return grezza_scelta("a8-muro-costole", "20261227-104148-1.png")()


def muro_ventre_reale() -> Image.Image:
    return grezza_scelta("a8-muro-costole-reali", "20261227-111008-2.png")()


# L'ingresso è una cassa toracica che si richiude alle spalle di Mark; l'uscita due battenti di piombo quasi neri, perché catene di
# ruggine e lucchetto d'ottone ci si leggano sopra.
A8_PORTE = {
    "wall_ingresso_closed": "between the jambs, a double gate made of BONE, CLOSED: each of the two leaves is a row of FIVE thick curved horizontal RIBS, "
                            "one above the other, that start from the jamb and meet in the middle with those of the other leaf like interlaced "
                            "fingers; the bone is old, cracked, yellow-grey; through the gaps between the ribs only pure black #000000 darkness",
    "wall_uscita_closed": "between the jambs, a heavy solemn double door of nearly BLACK dull LEAD plates, CLOSED, meeting in the middle, each leaf cast in "
                          "one piece with two raised horizontal bands, dented, with old runs of molten lead at its foot, plain and dark, no "
                          "handle, no lock, no chain, no gaps",
}


def prompt_porta_ventre(nome: str) -> str:
    return ("Pixel art wall piece for a dark top-down adventure game in three-quarter view, in the deepest place under an old castle, which is "
            "alive: a great doorway in the wall, like a THROAT. Keep EXACTLY the silhouette, size and position of the first image, which is only "
            "the shape to keep: the two jambs, the arch on top, the doorway between them. The two jambs and the arch are two huge old curved "
            "RIB bones, cracked, stained, porous, yellow-grey, that rise from the floor and join over the doorway, wrapped at their sides by "
            + A8_REALE + "; " + A8_PORTE[nome] + ". No faces, no hands, no skulls, no blood, no light. The bone and the flesh like the wall of "
            "the second image. " + VOLUME + GRANA_72)


A8_PORTA_APERTA = ("The image shows a doorway with a closed double door between two huge rib bones. Draw the SAME piece with the SAME door, but its "
                   "two leaves wide OPEN, swung back flat against the jambs, each leaf seen at a steep angle so it looks very narrow, and through "
                   "the opening only pure black darkness, down to the bottom of the opening. Jambs, arch, flesh, colors, size, position and "
                   "pixel size exactly as in the image. No outline, no gradients, no dithering, no anti-aliasing, no blur, no text, flat pure "
                   "magenta #FF00FF outside the piece.")

# Il muro fragile: una cicatrice, chiusa male, dietro cui arde qualcosa. Il segno, uguale ovunque, è la luce nelle crepe.
A8_FRAGILE = ("Pixel art wall piece for a dark top-down adventure game in three-quarter view: the image shows a piece of a wall in the deepest place "
              "under an old castle, which is alive: a dark band on top (the top of the wall seen from above), old rib bones, wine-brown stone "
              "flesh. Draw the SAME piece with its middle part torn open long ago and closed badly: the two ends stay EXACTLY as they are (each "
              "one sixth of the width), and between them there are NO ribs, only a thin crust of dead, dry, ash-grey stone skin, a big SCAR from "
              "the top band down to the foot, sagging, broken like dry mud into a dozen big crooked plates; the gaps between the plates are "
              "open CRACKS that GLOW hot orange-red from embers inside the wall. No bricks, no iron, no rivets, no metal. " + VOLUME +
              "Keep EXACTLY the dark top band, the size and the position of the piece, and keep everything unchanged near the left and right "
              "edges, so pieces join side by side. " + GRANA_72)

A8_OGGETTI = {
    # la lucina: tre braccia di bambini che dal pavimento reggono il fuoco
    "lucina": ("THREE thin stone ARMS of children, rising straight up from a small swollen knot of wine-brown stone flesh on the floor, twisted around each "
               "other like a stem, with torn cloth sleeves, and on top their open HANDS hold up together a small shallow bowl of dull dark "
               "LEAD in which a big open FIRE burns, bright warm amber and yellow, never red; tall and narrow, as tall as a child",
               "HALF", "height"),
    "lanterna": ("a small wall SCONCE: a round lump of wine-brown stone flesh on the left, and out of it, going to the right, a child's thin pale "
                 "grey stone forearm in a torn sleeve, whose HAND holds upright one short thick ivory candle with a big bright warm "
                 "orange-yellow flame. No metal, no glass", "A QUARTER", "height"),
    # a terra, ci si cammina sopra
    "terra-sedia": ("one big heavy old high-backed wooden ARMCHAIR of a father, dark carved oak with a worn leather seat, EMPTY, tipped over and lying on "
                    "its back on the floor, and thin blue-grey LEAD veins have grown over its legs and hold it down; seen from above at "
                    "three-quarter view, much wider than tall", "TWO THIRDS", "width"),
    "terra-soldatini": ("five old toy LEAD SOLDIERS of a child, big, simple, dull blue-grey lead with faint traces of worn paint, lying in a "
                        "heap on the floor, half melted together into one puddle of lead, only ONE still standing upright, alone; seen "
                        "from above at three-quarter view, much wider than tall", "TWO THIRDS", "width"),
}


def prompt_oggetto_ventre(nome: str) -> str:
    cosa, largo, lato = A8_OGGETTI[nome]
    return ("Pixel art game object for a dark top-down adventure game in three-quarter top-down view, in the deepest place under an old castle, "
            "the Father's Belly, where stone has become living flesh: " + cosa + ". " + A8_TONO +
            OGGETTO_FORGIA.replace("a wall of the same forge: soot-blackened brick and dark wrought iron",
                                   "a wall of the same place: wine-brown stone flesh, old yellow-grey rib bones and blue-grey lead veins")
            .format(largo=largo, lato=lato))


# Il bambino della colonna, sveglio: come nei muri, l'animazione parte da qui e si legge al contrario.
A8_COLONNE_SVEGLIE = {
    "fuso": ("20261227-105125-2.png", "the child is AWAKE: his head is up, his eyes wide OPEN, two big pale shining eyes with dark pupils looking straight at the "
             "viewer, frightened, the mouth a little open, and his arm is lifted, the open HAND with spread fingers reaching out towards the "
             "viewer in front of his chest"),
    "controluce": ("20261227-105128-2.png", "the child inside the blister has turned to face the viewer: a clear dark hooded silhouette from the front, close to the skin, BOTH "
                   "small open hands with spread fingers pressed flat against the inside of the skin at the two sides of his head, almost "
                   "black and very sharp, two faint pale eyes under the hood; the skin around him is brighter glowing amber"),
}


A8_PILASTRO = ("Pixel art wall piece for a dark top-down adventure game in three-quarter view: the first image is only the shape to keep, a narrow "
               "square pillar. Redraw it with EXACTLY the same silhouette, size and position as a PILLAR of dusty grey-ivory bone-like stone, "
               "like a thick vertebra or the root of a rib, standing between the ribs of the wall of the second image: the same dark band on top "
               "as the wall, just as tall; under it the bone is swollen and knotted, then a smooth shaft with one deep shaded groove, "
               "and one raised blue-grey LEAD vein that climbs around it; at the foot it widens and sinks into wine-brown stone like flesh. "
               "Sober, few big shapes, no faces, no skulls, no blood. Same colors and pixel size as the second image. " + VOLUME +
               GRANA_72.replace("72 pixels wide and 72", "30 pixels wide and 72"))


# Il giardino cresciuto (ambientazione 9, livello 21): il giardino del livello 1 dopo tanti anni, di giorno. Le siepi che i padri
# squadravano sono cresciute come volevano. Gli stessi pezzi, riconoscibili: ogni prompt parte da quello del livello 1. È l'unica
# ambientazione in piena luce, quindi il volume e i colori vivi stanno nel disegno.
A9_GIORNO = ("on a bright clear early summer morning, full DAYLIGHT, warm sun from the upper left. Rich, vivid, realistic pixel art with real volume "
             "and depth: many tones of green, from warm yellow-green where the sun hits to deep cool blue-green in the shade, leaves in "
             "clusters of different sizes, never flat, never one single color, never dark or gloomy. ")
A9_GRANA = ("VERY FINE pixel art, drawn exactly as if this piece were only 72 pixels wide and 72 pixels tall, then scaled up 12 times: every pixel "
            "a perfect square of one flat color. No outline, no gradients, no dithering, no anti-aliasing, no blur, no text, fully transparent "
            "background outside the piece.")
A9_PRATI = {
    "fiori": "a wild MEADOW that nobody has mown for many years: tall soft grass in thick tufts bent in different directions, clover, and wild flowers "
             "scattered at random, a few white daisies, small yellow buttercups, some violet-blue cornflowers and a couple of red poppies; flowers are small "
             "and sparse, the grass is the protagonist",
    "erba": "a wild MEADOW that nobody has mown for many years: tall soft grass in thick tufts bent in different directions, some paler dry stalks, clover "
            "and low broad leaves, only very few tiny white daisies",
}
A9_SIEPI = {
    "selvatica": "long new shoots and whole branches stick out in every direction, the top is wavy and uneven, the square shape made by the shears is "
                 "completely lost, and small white flowers have opened here and there",
    "rose": "a wild climbing ROSE has grown all through it, with thorny arching canes and many open pale pink and white roses in loose clusters, and "
            "shoots stick out from the uneven top",
    "edera": "IVY and bindweed with white trumpet flowers have climbed over it and hang down in curtains, an old forgotten bird's nest sits "
             "in a fork, and shoots stick out from the uneven top",
    "alta": "it has grown into a dense wall of small trees, a few thin twisted trunks can be seen low down in the shade between the leaves, and thick round "
            "bunches of leaves bulge out above",
}
A9_CANCELLI = {
    # l'uscita del livello 1, qui l'ingresso; l'ingresso del livello 1, qui l'uscita
    "wall_ingresso_closed": ("wall_uscita_closed", "a wrought-iron double gate, CLOSED, between two square grey stone pillars. The iron is completely eaten by orange-brown "
                             "RUST, a few bars are bent, the stone is cracked and covered in green moss and yellow lichen, thick ivy has climbed "
                             "over the pillars and hangs from their caps, brambles have wound around the lower bars"),
    "wall_uscita_closed": ("wall_ingresso_closed", "a small wrought-iron double gate, CLOSED, under an arch of hedge. The arch is no longer trimmed: it has grown wild, thick and "
                           "uneven, full of open pale pink climbing roses, with shoots hanging down; the iron is eaten by orange-brown RUST and "
                           "one thin bramble with leaves has wound around the bars"),
}


def prompt_prato(nome: str) -> str:
    return ("Pixel art texture for a top-down adventure game, seen from straight above: " + A9_PRATI[nome] + ", " + A9_GIORNO +
            "It fills the whole image edge to edge, evenly, with no border, no vignette, no path, no objects, no bare earth, no center of interest, no light "
            "gradient across the image. The texture is TILEABLE: what leaves the right edge comes back on the left edge, what leaves the bottom "
            "comes back on top. VERY FINE pixel art, drawn exactly as if the whole image were only 288 pixels wide and 288 pixels tall. No outline, "
            "no dithering, no anti-aliasing, no blur, no text.")


def prompt_siepe_cresciuta(nome: str) -> str:
    return ("Pixel art wall piece for a top-down adventure game in three-quarter view: the image shows a horizontal piece of a trimmed boxwood hedge wall "
            "in a castle garden, at night under the snow. Draw the SAME piece of hedge MANY YEARS LATER, in summer, no snow at all: nobody has "
            "trimmed it any more and it has grown WILD and free: " + A9_SIEPI[nome] + "; tall grass grows at its foot, " + A9_GIORNO +
            "The front face falls into a cooler shade towards the foot. It fills the image from the left edge of the original piece to its right edge with "
            "leaves, without gaps, so pieces join side by side; same position, same width, only the top is a little taller and uneven. " + A9_GRANA)


def prompt_cancello_cresciuto(nome: str) -> str:
    return ("Pixel art wall piece for a top-down adventure game in three-quarter view: the image shows a gateway of a castle garden at night under the "
            "snow. Draw the SAME gateway MANY YEARS LATER, in summer, no snow at all, abandoned: " + A9_CANCELLI[nome][1] + ". It must still be "
            "recognized at a glance as the same gateway, " + A9_GIORNO + "Through the bars, between them, everything is transparent. Keep EXACTLY the "
            "position and size of the gate, its bars, its jambs and its arch. No chains, no padlock, no lantern. " + A9_GRANA)


A9_CHIOMA = ("Pixel art texture for a top-down adventure game, seen from straight above: the top of a dense wild thicket, hedges and small trees grown "
             "together for many years without anybody trimming them, " + A9_GIORNO + "Round bunches of leaves of different sizes, each with a sunlit "
             "side on the upper left and a deep shaded side, dark gaps between them, a few sprays of small white blossom and one or two pink wild "
             "roses, sparse. The texture fills the whole image edge to edge, evenly, no border, no ground, no trunk, no center of interest, "
             "TILEABLE on all sides. VERY FINE pixel art, drawn exactly as if the whole image were only 288 pixels wide and 288 pixels tall. No "
             "outline, no dithering, no anti-aliasing, no blur, no text.")


A9_CANCELLI_SCELTI = {"wall_ingresso": "20261227-140434-2.png", "wall_uscita": "20261227-140422-2.png"}
A9_CANCELLO_APERTO = ("The image shows a gateway with a closed, rusty wrought-iron double gate, overgrown, in full daylight. Draw the SAME gateway with its two "
                      "leaves wide OPEN, swung back flat against the two sides, so each leaf is seen almost edge-on, a narrow rusty strip next to its "
                      "jamb; the whole opening between them is EMPTY and transparent. Everything else, the jambs, the arch, the leaves, the flowers, "
                      "stays identical, in the same position and size. " + A9_GRANA)
# Il solco: la madre ha camminato avanti e indietro fino a consumare l'erba. Stretto come una persona sola, o sembra una strada.
A9_SOLCO = ("Pixel art texture for a top-down adventure game, seen from straight above: the image shows a wild meadow. Draw the SAME meadow, with the same "
            "grass, the same flowers and the same colors, crossed from the left edge to the right edge by ONE narrow FOOTPATH, perfectly horizontal, "
            "exactly at half of the height, and only ONE TENTH of the image high: the bare earth trodden by the steps of one single person who walked to "
            "and fro on the same line for years. Compact warm light-brown earth, smooth and slightly hollow in the middle, irregular soft edges where the "
            "grass bends over it from both sides, a few flattened blades and two or three tiny daisies that are starting to grow back in the middle. It must "
            "leave the left edge at exactly the same height at which it reaches the right edge. No stones, no gravel, no footprints, no wheel tracks. "
            "VERY FINE pixel art, drawn exactly as if the whole image were only 288 pixels wide and 288 pixels tall. No outline, no dithering, no "
            "anti-aliasing, no blur, no text.")
A9_CIUFFI = {
    "spighe": "one thick TUFT of tall wild grass with a few golden seed heads, blades fanning out from one base",
    "erba": "one low dense TUFT of soft green wild grass, blades fanning out and drooping at the sides",
    "margherite": "one TUFT of tall grass with four white DAISIES with yellow hearts on long stems, at different heights",
    "papaveri": "one TUFT of tall grass with two big red POPPIES and one bud on long thin stems",
    "fiordalisi": "one TUFT of tall grass with four violet-blue CORNFLOWERS on long thin stems",
    "soffione": "one TUFT of tall grass with two round white fluffy DANDELION clocks on long stems and one yellow dandelion flower",
}
A9_OGGETTI = {
    # il cavallino di Mark («ne avevamo due uguali», livello 12): l'albero che ci è cresciuto attraverso dice da solo quanto tempo è passato
    "cavallino": ("a child's old wooden ROCKING HORSE, big and simple, seen from the side, its head to the left: weathered grey-brown wood with a "
                  "few flakes of old red paint left on the saddle, green moss on its back, one rocker sunk in the grass; and a young TREE has "
                  "grown right up THROUGH the middle of it over the years: a slender trunk comes out of its broken back, lifting and tilting the horse "
                  "a little, and opens above it in a round crown of fresh bright green leaves with small white blossoms", "NINE TENTHS", "height"),
    "giacca": ("a man's old heavy dark-green hooded JACKET, a big grown-up jacket, lying forgotten on the ground, spread open with its two sleeves "
               "stretched out, faded by many years of sun and rain, half covered with soft bright green MOSS; blades of grass and three white daisies "
               "have grown through it, and from its breast pocket hangs the end of a sky-BLUE ribbon; seen from above at three-quarter view, much "
               "wider than tall, no person", "TWO THIRDS", "width"),
    "cassetta": ("an old small wooden CASHBOX with its lid broken open, rotten grey planks with rusty iron corners, half sunk in the grass and full to "
                 "the brim of many identical dull blue-grey LEAD KEYS, big and simple, a few fallen in front of it; moss, two small mushrooms and "
                 "little yellow flowers grow around and inside it; seen from above at three-quarter view, wider than tall", "HALF", "width"),
    "lanterna": ("a small old wrought-iron wall LANTERN hanging from a short curled bracket that comes out on the left, the iron all eaten by "
                 "orange-brown rust, its little roof covered with moss, one glass pane missing, one thin ivy shoot wound around the "
                 "bracket, and inside it one short candle with a small warm yellow flame", "A QUARTER", "height"),
}
A9_ISOLATO = ("No outline, no gradients, no dithering, no anti-aliasing, no blur, no text, no ground, no cast shadow, fully transparent background, "
              "the whole object inside the image with empty space all around.")


def prompt_ciuffo(nome: str) -> str:
    return ("Pixel art game object for a top-down adventure game in three-quarter view: " + A9_CIUFFI[nome] + ", standing alone in the middle of the image, "
            "seen slightly from above, " + A9_GIORNO + "The colors of the grass like the meadow of the image. As tall as HALF of the image. Chunky pixel "
            "art, drawn exactly as if the tuft were only 28 pixels tall: every pixel a perfect square of one flat color, few big blades and "
            "few big flowers that read at a glance. " + A9_ISOLATO)


def prompt_oggetto_cresciuto(nome: str) -> str:
    cosa, quanto, lato = A9_OGGETTI[nome]
    return ("Pixel art game object for a top-down adventure game in three-quarter top-down view, in the garden of an old castle abandoned for many years: "
            + cosa + ", " + A9_GIORNO + f"The object takes about {quanto} of the image {lato}, centered. Chunky pixel art: every pixel a perfect square of one flat "
            "color, about 10 image pixels wide, few big shapes that read at a glance. Same style, palette, light and level of detail as the reference "
            "image (a hedge of the same garden). " + A9_ISOLATO)


def prompt_oggetto_forgia(nome: str) -> str:
    cosa, largo, lato = A5_OGGETTI[nome]
    return ("Pixel art game object for a dark top-down adventure game in three-quarter top-down view, inside the forge of an "
            "old castle: " + cosa + ". " + OGGETTO_FORGIA.format(largo=largo, lato=lato))


def prompt_pezzo_forgia(cosa: str) -> str:
    return ("Pixel art wall piece for a dark top-down adventure game in three-quarter view: the image shows a piece of the "
            "wall of the forge of an old castle: a dark iron band on top (the top of the wall seen from above), a riveted iron "
            "strap, courses of soot-blackened red-brown bricks, a low skirting of dark iron plates at the foot. Draw the SAME "
            "piece with " + cosa + ". " + VOLUME + "Keep EXACTLY the dark top band, the bricks, the iron skirting, the size and "
            "the position of the piece, and keep everything unchanged near the left and right edges, so pieces join side by "
            "side. " + GRANA_72)


# I muri speciali che i livelli 9 e 10 usano (il loro numero nei `.mark` sta in `FORGIA_SPECIALI`). Niente luce né brace: la luce rossa è solo
# del muro fragile.
A5_SPECIALI = {
    "maschere": "THREE identical iron FACE MASKS of a stern grown MAN hanging side by side from one thick iron rail, exactly "
                "centered, filling the brick courses, each one a quarter of the piece wide: heavy pale hammered iron, square jaw, "
                "big curled moustache in relief, empty BLACK eye holes, no mouth. The three faces are the same face, forged on "
                "the same mould",
    "corazza": "a big iron MUSCLE BREASTPLATE hanging from an iron peg, exactly centered, half of the piece wide: pale hammered "
               "iron, the enormous chest and the belly muscles of a strong man embossed in it, broad shoulders, empty neck and arm "
               "holes in black. Hanging low beside it on the right, on its own peg, the SAME breastplate in a tiny size, for a "
               "small child, one third as tall",
    "attrezzi": "a blacksmith's TOOL RAIL, exactly centered, three quarters of the piece wide: a thick iron bar fixed to the "
                "bricks with FIVE big tools hanging from it, clearly separate and simple in shape: long tongs, a heavy hammer, "
                "an even bigger hammer, a horseshoe, long curved pincers. Pale worn steel and light ash wood handles",
    "cappa": "a cold FORGE HEARTH built into the wall, exactly centered, two thirds of the piece wide: a big sloping hood of "
             "riveted iron plates at the top, and under it a wide square black opening with pale fireclay bricks around it, and "
             "inside, on the sill, a heap of dead grey-white ash and black coal. The fire is OUT: no embers, no glow, no red",
}
# Le parole dei muri fragili, disegnate dal modello sul pezzo liscio: incise dal codice erano troppo regolari per essere
# state scavate a mano (Francesco, 25/12/2026).
A5_SCRITTE = {
    "scalpello": "HACKED into the plaster with a hammer and chisel by an unskilled hand: thick, crooked, wedge-shaped strokes, wide "
                 "at one end and pointed at the other, letters of different sizes standing at different heights, chipped edges, "
                 "small cracks running out of the corners of the letters",
}


def prompt_scritta_forgia(parola: str, modo: str) -> str:
    return ("Pixel art wall piece for a dark top-down adventure game in three-quarter view: the image shows a crumbling patch of "
            "loose orange bricks in the brick wall of an old forge, with a blank slab of plaster across its middle. Draw the SAME "
            "piece with the single word \"" + parola + "\" in capital letters " + A5_SCRITTE[modo] + ". The word fills the whole "
            "slab from its left edge to its right edge and nearly from top to bottom, and it can be read at a glance. The plaster is "
            "now almost BLACK, charred by soot, and the strokes are cut right through it: inside them glow bright yellow-orange "
            "embers, the brightest thing in the image. Spelled exactly " + " ".join(parola) + f", {len(parola)} letters. Keep EXACTLY "
            "everything outside the slab as it is, the size and the position of the piece. " + GRANA_72)


def fragile_liscio() -> Image.Image:
    return Image.open(GREZZE / "a5-fragile-intero" / "20261225-175739-4.png").convert("RGBA")


# Gli arredi a muro della forgia, col metodo di quelli dell'atrio: al posto delle incudini che chiudevano la cella, cose
# appoggiate al muro e per terra che non fermano nessuno (Francesco, 25/12/2026).
A5_ARREDI = {
    "banco": "a heavy blacksmith's WORKBENCH of thick old oak, as wide as the whole piece, standing on the floor with its back "
             "against the wall: on its top a small iron ANVIL with a horn in the middle, a hammer lying beside it and an iron vice at "
             "one end; under the top two open shelves with iron bars and horseshoes; behind the top a low back board with a "
             "pair of tongs hanging on it. The plain wall above stays visible",
    "armature": "a low dark oak STAND, as wide as the whole piece, standing on the floor with its back against the wall, holding THREE "
                "complete little SUITS OF ARMOR for small children side by side, each one filling a third of the width and clearly "
                "apart: a round steel helmet with an empty black face opening and a big curled brass MOUSTACHE riveted under it, right "
                "below it a pale polished steel breastplate with embossed muscles and round shoulder pads, and two tiny iron boots at "
                "the foot. Short, with big heads like small children. Behind them a solid almost BLACK oak board",
}


def muro_e_pavimento_forgia(ambientazione: str = "ambientazione5") -> Image.Image:
    """Come `muro_e_pavimento`, con muro e pavimento della forgia (o delle celle)."""
    fine = QUI.parent / "grafica" / "fine" / "Grounds" / ambientazione
    pezzo = Image.new("RGBA", ARREDO_TELA, MAGENTA)
    pezzo.alpha_composite(Image.open(fine / "Pavimento" / "pavimento_2.png").convert("RGBA"), (0, 36))
    pezzo.alpha_composite(Image.open(fine / "RandomWalls" / "wall_horizontal_1.png").convert("RGBA"), (0, 0))
    tela = Image.new("RGBA", (1024, 1536), MAGENTA)
    tela.paste(pezzo.resize((pezzo.width * 12, pezzo.height * 12), Image.NEAREST), (80, 120))
    return tela


def prompt_arredo_forgia(nome: str, arredi: dict[str, str] | None = None) -> str:
    return ("Pixel art for a dark top-down adventure game in three-quarter view: the image shows a piece of the "
            "brick and iron wall of the forge of an old castle, with a dark band on top (the top of the wall seen from above), and below it a strip of the "
            "iron-plate floor. Draw " + (arredi or A5_ARREDI)[nome] + ". Its front edge stands on the floor a short step in front of the wall. Same "
            "width, position and scale as the piece in the image. Big simple shapes in materials clearly LIGHTER than the wall "
            "behind: worn oak, pale worn iron, tan leather. " + VOLUME + "Then paint EVERYTHING that is not the furniture flat "
            "pure magenta #FF00FF: the wall, the floor and the background all become magenta, only the furniture remains. VERY FINE "
            "pixel art, drawn exactly as if the image were only 72 pixels wide, then scaled up 12 times: every pixel a perfect "
            "square of one flat color. No fire, no embers, no outline, no gradients, no dithering, no anti-aliasing, no blur, no text, no "
            "shadow on the floor.")


# Il muro fragile, col campo della parola liscio: su questo pezzo il modello scrive poi le parole (`a5-scritta-…`).
A5_FRAGILE = (
    "its middle part walled up badly long ago: between the two ends of the piece, which stay EXACTLY as they are (each one sixth of "
    "the width), the iron band on top, the strap and the skirting are missing, and there is only a thin crumbling patch of old "
    "loose bright orange-red bricks, laid crooked, a little lower than the rest of the wall, with ragged top. Across the middle of "
    "the patch, as wide as the patch and one third of the height of the piece, a flat smooth slab of old pale dusty PLASTER, "
    "completely blank and even, with no marks. All around the slab the joints between the loose bricks are open CRACKS that "
    "GLOW hot orange from embers inside the wall"
)
# Un pilastro a ogni angolo dei muri: una colonna di ghisa squadrata.
A5_PILASTRO = ("Pixel art wall piece for a dark top-down adventure game in three-quarter view: the first image is only the shape "
               "to keep, a narrow square pillar. Redraw it with EXACTLY the same silhouette, size and position as a heavy "
               "square PILLAR of dark wrought iron, the kind that holds up the corner of a wall in the forge of the second "
               "image: the same dark iron band on top as the wall, just as tall; under it the same riveted iron strap; a plain "
               "shaft of thick iron plate with a raised edge on each side and only two pairs of big rivets; at the foot a "
               "square iron base as tall as the skirting of the wall, with a little brown rust. Sober. Same colors and pixel size as "
               "the second image. " + VOLUME + GRANA_72.replace("72 pixels wide and 72", "30 pixels wide and 72"))
# Ingresso e uscita: due saracinesche che salgono nell'arco (`pulisci-immagini.py`, `saracinesca`). Le lastre dell'uscita sono quasi
# nere perché catene di ruggine e lucchetto d'ottone ci si leggano sopra; oltre le sbarre dell'ingresso c'è il nero.
A5_PORTE = {
    "wall_ingresso_closed": "The two jambs are dark soot-blackened brick pillars with iron corner straps and big rivets, joined on "
                            "top by a low heavy arch of dark iron. Between them an iron PORTCULLIS, lowered down to the ground: "
                            "exactly five thick square vertical bars ending in points at the bottom, crossed by exactly four thick "
                            "horizontal bars, with a round rivet at every crossing; through the big square gaps between the bars "
                            "only pure black #000000 darkness",
    "wall_uscita_closed": "The two jambs are huge riveted beams of dark wrought iron with rust in the corners, joined on top by a "
                          "massive low iron arch with big round rivets. Between them a solid GATE that slides upward, lowered "
                          "down to the ground: one single slab made of three wide horizontal plates of nearly BLACK iron, one "
                          "above the other, each with a row of big rivets along its top edge; plain and dark, no handle, no lock, "
                          "no chain, no gaps",
}


def prompt_porta_forgia(nome: str) -> str:
    return ("Pixel art wall piece for a dark top-down adventure game in three-quarter view, inside the forge of an old castle: a "
            "great gateway in the wall. Keep EXACTLY the silhouette, size and position of the first image, which is only the "
            "shape to keep: the two jambs, the arch on top, the doorway between them. " + A5_PORTE[nome] + ". No wood, no pale "
            "stone, no fire, no light. The brick and the iron like the wall of the second image. " + VOLUME + GRANA_72)


# id -> (prompt, formato, immagini di riferimento). Con riferimenti la chiamata è un edit.
# Le scene dei menu (22/12/2026): illustrazioni intere, non sprite. La grezza scelta diventa
# public/assets/images/menu/<nome>.webp (qualità 88) senza riportarla alla griglia: ha più dettaglio del gioco, apposta.
# Il lato sinistro resta buio per le voci (src/ui/menuScene.ts, dove sta anche il punto della fiamma di ogni scena).
STILE_MENU = (
    "Highly detailed pixel art title-screen illustration for a dark fairy-tale adventure video game, 16-bit era style "
    "taken to high resolution: fine square pixels on a regular grid, as if the whole image were 640 pixels wide, limited "
    "palette, crisp edges, no anti-aliasing, no blur, no photographic gradients (light falls off in visible pixel bands). "
    "Wide 16:9 landscape composition. No text, no letters, no logo, no frame, no user interface. "
    "The boy is exactly the character of the reference image: a 10-year-old with messy chestnut-brown hair, a green hooded "
    "jacket, navy trousers and red-brown boots, holding a single lit white candle. "
)
SPAZIO_MENU = (
    " The LEFT 45% of the image must stay very dark and calm, almost empty, because the title and the menu will be written "
    "over it; everything important is on the right."
)
STENDARDO_MENU = "dark red heraldic banners with a simple golden curled moustache as their only emblem"
# nome: (vista di Mark come riferimento, scena)
SCENE_MENU = {
    "castello": ("back", "Night, heavy snow falling. The boy, small and alone, seen from behind, stands in the snow in the "
                 "lower right in front of an enormous, oppressive stone castle that rises beyond the top of the image. The "
                 "great dark wooden gate is open just a crack and inside is pure black. Stone masks of grown men with big "
                 f"moustaches hang on the facade around the gate, looking down at him, with {STENDARDO_MENU} below them. "
                 "Only a line of small child footprints in the snow, going in, none coming out. The warm candle light is a "
                 "small orange pool against cold blue moonlit snow and stone."),
    "ombra": ("front", "Inside the castle: the boy stands at the lower right on a cream and wine-red checkered marble floor, "
              "small, looking worried, his candle held up. Behind him, on a tall wall of grey-beige limestone blocks with "
              f"{STENDARDO_MENU}, the candle casts HIS shadow, but the shadow is not that of a child: it is the huge, "
              "looming, broad-shouldered silhouette of a grown man with a big moustache, bent over him, filling the wall. "
              "Warm orange candle light, deep black corners."),
    "discesa": ("back", "The boy, small, seen from behind, stands at the top of an immense stone staircase that descends, "
                "turning, into a bottomless dark shaft inside an old castle. Far below, floor after floor, faint glows get "
                "redder and dimmer; on the lower landings, almost hidden, tiny pairs of glowing yellow and violet eyes look "
                "up at him. A child's lost shoe on a step. The stone arches down there look like ribs. His candle is the "
                "only warm light."),
}


# La fine del gioco: di giorno e senza candela in mano, quindi con uno stile e un riferimento suoi. Cosa trova fuori resta aperto: nessuno.
MENU_FINE = STILE_MENU.replace("a dark fairy-tale adventure", "a melancholic fairy-tale adventure").replace(
    ", holding a single lit white candle. ", ". His hands are EMPTY: he holds nothing. ") + (
    "Early summer morning, full daylight, everything overgrown: many, many years have passed. The boy, small and alone, seen from behind, has just "
    "walked out through an old rusty iron garden gate, wide open and swallowed by wild roses, at the right of the image. In front of him a narrow "
    "trodden path fades into a wide sunlit valley of tall grass and wildflowers; in the pale hazy distance, the roofs of a small village with grown "
    "trees coming out of them and no smoke, no people, no animals. In the grass behind him, near the gate, one small white candle stands on the ground, "
    "still lit. Warm golden light, long quiet, bittersweet, not sad and not happy. No other people anywhere. "
    "The LEFT 45% of the image is the deep, dark, calm green shade under big overgrown hedges and branches, almost empty, because the title and the menu "
    "will be written over it; everything important is on the right.")


def mark_grande(vista: str, frame: str = "player_{}_iddle_1"):
    def f() -> Image.Image:
        fig = Image.open(QUI.parent / "grafica" / "fine" / "Player" / f"{frame.format(vista)}.png").convert("RGBA")
        fig = fig.crop(fig.getbbox())
        k = 900 // fig.height
        tela = Image.new("RGBA", (1024, 1024))
        tela.paste(fig.resize((fig.width * k, fig.height * k), Image.NEAREST), ((1024 - fig.width * k) // 2, 60))
        return tela
    return f


# Le tavole che spiegano una regola nuova, prima del livello in cui serve (src/ui/ruleCards.ts): tre riquadri in una pagina
# del libro della prova. La grezza scelta diventa public/assets/images/regole/<nome>.webp (qualità 88).
# La prima è nata da sola (`spiega-candela`, poi `spiega-candela-verde`); le altre prendono da lei cornice, Mark e inquadratura.
TAVOLA_SCELTA = RIFERIMENTI / "tavola-scelta.png"


def figure_grandi(*percorsi: str):
    """Le stesse figure viste da più lati, affiancate e ingrandite."""
    def f() -> Image.Image:
        tela = Image.new("RGBA", (1024 * len(percorsi), 1024))
        for i, percorso in enumerate(percorsi):
            fig = Image.open(QUI.parent / "grafica" / "fine" / f"{percorso}.png").convert("RGBA")
            fig = fig.crop(fig.getbbox())
            k = max(1, 900 // max(fig.size))
            tela.paste(fig.resize((fig.width * k, fig.height * k), Image.NEAREST), (1024 * i + (1024 - fig.width * k) // 2, 60))
        return tela
    return f


STILE_TAVOLA = (
    "Highly detailed pixel art illustration for a dark fairy-tale adventure video game, 16-bit era style taken to high resolution: fine "
    "square pixels on a regular grid, as if the whole image were 640 pixels wide, limited palette, crisp edges, no anti-aliasing, no blur. "
    "Wide 16:9 image. It is a page of an ancient illuminated book of rituals: dark aged parchment, painted like a medieval miniature in "
    "wine red, tarnished gold, ink black and candle orange. EXACTLY THREE tall panels side by side, same size, each with a thin "
    "tarnished-gold frame, telling one action from left to right; a small golden curled moustache ornament at the top center of the page is the only "
    "emblem. Few elements, big readable figures, dark background, the floor seen slightly from above, the same camera in all three panels. "
    "No text, no letters, no numbers, no arrows, no user interface. ")
TAVOLA_CANDELA = STILE_TAVOLA + (
    "Inside every panel it is night in a castle hall with a cream and wine-red checkered marble floor. "
    "The boy is exactly the character of the FIRST reference image: a 10-year-old with messy chestnut-brown hair, a green hooded jacket, navy "
    "trousers and red-brown boots, always holding his own lit white candle in one hand. "
    "The zombie is exactly the character of the SECOND reference image: a zombie child with teal-green skin, red stitched scars, "
    "glowing yellow eyes and a torn green hooded jacket, a little taller than the boy, slow and absent-minded, not ferocious. "
    "Panel 1: the boy crouches and sets a second lit white candle down on the floor; two tiles further right a zombie, walking by, turns "
    "its head towards the flame. Panel 2: the zombie stands bent over the candle on the floor and reaches for the flame with both hands, hypnotized; the boy "
    "waits in the dark at the left edge. Panel 3: the zombie is still bent over the candle, seen from behind, while the boy tiptoes past it and "
    "is already on the right side, looking back. ")
COME_LA_PRIMA = (
    "The FIRST reference image is another page of the same book: copy EXACTLY its parchment, its red and gold page frame, the moustache ornament, the position and size of "
    "its three panels, its pixel size, and the boy (face, hair, green hooded jacket, navy trousers, boots, his own lit candle with an orange flame in one hand). "
    "Do not copy its scenes. ")
# nome: (com'è il mostro, scena, riferimenti dopo la tavola scelta)
TAVOLE = {
    "scheletro": (
        "The SECOND reference image shows the monster from the front and from the side: a child's skeleton with faded shreds of a green jacket, violet eye lights, "
        "holding a candle stub that burns with a VIOLET flame. Copy it exactly. "
        "The place is a castle gallery at night: herringbone wooden floor, dark red damask walls with gloomy oval portraits in gold frames. "
        "Panel 1: the skeleton, seen from the side, stands and looks straight ahead to the RIGHT, a narrow straight beam of violet light going out of its eyes to the right; the "
        "boy tiptoes behind its back, on the left, unseen. Panel 2: the boy runs towards the right, frightened, looking back, and the skeleton runs "
        "after him close behind, arm stretched out, the violet beam straight on him. Panel 3: a big wall corner in the middle of the panel, seen from "
        "above: on the right of the corner the boy is pressed against the wall, hidden, holding his breath; on the left of the corner the skeleton has stopped and is "
        "turning away, its violet beam pointing away from the boy. ",
        ("Skeleton/skeleton_front_walking_1", "Skeleton/skeleton_side_walking_1")),
    "taurus": (
        "The SECOND reference image shows the monster from the front and from the side: an enormous bull that walks on four legs or stands as in the image, with the torn "
        "remains of a child's green hooded jacket burst open on it, and red eyes. Copy it exactly; it is much bigger than the boy. "
        "The place is a castle forge at night: black iron plates on the floor, sooty brick walls, small fires. "
        "Panel 1: the bull on the left, head down, scraping the floor, surrounded by an electric BLUE glow, stares at the boy who stands on the right, on the same "
        "straight line. Panel 2: the bull charges at full speed in a straight line to the right, blue glow and dust behind it, and the boy has just jumped aside, "
        "towards the viewer, out of its line, safe. Panel 3: the bull crashes through a cracked brick wall on the right, whose cracks glow incandescent RED, and bricks fly; "
        "the boy watches from the left the opening that is now a passage. ",
        ("Taurus/taurus_front_charge_1", "Taurus/taurus_side_charge_1")),
    "ghost": (
        "The SECOND reference image shows the monster from the front and from the side: the ghost of a child, as tall as the boy, pale and translucent, made of mint-green "
        "air with a hint of pink, floating without feet. Copy it exactly; it is sad, not evil. "
        "The place is an old prison corridor at night: damp grey-green stone, low doors, puddles on the floor. "
        "Panel 1: the boy walks to the right; the ghost comes out of the solid stone wall behind him, half of its body still inside the wall, its head turned towards his steps. "
        "Panel 2: the boy keeps walking, frightened, and the ghost follows him close behind, glowing brighter, one hand stretched towards him. "
        "Panel 3: the boy stands perfectly STILL, feet together, eyes shut, holding his breath, and the translucent ghost is passing right THROUGH his body "
        "without touching him, so that the boy is seen through it, looking ahead as if he were not there. ",
        ("Ghost/ghost_front_walking_1", "Ghost/ghost_side_walking_1")),
    "goblin": (
        "The SECOND reference image shows the monster from the front and from the side: a small goblin child, shorter than the boy, yellow-green. Copy it exactly; it is greedy "
        "and restless. The place is a castle wax store at night: dripping yellowish wax everywhere, shelves crowded with spent candle stubs. "
        "Panel 1: the boy runs to the right and the goblin runs after him, close, both hands stretched towards his candle. "
        "Panel 2: a second lit white candle stands on the floor and the goblin has thrown itself on it with both hands, greedy and happy, its flame and the light around it now "
        "YELLOW-GREEN (the color #caf076); the boy gets away on the right. Panel 3: in the floor there is a square pit with a chipped granite rim, black inside: the boy stands safe on the far "
        "right side of it, holding his candle up, and the goblin, running towards him with its eyes only on the light, has stepped over the edge and falls into the pit. ",
        ("Goblin/goblin_front_walking_1", "Goblin/goblin_side_walking_1")),
}


def tavola_scelta() -> Image.Image:
    return Image.open(TAVOLA_SCELTA).convert("RGBA").resize((2048, 1152), Image.NEAREST)


ASSET = {
    "spiega-candela": (TAVOLA_CANDELA, "2048x1152", [figure_grandi("Player/player_front_iddle_1"), figure_grandi("Zombie/zombie_front_walking_1")]),
    # La fiamma vista prende il colore del mostro, come nel gioco (Candle.see): una modifica della tavola scelta.
    "spiega-candela-verde": ("Edit this image. ONLY the light of the candle standing on the floor changes, in the SECOND and THIRD panels: there its "
                             "flame and the pool of light it casts on the floor and on the zombie are now eerie bright GREEN (the color #8bef5a), clearly green and no "
                             "longer orange. In the FIRST panel the candle on the floor stays warm orange. The candle in the boy's hand stays orange in all three "
                             "panels, and so do the candelabra. Everything else, frame, figures, poses, floor, windows, stays exactly as it is.",
                             "2048x1152", [grezza_scelta("spiega-candela-tavola", "20270101-223149-2.png")]),
    "spiega-botola": (STILE_TAVOLA + COME_LA_PRIMA + "The SECOND reference image is the page to draw: keep EXACTLY its three scenes, its figures, poses, floor, "
                      "trapdoor and pit, but inside the page frame of the first image. One change only: in the SECOND panel the flame of the candle on the trapdoor and the pool of "
                      "light around it are bright GREEN (the color #8bef5a), exactly like in the second panel of the first image; the cracks are dark, they do not glow. In the first panel that candle "
                      "is warm orange.", "2048x1152", [tavola_scelta, grezza_scelta("spiega-botola-tavola", "20270101-223151-1.png")]),
    # Il buco nel terzo riquadro ripeteva la tavola della botola: al suo posto ciò che ha solo il Goblin, è più lento di Mark.
    "spiega-goblin-lento": ("Edit this image. ONLY the THIRD panel (the right one) changes; the page, its frame, the moustache ornament and the first two panels stay exactly as they "
                            "are. New third panel, same wax store, same camera, same pixel size, same boy and same goblin: there is NO pit, the checkered floor is whole. The boy is "
                            "on the right, big and close to the viewer, walking calmly away to the right, safe, looking back over his shoulder, his lit candle with an orange flame in one hand. "
                            "The goblin is FAR behind him, small in the distance at the left end of the hall, plodding along tired and out of breath, its tongue out, one hand still stretched towards the "
                            "light. A long stretch of empty floor lies between them.", "2048x1152", [grezza_scelta("spiega-goblin", "20270101-224002-1.png")]),
    **{f"spiega-{n}": (STILE_TAVOLA + COME_LA_PRIMA + scena, "2048x1152", [tavola_scelta, figure_grandi(*figure)])
       for n, (scena, figure) in TAVOLE.items()},
    **{f"menu-{n}": (STILE_MENU + scena + SPAZIO_MENU, "2048x1152", [mark_grande(vista)])
       for n, (vista, scena) in SCENE_MENU.items()},
    "menu-fine": (MENU_FINE, "2048x1152", [mark_grande("back", "player_nocandle_{}_iddle_1")]),
    "a2-pavimento": (A2_PAVIMENTO, "1024x1024", [neve_scelta]),
    **{f"a2-facciata-{n}": (prompt_facciata_cortile(n), "1024x1024",
                            [castello_pixel("wall_special_4"),
                             siepe_di_oggi("wall_special_6", CORTILE_SPECIALI)])
       for n in A2_FACCIATA},
    **{f"cancello-giardino-{n}": (prompt_cancello(n, "the garden side"), "1024x1024",
                                  [siepe_di_oggi(n, CASTELLO_PIXEL),
                                   siepe_di_oggi("wall_horizontal_1", QUI.parent / "grafica/fine/Grounds/ambientazione2/RandomWalls")])
       for n in CANCELLO_STATI},
    # Aperto come modifica del chiuso scelto: generati a parte, i due cancelli erano disegni diversi.
    "cancello-giardino-aperto": ("The image shows a gateway with a closed black wrought-iron double gate between two "
                                 "snowy stone pillars. Draw the SAME piece with the SAME gate, but its two leaves wide "
                                 "OPEN, swung back flat against the pillars, each leaf seen at a steep angle so it looks "
                                 "narrow, and through the opening only darkness. Pillars, arch, snow, colors, size, "
                                 "position and pixel size exactly as in the image. No outline, no gradients, no "
                                 "dithering, no anti-aliasing, no blur, no text, fully transparent background.",
                                 "1024x1024", [grezza_scelta("cancello-giardino-wall_uscita_closed",
                                                             "20261202-192727-3.png")]),
    # Primo giro (maglie sottili, col lucchetto): «le catene sono mooolto sgranate» a 72 pixel. Maglie grosse come le
    # catene del cortile, e niente lucchetto (Effects/Lucchetto). Sono le catene di tutte le uscite (Effects/Catene).
    "cancello-giardino-catene": ("Pixel art overlay for a dark top-down adventure game: the image shows a closed "
                                 "wrought-iron gate between two stone pillars. Draw ONLY two very thick, heavy dark "
                                 "iron chains with BIG links (each link about as long as a seventh of the gate width, "
                                 "few links, chunky and bold) crossing in a big X over the two gate leaves, from corner "
                                 "to corner of the gate. NO padlock. Same position, same scale and same pixel size as "
                                 "the gate in the image, so the chains fit exactly on it. Everything that is not chain "
                                 "must be fully transparent: do not draw the gate, the stone or the background. Chunky "
                                 "pixel art, no outline, no gradients, no dithering, no anti-aliasing, no blur, no "
                                 "text.", "1024x1024", [grezza_scelta("cancello-giardino-wall_uscita_closed",
                                                                      "20261202-192727-3.png")]),
    # Le lanterne del cancello del giardino: quelle del portone sono passate al cortile.
    "lanterna-cancello": (LANTERNA_PORTONE.replace("the kind fixed above a castle door", "the kind fixed on the stone "
                                                   "pillars of a garden gate"), "1024x1024",
                          [rifatto("Grounds/ambientazione1/wall_uscita_closed"),
                           rifatto("Grounds/ambientazione1/Objects/Brazier/brazier_lit_1")]),
    "a2-massa": (A2_MASSA, "1024x1024", [rifatto("Grounds/ambientazione2/RandomWalls/wall_horizontal_1"),
                                         rifatto("Grounds/ambientazione2/Pavimento/pavimento_1")]),
    **{f"a2-muro-{n}": (prompt_muro_cortile(n), "1024x1024",
                        [siepe_di_oggi(n), rifatto("wall_special_6", cartella=CORTILE_SPECIALI)])
       for n in SIEPE_PEZZI},
    "chiave": (CHIAVE_LIVELLO, "1024x1024", [rifatto("Effects/Lucchetto/lucchetto"),
                                     rifatto("Grounds/ambientazione2/SpecialWalls/wall_special_3")]),
    "a2-sentiero-incrocio": (PAVIMENTO + "The tile shows a crossroads: " + A2_SENTIERO + " in four directions. The "
                             "first image is only a layout guide: the flat grey cross marks where the path goes and "
                             "how wide it is (two thirds of the tile). The snow must be exactly the snow of the second "
                             "image: same colors, same soft blue shadow marks. The third image is the stone paving to use for "
                             "the path: same flagstones, same colors, same detail.", "1024x1024",
                             [lambda: sagoma_incrocio(neve_cortile, A2_LARGHEZZA_SENTIERO), neve_cortile,
                              grezza_scelta("a2-lastricato-quadre", A2_LASTRE_SCELTE)]),
    **{f"a2-sentiero-gruppo-{g}": (prompt_gruppo_sentiero(), "1024x1024",
                                   [lambda g=g: sagoma_gruppo(g), grezza_scelta("a2-lastricato-quadre", A2_LASTRE_SCELTE),
                                    grezza_scelta("a2-sentiero-incrocio", "20261203-095110-1.png")])
       for g in A2_GRUPPI_SENTIERO},
    **{f"a2-lastricato-{k}": (A2_LASTRE.format(disposizione=v), "1024x1024",
                              [rifatto("Grounds/ambientazione2/RandomWalls/wall_horizontal_1")])
       for k, v in A2_DISPOSIZIONI.items()},
    **{f"a3-pavimento-marmo-{k}": (A3_MARMO.format(marmo=v), "1024x1024", []) for k, v in A3_MARMI.items()},
    **{f"a3-pietra-{k}": (A3_PIETRA.format(pietra=v), "1024x1024", []) for k, v in A3_PIETRE.items()},
    # Lo zoccolo dei muri: un marmo suo, più scuro del vino del pavimento («non identico al pavimento», Francesco).
    "a3-porta-wall_ingresso_closed": (prompt_porta_atrio("wall_ingresso_closed"), "1024x1024",
                                      [pezzo_pixel_72("wall_ingresso_closed"),
                                       rifatto("Grounds/ambientazione2/wall_uscita_closed", sfondo=MAGENTA),
                                       rifatto("Grounds/ambientazione3/RandomWalls/wall_horizontal_2", sfondo=MAGENTA)]),
    "a3-porta-wall_uscita_closed": (prompt_porta_atrio("wall_uscita_closed"), "1024x1024",
                                    [pezzo_pixel_72("wall_uscita_closed"),
                                     rifatto("Grounds/ambientazione3/RandomWalls/wall_horizontal_2", sfondo=MAGENTA)]),
    # Aperte come modifica delle chiuse scelte (17/12/2026), come il cancello del giardino: generate a parte, i battenti
    # uscivano con un altro disegno.
    **{f"a3-porta-{n.replace('closed', 'open')}": (
        "The image shows a doorway with a closed double door between two carved stone jambs. Draw the SAME piece "
        "with the SAME door, but its two leaves wide OPEN, swung back flat against the jambs, each leaf seen at a "
        "steep angle so it looks narrow, and through the opening only darkness. Jambs, arch, stone, plinth, colors, "
        "size, position and pixel size exactly as in the image. No outline, no gradients, no dithering, no "
        "anti-aliasing, no blur, no text, flat pure magenta #FF00FF outside the piece.",
        "1024x1024", [grezza_scelta(f"a3-porta-{n}", scelta)])
       for n, scelta in (("wall_ingresso_closed", "20261217-112540-2.png"),
                         ("wall_uscita_closed", "20261217-112544-2.png"))},
    # Le lanterne dell'uscita dell'atrio: lampade a olio (scelta di Francesco per le luci dell'atrio, 17/12/2026). Bronzo
    # scuro e non ottone: `pulisci-immagini.py lanterna-portone` riconosce la fiamma dai caldi chiari, e l'ottone lucido
    # al minimo diventerebbe vetro spento.
    "a3-lanterna": (LANTERNA_PORTONE.replace(
        "a small old iron wall lantern hanging from a short curled wrought-iron bracket, the kind fixed above a castle "
        "door, with a cap of snow on its little roof. Inside the glass burns one candle with a warm orange-yellow "
        "flame that makes the glass glow.",
        "a small old wall OIL LAMP of dark aged bronze, almost black, on a short curled bracket, the kind fixed beside "
        "a castle door indoors: a round oil reservoir with a tall clear glass chimney on top, and inside the chimney a "
        "small warm orange-yellow flame that makes the glass glow. No snow.").replace(
        "Chunky pixel art", "Rich, realistic pixel art with real volume, several tones for every material. Chunky "
        "pixel art"), "1024x1024",
        [rifatto("Grounds/ambientazione3/wall_uscita_closed"),
         rifatto("Grounds/ambientazione3/RandomWalls/wall_horizontal_2")]),
    **{f"ricordo-{n}": (prompt_ricordo(n), "1024x1024", [rifatto("Objects/Candle/candle_pack_1")]) for n in RICORDO},
    **{f"candela-{n}": (prompt_candela(n), "1024x1024", [scheda_mark]) for n in CANDELE},
    **{f"pacchi-{n}": (prompt_pacchi(n), "1536x1024", [scheda_mark]) for n in PACCHI},
    **{f"a3-oggetto-{n}": (prompt_oggetto_atrio(n), "1024x1024",
                           [rifatto("Grounds/ambientazione3/SpecialWalls/wall_special_3"),
                            rifatto("Grounds/ambientazione3/wall_uscita_closed")])
       for n in A3_OGGETTI},
    **{f"a3-arredo-{n}": (prompt_arredo_atrio(n), "1024x1536", [muro_e_pavimento]) for n in A3_ARREDI},
    **{f"a3-speciale-{n}": (prompt_speciale_atrio(n), "1024x1024",
                            [rifatto("Grounds/ambientazione3/RandomWalls/wall_horizontal_2", sfondo=MAGENTA)])
       for n in A3_SPECIALI},
    **{f"a4-legno-{k}": (A4_LEGNO.format(legno=v), "1024x1024", []) for k, v in A4_LEGNI.items()},
    **{f"a4-muro-{n}": (prompt_muro_galleria(n), "1024x1024",
                        [rifatto("Grounds/ambientazione3/RandomWalls/wall_horizontal_2", sfondo=MAGENTA)])
       for n in A4_MURI},
    **{f"a4-muro-consumata-{n}": (prompt_pezzo_galleria("the wallpaper worn by age: " + v), "1024x1024", [muro_galleria])
       for n, v in A4_CONSUMATA.items()},
    **{f"a4-speciale-{n}": (prompt_pezzo_galleria(v), "1024x1024", [muro_galleria]) for n, v in A4_SPECIALI.items()},
    "a4-pilastro": (A4_PILASTRO, "1024x1024", [sagoma_pilastro, muro_galleria]),
    **{f"a4-porta-{n}": (prompt_porta_galleria(n), "1024x1024", [pezzo_pixel_72(n), muro_galleria]) for n in A4_PORTE},
    **{f"a4-porta-{n.replace('closed', 'open')}": (
        "The image shows a doorway with a closed double door between two carved jambs. Draw the SAME piece with the SAME "
        "door, but its two leaves wide OPEN, swung back flat against the jambs, each leaf seen at a steep angle so it "
        "looks narrow, and through the opening only pure black darkness, down to the bottom of the opening. Jambs, arch, "
        "wood, gold, colors, size, position and pixel size exactly as in the image. No outline, no gradients, no "
        "dithering, no anti-aliasing, no blur, no text, flat pure magenta #FF00FF outside the piece.",
        "1024x1024", [grezza_scelta(f"a4-porta-{n}", scelta)])
       for n, scelta in (("wall_ingresso_closed", "20261224-162714-1.png"),
                         ("wall_uscita_closed", "20261224-162708-1.png"))},
    **{f"a4-oggetto-{n}": (prompt_oggetto_galleria(n), "1024x1024", [muro_galleria]) for n in A4_OGGETTI},
    **{f"a6-materiale-{k}": (A5_MATERIALE.format(cosa=v), "1024x1024", []) for k, v in A6_MATERIALI.items()},
    **{f"a6-muro-{n}": (prompt_muro_celle(n), "1024x1024",
                        [rifatto("Grounds/ambientazione3/RandomWalls/wall_horizontal_2", sfondo=MAGENTA)])
       for n in A6_MURI},
    **{f"a6-speciale-{n}": (prompt_pezzo_celle(v), "1024x1024", [muro_celle]) for n, v in A6_SPECIALI.items()},
    **{f"a6-arredo-{n}": (prompt_arredo_celle(n), "1024x1536", [muro_e_pavimento_celle]) for n in A6_ARREDI},
    **{f"a6-{n}": (A6_COPPIA.format(cosa=cosa), formato, [grezza_scelta(da, scelta)]) for n, (da, scelta, formato, cosa) in A6_COPPIE.items()},
    **{f"a6-oggetto-{n}": (prompt_oggetto_celle(n), "1024x1024", [muro_celle]) for n in A6_OGGETTI},
    **{f"a6-porta-{n}": (prompt_porta_celle(n), "1024x1024",
                         [rifatto(f"Grounds/ambientazione5/{n}", sfondo=MAGENTA), muro_celle]) for n in A6_PORTE},
    "a6-pilastro": (A6_PILASTRO, "1024x1024", [sagoma_pilastro, muro_celle]),
    **{f"a7-materiale-{k}": (A5_MATERIALE.format(cosa=v), "1024x1024", []) for k, v in A7_MATERIALI.items()},
    **{f"a7-muro-{n}": (prompt_muro_cera(n), "1024x1024",
                        [rifatto("Grounds/ambientazione3/RandomWalls/wall_horizontal_2", sfondo=MAGENTA)])
       for n in A7_MURI},
    **{f"a7-speciale-{n}": (prompt_pezzo_cera(v), "1024x1024", [muro_cera]) for n, v in A7_SPECIALI.items()},
    **{f"a7-oggetto-{n}": (prompt_oggetto_cera(n), "1024x1024", [muro_cera]) for n in A7_OGGETTI},
    **{f"a7-porta-{n}": (prompt_porta_cera(n), "1024x1024", [pezzo_pixel_72(n), muro_cera]) for n in A7_PORTE},
    **{f"a7-porta-{n.replace('closed', 'open')}": (A7_PORTA_APERTA, "1024x1024", [grezza_scelta(f"a7-porta-{n}", scelta)])
       for n, scelta in (("wall_ingresso_closed", "20261226-092950-2.png"), ("wall_uscita_closed", "20261226-092944-2.png"))},
    # un cono sopra una candela di due pixel sembrava una campana
    "a7-speciale-spegnitoio-candela": (
        "Redraw this pixel art image EXACTLY as it is, same shape, size, position, colors and pixel size, with one single change: the "
        "iron cone is smaller and hangs higher, right under its iron arm, and the little candle standing on the upper shelf under it is "
        "THREE times bigger: a thick pale ivory candle, clearly the brightest thing in the image, as wide as half of the cone and as tall as the "
        "cone, with drips of wax on its side; its top is hidden inside the cone that is snuffing it out. No flame, no light. Everything "
        "else stays identical. No outline, no gradients, no dithering, no anti-aliasing, no blur, no text; what is flat pure magenta "
        "#FF00FF stays flat pure magenta.", "1024x1024", [grezza_scelta("a7-speciale-spegnitoio", "20261226-093137-2.png")]),
    "a7-pilastro": (A7_PILASTRO, "1024x1024", [sagoma_pilastro, muro_cera]),
    **{f"a8-materiale-{k}": (A5_MATERIALE.format(cosa=v), "1024x1024", []) for k, v in A8_MATERIALI.items()},
    **{f"a8-muro-{n}": (prompt_muro_ventre(n), "1024x1024",
                        [rifatto("Grounds/ambientazione3/RandomWalls/wall_horizontal_2", sfondo=MAGENTA)])
       for n in A8_MURI},
    **{f"a8-porta-{n}": (prompt_porta_ventre(n), "1024x1024", [pezzo_pixel_72(n), muro_ventre_reale]) for n in A8_PORTE},
    **{f"a8-porta-wall_{porta}_open": (A8_PORTA_APERTA, "1024x1024", [grezza_scelta(f"a8-porta-wall_{porta}_closed", scelta)])
       for porta, scelta in (("ingresso", "20261227-112538-3.png"), ("uscita", "20261227-112534-2.png"))},
    "a8-fragile": (A8_FRAGILE, "1024x1024", [muro_ventre_reale]),
    **{f"a8-oggetto-{n}": (prompt_oggetto_ventre(n), "1024x1024", [muro_ventre_reale]) for n in A8_OGGETTI},
    **{f"a8-colonna-sveglia-{n}": (
        "Redraw this pixel art column EXACTLY as it is, same shape, size, position, colors and pixel size, with one single change: " + cosa + ". " +
        A8_TONO + "Capital, foot, ribs and veins stay identical. No outline, no gradients, no dithering, no anti-aliasing, no blur, no "
        "text, fully transparent background.", "1024x1024", [grezza_scelta(f"a8-colonna-{n}", scelta)])
       for n, (scelta, cosa) in A8_COLONNE_SVEGLIE.items()},
    **{f"a8-sveglio-{n}": (
        "Redraw this pixel art image EXACTLY as it is, same shape, size, position, colors and pixel size, with one single change: " + cosa + ". "
        + A8_TONO + "The ribs, the dark band on top, the wall and everything near the left and right edges stay identical. No outline, no "
        "gradients, no dithering, no anti-aliasing, no blur, no text; what is flat pure magenta #FF00FF stays flat pure magenta.",
        "1024x1024", [grezza_scelta(f"a8-prova-{n}", scelta)]) for n, (scelta, cosa) in A8_SVEGLI.items()},
    **{f"a9-pavimento-{n}": (prompt_prato(n), "1024x1024", []) for n in A9_PRATI},
    "a9-pavimento-chioma": (A9_CHIOMA, "1024x1024", []),
    **{f"a9-siepe-{n}": (prompt_siepe_cresciuta(n), "1024x1024", [rifatto("Grounds/ambientazione1/RandomWalls/wall_horizontal_1")]) for n in A9_SIEPI},
    **{f"a9-cancello-{n}": (prompt_cancello_cresciuto(n), "1024x1024", [rifatto(f"Grounds/ambientazione1/{A9_CANCELLI[n][0]}")]) for n in A9_CANCELLI},
    **{f"a9-cancello-{n}_open": (A9_CANCELLO_APERTO, "1024x1024", [grezza_scelta(f"a9-cancello-{n}_closed", g)]) for n, g in A9_CANCELLI_SCELTI.items()},
    "a9-solco": (A9_SOLCO, "1024x1024", [grezza_scelta("a9-pavimento-fiori", "20261227-140430-1.png")]),
    **{f"a9-ciuffo-{n}": (prompt_ciuffo(n), "1024x1024", [grezza_scelta("a9-pavimento-fiori", "20261227-140430-1.png")]) for n in A9_CIUFFI},
    **{f"a9-oggetto-{n}": (prompt_oggetto_cresciuto(n), "1024x1024", [grezza_scelta("a9-siepe-rose", "20261227-140420-1.png")]) for n in A9_OGGETTI},
    "a8-pilastro": (A8_PILASTRO, "1024x1024", [sagoma_pilastro, muro_ventre]),
    **{f"a8-pavimento-{n}": (prompt_pavimento_ventre(n), "1024x1024", []) for n in A8_PAVIMENTI},
    **{f"a8-prova-{n}": (prompt_bambino_nel_muro(n), "1024x1024", [muro_ventre]) for n in A8_BAMBINI},
    **{f"a8-colonna-{n}": (prompt_colonna(n), "1024x1536", [muro_ventre]) for n in A8_BAMBINI},
    **{f"a5-materiale-{k}": (A5_MATERIALE.format(cosa=v), "1024x1024", []) for k, v in A5_MATERIALI.items()},
    **{f"a5-muro-{n}": (prompt_muro_forgia(n), "1024x1024",
                        [rifatto("Grounds/ambientazione3/RandomWalls/wall_horizontal_2", sfondo=MAGENTA)])
       for n in A5_MURI},
    **{f"a5-speciale-{n}": (prompt_pezzo_forgia(v), "1024x1024", [muro_forgia]) for n, v in A5_SPECIALI.items()},
    **{f"a5-arredo-{n}": (prompt_arredo_forgia(n), "1024x1536", [muro_e_pavimento_forgia]) for n in A5_ARREDI},
    **{f"a5-scritta-{p.lower()}-{m}": (prompt_scritta_forgia(p, m), "1024x1024", [fragile_liscio])
       for p in ("ZITTO", "TACI") for m in A5_SCRITTE},
    "a5-fragile-intero": (prompt_pezzo_forgia(A5_FRAGILE), "1024x1024", [muro_forgia]),
    "a5-pilastro": (A5_PILASTRO, "1024x1024", [sagoma_pilastro, muro_forgia]),
    **{f"a5-porta-{n}": (prompt_porta_forgia(n), "1024x1024", [pezzo_pixel_72(n), muro_forgia]) for n in A5_PORTE},
    **{f"a5-oggetto-{n}": (prompt_oggetto_forgia(n), "1024x1024", [muro_forgia]) for n in A5_OGGETTI},
    "trappola-lastra": (TRAPPOLA, "1024x1024",
                        [rifatto("crepata", sfondo=MAGENTA, cartella=RIFERIMENTI / "trappola")]),
    "trappola-pozzo": (TRAPPOLA_POZZO, "1024x1024", [rifatto("Grounds/trap/trap_1", sfondo=MAGENTA)]),
    "a3-zoccolo-marmo": (A3_MARMO.format(marmo="dark rosso levanto marble, a deep brownish oxblood red darker than "
                                               "wine, with fine white and grey-green veins")
                         .replace("the slab is a floor", "the slab is a low wall plinth"), "1024x1024", []),
    **{f"ghost-concetto-{k}": (GHOST_BASE + v + TAURUS_FINE, "1536x1024", [mark_scheda, colori_ghost])
       for k, v in GHOST_CONCETTI.items()},
    **{f"goblin-concetto-{k}": (GOBLIN_BASE + v + TAURUS_FINE, "1536x1024", [pose_goblin, mark_scheda])
       for k, v in GOBLIN_CONCETTI.items()},
    **{f"taurus-{d}": (TAURUS_VISTA.format(vista=v, alto=80 if d != "side" else 55), "1024x1024",
                       [taurus_scelto, taurus_vista(d)]) for d, v in TAURUS_VISTE.items()},
    **{f"taurus-concetto-{k}": (TAURUS_BASE + v + TAURUS_FINE, "1024x1024", [taurus_fronte, mark_fronte])
       for k, v in TAURUS_CONCETTI.items()},
    "scheletro-scheda": (SCHELETRO_SCHEDA, "1536x1024", [pose_scheletro, mark_scheda]),
    **{f"zombie-vestito-{n}": (ZOMBIE_VESTITO, "1536x1024", [zombie_scelto(n), mark_scheda]) for n in (2, 3)},
    "zombie-scheda": (ZOMBIE_SCHEDA, "1536x1024", [pose_zombie]),
    "mark-senza-candela": (MARK_SENZA_CANDELA, "1536x1024", [mark_scheda]),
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
    "pavimento-cell1": (PAVIMENTO + "The tile shows " + CELLE[1] + ".", "1024x1024", [cella_di_oggi(1)]),
    # Le celle col sentiero prendono la neve dalla cella di sola neve già scelta: altrimenti ognuna ha un bianco
    # suo e la griglia si vede.
    **{f"pavimento-cell{i}": (PAVIMENTO + "The tile shows " + d + ". The snow must be exactly the snow of the "
                              "second image: same colors, same texture, same blue shadow marks.", "1024x1024",
                              [cella_di_oggi(i), neve_scelta])
       for i, d in CELLE.items() if i != 1},
    **{f"siepe-{n}": (prompt_siepe(n), "1024x1024", [siepe_di_oggi(n)]) for n in SIEPE_PEZZI},
    **{f"porta-{n}": (prompt_porta(n), "1024x1024", [siepe_di_oggi(n, PORTE[n][0])]) for n in PORTE},
    "porta-wall_ingresso_chiusura": (CANCELLO_A_META, "1024x1024", [
        grezza_scelta("porta-wall_ingresso_open", "20261201-223354-2.png"),
        grezza_scelta("porta-wall_ingresso_closed", "20261201-223354-2.png")]),
    "lanterna-portone": (LANTERNA_PORTONE, "1024x1024", [rifatto("Grounds/ambientazione2/SpecialWalls/wall_special_4"),
                                                         rifatto("Grounds/ambientazione1/Objects/Brazier/brazier_lit_1")]),
    "porta-cancello-striscia": (CANCELLO_CHE_SI_CHIUDE, "1536x1024", [striscia_cancello]),
    "massa-giardino": (MASSA, "1024x1024", [rifatto("Grounds/ambientazione1/RandomWalls/wall_horizontal_1"),
                                             rifatto("Grounds/ambientazione1/Pavimento/pavimento_1")]),
    "massa-mura-giardino": (MASSA_MURA, "1024x1024", [rifatto("wall_special_6", cartella=CORTILE_SPECIALI),
                                                       rifatto("Grounds/ambientazione1/Pavimento/pavimento_1")]),
    "lanterna-giardino": (LANTERNA, "1024x1024", [rifatto("Grounds/ambientazione2/SpecialWalls/wall_special_4"),
                                                  rifatto("Grounds/ambientazione1/RandomWalls/wall_horizontal_1")]),
    **{f"facciata-{n}": (prompt_facciata(n), "1024x1024", [siepe_di_oggi(n, FACCIATA_OGGI)]) for n in FACCIATA_PEZZI},
    "sentiero-incrocio": (PAVIMENTO + "The tile shows a crossroads: " + SENTIERO + " in four directions. The first "
                          "image is only a layout guide: the flat grey cross marks where the path goes and how wide "
                          "it is (one third of the tile). The snow must be exactly the snow of the second image: "
                          "same colors, same texture, same blue shadow marks. The third image shows the level of "
                          "detail and how the path edge blends into the snow: match that richness and that soft "
                          "natural edge, but the path is gravel and earth, not a green hedge or moss.",
                          "1024x1024", [sagoma_incrocio, neve_scelta, erba_approvata]),
}


# Materiale del sentiero e neve su cui sta, per prefisso degli id dell'ambientazione: le forme si fanno con
# `forma-sentiero <NESO> <incrocio> [prefisso]`. Il cortile no: le sue forme vengono dai gruppi 2×2
# (`a2-sentiero-gruppo-…`), perché le lastre regolari generate forma per forma non combaciavano.
SENTIERI = {"": (SENTIERO, neve_scelta)}

# Per prefisso, ciò che pulisci-immagini.py legge per tagliare i gruppi: disposizione, larghezza del sentiero, lastre.
GRUPPI_SENTIERO = {"a2-": A2_GRUPPI_SENTIERO}
LARGHEZZA_SENTIERO = {"a2-": A2_LARGHEZZA_SENTIERO}
LASTRE_SENTIERO = {"a2-": f"a2-lastricato-quadre/{A2_LASTRE_SCELTE}"}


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
        if errore.get("code") in ("insufficient_quota", "billing_hard_limit_reached", "credit_balance_exhausted"):
            raise SystemExit(f"CREDITO ESAURITO ({errore.get('code')}): {errore.get('message')}")
        raise SystemExit(f"Errore HTTP {e.code}: {errore.get('code')} {errore.get('message')}")


# Gli id di pavimento, sentiero e texture di pietra (anche con il prefisso di un'ambientazione, «aN-») sono immagini
# piene: con lo sfondo trasparente il modello lascia buchi, e per un prefisso nuovo non scatta nessun errore. Muri
# speciali e porte sono pieni solo negli interni (dall'atrio in poi), dove il magenta segna il trasparente; il cancello del giardino
# («porta-…») vuole lo sfondo trasparente fra le sbarre.
SFONDO_OPACO = re.compile(r"^((a\d-)?(pavimento|sentiero|lastricato)|a3-(speciale|porta|pietra|zoccolo|arredo)|a4-(legno|muro|speciale|pilastro|porta)|a6-(materiale|muro|speciale|pilastro|porta|arredo)|a5-(materiale|muro|speciale|fragile|pilastro|porta|arredo|scritta)|a7-(materiale|muro|speciale|pilastro|porta|arredo)|a8-(materiale|pavimento|muro|speciale|pilastro|porta|arredo|prova|sveglio|fragile)|trappola|menu-|spiega-)")


def chiama(id_asset: str, n: int) -> Path:
    prompt, formato, riferimenti = ASSET[id_asset]
    campi = {"model": MODELLO, "prompt": prompt, "size": formato, "quality": "high", "n": "1",
             "background": "opaque" if SFONDO_OPACO.match(id_asset) else "transparent",
             "output_format": "png"}
    if riferimenti:
        dati, tipo = multipart(campi, [("image[]", png(f())) for f in riferimenti])
        risposta = invia("images/edits", dati, tipo)
    else:
        # Il JSON vuole `n` intero (il multipart degli edit lo vuole stringa).
        risposta = invia("images/generations", json.dumps({**campi, "n": 1}).encode(), "application/json")
    cartella = GREZZE / id_asset
    cartella.mkdir(parents=True, exist_ok=True)
    file = cartella / f"{time.strftime('%Y%m%d-%H%M%S')}-{n}.png"
    file.write_bytes(base64.b64decode(risposta["data"][0]["b64_json"]))
    with (GREZZE / "consumi.jsonl").open("a") as f:
        f.write(json.dumps({"id": id_asset, "file": file.name, "modello": MODELLO, "formato": formato,
                            "usage": risposta.get("usage")}) + "\n")
    return file


# Su quale asse ogni cella deve ripetersi con sé stessa: la neve su entrambi, i sentieri lungo il loro verso.
# L'incrocio no: spostarlo porterebbe i bracci sui bordi.
ASSI_CELLE = {1: "xy", 3: "x", 4: "y"}


def ripetibile_cella(i: int, nome: str) -> Path:
    """Rende ripetibile una cella del pavimento: la sposta di mezza misura lungo i suoi assi (le giunture finiscono
    in mezzo, i bordi diventano l'interno continuo di prima) e chiede al modello di ridisegnarla togliendo la
    giuntura, con i bordi uguali.

    WARNING: con `gpt-image-2.6-sunburst` l'edit con maschera (il giro di CiufCiuf) non funziona: la fascia
    mascherata torna nera con background "opaque" e trasparente senza, e il resto viene ridisegnato comunque.
    """
    import io

    sorgente = Image.open(GREZZE / f"pavimento-cell{i}" / nome).convert("RGB").crop((8, 8, 1016, 1016))
    l = sorgente.width
    girata = Image.new("RGB", (l, l))
    dx = l // 2 if "x" in ASSI_CELLE[i] else 0
    dy = l // 2 if "y" in ASSI_CELLE[i] else 0
    for ox in (0, -l):
        for oy in (0, -l):
            girata.paste(sorgente, (dx + ox, dy + oy))
    b = io.BytesIO()
    girata.resize((1024, 1024), Image.NEAREST).save(b, "PNG")
    linee = {"xy": "a vertical and a horizontal line through the middle", "x": "a vertical line through the middle",
             "y": "a horizontal line through the middle"}[ASSI_CELLE[i]]
    prompt = (ASSET[f"pavimento-cell{i}"][0] + f" This image has a visible seam: {linee} where the pattern does not "
              "continue. Redraw the same tile with the seam gone, so the pattern flows continuously across the "
              "middle. Keep everything near the four outer edges exactly as it is, pixel for pixel; the path keeps "
              "its width and position.")
    campi = {"model": MODELLO, "prompt": prompt, "size": "1024x1024", "quality": "high", "n": "1",
             "output_format": "png"}
    dati, tipo = multipart(campi, [("image[]", b.getvalue())])
    risposta = invia("images/edits", dati, tipo)
    uscita = Image.open(io.BytesIO(base64.b64decode(risposta["data"][0]["b64_json"]))).convert("RGB")
    # Stessa tela delle grezze (bordo di 8 pixel che pulisci-immagini.py taglia).
    tela = Image.new("RGB", (1024, 1024))
    tela.paste(uscita.resize((1008, 1008), Image.NEAREST), (8, 8))
    file = GREZZE / f"pavimento-cell{i}" / f"{Path(nome).stem}-rip.png"
    tela.save(file)
    with (GREZZE / "consumi.jsonl").open("a") as f:
        f.write(json.dumps({"id": f"pavimento-cell{i}", "file": file.name, "modello": MODELLO,
                            "usage": risposta.get("usage")}) + "\n")
    return file


def main() -> None:
    if len(sys.argv) < 2 or sys.argv[1] == "elenco":
        print("\n".join(ASSET))
        return
    if sys.argv[1] == "incrocio-in-basso":
        print(incrocio_in_basso(sys.argv[2]).relative_to(QUI.parent))
        return
    if sys.argv[1] == "forma-sentiero":
        print(forma_sentiero(sys.argv[2], sys.argv[3], *sys.argv[4:5]).relative_to(QUI.parent))
        return
    if sys.argv[1] == "ripetibile-cella":
        print(ripetibile_cella(int(sys.argv[2]), sys.argv[3]).relative_to(QUI.parent))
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
