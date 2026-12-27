"""Impacchetta le sorgenti degli sprite negli atlas che il gioco carica.

Ambiente (dalla cartella Web/), una volta sola:
  python3 -m venv strumenti/.venv && strumenti/.venv/bin/pip install pillow
Uso, dopo ogni modifica a grafica/:
  strumenti/.venv/bin/python strumenti/impacchetta-sprite.py

Sorgenti: grafica/<tipo>/<nome>.png, pixel art a misura nativa. Due grane durante il revamp:
- `fine`: un pixel dell'immagine è un pixel di gioco a 960×540, 8/3 di unità: scale 0.375 (una cella da 72 px
  misura 192 unità);
- `pixel`: gli asset ancora alla grana di 640×360, un pixel = 4 unità: scale 0.25 (un frame da 32 px misura
  128 unità).
Un asset rifatto si sposta da `pixel` a `fine`, non si copia: con lo stesso nome nei due atlas il gioco
prenderebbe quello vecchio e il level editor quello nuovo, e il generatore del manifest ferma la build.
La grana `fine` sta in due fogli, perché in uno solo supera 4096×4096: `ambientazioni` ha le cartelle Grounds/ambientazioneN, `fine`
tutto il resto. Il nome di un foglio è di sole lettere minuscole: il generatore del manifest si ferma sugli altri.
Il nome del frame è il percorso senza .png. Immagini con gli stessi pixel finiscono nello stesso rettangolo, per
risparmiare spazio.

Scrive public/assets/images/spriteSheets/<foglio>-<hash del contenuto>.png/.json e poi toglie gli atlas
precedenti dello stesso foglio: un nome nuovo a ogni cambio evita che il browser tenga in cache un PNG vecchio
accanto a un JSON nuovo. meta.cartella è la grana, meta.sorgenti l'hash di tutte le sue sorgenti, che il generatore del manifest
ricalcola: se non coincide, la build si ferma.
"""
import hashlib
import json
from pathlib import Path

from PIL import Image

QUI = Path(__file__).resolve().parent
GRAFICA = QUI.parent / "grafica"
USCITA = QUI.parent / "public" / "assets" / "images" / "spriteSheets"
SCALE = {"pixel": "0.25", "fine": "0.375"}
# foglio → la grana da cui prende gli sprite
FOGLI = {"pixel": "pixel", "fine": "fine", "ambientazioni": "fine"}
LARGHEZZE = (512, 1024, 2048, 4096)


def hash_sorgenti(cartella: Path) -> str:
    """Stesso calcolo di hashSorgenti in scripts/generate-ambientazioni-manifest.ts: percorso, NUL, byte, NUL."""
    h = hashlib.sha256()
    for f in sorted(cartella.rglob("*.png"), key=lambda p: p.relative_to(cartella).as_posix()):
        h.update(f.relative_to(cartella).as_posix().encode("utf-8") + b"\0")
        h.update(f.read_bytes() + b"\0")
    return h.hexdigest()


def disponi(misure: list[tuple[int, int]], larghezza: int) -> tuple[list[tuple[int, int]], int]:
    """A scaffali, dal più alto: ogni immagine occupa w+3 × h+3 (1 px di bordo estruso per lato, 1 vuoto)."""
    ordine = sorted(range(len(misure)), key=lambda i: (-misure[i][1], -misure[i][0]))
    posizioni = [(0, 0)] * len(misure)
    x = y = alto = 0
    for i in ordine:
        w, h = misure[i][0] + 3, misure[i][1] + 3
        if w > larghezza:
            # Più larga dell'atlas: non ci sta a questa larghezza (prima veniva tagliata senza avviso).
            return posizioni, larghezza + 1
        if x + w > larghezza:
            x, y, alto = 0, y + alto, 0
        posizioni[i] = (x + 1, y + 1)
        x, alto = x + w, max(alto, h)
    return posizioni, y + alto


