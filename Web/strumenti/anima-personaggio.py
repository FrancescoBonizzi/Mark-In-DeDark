"""Anima un personaggio con Retro Diffusion partendo dalla sua scheda e monta i frame nell'atlas `fine`.

Uso (dalla cartella Web/, serve Pillow; chiave in ~/.config/retrodiffusion/api.key):
  python3 strumenti/anima-personaggio.py <personaggio> costo <azione> <vista>
  python3 strumenti/anima-personaggio.py <personaggio> genera <azione> <vista>
      → strumenti/.grezze/<personaggio>-rd/<azione>-<vista>/<ora>.png
  python3 strumenti/anima-personaggio.py <personaggio> ciclo <foglio>   → i tratti del foglio che si chiudono in ciclo
  python3 strumenti/anima-personaggio.py <personaggio> monta <azione> <vista> <foglio> [primo ultimo [ruota]]
    personaggio: mark | mark-mani-vuote | zombie | scheletro | taurus | goblin | ghost; azione: walking | idle | attack | run | charge | death | float | place; vista: front | side | back

Il primo frame è la scheda del personaggio in strumenti/riferimenti/<personaggio>-scheda (l'originale rifatto da
OpenAI e riportato alla griglia da pulisci-immagini.py). Retro Diffusion anima su una tela con la figura in
basso: le sue animazioni hanno pixel veri e non si ripuliscono. Un'animazione venuta male si rigenera, non si
ritocca: gli errori li segnala Francesco guardandole.

`monta` taglia il foglio a 4 colonne e mette ogni frame su una tela con righe vuote sotto (`Personaggio.sotto`): col centro
dello sprite a metà tela i piedi cadono a +64 unità (24 pixel di gioco sotto il centro), la linea dei personaggi
da 32 pixel, qualunque sia l'altezza della figura. Le normal sono piatte dall'alfa.
"""
import base64
import io
import json
import sys
import time
import urllib.error
import urllib.request
import uuid
from dataclasses import dataclass
from pathlib import Path

from PIL import Image, ImageChops

QUI = Path(__file__).resolve().parent
BASE = "https://api.retrodiffusion.ai/v2"
# Il fermo usa lo stile dei movimenti minimi: con `idle` capelli e corpo ondeggiavano troppo.
STILE = {"walking": "rd_advanced_animation__walking", "idle": "rd_advanced_animation__subtle_motion",
         "attack": "rd_advanced_animation__attack",
         # La morte di Mark: una sola animazione di fronte, usata qualunque sia la direzione in cui guarda.
         "death": "rd_advanced_animation__custom_action",
         # Il Ghost non cammina: con lo stile della camminata gli spuntano le gambe.
         "float": "rd_advanced_animation__custom_action",
         # Il Taurus: la corsa della carica è una camminata al galoppo, la preparazione un'azione descritta.
         "run": "rd_advanced_animation__walking", "charge": "rd_advanced_animation__custom_action",
         # Mark che posa la candela nell'ultimo livello.
         "place": "rd_advanced_animation__custom_action"}
