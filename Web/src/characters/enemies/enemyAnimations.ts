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
}

/**
 * Builds the standard enemy AnimationsManager.
 * type  — e.g. "Zombie/zombie"
 * Frames per animation: walk front/back/side, attack front/back/side.
 * Idle uses the first walk frame (single-frame animation).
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
    mgr.add('IdleDown',  buildSingleFrame(sheets, `${type}_front_walking`));
    mgr.add('IdleUp',    buildSingleFrame(sheets, `${type}_back_walking`));
    mgr.add('IdleSide',  buildSingleFrame(sheets, `${type}_side_walking`));

    // Attack animations play once (loop=false) so isFinished signals when to return to idle.
    mgr.add('AttackDown', attack(`${type}_front_attack`, attackFrames.front));
    mgr.add('AttackUp',   attack(`${type}_back_attack`, attackFrames.back));
    mgr.add('AttackSide', attack(`${type}_side_attack`, attackFrames.side));

    return mgr;
}
