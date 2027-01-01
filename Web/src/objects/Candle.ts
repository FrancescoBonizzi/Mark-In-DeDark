import { Container, Rectangle, Sprite, Spritesheet, Texture } from 'pixi.js';
import { SpriteAnimation } from '../animation/SpriteAnimation';
import { getTexture } from '../assets/AssetsLoader';
import { MarkLight, lerpColor } from '../lighting/MarkLight';
import { zForCharacter } from '../grid/ZIndexCalculator';
import { createNormalTwin, syncNormalTwin } from './normalTwin';
import { segnaPiede } from '../lighting/piedi';
import { CANDLE_FLAME } from '../lighting/candleFlame';
import { SoundManagerInstance } from '../services/SoundInstance';
import { FEET_BELOW_CENTER } from '../world/pixelGrid';


// La fiamma è quella della candela di Mark, fotogramma per fotogramma (`pulisci-immagini.py candela`): stessi 8
// fotogrammi e stessa durata del suo fermo, così le due fiamme tremano allo stesso modo.
const FRAME_COUNT = 8;
const FRAME_DURATION_MS = 150;
// Il centro della fiamma, misurato dallo strumento: 7 pixel di gioco sopra il centro della tela.
const LIGHT_OFFSET_Y = -18;
/** Quanto ci mette a prendere il colore di chi l'ha vista, e a tornare del suo. */
const SEEN_FADE_MS = 250;

/** A placed candle with light. */
export class Candle {
    readonly surroundingLight: MarkLight;
    readonly collisionRectangle: Rectangle;

    private readonly _sprite: Sprite;
    private readonly _normalSprite: Sprite;
    private readonly _frames: Texture[];
    private readonly _normalFrames: Texture[];
    private readonly _animation: SpriteAnimation;
    private _isDying = false;
    private _dyingElapsed = 0;
    private _DYING_DURATION_MS = 3000;
    private _stopDyingSound: (() => void) | null = null;

    /** Dice se il nemico che ha scelto questa candela la vuole ancora. */
    private _isStillFollowed: (() => boolean) | null = null;
    /** I nemici che l'hanno vista, dal meno al più recente, col colore della loro luce. */
    private _seenBy: { color: number; isStill: () => boolean }[] = [];
    private _seenColor = 0;
    /** Quanto del colore di chi l'ha vista ha già preso, da 0 a 1. */
    private _seenAmount = 0;

    constructor(
        sheets: Spritesheet[],
        x: number,
        y: number,
        container: Container,
        normalContainer: Container,
    ) {
        this._frames = Array.from({ length: FRAME_COUNT }, (_, i) =>
            getTexture(sheets, `Objects/Candle/candle_${i + 1}`),
        );
        this._normalFrames = Array.from({ length: FRAME_COUNT }, (_, i) =>
            getTexture(sheets, `Objects/Candle/candle_${i + 1}_normal`),
        );
        this._animation = new SpriteAnimation(this._frames, [], FRAME_DURATION_MS, true);

        this._sprite = new Sprite(this._animation.currentFrame);
        this._sprite.anchor.set(0.5);
        this._sprite.x = x;
        this._sprite.y = y;
        this._sprite.zIndex = zForCharacter(y) + 0.0001;
        segnaPiede(this._sprite, y + FEET_BELOW_CENTER, 'terra');
        container.addChild(this._sprite);
        this._normalSprite = createNormalTwin(this._sprite, this._normalFrames[0]!, normalContainer);

        // La stessa fiamma della candela di Mark, quindi la stessa luce: colore, tremolio e intensità.
        // Più bassa: la fiamma sta 82 unità sopra il pavimento,
        // quella in mano a Mark 111, e z scala con l'altezza (60 × 82/111).
        this.surroundingLight = new MarkLight({
            x,
            y: y + LIGHT_OFFSET_Y,
            z: 44,
            opacity: 1,
            radius: CANDLE_FLAME.radius,
            color1: CANDLE_FLAME.color1,
            color2: CANDLE_FLAME.color2,
            distanceSquared: CANDLE_FLAME.distanceSquared,
        });
        this.surroundingLight.flicker = CANDLE_FLAME.flicker;
        this.surroundingLight.sway = 3;
        this.surroundingLight.isFlame = true;
        this.surroundingLight.wallOpacityFactor = CANDLE_FLAME.wallOpacityFactor;
        // Sul pavimento il cerchio colorato della fiamma, come la candela di Mark, non il bagliore bianco delle altre luci.
        this.surroundingLight.drawInAdditionalLightMask = false;
        // Il bagliore a terra, e l'origine delle sue ombre, stanno sotto la fiamma, cioè alla base della candela.
        this.surroundingLight.deltaForGround = { x: 0, y: FEET_BELOW_CENTER - LIGHT_OFFSET_Y };
        // Sprite e muri li illumina dalla fiamma stessa (il valore di base la alzerebbe di 60 unità).
        this.surroundingLight.deltaForWall = { x: 0, y: 0 };

        this.collisionRectangle = new Rectangle(x - 24, y - 24, 48, 48);
    }

