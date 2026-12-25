import { createContext, createElement, useCallback, useContext, useEffect, useMemo, useState } from 'react';

const KEY = 'alamati-admin.settings.v1';
const DEFAULTS = { theme: 'auto', fs: '1' };
const FS = ['0.92', '1', '1.12'];

const read = () => {
  try {
    const s = JSON.parse(localStorage.getItem(KEY) || '{}');
    return { theme: ['auto', 'light', 'dark'].includes(s.theme) ? s.theme : 'auto', fs: FS.includes(s.fs) ? s.fs : '1' };
  } catch {
    return DEFAULTS;
  }
};

const Ctx = createContext(null);

function apply(s) {
  const dark = s.theme === 'dark' || (s.theme === 'auto' && window.matchMedia?.('(prefers-color-scheme: dark)').matches);
  const root = document.documentElement;
  root.dataset.theme = dark ? 'dark' : 'light';
  root.style.setProperty('--fs', s.fs);
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', dark ? '#0D1524' : '#F4F9FF');
}

export function SettingsProvider({ children }) {
  const [settings, set] = useState(read);
  useEffect(() => {
    apply(settings);
    try {
      localStorage.setItem(KEY, JSON.stringify({ theme: settings.theme === 'auto' ? undefined : settings.theme, fs: settings.fs }));
    } catch {}
    if (settings.theme !== 'auto') return undefined;
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const on = () => apply(settings);
    mq.addEventListener?.('change', on);
    return () => mq.removeEventListener?.('change', on);
  }, [settings]);
  const update = useCallback((patch) => set((s) => ({ ...s, ...patch })), []);
  const value = useMemo(() => ({ settings, update }), [settings, update]);
  return createElement(Ctx.Provider, { value }, children);
}

export const useSettings = () => useContext(Ctx);
export const FONT_SIZES = FS;
