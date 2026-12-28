import { Howl, Howler } from "howler";
import { AssetsRoot } from "../assets/constants";
import { LOOP_MARGIN_MS, SOUND_FILES } from "../generatedSounds";
import { CELL_SIZE } from "../grid/GameCell";
import { isAudioUnlocked } from "./AudioUnlocker";
import { SOUNDS, type SoundName } from "./sounds";

/** `genera-suoni.py` riconosce dal nome i suoni da ripetere: senza `Loop` in fondo il ciclo non c'è, e il suono resta muto. */
type LoopName = Extract<SoundName, `${string}Loop`>;

interface Point {
  x: number;
  y: number;
}

interface Playing {
  name: SoundName;
  howl: Howl;
  id: number;
  /** Viene da un punto del mondo, non da Mark né dall'interfaccia. */
  isPlaced: boolean;
}

/** Oltre questa distanza da Mark un suono del mondo non si sente: poco più di quanto si vede ai lati. */
const HEARING_UNITS = 8 * CELL_SIZE;
/** Da qui in su un suono del mondo si nota sopra i passi di Mark: entro 6 celle e mezza. */
const NEARBY_GAIN = 0.2;
/** A questa distanza di lato un suono sta tutto da quella parte; mai del tutto, che in cuffia dà fastidio. */
const PAN_UNITS = 6 * CELL_SIZE;
const MAX_PAN = 0.7;
const STOP_FADE_MS = 90;
/** Cominciando da metà di un pezzo: un attimo prima della nota, entrando piano, o si sente uno scatto. */
const HALFWAY_LEAD_MS = 60;
const HALFWAY_FADE_MS = 40;
/** Usciti dalla partita, la coda di un suono (il portone che si apre, il game over) sfuma invece di troncarsi. */
const LEAVE_FADE_MS = 900;
/** Prima di richiedere di nuovo un file non arrivato: un suono in ciclo lo chiederebbe a ogni fotogramma. */
const RETRY_MS = 2000;
const LOOP_SPRITE = "loop";
/** Le tacche del volume: a quella più alta i suoni escono come sono stati regolati in `sounds.ts`. */
export const MAX_VOLUME = 5;
const VOLUME_KEY = "mark-volume";
/** Di quando i suoni si potevano solo spegnere: si legge finché non si sceglie un volume. */
const MUTED_KEY = "mark-suoni-spenti";

function readVolume(): number {
  try {
    const saved = localStorage.getItem(VOLUME_KEY);
    if (saved !== null && /^[0-5]$/.test(saved)) return Number(saved);
    return localStorage.getItem(MUTED_KEY) === "1" ? 0 : MAX_VOLUME;
  } catch {
    return MAX_VOLUME;
  }
}

/** Le tacche si sentono a passi simili: l'orecchio giudica i rapporti, e in proporzione le più basse sarebbero quasi uguali al massimo. */
const volumeGain = (volume: number) => (volume / MAX_VOLUME) ** 1.5;

class SoundManager {
  private readonly _howls = new Map<SoundName, Howl[]>();
  private _playing: Playing[] = [];
  private _paused: Playing[] = [];
  private _held: Playing[] = [];
  private _fading: Playing[] = [];
  private readonly _loops = new Map<SoundName, Playing>();
  private readonly _lastVariant = new Map<SoundName, number>();
  private _listener: Point = { x: 0, y: 0 };
  private _volume = readVolume();

  /**
   * I suoni dei menu, all'avvio e prima di ogni pagina: su un audio a 48 kHz il primo suono creato fa chiudere e
   * riaprire il contesto a Howler, e `wireAudioUnlockOnce` accenderebbe quello chiuso.
   */
  loadUi(): void {
    Howler.volume(volumeGain(this._volume));
    for (const name of Object.keys(SOUND_FILES) as SoundName[]) if (SOUNDS[name].isUi) this._load(name);
  }

  /**
   * Apre l'audio del browser, che altrimenti Howler apre al primo suono (circa 100 ms di blocco), e scarica tutti i
   * suoni: va fatto durante il caricamento. Howler non ha un metodo apposta: lo apre la prima lettura del volume.
   */
  warmUp(): void {
    Howler.volume();
    for (const name of Object.keys(SOUND_FILES) as SoundName[]) this._load(name);
  }

