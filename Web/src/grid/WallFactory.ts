import { Texture } from 'pixi.js';
import { LinkDirection, WallTypes, isFragileWall, specialWallSlot } from './enums';
import type { IWall } from './IWall';
import type { LevelConfig } from './LevelConfig';
import type { LevelCustomization } from './LevelCustomization';
import { WallFixed } from './WallFixed';
import { WallBreakable } from './WallBreakable';
import { WallEsteticDoor } from './WallEsteticDoor';
import { VariantSalt, variantIndex } from './variantHash';

const CELL_SIZE = 192;

/**
 * Sceglie la variante di un muro dal confine su cui sta, non dalla cella: il muro nord di una cella e il muro
 * sud di quella sopra sono lo stesso confine e prendono la stessa variante.
 */
function pickByBoundary<T>(arr: T[], direction: LinkDirection, cellX: number, cellY: number): { item: T; index: number } {
    const col = Math.round(cellX / CELL_SIZE);
    const row = Math.round(cellY / CELL_SIZE);
    const vert = isVertical(direction);
    const bCol = direction === LinkDirection.EastLink ? col + 1 : col;
    const bRow = direction === LinkDirection.SouthLink ? row + 1 : row;
    const index = variantIndex(arr.length, bCol, bRow, vert ? VariantSalt.VerticalWall : VariantSalt.HorizontalWall);
    return { item: arr[index]!, index };
}

/**
 * Compute wall sprite position relative to the cell's top-left corner (cellX, cellY).
 * Returns { x, y } for the sprite's top-left (anchor 0,0).
 */
function wallSpritePos(
    direction: LinkDirection,
    cellX: number,
    cellY: number,
    spriteW: number,
    topsOffset: number,
): { x: number; y: number } {
    switch (direction) {
        case LinkDirection.NorthLink:
            return { x: cellX, y: cellY - CELL_SIZE / 2 };
        case LinkDirection.SouthLink:
            return { x: cellX, y: cellY + CELL_SIZE / 2 };
        case LinkDirection.EastLink:
            return { x: cellX + CELL_SIZE - spriteW / 2, y: cellY - topsOffset };
        case LinkDirection.WestLink:
            return { x: cellX - spriteW / 2, y: cellY - topsOffset };
    }
}

function isVertical(direction: LinkDirection): boolean {
    return direction === LinkDirection.EastLink || direction === LinkDirection.WestLink;
}

function pickWallTextureWithIndex(direction: LinkDirection, cellX: number, cellY: number, config: LevelConfig): { texture: Texture; normalTexture: Texture | null } {
    if (isVertical(direction)) {
        if (config.randomVerticalWalls.length > 0) {
            const { item, index } = pickByBoundary(config.randomVerticalWalls, direction, cellX, cellY);
            return { texture: item, normalTexture: config.randomVerticalWallsNormal[index] ?? null };
        }
        return { texture: config.randomHorizontalWalls[0] ?? config.darkCellTexture, normalTexture: null };
    }
    if (config.randomHorizontalWalls.length > 0) {
        const { item, index } = pickByBoundary(config.randomHorizontalWalls, direction, cellX, cellY);
        return { texture: item, normalTexture: config.randomHorizontalWallsNormal[index] ?? null };
    }
    return { texture: config.darkCellTexture, normalTexture: null };
}

