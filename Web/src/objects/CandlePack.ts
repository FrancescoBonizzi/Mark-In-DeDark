import { Container, Rectangle, Sprite, Spritesheet } from 'pixi.js';
import { getTexture } from '../assets/AssetsLoader';
import { zForCharacter } from '../grid/ZIndexCalculator';
import { segnaPiede } from '../lighting/piedi';
import { FEET_BELOW_CENTER, floatOffset } from '../world/pixelGrid';
import { createNormalTwin, syncNormalTwin } from './normalTwin';

/** Collectable candle pack on the ground. */
export class CandlePack {
    readonly count: number;
    readonly collisionRectangle: Rectangle;

    private readonly _sprite: Sprite;
    private readonly _normalSprite: Sprite;
    private _collected = false;
    private _fadeAlpha = 1;
    private readonly _FADE_RATE = 1 / 500; // fade out over 500ms

    private _bobTimer = 0;
    private readonly _BOB_SPEED = 0.003;
    private readonly _baseY: number;

    constructor(
        sheets: Spritesheet[],
        x: number,
        y: number,
        count: number,
        container: Container,
        normalContainer: Container,
    ) {
        this.count = count;

        const texName = count >= 3 ? 'Objects/Candle/candle_pack_3'
            : count === 2 ? 'Objects/Candle/candle_pack_2'
            : 'Objects/Candle/candle_pack_1';

        const tex = getTexture(sheets, texName);
        this._sprite = new Sprite(tex);
        this._sprite.anchor.set(0.5);
        this._sprite.x = x;
        this._sprite.y = y;
        this._baseY = y;
        this._sprite.zIndex = zForCharacter(y);

        this.collisionRectangle = new Rectangle(
            x - 50, y - 50, 100, 100,
        );

        segnaPiede(this._sprite, y + FEET_BELOW_CENTER, 'terra');
        container.addChild(this._sprite);
        this._normalSprite = createNormalTwin(this._sprite, getTexture(sheets, `${texName}_normal`), normalContainer);
    }

    get isCollected(): boolean { return this._collected; }
    get isGone(): boolean { return this._collected && this._fadeAlpha <= 0; }

    collect(): void {
        if (this._collected) return;
        this._collected = true;
    }

    update(deltaMS: number): void {
        if (this.isGone) return;

        if (this._collected) {
            this._fadeAlpha = Math.max(0, this._fadeAlpha - this._FADE_RATE * deltaMS);
            this._sprite.alpha = this._fadeAlpha;
            syncNormalTwin(this._sprite, this._normalSprite);
            return;
        }

        this._bobTimer += deltaMS * this._BOB_SPEED;
        this._sprite.y = this._baseY + floatOffset(this._bobTimer, 2);
        syncNormalTwin(this._sprite, this._normalSprite);
    }

    destroy(): void {
        this._sprite.destroy();
        this._normalSprite.destroy();
    }
}
