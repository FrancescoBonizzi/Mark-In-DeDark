import { mainMenuLink, menuLink, renderMenuScene } from '../ui/menuScene';
import { blockIfNoKeyboard } from '../services/DeviceGuard';
import { readLastWin } from '../services/progress';
import { renderMenuPage } from './menu';
import router from './router';
import { CAMPAIGN_FOLDER } from '../assets/LevelLoader';
import { LEVELS } from '../generatedLevelManifest';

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

/** Mark è uscito da un livello. Quando muore non si passa di qui: si riprova dalla partita. */
export function renderGameOverPage(container: HTMLElement) {
    if (blockIfNoKeyboard(container)) return;

    const win = readLastWin();
    // Indirizzo aperto a mano o in una scheda nuova: non c'è nessuna partita finita di cui dire qualcosa.
    if (!win) {
        renderMenuPage(container);
        return;
    }
    const { levelId, folder } = win;

    const isCampaign = folder === CAMPAIGN_FOLDER;
    const nextLevel = isCampaign ? LEVELS.find(l => l.id === levelId + 1) : undefined;
    if (isCampaign && !nextLevel) {
        renderEndingPage(container, levelId);
        return;
    }

    renderMenuScene(container, {
        image: 'discesa',
        path: '/gameover',
        back: { path: '/', label: 'menu' },
        content: `
<h1 class="scena__titolo">Livello completato</h1>
<nav class="scena__voci">
    ${nextLevel ? mainMenuLink(`/game/${folder}/${nextLevel.id}`, 'Avanti', nextLevel.name) : ''}
    ${menuLink(`/game/${folder}/${levelId}`, 'Rigioca il livello')}
    ${menuLink('/', 'Torna al menu')}
</nav>`,
    });
    router.updatePageLinks();
}
