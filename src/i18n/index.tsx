import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import type { StepKind } from '../types/workout';
import { STRINGS, type Lang, type StringKey } from './strings';

export type { Lang, StringKey };
export type TFn = (key: StringKey, params?: Record<string, string | number>) => string;

interface Ctx {
  lang: Lang;
  setLang: (l: Lang) => void;
  t: TFn;
  locale: string;
}

const STORAGE_KEY = 'rt.lang';

function initialLang(): Lang {
  try {
    const v = localStorage.getItem(STORAGE_KEY);
    if (v === 'he' || v === 'en') return v;
  } catch {
    /* ignore */
  }
  return 'he'; // Hebrew by default
}

const I18nContext = createContext<Ctx | null>(null);

export function I18nProvider({ children }: { children: ReactNode }) {
  const [lang, setLangState] = useState<Lang>(initialLang);

  useEffect(() => {
    document.documentElement.lang = lang;
    document.documentElement.dir = lang === 'he' ? 'rtl' : 'ltr';
  }, [lang]);

  const setLang = useCallback((l: Lang) => {
    setLangState(l);
    try {
      localStorage.setItem(STORAGE_KEY, l);
    } catch {
      /* ignore */
    }
  }, []);

  const t = useCallback<TFn>(
    (key, params) => {
      let s = STRINGS[lang][key] ?? key;
      if (params) for (const [k, v] of Object.entries(params)) s = s.replaceAll(`{${k}}`, String(v));
      return s;
    },
    [lang],
  );

  const value = useMemo(() => ({ lang, setLang, t, locale: lang === 'he' ? 'he-IL' : 'en-GB' }), [lang, setLang, t]);
  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

export function useI18n(): Ctx {
  const c = useContext(I18nContext);
  if (!c) throw new Error('useI18n must be used inside I18nProvider');
  return c;
}

const SEED_ENGLISH_NAMES: Record<string, string> = {
  'seed-1km-intervals': '1km Intervals',
  'seed-time-rest-intervals': 'Time-Rest Intervals',
  'seed-steady-volume': 'Steady Volume Run',
};

/** Starter plans show in the active language until the user renames them. */
export function displayPlanName(t: TFn, planId: string | undefined, name: string): string {
  if (planId && SEED_ENGLISH_NAMES[planId] === name) return t(`seed.${planId}` as StringKey);
  return name;
}

/** Localised label for an executed/planned step (stored labels are English data). */
export function stepName(
  t: TFn,
  s: { kind: StepKind; repNumber?: number; totalReps?: number },
): string {
  if (s.kind === 'steady') return t('stepName.steady');
  if (s.kind === 'work') {
    if (s.totalReps === undefined) return t('stepName.fast'); // custom step list
    if (s.totalReps <= 1) return t('stepName.run');
  }
  if (s.kind === 'rest' && s.repNumber === undefined) return t('stepName.restPlain');
  return t(`stepName.${s.kind}`, { n: s.repNumber ?? 1 });
}