def estrudi(atlas: Image.Image, im: Image.Image, x: int, y: int) -> None:
    """Ricopia i bordi di un pixel all'esterno: il campionamento al limite del frame non pesca il vicino."""
    w, h = im.size
    atlas.paste(im, (x, y))
    atlas.paste(im.crop((0, 0, w, 1)), (x, y - 1))
    atlas.paste(im.crop((0, h - 1, w, h)), (x, y + h))
    atlas.paste(im.crop((0, 0, 1, h)), (x - 1, y))
    atlas.paste(im.crop((w - 1, 0, w, h)), (x + w, y))
    for cx, cy, ax, ay in ((0, 0, -1, -1), (w - 1, 0, w, -1), (0, h - 1, -1, h), (w - 1, h - 1, w, h)):
        atlas.putpixel((x + ax, y + ay), im.getpixel((cx, cy)))


def foglio_di(tipo: str, nome: str) -> str:
    return "ambientazioni" if tipo == "fine" and nome.startswith("Grounds/ambientazione") else tipo


def impacchetta(foglio: str) -> None:
    tipo = FOGLI[foglio]
    cartella = GRAFICA / tipo
    nomi: dict[str, int] = {}
    immagini: list[Image.Image] = []
    indice: dict[bytes, int] = {}
    for f in sorted(cartella.rglob("*.png")):
        nome = f.relative_to(cartella).with_suffix("").as_posix()
        if foglio_di(tipo, nome) != foglio:
            continue
        im = Image.open(f).convert("RGBA")
        chiave = f"{im.width}x{im.height}".encode() + im.tobytes()
        if chiave not in indice:
            indice[chiave] = len(immagini)
            immagini.append(im)
        nomi[nome] = indice[chiave]

    misure = [im.size for im in immagini]
    for larghezza in LARGHEZZE:
        posizioni, altezza = disponi(misure, larghezza)
        if altezza <= larghezza:
            break
    else:
        # Oltre 4096 molte GPU (mobile, integrate) non caricano la texture: gli sprite sparirebbero in silenzio.
        raise SystemExit(f"{foglio}: gli sprite non stanno in un atlas 4096×4096, serve un altro foglio in FOGLI.")
    # Lati potenze di 2: le coordinate UV dei bordi dei texel restano frazioni binarie esatte, e il
    # campionamento nearest non decide a caso fra due texel quando un bordo cade sul centro di un pixel.
    altezza = 1 << max(0, altezza - 1).bit_length()
    atlas = Image.new("RGBA", (larghezza, altezza), (0, 0, 0, 0))
    for im, (x, y) in zip(immagini, posizioni):
        estrudi(atlas, im, x, y)

    sorgenti = hash_sorgenti(cartella)
    provvisorio = USCITA / f"{foglio}.png"
    atlas.save(provvisorio, optimize=True)
    frames = {}
    for nome, i in sorted(nomi.items()):
        (x, y), (w, h) = posizioni[i], misure[i]
        frames[nome] = {
            "frame": {"x": x, "y": y, "w": w, "h": h},
            "rotated": False,
            "trimmed": False,
            "spriteSourceSize": {"x": 0, "y": 0, "w": w, "h": h},
            "sourceSize": {"w": w, "h": h},
        }
    # Il nome prende l'hash del contenuto: cambia appena cambia un pixel o la disposizione dell'atlas.
    contenuto = hashlib.sha256(provvisorio.read_bytes() + json.dumps(frames).encode() + SCALE[tipo].encode()).hexdigest()
    nome_file = f"{foglio}-{contenuto[:10]}"
    provvisorio.rename(USCITA / f"{nome_file}.png")
    meta = {"image": f"{nome_file}.png", "format": "RGBA8888", "size": {"w": larghezza, "h": altezza},
            "scale": SCALE[tipo], "cartella": tipo, "sorgenti": sorgenti}
    (USCITA / f"{nome_file}.json").write_text(json.dumps({"frames": frames, "meta": meta}, separators=(",", ":")) + "\n")
    # I vecchi atlas di questo foglio si tolgono solo ora che il nuovo è scritto: un errore lascia quello vecchio.
    for vecchio in [*USCITA.glob(f"{foglio}-*.png"), *USCITA.glob(f"{foglio}-*.json")]:
        if vecchio.stem != nome_file:
            vecchio.unlink()
    print(f"{nome_file}: {len(nomi)} nomi, {len(immagini)} immagini, {larghezza}×{altezza}")


if __name__ == "__main__":
    USCITA.mkdir(parents=True, exist_ok=True)
    for foglio in FOGLI:
        impacchetta(foglio)
