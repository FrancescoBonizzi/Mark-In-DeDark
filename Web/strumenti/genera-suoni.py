"""Fa gli effetti sonori del gioco dalle registrazioni in `Web/suoni/` (tutte CC0, elenco in `suoni/FONTI.md`).

    strumenti/.venv/bin/python strumenti/genera-suoni.py                                # tutti, nel gioco
    strumenti/.venv/bin/python strumenti/genera-suoni.py --in CARTELLA [key ghost]      # prove: chi comincia così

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
# Il volume percepito a cui escono tutti, in dB (`_sonorita`); il picco resta sotto 0,89 (−1 dB).
SONORITA = -20
PICCO = 0.89
# In testa e in coda ai cicli resta un pezzo del giro: l'mp3 aggiunge un silenzio ai bordi, e il gioco ripete solo la parte
# in mezzo (`LOOP_MARGIN_MS` in generatedSounds.ts).
MARGINE_CICLO = 0.1


# --- mattoni -------------------------------------------------------------------------------------------------------

@lru_cache(None)
def _leggi(nome):
    trovati = [p for p in SORGENTI.rglob(nome + ".*")]
    if len(trovati) != 1:
        raise SystemExit(f"{nome}: {len(trovati)} sorgenti in {SORGENTI}")
    b = subprocess.run(["ffmpeg", "-v", "error", "-i", str(trovati[0]), "-ac", "1", "-ar", str(SR), "-f", "f32le", "-"],
                       capture_output=True, check=True).stdout
    return np.frombuffer(b, np.float32).astype(np.float64)


def reg(nome, tono=1.0, da=0.0, a=None, g=1.0):
    """Una registrazione, a picco 1: `tono` 0.5 = un'ottava sotto e lunga il doppio; `da` e `a` in secondi, prima del tono."""
    x = _leggi(nome)
    x = x[int(da * SR):None if a is None else int(a * SR)]
    if tono != 1.0:
        x = np.interp(np.arange(0, len(x) - 1, tono), np.arange(len(x)), filtro(x, alto=min(20000, 20000 / tono)))
    x = x / (np.abs(x).max() + 1e-9)
    # Il silenzio in testa farebbe arrivare il suono dopo il gesto.
    x = x[max(0, np.argmax(np.abs(x) > 0.06) - int(0.004 * SR)):]
    return sfuma(x, 0.002, min(0.03, len(x) / SR / 4)) * g


def allunga(x, quanto):
    """Più lungo `quanto` volte senza cambiare il tono."""
    b = subprocess.run(["ffmpeg", "-v", "error", "-f", "f32le", "-ar", str(SR), "-ac", "1", "-i", "-", "-af", f"atempo={1 / quanto}", "-f", "f32le", "-"],
                       input=x.astype(np.float32).tobytes(), capture_output=True, check=True).stdout
    return np.frombuffer(b, np.float32).astype(np.float64)


def filtro(x, basso=None, alto=None, ordine=4):
    """Taglia sotto `basso` e sopra `alto` (Hz)."""
    F = np.fft.rfft(x)
    f = np.fft.rfftfreq(len(x), 1 / SR)
    m = np.ones_like(f)
    if basso:
        m *= 1 / np.sqrt(1 + (basso / np.maximum(f, 1e-3)) ** (2 * ordine))
    if alto:
        m *= 1 / np.sqrt(1 + (f / alto) ** (2 * ordine))
    return np.fft.irfft(F * m, len(x))


def sfuma(x, entra=0.005, esce=0.05):
    x = x.copy()
    n, m = min(len(x), int(entra * SR)), min(len(x), int(esce * SR))
    if n:
        x[:n] *= np.linspace(0, 1, n)
    if m:
        x[-m:] *= np.linspace(1, 0, m) ** 1.5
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


def graffia(x, quanto=3):
    """Una voce spinta oltre il suo limite: satura e si fa roca."""
    return np.tanh(x / (np.abs(x).max() + 1e-9) * quanto)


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


def bolla(da, a, secondi):
    """Una bolla che si chiude nell'acqua: un seno breve che sale."""
    t = np.arange(int(secondi * SR)) / SR
    return sfuma(np.sin(2 * np.pi * np.cumsum(da + (a - da) * (t / secondi) ** 1.6) / SR) * np.exp(-t * 5 / secondi), 0.002, 0.01)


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
    corpo = x[:-n].copy()
    corpo[:n] = corpo[:n] * np.sin(t) + x[-n:] * np.cos(t)
    return np.concatenate([corpo[-m:], corpo, corpo[:m]])


