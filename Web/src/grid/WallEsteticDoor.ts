import { Container, Rectangle, Sprite, Texture } from 'pixi.js';
import { SoundManagerInstance } from '../services/SoundInstance';
import type { SoundName } from '../services/sounds';
import { LinkDirection } from './enums';
import type { IWall } from './IWall';
import type { Fotogrammi, UscitaCatene } from './LevelConfig';
import { CELL_SIZE } from './GameCell';
import { Z_OVERALL, zForWall } from './ZIndexCalculator';

/**
 * All'uscita, quando arriva Mark con la chiave: le catene cadono e intanto il lucchetto svanisce in SVANIRE_LUCCHETTO_MS
 * (un'animazione del lucchetto non si vedeva: Mark gli sta davanti), il mucchio svanisce in SVANIRE_CATENE_MS, poi i
 * battenti si aprono un fotogramma alla volta. Mark aspetta sulla soglia e illumina tutto con la candela.
 */
const SVANIRE_LUCCHETTO_MS = 450;
const FOTOGRAMMA_CATENE_MS = 90;
const SVANIRE_CATENE_MS = 300;
const FOTOGRAMMA_APERTURA_MS = 80;
/** Il cancello d'ingresso aspetta un attimo che Mark si allontani, poi gira sui cardini un fotogramma alla volta. */
const ATTESA_CHIUSURA_MS = 400;
const FOTOGRAMMA_CHIUSURA_MS = 80;