# I prompt che hanno funzionato: profilo stretto e gambe che si incrociano di lato, niente alone di schiena.
PROMPT_MARK = {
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
    # Provata anche una morte in cui si accascia a faccia in giù: scelta questa, che si spappola.
    ("death", "front"): "front view, the little boy is hit by an unseen monster and bursts apart in a gory "
                              "splatter: his body tears into chunks of flesh, limbs and bright red blood that fly "
                              "outward and fall to the ground around his feet, the candle falls and goes out, at the "
                              "end only scattered bloody pieces lie on the ground, no background",
    ("place", "front"): "front view, the little boy looks at the lit candle in his raised hand, then slowly crouches down, bending his "
                        "knees, and gently sets the burning candle upright on the ground next to his foot, on the right side of the "
                        "image. He lets go of it and stands up again. In the last frames he stands straight facing the viewer with both "
                        "arms relaxed down at his sides and both hands EMPTY, while the small candle stays on the ground beside him, "
                        "still burning. Calm, gentle, slow movement, the feet never move, no background, no smoke, no glow",
}
# L'ultimo livello, dopo che ha posato la candela.
PROMPT_MANI_VUOTE = {
    ("walking", "front"): "front view, little boy walking toward the viewer in place, a seamless looping walk cycle: the last frame flows "
                          "into the first. Contact, passing, contact, passing: the legs alternate evenly, both arms swing loosely and "
                          "gently at his sides, steady body with a gentle bob, no jumps between frames. Empty hands, no background, no smoke",
    ("walking", "side"): "strict side view profile, little boy walking to the right in place, a seamless looping walk cycle: the last frame "
                         "flows into the first. Contact, passing, contact, passing: each leg swings forward past the other and is in front "
                         "half of the time, the arms swing loosely opposite to the legs. Body and head stay in profile, empty hands, no "
                         "background, no smoke",
    ("walking", "back"): "back view, little boy seen from behind walking away from the viewer in place, a seamless looping walk cycle: the "
                         "last frame flows into the first. Contact, passing, contact, passing: the legs alternate evenly, both arms swing "
                         "loosely and gently at his sides, steady body with a gentle bob, no jumps between frames. Empty hands, clean "
                         "transparent background, no smoke, no glow, no aura",
    **{("idle", v): "almost still: the boy stands with both arms relaxed at his sides and empty hands, only the chest rises very slightly "
                    "with a slow breath; hair, head, arms and legs stay still" for v in ("front", "side", "back")},
}
NOME = {"walking": "walking", "idle": "iddle", "attack": "attack", "run": "run", "charge": "charge",
        "death": "dying", "float": "walking", "place": "placing"}  # nomi dei frame letti da Player.ts
# Frame chiesti a Retro Diffusion. Le camminate se ne fanno dare 16 per trovarci dentro un tratto che si chiude
# in ciclo (comando `ciclo`).
FRAMES = {"walking": 8, "idle": 8, "attack": 8, "run": 8, "charge": 8, "death": 16, "float": 16, "place": 16}
FRAMES_VISTA = {("walking", "side"): 16, ("walking", "front"): 16, ("walking", "back"): 16}

# Lo Zombie porta i resti del vestito di Mark: è uno dei bambini mandati giù prima di lui.
ZOMBIE = ("zombie with teal-green skin, red stitched scars and glowing yellow eyes, wearing the torn remains of a "
          "green hooded jacket, navy trousers and red-brown boots")
PROMPT_ZOMBIE = {
    ("walking", "front"): f"front view, a {ZOMBIE}, shambling toward the viewer in place, arms reaching forward, a "
                          "seamless looping walk cycle: the last frame flows into the first. Contact, passing, contact, "
                          "passing: the legs alternate evenly, slow heavy dragging steps, no jumps between frames, no "
                          "background",
    ("walking", "side"): f"strict side view profile, a {ZOMBIE}, shambling to the right in place, arms reaching "
                         "forward, a seamless looping walk cycle: the last frame flows into the first. Contact, "
                         "passing, contact, passing: each leg swings forward past the other, slow heavy dragging "
                         "steps, body and head stay in profile, no background",
    # Di schiena le braccia si agitavano troppo («i movimenti delle braccia sono troppo accentuati»).
    ("walking", "back"): f"back view, a {ZOMBIE} seen from behind, shambling away from the viewer in place, a seamless "
                         "looping walk cycle: the last frame flows into the first. Contact, passing, contact, "
                         "passing: the legs alternate evenly, slow heavy dragging steps. Both arms stay held still, "
                         "stretched forward, with only a very slight sway: the arms barely move, no background",
    # L'attacco dell'originale: un braccio caricato dietro, poi un unico fendente che lascia nell'aria un arco
    # chiaro, il segno del colpo («come se fendesse l'aria, come nell'originale, che era molto importante»).
    ("attack", "front"): f"front view, a {ZOMBIE}: he pulls one clawed hand back, then swipes it down and across in "
                         "front of his body in one wide claw slash. On the strike frames a bright pale lavender-white "
                         "crescent slash trail cuts through the air along the path of the hand, like a sword swoosh; "
                         "then he returns to the starting pose. Only one arm attacks, the body leans slightly into the "
                         "hit, no background",
    # Di lato l'arco compariva a caso, non dove passava la mano; di schiena finiva anche dietro la schiena.
    # L'arco va bianco e spesso: quelli viola e sottili non piacciono.
    ("attack", "side"): f"strict side view profile facing right, a {ZOMBIE}: he pulls one clawed hand back, then swipes "
                        "it forward to the right in one wide claw slash. A thick bright pure white crescent slash trail "
                        "follows exactly the path of the swinging hand: it starts at the hand and sweeps along with it, "
                        "drawn right behind the moving claw on the strike frames, then fades. Then he returns to the "
                        "starting pose. Only one arm attacks, the slash is white, never purple, no background",
    ("attack", "back"): f"back view, a {ZOMBIE} seen from behind: he pulls one clawed hand back, then swipes it across "
                        "in front of him, away from the viewer, in one wide claw slash. A thick bright pure white "
                        "crescent slash trail cuts the air in front of him, on the far side of his body: from behind "
                        "we only see the ends of the white arc sticking out at the sides and above his shoulders, "
                        "partly hidden by his body; nothing crosses his back. Then he returns to the starting pose. "
                        "Only one arm attacks, the slash is white, never purple, no background",
}