# --- i suoni -------------------------------------------------------------------------------------------------------
# Un suono è una funzione che restituisce una traccia o la lista delle sue varianti. Il nome è quello di sounds.ts.

SUONI = {}
# I pezzi in cui si può cominciare anche da metà: a quanti millesimi. Lo scrive il suono stesso.
META = {}


def suono(f):
    SUONI[f.__name__] = f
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
def stepGrass():
    # Fantozzi cammina sulla sabbia, più chiara e più piano: con l'erba che struscia sugli stivali diventa un prato.
    return [insieme((0, filtro(reg(f"footstep0{i}", 0.95, g=0.7), 70, 900)), (0.01, filtro(reg(f"Fantozzi-Sand{p}", g=0.6), 300, 6000)),
                    (0.03, rumore(0.26, 1800, 7500, 40 + i) * inviluppo((0, 0), (0.05, 0.4), (0.12, 0.16), (0.26, 0))))
            for i, p in enumerate(["L1", "R1", "L2", "R2"])]


@suono
def stepPuddle():
    # Acqua bassa sulla pietra: lo schiaffo della suola, l'acqua che si apre, e le bolle che si chiudono dietro il piede.
    out = []
    for i in range(4):
        r = np.random.default_rng(70 + i)
        schiaffo = rumore(0.16, 500, 3800, 80 + i) * inviluppo((0, 0), (0.006, 1), (0.04, 0.35), (0.16, 0))
        spruzzo = rumore(0.34, 1600, 7000, 90 + i) * inviluppo((0, 0), (0.05, 0.5), (0.13, 0.28), (0.34, 0))
        bolle = [(0.05 + r.uniform(0, 0.2), bolla(f := r.uniform(380, 900), f * r.uniform(1.4, 1.9), r.uniform(0.025, 0.06)) * r.uniform(0.15, 0.4)) for _ in range(6)]
        out.append(stanza(insieme((0, filtro(reg(f"footstep0{i}", g=0.45), 70, 1500)), (0.005, schiaffo * 0.55), (0.02, spruzzo * 0.45), *bolle), 0.7, 0.16))
    return out


@suono
def stepFlesh():
    # Il pavimento del Ventre cede sotto il piede: un tonfo ovattato e la pelle umida che si stacca.
    fango = _leggi("creature_slime_02")
    out = []
    for i in range(5):
        a = 0.02 + 0.09 * i
        umido = filtro(sfuma(fango[int(a * SR):int((a + 0.16) * SR)], 0.02, 0.09), 220, 2600)
        umido = umido / (np.abs(umido).max() + 1e-9)
        out.append(stanza(insieme((0, tonfo(125 + 6 * i, 70, 0.16) * 0.4), (0, filtro(reg(f"footstep0{i}", 0.85), 110, 1000)), (0.06, umido * 0.5)), 0.45, 0.12, 1500))
    return out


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
def wallCandleCatch():
    # Uno stoppino che riprende: un respiro più che una vampa, e nessuno scatto.
    out = []
    for i, tono in enumerate((1.0, 1.12, 0.92, 1.2)):
        d = 0.5 / tono
        aria = rumore(d, 260 * tono, 1500 * tono, 120 + i) * inviluppo((0, 0), (0.09, 1), (0.2, 0.42), (d, 0))
        filo = rumore(d, 3200, 8000, 130 + i) * inviluppo((0, 0), (0.03, 0.16), (0.12, 0.05), (d, 0))
        out.append(stanza(aria + filo, 0.6, 0.18))
    return out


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
    # Il fiato che si spezza: il grido arriva dopo, con la morte.
    return stanza(insieme((0, filtro(reg("breath_02", 1.15), 500, 6000)), (0.0, tonfo(110, 50, 0.4) * 0.6)), 0.8, 0.2)


