import { mainMenuLink, menuLink, renderMenuScene } from '../ui/menuScene';
import router from './router';
import { CAMPAIGN_FOLDER } from '../assets/LevelLoader';
import { LEVELS } from '../generatedLevelManifest';

const GAMEOVER_KEY = 'mark-in-dedark-gameover';

interface GameOverPayload {
    folder: string;
    levelId: number;
    isWin: boolean;
}

export function renderGameOverPage(container: HTMLElement) {
    let payload: GameOverPayload | null = null;
    try {
        const raw = sessionStorage.getItem(GAMEOVER_KEY);
        if (raw) payload = JSON.parse(raw) as GameOverPayload;
    } catch { /* ignore */ }

    const isWin = payload?.isWin ?? false;
    const levelId = payload?.levelId ?? 1;
    const folder = payload?.folder ?? '';

    const nextLevel = isWin && folder === CAMPAIGN_FOLDER
        ? LEVELS.find(l => l.id === levelId + 1)
        : undefined;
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
