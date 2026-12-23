import { PatrolGhostAI } from "../ai/PatrolGhostAI";
import type { Enemy } from "../characters/Enemy";
import type { Player } from "../characters/Player";
import { GhostEnemy } from "../characters/enemies/GhostEnemy";
import { Goblin } from "../characters/enemies/Goblin";
import { Skeleton } from "../characters/enemies/Skeleton";
import { Taurus } from "../characters/enemies/Taurus";
import { Zombie } from "../characters/enemies/Zombie";
import { SoundManagerInstance } from "../services/SoundInstance";
import type { SoundName } from "../services/sounds";
import { StepCounter } from "./StepCounter";

/** Il luogo del livello: decide i passi di Mark e se si sente il castello che si assesta. */
export type Place = "snow" | "castle";

/** Ogni quanto si sente qualcosa di lontano nel castello, in ms. */
const FAR_MS = [20_000, 45_000] as const;
/** In carica il Taurus fa venti passi al secondo: più fitti di così diventano un ronzio. */
const MIN_STEP_GAP_MS = 80;
/** La prima voce arriva appena il mostro è vicino: un Goblin che insegue raggiunge Mark in pochi secondi. */
const FIRST_VOICE_MS = [0, 1000] as const;
/** Fra la voce di un mostro e la successiva: in gruppo farebbero un coro, e non si capirebbe più da dove vengono. */
const MIN_VOICE_GAP_MS = 3500;
/** Il Ghost che segue Mark si sente di più. */
const GHOST_FOLLOWING_GAIN = 1.8;

interface EnemySounds {
  enemy: Enemy;
  steps: StepCounter;
  stepSound: SoundName;
  msSinceStep: number;
  voice: { sound: SoundName; everyMs: readonly [number, number]; leftMs: number } | null;
}

function between([min, max]: readonly [number, number]): number {
  return min + Math.random() * (max - min);
}

function soundsOf(enemy: Enemy): EnemySounds | null {
  const make = (stepSound: SoundName, voice?: { sound: SoundName; everyMs: readonly [number, number] }): EnemySounds => ({
    enemy,
    steps: new StepCounter(),
    stepSound,
    msSinceStep: Infinity,
    voice: voice ? { ...voice, leftMs: between(FIRST_VOICE_MS) } : null,
  });
  if (enemy instanceof Zombie) return make("zombieStep", { sound: "zombieMoan", everyMs: [4000, 9000] });
  if (enemy instanceof Skeleton) return make("skeletonStep");
  if (enemy instanceof Taurus) return make("taurusStep");
  if (enemy instanceof Goblin) return make("goblinStep", { sound: "goblinVoice", everyMs: [5000, 10_000] });
  return null;
}

/**
 * I suoni che non nascono da un evento ma dallo stare in un posto: i passi di tutti e le voci dei mostri.
 * Quelli dei mostri arrivano da dove sono, così nel buio si sente chi c'è e da che parte. Niente vento né aria di fondo:
 * il silenzio fa la tensione.
 */
export class WorldSounds {
  private readonly _player: Player;
  private readonly _place: Place;
  private readonly _playerSteps = new StepCounter();
  private readonly _enemies: EnemySounds[];
  private readonly _ghosts: GhostEnemy[];
  private _farMs = between(FAR_MS);
  private _msSinceVoice = Infinity;

  constructor(player: Player, enemies: readonly Enemy[], place: Place) {
    this._player = player;
    this._place = place;
    this._enemies = enemies.flatMap((e) => soundsOf(e) ?? []);
    this._ghosts = enemies.filter((e) => e instanceof GhostEnemy);
  }

  update(deltaMS: number): void {
    const sounds = SoundManagerInstance;
    sounds.setListener(this._player.worldCenter);

    if (this._place === "castle") {
      this._farMs -= deltaMS;
      if (this._farMs <= 0) {
        this._farMs = between(FAR_MS);
        sounds.play("castleFar");
      }
    }

    if (this._playerSteps.update(this._player)) sounds.play(this._place === "snow" ? "stepSnow" : "stepStone");

    this._msSinceVoice += deltaMS;
    for (const e of this._enemies) {
      const { enemy, voice } = e;
      e.msSinceStep += deltaMS;
      if (e.steps.update(enemy) && e.msSinceStep >= MIN_STEP_GAP_MS) {
        e.msSinceStep = 0;
        sounds.play(e.stepSound, enemy.worldCenter);
      }
      // Lontano da Mark il tempo della voce non passa: cadrebbe quasi sempre dove lui non la sente.
      if (!voice || enemy.isDying || enemy.isDead || !sounds.isNearby(enemy.worldCenter)) continue;
      voice.leftMs -= deltaMS;
      if (voice.leftMs > 0 || this._msSinceVoice < MIN_VOICE_GAP_MS) continue;
      this._msSinceVoice = 0;
      voice.leftMs = between(voice.everyMs);
      sounds.play(voice.sound, enemy.worldCenter);
    }

    if (this._ghosts.length > 0) {
      const isFollowed = this._ghosts.some((g) => g.currentAI instanceof PatrolGhostAI && g.currentAI.isFollowing);
      sounds.loop("ghostLoop", this._ghosts.map((g) => g.worldCenter), isFollowed ? GHOST_FOLLOWING_GAIN : 1);
    }
  }
}