@suono
def markDeath():
    # Il grido sta sopra a tutto: si tiene, si incrina e cala. È la voce di un uomo alzata fino a quella di un bambino:
    # quella di una donna, anche abbassata, resta femminile. Sotto, il corpo che cede e la candela che si spegne.
    grido = allunga(reg("3yell9", 1.32), 1.3)
    corpo = insieme((0, filtro(reg("Deep Break 6", 0.85), 60, 1200)), (0.12, filtro(reg("creature_slime_02", 0.7, g=0.5), 80, 1500)), (0, tonfo(80, 36, 0.7) * 0.7))
    return stanza(insieme((0, filtro(grido, 200, 6500)), (0.6, corpo * 0.3), (1.15, soffio(0.5, 12) * 0.3)), 1.8, 0.4, 3500)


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
def ribsCreak():
    # Le costole dell'ingresso del Ventre che si piegano: ossa che scricchiolano, non legno.
    ossa = [(0.05 + 0.13 * i, filtro(reg(str(n), 0.6 - 0.02 * i, g=0.5), 90, 3500)) for i, n in enumerate((3, 5, 1, 7, 2))]
    return stanza(insieme(*ossa, (0.1, filtro(reg("creak1", 0.45, g=0.5), 90, 1400))), 1.1, 0.28, 1800)


@suono
def ribsSlam():
    return stanza(insieme((0, filtro(reg("Deep Break 4", 0.6, g=0.7), 60, 3000)), (0, tonfo(76, 36, 0.5) * 0.8), (0.03, filtro(reg("9", 0.6, g=0.6), 90, 3000)),
                          (0.09, filtro(reg("4", 0.7, g=0.4), 120, 3000))), 1.6, 0.35, 1600)


@suono
def leadOpen():
    # I battenti di piombo: pesanti e sordi, il metallo non squilla.
    return stanza(insieme((0, tonfo(70, 38, 0.5) * 0.6), (0, filtro(reg("metal_open_01", 0.45, g=0.7), 60, 1200)),
                          (0, rumore(1.8, 40, 260, 37) * inviluppo((0, 0), (0.3, 0.8), (1.3, 0.55), (1.8, 0)))), 1.9, 0.35, 1500)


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
def waterDrop():
    # Una goccia in una pozza, in una cella vuota: la bolla d'aria che si chiude sale di tono, e la stanza la ripete.
    def bolla(da, a, secondi):
        t = np.arange(int(secondi * SR)) / SR
        return np.sin(2 * np.pi * np.cumsum(da + (a - da) * (t / secondi) ** 1.6) / SR) * np.exp(-t * 5 / secondi)
    return [stanza(insieme((0, sfuma(bolla(da, da * 1.7, 0.09), 0.002, 0.02)), (0.07, sfuma(bolla(da * 1.35, da * 2.1, 0.05), 0.002, 0.02) * 0.4)), 1.6, 0.35)
            for da in (620, 760, 910)]


@suono
def heartbeat():
    # Il cuore del Ventre: due colpi alla distanza di `SECOND_AT` in `Heart.ts`, ovattati dalla carne. Il tonfo solo grave sparirebbe
    # nelle casse di un portatile: la pelle che si tende sta fra 120 e 420 Hz.
    def colpo(da, a, forza, seme):
        pelle = rumore(0.16, 120, 420, seme) * inviluppo((0, 0), (0.012, 1), (0.05, 0.35), (0.16, 0))
        return insieme((0, tonfo(da, a, 0.3)), (0, filtro(tonfo(da * 2.3, a * 2.2, 0.18), 90, 500) * 0.55), (0, pelle * 0.3)) * forza
    return [stanza(insieme((0, colpo(82, 44, 1, s)), (0.408, colpo(96, 52, 0.65, s + 1))), 0.8, 0.22, 700) for s in (31, 35)]


@suono
def wallBreak():
    # Più lungo e più chiaro dell'urto contro un muro che regge: lo schianto, i mattoni che piovono, gli ultimi che rotolano.
    schianto = insieme((0, filtro(reg("explosion", 1.0), 90, 5000)), (0, filtro(reg("slam_02", 0.8), 80, 4000)), (0.03, filtro(reg("Deep Break 4", 0.9, g=0.8), 150, 6000)), (0, tonfo(110, 36, 0.8) * 0.8))
    frana = [(0.12, "stones_03", 0.8, 1), (0.28, "stones_01", 0.9, 0.95), (0.45, "stones_02", 0.75, 0.85), (0.62, "stones_03", 1.05, 0.85),
             (0.85, "stones_01", 1.15, 0.75), (1.1, "stones_02", 1.0, 0.6), (1.45, "item_stone_01", 0.9, 0.45), (1.75, "item_stone_01", 1.15, 0.3)]
    return stanza(insieme((0, graffia(schianto, 1.6) * 0.9), *[(quando, filtro(reg(n, tono, g=g), 200, 7000)) for quando, n, tono, g in frana]), 1.6, 0.35, 3500)


