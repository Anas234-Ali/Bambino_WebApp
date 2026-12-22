import { STORAGE_KEYS } from './constants.js';

export const BAMBINO_DATA_VERSION = '2';
export const BAMBINO_DATA_VERSION_KEY = 'bambino_data_version';
export const BAMBINO_LEGACY_BACKUP_KEY = 'bambino_legacy_backup';
export const BAMBINO_MIGRATION_NOTICE_KEY = 'bambino_migration_notice_v1';

const ARRAY_KEYS = new Set([
  STORAGE_KEYS.PRODUCTS, STORAGE_KEYS.CATEGORIES, STORAGE_KEYS.CART, STORAGE_KEYS.WISHLIST,
  STORAGE_KEYS.ORDERS, STORAGE_KEYS.MY_ORDER_IDS, STORAGE_KEYS.STATUSES, STORAGE_KEYS.CUSTOMERS,
  STORAGE_KEYS.NOTIFICATIONS, STORAGE_KEYS.REVIEWS, STORAGE_KEYS.COUPONS,
]);
const STRING_KEYS = new Set([STORAGE_KEYS.THEME, STORAGE_KEYS.SOUND, STORAGE_KEYS.APPLIED_COUPON]);

const APP_ONLY_KEYS = [
  ...Object.values(STORAGE_KEYS),
  'bambino_admin_sidebar_collapsed',
  'bambino_visit_state_v1',
  'bambino_clean_reset_done_v2',
  BAMBINO_DATA_VERSION_KEY,
  BAMBINO_MIGRATION_NOTICE_KEY,
];

/**
 * Non-destructive storage initialization. Existing valid values are preserved.
 * Malformed JSON is copied verbatim to a backup object before the bad key is
 * removed, so the app can start with its normal defaults without losing the
 * original bytes whenever LocalStorage has enough remaining space.
 */
export function initializeBambinoStorage() {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return { ok: false };
    const storage = window.localStorage;
    const rawVersion = storage.getItem(BAMBINO_DATA_VERSION_KEY);
    const backup = {};
    const malformedKeys = [];

    for (const key of Object.values(STORAGE_KEYS)) {
      const raw = storage.getItem(key);
      if (raw == null) continue;
      try {
        const parsed = JSON.parse(raw);
        const invalidArray = ARRAY_KEYS.has(key) && !Array.isArray(parsed);
        const invalidString = STRING_KEYS.has(key) && typeof parsed !== 'string' && typeof parsed !== 'boolean';
        const invalidObject = key === STORAGE_KEYS.STORE_SETTINGS && (!parsed || typeof parsed !== 'object' || Array.isArray(parsed));
        const invalidSession = key === STORAGE_KEYS.ADMIN_SESSION && parsed !== null && (typeof parsed !== 'object' || Array.isArray(parsed));
        if (invalidArray || invalidString || invalidObject || invalidSession) throw new Error('Invalid Bambino storage shape');
      } catch {
        backup[key] = raw;
        malformedKeys.push(key);
      }
    }

    if (malformedKeys.length) {
      try {
        const existingBackup = storage.getItem(BAMBINO_LEGACY_BACKUP_KEY);
        const previous = existingBackup ? JSON.parse(existingBackup) : {};
        storage.setItem(BAMBINO_LEGACY_BACKUP_KEY, JSON.stringify({
          ...previous,
          backedUpAt: new Date().toISOString(),
          rawValues: { ...(previous.rawValues || {}), ...backup },
        }));
        malformedKeys.forEach((key) => storage.removeItem(key));
        storage.setItem(BAMBINO_MIGRATION_NOTICE_KEY, JSON.stringify({
          type: 'malformed-data-backed-up',
          keys: malformedKeys,
          at: new Date().toISOString(),
        }));
      } catch {
        // If backup cannot be written (often quota), leave the original keys untouched.
        try {
          storage.setItem(BAMBINO_MIGRATION_NOTICE_KEY, JSON.stringify({
            type: 'backup-failed',
            keys: malformedKeys,
            at: new Date().toISOString(),
          }));
        } catch { /* Storage may be completely unavailable. */ }
      }
    }

    // Current data model uses the same JSON shapes as previous releases. A
    // version bump is therefore a preserving migration, not a destructive reset.
    if (rawVersion !== BAMBINO_DATA_VERSION) {
      storage.setItem(BAMBINO_DATA_VERSION_KEY, BAMBINO_DATA_VERSION);
    }
    return { ok: true, migrated: rawVersion !== BAMBINO_DATA_VERSION, malformedKeys };
  } catch {
    return { ok: false };
  }
}

/** Remove only keys owned by Bambino. The legacy backup is intentionally kept. */
export function clearBambinoLocalData() {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return false;
    APP_ONLY_KEYS.forEach((key) => window.localStorage.removeItem(key));
    window.localStorage.setItem(BAMBINO_DATA_VERSION_KEY, BAMBINO_DATA_VERSION);
    return true;
  } catch {
    return false;
  }
}

export function exportBambinoLocalBackup() {
  try {
    const values = {};
    APP_ONLY_KEYS.forEach((key) => {
      const value = window.localStorage.getItem(key);
      if (value !== null) values[key] = value;
    });
    return {
      app: 'Bambino Baby Stroller',
      exportedAt: new Date().toISOString(),
      dataVersion: window.localStorage.getItem(BAMBINO_DATA_VERSION_KEY) || null,
      legacyBackup: window.localStorage.getItem(BAMBINO_LEGACY_BACKUP_KEY) || null,
      values,
    };
  } catch {
    return null;
  }
}
