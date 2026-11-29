"""Anima Mark con Retro Diffusion partendo dalla scheda e monta i frame nell'atlas `fine`.

Uso (dalla cartella Web/, serve Pillow; chiave in ~/.config/retrodiffusion/api.key):
  python3 strumenti/anima-mark.py costo <azione> <vista>
  python3 strumenti/anima-mark.py genera <azione> <vista>     → strumenti/.grezze/mark-rd/<azione>-<vista>/<ora>.png
  python3 strumenti/anima-mark.py ciclo <foglio>                → i tratti del foglio che si chiudono in ciclo
  python3 strumenti/anima-mark.py monta <azione> <vista> <foglio> [primo ultimo]
    azione: walking | idle | death; vista: front | side | back

Il primo frame è la scheda in strumenti/riferimenti/mark-scheda (Mark originale rifatto da OpenAI e riportato
alla griglia da pulisci-immagini.py). Retro Diffusion anima su una tela 64×64 con la figura in basso: le sue
animazioni hanno pixel veri e non si ripuliscono. Un'animazione venuta male (alone attorno alla figura, gambe
che non passano sotto il busto) si rigenera, non si ritocca: gli errori li segnala Francesco guardandole.

`monta` taglia il foglio 4×2 e mette ogni frame su una tela 64×80 con 16 righe vuote sotto i piedi: col centro
dello sprite a metà tela i piedi cadono a +64 unità, la linea dei personaggi da 32 pixel. Le normal sono piatte
dall'alfa, come per gli altri oggetti rifatti.
"""
import base64
import io
import json
import sys
import time
import urllib.error
import urllib.request
import uuid
from pathlib import Path

from PIL import Image, ImageChops

QUI = Path(__file__).resolve().parent
SCHEDA = QUI / "riferimenti" / "mark-scheda"
GREZZE = QUI / ".grezze" / "mark-rd"
USCITA = QUI.parent / "grafica" / "fine" / "Player"
BASE = "https://api.retrodiffusion.ai/v2"
LATO = 64  # tela di Retro Diffusion: multipla di 8, con margine attorno ai 56 pixel di Mark
SOTTO = 16  # righe vuote sotto i piedi nel frame del gioco
# Il fermo usa lo stile dei movimenti minimi: con `idle` capelli e corpo ondeggiavano troppo.
STILE = {"walking": "rd_advanced_animation__walking", "idle": "rd_advanced_animation__subtle_motion",
         "death": "rd_advanced_animation__custom_action"}
# I prompt che hanno funzionato: profilo stretto e gambe che si incrociano di lato, niente alone di schiena.
PROMPT = {
    ("walking", "front"): "front view, little boy walking toward the viewer in place, a seamless looping walk "
                          "cycle: the last frame flows into the first. Contact, passing, contact, passing: the legs "
                          "alternate evenly, steady body with a gentle bob, no jumps between frames. Holding a "
                          "candle, no background, no smoke",
    ("walking", "side"): "strict side view profile, little boy walking to the right in place, a seamless looping "
                         "walk cycle: the last frame flows into the first. Contact, passing, contact, passing: each "
                         "leg swings forward past the other and is in front half of the time. Body and head stay in "
                         "profile, holding a candle, no background, no smoke",
    ("walking", "back"): "back view, little boy seen from behind walking away from the viewer in place, a "
                         "seamless looping walk cycle: the last frame flows into the first. Contact, passing, "
                         "contact, passing: the legs alternate evenly, steady body with a gentle bob, no jumps "
                         "between frames. Holding a candle, clean transparent background, no smoke, no glow, no aura",
    ("idle", "front"): "almost still: the boy stands holding a raised candle, only the candle flame flickers "
                       "softly and the chest rises very slightly with a slow breath; hair, head, arms and legs stay "
                       "still",
    ("idle", "back"): "almost still: the boy stands holding a raised candle, only the candle flame flickers "
                      "softly and the chest rises very slightly with a slow breath; hair, head, arms and legs stay "
                      "still",
    ("idle", "side"): "almost still: the boy stands holding a raised candle, only the candle flame flickers "
                      "softly and the chest rises very slightly with a slow breath; hair, head, arms and legs stay "
                      "still",
    ("death", "front"): "the little boy is struck by an unseen monster: blood splashes from his chest, the candle "
                        "flame goes out, he turns pale, his arms drop and spread, a dark blood stain grows on his "
                        "jacket and drips to the ground, he stays standing facing the viewer, no background",
}
NOME = {"walking": "walking", "idle": "iddle", "death": "dying"}  # nomi dei frame letti da Player.ts
# Frame chiesti a Retro Diffusion. La morte dura 16 frame da 150 ms, come i 22 di oggi circa. Le camminate
# se ne fanno dare 16 per trovarci dentro un tratto che si chiude in ciclo (comando `ciclo`).
FRAMES = {"walking": 8, "idle": 8, "death": 16}
FRAMES_VISTA = {("walking", "side"): 16, ("walking", "front"): 16, ("walking", "back"): 16}