/**
 * Portone d'ingresso o d'uscita. Resta sempre un muro (la cella non si attraversa: il passaggio dell'uscita lo apre
 * GameGrid.openExitPassage); qui cambia solo l'aspetto, e l'ombra che fa da chiuso.
 * - L'ingresso nasce aperto e si chiude alle spalle di Mark (`setClosed`, coi fotogrammi dell'ambientazione).
 * - L'uscita ha sopra catene e lucchetto, comuni a tutte le ambientazioni: `unlock` fa cadere le catene, svanire il
 *   lucchetto e poi apre il portone, coi fotogrammi d'apertura dell'ambientazione se li ha.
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
    private readonly _padlockSprite: Sprite | null;
    private readonly _padlockNormalSprite: Sprite | null;
    /** Ms da quando è cominciato `unlock` (lucchetto, catene, apertura); -1 se non è cominciato. */
    private _unlockMs = -1;
    private _isOpen = false;
    /** Fra aperto e chiuso: l'ingresso li passa da aperto a chiuso (`setClosed`), l'uscita da chiuso ad aperto. */
    private readonly _frames: Fotogrammi;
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
        frames?: Fotogrammi,
        arcNormalTexture?: Texture,
    ) {
        this._chains = chains ?? null;
        this._frames = frames ?? { frames: [], normals: [] };
        this.direction = direction;
        this._textureClosed = textureClosed;
        this._textureOpen = openTexture;
        this._normalTextureClosed = normalTextureClosed;
        this._normalTextureOpen = normalTextureOpen;

        // Ingresso e uscita stanno davanti ai muri laterali della loro cella e ai pilastri dei suoi angoli: in un angolo
        // il muro che scende di lato, col centro più in basso della porta, ne copriva lo stipite e la porta sembrava
        // tagliata (scelta di Francesco, 17/12/2026). Restano dietro a chi sta nella cella, che ha la z del personaggio
        // a mezza cella sotto il centro della porta.
        const z = zForWall(y + textureClosed.height / 2 + CELL_SIZE / 2) - 0.0001;
        this._sprite = new Sprite(textureClosed);
        this._sprite.x = x;
        this._sprite.y = y;
        this._sprite.zIndex = z;

        if (normalTextureClosed) {
            this._normalSprite = new Sprite(normalTextureClosed);
            this._normalSprite.x = x;
            this._normalSprite.y = y;
            this._normalSprite.zIndex = z;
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
        // Il lucchetto sta sull'incrocio delle catene: stessa tela delle catene, appena sopra.
        this._padlockSprite = chains ? new Sprite(chains.lucchetto) : null;
        this._padlockNormalSprite = this._padlockSprite && chains?.lucchettoNormal ? new Sprite(chains.lucchettoNormal) : null;
        for (const [s, dz] of [[this._chainsSprite, 0.0001], [this._chainsNormalSprite, 0.0001],
                               [this._padlockSprite, 0.00015], [this._padlockNormalSprite, 0.00015]] as const) {
            if (!s) continue;
            s.x = x;
            s.y = y;
            s.zIndex = this._sprite.zIndex + dz;
        }

        this.position = { x, y };
        this.centerPosition = {
            x: x + textureClosed.width / 2,
            y: y + textureClosed.height / 2,
        };

        this.collisionRectangle = new Rectangle(x, y + 100, textureClosed.width, 40);
        // L'ombra scende 4 unità più della collisione, fin dove comincia il muro verticale accanto (y + 144): con la
        // fessura in mezzo la luce passava fra i due come una riga sottile.
        const ombra = new Rectangle(x, y + 100, textureClosed.width, 44);
        this.shadowRects = [ombra];
        this.hullRects = [ombra];
    }

    /** Il rumore dei battenti che si aprono: dipende da cosa sono fatti. */
    openSound: SoundName = 'doorOpen';
    private _isOpening = false;

    get isOpen(): boolean { return this._isOpen; }

    /** Quanto dura `unlock`: catene che cadono e svaniscono, col lucchetto che svanisce, battenti che si aprono. */
    get unlockMs(): number {
        return this._fineCateneMs + this._frames.frames.length * FOTOGRAMMA_APERTURA_MS;
    }

    /** Quando le catene sono sparite e cominciano ad aprirsi i battenti: zero senza catene. */
    private get _fineCateneMs(): number {
        return this._chainsSprite
            ? this._chains!.caduta.frames.length * FOTOGRAMMA_CATENE_MS + SVANIRE_CATENE_MS
            : 0;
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
        for (const s of [this._padlockSprite, this._padlockNormalSprite, this._chainsSprite, this._chainsNormalSprite]) {
            if (s) s.visible = false;
        }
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

    /** Fa cadere le catene e svanire il lucchetto, poi apre il portone (subito, senza catene né fotogrammi d'apertura). */
    unlock(): void {
        if (this._isOpen || this._unlockMs >= 0) return;
        if (this.unlockMs === 0) {
            this.setOpen();
            return;
        }
        this._unlockMs = 0;
        if (this._chainsSprite) SoundManagerInstance.play('chainsFall');
    }

    update(deltaMS: number): void {
        if (this._closingMs >= 0) this._updateClosing(deltaMS);
        if (this._unlockMs >= 0 && !this._isOpen) this._updateUnlock(deltaMS);
    }

    private _updateClosing(deltaMS: number): void {
        this._closingMs += deltaMS;
        const i = Math.floor((this._closingMs - ATTESA_CHIUSURA_MS) / FOTOGRAMMA_CHIUSURA_MS);
        if (i >= this._frames.frames.length) {
            this._finishClosing();
        } else if (i >= 0) {
            this._setTexture(this._frames.frames[i]!, this._frames.normals[i]);
        }
    }

    private _updateUnlock(deltaMS: number): void {
        this._unlockMs += deltaMS;
        const t = this._unlockMs;
        if (this._chainsSprite && t < this._fineCateneMs) {
            const lucchetto = Math.max(0, 1 - t / SVANIRE_LUCCHETTO_MS);
            for (const s of [this._padlockSprite, this._padlockNormalSprite]) if (s) s.alpha = lucchetto;
            const { frames, normals } = this._chains!.caduta;
            const i = Math.min(frames.length - 1, Math.floor(t / FOTOGRAMMA_CATENE_MS));
            if (frames[i]) this._setChains(frames[i]!, normals[i]);
            // A terra, il mucchio svanisce.
            const svanire = (t - frames.length * FOTOGRAMMA_CATENE_MS) / SVANIRE_CATENE_MS;
            const alpha = Math.max(0, Math.min(1, 1 - svanire));
            for (const s of [this._chainsSprite, this._chainsNormalSprite]) if (s) s.alpha = alpha;
            return;
        }
        for (const s of [this._padlockSprite, this._padlockNormalSprite, this._chainsSprite, this._chainsNormalSprite]) {
            if (s) s.visible = false;
        }
        if (!this._isOpening) {
            this._isOpening = true;
            SoundManagerInstance.play(this.openSound);
        }
        // I battenti si aprono, poi il portone è aperto.
        const i = Math.floor((t - this._fineCateneMs) / FOTOGRAMMA_APERTURA_MS);
        if (i >= this._frames.frames.length) {
            this.setOpen();
        } else {
            this._setTexture(this._frames.frames[i]!, this._frames.normals[i]);
        }
    }

    addNormalToContainer(container: Container): void {
        if (this._normalSprite) container.addChild(this._normalSprite);
        if (this._chainsNormalSprite) container.addChild(this._chainsNormalSprite);
        if (this._padlockNormalSprite) container.addChild(this._padlockNormalSprite);
        if (this._arcNormalSprite) container.addChild(this._arcNormalSprite);
    }

    addToContainer(container: Container): void {
        container.addChild(this._sprite);
        if (this._arcSprite) container.addChild(this._arcSprite);
        if (this._chainsSprite) container.addChild(this._chainsSprite);
        if (this._padlockSprite) container.addChild(this._padlockSprite);
    }

    removeFromContainer(container: Container): void {
        container.removeChild(this._sprite);
        if (this._arcSprite) container.removeChild(this._arcSprite);
        if (this._chainsSprite) container.removeChild(this._chainsSprite);
        if (this._padlockSprite) container.removeChild(this._padlockSprite);
    }
}
