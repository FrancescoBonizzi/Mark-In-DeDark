import {CharacterActions} from "./CharacterActions.ts";

/** Azioni che valgono una volta per pressione, non a ogni fotogramma in cui il tasto resta giù. */
const ONE_SHOT_ACTIONS = new Set<CharacterActions>([
    CharacterActions.Candle,
    CharacterActions.DoorSwitch,
]);

/** Per `KeyboardEvent.key`; le lettere in minuscolo, così Maiusc e Bloc Maiusc non contano. */
const KEY_MAP: Record<string, CharacterActions> = {
    'ArrowUp': CharacterActions.Up,
    'ArrowDown': CharacterActions.Down,
    'ArrowLeft': CharacterActions.Left,
    'ArrowRight': CharacterActions.Right,
    'w': CharacterActions.Up,
    's': CharacterActions.Down,
    'a': CharacterActions.Left,
    'd': CharacterActions.Right,
    ' ': CharacterActions.Candle,
    'Control': CharacterActions.DoorSwitch,
};

const DIRECTION_TO_IDLE: Partial<Record<CharacterActions, CharacterActions>> = {
    [CharacterActions.Up]: CharacterActions.IdleUp,
    [CharacterActions.Down]: CharacterActions.IdleDown,
    [CharacterActions.Left]: CharacterActions.IdleLeft,
    [CharacterActions.Right]: CharacterActions.IdleRight,
};

function actionOf(e: KeyboardEvent): CharacterActions | undefined {
    return KEY_MAP[e.key.length === 1 ? e.key.toLowerCase() : e.key];
}

class Controller {
    private _lastDirection: CharacterActions = CharacterActions.Down;
    /**
     * I tasti giù, in ordine di pressione. La chiave è il tasto fisico (`code`): `key` cambia se Maiusc viene premuto o
     * lasciato nel frattempo, e il rilascio di «D» non toglierebbe la «d» premuta.
     */
    private readonly _pressed = new Map<string, CharacterActions>();
    /** Le azioni da una volta sola premute e non ancora lette. */
    private _pendingOneShots: CharacterActions[] = [];

    constructor() {
        window.addEventListener('keydown', this.onKeyDown);
        window.addEventListener('keyup', this.onKeyUp);
        window.addEventListener('blur', this.reset);
        document.addEventListener('visibilitychange', this.reset);
    }

    private onKeyDown = (e: KeyboardEvent) => {
        // Con Cmd giù macOS non manda il keyup degli altri tasti: resterebbero premuti per sempre.
        if (e.metaKey) return;
        const action = actionOf(e);
        if (action === undefined || this._pressed.has(e.code)) return;
        this._pressed.set(e.code, action);
        if (ONE_SHOT_ACTIONS.has(action)) this._pendingOneShots.push(action);
    };

    private onKeyUp = (e: KeyboardEvent) => {
        if (e.key === 'Meta') this.reset();
        else this._pressed.delete(e.code);
    };

    /** Dimentica candela e porta premute mentre il gioco non leggeva i tasti: scatterebbero tutte alla ripresa. */
    discardOneShots(): void {
        this._pendingOneShots = [];
    }

    private reset = () => {
        this._pressed.clear();
        this._pendingOneShots = [];
    };

    /**
     * L'azione di questo fotogramma. Candela e porta passano davanti alle direzioni, o camminando non si potrebbero
     * usare; fra le direzioni vale l'ultima premuta.
     */
    get currentAction(): CharacterActions {
        const oneShot = this._pendingOneShots.shift();
        if (oneShot !== undefined) return oneShot;

        let direction: CharacterActions | undefined;
        for (const action of this._pressed.values()) {
            if (!ONE_SHOT_ACTIONS.has(action)) direction = action;
        }
        if (direction !== undefined) {
            this._lastDirection = direction;
            return direction;
        }
        return DIRECTION_TO_IDLE[this._lastDirection] ?? CharacterActions.Idle;
    }

    dispose() {
        window.removeEventListener('keydown', this.onKeyDown);
        window.removeEventListener('keyup', this.onKeyUp);
        window.removeEventListener('blur', this.reset);
        document.removeEventListener('visibilitychange', this.reset);
    }
}

export default Controller;
