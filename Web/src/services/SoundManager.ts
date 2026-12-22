import {Howl, Howler} from 'howler';

class SoundManager {
    private sounds: Record<string, Howl> = {};
    /** I suoni messi in pausa da `pauseAll`: per Howler anche uno finito è «in pausa», e ripartirebbe da capo. */
    private pausedNames: string[] = [];

    constructor() {
        Howler.autoUnlock = true;
    }

    /**
     * Apre l'audio del browser, che altrimenti Howler apre al primo suono: circa 100 ms di blocco, quindi va fatto
     * durante il caricamento. Howler non ha un metodo apposta: lo apre la prima lettura del volume.
     */
    warmUp(): void {
        Howler.volume();
    }

    play(name: string, src: string, options?: { loop?: boolean; volume?: number }): void {
        if (!this.sounds[name]) {
            this.sounds[name] = new Howl({
                src: [src],
                loop: options?.loop ?? false,
                volume: options?.volume ?? 1,
                onloaderror: () => { delete this.sounds[name]; },
            });
        }
        if (this.sounds[name]?.playing()) return;
        this.sounds[name]?.play();
    }

    stop(name: string): void {
        this.sounds[name]?.stop();
    }

    stopAll(): void {
        this.pausedNames = [];
        for (const key in this.sounds) {
            this.sounds[key]?.stop();
        }
    }

    pauseAll(): void {
        for (const key in this.sounds) {
            // Pausa di gioco e scheda nascosta possono fermare tutto due volte: uno già fermo non riparte doppio.
            if (this.pausedNames.includes(key)) continue;
            const sound = this.sounds[key]!;
            // Uno ancora in caricamento non risulta in esecuzione, ma partirebbe appena pronto, a scheda nascosta.
            if (!sound.playing() && sound.state() !== 'loading') continue;
            sound.pause();
            this.pausedNames.push(key);
        }
    }

    resumeAll(): void {
        for (const key of this.pausedNames) this.sounds[key]?.play();
        this.pausedNames = [];
    }
}

export default SoundManager;