# Mostri

@suono
def zombieStep():
    # Un piede che poggia e l'altro che striscia.
    return [stanza(insieme((0, filtro(reg(f"footstep0{i + 5}", 0.8), 60, 1800)), (0.08, filtro(reg(f"Fantozzi-Sand{p}", 0.6, g=0.55), 200, 3500))), 0.6, 0.15)
            for i, p in enumerate(["L1", "R1", "L2", "R2"])]


@suono
def zombieMoan():
    # Un lamento lungo e grave, di chi cammina da troppo tempo. Corto o acuto sembra il verso di un cane.
    pezzi = [(0.33, 2.47), (3.69, 5.95), (6.68, 8.65), (11.7, 14.19)]
    return [stanza(filtro(sfuma(reg("darsycho__zombie-moans", 0.92, da=da, a=a), 0.12, 0.3), 70, 2800), 1.5, 0.35, 2200, k)
            for k, (da, a) in enumerate(pezzi)]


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
    # Uno sbuffo e subito il ruggito, che copre il secondo di preparazione e lo scatto. La rabbia sta fra 150 e 2000 Hz: più
    # sotto le casse di un portatile non la rendono, e restava un brontolio.
    ruggito = graffia(filtro(reg("troll-roars", 0.8, da=7.05, a=8.7), 90, 4000), 3.5)
    gola = graffia(reg("gorilla_roar", 0.62, da=0, a=0.7), 2.5)
    petto = reg("roar_02", 0.72)
    return stanza(insieme((0, filtro(reg("nose", 0.6, g=0.7), 120, 3500)), (0.12, ruggito), (0.12, filtro(gola, 150, 3000) * 0.6), (0.9, filtro(gola, 150, 3000) * 0.5), (0.1, filtro(petto, 50, 800) * 0.5)), 0.9, 0.25, 2500)


@suono
def taurusImpact():
    return stanza(insieme((0, filtro(reg("slam_02", 0.6), 40, 2000)), (0, tonfo(95, 34, 0.7)), (0.06, filtro(reg("stones_01", 0.8, g=0.4), 100, 3500)), (0.45, filtro(reg("nose", 0.45, g=0.4), 80, 2000))), 1.4, 0.35, 2000)


@suono
def goblinStep():
    return [filtro(reg(f"footstep0{k}", 1.7), 200, 5000) for k in (0, 1, 2, 6)]


@suono
def goblinVoice():
    # Ridacchia al buio, piccolo e contento: ha visto una luce da prendersi. Si taglia fra una risata e l'altra.
    risate = [("ghostly_cackle_laugh_1", 1.12, 0.53, 1.9), ("ghostly_cackle_laugh_1", 1.12, 1.9, 3.75), ("evil_cackle_laugh_1", 1.3, 4.98, 6.45)]
    return [stanza(filtro(sfuma(reg(n, tono, da=da, a=a), 0.02, 0.15), 180, 4500), 1.8, 0.45, 3000, k) for k, (n, tono, da, a) in enumerate(risate)]


@suono
def ghostLoop():
    # Canticchia a bocca chiusa, come chi si fa coraggio nel nascondiglio.
    return ciclo(stanza(filtro(reg("ghostly_humming", 1.5, da=14, a=32), 180, 2200), 2.5, 0.7, 2200), 1.2)


@suono
def gardenWindLoop():
    # Il vento nell'erba alta: due fruscii che crescono e calano ognuno per conto suo, a onde lente come quelle che si vedono.
    n = 24
    t = np.arange(int(n * SR)) / SR
    onda = lambda periodi, fase: 0.55 + 0.45 * sum(np.sin(2 * np.pi * t / p + fase * p) for p in periodi) / len(periodi)
    return ciclo(rumore(n, 250, 1300, 60, 1) * onda((7.0, 11.3), 1) + 0.5 * rumore(n, 2200, 6500, 61, 1) * onda((4.7, 8.9), 2), 3)


@suono
def birdCall():
    # Lontani: senza i bassi del microfono e con le note più acute smorzate dall'aria.
    return [filtro(sfuma(reg("birds-isaiah658", da=da, a=a), 0.12, 0.35), 1500, 7000)
            for da, a in ((1.35, 4.85), (5.7, 7.6), (9.8, 13.8), (14.8, 17.3), (24.7, 27.95))]