export function createWall(
    wallType: WallTypes,
    direction: LinkDirection,
    cellX: number,
    cellY: number,
    config: LevelConfig,
    customization: LevelCustomization,
): IWall | null {
    if (wallType === WallTypes.Niente) return null;

    const vert = isVertical(direction);
    const offset = vert ? customization.wallFixedVerticalOffset : customization.wallFixedHorizontalOffset;
    // Dei muri laterali si alza solo il disegno (`topsOffset`): dove fermano i passi e la luce resta fermo.
    const still = vert ? { ...offset, y: offset.y + config.topsOffset - CELL_SIZE / 4 } : offset;

    // Ogni muro est/ovest (tranne il fragile) è un muro verticale a caso: i muri speciali stanno solo
    // sopra e sotto, e l'editor non li offre sui lati.
    if (vert && !isFragileWall(wallType)) {
        const { texture: tex, normalTexture } = pickWallTextureWithIndex(direction, cellX, cellY, config);
        const pos = wallSpritePos(direction, cellX, cellY, tex.width, config.topsOffset);
        return new WallFixed(direction, pos.x, pos.y, tex, still, undefined, normalTexture ?? undefined);
    }

    switch (wallType) {
        case WallTypes.Occludente: {
            const { texture: tex, normalTexture } = pickWallTextureWithIndex(direction, cellX, cellY, config);
            const pos = wallSpritePos(direction, cellX, cellY, tex.width, config.topsOffset);
            return new WallFixed(direction, pos.x, pos.y, tex, offset, undefined, normalTexture ?? undefined);
        }

        case WallTypes.Speciale1:
        case WallTypes.Speciale2:
        case WallTypes.Speciale3:
        case WallTypes.Speciale4:
        case WallTypes.Speciale5:
        case WallTypes.Speciale6: {
            // Intero: il muro è l'immagine. Appoggiato: un muro normale con il pezzo al centro. Senza immagine
            // (l'ambientazione non l'ha ancora): un muro normale.
            const special = config.specialWalls[specialWallSlot(wallType)] ?? null;
            if (special?.kind === 'intero') {
                const pos = wallSpritePos(direction, cellX, cellY, special.texture.width, config.topsOffset);
                return new WallFixed(direction, pos.x, pos.y, special.texture, offset, undefined, special.normal ?? undefined);
            }
            const { texture: baseTex, normalTexture } = pickWallTextureWithIndex(direction, cellX, cellY, config);
            const pos = wallSpritePos(direction, cellX, cellY, baseTex.width, config.topsOffset);
            return new WallFixed(
                direction, pos.x, pos.y, baseTex, offset,
                special?.texture, normalTexture ?? undefined, special?.normal ?? undefined,
            );
        }

        case WallTypes.Fragile:
        case WallTypes.Fragile2: {
            const second = !vert && wallType === WallTypes.Fragile2 && config.wallHorizontalBreakable2 !== null;
            const intactTex = vert ? config.wallVerticalBreakable : second ? config.wallHorizontalBreakable2 : config.wallHorizontalBreakable;
            const brokenA = vert ? config.wallVerticalBrokenA : config.wallHorizontalBroken;
            const brokenB = vert ? config.wallVerticalBrokenB : null;
            if (!intactTex || !brokenA) {
                // L'ambientazione non disegna il muro fragile (l'editor ne blocca il pulsante): un muro normale, che
                // la carica del Taurus non rompe.
                const { texture, normalTexture } = pickWallTextureWithIndex(direction, cellX, cellY, config);
                const p = wallSpritePos(direction, cellX, cellY, texture.width, config.topsOffset);
                return new WallFixed(direction, p.x, p.y, texture, still, undefined, normalTexture ?? undefined);
            }
            const pos = wallSpritePos(direction, cellX, cellY, intactTex.width, config.topsOffset);
            return new WallBreakable(
                direction, pos.x, pos.y, intactTex, brokenA, brokenB, vert,
                vert ? config.wallVerticalBreakableNormal : second ? config.wallHorizontalBreakable2Normal : config.wallHorizontalBreakableNormal,
                vert ? config.wallVerticalBrokenANormal : config.wallHorizontalBrokenNormal,
                vert ? config.wallVerticalBrokenBNormal : null,
                vert ? config.topsOffset - CELL_SIZE / 4 : 0,
            );
        }

        case WallTypes.Ingresso: {
            const tex = config.ingressoClosed;
            if (!tex) return null;
            const pos = wallSpritePos(direction, cellX, cellY, tex.width, config.topsOffset);
            pos.x = cellX + CELL_SIZE / 2 - tex.width / 2;
            const arcTex = config.ingressoUp ?? undefined;
            const arcX = arcTex ? cellX + CELL_SIZE / 2 - arcTex.width / 2 : undefined;
            return new WallEsteticDoor(
                direction, pos.x, pos.y, tex,
                config.ingressoOpen ?? undefined, arcTex, arcX,
                config.ingressoClosedNormal ?? undefined,
                config.ingressoOpenNormal ?? undefined,
                undefined,
                config.ingressoChiusura,
                config.ingressoUpNormal ?? undefined,
            );
        }

        case WallTypes.Uscita: {
            const tex = config.uscitaClosed;
            if (!tex) return null;
            const pos = wallSpritePos(direction, cellX, cellY, tex.width, config.topsOffset);
            pos.x = cellX + CELL_SIZE / 2 - tex.width / 2;
            const arcTex = config.uscitaUp ?? undefined;
            const arcX = arcTex ? cellX + CELL_SIZE / 2 - arcTex.width / 2 : undefined;
            return new WallEsteticDoor(
                direction, pos.x, pos.y, tex,
                config.uscitaOpen ?? undefined, arcTex, arcX,
                config.uscitaClosedNormal ?? undefined,
                config.uscitaOpenNormal ?? undefined,
                config.uscitaCatene,
                config.uscitaApertura,
                config.uscitaUpNormal ?? undefined,
            );
        }

        default:
            return null;
    }
}
