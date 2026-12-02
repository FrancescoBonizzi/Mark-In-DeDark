import {
    EditorAction,
    GROUND_ENTRIES,
    WALL_ENTRIES,
    OBJECT_ENTRIES,
    ENEMY_ENTRIES,
} from './editorTypes';
import type { EditorState } from './editorState';
import type { AmbientazioneAvailability } from './ambientazioneCatalog';
import { renderAmbientazionePreview } from './ambientazioneCatalog';

export interface SidebarCallbacks {
    onGroundSelected: (value: number) => void;
    onWallSelected: (value: number) => void;
    onObjectSelected: (value: number) => void;
    onActionChanged: (action: EditorAction) => void;
}

export interface SidebarOptions {
    assetsRoot: string;
    initialAmbientazioneId: number;
}

/**
 * Crea la sidebar con 4 tab: Terreno, Muri, Oggetti, Nemici.
 * Ritorna elemento DOM, updateSingletonButtons, switchToTab.
 */
export function createSidebar(
    state: EditorState,
    callbacks: SidebarCallbacks,
    options: SidebarOptions
): {
    element: HTMLElement;
    updateSingletonButtons: (s: EditorState) => void;
    switchToTab: (tabId: string) => void;
    updateAmbientazioneFilter: (avail: AmbientazioneAvailability) => void;
    updatePreview: (ambientazioneId: number) => void;
} {
    const sidebar = document.createElement('aside');
    sidebar.className = 'editor-sidebar';

    // --- Preview striscia texture dell'ambientazione ---
    const previewStrip = document.createElement('div');
    previewStrip.className = 'ambientazione-preview-strip';

    const previewLabel = document.createElement('div');
    previewLabel.className = 'ambientazione-preview-label';
    previewLabel.textContent = `Ambientazione ${options.initialAmbientazioneId}`;

    const previewCells = document.createElement('div');
    previewCells.className = 'ambientazione-preview-cells';

    previewStrip.appendChild(previewLabel);
    previewStrip.appendChild(previewCells);
    sidebar.appendChild(previewStrip);

    renderAmbientazionePreview(options.initialAmbientazioneId, previewCells, options.assetsRoot);

    // --- Tab header ---
    const tabsBar = document.createElement('div');
    tabsBar.className = 'editor-tabs';

    const tabDefs = [
        { id: 'ground', label: 'Terra',   action: EditorAction.Ground },
        { id: 'wall',   label: 'Muri',    action: EditorAction.Wall   },
        { id: 'obj',    label: 'Oggetti', action: EditorAction.Object },
        { id: 'enemy',  label: 'Nemici',  action: EditorAction.Enemy  },
    ];

    const tabBtns: HTMLButtonElement[] = [];
    const tabPanels: HTMLElement[] = [];

    tabDefs.forEach((def, idx) => {
        const btn = document.createElement('button');
        btn.className = 'editor-tab-btn' + (idx === 0 ? ' active' : '');
        btn.textContent = def.label;
        btn.dataset['tab'] = def.id;
        tabsBar.appendChild(btn);
        tabBtns.push(btn);
    });

    sidebar.appendChild(tabsBar);

    // --- Pannello Terreno ---
    const groundPanel = document.createElement('div');
    groundPanel.className = 'editor-tab-panel active';
    groundPanel.dataset['panel'] = 'ground';

    GROUND_ENTRIES.forEach(entry => {
        const { radio, label } = makeToolRadio(
            'editor-tool-ground',
            String(entry.value),
            entry.label,
            entry.color,
            entry.value === state.selectedGround
        );
        radio.addEventListener('change', () => {
            if (radio.checked) {
                callbacks.onGroundSelected(entry.value);
            }
        });
        groundPanel.appendChild(radio);
        groundPanel.appendChild(label);
    });

    tabPanels.push(groundPanel);
    sidebar.appendChild(groundPanel);

    // --- Pannello Muri ---
    const wallPanel = document.createElement('div');
    wallPanel.className = 'editor-tab-panel';
    wallPanel.dataset['panel'] = 'wall';

    WALL_ENTRIES.forEach(entry => {
        const { radio, label } = makeToolRadio(
            'editor-tool-wall',
            String(entry.value),
            `${entry.code || '—'} ${entry.label}`,
            entry.color,
            entry.value === state.selectedWall
        );
        radio.addEventListener('change', () => {
            if (radio.checked) {
                callbacks.onWallSelected(entry.value);
            }
        });
        wallPanel.appendChild(radio);
        wallPanel.appendChild(label);
    });

    tabPanels.push(wallPanel);
    sidebar.appendChild(wallPanel);

    // --- Pannello Oggetti ---
    const objPanel = document.createElement('div');
    objPanel.className = 'editor-tab-panel';
    objPanel.dataset['panel'] = 'obj';

    OBJECT_ENTRIES.forEach(entry => {
        const isSelected = entry.value === state.selectedObject &&
            state.currentAction !== EditorAction.Enemy &&
            state.currentAction !== EditorAction.Wall;
        const { radio, label } = makeToolRadio(
            'editor-tool-obj',
            String(entry.value),
            `${entry.emoji} ${entry.label}`,
            '#333',
            isSelected
        );
        radio.id = `obj-radio-${entry.value}`;
        label.htmlFor = radio.id;
        radio.addEventListener('change', () => {
            if (radio.checked) {
                callbacks.onObjectSelected(entry.value);
            }
        });
        objPanel.appendChild(radio);
        objPanel.appendChild(label);
    });

    tabPanels.push(objPanel);
    sidebar.appendChild(objPanel);

    // --- Pannello Nemici ---
    const enemyPanel = document.createElement('div');
    enemyPanel.className = 'editor-tab-panel';
    enemyPanel.dataset['panel'] = 'enemy';

    // Selettore gruppo waypoint
    const groupControl = document.createElement('div');
    groupControl.className = 'waypoint-group-control';

    const groupLabel = document.createElement('span');
    groupLabel.textContent = 'Gruppo waypoint: ';

    const groupDisplay = document.createElement('strong');
    groupDisplay.className = 'waypoint-group-display';
    groupDisplay.textContent = String(state.currentWaypointGroup);

    const btnMinus = document.createElement('button');
    btnMinus.textContent = '−';
    btnMinus.className = 'waypoint-btn';
    btnMinus.title = 'Gruppo precedente';
    btnMinus.addEventListener('click', () => {
        if (state.currentWaypointGroup > 1) {
            state.currentWaypointGroup--;
            groupDisplay.textContent = String(state.currentWaypointGroup);
        }
    });

    const btnPlus = document.createElement('button');
    btnPlus.textContent = '+';
    btnPlus.className = 'waypoint-btn';
    btnPlus.title = 'Nuovo gruppo';
    btnPlus.addEventListener('click', () => {
        state.currentWaypointGroup++;
        groupDisplay.textContent = String(state.currentWaypointGroup);
    });

    groupControl.appendChild(groupLabel);
    groupControl.appendChild(btnMinus);
    groupControl.appendChild(groupDisplay);
    groupControl.appendChild(btnPlus);

    const groupHelp = document.createElement('div');
    groupHelp.className = 'waypoint-group-help';
    groupHelp.textContent = 'Il waypoint viene auto-generato al click. Modifica nel prompt se necessario.';


    enemyPanel.appendChild(groupControl);
    enemyPanel.appendChild(groupHelp);

    ENEMY_ENTRIES.forEach(entry => {
        const isSelected = entry.value === state.selectedObject &&
            state.currentAction === EditorAction.Enemy;
        const { radio, label } = makeToolRadio(
            'editor-tool-obj', // stesso gruppo degli oggetti → mutuamente esclusivi
            String(entry.value),
            `${entry.emoji} ${entry.label}`,
            '#333',
            isSelected
        );
        radio.id = `obj-radio-${entry.value}`;
        label.htmlFor = radio.id;
        radio.addEventListener('change', () => {
            if (radio.checked) {
                callbacks.onObjectSelected(entry.value);
            }
        });
        enemyPanel.appendChild(radio);
        enemyPanel.appendChild(label);
    });

    tabPanels.push(enemyPanel);
    sidebar.appendChild(enemyPanel);

    // --- Tab switching ---
    function switchToTab(tabId: string): void {
        const idx = tabDefs.findIndex(d => d.id === tabId);
        if (idx < 0) return;
        tabBtns.forEach(b => b.classList.remove('active'));
        tabPanels.forEach(p => p.classList.remove('active'));
        tabBtns[idx]!.classList.add('active');
        tabPanels[idx]!.classList.add('active');
        // Aggiorna gruppo display quando si passa alla tab nemici
        if (tabId === 'enemy') {
            groupDisplay.textContent = String(state.currentWaypointGroup);
        }
    }

    tabBtns.forEach((btn, idx) => {
        btn.addEventListener('click', () => {
            switchToTab(tabDefs[idx]!.id);
            callbacks.onActionChanged(tabDefs[idx]!.action);
        });
    });

    // Oggetti che l'ambientazione del livello non ha: restano bloccati anche quando cambiano i singoli già piazzati.
    let missingObjects: ReadonlySet<number> = new Set();
    let lastState: EditorState | null = null;

    // --- updateSingletonButtons ---
    function updateSingletonButtons(s: EditorState): void {
        lastState = s;
        const allEntries = [...OBJECT_ENTRIES, ...ENEMY_ENTRIES];
        allEntries.forEach(entry => {
            const radio = sidebar.querySelector<HTMLInputElement>(`#obj-radio-${entry.value}`);
            if (!radio) return;
            const manca = missingObjects.has(entry.value);
            radio.disabled = s.singletonPlaced.has(entry.value) || manca;
            const label = radio.nextElementSibling as HTMLElement | null;
            if (label) {
                label.classList.toggle('tool-missing', manca);
                label.title = manca ? 'Questa ambientazione non ha ancora questo oggetto: va disegnato prima di usarlo.' : '';
            }
        });
    }

    // --- updateAmbientazioneFilter: blocca i pezzi che l'ambientazione non ha e dice com'è disegnato ogni muro speciale ---
    function updateAmbientazioneFilter(avail: AmbientazioneAvailability): void {
        // Se il pezzo scelto non c'è nell'ambientazione nuova, si passa al pezzo normale del gruppo (pavimento, muro), o al
        // primo che c'è: togliere solo la spunta lasciava l'editor a dipingere il pezzo bloccato.
        const scegliAltro = (name: string) => {
            const altro =
                sidebar.querySelector<HTMLInputElement>(`input[name="${name}"][value="1"]:not(:disabled)`) ??
                sidebar.querySelector<HTMLInputElement>(`input[name="${name}"]:not(:disabled)`);
            if (!altro) return;
            altro.checked = true;
            altro.dispatchEvent(new Event('change'));
        };
        const blocca = (name: string, missing: ReadonlySet<number>) => {
            let tolto = false;
            sidebar.querySelectorAll<HTMLInputElement>(`input[name="${name}"]`).forEach(radio => {
                const manca = missing.has(Number(radio.value));
                radio.disabled = manca;
                const label = radio.nextElementSibling as HTMLElement | null;
                if (label) {
                    label.classList.toggle('tool-missing', manca);
                    label.title = manca ? 'Questa ambientazione non ha ancora questo pezzo: va disegnato prima di usarlo.' : '';
                }
                if (manca && radio.checked) {
                    radio.checked = false;
                    tolto = true;
                }
            });
            if (tolto) scegliAltro(name);
        };
        blocca('editor-tool-ground', avail.missingGrounds);
        blocca('editor-tool-wall', avail.missingWalls);
        missingObjects = avail.missingObjects;
        const oggettoScelto = sidebar.querySelector<HTMLInputElement>('input[name="editor-tool-obj"]:checked');
        const oggettoTolto = !!oggettoScelto && missingObjects.has(Number(oggettoScelto.value));
        if (oggettoTolto) oggettoScelto!.checked = false;
        if (lastState) updateSingletonButtons(lastState);
        else sidebar.querySelectorAll<HTMLInputElement>('input[id^="obj-radio-"]').forEach(radio => {
            radio.disabled = missingObjects.has(Number(radio.id.replace('obj-radio-', '')));
        });
        if (oggettoTolto) scegliAltro('editor-tool-obj');
        avail.specialWalls.forEach((kind, value) => {
            const radio = sidebar.querySelector<HTMLInputElement>(
                `input[name="editor-tool-wall"][value="${value}"]`
            );
            const label = radio?.nextElementSibling as HTMLElement | null;
            if (!label) return;
            let note = label.querySelector<HTMLElement>('.tool-note');
            if (!note) {
                note = document.createElement('span');
                note.className = 'tool-note';
                label.appendChild(note);
            }
            note.textContent = kind === 'appoggiato' ? ' (appoggiato)' : '';
        });
    }

    function updatePreview(ambientazioneId: number): void {
        previewLabel.textContent = `Ambientazione ${ambientazioneId}`;
        renderAmbientazionePreview(ambientazioneId, previewCells, options.assetsRoot);
    }

    return { element: sidebar, updateSingletonButtons, switchToTab, updateAmbientazioneFilter, updatePreview };
}

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function makeToolRadio(
    groupName: string,
    value: string,
    labelText: string,
    bgColor: string,
    checked: boolean
): { radio: HTMLInputElement; label: HTMLLabelElement } {
    const id = `${groupName}-${value}`;

    const radio = document.createElement('input');
    radio.type = 'radio';
    radio.name = groupName;
    radio.value = value;
    radio.id = id;
    radio.checked = checked;
    radio.className = 'tool-radio';

    const label = document.createElement('label');
    label.htmlFor = id;
    label.className = 'tool-label';
    label.style.backgroundColor = bgColor;

    const swatch = document.createElement('span');
    swatch.className = 'tool-color-swatch';
    swatch.style.backgroundColor = bgColor;

    label.appendChild(swatch);
    label.appendChild(document.createTextNode(labelText));

    return { radio, label };
}