@suono
def ghostFollows():
    # Il fiato trattenuto, all'improvviso preso: ti ha sentito.
    x = filtro(reg("breath", 0.55), 400, 5000)[::-1]
    return stanza(insieme((0, x), (0.1, filtro(reg("ghostbreath", 1.3, da=1.0, a=2.2, g=0.6), 400, 4000))), 1.8, 0.5, 3500)


@suono
def strike():
    return [stanza(insieme((0, filtro(reg(n, t), 60, 2500)), (0, tonfo(120, 55, 0.2) * 0.5)), 0.5, 0.12) for n, t in (("sfx100v2_hit_01", 0.8), ("sfx100v2_hit_02", 0.8), ("sfx100v2_hit_01", 0.68))]


# Musica: il preludio in do diesis minore di Rachmaninov (op. 3 n. 2, 1892), solo la parte lenta

NOTE = {n: i for i, n in enumerate("C C# D D# E F F# G G# A A# B".split())}
# Una nota ogni tre semitoni, come le registrazioni di Upright Piano KW, che qui sono quelle suonate piano.
REGISTRATE = {0: "C", 3: "Ds", 6: "Fs", 9: "A"}


def nota(nome, secondi, forza):
    """Una nota del pianoforte: la registrazione più vicina, al massimo un semitono più su o più giù. Lasciato il tasto si
    spegne in poco più di mezzo secondo."""
    m = NOTE[nome[:-1]] + 12 * (int(nome[-1]) + 1)
    vicina = min(range(21, 109, 3), key=lambda k: abs(k - m))
    x = _leggi(f"piano_{REGISTRATE[vicina % 12]}{vicina // 12 - 1}")
    tono = 2 ** ((m - vicina) / 12)
    x = np.interp(np.arange(0, min(len(x) - 1, (secondi + 1.2) * SR * tono), tono), np.arange(len(x)), x)
    tasto = int(secondi * SR)
    if len(x) > tasto:
        x[tasto:] *= np.exp(-np.arange(len(x) - tasto) / SR * 6)
    return sfuma(x, 0, 0.05) * forza


def pianoforte(movimento, *accordi):
    """Suona accordi (quando, quanto, forza, note), coi tempi in movimenti di `movimento` secondi, in una stanza lontana.
    Le dita non cadono mai insieme al millesimo né con la stessa forza: senza, si sente la macchina."""
    caso = np.random.default_rng(4)
    pezzi = []
    for quando, quanto, forza, note in accordi:
        for i, n in enumerate(note.split()):
            ritardo = i * 0.006 + caso.uniform(0, 0.008)
            pezzi.append((quando * movimento + ritardo, nota(n, quanto * movimento, forza * caso.uniform(0.9, 1.1))))
    return stanza(filtro(insieme(*pezzi), 45, 2600, 2), 3.2, 0.45, 2200)


def ottave(n):
    return f"{n}1 {n}2 {n}3"


# Gli accordi sopra le ottave gravi. Il do diesis minore è la casa: ogni frase ci torna.
DO_DIESIS_MINORE = "E3 G#3 C#4 E4 G#4 C#5"
MI = "G#3 B3 E4 G#4 B4 E5"
RE_DIESIS = "G3 A#3 D#4 G4 A#4 D#5"
RE_SETTIMA = "F#3 C4 D4 F#4 A4 D5"
RE = "F#3 A3 D4 F#4 A4 D5"
FA_DIESIS_MINORE = "A3 C#4 F#4 A4 C#5 F#5"
SOL_DIESIS_MINORE = "B3 D#4 G#4 B4 D#5 G#5"
SI_SETTIMA = "F#3 A3 D#4 F#4 A4 D#5"
SI_MINORE = "D3 F#3 B3 D4 F#4 B4"
SOL_DIESIS_SETTIMA = "D#3 F#3 C4 D#4 F#4 C5"
SOSPESO = "B3 C#4 G#4 B4 C#5 G#5"


def tre_note(gravi, sopra, forza=1.0):
    """Una battuta sulle tre note: le ottave gravi sui movimenti 1, 2 e 3, e cinque accordi in controtempo."""
    tasti = [(k, (1.1, 1.1, 2)[k], (0.9, 0.85, 0.9)[k] * forza, g) for k, g in enumerate(gravi)]
    return tasti + [(q, 0.48, 0.54 * forza, s) for q, s in zip((0.5, 1.5, 2.5, 3, 3.5), sopra)]