def chiave() -> str:
    return (Path.home() / ".config" / "retrodiffusion" / "api.key").read_text().strip()


def primo_frame(vista: str) -> str:
    """La scheda sulla tela 64×64, piedi sull'ultima riga, in base64."""
    fig = Image.open(SCHEDA / f"{vista}.png").convert("RGBA")
    tela = Image.new("RGBA", (LATO, LATO))
    tela.paste(fig, ((LATO - fig.width) // 2, LATO - fig.height))
    b = io.BytesIO()
    tela.save(b, "PNG")
    return base64.b64encode(b.getvalue()).decode()


def chiama(metodo: str, percorso: str, corpo: dict | None = None) -> dict:
    h = {"X-RD-Token": chiave(), "Content-Type": "application/json", "User-Agent": "mark-in-dedark/1.0"}
    if corpo is not None and not corpo.get("check_cost"):
        h["Idempotency-Key"] = str(uuid.uuid4())
    r = urllib.request.Request(BASE + percorso, data=json.dumps(corpo).encode() if corpo else None, headers=h,
                               method=metodo)
    try:
        with urllib.request.urlopen(r, timeout=300) as f:
            return json.load(f)
    except urllib.error.HTTPError as e:
        raise SystemExit(f"{metodo} {percorso}: {e.code} {e.read()[:400]!r}")


def corpo(azione: str, vista: str) -> dict:
    return {"prompt": PROMPT[(azione, vista)], "prompt_style": STILE[azione], "width": LATO, "height": LATO,
            "num_images": 1, "frames_duration": FRAMES_VISTA.get((azione, vista), FRAMES[azione]),
            "input_image": primo_frame(vista),
            "return_spritesheet": True}


def genera(azione: str, vista: str) -> Path:
    x = chiama("POST", "/inferences", {**corpo(azione, vista), "async": True})
    while x.get("status") in ("accepted", "pending", "running"):
        time.sleep(3)
        x = chiama("GET", f"/inferences/tasks/{x['task_id']}")
    if x.get("status") not in (None, "succeeded"):
        raise SystemExit(f"generazione fallita (rimborsata): {json.dumps(x)[:400]}")
    ris = x.get("result", x)
    dati = [base64.b64decode(s) for s in ris.get("base64_images") or []]
    dati += [urllib.request.urlopen(urllib.request.Request(u, headers={"User-Agent": "mark-in-dedark/1.0"})).read()
             for u in ris.get("output_urls") or []]
    cartella = GREZZE / f"{azione}-{vista}"
    cartella.mkdir(parents=True, exist_ok=True)
    file = cartella / f"{time.strftime('%Y%m%d-%H%M%S')}.png"
    file.write_bytes(dati[0])
    print(file.relative_to(QUI.parent), "saldo:", chiama("GET", "/inferences/credits").get("balance"))
    return file


def nel_gioco(cella: Image.Image) -> Image.Image:
    t = Image.new("RGBA", (LATO, LATO + SOTTO))
    t.paste(cella, (0, 0))
    return t


def normale(im: Image.Image) -> Image.Image:
    n = Image.new("RGBA", im.size, (128, 128, 255, 0))
    n.putalpha(im.getchannel("A"))
    return n


def fogli(foglio: Path) -> list[Image.Image]:
    """I frame di un foglio di Retro Diffusion: 4 colonne, tante righe quante ne servono."""
    sh = Image.open(foglio).convert("RGBA")
    if sh.width != 4 * LATO or sh.height % LATO:
        raise SystemExit(f"{foglio}: atteso un foglio a 4 colonne da {LATO}, trovato {sh.size}")
    return [sh.crop(((i % 4) * LATO, (i // 4) * LATO, (i % 4 + 1) * LATO, (i // 4 + 1) * LATO))
            for i in range(4 * sh.height // LATO)]


def diversi(a: Image.Image, b: Image.Image) -> int:
    """Pixel che cambiano davvero fra due frame."""
    return sum(1 for v in ImageChops.difference(a, b).convert("L").get_flattened_data() if v > 40)


def ciclo(foglio: Path) -> None:
    """Retro Diffusion parte dalla posa ferma della scheda, quindi l'animazione non si chiude su sé stessa e il
    gioco, ricominciando, fa uno scatto. Elenca i tratti più lunghi di 6 frame il cui frame successivo
    all'ultimo è quasi uguale al primo: un tratto con la chiusura sotto la mediana fra frame vicini gira pulito."""
    fr = fogli(foglio)
    vicini = sorted(diversi(fr[i], fr[i + 1]) for i in range(len(fr) - 1))
    print("mediana fra frame vicini:", vicini[len(vicini) // 2])
    tratti = sorted((diversi(fr[j], fr[i]), i + 1, j) for i in range(len(fr)) for j in range(i + 6, len(fr)))
    for chiusura, primo, ultimo in tratti[:4]:
        print(f"frame {primo}-{ultimo}: chiusura {chiusura}")


def monta(azione: str, vista: str, foglio: Path, primo: int = 1, ultimo: int = 0) -> None:
    """Monta i frame da `primo` a `ultimo` (da 1, compresi; 0 = fino in fondo)."""
    tutti = fogli(foglio)
    frames = tutti[primo - 1:ultimo or len(tutti)]
    n = len(frames)
    # La morte sta in Player/Death, dove Player.ts la cerca; senza normal, come oggi.
    cartella = USCITA / "Death" if azione == "death" else USCITA
    cartella.mkdir(parents=True, exist_ok=True)
    for f in cartella.glob(f"player_{vista}_{NOME[azione]}_*.png"):
        f.unlink()
    for i, fr in enumerate(frames, 1):
        fr = nel_gioco(fr)
        fr.save(cartella / f"player_{vista}_{NOME[azione]}_{i}.png")
        if azione != "death":
            normale(fr).save(cartella / f"player_{vista}_{NOME[azione]}_{i}_normal.png")
    print(f"player_{vista}_{NOME[azione]}: {n} frame {LATO}×{LATO + SOTTO}")


if __name__ == "__main__":
    a = sys.argv[1:]
    if len(a) == 3 and a[0] == "costo":
        print(chiama("POST", "/inferences", {**corpo(a[1], a[2]), "check_cost": True}).get("balance_cost"))
    elif len(a) == 3 and a[0] == "genera":
        genera(a[1], a[2])
    elif len(a) in (4, 6) and a[0] == "monta":
        monta(a[1], a[2], Path(a[3]), *(int(x) for x in a[4:]))
    elif len(a) == 2 and a[0] == "ciclo":
        ciclo(Path(a[1]))
    else:
        raise SystemExit(__doc__)
