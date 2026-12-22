import { menuLink, renderMenuScene } from '../ui/menuScene';
import router from './router';
import { LEVEL_FOLDERS } from '../generatedLevelManifest';

const GAMEOVER_KEY = 'mark-in-dedark-gameover';

interface GameOverPayload {
    folder: string;
    levelId: number;
    isWin: boolean;
    timeMs: number;
    candlesUsed: number;
}

function formatTime(ms: number): string {
    const sec = Math.floor(ms / 1000);
    const m = Math.floor(sec / 60).toString().padStart(2, '0');
    const s = (sec % 60).toString().padStart(2, '0');
    return `${m}:${s}`;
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
    const timeMs = payload?.timeMs ?? 0;
    const candlesUsed = payload?.candlesUsed ?? 0;

    const nextLevel = isWin
        ? LEVEL_FOLDERS.find(f => f.folder === folder)?.levels.find(l => l.id === levelId + 1)
        : undefined;
    const retry = menuLink(`/game/${folder}/${levelId}`, isWin ? 'Rigioca il livello' : 'Riprova');
    const next = nextLevel
        ? menuLink(`/game/${folder}/${nextLevel.id}`, `Avanti: ${nextLevel.name || `livello ${nextLevel.id}`}`)
        : '';

    renderMenuScene(container, {
        image: isWin ? 'discesa' : 'ombra',
        path: '/gameover',
        back: { path: '/', label: 'menu' },
        content: `
<h1 class="scena__titolo">${isWin ? 'Livello completato' : 'Game over'}</h1>
<p class="scena__dati">Tempo ${formatTime(timeMs)} · Candele usate ${candlesUsed}</p>
<nav class="scena__voci">
    ${next}
    ${retry}
    ${menuLink('/', 'Torna al menu')}
</nav>`,
    });
    router.updatePageLinks();
}
