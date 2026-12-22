import { createContext, useContext, useEffect, useState, useCallback, useMemo } from 'react';
import { readStorage, writeStorage } from '../services/storageService';
import { TRANSLATIONS } from '../i18n/translations';

const LANG_KEY = 'bambino_language_v1';
const LanguageContext = createContext(null);

export function LanguageProvider({ children }) {
  const [lang, setLang] = useState(() => {
    const saved = readStorage(LANG_KEY, 'ar');
    return saved === 'en' ? 'en' : 'ar';
  });

  const isRTL = lang === 'ar';

  useEffect(() => {
    const root = document.documentElement;
    root.lang = lang;
    root.dir = isRTL ? 'rtl' : 'ltr';
    writeStorage(LANG_KEY, lang);
  }, [lang, isRTL]);

  const toggleLang = useCallback(() => {
    setLang((prev) => (prev === 'ar' ? 'en' : 'ar'));
  }, []);

  const t = useCallback(
    (path, fallback = '') => {
      const parts = path.split('.');
      let cur = TRANSLATIONS[lang];
      for (const p of parts) {
        if (cur && typeof cur === 'object' && p in cur) cur = cur[p];
        else return fallback || path;
      }
      return cur;
    },
    [lang]
  );

  // Helper to pick localized field from bilingual objects: { name, nameEn }
  const pickText = useCallback(
    (arValue, enValue) => {
      if (lang === 'en' && enValue) return enValue;
      return arValue || enValue || '';
    },
    [lang]
  );

  const value = useMemo(
    () => ({ lang, isRTL, setLang, toggleLang, t, pickText }),
    [lang, isRTL, toggleLang, t, pickText]
  );

  return <LanguageContext.Provider value={value}>{children}</LanguageContext.Provider>;
}

export function useLanguage() {
  const ctx = useContext(LanguageContext);
  if (!ctx) throw new Error('useLanguage must be used inside LanguageProvider');
  return ctx;
}
