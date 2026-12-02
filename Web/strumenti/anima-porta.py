"""Anima i pezzi delle porte con Retro Diffusion, come le morti dei personaggi: cancello che si chiude e catene che cadono.

Uso (dalla cartella Web/, serve Pillow; chiave in ~/.config/retrodiffusion/api.key):
  python3 strumenti/anima-porta.py costo <animazione>
  python3 strumenti/anima-porta.py genera <animazione>   → strumenti/.grezze/porte-rd/<animazione>-<ora>.png
    animazione: cancello | catene | cancello-giardino-catene | cancello-cortile | lucchetto | portone-apertura

Il primo fotogramma è il pezzo dell'ambientazione in strumenti/riferimenti/porte-rd/ (il cancello aperto; il portone con le
catene arrugginite e il lucchetto aperto). Retro Diffusion ridisegna tutto il riquadro con pochi colori: il foglio
scelto si porta nell'ambientazione con `pulisci-immagini.py cancello` o `catene`, che tengono solo ciò che si muove. Ogni
generazione costa 25 centesimi (16 fotogrammi da 72×72).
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
    "cancello": ("cancello-aperto.png",
                 "front view of an open wrought iron double gate between two hedge pillars; the two gate leaves swing "
                 "slowly shut on their hinges, smoothly, and close in the middle with a slam; the pillars and hedges "
                 "stay perfectly still, no camera move"),
    # Le catene cadono dopo che il lucchetto comune si è rotto (02/12/2026): il primo fotogramma non ha lucchetto.
    "catene": ("portone-catene.png",
               "front view of a stone castle door wrapped in two crossed rusty iron chains, no padlock; the chains go "
               "slack, slide down and fall to the ground in a heap, breaking apart; the door and the stone frame "
               "never move, no camera move"),
    # Il cancello fra giardino e cortile (02/12/2026): le catene che cadono sull'uscita del giardino, e lo stesso
    # cancello che si chiude alle spalle di Mark come ingresso del cortile.
    "cancello-giardino-catene": ("cancello-giardino-catene.png",
                                 "front view of a closed wrought iron gate between two snowy stone pillars, wrapped in "
                                 "two crossed thick rusty iron chains, no padlock; the chains go slack, slide down and "
                                 "fall to the ground in a heap; the gate and the pillars never move, no camera move"),
    # Il lucchetto comune a tutte le uscite (02/12/2026): non si apre più, si spezza quando arriva Mark.
    "lucchetto": ("lucchetto-chiuso.png",
                  "front view of a castle door wrapped in two crossed rusty chains held by a big brass padlock in the "
                  "middle; the brass padlock cracks, bursts apart into a few pieces that fall down and disappear; "
                  "the chains and the door never move, no camera move"),
    # L'uscita si apre animata (02/12/2026: «l'animazione dell'apertura ... non c'è, è uno scatto»).
    "portone-apertura": ("portone-chiuso.png",
                         "front view of a closed heavy wooden castle double door between carved stone jambs; the two "
                         "door leaves swing slowly open inward on their hinges, revealing darkness behind; the stone "
                         "jambs and the arch stay perfectly still, no camera move"),
    "cancello-cortile": ("cancello-cortile-aperto.png",
                         "front view of an open wrought iron double gate between two snowy stone pillars; the two gate "
                         "leaves swing slowly shut on their hinges, smoothly, and close in the middle with a slam; the "
                         "pillars and the iron arch stay perfectly still, no camera move"),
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
    im = Image.open(QUI / "riferimenti" / "porte-rd" / file).convert("RGBA")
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
