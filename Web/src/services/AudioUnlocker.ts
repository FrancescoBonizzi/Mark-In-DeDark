import { Howler } from 'howler';

// Altrimenti sui Browser non funziona l'audio
export const wireAudioUnlockOnce = () => {
    const unlock = async () => {
        try {
            await unlockHowler();
        } finally {
            window.removeEventListener('pointerdown', unlock as EventListener);
            window.removeEventListener('keydown', unlock as EventListener);
            window.removeEventListener('touchend', unlock as EventListener);
        }
    };

    window.addEventListener('pointerdown', unlock as EventListener, { once: true, passive: true });
    window.addEventListener('keydown',     unlock as EventListener, { once: true });
    window.addEventListener('touchend',    unlock as EventListener, { once: true, passive: true });
}

export const unlockHowler = async () => {
    const audioContext = Howler.ctx;

    if (audioContext && audioContext.state !== "running" && typeof audioContext.resume === "function") {
        await audioContext.resume();
    }

    if (Howler.usingWebAudio && audioContext) {
        const buffer = audioContext.createBuffer(1, 1, audioContext.sampleRate);
        const src = audioContext.createBufferSource();
        src.buffer = buffer;
        src.connect((Howler as any).masterGain || audioContext.destination);
        try { src.start(0); } catch {}
        src.disconnect();
    }

    Howler.mute(false);
}

let unlocked = false;

/** Una volta acceso resta acceso: dopo 30 secondi di silenzio Howler sospende il contesto, ma lo riapre da solo. */
export const isAudioUnlocked = (): boolean => {
    unlocked ||= Howler.ctx?.state === 'running';
    return unlocked;
}

/** Chiama `onUnlock` quando l'audio si accende. */
export const onAudioUnlock = (onUnlock: () => void): void => {
    Howler.volume(); // apre il contesto, se non c'è ancora
    if (Howler.ctx) Howler.ctx.onstatechange = () => { if (isAudioUnlocked()) onUnlock(); };
}