# Lo Scheletro: ossa, brandelli della giacca di Mark e un mozzicone di candela con la fiamma viola. Le lezioni
# dello Zombie entrano nei prompt: braccia quasi ferme nella camminata, un solo fendente con l'arco bianco e
# spesso che segue la mano libera (la candela resta nell'altra), di schiena l'arco davanti a lui.
SCHELETRO = ("skeleton with old bones, glowing purple eye sockets and a few faded rotten shreds of a green hooded "
             "jacket on his shoulders and ribs, holding a short melted candle stub with a purple flame in one hand")
CICLO = ("a seamless looping walk cycle: the last frame flows into the first. Contact, passing, contact, passing: the "
         "legs alternate evenly, no jumps between frames")
FENDENTE = ("he pulls his free hand back, then swipes it in one wide claw slash; the candle stays steady in the other "
            "hand. A thick bright pure white crescent slash trail follows exactly the path of the swinging hand, "
            "drawn right behind the moving hand on the strike frames, then fades; then he returns to the starting "
            "pose. Only the free arm attacks, the slash is white, never purple, no background")
PROMPT_SCHELETRO = {
    ("walking", "front"): f"front view, a {SCHELETRO}, walking toward the viewer in place, rattling steps, {CICLO}. "
                          "The candle arm stays still, the other arm swings only slightly, no background",
    ("walking", "side"): f"strict side view profile, a {SCHELETRO}, walking to the right in place, {CICLO}, each leg "
                         "swings forward past the other, body and skull stay in profile. The candle arm stays "
                         "still, no background",
    ("walking", "back"): f"back view, a {SCHELETRO} seen from behind, walking away from the viewer in place, {CICLO}. "
                         "Both arms stay almost still, the candle steady, no background",
    ("attack", "front"): f"front view, a {SCHELETRO}: {FENDENTE}",
    ("attack", "side"): f"strict side view profile facing right, a {SCHELETRO}: {FENDENTE}",
    ("attack", "back"): f"back view, a {SCHELETRO} seen from behind: {FENDENTE.replace('in one wide claw slash', 'across in front of him, away from the viewer, in one wide claw slash')} "
                        "The slash is in front of him, on the far side of his body: from behind we only see the "
                        "ends of the white arc at his sides, nothing crosses his back",
}

# Il Taurus: un ragazzo che la rabbia ha trasformato in toro dentro la giacca di Mark, che gli è scoppiata addosso.
TAURUS = ("huge dark purple-grey bull monster with white horns and glowing red eyes, wearing the torn remains of a "
          "green hooded jacket burst open on his swollen shoulders and back, shredded sleeves around his front legs")
