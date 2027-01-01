import { Container, Rectangle } from 'pixi.js';
import { Character, CharacterConfig } from './Character';
import { CharacterActions } from '../interaction/CharacterActions';
import { CharacterState } from './CharacterState';
import type { GameCell } from '../grid/GameCell';
import type { GameGrid } from '../grid/GameGrid';
import type { Player } from './Player';
import type { CandlesManager } from '../objects/CandlesManager';
import type { Candle } from '../objects/Candle';
import type { IEnemyAI } from '../ai/IEnemyAI';
import { SoundManagerInstance } from '../services/SoundInstance';
import { IdleAI } from '../ai/IdleAI';
import { KillCandleAI } from '../ai/KillCandleAI';
import { ChargeDirectionAI } from '../ai/ChargeDirectionAI';

/** Colpi che un mostro dà a Mark quando lo prende, se il mostro non ne dice altri: uno solo passava inosservato. */
const KILL_STRIKES = 3;
/** Quanto ci mette il Taurus a rimbalzare indietro dopo aver travolto Mark. */
const RECOIL_MS = 180;

export interface EnemyConfig extends CharacterConfig {
    initialAI: IEnemyAI;
    killsCandlesOnCollision: boolean;
    nCellsCandleRange: number | null;
    player: Player;
    candlesManager: CandlesManager;
    /** Duration (ms) to kill a candle on collision (Ghost=250, default=3000). */
    killCandleDurationMS?: number;
    /** Colpi prima che Mark muoia (KILL_STRIKES se manca): il Ghost, lento, ne dà meno. */
    killStrikes?: number;
}

function intersects(a: Rectangle, b: Rectangle): boolean {
    return a.x < b.x + b.width &&
        a.x + a.width > b.x &&
        a.y < b.y + b.height &&
        a.y + a.height > b.y;
}

/**
 * Abstract base for all enemy characters.
 * Handles player collision, candle collision, and AI-driven movement.
 */
export abstract class Enemy extends Character {
    currentAI: IEnemyAI;
    readonly nCellsCandleRange: number | null;
    protected readonly _player: Player;
    protected readonly _candlesManager: CandlesManager;
    private readonly _killsCandlesOnCollision: boolean;
    /** Colpi ancora da dare a Mark dopo averlo preso. */
    private _killStrikesLeft = 0;
    private readonly _killCandleDurationMS: number;
    private readonly _killStrikes: number;
    private _gameFinished = false;

    constructor(
        grid: GameGrid,
        objectsContainer: Container,
        objectsNormalContainer: Container,
        config: EnemyConfig,
    ) {
        super(grid, objectsContainer, objectsNormalContainer, config);
        this.currentAI = config.initialAI;
        this.nCellsCandleRange = config.nCellsCandleRange;
        this._player = config.player;
        this._candlesManager = config.candlesManager;
        this._killsCandlesOnCollision = config.killsCandlesOnCollision;
        this._killCandleDurationMS = config.killCandleDurationMS ?? 3000;
        this._killStrikes = config.killStrikes ?? KILL_STRIKES;
    }

    /** Il colore della sua luce, che prende anche la candela che ha visto. */
    get lightColor(): number {
        return this.surroundingLight?.color1 ?? 0xffffff;
    }

    /** Switch AI and return Idle (used by AI classes to chain to the next AI). */
    setNewAI(ai: IEnemyAI): CharacterActions {
        if (ai !== this.currentAI) ai.resume?.(this);
        this.currentAI = ai;
        return CharacterActions.Idle;
    }

    /** Plays the attack animation toward the player's relative position. */
    attack(player?: Player): void {
        this._state = CharacterState.Attacking;
        const target = player ?? this._player;
        const dx = target.worldCenter.x - this._x;
        const dy = target.worldCenter.y - this._y;

        // Determine primary attack direction
        if (Math.abs(dy) >= Math.abs(dx)) {
            if (dy <= 0) {
                this._animations.play('AttackUp');
                this._mainSprite.scale.x = 1;
                this._normalSprite.scale.x = 1;
            } else {
                this._animations.play('AttackDown');
                this._mainSprite.scale.x = 1;
                this._normalSprite.scale.x = 1;
            }
        } else {
            if (dx < 0) {
                this._animations.play('AttackSide');
                this._mainSprite.scale.x = -1;
                this._normalSprite.scale.x = -1;
            } else {
                this._animations.play('AttackSide');
                this._mainSprite.scale.x = 1;
                this._normalSprite.scale.x = 1;
            }
        }
    }

    /**
     * Plays a named animation if it exists (used by ChargeDirectionAI for Taurus-only anims). Le animazioni di
     * lato sono disegnate verso destra: `flipped` le specchia per sinistra, perché con dontPlayDefaultAnimations
     * nessun altro imposta il verso e il Taurus caricava girato com'era nell'ultimo passo.
     */
    playAnimationIfExists(name: string, flipped = false): void {
        if (this._animations.has(name)) {
            this._animations.forcePlay(name);
            this._setFlip(flipped);
        }
    }

    get isAttacking(): boolean {
        return this._state === CharacterState.Attacking;
    }

    /** È lui che ha preso Mark. */
    get hasCaughtPlayer(): boolean {
        return this._gameFinished;
    }

