/**
 * LocalStorage wrapper with safe JSON serialization and QuotaExceededError handling.
 * Clearly isolated so a future backend API can replace it cleanly.
 */

export function readStorage(key, fallback) {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return fallback;
    const raw = window.localStorage.getItem(key);
    if (raw === null) return fallback;
    const parsed = JSON.parse(raw);
    if (Array.isArray(fallback) && !Array.isArray(parsed)) return fallback;
    if (typeof fallback === 'string' && typeof parsed !== 'string') return fallback;
    if (fallback && typeof fallback === 'object' && !Array.isArray(fallback) && (parsed === null || typeof parsed !== 'object' || Array.isArray(parsed))) return fallback;
    return parsed;
  } catch {
    return fallback;
  }
}

export function writeStorage(key, value) {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return false;
    window.localStorage.setItem(key, JSON.stringify(value));
    return true;
  } catch (err) {
    if (typeof console !== 'undefined' && console.warn) {
      console.warn(`[Bambino storage] Failed to persist "${key}"`, err?.name || err);
    }
    return false;
  }
}

export function removeStorage(key) {
  try {
    if (typeof window !== 'undefined' && window.localStorage) window.localStorage.removeItem(key);
  } catch {
    // ignore
  }
}
