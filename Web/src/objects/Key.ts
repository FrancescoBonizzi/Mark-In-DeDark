import { Container, Rectangle, Sprite, Spritesheet } from 'pixi.js';
import { getTexture } from '../assets/AssetsLoader';
import { MarkLight } from '../lighting/MarkLight';
import { zForCharacter } from '../grid/ZIndexCalculator';
import { floatOffset } from '../world/pixelGrid';
import { createNormalTwin, syncNormalTwin } from './normalTwin';

/** Collectible key that unlocks the level exit (port of C# CollectableObject for key). */
export class Key {
    readonly collisionRectangle: Rectangle;
    readonly surroundingLight: MarkLight;

    private readonly _sprite: Sprite;
    private readonly _normalSprite: Sprite;
    private _collected = false;
    private _fadeAlpha = 1;
    private readonly _FADE_RATE = 1 / 500;

    private _bobTimer = 0;
    // Un su e giù ogni 1,2 s circa, di 5 pixel di gioco (13 unità, i 12 di prima alla grana di 640×360): più
    // lento o più basso non si legge come animazione.
    private readonly _BOB_SPEED = 0.005;
    private readonly _BOB_PIXELS = 5;
    private readonly _baseY: number;

    constructor(
        sheets: Spritesheet[],
        x: number,
        y: number,
        container: Container,
        normalContainer: Container,
    ) {
        const tex = getTexture(sheets, 'Objects/key');
        this._sprite = new Sprite(tex);
        this._sprite.anchor.set(0.5);
        this._sprite.x = x;
        this._sprite.y = y;
        this._baseY = y;
        this._sprite.zIndex = zForCharacter(y);

        // HitBoxTolerance(50, 50, 100, 100)
        this.collisionRectangle = new Rectangle(x - 50, y - 50, 100, 100);
        container.addChild(this._sprite);
        this._normalSprite = createNormalTwin(this._sprite, getTexture(sheets, 'Objects/key_normal'), normalContainer);

        this.surroundingLight = new MarkLight({
            x,
            y,
            z: 31,
            opacity: 0.5,
            radius: 80,
            castsShadows: false,
            color1: 0xffdd44,
            color2: 0xffaa00,
            distanceSquared: 2_200,
            distanceSquaredForWall: 7_000,
        });
        this.surroundingLight.lightMaskScale = 0.9;
        this.surroundingLight.opacity = 0.3;
        this.surroundingLight.deltaForWall = { x: 0, y: 0 };
    }

    get isCollected(): boolean { return this._collected; }
    get isGone(): boolean { return this._collected && this._fadeAlpha <= 0; }

    collect(): void {
        if (this._collected) return;
        this._collected = true;
    }

    update(deltaMS: number): void {
        if (this.isGone) return;

        this.surroundingLight.update(deltaMS);

        if (this._collected) {
            this._fadeAlpha = Math.max(0, this._fadeAlpha - this._FADE_RATE * deltaMS);
            this._sprite.alpha = this._fadeAlpha;
            syncNormalTwin(this._sprite, this._normalSprite);
            this.surroundingLight.opacity = this._fadeAlpha * 0.5;
            if (this._fadeAlpha <= 0) this.surroundingLight.enabled = false;
            return;
        }

        this._bobTimer += deltaMS * this._BOB_SPEED;
        this._sprite.y = this._baseY + floatOffset(this._bobTimer, this._BOB_PIXELS);
        syncNormalTwin(this._sprite, this._normalSprite);
    }

    destroy(): void {
        this._sprite.destroy();
        this._normalSprite.destroy();
    }
}
