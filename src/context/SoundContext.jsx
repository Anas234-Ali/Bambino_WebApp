import { createContext, useContext, useEffect, useState, useCallback } from 'react';
import { STORAGE_KEYS } from '../utils/constants';
import { readStorage, writeStorage } from '../services/storageService';
import { playSound as triggerWebAudio } from '../utils/sound';

const SoundContext = createContext(null);

/**
 * Sound effects are OFF by default (accessibility & courtesy rule).
 * Preference persists locally in LocalStorage.
 */
export function SoundProvider({ children }) {
  const [soundEnabled, setSoundEnabled] = useState(() => readStorage(STORAGE_KEYS.SOUND, false));

  useEffect(() => {
    writeStorage(STORAGE_KEYS.SOUND, soundEnabled);
  }, [soundEnabled]);

  const toggleSound = useCallback(() => {
    setSoundEnabled((prev) => !prev);
  }, []);

  const playSound = useCallback(
    (type, forcePreview = false) => {
      const reducedMotion =
        typeof window !== 'undefined' &&
        window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
      if (reducedMotion && !forcePreview) return;
      if (soundEnabled || forcePreview) {
        triggerWebAudio(type);
      }
    },
    [soundEnabled]
  );

  return (
    <SoundContext.Provider value={{ soundEnabled, setSoundEnabled, toggleSound, playSound }}>
      {children}
    </SoundContext.Provider>
  );
}

export function useSound() {
  const ctx = useContext(SoundContext);
  if (!ctx) throw new Error('useSound must be used inside SoundProvider');
  return ctx;
}