    /** Un nemico ci sta andando: gli altri non la scelgono. Se lui muore o cambia idea, torna libera. */
    get isBeingFollowed(): boolean { return this._isStillFollowed?.() ?? false; }

    /** Mark può riprenderla finché è del suo colore: nessuno la sta spegnendo né l'ha vista. */
    get canBeTakenBack(): boolean { return !this._isDying && !this._seenBy.some((s) => s.isStill()); }

    /** Un nemico la sceglie e ci va. */
    follow(color: number, isStill: () => boolean): void {
        this._isStillFollowed = isStill;
        this.see(color, isStill);
    }

    /**
     * Un nemico l'ha vista: finché `isStill`, la candela fa luce del suo colore. Ci va uno solo per volta (`follow`), ma il Taurus
     * carica anche quella scelta da un altro: allora vale l'ultimo arrivato, e quando smette torna il colore di prima.
     */
    see(color: number, isStill: () => boolean): void {
        this._seenBy.push({ color, isStill });
    }

    private _updateSeenColor(deltaMS: number): void {
        this._seenBy = this._seenBy.filter((s) => s.isStill());
        const last = this._seenBy[this._seenBy.length - 1];
        if (last) this._seenColor = last.color;
        const step = deltaMS / SEEN_FADE_MS;
        this._seenAmount = last ? Math.min(1, this._seenAmount + step) : Math.max(0, this._seenAmount - step);
        this.surroundingLight.color1 = lerpColor(CANDLE_FLAME.color1, this._seenColor, this._seenAmount);
        this.surroundingLight.color2 = lerpColor(CANDLE_FLAME.color2, this._seenColor, this._seenAmount);
    }

    get isAlive(): boolean { return !this._isDying || this._dyingElapsed < this._DYING_DURATION_MS; }
    get isDead(): boolean { return this._isDying && this._dyingElapsed >= this._DYING_DURATION_MS; }

    /** Starts the fade-out death sequence. Optional durationMS overrides the default 3000ms. */
    die(durationMS = 3000): void {
        if (this._isDying) return;
        this._isDying = true;
        this._DYING_DURATION_MS = durationMS;
        // Spenta in un colpo (Ghost, carica del Taurus) si sente solo il soffio.
        if (durationMS >= 1000) this._stopDyingSound = SoundManagerInstance.play('candleDying', this.surroundingLight.position);
    }

    /** Solo la fiamma e la sua luce: a mondo fermo la candela tremola ma non si consuma. */
    updateFlame(deltaMS: number): void {
        this._animation.update(deltaMS);
        this._sprite.texture = this._animation.currentFrame;
        this._normalSprite.texture = this._normalFrames[this._frames.indexOf(this._sprite.texture)] ?? this._normalFrames[0]!;
        this.surroundingLight.update(deltaMS);
    }

    update(deltaMS: number): void {
        if (this.isDead) return;

        this._updateSeenColor(deltaMS);
        this.updateFlame(deltaMS);

        if (this._isDying) {
            this._dyingElapsed += deltaMS;
            const t = Math.min(this._dyingElapsed / this._DYING_DURATION_MS, 1);
            const alpha = 1 - t;
            this._sprite.alpha = alpha;
            syncNormalTwin(this._sprite, this._normalSprite);
            this.surroundingLight.opacity = alpha;
            if (this.isDead) {
                this._stopDyingSound?.();
                SoundManagerInstance.play('candleOut', this.surroundingLight.position);
            }
        }
    }

    destroy(container: Container): void {
        container.removeChild(this._sprite);
        this._sprite.destroy();
        this._normalSprite.destroy();
    }
}