# La cornata: corna rigide e una scia bianca che segue la punta, come l'arco dello Zombie.
CORNATA = ("The horns are solid hard bone and never bend or change shape. A thick bright pure white crescent slash "
           "trail follows exactly the path of the horn tips: it starts at the horns and sweeps up along with them on "
           "the strike frames, then fades. Then he returns to the starting pose. The slash is white, never purple, "
           "the legs stay planted,")
PROMPT_TAURUS = {
    ("walking", "front"): f"front view, a {TAURUS}, walking slowly and heavily toward the viewer in place on four legs, "
                          f"{CICLO}, the head stays low and steady, no background",
    ("walking", "side"): f"strict side view profile facing right, a {TAURUS}, walking slowly and heavily to the right in "
                         f"place on four legs, {CICLO}, each leg pair moves forward in turn, an even steady pace "
                         "with no hitch, pause or jump between frames, no background",
    ("walking", "back"): f"back view, a {TAURUS} seen from behind, walking slowly and heavily away from the viewer in "
                         f"place on four legs, {CICLO}, all four are bull legs with hooves, the hind legs bend "
                         "backward at the hock like a bull's, never human legs, no background",
    ("run", "front"): f"front view, a {TAURUS}, charging at full speed toward the viewer in place, galloping hard with "
                      "the head down and the horns forward, a seamless looping gallop cycle, no background",
    ("run", "side"): f"strict side view profile facing right, a {TAURUS}, charging at full speed to the right in place, "
                     "galloping hard with the head down and the horns forward, a seamless looping gallop cycle, no "
                     "background",
    ("run", "back"): f"back view, a {TAURUS} seen from behind, charging at full speed away from the viewer in place, "
                     "galloping hard with the head down, a seamless looping gallop cycle, no background",
    ("charge", "front"): f"front view, a {TAURUS} getting ready to charge toward the viewer: he lowers his head with the "
                         "horns forward and scrapes the ground with one front hoof, snorting with rage, a looping "
                         "motion, no background",
    ("charge", "side"): f"strict side view profile facing right, a {TAURUS} getting ready to charge to the right: he "
                        "lowers his head with the horns forward and scrapes the ground with one front hoof, snorting "
                        "with rage, a looping motion, no background",
    ("charge", "back"): f"back view, a {TAURUS} seen from behind getting ready to charge away from the viewer: he "
                        "lowers his head and scrapes the ground with one front hoof, the hind legs stay planted "
                        "under the body and the legs never splay outward, a looping motion, no background",
    ("attack", "front"): f"front view, a {TAURUS}: he pulls his head back, then lunges toward the viewer and hooks "
                         f"his horns up in one violent goring strike. {CORNATA} no background",
    ("attack", "side"): f"strict side view profile facing right, a {TAURUS}: he pulls his head back, then lunges to the "
                        f"right and hooks his horns up in one violent goring strike. {CORNATA} no background",
    ("attack", "back"): f"back view, a {TAURUS} seen from behind: he pulls his head back, then lunges away from the "
                        f"viewer and hooks his horns up in one violent goring strike; the slash is in front of him, so "
                        f"from behind we see it rise past both sides of his head. {CORNATA} no background",
}

# Il Goblin: l'avidità di luce, un bambino che ha bruciato le sue candele e ruba quelle degli altri. Tiene una
# candela rubata in una mano e la clava nell'altra; il colpo è la clava, con l'arco bianco e spesso degli altri.
GOBLIN = ("small green goblin with big pointed ears with purple insides and purple eyes, wearing the torn, too big "
          "remains of a green hooded jacket stuffed with stolen candle stubs and caked with white wax, holding a "
          "lit candle stub with a yellow-green flame in one hand and a wooden club in the other")
CLAVATA = ("he raises the wooden club, then swings it down in one heavy blow; the candle stays steady in the other "
           "hand. A thick bright pure white crescent slash trail follows exactly the path of the club head, drawn "
           "right behind the moving club on the strike frames, then fades; then he returns to the starting pose. "
           "Only the club arm attacks, the club stays rigid wood, the slash is white, never purple, no background")