  /** Da 0 (spento) a `MAX_VOLUME`. */
  get volume(): number {
    return this._volume;
  }

  /** Vale anche per le prossime volte. A zero i suoni continuano muti: rialzando, sono al punto giusto. */
  setVolume(volume: number): void {
    this._volume = Math.max(0, Math.min(MAX_VOLUME, volume));
    Howler.volume(volumeGain(this._volume));
    try {
      localStorage.setItem(VOLUME_KEY, String(this._volume));
    } catch {
      // Memoria del browser bloccata: vale finché la pagina è aperta.
    }
  }

  /** Se da lì un suono arriva a Mark abbastanza forte da notarlo: circa quanto si vede ai lati. */
  isNearby(at: Point): boolean {
    return this._heardFrom(at).gain > NEARBY_GAIN;
  }

  /** Se il suono sta andando: in pausa no. */
  isPlaying(name: SoundName): boolean {
    return this._playing.some((p) => p.name === name);
  }

  /** Dove sta Mark: da lì si sentono i suoni del mondo. */
  setListener(at: Point): void {
    this._listener = { x: at.x, y: at.y };
  }

  /**
   * Suona una volta. Con `at` il suono viene da un punto del mondo: più piano se è lontano da Mark, e dal suo lato.
   * Restituisce come fermarlo prima della fine, sfumando in `fadeMs`.
   */
  play(name: SoundName, at?: Point): (fadeMs?: number) => void {
    const nothing = () => {};
    // Prima del primo gesto Howler terrebbe da parte i suoni, e li farebbe partire tutti insieme.
    if (!isAudioUnlocked()) return nothing;
    const heard = at ? this._heardFrom(at) : { gain: 1, pan: 0 };
    if (heard.gain === 0) return nothing;
    const howls = this._load(name);
    const howl = howls[this._pickVariant(name, howls.length)]!;
    // Ancora in scarico: arriverebbe in ritardo su ciò che si vede.
    if (howl.state() !== "loaded") return nothing;

    const playing: Playing = { name, howl, id: howl.play(), isPlaced: at !== undefined };
    howl.volume(SOUNDS[name].volume * heard.gain, playing.id);
    // Anche al centro: il pan di Howler toglie 3 dB, e senza un mostro in colonna con Mark suonerebbe più forte degli altri.
    if (at) howl.stereo(heard.pan, playing.id);
    this._playing.push(playing);
    howl.once("end", () => this._forget(playing), playing.id);
    return (fadeMs = STOP_FADE_MS) => {
      if (!this._playing.includes(playing)) return;
      this._forget(playing);
      this._fadeOut(playing, fadeMs);
    };
  }

  /** Come `play`, ma dalla frase che comincia a metà del pezzo. */
  playFromHalfway(name: "musicTheme"): (fadeMs?: number) => void {
    const stop = this.play(name);
    const playing = this._playing.find((p) => p.name === name);
    if (playing) {
      playing.howl.seek((SOUND_FILES[name].halfwayMs - HALFWAY_LEAD_MS) / 1000, playing.id);
      playing.howl.fade(0, SOUNDS[name].volume, HALFWAY_FADE_MS, playing.id);
    }
    return stop;
  }

  /**
   * Un suono che si ripete, da richiamare a ogni fotogramma. Viene dalla più vicina a Mark fra le
   * `sources` (due Ghost sono un suono solo). `gain` lo alza o lo abbassa.
   */
  loop(name: LoopName, sources: readonly Point[], gain = 1): void {
    let heard = { gain: 0, pan: 0 };
    for (const at of sources) {
      const h = this._heardFrom(at);
      if (h.gain > heard.gain) heard = h;
    }
    let playing = this._loops.get(name);
    if (!playing) {
      const howl = this._load(name)[0]!;
      if (heard.gain === 0 || !isAudioUnlocked() || howl.state() !== "loaded") return;
      playing = { name, howl, id: howl.play(LOOP_SPRITE), isPlaced: true };
      this._loops.set(name, playing);
      this._playing.push(playing);
    }
    playing.howl.volume(Math.min(1, SOUNDS[name].volume * heard.gain * gain), playing.id);
    playing.howl.stereo(heard.pan, playing.id);
  }

