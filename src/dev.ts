/**
 * Developer mode gates the GPS simulator. Normal users never see it.
 * Turn on with  ...?sim=1  (remembered on this device), off with  ...?sim=0,
 * or from Account > Developer options.
 */
const DEV_KEY = 'rt.dev';
const SIM_KEY = 'rt.useSim';

const get = (k: string): string | null => {
  try {
    return localStorage.getItem(k);
  } catch {
    return null;
  }
};
const set = (k: string, v: string | null) => {
  try {
    if (v === null) localStorage.removeItem(k);
    else localStorage.setItem(k, v);
  } catch {
    /* ignore */
  }
};

export function initDevFlag(): void {
  try {
    const q = new URLSearchParams(window.location.search).get('sim');
    if (q === '1') set(DEV_KEY, '1');
    if (q === '0') {
      set(DEV_KEY, null);
      set(SIM_KEY, null);
    }
  } catch {
    /* ignore */
  }
}

export const isDevMode = () => get(DEV_KEY) === '1';
export function setDevMode(on: boolean): void {
  set(DEV_KEY, on ? '1' : null);
  if (!on) set(SIM_KEY, null);
}
/** Simulator is used only when dev mode is on AND the toggle is switched on (off by default). */
export const simulatorPreferred = () => isDevMode() && get(SIM_KEY) === '1';
export const setSimulatorPreferred = (on: boolean) => set(SIM_KEY, on ? '1' : '0');
