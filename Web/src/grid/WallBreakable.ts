import { Container, Rectangle, Sprite, Texture } from 'pixi.js';
import { MarkLight } from '../lighting/MarkLight';
import { LinkDirection } from './enums';
import type { IWall } from './IWall';
import { WallRubble } from './WallRubble';
import { Z_OVERALL, zForWall } from './ZIndexCalculator';

/** La normal di un pezzo: stesso posto, stessa profondità, visibile quando lo è lui. */
function normalOf(sprite: Sprite, texture: Texture): Sprite {
    const normal = new Sprite(texture);
    normal.position.copyFrom(sprite.position);
    normal.zIndex = sprite.zIndex;
    normal.visible = sprite.visible;
    return normal;
}

/** Lascia dello sprite solo lo stipite da un lato. */
function keepHalf(sprite: Sprite, side: 'west' | 'east'): void {
    const f = sprite.texture.frame;
    const half = f.width / 2;
    const offset = side === 'east' ? half : 0;
    sprite.texture = new Texture({ source: sprite.texture.source, frame: new Rectangle(f.x + offset, f.y, half, f.height) });
    sprite.x += offset;
}

/** Forza della luce dei mattoni: intero ne esce poca dalle crepe, rotto i mattoni a terra restano scoperti. */
const EMBER_INTACT = 0.55;
const EMBER_BROKEN = 0.45;
const EMBER_FLASH = 2.4;
const FLASH_MS = 900;

/**
 * Muro fragile: i suoi mattoni sono ancora roventi, e la luce che passa dalle crepe lo fa riconoscere anche al buio, in
 * ogni ambientazione. È il segno che dice «questo si rompe», quindi nessun altro muro fa luce così.
 */
export class WallBreakable implements IWall {
    readonly direction: LinkDirection;
    readonly collisionRectangle: Rectangle;
    readonly position: { x: number; y: number };
    readonly centerPosition: { x: number; y: number };
    hullRects: Rectangle[] = [];

    private readonly _spriteIntact: Sprite;
    private readonly _spriteBrokenA: Sprite;
    private readonly _spriteBrokenB: Sprite | null;
    /** Le normal del muro intero e dei pezzi rotti: senza, le luci non lo toccano e resta nero anche accanto a un braciere. */
    private readonly _normalIntact: Sprite | null;
    private readonly _normalBrokenA: Sprite | null;
    private readonly _normalBrokenB: Sprite | null;
    private _broken = false;
    private _rubble: WallRubble | null = null;
    private _container: Container | null = null;
    private _normalContainer: Container | null = null;
    private _sinceBreakMs = 0;

    readonly emberLight: MarkLight;
    /** Chiamata quando crolla, col punto da cui si alza la polvere. */
    onCollapse: ((x: number, y: number) => void) | null = null;

    constructor(
        direction: LinkDirection,
        x: number,
        y: number,
        textureIntact: Texture,
        textureBrokenA: Texture,
        textureBrokenB: Texture | null,
        isVertical: boolean,
        normalIntact: Texture | null,
        normalBrokenA: Texture | null,
        normalBrokenB: Texture | null,
        /** Quanto il disegno è alzato rispetto a dove il muro ferma i passi e la luce. */
        lift = 0,
    ) {
        this.direction = direction;

        const intactZ = zForWall(y + textureIntact.height / 2);

        this._spriteIntact = new Sprite(textureIntact);
        this._spriteIntact.x = x;
        this._spriteIntact.y = y;
        this._spriteIntact.zIndex = intactZ;

        if (isVertical && textureBrokenB) {
            // Piece B: lower section at original position
            this._spriteBrokenB = new Sprite(textureBrokenB);
            this._spriteBrokenB.x = x;
            this._spriteBrokenB.y = y;
            this._spriteBrokenB.zIndex = intactZ;
            this._spriteBrokenB.visible = false;

            // Piece A: upper section floats above (offset so bottom aligns with intact bottom)
            this._spriteBrokenA = new Sprite(textureBrokenA);
            this._spriteBrokenA.x = x;
            this._spriteBrokenA.y = y + textureIntact.height - textureBrokenA.height;
            this._spriteBrokenA.zIndex = Z_OVERALL;
            this._spriteBrokenA.visible = false;
        } else {
            // Horizontal wall: single broken piece
            this._spriteBrokenA = new Sprite(textureBrokenA);
            this._spriteBrokenA.x = x;
            this._spriteBrokenA.y = y;
            this._spriteBrokenA.zIndex = intactZ;
            this._spriteBrokenA.visible = false;
            this._spriteBrokenB = null;
        }

        this._normalIntact = normalIntact && normalOf(this._spriteIntact, normalIntact);
        this._normalBrokenA = normalBrokenA && normalOf(this._spriteBrokenA, normalBrokenA);
        this._normalBrokenB = this._spriteBrokenB && normalBrokenB && normalOf(this._spriteBrokenB, normalBrokenB);

        this.position = { x, y };
        this.centerPosition = {
            x: x + textureIntact.width / 2,
            y: y + textureIntact.height / 2,
        };

        if (isVertical) {
            this.collisionRectangle = new Rectangle(x + 20, y + lift, textureIntact.width - 40, textureIntact.height + 55);
        } else {
            this.collisionRectangle = new Rectangle(x, y + 100, textureIntact.width, 40);
        }

        // Bug fix: usa collisionRectangle invece del bbox del sprite (stesso problema di WallFixed)
        this.hullRects = [this.collisionRectangle];

        this.emberLight = new MarkLight({
            x: this.centerPosition.x,
            y: this.centerPosition.y,
            z: 40,
            opacity: EMBER_INTACT,
            radius: 150,
            // Sta dentro il muro: con le ombre accese lo spegnerebbe il suo stesso muro.
            castsShadows: false,
            color1: 0xff6a2a,
            color2: 0xff3d10,
            distanceSquared: 5_000,
            distanceSquaredForWall: 6_000,
        });
        this.emberLight.flicker = 0.35;
        this.emberLight.glowTint = 0x7a7a7a;
        this.emberLight.lightMaskScale = 1.4;
        this.emberLight.deltaForWall = { x: 0, y: 0 };
        this.emberLight.deltaForGround = { x: 0, y: 40 };
    }