  /** Ferma tutto ciò che è della partita: i suoni di menu finiscono, e quelli in `kept` continuano. */
  stopAll(kept: readonly SoundName[] = []): void {
    const isKept = (p: Playing) => SOUNDS[p.name].isUi || kept.includes(p.name);
    for (const p of this._playing) if (!isKept(p)) this._fadeOut(p, LEAVE_FADE_MS);
    for (const p of [...this._paused, ...this._held]) p.howl.stop(p.id);
    this._held = [];
    this._playing = this._playing.filter(isKept);
    this._paused = [];
    this._loops.clear();
  }

  /** Chiude in fretta ciò che sta ancora sfumando dalla partita di prima. */
  endFades(): void {
    const fading = this._fading;
    this._fading = [];
    for (const p of fading) {
      p.howl.off("fade", undefined, p.id);
      this._fadeOut(p, STOP_FADE_MS);
    }
  }

  /** Il mondo si ferma mentre la telecamera mostra l'uscita: un ruggito che continuasse lascerebbe muta la carica che annuncia. */
  holdPlaced(): void {
    const held = this._playing.filter((p) => p.isPlaced && !SOUNDS[p.name].isAmbient);
    for (const p of held) p.howl.pause(p.id);
    this._held.push(...held);
    this._playing = this._playing.filter((p) => !held.includes(p));
  }

  releasePlaced(): void {
    for (const p of this._held) p.howl.play(p.id);
    this._playing.push(...this._held);
    this._held = [];
  }

  /** Pausa di gioco e scheda nascosta possono fermare tutto due volte: ciò che è già fermo non è più in `_playing`. */
  pauseAll(): void {
    const world = this._playing.filter((p) => !SOUNDS[p.name].isUi);
    for (const p of world) p.howl.pause(p.id);
    this._paused.push(...world);
    this._playing = this._playing.filter((p) => SOUNDS[p.name].isUi);
  }

  resumeAll(): void {
    for (const p of this._paused) p.howl.play(p.id);
    this._playing.push(...this._paused);
    this._paused = [];
  }

  private _load(name: SoundName): Howl[] {
    let howls = this._howls.get(name);
    if (!howls) {
      const file: { variants?: number; loopMs?: number; halfwayMs?: number } = SOUND_FILES[name];
      const names = file.variants ? Array.from({ length: file.variants }, (_, i) => `${name}_${i + 1}`) : [name];
      howls = names.map((n) => new Howl({
        src: [`${AssetsRoot}assets/sounds/${n}.mp3`],
        onloaderror: () => setTimeout(() => this._howls.delete(name), RETRY_MS),
        ...(file.loopMs ? { sprite: { [LOOP_SPRITE]: [LOOP_MARGIN_MS, file.loopMs, true] as [number, number, boolean] } } : {}),
      }));
      this._howls.set(name, howls);
    }
    return howls;
  }

  /** Una variante a caso, mai la stessa due volte di fila: un passo ripetuto uguale suona finto. */
  private _pickVariant(name: SoundName, count: number): number {
    if (count === 1) return 0;
    const last = this._lastVariant.get(name);
    let k = Math.floor(Math.random() * (last === undefined ? count : count - 1));
    if (last !== undefined && k >= last) k++;
    this._lastVariant.set(name, k);
    return k;
  }

  private _heardFrom(at: Point): { gain: number; pan: number } {
    const dx = at.x - this._listener.x;
    const near = Math.max(0, 1 - Math.hypot(dx, at.y - this._listener.y) / HEARING_UNITS);
    return { gain: near, pan: Math.max(-1, Math.min(1, dx / PAN_UNITS)) * MAX_PAN };
  }

  private _fadeOut(playing: Playing, ms: number): void {
    const { howl, id } = playing;
    const volume = howl.volume(id) as number;
    // Una sfumata da 0 a 0 in Howler non finisce mai: un ciclo lontano resterebbe acceso, muto, fino alla chiusura della pagina.
    if (volume === 0) {
      howl.stop(id);
      this._fading = this._fading.filter((p) => p !== playing);
      return;
    }
    this._fading.push(playing);
    howl.fade(volume, 0, ms, id);
    // Dopo `fade`, che se il suono stava già sfumando dà per finita la sfumata di prima.
    howl.once("fade", () => {
      howl.stop(id);
      this._fading = this._fading.filter((p) => p !== playing);
    }, id);
  }

  private _forget(playing: Playing): void {
    this._playing = this._playing.filter((p) => p !== playing);
  }
}

export default SoundManager;
