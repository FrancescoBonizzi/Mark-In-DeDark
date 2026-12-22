import { Application, Container, Renderer } from "pixi.js";
import { GAME_PIXEL_UNITS, GAME_PIXELS_W, RENDER_W } from "./pixelGrid";

/**
 * Zoom fisso: un pixel di gioco (8/3 di unità di mondo) vale 2 pixel della canvas logica 1920×1080, così si
 * vedono 960×540 pixel di gioco. gamebootstrap.ts porta poi ogni pixel di gioco a n×n pixel del dispositivo.
 */
const ZOOM = RENDER_W / (GAME_PIXELS_W * GAME_PIXEL_UNITS);
/** Passo di posizionamento del mondo in pixel della canvas logica: un pixel di gioco. */
const GAME_PIXEL = GAME_PIXEL_UNITS * ZOOM;

/** Uno scostamento dello scuotimento in pixel di gioco interi, arrotondato per eccesso. */
function shakeStep(offset: number): number {
  if (Math.abs(offset) < 0.05) return 0;
  return Math.sign(offset) * Math.ceil(Math.abs(offset) / GAME_PIXEL) * GAME_PIXEL;
}

class Camera {
  private readonly _world: Container;
  private readonly _width: number;
  private readonly _height: number;

  private _cameraX = 0;
  private _cameraY = 0;
  private _zoom = 1;

  private _shaking = false;
  private _shakeIntensity = 0;
  private _shakeAngle = 0;
  private _shakeOffsetX = 0;
  private _shakeOffsetY = 0;

  constructor(app: Application<Renderer>) {
    this._world = new Container();

    this._width = app.screen.width;
    this._height = app.screen.height;

    this.setZoom(ZOOM);

    app.stage.addChild(this._world);
  }

  /** Exposes the internal world Container for ShadowSystem transform mirroring. */
  get worldContainer(): Container {
    return this._world;
  }

  get width() {
    return this._width / this._zoom;
  }

  get height() {
    return this._height / this._zoom;
  }

  get x() {
    return this._cameraX;
  }

  get y() {
    return this._cameraY;
  }

  set x(x: number) {
    this._cameraX = x;
    this._applyTransform();
  }

  set y(y: number) {
    this._cameraY = y;
    this._applyTransform();
  }

  addToWorld(child: Container) {
    this._world.addChild(child);
  }

  removeFromWorld(child: Container) {
    this._world.removeChild(child);
  }

  getZoom() {
    return this._zoom;
  }

  setZoom(zoom: number) {
    this._zoom = zoom;
    this._world.scale.set(zoom);
    this._applyTransform();
  }

  startShake(intensity: number): void {
    this._shaking = true;
    this._shakeIntensity = intensity;
    this._shakeAngle = Math.PI;
  }

  /** Si smorza col tempo e non coi fotogrammi: a 120 Hz la scossa durerebbe la metà. */
  updateShake(deltaMS: number): void {
    if (!this._shaking) {
      if (this._shakeOffsetX !== 0 || this._shakeOffsetY !== 0) {
        this._shakeOffsetX = 0;
        this._shakeOffsetY = 0;
        this._applyTransform();
      }
      return;
    }

    const scale = this._zoom;
    this._shakeOffsetX =
      Math.sin(this._shakeAngle) * this._shakeIntensity * scale;
    this._shakeOffsetY =
      Math.cos(this._shakeAngle) * this._shakeIntensity * scale;

    this._shakeIntensity -= 0.25 * deltaMS * 60 / 1000;
    this._shakeAngle += 150 + Math.random() * 60;
    if (this._shakeIntensity <= 0) {
      this._shaking = false;
      this._shakeIntensity = 0;
      this._shakeOffsetX = 0;
      this._shakeOffsetY = 0;
    }

    this._applyTransform();
  }

  private _applyTransform(): void {
    const screenX = -this._cameraX * this._zoom;
    const screenY = -this._cameraY * this._zoom + this._height;

    // Il mondo si sposta a passi di un pixel di gioco: la griglia dei pixel resta ferma rispetto allo
    // schermo invece di scivolare di mezzo pixel mentre la camera insegue. Anche lo scuotimento va a pixel
    // di gioco interi, arrotondato per eccesso: uno scuotimento debole (il cancello che si chiude) vale un pixel
    // invece di sparire.
    this._world.x = Math.round(screenX / GAME_PIXEL) * GAME_PIXEL + shakeStep(this._shakeOffsetX);
    this._world.y = Math.round(screenY / GAME_PIXEL) * GAME_PIXEL + shakeStep(this._shakeOffsetY);
  }
}

export default Camera;
