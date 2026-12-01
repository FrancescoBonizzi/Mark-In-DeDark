import { Container, Rectangle, Sprite, Texture } from 'pixi.js';
import { LinkDirection } from './enums';
import type { IWall } from './IWall';
import { Z_OVERALL, zForWall } from './ZIndexCalculator';
import { GAME_PIXEL_UNITS } from '../world/pixelGrid';

/** Quanto cadono le catene prima di sparire, in pixel di gioco, e con che accelerazione (pixel di gioco/ms²). */
const CADUTA_CATENE_PIXEL = 14;
const GRAVITA_CATENE = 0.0004;

/**
 * Portone d'ingresso o d'uscita. Resta sempre un muro (la cella non si attraversa: il passaggio dell'uscita lo apre
 * GameGrid.openExitPassage); qui cambia solo l'aspetto, e l'ombra che fa da chiuso.
 * - L'ingresso nasce aperto e si chiude alle spalle di Mark (`setClosed`).
 * - L'uscita può avere le catene disegnate sopra: `unlock` le fa cadere e poi apre il portone.
 */
export class WallEsteticDoor implements IWall {
    readonly direction: LinkDirection;
    readonly collisionRectangle: Rectangle;
    readonly position: { x: number; y: number };
    readonly centerPosition: { x: number; y: number };
    /** L'ombra del portone chiuso: ShadowSystem la registra sempre, anche se il portone nasce aperto. */
    readonly shadowRects: readonly Rectangle[];
    hullRects: Rectangle[];

    private readonly _sprite: Sprite;
    private readonly _arcSprite: Sprite | null;
    private readonly _textureClosed: Texture;
    private readonly _textureOpen: Texture | undefined;
    private _normalSprite: Sprite | null = null;
    private readonly _normalTextureClosed: Texture | undefined;
    private readonly _normalTextureOpen: Texture | undefined;
    private readonly _chainsSprite: Sprite | null;
    private _chainsFallMs = -1;
    private _isOpen = false;

    constructor(
        direction: LinkDirection,
        x: number,
        y: number,
        textureClosed: Texture,
        openTexture?: Texture,
        arcTexture?: Texture,
        arcX?: number,
        normalTextureClosed?: Texture,
        normalTextureOpen?: Texture,
        chainsTexture?: Texture,
    ) {
        this.direction = direction;
        this._textureClosed = textureClosed;
        this._textureOpen = openTexture;
        this._normalTextureClosed = normalTextureClosed;
        this._normalTextureOpen = normalTextureOpen;

        this._sprite = new Sprite(textureClosed);
        this._sprite.x = x;
        this._sprite.y = y;
        this._sprite.zIndex = zForWall(y + textureClosed.height / 2);

        if (normalTextureClosed) {
            this._normalSprite = new Sprite(normalTextureClosed);
            this._normalSprite.x = x;
            this._normalSprite.y = y;
            this._normalSprite.zIndex = zForWall(y + textureClosed.height / 2);
        }

        if (arcTexture) {
            this._arcSprite = new Sprite(arcTexture);
            this._arcSprite.x = arcX ?? x;
            this._arcSprite.y = y - 40;
            this._arcSprite.zIndex = Z_OVERALL;
        } else {
            this._arcSprite = null;
        }

        if (chainsTexture) {
            this._chainsSprite = new Sprite(chainsTexture);
            this._chainsSprite.x = x;
            this._chainsSprite.y = y;
            this._chainsSprite.zIndex = this._sprite.zIndex + 0.0001;
        } else {
            this._chainsSprite = null;
        }

        this.position = { x, y };
        this.centerPosition = {
            x: x + textureClosed.width / 2,
            y: y + textureClosed.height / 2,
        };

        this.collisionRectangle = new Rectangle(x, y + 100, textureClosed.width, 40);
        this.shadowRects = [this.collisionRectangle];
        this.hullRects = [this.collisionRectangle];
    }

    get isOpen(): boolean { return this._isOpen; }

    /** Il portone ha le catene disegnate (solo i pacchi rifatti): senza, l'uscita chiusa la segnala il lucchetto. */
    get hasChains(): boolean { return this._chainsSprite !== null; }

    setOpen(): void {
        if (this._isOpen) return;
        this._isOpen = true;
        if (this._textureOpen) this._sprite.texture = this._textureOpen;
        if (this._normalSprite && this._normalTextureOpen) {
            this._normalSprite.texture = this._normalTextureOpen;
        }
        this.hullRects = [];
    }

    setClosed(): void {
        if (!this._isOpen) return;
        this._isOpen = false;
        this._sprite.texture = this._textureClosed;
        if (this._normalSprite && this._normalTextureClosed) {
            this._normalSprite.texture = this._normalTextureClosed;
        }
        this.hullRects = [...this.shadowRects];
    }

    /** Fa cadere le catene e apre il portone quando sono a terra; senza catene lo apre subito. */
    unlock(): void {
        if (this._isOpen || this._chainsFallMs >= 0) return;
        if (!this._chainsSprite) {
            this.setOpen();
            return;
        }
        this._chainsFallMs = 0;
    }

    update(deltaMS: number): void {
        if (!this._chainsSprite || this._chainsFallMs < 0 || !this._chainsSprite.visible) return;
        this._chainsFallMs += deltaMS;
        // Cadono di pixel interi, come ogni sprite del mondo: la pixel art si sposta, non si deforma.
        const caduta = Math.floor(0.5 * GRAVITA_CATENE * this._chainsFallMs * this._chainsFallMs);
        this._chainsSprite.y = this.position.y + Math.min(caduta, CADUTA_CATENE_PIXEL) * GAME_PIXEL_UNITS;
        if (caduta >= CADUTA_CATENE_PIXEL) {
            this._chainsSprite.visible = false;
            this.setOpen();
        }
    }

    addNormalToContainer(container: Container): void {
        if (this._normalSprite) container.addChild(this._normalSprite);
    }

    addToContainer(container: Container): void {
        container.addChild(this._sprite);
        if (this._arcSprite) container.addChild(this._arcSprite);
        if (this._chainsSprite) container.addChild(this._chainsSprite);
    }

    removeFromContainer(container: Container): void {
        container.removeChild(this._sprite);
        if (this._arcSprite) container.removeChild(this._arcSprite);
        if (this._chainsSprite) container.removeChild(this._chainsSprite);
    }
}
