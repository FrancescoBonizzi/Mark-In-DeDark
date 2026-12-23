import { Rectangle, Sprite, Texture, type Container } from 'pixi.js';
import { segnaPiede } from '../lighting/piedi';
import { createNormalTwin, syncNormalTwin } from '../objects/normalTwin';
import { FEET_BELOW_CENTER } from '../world/pixelGrid';
import { zForCharacter } from './ZIndexCalculator';

const PIECES = 30;
/** Quota dei pezzi che cadono dalla parte di chi ha sfondato: dall'altra, da soli, li coprirebbe la figura del Taurus. */
const SHARE_BEHIND = 0.35;
const GRAVITY = 1500;
const BOUNCE = 0.35;

interface Piece {
    sprite: Sprite;
    normal: Sprite | null;
    /** Punto del pavimento sotto il pezzo, e quanto è alto sopra di lui. */
    x: number;
    y: number;
    height: number;
    vx: number;
    vy: number;
    vHeight: number;
}

const between = (min: number, max: number) => min + Math.random() * (max - min);

/** Un ritaglio di `source` alla sua stessa grana: i pezzi hanno i mattoni e i colori del muro da cui vengono. */
function cut(source: Texture, x: number, y: number, w: number, h: number): Texture {
    const f = source.frame;
    return new Texture({ source: source.source, frame: new Rectangle(f.x + x, f.y + y, w, h) });
}

/** I mattoni di un muro sfondato: volano nella direzione del colpo, rimbalzano una volta e restano a terra. */
export class WallRubble {
    private readonly _pieces: Piece[] = [];
    private _moving = true;

    constructor(
        wall: Sprite,
        normal: Texture | null,
        /** Dove il muro è fatto di mattoni fragili, in unità di mondo dentro il suo sprite. */
        bricks: Rectangle,
        baseY: number,
        /** Verso del colpo: uno dei due è 0. */
        hit: { x: number; y: number },
        container: Container,
        normalContainer: Container,
    ) {
        // Il muro può essere delle due grane: si taglia sui suoi pixel interi.
        const texel = 1 / wall.texture.source.resolution;
        const onTexel = (min: number, max: number) => Math.round(between(min, max) / texel) * texel;
        for (let i = 0; i < PIECES; i++) {
            const w = onTexel(12, 36);
            const h = onTexel(10, 20);
            const fx = onTexel(bricks.x, bricks.right - w);
            const fy = onTexel(bricks.y, bricks.bottom - h);
            const sprite = new Sprite(cut(wall.texture, fx, fy, w, h));
            sprite.anchor.set(0.5, 1);
            container.addChild(sprite);

            const along = between(60, 300) * (Math.random() < SHARE_BEHIND ? -0.6 : 1);
            const spread = between(-70, 70);
            const vertical = hit.x !== 0;
            this._pieces.push({
                sprite,
                normal: normal && createNormalTwin(sprite, cut(normal, fx, fy, w, h), normalContainer),
                x: wall.x + fx + w / 2,
                y: vertical ? wall.y + fy + h : baseY,
                height: vertical ? between(20, 120) : Math.max(0, baseY - (wall.y + fy + h)),
                vx: vertical ? hit.x * along : spread,
                vy: vertical ? spread * 0.4 : hit.y * along,
                vHeight: between(60, 320),
            });
        }
        for (const p of this._pieces) this._place(p);
    }

    update(deltaMS: number): void {
        if (!this._moving) return;
        const dt = deltaMS / 1000;
        this._moving = false;
        for (const p of this._pieces) {
            if (p.height === 0 && p.vHeight === 0) continue;
            this._moving = true;
            p.x += p.vx * dt;
            p.y += p.vy * dt;
            p.vHeight -= GRAVITY * dt;
            p.height += p.vHeight * dt;
            if (p.height <= 0) {
                p.height = 0;
                p.vHeight = p.vHeight < -150 ? -p.vHeight * BOUNCE : 0;
                p.vx *= 0.4;
                p.vy *= 0.4;
            }
            this._place(p);
        }
    }

    private _place(p: Piece): void {
        p.sprite.position.set(p.x, p.y - p.height);
        // A terra è più basso di chiunque ci cammini sopra: il suo piede vale quanto quello di chi gli sta appena dietro.
        p.sprite.zIndex = zForCharacter(p.y - FEET_BELOW_CENTER - 40);
        segnaPiede(p.sprite, p.y);
        if (p.normal) {
            syncNormalTwin(p.sprite, p.normal);
            p.normal.zIndex = p.sprite.zIndex;
        }
    }
}