PROMPT_GOBLIN = {
    ("walking", "front"): f"front view, a {GOBLIN}, walking toward the viewer in place, quick small greedy steps, "
                          f"{CICLO}. The candle arm stays still, no background",
    ("walking", "side"): f"strict side view profile, a {GOBLIN}, walking to the right in place, quick small greedy "
                         f"steps, {CICLO}, each leg swings forward past the other, body and head stay in profile. The "
                         "candle arm stays still, no background",
    ("walking", "back"): f"back view, a {GOBLIN} seen from behind, walking away from the viewer in place, quick small "
                         f"steps, {CICLO}. Both arms stay almost still, the candle steady, no background",
    ("attack", "front"): f"front view, a {GOBLIN}: {CLAVATA}",
    ("attack", "side"): f"strict side view profile facing right, a {GOBLIN}: {CLAVATA}",
    ("attack", "back"): f"back view, a {GOBLIN} seen from behind: {CLAVATA} The slash is in front of him, on the far "
                        "side of his body: from behind we only see the ends of the white arc at his sides and above "
                        "his head, nothing crosses his back",
}


GHOST = ("child ghost: a long faded mint-green sheet that was once a hooded jacket, the hood pulled low over the face "
         "with only two glowing magenta eyes in the dark under it, empty ragged sleeves, the lower edge fraying into "
         "wisps, floating above the ground with no legs and no feet")
FLUTTUA = ("floating forward in place: it bobs gently up and down while the ragged hem, sleeves and wisps flutter "
           "behind it as it glides. A seamless loop: the last frame flows into the first, no jumps between frames. "
           "The hood and the eyes stay steady, never any legs or feet, no background")
ARTIGLIATA = ("it rears up and lunges forward, the sheet flaring wide open and the empty sleeves reaching out like "
              "claws, the magenta eyes flashing brighter, then it sinks back to the starting pose. A thick bright pale "
              "mint-white crescent slash trail sweeps right in front of it on the strike frames, then fades. No legs, "
              "no feet, no background")
PROMPT_GHOST = {
    ("float", "front"): f"front view, a {GHOST}, {FLUTTUA}",
    ("float", "side"): f"strict side view profile facing right, a {GHOST}, {FLUTTUA}",
    ("float", "back"): f"back view, a {GHOST} seen from behind, {FLUTTUA}",
    ("attack", "front"): f"front view, a {GHOST}: {ARTIGLIATA}",
    ("attack", "side"): f"strict side view profile facing right, a {GHOST}: {ARTIGLIATA}",
    # Di schiena le prime prove si giravano verso chi guarda a metà colpo: va detto che resta di spalle.
    ("attack", "back"): f"back view, a {GHOST} seen from behind, attacking something in front of it, away from the "
                        f"viewer: {ARTIGLIATA}. It stays seen from behind on every frame and never turns around: we "
                        "never see its face or its eyes, only the back of the hood and of the sheet. The slash is in "
                        "front of it, on the far side of its body: from behind we only see the ends of the arc at its "
                        "sides and above its hood, nothing crosses its back",
}

@dataclass(frozen=True)
class Personaggio:
    scheda: Path  # le tre viste ferme, figura con i piedi sull'ultima riga
    grezze: Path
    uscita: Path  # cartella dei frame in grafica/fine
    prefisso: str  # nome dei frame: <prefisso>_<vista>_<azione>_<n>
    alto: int  # tela di Retro Diffusion, altezza
    piedi: int  # riga sotto i piedi nella tela di Retro Diffusion
    prompt: dict[tuple[str, str], str]
    largo: int = 64  # tela di Retro Diffusion e del gioco, larghezza, multipla di 8 (il Taurus di lato è lungo)

    @property
    def sotto(self) -> int:
        """Righe vuote da aggiungere sotto: la tela del gioco è alta 2·(piedi − 24), così i piedi stanno 24
        pixel sotto il centro."""
        return 2 * (self.piedi - 24) - self.alto


