// Static ambient light source (no interaction).
// Unlike candles, braziers have shadow + normal map layers and do not die.
// Normal map goes into objectsNormalContainer (used by ShadowSystem normal-map pass),
// NOT into objectsContainer — otherwise the blue normal map texture is drawn visibly.
import { Container, Point, Sprite, Spritesheet } from 'pixi.js';
import { SpriteAnimation } from '../animation/SpriteAnimation';
import { countNumbered, getAmbientazioneTextures } from '../assets/AssetsLoader';
import { MarkLight } from '../lighting/MarkLight';
import { segnaPiede } from '../lighting/piedi';
import { FEET_BELOW_CENTER } from '../world/pixelGrid';
import { zForCharacter, Z_SHADOWS } from '../grid/ZIndexCalculator';
import { lampColors, setLampMotion } from '../lighting/lampLight';
import { createNormalTwin } from './normalTwin';

const FIRE = [0xFFC3A3, 0xFFF7CF] as const;

const FRAME_DURATION_MS = 100;
const LIGHT_OFFSET_Y = -50;

/** Environmental brazier with animated flame, shadow, normal map and light. */
export class BrazierLit {
    readonly surroundingLight: MarkLight;

    private readonly _sprite: Sprite;
    private readonly _animation: SpriteAnimation;
    private readonly _shadowSprite: Sprite;
    private readonly _shadowAnimation: SpriteAnimation;
    private readonly _normalSprite: Sprite;
    private readonly _normalContainer: Container;
    private readonly _shadowContainer: Container;

    constructor(
        sheets: Spritesheet[],
        ambientazioneId: number,
        x: number,
        y: number,
        container: Container,
        normalContainer: Container,
        shadowContainer: Container,
    ) {
        // Fiamma, ombra e normal sono un gruppo solo: tutte dall'ambientazione o tutte comuni.
        const flames = countNumbered(sheets, ambientazioneId, 'Objects/Brazier/brazier_lit');
        const nomi = [
            ...Array.from({ length: flames }, (_, i) => `Objects/Brazier/brazier_lit_${i + 1}`),
            ...Array.from({ length: 7 }, (_, i) => `Shadows/Brazier/brazier_shadow_${i + 1}`),
            'Objects/Brazier/brazier_normal',
        ];
        const gruppo = getAmbientazioneTextures(sheets, ambientazioneId, nomi);
        const brazierFrames = gruppo.slice(0, flames);
        this._animation = new SpriteAnimation(brazierFrames, [], FRAME_DURATION_MS, true);
        const start = Math.floor(Math.random() * flames);
        this._animation.startAt(start);

        this._sprite = new Sprite(this._animation.currentFrame);
        this._sprite.anchor.set(0.5);
        this._sprite.x = x;
        this._sprite.y = y;
        this._sprite.zIndex = zForCharacter(y);
        segnaPiede(this._sprite, y + FEET_BELOW_CENTER);
        container.addChild(this._sprite);

        // Shadow — drawn on the ground layer (shadowContainer → _normalMappedGroundRT).
        // Must NOT go into objectsContainer: black tinted pixels processed by NormalMapMesh give 0*lighting=0
        // (always pure black). On the ground layer, AlphaBlend with alpha=0.8 shows 20% of the illuminated floor.
        const shadowFrames = gruppo.slice(flames, flames + 7);
        this._shadowAnimation = new SpriteAnimation(shadowFrames, [], FRAME_DURATION_MS, true);
        // Nel braciere comune ogni ombra è disegnata per il suo fotogramma di fiamma.
        this._shadowAnimation.startAt(start);

        this._shadowSprite = new Sprite(this._shadowAnimation.currentFrame);
        this._shadowSprite.anchor.set(0.5);
        this._shadowSprite.x = x;
        this._shadowSprite.y = y;
        this._shadowSprite.zIndex = Z_SHADOWS;
        this._shadowSprite.tint = 0x000000;
        this._shadowSprite.alpha = 0.8;
        this._shadowContainer = shadowContainer;
        shadowContainer.addChild(this._shadowSprite);

        // Normal map — goes into objectsNormalContainer, consumed only by the ShadowSystem pipeline
        this._normalContainer = normalContainer;
        this._normalSprite = createNormalTwin(this._sprite, gruppo[flames + 7]!, normalContainer);

        // Niente alone sopra la fiamma: disegnato fra gli oggetti verrebbe illuminato come una superficie dalla luce
        // della lucina stessa, che brucerebbe di bianco la sua testa.
        // Il vetro acceso lo disegna lo sprite.

        // Light source: shorter range than candles
        const [color1, color2] = lampColors(ambientazioneId, FIRE);
        this.surroundingLight = new MarkLight({
            x,
            y: y + LIGHT_OFFSET_Y,
            z: 45,
            opacity: 1,
            radius: 150,
            color1,
            color2,
            distanceSquared: 3_236,
            distanceSquaredForWall: 7_556,
        });
        // Il valore di base di MarkLight è (0, -60)
        this.surroundingLight.deltaForWall = { x: 0, y: 4 };
        this.surroundingLight.isFlame = true;
        setLampMotion(this.surroundingLight, ambientazioneId);
    }

    /** Un punto a caso nella fiamma, da cui parte una favilla. */
    get sparkOrigin(): Point {
        return new Point(this._sprite.x + (Math.random() - 0.5) * 40, this._sprite.y + LIGHT_OFFSET_Y);
    }

    update(deltaMS: number): void {
        this._animation.update(deltaMS);
        this._sprite.texture = this._animation.currentFrame;

        this._shadowAnimation.update(deltaMS);
        this._shadowSprite.texture = this._shadowAnimation.currentFrame;

        this.surroundingLight.update(deltaMS);
    }

    destroy(container: Container): void {
        container.removeChild(this._sprite);
        this._shadowContainer.removeChild(this._shadowSprite);
        this._normalContainer.removeChild(this._normalSprite);
        this._sprite.destroy();
        this._shadowSprite.destroy();
        this._normalSprite.destroy();
    }
}
