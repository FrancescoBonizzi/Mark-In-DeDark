import { Container, Sprite, Texture } from "pixi.js";
import { GAME_PIXEL_UNITS, snappedSpritePosition, toGamePixel } from "../world/pixelGrid";

/** Un pezzo del corpo: la sua texture e dove sta il suo centro rispetto al centro del personaggio, in pixel di gioco. */
export interface BodyPiece {
  texture: Texture;
  x: number;
  y: number;
}

/** Velocità iniziale dei pezzi, in unità di mondo al secondo (una cella è 192). */
const SPEED_MIN = 500;
const SPEED_MAX = 1100;
/** Rallentamento per secondo: con 4 il pezzo più veloce si ferma a circa 1,5 celle. */
const FRICTION = 4;
/** Sotto questa velocità il pezzo è fermo: il rallentamento esponenziale non arriverebbe mai a zero. */
const STILL_SPEED = 12;
/** Velocità di rotazione massima, in radianti al secondo; il disegno gira a scatti di 90°. */
const SPIN_MAX = 7;
/** Ogni quanto un pezzo in volo perde una goccia di sangue. */
const DROP_EVERY_MS = 35;
/** Spinta di una goccia rispetto al pezzo da cui cade, e quanto in fretta si ferma. */
const DROP_SPREAD = 160;
const DROP_FRICTION = 9;
/** Il rosso vivo del sangue di Mark e una sua ombra più scura. */
const BLOOD = 0xbe1e24;
const BLOOD_DARK = 0x78101a;

interface Moving {
  sprite: Sprite;
  x: number;
  y: number;
  vx: number;
  vy: number;
  angle: number;
  spin: number;
}

/**
 * Un personaggio che si spappola: i pezzi partono dal punto in cui stavano sul corpo in direzioni a caso,
 * girano a scatti di 90° (la pixel art non regge altre rotazioni), lasciano gocce di sangue e rallentano fino a
 * fermarsi. Pezzi e gocce restano dove si fermano. La posizione logica è continua; il disegno sta su pixel interi
 * di gioco, perché il container (sopra il buio del game over) non passa dall'aggancio del mondo.
 */
export class BodyExplosion {
  private readonly _container: Container;
  private readonly _pieces: Moving[] = [];
  private readonly _drops: Moving[] = [];
  private _sinceDropMs = 0;

  constructor(container: Container, pieces: BodyPiece[], x: number, y: number) {
    this._container = container;
    for (const p of pieces) {
      const sprite = new Sprite(p.texture);
      sprite.anchor.set(0.5);
      container.addChild(sprite);
      const dir = Math.random() * Math.PI * 2;
      const speed = SPEED_MIN + Math.random() * (SPEED_MAX - SPEED_MIN);
      this._pieces.push({
        sprite,
        x: x + p.x * GAME_PIXEL_UNITS,
        y: y + p.y * GAME_PIXEL_UNITS,
        vx: Math.cos(dir) * speed,
        vy: Math.sin(dir) * speed,
        angle: 0,
        spin: (Math.random() * 2 - 1) * SPIN_MAX,
      });
    }
    this._draw();
  }

  /** Tutti i pezzi e tutte le gocce sono fermi. */
  get isSettled(): boolean {
    return this._pieces.every(isStill) && this._drops.every(isStill);
  }

  update(deltaMS: number): void {
    const dt = deltaMS / 1000;
    this._sinceDropMs += deltaMS;
    const drip = this._sinceDropMs >= DROP_EVERY_MS;
    if (drip) this._sinceDropMs = 0;
    for (const p of this._pieces) {
      if (drip && !isStill(p)) this._drop(p.x, p.y);
      advance(p, dt, FRICTION);
      p.angle += p.spin * dt;
      p.spin *= Math.exp(-FRICTION * dt);
    }
    for (const d of this._drops) advance(d, dt, DROP_FRICTION);
    this._draw();
  }

  private _drop(x: number, y: number): void {
    const sprite = new Sprite(Texture.WHITE);
    sprite.width = GAME_PIXEL_UNITS;
    sprite.height = GAME_PIXEL_UNITS;
    sprite.tint = Math.random() < 0.6 ? BLOOD : BLOOD_DARK;
    // Sotto i pezzi: le gocce sono la scia, i pezzi stanno sopra
    this._container.addChildAt(sprite, 0);
    const dir = Math.random() * Math.PI * 2;
    const speed = Math.random() * DROP_SPREAD;
    this._drops.push({ sprite, x, y, vx: Math.cos(dir) * speed, vy: Math.sin(dir) * speed, angle: 0, spin: 0 });
  }

  private _draw(): void {
    for (const p of this._pieces) {
      p.sprite.rotation = Math.round(p.angle / (Math.PI / 2)) * (Math.PI / 2);
      p.sprite.x = p.x;
      p.sprite.y = p.y;
      const s = snappedSpritePosition(p.sprite);
      p.sprite.x = s.x;
      p.sprite.y = s.y;
    }
    for (const d of this._drops) {
      d.sprite.x = toGamePixel(d.x);
      d.sprite.y = toGamePixel(d.y);
    }
  }
}

function advance(m: Moving, dt: number, friction: number): void {
  if (isStill(m)) return;
  m.x += m.vx * dt;
  m.y += m.vy * dt;
  const k = Math.exp(-friction * dt);
  m.vx *= k;
  m.vy *= k;
}

function isStill(m: Moving): boolean {
  return Math.hypot(m.vx, m.vy) < STILL_SPEED;
}