# Colori da sostituire al montaggio, per foglio: l'arco del colpo è uscito di un colore solo, che nello Zombie
# non compare altrove, ma giallo o viola invece del bianco-lavanda dell'originale (213, 217, 248). Un cambio di
# colore riapplicato a ogni montaggio, non un ritocco del disegno.
ARCO = (213, 217, 248, 255)
RICOLORA: dict[str, dict[tuple[int, int, int, int], tuple[int, int, int, int]]] = {
    "20261130-100332-60412418.png": {(250, 250, 115, 255): ARCO},  # Zombie, attacco di lato E
    "20261130-100643-486f3477.png": {(64, 28, 186, 255): ARCO},  # Zombie, attacco di schiena F
}

CANDELA_DA = 44  # prima colonna della tela in cui può stare la candela posata a terra

GRAFICA = QUI.parent / "grafica" / "fine"
PERSONAGGI = {
    # Mark è alto 56: tela 64×64 con i piedi sul fondo, frame 64×80.
    "mark": Personaggio(QUI / "riferimenti" / "mark-scheda", QUI / ".grezze" / "mark-rd", GRAFICA / "Player",
                        "player", 64, 64, PROMPT_MARK),
    "mark-mani-vuote": Personaggio(QUI / "riferimenti" / "mark-mani-vuote", QUI / ".grezze" / "mark-mani-vuote-rd", GRAFICA / "Player",
                                   "player_nocandle", 64, 64, PROMPT_MANI_VUOTE),
    # Lo Zombie è alto 64: tela 64×80 con 8 righe libere sopra la testa e 8 sotto i piedi, frame 64×96.
    "zombie": Personaggio(QUI / "riferimenti" / "zombie-scheda", QUI / ".grezze" / "zombie-rd", GRAFICA / "Zombie",
                          "zombie", 80, 72, PROMPT_ZOMBIE),
    # Lo Scheletro è alto 64 come lo Zombie.
    "scheletro": Personaggio(QUI / "riferimenti" / "scheletro-scheda", QUI / ".grezze" / "scheletro-rd",
                             GRAFICA / "Skeleton", "skeleton", 80, 72, PROMPT_SCHELETRO),
    # Il Taurus è alto 80 di fronte e lungo circa 80 di lato: tela 96×96 con 8 righe libere sopra e sotto,
    # frame 96×128 in gioco (piedi sempre 24 pixel sotto il centro).
    # Il Goblin è alto 48, più piccolo di Mark: stessa tela di Mark, 64×64 coi piedi sul fondo, frame 64×80.
    "goblin": Personaggio(QUI / "riferimenti" / "goblin-scheda", QUI / ".grezze" / "goblin-rd", GRAFICA / "Goblin",
                          "goblin", 64, 64, PROMPT_GOBLIN),
    # Il Ghost è alto 56 come Mark, sbuffi in fondo al posto dei piedi: stessa tela di Mark.
    "ghost": Personaggio(QUI / "riferimenti" / "ghost-scheda", QUI / ".grezze" / "ghost-rd", GRAFICA / "Ghost",
                         "ghost", 64, 64, PROMPT_GHOST),
    "taurus": Personaggio(QUI / "riferimenti" / "taurus-scheda", QUI / ".grezze" / "taurus-rd", GRAFICA / "Taurus",
                          "taurus", 96, 88, PROMPT_TAURUS, largo=96),
}


def chiave() -> str:
    return (Path.home() / ".config" / "retrodiffusion" / "api.key").read_text().strip()


