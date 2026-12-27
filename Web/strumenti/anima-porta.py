"""Anima gli oggetti fermi con Retro Diffusion, come le morti dei personaggi: cancello che si chiude, catene che cadono,
nastrino che luccica, fuoco del braciere, lanterna che gira.

Uso (dalla cartella Web/, serve Pillow; chiave in ~/.config/retrodiffusion/api.key):
  python3 strumenti/anima-porta.py costo <animazione>
  python3 strumenti/anima-porta.py genera <animazione>   → strumenti/.grezze/porte-rd/<animazione>-<ora>.png
    animazione: cancello | catene | nastrino | braciere-forgia | candele-cera | luce-lanterna | braciere-ventre | ventre-<…>

Il primo fotogramma è il pezzo in strumenti/riferimenti/ (il cancello aperto; il cancello del giardino con le
catene arrugginite, comuni a tutte le uscite; il nastrino dei ricordi segreti). Retro Diffusion ridisegna tutto il riquadro
con pochi colori: il foglio scelto si porta nel gioco con `pulisci-immagini.py cancello` (nell'ambientazione), `catene`
(in Effects/Catene) o `nastrino` (in Objects/Ricordo), che tengono solo ciò che si muove. Ogni generazione costa 25 centesimi (16 fotogrammi da 72×72).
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

from PIL import Image

QUI = Path(__file__).resolve().parent
BASE = "https://api.retrodiffusion.ai/v2"
ANIMAZIONI = {
    "cancello": ("porte-rd/cancello-aperto.png",
                 "front view of an open wrought iron double gate between two hedge pillars; the two gate leaves swing "
                 "slowly shut on their hinges, smoothly, and close in the middle with a slam; the pillars and hedges "
                 "stay perfectly still, no camera move"),
    # Le catene comuni a tutte le uscite (Effects/Catene), animate sul cancello del giardino; il lucchetto non c'è:
    # svanisce a codice mentre cadono.
    "catene": ("porte-rd/cancello-giardino-catene.png",
               "front view of a closed wrought iron gate between two snowy stone pillars, wrapped in two crossed thick "
               "rusty iron chains, no padlock; the chains go slack, slide down and fall to the ground in a heap; the "
               "gate and the pillars never move, no camera move"),
    # Il ricordo segreto: il nastro non si muove, ci passa sopra un riflesso.
    "nastrino": ("ricordo/nastrino.png",
                 "a small baby-blue satin ribbon lying perfectly still on the ground; a soft white glint of light slides "
                 "slowly along the satin from the left loop to the right end, then a tiny white four-pointed star "
                 "sparkles once on the loop and fades away; the ribbon never moves and never changes shape, no glow, no "
                 "smoke, no camera move"),
    # La fiamma nuda del braciere: del foglio si tiene solo il fuoco (`pulisci-immagini.py forgia`).
    "braciere-forgia": ("braciere/forgia.png",
                        "front view of a standing iron forge brazier full of coals with a lively open fire burning in it; the flames "
                        "dance and lick upward, tongues of fire rise, bend left and right, split and shrink back, always "
                        "burning, a seamless loop: the last frame flows into the first; bright yellow heart, orange tips, never red; the "
                        "iron basket, the coals and the three legs stay perfectly still, no smoke, no glow, no halo, no background, no "
                        "camera move"),
    # Le tre candele della lucina del deposito: come il braciere, si tiene solo il fuoco (`pulisci-immagini.py cera`).
    "candele-cera": ("braciere/cera.png",
                     "front view of a tall mound of melted candle wax with three thick candles burning on its top; the three small candle "
                     "flames sway gently, stretch, bend left and right and shrink back, always burning, each one always standing on its own "
                     "wick, a seamless loop: the last frame flows into the first; bright pale yellow heart, orange tips, never red; the "
                     "candles, the wax and the iron stand stay perfectly still, no smoke, no glow, no halo, no background, no camera move"),
    # La lanterna delle celle: del foglio si tiene solo il corpo bucato che gira.
    "luce-lanterna": ("braciere/celle-lanterna.png",
                      "front view of a round tin night lantern pierced with star and moon shaped holes glowing cold blue; only the round "
                      "pierced body slowly turns around its vertical axis like a carousel, so the glowing stars and the moon glide "
                      "sideways from right to left across it and new ones come in; the lid, the ring and the legs stay perfectly still, a "
                      "seamless loop, no smoke, no halo, no background, no camera move"),
    # I bambini murati del Ventre: ogni foglio parte dal bambino sveglio e nel gioco si legge al contrario, così l'ultima posa
    # del risveglio è il disegno pieno e non quello a pochi colori di Retro Diffusion.
    "ventre-membrana": ("ventre/membrana.png",
                        "front view of a wall of dark red stone skin stretched between two bone ribs, with the face and the two open hands of a "
                        "child pressing from behind the skin; the face and the hands slowly sink back into the wall, deeper and deeper, the "
                        "skin closes and becomes smooth, until in the last frame only a smooth flat skin with soft folds is left between the "
                        "ribs; the bone ribs and the dark band on top stay perfectly still, no blood, no glow, no smoke, no camera move"),
    "ventre-fuso": ("ventre/fuso.png",
                    "front view of a frightened stone child in a green hood grown into a wall between two bone ribs, eyes wide open, one hand reaching "
                    "out; he slowly gives up: the open hand lowers and hangs down along the wall, the head sinks to one side, the eyes close; "
                    "in the last frame he is asleep, eyes closed, arm hanging down; the bone ribs, the wall and the dark band on top stay "
                    "perfectly still, no blood, no smoke, no camera move"),
    "ventre-controluce": ("ventre/controluce.png",
                          "front view of a translucent amber blister in a wall between two bone ribs, with the dark silhouette of a hooded child inside "
                          "pressing both open hands against the skin; he slowly gives up: the hands slide down and leave the skin, he curls up, "
                          "hugs his knees and bows his head; in the last frame he is a small curled dark shape, no hands visible, and the "
                          "amber has become dim and dark; the bone ribs and the dark band on top stay perfectly still, no blood, no smoke, no "
                          "camera move"),
    # Le tre braccia che reggono il fuoco del Ventre: come il braciere della forgia, si tiene solo il fuoco (`pulisci-immagini.py ventre`).
    "braciere-ventre": ("braciere/ventre.png",
                        "front view of three thin stone arms holding up a shallow lead bowl with a lively open fire burning in it; the flames dance and "
                        "lick upward, tongues of fire rise, bend left and right, split and shrink back, always burning, a seamless loop: the last "
                        "frame flows into the first; bright yellow heart, orange tips, never red; the arms, the hands and the bowl stay "
                        "perfectly still, no smoke, no glow, no halo, no background, no camera move"),
    # Le colonne coi bambini: come i muri, dal bambino sveglio a quando si arrende, e si leggono al contrario.
    "ventre-colonna-membrana": ("ventre/colonna-membrana.png",
                                "front view of a thick column of dark red stone flesh with the face and two hands of a child pressing out from under the "
                                "skin; the face and the hands slowly sink back into the column, until in the last frame only smooth skin with "
                                "soft folds is left; the capital, the foot, the bone ribs and the outline of the column stay perfectly still, no blood, no smoke, no background, no camera move"),
    "ventre-colonna-fuso": ("ventre/colonna-fuso.png",
                            "front view of a thick column of dark red stone flesh with a frightened stone child in a green hood grown into it, eyes wide open, "
                            "one hand reaching out; he slowly gives up: the open hand lowers and hangs down, the head sinks to one side, the eyes "
                            "close; in the last frame he is asleep; the capital, the foot, the bone ribs and the outline of the column stay perfectly still, no blood, no smoke, no background, no camera move"),
    "ventre-colonna-controluce": ("ventre/colonna-controluce.png",
                                  "front view of a column with a translucent glowing amber blister, and inside it the dark silhouette of a hooded child pressing "
                                  "both open hands against the skin; he slowly gives up: the hands slide down and leave the skin, he bows his head and "
                                  "hugs his knees; in the last frame he is a small curled dark shape and the amber has become dim and dark; the capital, the foot, the bone ribs and the outline of the column stay perfectly still, no blood, no smoke, no background, no camera move"),
    # Le mani e i volti sotto il pavimento del Ventre: come i bambini, si leggono al contrario.
    "ventre-mano": ("ventre/mano.png",
                    "seen from straight above, a floor of dark red stone flesh; a child's open hand presses up from below the skin, which is "
                    "stretched tight over the fingers; the fingers strain and claw a little, then the hand slowly sinks back down and the skin "
                    "closes over it, until in the last frame only the flat floor of fibres and folds is left, no hand; the rest of the floor stays "
                    "perfectly still, no blood, no glow, no smoke, no camera move"),
    "ventre-volto": ("ventre/volto.png",
                     "seen from straight above, a floor of dark red stone flesh; the face of a sleeping child presses up from below the skin, which "
                     "is stretched tight over it; the mouth opens slowly in a silent cry, then the face sinks back down and the skin closes over it, "
                     "until in the last frame only the flat floor of fibres and folds is left, no face; the rest of the floor stays perfectly "
                     "still, no blood, no glow, no smoke, no camera move"),
}


def chiama(metodo: str, percorso: str, corpo: dict | None = None) -> dict:
    chiave = (Path.home() / ".config" / "retrodiffusion" / "api.key").read_text().strip()
    h = {"X-RD-Token": chiave, "Content-Type": "application/json", "User-Agent": "mark-in-dedark/1.0"}
    if corpo is not None and not corpo.get("check_cost"):
        h["Idempotency-Key"] = str(uuid.uuid4())
    r = urllib.request.Request(BASE + percorso, data=json.dumps(corpo).encode() if corpo else None, headers=h,
                               method=metodo)
    try:
        with urllib.request.urlopen(r, timeout=300) as f:
            return json.load(f)
    except urllib.error.HTTPError as e:
        raise SystemExit(f"{metodo} {percorso}: {e.code} {e.read()[:400]!r}")


def corpo(animazione: str) -> dict:
    file, prompt = ANIMAZIONI[animazione]
    im = Image.open(QUI / "riferimenti" / file).convert("RGBA")
    b = io.BytesIO()
    im.save(b, "PNG")
    return {"prompt": prompt, "prompt_style": "rd_advanced_animation__custom_action", "width": im.width,
            "height": im.height, "num_images": 1, "frames_duration": 16,
            "input_image": base64.b64encode(b.getvalue()).decode(), "return_spritesheet": True}


def genera(animazione: str) -> Path:
    x = chiama("POST", "/inferences", {**corpo(animazione), "async": True})
    while x.get("status") in ("accepted", "pending", "running"):
        time.sleep(3)
        x = chiama("GET", f"/inferences/tasks/{x['task_id']}")
    if x.get("status") not in (None, "succeeded"):
        raise SystemExit(f"generazione fallita (rimborsata): {json.dumps(x)[:400]}")
    ris = x.get("result", x)
    dati = [base64.b64decode(s) for s in ris.get("base64_images") or []]
    dati += [urllib.request.urlopen(urllib.request.Request(u, headers={"User-Agent": "mark-in-dedark/1.0"})).read()
             for u in ris.get("output_urls") or []]
    cartella = QUI / ".grezze" / "porte-rd"
    cartella.mkdir(parents=True, exist_ok=True)
    file = cartella / f"{animazione}-{time.strftime('%Y%m%d-%H%M%S')}-{x.get('task_id', '')[:8]}.png"
    file.write_bytes(dati[0])
    print(file.relative_to(QUI.parent), "saldo:", chiama("GET", "/inferences/credits").get("balance"))
    return file


if __name__ == "__main__":
    if len(sys.argv) == 3 and sys.argv[1] == "costo" and sys.argv[2] in ANIMAZIONI:
        print(chiama("POST", "/inferences", {**corpo(sys.argv[2]), "check_cost": True}).get("balance_cost"))
    elif len(sys.argv) == 3 and sys.argv[1] == "genera" and sys.argv[2] in ANIMAZIONI:
        genera(sys.argv[2])
    else:
        raise SystemExit(__doc__)
