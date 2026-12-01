import { Spritesheet } from 'pixi.js';
import { buildFrameAnimation, FRAME_DURATION_MS } from '../../animation/frameAnimation';
import { SpriteAnimation } from '../../animation/SpriteAnimation';
import { AnimationsManager } from '../../animation/AnimationsManager';

function buildSingleFrame(sheets: Spritesheet[], baseName: string): SpriteAnimation {
    return buildFrameAnimation(sheets, baseName, 1);
}

/** Durate totali dei nemici rifatti; senza, ogni frame dura FRAME_DURATION_MS come nei nemici di oggi. */
export interface EnemyAnimationTimings {
    /** Un ciclo di camminata: quanto il nemico impiega per una cella, così i piedi non scivolano. */
    walkCycleMs: number;
    /** Un attacco intero. */
    attackMs: number;
    /** Da fermo ripete il ciclo di camminata invece del primo frame: chi fluttua (il Ghost) non si ferma mai. */
    idleMoves?: boolean;
}

/**
 * Builds the standard enemy AnimationsManager.
 * type  — e.g. "Zombie/zombie"
 * Frames per animation: walk front/back/side, attack front/back/side.
 * Idle uses the first walk frame (single-frame animation), or the whole walk cycle with `idleMoves`.
 */
export function buildEnemyAnimations(
    sheets: Spritesheet[],
    type: string,
    walkFrames: { front: number; back: number; side: number },
    attackFrames: { front: number; back: number; side: number },
    timings?: EnemyAnimationTimings,
): AnimationsManager {
    const mgr = new AnimationsManager();
    const walk = (base: string, n: number) =>
        buildFrameAnimation(sheets, base, n, true, timings ? timings.walkCycleMs / n : FRAME_DURATION_MS);
    const attack = (base: string, n: number) =>
        buildFrameAnimation(sheets, base, n, false, timings ? timings.attackMs / n : FRAME_DURATION_MS);

    mgr.add('WalkDown',  walk(`${type}_front_walking`, walkFrames.front));
    mgr.add('WalkUp',    walk(`${type}_back_walking`, walkFrames.back));
    mgr.add('WalkSide',  walk(`${type}_side_walking`, walkFrames.side));

    // Idle = first walk frame (no separate "iddle" frames for enemies)
    const idle = (base: string, n: number) => (timings?.idleMoves ? walk(base, n) : buildSingleFrame(sheets, base));
    mgr.add('IdleDown',  idle(`${type}_front_walking`, walkFrames.front));
    mgr.add('IdleUp',    idle(`${type}_back_walking`, walkFrames.back));
    mgr.add('IdleSide',  idle(`${type}_side_walking`, walkFrames.side));

    // Attack animations play once (loop=false) so isFinished signals when to return to idle.
    mgr.add('AttackDown', attack(`${type}_front_attack`, attackFrames.front));
    mgr.add('AttackUp',   attack(`${type}_back_attack`, attackFrames.back));
    mgr.add('AttackSide', attack(`${type}_side_attack`, attackFrames.side));

    return mgr;
}