def primo_frame(p: Personaggio, vista: str) -> str:
    """La scheda sulla tela di Retro Diffusion, piedi sulla riga `piedi`, in base64."""
    fig = Image.open(p.scheda / f"{vista}.png").convert("RGBA")
    fig = fig.crop(fig.getchannel("A").getbbox())
    tela = Image.new("RGBA", (p.largo, p.alto))
    tela.paste(fig, ((p.largo - fig.width) // 2, p.piedi - fig.height))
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


def corpo(p: Personaggio, azione: str, vista: str) -> dict:
    return {"prompt": p.prompt[(azione, vista)], "prompt_style": STILE[azione], "width": p.largo, "height": p.alto,
            "num_images": 1, "frames_duration": FRAMES_VISTA.get((azione, vista), FRAMES[azione]),
            "input_image": primo_frame(p, vista),
            "return_spritesheet": True}


def genera(p: Personaggio, azione: str, vista: str) -> Path:
    x = chiama("POST", "/inferences", {**corpo(p, azione, vista), "async": True})
    while x.get("status") in ("accepted", "pending", "running"):
        time.sleep(3)
        x = chiama("GET", f"/inferences/tasks/{x['task_id']}")
    if x.get("status") not in (None, "succeeded"):
        raise SystemExit(f"generazione fallita (rimborsata): {json.dumps(x)[:400]}")
    ris = x.get("result", x)
    dati = [base64.b64decode(s) for s in ris.get("base64_images") or []]
    dati += [urllib.request.urlopen(urllib.request.Request(u, headers={"User-Agent": "mark-in-dedark/1.0"})).read()
             for u in ris.get("output_urls") or []]
    cartella = p.grezze / f"{azione}-{vista}"
    cartella.mkdir(parents=True, exist_ok=True)
    # Il task in coda al nome: due generazioni finite nello stesso secondo si sovrascrivevano.
    file = cartella / f"{time.strftime('%Y%m%d-%H%M%S')}-{x.get('task_id', '')[:8]}.png"
    file.write_bytes(dati[0])
    print(file.relative_to(QUI.parent), "saldo:", chiama("GET", "/inferences/credits").get("balance"))
    return file


def nel_gioco(p: Personaggio, cella: Image.Image) -> Image.Image:
    t = Image.new("RGBA", (p.largo, p.alto + p.sotto))
    t.paste(cella, (0, 0))
    return t


def normale(im: Image.Image) -> Image.Image:
    n = Image.new("RGBA", im.size, (128, 128, 255, 0))
    n.putalpha(im.getchannel("A"))
    return n


def fogli(p: Personaggio, foglio: Path) -> list[Image.Image]:
    """I frame di un foglio di Retro Diffusion: 4 colonne, tante righe quante ne servono, coi colori di RICOLORA."""
    sh = Image.open(foglio).convert("RGBA")
    if mappa := RICOLORA.get(foglio.name):
        sh.putdata([mappa.get(c, c) for c in sh.get_flattened_data()])
    if sh.width != 4 * p.largo or sh.height % p.alto:
        raise SystemExit(f"{foglio}: atteso un foglio a 4 colonne da {p.largo}×{p.alto}, trovato {sh.size}")
    return [sh.crop(((i % 4) * p.largo, (i // 4) * p.alto, (i % 4 + 1) * p.largo, (i // 4 + 1) * p.alto))
            for i in range(4 * sh.height // p.alto)]


def diversi(a: Image.Image, b: Image.Image) -> int:
    """Pixel che cambiano davvero fra due frame."""
    return sum(1 for v in ImageChops.difference(a, b).convert("L").get_flattened_data() if v > 40)


def ciclo(p: Personaggio, foglio: Path) -> None:
    """Retro Diffusion parte dalla posa ferma della scheda, quindi l'animazione non si chiude su sé stessa e il
    gioco, ricominciando, fa uno scatto. Elenca i tratti più lunghi di 6 frame il cui frame successivo
    all'ultimo è quasi uguale al primo: un tratto con la chiusura sotto la mediana fra frame vicini gira pulito."""
    fr = fogli(p, foglio)
    vicini = sorted(diversi(fr[i], fr[i + 1]) for i in range(len(fr) - 1))
    print("mediana fra frame vicini:", vicini[len(vicini) // 2])
    tratti = sorted((diversi(fr[j], fr[i]), i + 1, j) for i in range(len(fr)) for j in range(i + 6, len(fr)))
    for chiusura, primo, ultimo in tratti[:4]:
        print(f"frame {primo}-{ultimo}: chiusura {chiusura}")


def verso_la_scheda(p: Personaggio, vista: str, frames: list[Image.Image]) -> list[Image.Image]:
    """Ruota un ciclo perché parta dal frame più simile alla scheda: nei nemici il primo frame della camminata fa
    anche da fermo, e un fermo a metà passo si vede a ogni sosta."""
    rif = Image.new("RGBA", frames[0].size)
    fig = Image.open(p.scheda / f"{vista}.png").convert("RGBA")
    fig = fig.crop(fig.getchannel("A").getbbox())
    rif.paste(fig, ((rif.width - fig.width) // 2, p.piedi - fig.height))
    i = min(range(len(frames)), key=lambda k: diversi(frames[k], rif))
    return frames[i:] + frames[:i]


def monta(p: Personaggio, azione: str, vista: str, foglio: Path, primo: int = 1, ultimo: int = 0,
          ruota: bool = False) -> None:
    """Monta i frame da `primo` a `ultimo` (da 1, compresi; 0 = fino in fondo), ruotati verso la scheda se
    `ruota`."""
    tutti = fogli(p, foglio)
    frames = tutti[primo - 1:ultimo or len(tutti)]
    if ruota:
        frames = verso_la_scheda(p, vista, frames)
    n = len(frames)
    cartella = p.uscita
    cartella.mkdir(parents=True, exist_ok=True)
    for f in cartella.glob(f"{p.prefisso}_{vista}_{NOME[azione]}_*.png"):
        f.unlink()
    for i, fr in enumerate(frames, 1):
        fr = nel_gioco(p, fr)
        fr.save(cartella / f"{p.prefisso}_{vista}_{NOME[azione]}_{i}.png")
        # La morte si disegna sopra il buio del game over, dove le normali non servono.
        if azione != "death":
            normale(fr).save(cartella / f"{p.prefisso}_{vista}_{NOME[azione]}_{i}_normal.png")
    if azione == "place":
        candela_a_terra(p, tutti[-5:])
    print(f"{p.prefisso}_{vista}_{NOME[azione]}: {n} frame {p.largo}×{p.alto + p.sotto}")


def candela_a_terra(p: Personaggio, fermi: list[Image.Image]) -> None:
    """La candela che resta nell'erba, presa dagli ultimi frame del gesto, dove Mark è già in piedi: stessa candela e stesso posto, così il
    cambio non si vede. Si separa dalla mano per colore, e solo a destra degli stivali, che hanno lo stesso giallo della fiamma."""
    def sua(c: tuple[int, int, int, int]) -> bool:
        r, g, b, a = c
        fiamma = r > 120 and r - b > 90 and (g < 80 or g > 130 or r > 215)
        cera = r > 160 and 15 < r - b < 90 and abs(r - g) < 22
        stoppino = r > 110 and b < 40 and g < 110
        return a > 0 and (fiamma or cera or stoppino)

    for i, fr in enumerate(fermi, 1):
        fr = nel_gioco(p, fr)
        im = Image.new("RGBA", fr.size)
        for y in range(fr.height * 2 // 5, fr.height):
            for x in range(CANDELA_DA, fr.width):
                if sua(c := fr.getpixel((x, y))):
                    im.putpixel((x, y), c)
        im.save(p.uscita / f"{p.prefisso}_laid_candle_{i}.png")
        normale(im).save(p.uscita / f"{p.prefisso}_laid_candle_{i}_normal.png")


if __name__ == "__main__":
    a = sys.argv[1:]
    if not a or a[0] not in PERSONAGGI:
        raise SystemExit(__doc__)
    p, a = PERSONAGGI[a[0]], a[1:]
    if len(a) == 3 and a[0] == "costo":
        print(chiama("POST", "/inferences", {**corpo(p, a[1], a[2]), "check_cost": True}).get("balance_cost"))
    elif len(a) == 3 and a[0] == "genera":
        genera(p, a[1], a[2])
    elif len(a) in (4, 6, 7) and a[0] == "monta":
        monta(p, a[1], a[2], Path(a[3]), *(int(x) for x in a[4:6]), *(a[6:] == ["ruota"],) * (len(a) == 7))
    elif len(a) == 2 and a[0] == "ciclo":
        ciclo(p, Path(a[1]))
    else:
        raise SystemExit(__doc__)
