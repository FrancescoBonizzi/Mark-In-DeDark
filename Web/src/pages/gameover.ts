import { mainMenuLink, menuLink, renderMenuScene } from '../ui/menuScene';
import { blockIfNoKeyboard } from '../services/DeviceGuard';
import { renderMenuPage } from './menu';
import router from './router';
import { CAMPAIGN_FOLDER } from '../assets/LevelLoader';
import { LEVELS } from '../generatedLevelManifest';

const GAMEOVER_KEY = 'mark-in-dedark-gameover';

interface GameOverPayload {
    folder: string;
    levelId: number;
    isWin: boolean;
}

/** Dopo l'ultimo livello della campagna: il gioco è finito. */
function renderEndingPage(container: HTMLElement, levelId: number): void {
    renderMenuScene(container, {
        image: 'fine',
        path: '/gameover',
        back: { path: '/', label: 'menu' },
        content: `
<h1 class="scena__titolo">Hai finito il gioco</h1>
<p class="scena__testo">Mark è uscito.<br>La sua candela è rimasta accesa.</p>
<nav class="scena__voci">
    ${menuLink('/', 'Torna al menu')}
    ${menuLink(`/game/${CAMPAIGN_FOLDER}/${levelId}`, 'Rigioca il livello')}
</nav>`,
    });
    router.updatePageLinks();
}

export function renderGameOverPage(container: HTMLElement) {
    if (blockIfNoKeyboard(container)) return;

    let payload: GameOverPayload | null = null;
    try {
        const raw = sessionStorage.getItem(GAMEOVER_KEY);
        if (raw) payload = JSON.parse(raw) as GameOverPayload;
    } catch { /* ignore */ }

    // Indirizzo aperto a mano o in una scheda nuova: non c'è nessuna partita finita di cui dire qualcosa.
    if (!payload) {
        renderMenuPage(container);
        return;
    }
    const { isWin, levelId, folder } = payload;

    const isCampaignWin = isWin && folder === CAMPAIGN_FOLDER;
    const nextLevel = isCampaignWin ? LEVELS.find(l => l.id === levelId + 1) : undefined;
    if (isCampaignWin && !nextLevel) {
        renderEndingPage(container, levelId);
        return;
    }
    const retry = menuLink(`/game/${folder}/${levelId}`, isWin ? 'Rigioca il livello' : 'Riprova');
    const next = nextLevel
        ? mainMenuLink(`/game/${folder}/${nextLevel.id}`, 'Avanti', nextLevel.name || `Livello ${nextLevel.id}`)
        : '';

    renderMenuScene(container, {
        image: isWin ? 'discesa' : 'ombra',
        path: '/gameover',
        back: { path: '/', label: 'menu' },
        content: `
<h1 class="scena__titolo">${isWin ? 'Livello completato' : 'Game over'}</h1>
<nav class="scena__voci">
    ${next}
    ${retry}
    ${menuLink('/', 'Torna al menu')}
</nav>`,
    });
    router.updatePageLinks();
}
