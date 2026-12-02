// Port of C# BrazierLit.cs — static ambient light source (no interaction).
// Unlike candles, braziers have shadow + normal map layers and do not die.
// Normal map goes into objectsNormalContainer (used by ShadowSystem normal-map pass),
// NOT into objectsContainer — otherwise the blue normal map texture is drawn visibly.
import { Container, Sprite, Spritesheet } from 'pixi.js';
import { SpriteAnimation } from '../animation/SpriteAnimation';
import { getTexture, getAmbientazioneTextures } from '../assets/AssetsLoader';
import { MarkLight } from '../lighting/MarkLight';
import { zForCharacter, Z_OVERALL, Z_SHADOWS } from '../grid/ZIndexCalculator';
import { createNormalTwin } from './normalTwin';

const CANDLE_COLOR1 = 0xFFC3A3;
const CANDLE_COLOR2 = 0xFFF7CF;

const FRAME_DURATION_MS = 100;
const LIGHT_OFFSET_Y = -50;
const GLOW_ALPHA = 0.25; // matches C# SetGlowOpacity(0.25f)

/** Environmental brazier with animated flame, shadow, normal map, glow, and light (port of C# BrazierLit.cs). */
export class BrazierLit {
    readonly surroundingLight: MarkLight;

    private readonly _sprite: Sprite;
    private readonly _animation: SpriteAnimation;
    private readonly _shadowSprite: Sprite;
    private readonly _shadowAnimation: SpriteAnimation;
    private readonly _normalSprite: Sprite;
    private readonly _normalContainer: Container;
    private readonly _shadowContainer: Container;
    private readonly _glowSprite: Sprite;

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
        const nomi = [
            ...Array.from({ length: 7 }, (_, i) => `Objects/Brazier/brazier_lit_${i + 1}`),
            ...Array.from({ length: 7 }, (_, i) => `Shadows/Brazier/brazier_shadow_${i + 1}`),
            'Objects/Brazier/brazier_normal',
        ];
        const gruppo = getAmbientazioneTextures(sheets, ambientazioneId, nomi);
        const brazierFrames = gruppo.slice(0, 7);
        this._animation = new SpriteAnimation(brazierFrames, [], FRAME_DURATION_MS, true);

        this._sprite = new Sprite(this._animation.currentFrame);
        this._sprite.anchor.set(0.5);
        this._sprite.x = x;
        this._sprite.y = y;
        this._sprite.zIndex = zForCharacter(y);
        container.addChild(this._sprite);

        // Shadow — drawn on the ground layer (shadowContainer → _normalMappedGroundRT), matching C# Passo 1G.
        // Must NOT go into objectsContainer: black tinted pixels processed by NormalMapFilter give 0*lighting=0
        // (always pure black). On the ground layer, AlphaBlend with alpha=0.8 shows 20% of the illuminated floor.
        const shadowFrames = gruppo.slice(7, 14);
        this._shadowAnimation = new SpriteAnimation(shadowFrames, [], FRAME_DURATION_MS, true);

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
        this._normalSprite = createNormalTwin(this._sprite, gruppo[14]!, normalContainer);

        // Glow — additive blend, warm tint, reduced alpha (C# DrawOverAllGlow / SetGlowOpacity 0.25)
        this._glowSprite = new Sprite(getTexture(sheets, 'Effects/glow'));
        this._glowSprite.anchor.set(0.5);
        this._glowSprite.x = x;
        this._glowSprite.y = y - 20;
        this._glowSprite.scale.set(0.7);
        this._glowSprite.zIndex = Z_OVERALL;
        this._glowSprite.blendMode = 'add';
        this._glowSprite.tint = CANDLE_COLOR1;
        this._glowSprite.alpha = GLOW_ALPHA;
        container.addChild(this._glowSprite);

        // Light source: same colors as candles, shorter range, no shadow casting
        this.surroundingLight = new MarkLight({
            x,
            y: y + LIGHT_OFFSET_Y,
            z: 45, // C# 67 × (2/3) = 44.7 ≈ 45
            opacity: 1,
            radius: 150,
            castsShadows: false,
            color1: CANDLE_COLOR1,
            color2: CANDLE_COLOR2,
            distanceSquared: 3_236, // C# 7_280 × (2/3)²
            distanceSquaredForWall: 7_556, // C# 17_000 × (2/3)²
        });
        // C#: BrazierLit.DeltaForWall = (0, 4) — default MarkLight usa (0, -60)
        this.surroundingLight.deltaForWall = { x: 0, y: 4 };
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
        container.removeChild(this._glowSprite);
        this._shadowContainer.removeChild(this._shadowSprite);
        this._normalContainer.removeChild(this._normalSprite);
        this._sprite.destroy();
        this._shadowSprite.destroy();
        this._normalSprite.destroy();
        this._glowSprite.destroy();
    }
}
