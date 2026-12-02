import { Container, Rectangle, Sprite, Texture } from 'pixi.js';
import { LinkDirection } from './enums';
import type { IWall } from './IWall';
import type { UscitaCatene } from './LevelConfig';
import { Z_OVERALL, zForWall } from './ZIndexCalculator';

/**
 * Le catene cadono coi fotogrammi dell'ambientazione (lucchetto che cade, catene che si spezzano), poi il mucchio svanisce
 * in SVANIRE_CATENE_MS e il portone si apre. Mark aspetta sulla soglia e le illumina con la candela.
 */
const FOTOGRAMMA_CATENE_MS = 90;
const SVANIRE_CATENE_MS = 300;
/** Il cancello d'ingresso aspetta un attimo che Mark si allontani, poi gira sui cardini un fotogramma alla volta. */
const ATTESA_CHIUSURA_MS = 400;
const FOTOGRAMMA_CHIUSURA_MS = 80;

/**
 * Portone d'ingresso o d'uscita. Resta sempre un muro (la cella non si attraversa: il passaggio dell'uscita lo apre
 * GameGrid.openExitPassage); qui cambia solo l'aspetto, e l'ombra che fa da chiuso.
 * - L'ingresso nasce aperto e si chiude alle spalle di Mark (`setClosed`, coi fotogrammi dell'ambientazione).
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
    /** Normal dell'arco: sta sopra portone e catene, quindi ne copre normal e riflesso. */
    private readonly _arcNormalSprite: Sprite | null;
    private readonly _textureClosed: Texture;
    private readonly _textureOpen: Texture | undefined;
    private _normalSprite: Sprite | null = null;
    private readonly _normalTextureClosed: Texture | undefined;
    private readonly _normalTextureOpen: Texture | undefined;
    private readonly _chains: UscitaCatene | null;
    private readonly _chainsSprite: Sprite | null;
    private readonly _chainsNormalSprite: Sprite | null;
    private _chainsFallMs = -1;
    private _isOpen = false;
    private readonly _closingFrames: Texture[];
    private readonly _closingFrameNormals: (Texture | null)[];
    /** Ms da quando il cancello ha cominciato a chiudersi; -1 se non si sta chiudendo. */
    private _closingMs = -1;
    private _onClosed: (() => void) | null = null;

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
        chains?: UscitaCatene,
        closing?: { frames: Texture[]; normals: (Texture | null)[] },
        arcNormalTexture?: Texture,
    ) {
        this._chains = chains ?? null;
        this._closingFrames = closing?.frames ?? [];
        this._closingFrameNormals = closing?.normals ?? [];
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
        this._arcNormalSprite = this._arcSprite && arcNormalTexture ? new Sprite(arcNormalTexture) : null;
        if (this._arcSprite && this._arcNormalSprite) {
            this._arcNormalSprite.position.copyFrom(this._arcSprite.position);
            this._arcNormalSprite.zIndex = Z_OVERALL;
        }

        this._chainsSprite = chains ? new Sprite(chains.chiuse) : null;
        this._chainsNormalSprite = chains?.chiuseNormal ? new Sprite(chains.chiuseNormal) : null;
        for (const s of [this._chainsSprite, this._chainsNormalSprite]) {
            if (!s) continue;
            s.x = x;
            s.y = y;
            s.zIndex = this._sprite.zIndex + 0.0001;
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

    /** Il portone ha le catene disegnate (solo le ambientazioni rifatte): senza, l'uscita chiusa la segnala il lucchetto. */
    get hasChains(): boolean { return this._chainsSprite !== null; }

    /** Quanto dura `unlock`: catene che cadono e svaniscono, poi il portone aperto. Zero senza catene. */
    get unlockMs(): number {
        return this._chains ? this._chains.caduta.length * FOTOGRAMMA_CATENE_MS + SVANIRE_CATENE_MS : 0;
    }


    /** Presa la chiave, il lucchetto delle catene scatta aperto. */
    openPadlock(): void {
        if (this._chains && this._chainsFallMs < 0) this._setChains(this._chains.aperte, this._chains.aperteNormal);
    }

    private _setChains(texture: Texture, normal: Texture | null | undefined): void {
        this._chainsSprite!.texture = texture;
        if (this._chainsNormalSprite) {
            this._chainsNormalSprite.visible = !!normal;
            if (normal) this._chainsNormalSprite.texture = normal;
        }
    }

    setOpen(): void {
        if (this._isOpen) return;
        this._isOpen = true;
        if (this._textureOpen) this._setTexture(this._textureOpen, this._normalTextureOpen);
        this.hullRects = [];
    }

    /**
     * Richiude il portone: passa per i fotogrammi di chiusura (se l'ambientazione li ha) e poi chiama `onClosed`, nel
     * momento in cui sbatte.
     */
    setClosed(onClosed?: () => void): void {
        if (!this._isOpen || this._closingMs >= 0) return;
        this._onClosed = onClosed ?? null;
        this._closingMs = 0;
    }

    private _finishClosing(): void {
        this._closingMs = -1;
        this._isOpen = false;
        this._setTexture(this._textureClosed, this._normalTextureClosed);
        this.hullRects = [...this.shadowRects];
        this._onClosed?.();
        this._onClosed = null;
    }

    /** Cambia aspetto e normal insieme: un fotogramma senza normal spegne quella vecchia, che sarebbe fuori posto. */
    private _setTexture(texture: Texture, normal: Texture | null | undefined): void {
        this._sprite.texture = texture;
        if (this._normalSprite) {
            this._normalSprite.visible = !!normal;
            if (normal) this._normalSprite.texture = normal;
        }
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
        if (this._closingMs >= 0) this._updateClosing(deltaMS);
        if (this._chainsSprite && this._chainsFallMs >= 0 && this._chainsSprite.visible) this._updateChains(deltaMS);
    }

    private _updateClosing(deltaMS: number): void {
        this._closingMs += deltaMS;
        const i = Math.floor((this._closingMs - ATTESA_CHIUSURA_MS) / FOTOGRAMMA_CHIUSURA_MS);
        if (i >= this._closingFrames.length) {
            this._finishClosing();
        } else if (i >= 0) {
            this._setTexture(this._closingFrames[i]!, this._closingFrameNormals[i]);
        }
    }

    private _updateChains(deltaMS: number): void {
        const { caduta, cadutaNormals } = this._chains!;
        this._chainsFallMs += deltaMS;
        const i = Math.min(caduta.length - 1, Math.floor(this._chainsFallMs / FOTOGRAMMA_CATENE_MS));
        if (i >= 0 && caduta[i]) this._setChains(caduta[i]!, cadutaNormals[i]);
        // A terra, il mucchio svanisce e il portone si apre.
        const svanire = (this._chainsFallMs - caduta.length * FOTOGRAMMA_CATENE_MS) / SVANIRE_CATENE_MS;
        const alpha = Math.max(0, Math.min(1, 1 - svanire));
        for (const s of [this._chainsSprite, this._chainsNormalSprite]) if (s) s.alpha = alpha;
        if (svanire >= 1) {
            for (const s of [this._chainsSprite, this._chainsNormalSprite]) if (s) s.visible = false;
            this.setOpen();
        }
    }

    addNormalToContainer(container: Container): void {
        if (this._normalSprite) container.addChild(this._normalSprite);
        if (this._chainsNormalSprite) container.addChild(this._chainsNormalSprite);
        if (this._arcNormalSprite) container.addChild(this._arcNormalSprite);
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
