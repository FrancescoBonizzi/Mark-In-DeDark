import { Sprite, Texture } from "pixi.js";
import Numbers from "../services/Numbers";
import Camera from "../world/Camera";
import { GAME_PIXEL_UNITS, toGamePixel } from "../world/pixelGrid";

interface SnowflakeParticle {
  sprite: Sprite;
  /** Posizione logica, continua; lo sprite si disegna sul pixel di gioco più vicino. */
  x: number;
  y: number;
  velocityX: number;
  velocityY: number;
  removed: boolean;
}

class SnowingLayer {
  private readonly _camera: Camera;
  private readonly _snowflakes: SnowflakeParticle[] = [];
  private readonly _heightOffset: number;
  private readonly _texture: Texture;
  private _particleElapsedMS = 0;
  private _windElapsedMS = 0;

  constructor(texture: Texture, camera: Camera, heightOffset: number) {
    this._texture = texture;
    this._camera = camera;
    this._heightOffset = heightOffset;
  }

  update(deltaMS: number): void {
    this._particleElapsedMS += deltaMS;
    this._windElapsedMS += deltaMS;

    if (this._particleElapsedMS >= 1000) {
      this._particleElapsedMS = 0;
      if (this._snowflakes.length < 5) {
        this._snowflakes.push(this._createParticle());
      }
    }

    if (this._windElapsedMS >= 4000) {
      this._windElapsedMS = 0;
      const sway = Numbers.randomBetween(-15, 15);
      for (const particle of this._snowflakes) {
        particle.velocityX += sway;
      }
    }

    for (const particle of this._snowflakes) {
      if (!this._isOnScreen(particle)) {
        particle.removed = true;
      }

      particle.x += particle.velocityX * (deltaMS / 1000);
      particle.y += particle.velocityY * (deltaMS / 1000);
      particle.sprite.x = toGamePixel(particle.x);
      particle.sprite.y = toGamePixel(particle.y);
    }

    for (let index = this._snowflakes.length - 1; index >= 0; index--) {
      if (!this._snowflakes[index]!.removed) continue;
      const particle = this._snowflakes[index]!;
      this._camera.removeFromWorld(particle.sprite);
      particle.sprite.destroy();
      this._snowflakes.splice(index, 1);
    }
  }

  destroy(): void {
    for (const particle of this._snowflakes) {
      this._camera.removeFromWorld(particle.sprite);
      particle.sprite.destroy();
    }
    this._snowflakes.length = 0;
  }

  /** camera.y è il bordo inferiore della vista (Camera._applyTransform): il bordo superiore sta più in alto. */
  private get _viewTop(): number {
    return this._camera.y - this._camera.height;
  }

  private _createParticle(): SnowflakeParticle {
    const sprite = new Sprite(this._texture);
    // Fiocchi da 1 o 2 pixel di gioco pieni. La texture è un pixel dell'atlas `pixel` (4 unità): la scala la
    // riporta alla grana di GAME_PIXEL_UNITS.
    sprite.scale.set(((Math.random() < 0.5 ? 1 : 2) * GAME_PIXEL_UNITS) / this._texture.width);
    sprite.alpha = Numbers.randomBetween(0, 1);
    const x = Numbers.randomBetween(this._camera.x, this._camera.x + this._camera.width);
    const y = this._viewTop;
    sprite.x = toGamePixel(x);
    sprite.y = toGamePixel(y);
    this._camera.addToWorld(sprite);

    return {
      sprite,
      x,
      y,
      velocityX: 0,
      velocityY: Numbers.randomBetween(40, 45),
      removed: false,
    };
  }

  private _isOnScreen(particle: SnowflakeParticle): boolean {
    const top = this._viewTop;
    return (
      particle.y >= top &&
      particle.y <= top + this._camera.height + this._heightOffset &&
      particle.x >= this._camera.x &&
      particle.x <= this._camera.x + this._camera.width
    );
  }
}

export class SnowingManager {
  private readonly _layers: SnowingLayer[];

  constructor(texture: Texture, camera: Camera) {
    this._layers = [
      new SnowingLayer(texture, camera, 0),
      new SnowingLayer(texture, camera, -250),
      new SnowingLayer(texture, camera, -400),
    ];
  }

  update(deltaMS: number): void {
    for (const layer of this._layers) {
      layer.update(deltaMS);
    }
  }

  destroy(): void {
    for (const layer of this._layers) {
      layer.destroy();
    }
  }
}
