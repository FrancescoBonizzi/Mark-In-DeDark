"""Fa gli effetti sonori del gioco dalle registrazioni in `Web/suoni/` (tutte CC0, elenco in `suoni/FONTI.md`).

    strumenti/.venv/bin/python strumenti/genera-suoni.py                                # tutti, nel gioco
    strumenti/.venv/bin/python strumenti/genera-suoni.py --in CARTELLA [key ghost]      # prove: chi comincia così
    strumenti/.venv/bin/python strumenti/genera-suoni.py --in CARTELLA --alternative    # le versioni da confrontare

Servono numpy (`pip install numpy`) e ffmpeg. Scrive `public/assets/sounds/<nome>.mp3` (o `<nome>_K.mp3`, se il suono
ha varianti) e `src/generatedSounds.ts`, con le varianti e la durata dei cicli. I file escono tutti con la stessa
sonorità: quanto si sente ognuno in partita lo decide `src/services/sounds.ts`.
"""
import subprocess
import sys
import tempfile
from functools import lru_cache
from pathlib import Path

import numpy as np

QUI = Path(__file__).resolve().parent.parent
SORGENTI = QUI / "suoni"
USCITA = QUI / "public" / "assets" / "sounds"
ELENCO = QUI / "src" / "generatedSounds.ts"
SR = 44100
# Il volume percepito a cui escono tutti, misurato sui 50 ms più forti; il picco resta sotto 0,89 (−1 dB).
SONORITA = 0.16
PICCO = 0.89
# In testa e in coda ai cicli resta un pezzo del giro: l'mp3 aggiunge un silenzio ai bordi, e il gioco ripete solo la parte
# in mezzo (`LOOP_MARGIN_MS` in generatedSounds.ts).
MARGINE_CICLO = 0.1


# --- mattoni -------------------------------------------------------------------------------------------------------

@lru_cache(None)
def _leggi(nome, canali):
    trovati = [p for p in SORGENTI.rglob(nome + ".*")]
    if len(trovati) != 1:
        raise SystemExit(f"{nome}: {len(trovati)} sorgenti in {SORGENTI}")
    b = subprocess.run(["ffmpeg", "-v", "error", "-i", str(trovati[0]), "-ac", str(canali), "-ar", str(SR), "-f", "f32le", "-"],
                       capture_output=True, check=True).stdout
    return np.frombuffer(b, np.float32).astype(np.float64).reshape(-1, canali)


def reg(nome, tono=1.0, da=0.0, a=None, g=1.0):
    """Una registrazione, a picco 1: `tono` 0.5 = un'ottava sotto e lunga il doppio; `da` e `a` in secondi, prima del tono."""
    x = _leggi(nome, 1)[:, 0]
    x = x[int(da * SR):None if a is None else int(a * SR)]
    if tono != 1.0:
        x = np.interp(np.arange(0, len(x) - 1, tono), np.arange(len(x)), filtro(x, alto=min(20000, 20000 / tono)))
    x = x / (np.abs(x).max() + 1e-9)
    # Il silenzio in testa farebbe arrivare il suono dopo il gesto.
    x = x[max(0, np.argmax(np.abs(x) > 0.06) - int(0.004 * SR)):]
    return sfuma(x, 0.002, min(0.03, len(x) / SR / 4)) * g


def filtro(x, basso=None, alto=None, ordine=4):
    """Taglia sotto `basso` e sopra `alto` (Hz)."""
    F = np.fft.rfft(x, axis=0)
    f = np.fft.rfftfreq(len(x), 1 / SR)
    m = np.ones_like(f)
    if basso:
        m *= 1 / np.sqrt(1 + (basso / np.maximum(f, 1e-3)) ** (2 * ordine))
    if alto:
        m *= 1 / np.sqrt(1 + (f / alto) ** (2 * ordine))
    return np.fft.irfft(F * (m if x.ndim == 1 else m[:, None]), len(x), axis=0)