def otto_accordi(sopra, forza=1.0):
    """Una battuta di otto accordi, uno ogni mezzo movimento."""
    return [(k / 2, 0.5, 0.56 * forza * (1 if k % 2 == 0 else 0.88), s) for k, s in enumerate(sopra)]


@suono
def musicTheme():
    # Tutta la parte lenta, battute 1-14. Finisce in do diesis minore e si spegne, quindi può ricominciare da capo.
    la, sol, do = ottave("A"), ottave("G#"), ottave("C#")
    eco = (RE_SETTIMA, SOL_DIESIS_SETTIMA, DO_DIESIS_MINORE)
    # Quanto dura un movimento, e la battuta: rallenta dove la frase respira.
    battute = [
        (1.55, [(0, 1.05, 0.95, la), (1, 1.05, 0.9, sol), (2, 6, 0.95, do)]),
        (1.55, [(2.5, 0.48, 0.5, DO_DIESIS_MINORE), (3, 0.48, 0.52, MI), (3.5, 0.48, 0.5, RE_DIESIS)]),
        (1.55, tre_note((la, sol, do), (*eco, MI, RE_DIESIS))),
        (1.5, tre_note((la, sol, do), (*eco, SOSPESO, FA_DIESIS_MINORE))),
        (1.5, tre_note(("C2 C3 C4", ottave("B"), ottave("E")),
                       ("F#3 A3 E4 F#4 A4 E5", SI_SETTIMA, MI, "D#4 E4 B4 D#5 E5 B5", "C#4 E4 A4 C#5 E5 A5"))),
        (1.55, tre_note(("E2 E3 E4", "D#2 D#3 D#4"), ("A#3 C#4 G#4 A#4 C#5 G#5", "A#3 C#4 G4 A#4 C#5 G5", SOL_DIESIS_MINORE,
                                                      "C#4 E4 A4 C#5 E5 A5", FA_DIESIS_MINORE)) + [(2, 4.5, 0.85, sol)]),
        (1.5, otto_accordi((SOL_DIESIS_MINORE, MI, FA_DIESIS_MINORE, SI_SETTIMA, MI, MI, FA_DIESIS_MINORE, SI_SETTIMA))),
        (1.6, otto_accordi((MI, DO_DIESIS_MINORE, SI_SETTIMA, SOL_DIESIS_SETTIMA, DO_DIESIS_MINORE, DO_DIESIS_MINORE, MI, RE_DIESIS), 0.9)),
        (1.55, tre_note((la, sol, do), (*eco, SOSPESO, FA_DIESIS_MINORE))),
        (1.55, tre_note((la, sol), ("F#3 C4 E4 F#4 A4 E5", SOL_DIESIS_SETTIMA, DO_DIESIS_MINORE, RE, SI_MINORE), 0.95) + [(2, 4.5, 0.8, "C#2 C#3")]),
        (1.6, otto_accordi((DO_DIESIS_MINORE, "C#3 E3 A3 C#4 E4 A4", SI_MINORE, "B2 F#3 G#3 B3 D4 G#4", "C#3 F#3 A3 C#4 F#4 A4",
                            "C#3 F#3 A3 C#4 F#4 A4", "E3 F#3 C#4 E4 F#4 C#5", SI_MINORE), 0.9)),
        (1.6, tre_note(("G2 G3", "G#2 G#3", "C#2 C#3"),
                       ("E3 A3 C#4 E4 A4", "D#3 F#3 G#3 C4 D#4 G#4", "G#2 E3 C#4", "B2 G#3 E4", "A#2 G3 D#4"))),
        (1.65, tre_note((la, sol, do), ("F#3 C4 D4", "D#3 F#3 C4", "G#2 E3 C#4", "B2 G#3 E4", "A#2 G3 D#4"), 0.95)),
        (1.8, tre_note((la, sol), ("F#3 C4 D4", "D#3 F#3 C4"), 0.85) + [(2, 5, 0.75, do), (2.5, 4.5, 0.45, "G#2 E3 C#4")]),
    ]
    inizio, accordi = 0.0, []
    for k, (movimento, battuta) in enumerate(battute):
        if k == 8:  # battuta 9: tornano le tre note, comincia una frase nuova
            META["musicTheme"] = round(inizio * 1000)
        accordi += [(inizio + quando * movimento, quanto * movimento, forza, note) for quando, quanto, forza, note in battuta]
        inizio += 4 * movimento
    return pianoforte(1, *accordi)


