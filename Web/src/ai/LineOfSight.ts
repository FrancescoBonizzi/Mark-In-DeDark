import { CharacterActions } from '../interaction/CharacterActions';
import { CharacterState } from '../characters/CharacterState';
import { GameGrid } from '../grid/GameGrid';
import type { Enemy } from '../characters/Enemy';
import type { GameCell } from '../grid/GameCell';

/** Quanto vede un nemico: solo dritto davanti a sé (Scheletro), o anche ai lati, tutto tranne le spalle (Taurus). */
export type SightField = 'ahead' | 'aheadAndSides';

const FACING: Partial<Record<CharacterState, CharacterActions>> = {
    [CharacterState.GoingUp]: CharacterActions.Up, [CharacterState.IdleUp]: CharacterActions.Up,
    [CharacterState.GoingDown]: CharacterActions.Down, [CharacterState.IdleDown]: CharacterActions.Down,
    [CharacterState.GoingLeft]: CharacterActions.Left, [CharacterState.IdleLeft]: CharacterActions.Left,
    [CharacterState.GoingRight]: CharacterActions.Right, [CharacterState.IdleRight]: CharacterActions.Right,
};

const BEHIND: Partial<Record<CharacterActions, CharacterActions>> = {
    [CharacterActions.Up]: CharacterActions.Down, [CharacterActions.Down]: CharacterActions.Up,
    [CharacterActions.Left]: CharacterActions.Right, [CharacterActions.Right]: CharacterActions.Left,
};

/**
 * Shared line-of-sight algorithm.
 *
 * Returns the CharacterActions[] path if the enemy has a clear straight-line view of the target,
 * or null if the target is out of sight.
 *
 * LoS conditions:
 * 1. Enemy and target are on the same row OR same column.
 * 2. The target is inside the enemy's field of view (`SightField`).
 * 3. The BFS path from enemy to target contains only one distinct direction (no turns = no walls).
 */
export function checkLineOfSight(
    enemy: Enemy,
    targetX: number,
    targetY: number,
    grid: GameGrid,
    field: SightField,
    /** Da dove guarda: di base la cella in cui si trova; a metà passo, quella in cui sta arrivando. */
    fromCell: GameCell | null = enemy.currentCell,
    /** Dove guarda, se non è dove è girato. */
    facing: CharacterActions | undefined = FACING[enemy.state],
): CharacterActions[] | null {
    const enemyCell = fromCell;
    if (!enemyCell) return null;

    const targetCell = grid.getCellAtPixel(targetX, targetY);
    if (!targetCell) return null;

    // 1. Same row or same column
    const sameRow = enemyCell.row === targetCell.row;
    const sameCol = enemyCell.col === targetCell.col;
    if (!sameRow && !sameCol) return null;

    // 2. Target must be inside the field of view
    const toTarget = sameCol
        ? (targetCell.row < enemyCell.row ? CharacterActions.Up : CharacterActions.Down)
        : (targetCell.col < enemyCell.col ? CharacterActions.Left : CharacterActions.Right);
    if (field === 'ahead' ? facing !== toTarget : facing !== undefined && BEHIND[facing] === toTarget) return null;

    // 3. Path must be a straight line (all actions the same direction)
    const actions = grid.findActionsToPath(enemyCell, targetCell);
    if (actions === null || actions.length === 0) return null;

    const first = actions[0];
    if (actions.every(a => a === first)) return actions;

    return null;
}
