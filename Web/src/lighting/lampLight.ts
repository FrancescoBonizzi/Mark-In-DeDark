import type { MarkLight } from './MarkLight';

/** La luce delle lucine di un'ambientazione: i due colori fra cui respira e come si muove. */
interface LampLight {
    colors?: readonly [number, number];
    /** Il bagliore a terra (`MarkLight.glowTint`), bianco se manca. */
    glow?: number;
    /** Vedi i campi con lo stesso nome in MarkLight. */
    motion: Readonly<Partial<Pick<MarkLight, 'flicker' | 'sway' | 'spinMs'>>>;
}

/** Per numero dell'ambientazione. Una fiamma dietro il vetro trema poco, una scoperta di più. */
const LAMPS: Readonly<Record<number, LampLight>> = {
    1: { motion: { flicker: 0.14, sway: 6 } },
    3: { colors: [0xFFB872, 0xFFC684], glow: 0xD09A62, motion: { flicker: 0.12, sway: 5 } }, // la lampada a olio
    4: { colors: [0xFFB468, 0xFFC27C], glow: 0xE0A060, motion: { flicker: 0.16, sway: 7 } },
    5: { colors: [0xFF9C50, 0xFFB466], glow: 0xE88C4A, motion: { flicker: 0.28, sway: 14 } }, // il cesto di brace
    // La lanterna delle stelle: tre cicli dei suoi 16 fotogrammi, un terzo di giro l'uno.
    6: { colors: [0x8FA2FF, 0xBCC8FF], motion: { spinMs: 4800 } },
    7: { colors: [0xFFD9A0, 0xFFF0C8], motion: { flicker: 0.2, sway: 6 } }, // i mozziconi che ardono ancora
    8: { colors: [0xFFA868, 0xFFC890], motion: { flicker: 0.24, sway: 10 } }, // ambra: il rosso è del muro fragile
};
const DEFAULT_LAMP: LampLight = { motion: { flicker: 0.14, sway: 6 } };

/** I colori delle luci di un'ambientazione: `fire` dove sono fuochi. */
export function lampColors(ambientazioneId: number, fire: readonly [number, number]): readonly [number, number] {
    return LAMPS[ambientazioneId]?.colors ?? fire;
}

/** Fa muovere la luce come la lucina che la porta. */
export function setLampMotion(light: MarkLight, ambientazioneId: number): void {
    const { motion, glow } = LAMPS[ambientazioneId] ?? DEFAULT_LAMP;
    Object.assign(light, motion);
    if (glow !== undefined) light.glowTint = glow;
}

/** Come `setLampMotion`, per le luci del portone d'uscita: appese, le loro lanterne non girano e non proiettano stelle. */
export function setDoorLightMotion(light: MarkLight, ambientazioneId: number): void {
    const { motion, glow } = LAMPS[ambientazioneId] ?? DEFAULT_LAMP;
    if (glow !== undefined) light.glowTint = glow;
    Object.assign(light, motion.spinMs ? DEFAULT_LAMP.motion : motion);
}