def sfuma(x, entra=0.005, esce=0.05):
    x = x.copy()
    n, m = min(len(x), int(entra * SR)), min(len(x), int(esce * SR))
    forma = (slice(None),) + (None,) * (x.ndim - 1)
    if n:
        x[:n] *= np.linspace(0, 1, n)[forma]
    if m:
        x[-m:] *= (np.linspace(1, 0, m) ** 1.5)[forma]
    return x


def insieme(*pezzi):
    """Somma pezzi ognuno col suo istante: (secondi, suono)."""
    lungo = max(int(t * SR) + len(x) for t, x in pezzi)
    out = np.zeros(lungo)
    for t, x in pezzi:
        i = int(t * SR)
        out[i:i + len(x)] += x
    return out


def stanza(x, coda=0.9, quanto=0.2, alto=3500, seme=1):
    """Il riverbero di una stanza di pietra: coda in secondi, `quanto` si sente rispetto al suono."""
    n = int(coda * SR)
    r = np.random.default_rng(seme).normal(size=n) * np.exp(-6.9 * np.arange(n) / n)
    r[:int(0.012 * SR)] = 0
    r = filtro(r, 120, alto, 2)
    r /= np.sqrt((r ** 2).sum())
    lungo = len(x) + n
    bagnato = np.fft.irfft(np.fft.rfft(x, lungo) * np.fft.rfft(r, lungo), lungo)
    return sfuma(np.pad(x, (0, n)) + bagnato * quanto, 0, 0.1)


def rumore(secondi, basso, alto, seme=0, ordine=3):
    x = filtro(np.random.default_rng(seme).normal(size=int(secondi * SR)), basso, alto, ordine)
    return x / np.abs(x).max()


def inviluppo(*punti):
    """Punti (secondi, valore) uniti da rette."""
    t, v = zip(*punti)
    return np.interp(np.arange(int(t[-1] * SR)) / SR, t, v)


def tonfo(da=90, a=42, secondi=0.35):
    """Un colpo grave: un seno che scende e si spegne."""
    t = np.arange(int(secondi * SR)) / SR
    f = a + (da - a) * np.exp(-t * 18)
    return np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t * 5 / secondi) * inviluppo((0, 0), (0.004, 1), (secondi, 1))


def soffio(secondi=0.35, seme=3):
    """La fiamma che si spegne: aria, e un filo di stoppino."""
    aria = rumore(secondi, 180, 1400, seme) * inviluppo((0, 0), (0.03, 1), (0.1, 0.45), (secondi, 0))
    stoppino = rumore(secondi, 3500, 9000, seme + 1) * inviluppo((0, 0), (0.06, 0), (0.09, 0.22), (secondi, 0))
    return aria + stoppino


def accende(tono=1.0, seme=5):
    """Una fiamma che prende: lo scatto e l'aria che si gonfia."""
    vampa = rumore(0.6 / tono, 140, 1600, seme) * inviluppo((0, 0), (0.05, 1), (0.2, 0.4), (0.6 / tono, 0))
    scintille = rumore(0.6 / tono, 3000, 9000, seme + 1) * inviluppo((0, 0.5), (0.03, 0.25), (0.2, 0.05), (0.6 / tono, 0))
    return vampa + scintille


