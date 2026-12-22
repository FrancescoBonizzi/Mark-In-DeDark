// GENERATO AUTOMATICAMENTE — non modificare manualmente.
// Rigenera con: npx tsx Web/scripts/generate-level-manifest.ts

export interface LevelEntry {
    id: number;
    name: string;
}

export interface FolderManifest {
    folder: string;
    displayName: string;
    levels: readonly LevelEntry[];
}

export const LEVEL_FOLDERS: readonly FolderManifest[] = [
    { folder: "default", displayName: "Default", levels: [
      { id: 1, name: "Il giardino" },
      { id: 2, name: "Il cortile" },
      { id: 3, name: "La prima creatura" },
      { id: 4, name: "Gli automi" },
      { id: 5, name: "L'esca" },
      { id: 6, name: "I corridoi del rito" },
      { id: 7, name: "I soldati di polvere" },
      { id: 8, name: "La sorveglianza" },
      { id: 9, name: "La rabbia cieca" },
      { id: 10, name: "I guardiani rotti" },
      { id: 11, name: "Il senso di colpa" },
      { id: 12, name: "Fermo nel caos" },
      { id: 13, name: "La privazione" },
      { id: 14, name: "La fame di luce" },
      { id: 15, name: "Il cacciatore instancabile" },
      { id: 16, name: "Tutti in riga" },
      { id: 17, name: "Il Ventre del Padre" },
      { id: 18, name: "Il giardino vuoto" }
    ] as const },
    { folder: "demo", displayName: "Demo", levels: [
      { id: 1, name: "Il Giardino" },
      { id: 2, name: "Grotta di Pietra" },
      { id: 3, name: "Caverne del Buio" },
      { id: 4, name: "Antri Profondi" },
      { id: 5, name: "Il Tempio" },
      { id: 6, name: "Sale Oscure" },
      { id: 7, name: "Catacomba" },
      { id: 8, name: "Corridoi Erosi" },
      { id: 9, name: "Test goblin" },
      { id: 10, name: "Test ghost" }
    ] as const },
];
