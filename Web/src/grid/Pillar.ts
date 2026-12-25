import { Container, Rectangle, Sprite, Texture } from 'pixi.js';
import type { PillarPositions } from './enums';
import type { CollisionOffset } from './LevelCustomization';
import { zForPillar } from './ZIndexCalculator';

export class Pillar {
    readonly position: PillarPositions;
    readonly x: number;
    readonly y: number;
    readonly hullRects: Rectangle[];

    private readonly _sprite: Sprite;
    private readonly _normalSprite: Sprite | null = null;

    constructor(
        position: PillarPositions,
        x: number,
        y: number,
        texture: Texture,
        collisionOffset: CollisionOffset,
        normalTexture?: Texture,
    ) {
        this.position = position;
        this.x = x;
        this.y = y;
        this._sprite = new Sprite(texture);
        this._sprite.x = x;
        this._sprite.y = y;
        this._sprite.zIndex = zForPillar(y);

        if (normalTexture) {
            this._normalSprite = new Sprite(normalTexture);
            this._normalSprite.x = x;
            this._normalSprite.y = y;
            this._normalSprite.zIndex = zForPillar(y);
        }

        this.hullRects = [
            new Rectangle(
                x + collisionOffset.x,
                y + collisionOffset.y,
                collisionOffset.w,
                collisionOffset.h,
            ),
        ];
    }

    /** Lascia solo la cima, alta `height`: per un pilastro da cui parte un muro verso sud, che ne copre la faccia ma non i fianchi. */
    keepTop(height: number): void {
        for (const s of [this._sprite, this._normalSprite]) {
            if (!s) continue;
            const f = s.texture.frame;
            s.texture = new Texture({ source: s.texture.source, frame: new Rectangle(f.x, f.y, f.width, height) });
        }
    }

    addToContainer(container: Container): void {
        container.addChild(this._sprite);
    }

    addNormalToContainer(container: Container): void {
        if (this._normalSprite) container.addChild(this._normalSprite);
    }

    removeFromContainer(container: Container): void {
        container.removeChild(this._sprite);
    }
}
