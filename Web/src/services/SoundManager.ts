import {Howl, Howler} from 'howler';

class SoundManager {
    private sounds: Record<string, Howl> = {};

    constructor() {
        Howler.autoUnlock = true;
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
        for (const key in this.sounds) {
            this.sounds[key]?.stop();
        }
    }

    pauseAll(): void {
        for (const key in this.sounds) {
            this.sounds[key]?.pause();
        }
    }

    resumeAll(): void {
        for (const key in this.sounds) {
            const sound = this.sounds[key];
            if (sound && (sound as any)._sounds?.some((s: any) => s._paused)) {
                sound.play();
            }
        }
    }
}

export default SoundManager;