def ciclo(x, sfumata=1.5):
    """Lo chiude ad anello (la coda si sovrappone alla testa) e aggiunge i margini."""
    n, m = int(sfumata * SR), int(MARGINE_CICLO * SR)
    # Un giro lungo un numero intero di centesimi di secondo, così in millisecondi è esatto.
    x = x[:n + (len(x) - n) // (SR // 100) * (SR // 100)]
    t = np.linspace(0, np.pi / 2, n)
    if x.ndim == 2:
        t = t[:, None]
    corpo = x[:-n].copy()
    corpo[:n] = corpo[:n] * np.sin(t) + x[-n:] * np.cos(t)
    return np.concatenate([corpo[-m:], corpo, corpo[:m]])


def stereo(sinistra, destra):
    n = min(len(sinistra), len(destra))
    return np.stack([sinistra[:n], destra[:n]], axis=1)


# --- i suoni -------------------------------------------------------------------------------------------------------
# Un suono è una funzione che restituisce una traccia o la lista delle sue varianti. Il nome è quello di sounds.ts.

SUONI = {}
ALTERNATIVE = {}


def suono(f):
    SUONI[f.__name__] = f
    return f


def alternativa(f):
    """Una versione scartata, o ancora da scegliere: esce solo con --alternative."""
    ALTERNATIVE[f.__name__] = f
    return f


# Mark

@suono
def stepSnow():
    return [filtro(reg(f"Corsica_S-Walking_on_snow_covered_gravel_{n:02d}", a=0.5), 90, 9000) for n in (1, 2, 3, 6, 8, 11)]


@suono
def stepStone():
    # La suola è morbida (Kenney), la punta secca sulla pietra viene dalle scarpe di Fantozzi.
    punte = ["L1", "R1", "L2", "R2", "L3", "R3"]
    return [stanza(insieme((0, filtro(reg(f"footstep0{i}"), 70, 2500)), (0.01, filtro(reg(f"Fantozzi-Stone{p}", g=0.35), 500, 7000))),
                   0.6, 0.14) for i, p in enumerate(punte)]


@suono
def candlePickup():
    return stanza(insieme((0, reg("cloth2", 1.2, g=0.5)), (0.06, filtro(reg("bookPlace3", 1.7), 250, 5000)),
                          (0.16, filtro(reg("bookPlace1", 2.0, g=0.6), 250, 5000))), 0.6, 0.12)


@suono
def candlePlace():
    return stanza(insieme((0, filtro(reg("bookPlace2", 1.4, g=0.9), 120, 3500)), (0.1, accende(1.2) * 0.6)), 0.7, 0.15)


@suono
def candleEmpty():
    return insieme((0, reg("cloth4", 1.1, g=0.8)), (0.12, filtro(reg("sfx100v2_switch_01", 0.8, g=0.5), 200, 3000)))


@suono
def candleDying():
    # Tre secondi: la fiamma sbatte sempre più forte sotto i colpi, e il gioco la ferma quando si spegne.
    n = 3.0
    t = np.arange(int(n * SR)) / SR
    sbatte = 0.35 + 0.65 * np.clip(np.sin(2 * np.pi * np.cumsum(5 + 5 * t / n) / SR), 0, 1) ** 2
    return filtro(rumore(n, 160, 1500, 8) + 0.25 * rumore(n, 2500, 7000, 9), 120) * sbatte * inviluppo((0, 0), (0.15, 0.7), (2.6, 1), (3, 0.6))


@suono
def candleOut():
    return stanza(soffio(0.4), 0.6, 0.15)


@suono
def keyPickup():
    return stanza(insieme((0, filtro(reg("keys_02", 0.85), 300, 9000)), (0.22, filtro(reg("keys_03", 0.8, g=0.6), 300, 8000)),
                          (0.02, filtro(reg("gong_01", 1.5, g=0.22), 500, 4000))), 1.3, 0.28)


@suono
def memoryFound():
    # Uno xilofono da bambini, un po' più lento e lontano: il nastrino è una cosa lasciata da un bambino.
    return stanza(filtro(reg("child's_xylophone-1", 0.84), 250, 5000), 2.2, 0.55, 4500)


@suono
def lockedDoor():
    return stanza(insieme((0, reg("chain_01", 0.45)), (0.1, filtro(reg("metal_hit_03", 0.8, g=0.6), 90, 3000)), (0.34, reg("chain_02", 0.5, g=0.6))),
                  0.9, 0.2)


@suono
def markCaught():
    # Il fiato che si spezza: nessun grido, è un bambino.
    return stanza(insieme((0, filtro(reg("breath_02", 1.15), 500, 6000)), (0.0, tonfo(110, 50, 0.4) * 0.6)), 0.8, 0.2)


@suono
def markDeath():
    return stanza(insieme((0, filtro(reg("Deep Break 6", 0.85), 60, 1200)), (0.12, filtro(reg("creature_slime_02", 0.7, g=0.5), 80, 1500)),
                          (0.35, soffio(0.5, 12) * 0.8), (0.0, tonfo(80, 36, 0.7) * 0.7)), 1.6, 0.35, 2000)


@suono
def gameOver():
    return stanza(filtro(reg("gong_02", 0.42), 40, 1400), 3.0, 0.5, 1500)


@suono
def fall():
    aria = np.zeros(int(0.9 * SR))
    for k, (basso, alto) in enumerate([(700, 2200), (350, 1100), (150, 550)]):
        aria += rumore(0.9, basso, alto, 20 + k) * inviluppo((0, 0), (0.12 + 0.24 * k, 1), (0.42 + 0.24 * k, 0.05), (0.9, 0))
    return stanza(insieme((0, aria * 0.7), (0.95, tonfo(75, 34, 0.5) * 0.9), (0.95, filtro(reg("stones_01", 0.6, g=0.35), 100, 1500))), 1.8, 0.45, 1200)


# Porte, trappole, muri

@suono
def gateCreak():
    return stanza(insieme((0.3, filtro(reg("creak2", 0.8), 300, 5000)), (0.35, filtro(reg("metal_sheet_06", 0.6, g=0.3), 200, 3000))), 0.5, 0.1)


@suono
def gateSlam():
    return stanza(insieme((0, filtro(reg("metal_slam_01", 0.8), 60, 4000)), (0.02, filtro(reg("metal_close_01", 0.7, g=0.5), 200, 5000)), (0, tonfo(90, 45, 0.3) * 0.5)),
                  0.9, 0.2)


@suono
def gateOpen():
    return stanza(insieme((0, filtro(reg("metal_open_01", 0.7, g=0.6), 150, 5000)), (0.05, filtro(reg("creak1", 0.8), 300, 5000)), (0.6, filtro(reg("creak2", 0.7, g=0.7), 300, 4000))), 0.6, 0.12)


@suono
def doorCreak():
    return stanza(insieme((0.3, filtro(reg("creak1", 0.6), 150, 3500)), (0.3, rumore(0.7, 50, 220, 31) * inviluppo((0, 0), (0.2, 0.5), (0.7, 0)))), 1.0, 0.25)


@suono
def doorSlam():
    return stanza(insieme((0, filtro(reg("doorClose_4", 0.75), 45, 3000)), (0, filtro(reg("slam_02", 0.7, g=0.6), 45, 2000)), (0, tonfo(80, 38, 0.5) * 0.7)), 1.9, 0.4, 2000)


@suono
def lanternsLit():
    return stanza(insieme((0, accende(1.0, 40)), (0.16, accende(0.9, 44) * 0.9), (0.1, filtro(reg("gong_01", 0.7, g=0.12), 200, 1800))), 1.4, 0.3)


@suono
def chainsFall():
    return stanza(insieme((0, reg("lock_open_01", 0.9, da=0.3, g=0.8)), (0.12, reg("chain_03", 0.42)), (0.3, reg("chain_01", 0.4, g=0.9)),
                          (0.45, filtro(reg("metal_falling_01", 0.75, da=0.55, g=0.8), 150, 5000)), (0.62, reg("chain_02", 0.36, g=0.8))), 1.2, 0.28)


@suono
def doorOpen():
    return stanza(insieme((0, filtro(reg("doorOpen_2", 0.8), 45, 3500)), (0.1, filtro(reg("creak2", 0.55, g=0.45), 150, 3000)),
                          (0, rumore(1.6, 40, 160, 33) * inviluppo((0, 0), (0.3, 0.7), (1.2, 0.5), (1.6, 0)))), 1.8, 0.35, 2500)


@suono
def trapCrack():
    # Due secondi, il tempo che la lastra regge: gli scricchiolii si fanno più fitti e più forti.
    rng = np.random.default_rng(6)
    pezzi = [(0, filtro(reg("item_stone_01", 0.7, g=0.5), 80, 3000)), (0.9, filtro(reg("item_stone_01", 0.6, g=0.8), 80, 3000))]
    t = 0.05
    while t < 1.9:
        n = rng.integers(1, 5)
        pezzi.append((t, filtro(reg(f"stones_0{n}", rng.uniform(0.6, 1.0), a=0.15, g=0.25 + 0.5 * t / 2), 150, 5000)))
        t += 0.42 - 0.17 * t
    return insieme(*pezzi)[:int(2.05 * SR)]


@suono
def trapCollapse():
    return stanza(insieme((0, filtro(reg("Deep Break 1", 0.7), 50, 3500)), (0.08, filtro(reg("stones_03", 0.7, g=0.7), 80, 4000)), (0.25, filtro(reg("stones_02", 0.6, g=0.5), 80, 2500)),
                          (0, tonfo(90, 35, 0.6))), 1.7, 0.4, 2200)


@suono
def wallBreak():
    return stanza(insieme((0, filtro(reg("explosion", 0.8, g=0.8), 40, 2500)), (0, filtro(reg("slam_02", 0.6), 45, 2500)), (0.05, filtro(reg("Deep Break 4", 0.7, g=0.8), 60, 4000)),
                          (0.2, filtro(reg("stones_03", 0.75, g=0.7), 100, 5000)), (0.5, filtro(reg("stones_01", 0.7, g=0.5), 100, 4000)), (0.85, filtro(reg("stones_02", 0.8, g=0.35), 100, 4000)),
                          (0, tonfo(100, 32, 0.9))), 1.8, 0.35, 2500)


# Mostri

@suono
def zombieStep():
    # Un piede che poggia e l'altro che striscia.
    return [stanza(insieme((0, filtro(reg(f"footstep0{i + 5}", 0.8), 60, 1800)), (0.08, filtro(reg(f"Fantozzi-Sand{p}", 0.6, g=0.55), 200, 3500))), 0.6, 0.15)
            for i, p in enumerate(["L1", "R1", "L2", "R2"])]


@suono
def zombieMoan():
    # Voce acuta e rallentata: un bambino che si lamenta piano, non un mostro che ruggisce (docs/STORIA.md).
    return [stanza(filtro(insieme((0, reg("ooh", t)), (0.1, reg("breath", 0.5, g=0.3))), 120, 2600), 1.5, 0.45, 2500, k)
            for k, t in enumerate((0.72, 0.62, 0.8))]


@suono
def skeletonStep():
    coppie = [(0, 4), (3, 6), (5, 8), (1, 7), (2, 9)]
    return [stanza(insieme((0, reg(str(a), 0.8)), (0.045 + 0.01 * a, reg(str(b), 0.9, g=0.6)), (0, filtro(reg("footstep02", 1.2, g=0.3), 100, 1500))), 0.7, 0.18)
            for a, b in coppie]


@suono
def skeletonSeesYou():
    scossa = [(0.03 + 0.045 * k, reg(str(k % 10), 1.0 + 0.03 * k, g=0.5 + 0.05 * k)) for k in range(9)]
    return stanza(insieme(*scossa, (0, filtro(reg("breath_02", 0.75), 400, 5000)), (0.4, filtro(reg("Deep Break 9", 1.1, g=0.8), 150, 5000)), (0.4, tonfo(140, 60, 0.4) * 0.7)), 1.2, 0.3)


@suono
def skeletonLost():
    return stanza(insieme((0, reg("4", 0.7)), (0.5, reg("6", 0.65, g=0.8)), (0.62, reg("8", 0.7, g=0.5)), (1.15, reg("0", 0.6, g=0.6))), 1.0, 0.3)


@suono
def taurusStep():
    return [stanza(insieme((0, filtro(reg(f"sfx100v2_wood_hit_0{1 + k % 2}", 0.6 + 0.05 * k), 40, 1500)), (0, tonfo(85, 42, 0.25) * 0.7), (0.01, filtro(reg("Fantozzi-StoneL2", 0.7, g=0.25), 300, 4000))), 0.7, 0.15)
            for k in range(4)]


@suono
def taurusCharge():
    # Un secondo, la preparazione della carica: sbuffa, poi il ringhio sale fino allo scatto.
    ringhio = reg("roar_02", 0.72)
    ringhio = ringhio[:int(0.95 * SR)] * inviluppo((0, 0.4), (0.7, 1), (0.95, 0.7))[:len(ringhio)]
    return stanza(insieme((0, filtro(reg("nose", 0.5, g=0.8), 80, 3000)), (0.12, filtro(ringhio, 50, 2500)), (0.1, filtro(reg("grunt_06", 0.6, g=0.6), 50, 1500))), 0.6, 0.2)


@suono
def taurusImpact():
    return stanza(insieme((0, filtro(reg("slam_02", 0.6), 40, 2000)), (0, tonfo(95, 34, 0.7)), (0.06, filtro(reg("stones_01", 0.8, g=0.4), 100, 3500)), (0.45, filtro(reg("nose", 0.45, g=0.4), 80, 2000))), 1.4, 0.35, 2000)


@suono
def goblinStep():
    return [filtro(reg(f"footstep0{k}", 1.7), 200, 5000) for k in (0, 1, 2, 6)]


@suono
def goblinVoice():
    # Annusa la luce: due o tre fiati corti e affamati.
    fiati = [((0, 1.35), (0.17, 1.5), (0.33, 1.2)), ((0, 1.5), (0.14, 1.6)), ((0, 1.2), (0.2, 1.45), (0.33, 1.6), (0.46, 1.3))]
    return [stanza(insieme(*[(t, filtro(reg("nose", p, g=0.9), 350, 6000)) for t, p in f], (f[-1][0] + 0.12, filtro(reg("breath_02", 1.4, g=0.5), 600, 7000))), 0.6, 0.18)
            for f in fiati]


@suono
def ghostLoop():
    # Un fiato lontano che non finisce mai.
    x = np.concatenate([reg("ghostbreath", 0.7), reg("ghostbreath", 0.62)[::-1]])
    return ciclo(stanza(filtro(x, 250, 3000), 2.5, 0.8, 2500), 1.2)


@suono
def ghostFollows():
    # Il fiato trattenuto, all'improvviso preso: ti ha sentito.
    x = filtro(reg("breath", 0.55), 400, 5000)[::-1]
    return stanza(insieme((0, x), (0.1, filtro(reg("ghostbreath", 1.3, da=1.0, a=2.2, g=0.6), 400, 4000))), 1.8, 0.5, 3500)


@suono
def strike():
    return [stanza(insieme((0, filtro(reg(n, t), 60, 2500)), (0, tonfo(120, 55, 0.2) * 0.5)), 0.5, 0.12) for n, t in (("sfx100v2_hit_01", 0.8), ("sfx100v2_hit_02", 0.8), ("sfx100v2_hit_01", 0.68))]


# Luoghi

@suono
def brazierLoop():
    return ciclo(filtro(reg("fire", a=14), 180, 9000) + 0.15 * rumore(14, 120, 500, 50), 1.5)


def _vento(nome, da):
    return filtro(reg(nome, 0.8, da=da, a=da + 21), 60, 2500)


@suono
def windLoop():
    return ciclo(stereo(_vento("wind1", 0), _vento("wind3", 0)), 3)


def _castello(secondi=24):
    """Aria ferma sotto la pietra: un fondo grave che respira piano, e uno spiffero."""
    t = np.arange(int(secondi * SR)) / SR
    canali = []
    for k in (0, 1):
        fondo = rumore(secondi, 30, 140, 60 + k, 2) * (0.8 + 0.2 * np.sin(2 * np.pi * t / 12 + k))
        spiffero = rumore(secondi, 280, 700, 70 + k) * (0.5 + 0.5 * np.sin(2 * np.pi * t / 8 + 2 * k)) ** 2
        canali.append(fondo + 0.16 * spiffero)
    return stereo(*canali)


@suono
def castleLoop():
    return ciclo(_castello(), 3)


@suono
def wombLoop():
    # Il Ventre del Padre: lo stesso fondo, e sotto un cuore lento, 45 battiti al minuto.
    x = _castello(24 + 3)
    battito = filtro(insieme((0, tonfo(62, 38, 0.4)), (0.3, tonfo(54, 34, 0.45) * 0.7)), None, 160)
    cuore = np.zeros(len(x))
    for k in range(int(27 / (4 / 3))):
        i = int(k * 4 / 3 * SR)
        cuore[i:i + len(battito)] += battito[:len(cuore) - i]
    return ciclo(x * 0.7 + cuore[:, None] * 0.8, 3)


@suono
def castleFar():
    # Il castello che si assesta, lontano: un legno, un portone, una goccia.
    goccia = np.sin(2 * np.pi * np.cumsum(inviluppo((0, 900), (0.03, 1500), (0.12, 1600))) / SR) * inviluppo((0, 0), (0.004, 1), (0.12, 0))
    return [stanza(filtro(reg("tree_creak", 0.7, da=2.6, a=4.2), 100, 1500), 2.5, 0.9, 1500),
            stanza(filtro(reg("doorClose_4", 0.55), 40, 500), 3.0, 1.0, 700),
            stanza(insieme((0, goccia), (0.42, goccia * 0.4)), 2.5, 0.7, 3000)]


# Menu e pagine

@suono
def menuMove():
    return filtro(reg("sfx100v2_switch_02", 0.8), 150, 2500)


@suono
def menuSelect():
    return stanza(insieme((0, filtro(reg("metalLatch", 0.8), 150, 5000)), (0.05, accende(1.5, 80) * 0.35)), 0.7, 0.18)


@suono
def menuBack():
    return filtro(reg("bookClose", 0.9), 100, 2500)


@suono
def diaryOpen():
    return filtro(reg("bookFlip2"), 200, 9000)


@suono
def diaryClose():
    return insieme((0, filtro(reg("bookFlip3", g=0.5), 200, 8000)), (0.1, filtro(reg("bookClose"), 90, 3000)))


@suono
def textAppears():
    return filtro(reg("paper_03", 0.9), 400, 6000)


# Le versioni da confrontare

@alternativa
def zombieMoan_mostro():
    return stanza(filtro(reg("monster_04", 0.85), 50, 1500), 1.5, 0.4, 1800)


@alternativa
def ghostLoop_ninnananna():
    # Canticchia piano, come chi si fa coraggio nel nascondiglio.
    return ciclo(stanza(filtro(reg("ghostly_humming", 1.5, da=14, a=32), 180, 2200), 2.5, 0.7, 2200), 1.2)


@alternativa
def memoryFound_soffio():
    return stanza(insieme((0, filtro(reg("ghostbreath", 1.4, da=0.8, a=2.4, g=0.6), 500, 5000)), (0.2, filtro(reg("gong_01", 1.8, g=0.5), 600, 4000))), 2.2, 0.5, 4500)


# --- uscita --------------------------------------------------------------------------------------------------------

def _sonorita(x):
    """Il volume dei 50 ms più forti, pesato come l'orecchio: i gravi sotto 150 Hz contano poco."""
    m = filtro(x if x.ndim == 1 else x.mean(axis=1), 150, 9000, 1)
    n = int(0.05 * SR)
    e = np.convolve(m ** 2, np.ones(n) / n, "same")
    return np.sqrt(e.max())


def pareggia(x):
    x = x * SONORITA / (_sonorita(x) + 1e-9)
    # Chi supera il picco si schiaccia morbido, invece di perdere volume tutto intero.
    ginocchio = PICCO * 0.6
    sopra = np.abs(x) > ginocchio
    x[sopra] = np.sign(x[sopra]) * (ginocchio + (PICCO - ginocchio) * np.tanh((np.abs(x[sopra]) - ginocchio) / (PICCO - ginocchio)))
    return x


def taglia_silenzio(x):
    """La coda che non si sente più."""
    e = np.abs(x if x.ndim == 1 else x.max(axis=1))
    ultimo = np.nonzero(e > e.max() * 0.004)[0][-1]
    return sfuma(x[:ultimo + 1], 0, 0.03)


def scrivi(x, dove):
    canali = 1 if x.ndim == 1 else 2
    with tempfile.NamedTemporaryFile(suffix=".mp3") as t:
        subprocess.run(["ffmpeg", "-v", "error", "-y", "-f", "f32le", "-ar", str(SR), "-ac", str(canali), "-i", "-", "-map_metadata", "-1",
                        "-c:a", "libmp3lame", "-q:a", "5", "-fflags", "+bitexact", t.name], input=x.astype(np.float32).tobytes(), check=True)
        dove.write_bytes(Path(t.name).read_bytes())


def genera(nome, f, cartella):
    """Scrive il suono e dice ciò che il gioco ne deve sapere."""
    esito = f()
    ciclico = nome.split("_")[0].endswith("Loop")
    varianti = esito if isinstance(esito, list) else [esito]
    for k, x in enumerate(varianti, 1):
        x = pareggia(x if ciclico else taglia_silenzio(x))
        dove = cartella / (f"{nome}_{k}.mp3" if isinstance(esito, list) else f"{nome}.mp3")
        scrivi(x, dove)
        print(f"{dove.name:26s} {len(x) / SR:5.2f} s  {dove.stat().st_size / 1024:5.0f} KB  picco {np.abs(x).max():.2f}")
    if ciclico:
        return f"{{ loopMs: {round((len(varianti[0]) / SR - 2 * MARGINE_CICLO) * 1000)} }}"
    return f"{{ variants: {len(esito)} }}" if isinstance(esito, list) else "{}"


def main():
    argomenti = sys.argv[1:]
    cartella = None
    if "--in" in argomenti:
        i = argomenti.index("--in")
        cartella = Path(argomenti[i + 1])
        del argomenti[i:i + 2]
    quali = SUONI
    if "--alternative" in argomenti:
        argomenti.remove("--alternative")
        quali = ALTERNATIVE
    if cartella is None and (argomenti or quali is ALTERNATIVE):
        raise SystemExit("Nel gioco si scrivono tutti insieme, in pochi secondi: per provarne alcuni serve --in CARTELLA.")
    if cartella:
        cartella.mkdir(parents=True, exist_ok=True)
        for n, f in quali.items():
            if not argomenti or any(n.startswith(a) for a in argomenti):
                genera(n, f, cartella)
        return

    USCITA.mkdir(parents=True, exist_ok=True)
    for vecchio in USCITA.glob("*.mp3"):
        vecchio.unlink()
    righe = [f"    {n}: {genera(n, f, USCITA)}," for n, f in SUONI.items()]
    ELENCO.write_text("\n".join([
        "// GENERATO da strumenti/genera-suoni.py: non modificare a mano.",
        "",
        "/** In testa e in coda a ogni ciclo c'è un pezzo del giro in più: si ripete solo la parte in mezzo. */",
        f"export const LOOP_MARGIN_MS = {round(MARGINE_CICLO * 1000)};",
        "",
        "/** I suoni in `public/assets/sounds/`: quante varianti ha ognuno, e quanto dura il giro di quelli che si ripetono. */",
        "export const SOUND_FILES = {",
        *righe,
        "} as const satisfies Record<string, { variants?: number; loopMs?: number }>;",
        "",
    ]), encoding="utf-8")


if __name__ == "__main__":
    main()