    /** Ha ucciso Mark e i colpi non sono finiti: la dissolvenza del game over aspetta l'ultimo. */
    get isFinishingKill(): boolean {
        return this._gameFinished && this.isAttacking &&
            (this._killStrikesLeft > 0 || !this._animations.currentAnimation?.isFinished);
    }

    /** Returns to idle animation after smashing. */
    stopAttacking(): void {
        if (this._state === CharacterState.Attacking) {
            this._state = CharacterState.IdleDown;
            this._animations.play('IdleDown');
            // Il fermo è frontale: dopo un attacco verso sinistra resterebbe specchiato.
            this._mainSprite.scale.x = 1;
            this._normalSprite.scale.x = 1;
        }
    }

    // -------------------------------------------------------------------------
    // Override hooks for subclasses
    // -------------------------------------------------------------------------

    /** Default: enemy always tries to attack the player. Override in Ghost. */
    protected customConditionToAttackPlayer(): boolean {
        return true;
    }

    /** Called when the enemy kills the player. Override for special effects. */
    protected customActionOnPlayerDead(): void {
        // no-op by default
    }

    /**
     * Default candle kill logic: switch to KillCandleAI with the candle already in hand.
     * No extra pathfinding needed,
     * since collision detection already confirmed the enemy is on the candle's cell.
     */
    protected killCandleLogic(candle: Candle): void {
        this.setNewAI(new KillCandleAI(this, candle, [], this.currentAI, this._killCandleDurationMS));
    }

    // -------------------------------------------------------------------------
    // Update
    // -------------------------------------------------------------------------

    override update(deltaMS: number): void {
        if (this.isDead) return;
        // Ucciso Mark, l'attacco va avanti fino all'ultimo frame: prima il nemico restava fermo sul primo.
        // Niente IA né movimento: l'input è già Idle. I colpi sono _killStrikes, uno dopo l'altro.
        if (this._gameFinished) {
            if (this._killStrikesLeft > 0 && this.isAttacking && this._animations.currentAnimation?.isFinished) {
                this._killStrikesLeft--;
                SoundManagerInstance.play('strike');
                this._animations.forcePlay(this._animations.currentName);
            }
            super.update(deltaMS);
            return;
        }

        // 1. Candle collision (if configured and not in a charge or kill-candle state)
        if (this._killsCandlesOnCollision &&
            !(this.currentAI instanceof ChargeDirectionAI) &&
            !(this.currentAI instanceof KillCandleAI)) {
            const cell = this.currentCell;
            if (cell) {
                const candle = this._candlesManager.getCandleAtCell(cell, this._grid);
                if (candle) {
                    this.killCandleLogic(candle);
                }
            }
        }

        // 2. Player collision — kill player
        if (!this._player.isDead &&
            !this._player.isDying &&
            !this._player.isExiting &&
            !this.isDying &&
            this.customConditionToAttackPlayer() &&
            intersects(this.collisionRectangle, this._player.collisionRectangle)) {
            this.customActionOnPlayerDead();
            // Il contraccolpo lo riporta nella cella da cui arrivava: contro un muro Mark non vola via, e il Taurus
            // fermo sopra di lui lo nascondeva.
            let recoilCell: GameCell | null = null;
            if (this.currentAI instanceof ChargeDirectionAI && this.currentAI.isRunning) {
                // Travolto in corsa muore sul colpo: fermarsi a dargli cornate toglieva peso all'urto.
                const { direction } = this.currentAI;
                recoilCell = this._player.cellBehind(direction);
                this.currentAI.hitPlayer(this);
                this._player.throwBack(direction);
            } else {
                this.attack(this._player);
                // Il colpo si vede davanti a Mark anche se arriva da dietro (dalla riga sopra).
                this._drawInFrontOf = this._player;
                this._killStrikesLeft = this._killStrikes - 1;
                this._player.die();
                SoundManagerInstance.play('strike');
            }
            SoundManagerInstance.play('markCaught');
            this.currentAI = new IdleAI();
            this._gameFinished = true;
            this._stopCurrentMovement();
            this.handleInput(CharacterActions.Idle);
            if (recoilCell) this._recoilTo(recoilCell, RECOIL_MS);
        }

        // 3. Wait for attack animation to finish, then return to idle.
        //    The AI keeps running during Attacking (e.g. KillCandleAI.Smashing polls candle.isAlive).
        if (this._state === CharacterState.Attacking) {
            if (this._animations.currentAnimation?.isFinished) {
                this.stopAttacking();
            }
            // Durante il colpo l'IA gira solo per i suoi cambi di stato e il passo si scarta; nel fotogramma in cui il
            // colpo finisce il passo vale già, perché l'IA non lo richiede una seconda volta.
            if (!this.isMoving && !this.isDying) {
                const action = this.currentAI.update(this, deltaMS);
                if (!this.isAttacking) this.handleInput(action);
            }
            super.update(deltaMS);
            return;
        }

        // 4. AI-driven movement
        if (!this.isMoving && !this.isDying) {
            const action = this.currentAI.update(this, deltaMS);
            this.handleInput(action);
        } else if (!this.isDying) {
            this.currentAI.whileMoving?.(this, deltaMS);
        }

        // 5. Base Character update (lerp, sprites, torch)
        super.update(deltaMS);
    }
}
