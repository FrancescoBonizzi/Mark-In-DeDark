import { Container, Rectangle, Sprite, Spritesheet } from 'pixi.js';
import { getTexture } from '../assets/AssetsLoader';
import { MarkLight } from '../lighting/MarkLight';
import { zForCharacter } from '../grid/ZIndexCalculator';
import { segnaPiede } from '../lighting/piedi';
import { FEET_BELOW_CENTER, floatOffset } from '../world/pixelGrid';
import { createNormalTwin, syncNormalTwin } from './normalTwin';

/** Collectible key that unlocks the level exit. */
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
    /**
     * Il bagliore della chiave è una convenzione (l'ottone non brilla da solo: la chiave del rito «chiama»), ma la
     * geometria è quella vera: la luce sta sulla chiave e la segue mentre galleggia, la pozza cade sul pavimento sotto
     * di lei, alla riga dei piedi (24 pixel di gioco sotto il centro della cella, 64 unità). Col `deltaForGround` di
     * `MarkLight`, fatto per la candela in mano a Mark, cadeva 100 unità sotto, oltre il sentiero.
     */
    private static readonly _PAVIMENTO_SOTTO = 64;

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
        segnaPiede(this._sprite, y + FEET_BELOW_CENTER, 'terra');
        container.addChild(this._sprite);
        this._normalSprite = createNormalTwin(this._sprite, getTexture(sheets, 'Objects/key_normal'), normalContainer);

        this.surroundingLight = new MarkLight({
            x,
            y,
            z: 31,
            opacity: 0.5,
            radius: 80,
            color1: 0xffdd44,
            color2: 0xffaa00,
            distanceSquared: 2_200,
            distanceSquaredForWall: 7_000,
        });
        this.surroundingLight.lightMaskScale = 0.9;
        this.surroundingLight.opacity = 0.3;
        this.surroundingLight.deltaForWall = { x: 0, y: 0 };
        this.surroundingLight.deltaForGround = { x: 0, y: Key._PAVIMENTO_SOTTO };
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
        this.surroundingLight.position.y = this._sprite.y;
        this.surroundingLight.deltaForGround.y = this._baseY + Key._PAVIMENTO_SOTTO - this._sprite.y;
        syncNormalTwin(this._sprite, this._normalSprite);
    }

    destroy(): void {
        this._sprite.destroy();
        this._normalSprite.destroy();
    }
}
