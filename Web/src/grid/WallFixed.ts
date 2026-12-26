import { Container, Rectangle, Sprite, Texture } from 'pixi.js';
import { LinkDirection } from './enums';
import type { IWall } from './IWall';
import type { CollisionOffset } from './LevelCustomization';
import { zForWall } from './ZIndexCalculator';

export class WallFixed implements IWall {
    readonly direction: LinkDirection;
    readonly collisionRectangle: Rectangle;
    readonly position: { x: number; y: number };
    readonly centerPosition: { x: number; y: number };
    readonly hullRects: Rectangle[] = [];

    private readonly _sprite: Sprite;
    private readonly _normalSprite: Sprite | null = null;

    constructor(
        direction: LinkDirection,
        spriteX: number,
        spriteY: number,
        texture: Texture,
        offset: CollisionOffset,
        normalTexture?: Texture,
    ) {
        this.direction = direction;
        this._sprite = new Sprite(texture);
        this._sprite.x = spriteX;
        this._sprite.y = spriteY;
        const wallZ = zForWall(spriteY + texture.height / 2);
        this._sprite.zIndex = wallZ;

        if (normalTexture) {
            this._normalSprite = new Sprite(normalTexture);
            this._normalSprite.x = spriteX;
            this._normalSprite.y = spriteY;
            this._normalSprite.zIndex = wallZ;
        }

        this.position = { x: spriteX, y: spriteY };
        this.centerPosition = {
            x: spriteX + texture.width / 2,
            y: spriteY + texture.height / 2,
        };

        this.collisionRectangle = new Rectangle(
            spriteX + offset.x,
            spriteY + offset.y,
            offset.w,
            offset.h,
        );

        // Bug fix: usa collisionRectangle invece del bbox del sprite (che per muri NorthLink
        // si estende verso il basso coprendo il pavimento del corridoio adiacente, blackenandolo)
        this.hullRects = [this.collisionRectangle];
    }

    get texture(): Texture { return this._sprite.texture; }

    update(_deltaMS: number): void { /* static wall */ }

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
