import { CharacterActions } from '../interaction/CharacterActions';
import type { Enemy } from '../characters/Enemy';

/** Strategy interface for all enemy AI behaviours (port of C# IEnemyAI). */
export interface IEnemyAI {
    update(enemy: Enemy, deltaMS: number): CharacterActions;
    /** Chiamato a ogni frame mentre il nemico è a metà passo, quando `update` non gira (decide al centro della cella). */
    whileMoving?(enemy: Enemy, deltaMS: number): void;
    /** Chiamato quando il nemico torna a questa IA da un'altra (Enemy.setNewAI): chi ha un giro lo riprende da qui. */
    resume?(enemy: Enemy): void;
}