    /**
     * `hit` è il verso del colpo: da quella parte volano i mattoni. `openBefore` e `openAfter` dicono se crolla anche il
     * pezzo accanto, a ovest o a nord e a est o a sud: da quel lato non resta in piedi niente, o in mezzo al varco
     * rimarrebbe un pilastro.
     */
    break(hit: { x: number; y: number }, openBefore = false, openAfter = false): void {
        if (this._broken) return;
        this._broken = true;
        this._spriteIntact.visible = false;
        if (this._normalIntact) this._normalIntact.visible = false;
        if (this._spriteBrokenB) {
            // Visto dall'alto: B è il moncone a nord, A quello a sud.
            this._spriteBrokenB.visible = !openBefore;
            this._spriteBrokenA.visible = !openAfter;
        } else {
            this._spriteBrokenA.visible = !(openBefore && openAfter);
            if (openBefore !== openAfter) {
                for (const s of [this._spriteBrokenA, this._normalBrokenA]) if (s) keepHalf(s, openBefore ? 'east' : 'west');
            }
        }
        if (this._normalBrokenA) this._normalBrokenA.visible = this._spriteBrokenA.visible;
        if (this._normalBrokenB) this._normalBrokenB.visible = this._spriteBrokenB?.visible ?? false;
        this.hullRects = [];

        if (this._container && this._normalContainer) {
            const { width, height } = this._spriteIntact.texture;
            const isVertical = hit.x !== 0;
            // Nel muro visto di fronte i mattoni fragili stanno fra due stipiti, che restano in piedi.
            const bricks = isVertical ? new Rectangle(0, height * 0.25, width, height * 0.5) : new Rectangle(width * 0.3, height * 0.22, width * 0.48, height * 0.55);
            this._rubble = new WallRubble(
                this._spriteIntact, this._normalIntact?.texture ?? null, bricks, this.position.y + height * 0.82, hit,
                this._container, this._normalContainer,
            );
        }
        this.emberLight.lightMaskScale = 2;
        this.emberLight.glowTint = 0xb0b0b0;
        this.onCollapse?.(this.centerPosition.x, this.centerPosition.y);
    }

    get isBroken(): boolean { return this._broken; }

    update(deltaMS: number): void {
        this.emberLight.update(deltaMS);
        if (!this._broken) return;
        this._rubble?.update(deltaMS);
        this._sinceBreakMs += deltaMS;
        const flash = Math.max(0, 1 - this._sinceBreakMs / FLASH_MS);
        this.emberLight.opacity = EMBER_BROKEN + (EMBER_FLASH - EMBER_BROKEN) * flash * flash;
    }

    addNormalToContainer(container: Container): void {
        this._normalContainer = container;
        if (this._normalIntact) container.addChild(this._normalIntact);
        if (this._normalBrokenA) container.addChild(this._normalBrokenA);
        if (this._normalBrokenB) container.addChild(this._normalBrokenB);
    }

    addToContainer(container: Container): void {
        this._container = container;
        container.addChild(this._spriteIntact);
        container.addChild(this._spriteBrokenA);
        if (this._spriteBrokenB) container.addChild(this._spriteBrokenB);
    }

    removeFromContainer(container: Container): void {
        container.removeChild(this._spriteIntact);
        container.removeChild(this._spriteBrokenA);
        if (this._spriteBrokenB) container.removeChild(this._spriteBrokenB);
    }
}
