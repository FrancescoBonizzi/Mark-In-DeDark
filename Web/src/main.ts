import { initializeRouter } from './pages/router';
import { wireAudioUnlockOnce } from './services/AudioUnlocker';
import { SoundManagerInstance } from './services/SoundInstance';

SoundManagerInstance.loadUi();
initializeRouter();
wireAudioUnlockOnce();
