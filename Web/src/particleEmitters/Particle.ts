import {BLEND_MODES, ColorSource, Point, Sprite, Texture, Ticker} from "pixi.js";
import Camera from "../world/Camera.ts";
import { GAME_PIXEL_UNITS, toGamePixel } from "../world/pixelGrid.ts";

/**
 * Lato della particella in pixel di gioco: quadrati pieni da 1 o 2 pixel, mai più piccoli di un pixel né
 * ruotati, come il resto della pixel art. Le particelle di scala logica più grande diventano da 2.
 */
function sizeInGamePixels(scale: number): number {
    return scale >= 0.25 ? 2 : 1;
}

class Particle {

    private readonly _sprite: Sprite;

    private _speed: Point;
    private _acceleration: Point;
    private _timeSinceStartSeconds: number;
    private _lifeTimeSeconds: number;
    private _initialScaleScalar: number;
    /** Posizione logica, continua; lo sprite si disegna sul pixel di gioco più vicino. */
    private readonly _position = new Point(0, 0);

    private _usePerspective = false;
    private _z = 0;
    private _vz = 0;
    private _focalLen = 600;

    constructor(camera: Camera, blendMode?: BLEND_MODES) {
        // Un pixel bianco colorato dal tint: la forma della particella è il quadrato di pixel di gioco.
        this._sprite = new Sprite({
            texture: Texture.WHITE,
            blendMode: blendMode ?? 'normal'
        });
        this._speed = new Point(0, 0);
        this._acceleration = new Point(0, 0);
        this._timeSinceStartSeconds = 0;
        this._lifeTimeSeconds = 0;
        this._initialScaleScalar = this._sprite.scale.x;

        camera.addToWorld(this._sprite);
    }

    public get sprite() {
        return this._sprite;
    }

    public initialize(
        position: Point,
        speed: Point,
        acceleration: Point,
        color: ColorSource,
        scale: number,
        lifetimeSeconds: number,
        usePerspective: boolean,
        z0: number,
        vz: number,
        focalLen: number
    ): void {

        this._speed = speed;
        this._acceleration = acceleration;
        this._lifeTimeSeconds = lifetimeSeconds;
        this._timeSinceStartSeconds = 0.0;
        this._initialScaleScalar = scale;

        this._position.copyFrom(position);
        this._sprite.tint = color;
        this._placeSprite();

        this._usePerspective = usePerspective;
        this._z = z0;
        this._vz = vz;
        this._focalLen = focalLen;

        this._setSize(scale);
    }

    private _placeSprite(): void {
        this._sprite.x = toGamePixel(this._position.x);
        this._sprite.y = toGamePixel(this._position.y);
    }

    private _setSize(scale: number): void {
        this._sprite.scale.set(GAME_PIXEL_UNITS * sizeInGamePixels(scale));
    }

    public get isActive(): boolean {
        return this._timeSinceStartSeconds < this._lifeTimeSeconds;
    }

    public update(time: Ticker) {
        const dt = time.deltaMS / 1000;

        this._speed.x += this._acceleration.x * dt;
        this._speed.y += this._acceleration.y * dt;
        this._position.x += this._speed.x * dt;
        this._position.y += this._speed.y * dt;
        this._placeSprite();

        const t = this._lifeTimeSeconds > 0 ? (this._timeSinceStartSeconds / this._lifeTimeSeconds) : 1;
        const tn = t < 0 ? 0 : t > 1 ? 1 : t;
        this._sprite.alpha = 4 * tn * (1 - tn);
        this._timeSinceStartSeconds += dt;

        let scale = this._initialScaleScalar * (0.75 + 0.25 * tn);

        if (this._usePerspective) {
            this._z += this._vz * dt;
            const zClamped = Math.max(-this._focalLen * 0.8, Math.min(this._z, 5000));
            const persp = this._focalLen / (this._focalLen + zClamped);
            scale *= persp;
            this._sprite.zIndex = (this._focalLen - zClamped) | 0;
        }

        this._setSize(scale);

        if (!this.isActive)
            this._sprite.alpha = 0;
    }
}

export default Particle;