@suono
def musicEnding():
    # Le ultime battute: la stessa ottava grave come una campana, e sopra un accordo che si spegne.
    campane = ["E3 A3 C#4 E4 A4 C#5", "E3 A#3 C#4 E4 G#4 C#5", "E3 G3 C#4 E4 A4 C#5", "E3 F#3 A#3 C#4 E4 F#4 A#4 C#5", "D#3 F#3 A3 C#4 D#4 F#4 A4 C#5"]
    rintocchi = [r for i, (a, grave, sopra) in enumerate(zip(campane, (0.8, 0.7, 0.6, 0.5, 0.42), (0.42, 0.38, 0.34, 0.29, 0.25)))
                 for r in ((4 * i, 4, grave, ottave("C#")), (4 * i + 1, 3, sopra, a))]
    return pianoforte(1.6, *rintocchi, (20, 7, 0.36, ottave("C#")), (21.2, 6, 0.21, DO_DIESIS_MINORE))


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


# --- uscita --------------------------------------------------------------------------------------------------------

def _sonorita(x):
    """Quanto si sente, in dB: i 200 ms più forti (l'orecchio somma su quel tempo, e un colpo breve pare più piano), pesati
    come in BS.1770 e con i gravi attenuati, perché le casse di un portatile non li rendono."""
    F, f = np.fft.rfft(x), np.fft.rfftfreq(len(x), 1 / SR)
    z = np.exp(-2j * np.pi * f / 48000)  # i coefficienti della norma sono per 48 kHz
    peso = np.abs((1.53512486 - 2.69169619 * z + 1.19839281 * z ** 2) / (1 - 1.69065929 * z + 0.73248077 * z ** 2))
    m = np.fft.irfft(F * peso / np.sqrt(1 + (120 / np.maximum(f, 1e-3)) ** 2), len(x))
    n = int(0.2 * SR)
    somma = np.cumsum(np.pad(m ** 2, (n, n)))
    return 10 * np.log10((somma[n:] - somma[:-n]).max() / n + 1e-12)


def pareggia(x):
    # Chi supera il picco si schiaccia morbido, invece di perdere volume tutto intero; poi si rimisura.
    ginocchio = PICCO * 0.6
    guadagno = 1.0
    for _ in range(8):
        y = x * guadagno
        sopra = np.abs(y) > ginocchio
        y[sopra] = np.sign(y[sopra]) * (ginocchio + (PICCO - ginocchio) * np.tanh((np.abs(y[sopra]) - ginocchio) / (PICCO - ginocchio)))
        guadagno *= 10 ** ((SONORITA - _sonorita(y)) / 20)
    return y


def taglia_silenzio(x):
    """La coda che non si sente più."""
    e = np.abs(x)
    ultimo = np.nonzero(e > e.max() * 0.004)[0][-1]
    return sfuma(x[:ultimo + 1], 0, 0.03)


def scrivi(x, dove):
    with tempfile.NamedTemporaryFile(suffix=".mp3") as t:
        subprocess.run(["ffmpeg", "-v", "error", "-y", "-f", "f32le", "-ar", str(SR), "-ac", "1", "-i", "-", "-map_metadata", "-1",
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
    if nome in META:
        return f"{{ halfwayMs: {META[nome]} }}"
    return f"{{ variants: {len(esito)} }}" if isinstance(esito, list) else "{}"


def main():
    argomenti = sys.argv[1:]
    cartella = None
    if "--in" in argomenti:
        i = argomenti.index("--in")
        cartella = Path(argomenti[i + 1])
        del argomenti[i:i + 2]
    if cartella is None and argomenti:
        raise SystemExit("Nel gioco si scrivono tutti insieme, in pochi secondi: per provarne alcuni serve --in CARTELLA.")
    if cartella:
        cartella.mkdir(parents=True, exist_ok=True)
        for n, f in SUONI.items():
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
        "/** I suoni in `public/assets/sounds/`: quante varianti ha ognuno, quanto dura il giro di quelli che si ripetono, e dove comincia una frase a metà. */",
        "export const SOUND_FILES = {",
        *righe,
        "} as const satisfies Record<string, { variants?: number; loopMs?: number; halfwayMs?: number }>;",
        "",
    ]), encoding="utf-8")


if __name__ == "__main__":
    main()
