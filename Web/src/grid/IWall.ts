import { Container, Rectangle } from 'pixi.js';
import type { LinkDirection } from './enums';

export interface IWall {
    direction: LinkDirection;
    collisionRectangle: Rectangle;
    position: { x: number; y: number };
    centerPosition: { x: number; y: number };
    /** I rettangoli che fanno ombra adesso: vuoto per una porta aperta o un muro rotto. */
    hullRects: Rectangle[];
    /**
     * Tutti i rettangoli che il muro può far fare ombra, se diversi da quelli di adesso: ShadowSystem registra gli
     * hull all'avvio, e una porta che nasce aperta e si chiude dopo deve averli già.
     */
    readonly shadowRects?: readonly Rectangle[];
    update(deltaMS: number): void;
    addToContainer(container: Container): void;
    addNormalToContainer(container: Container): void;
    removeFromContainer(container: Container): void;
}
