import { useCallback, useState } from 'react';

const read = (key: string): string | null => {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
};
const write = (key: string, v: string) => {
  try {
    localStorage.setItem(key, v);
  } catch {
    /* ignore */
  }
};

export type MapMode = 'real' | 'simple';
export type Toggle = 'on' | 'off';

/** Tiny persisted setting hook (per device). */
export function useSetting<T extends string>(key: string, def: T): [T, (v: T) => void] {
  const [value, setValue] = useState<T>(() => (read(key) as T | null) ?? def);
  const set = useCallback(
    (v: T) => {
      write(key, v);
      setValue(v);
    },
    [key],
  );
  return [value, set];
}

export const MAP_MODE_KEY = 'rt.mapMode'; // 'real' (default) | 'simple' (no map tiles, works offline)
export const LIVE_MAP_KEY = 'rt.liveMap'; // 'on' (default) | 'off'; only used when the map mode is 'real'
export const LIVE_MAP_DEFAULT: Toggle = 'on';
