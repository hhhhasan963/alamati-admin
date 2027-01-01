import { useSyncExternalStore } from 'react';

// الأقسام المثبّتة في الشريط السفلي (تفضيل لهذا المتصفح فقط؛ لا يُحفظ على الخادم)
const KEY = 'alamati.pins';
export const MAX_PINS = 2;
const listeners = new Set();
let cache = null;

const read = () => {
  if (cache) return cache;
  try {
    const v = JSON.parse(localStorage.getItem(KEY) || '[]');
    cache = Array.isArray(v) ? v.filter((x) => typeof x === 'string').slice(0, MAX_PINS) : [];
  } catch { cache = []; }
  return cache;
};
const write = (v) => {
  cache = v;
  try { localStorage.setItem(KEY, JSON.stringify(v)); } catch { /* التخزين غير متاح: يبقى التفضيل للجلسة */ }
  listeners.forEach((f) => f());
};

export const togglePin = (path) => {
  const cur = read();
  if (cur.includes(path)) { write(cur.filter((p) => p !== path)); return true; }
  if (cur.length >= MAX_PINS) return false;
  write([...cur, path]);
  return true;
};

export const usePins = () =>
  useSyncExternalStore((f) => { listeners.add(f); return () => listeners.delete(f); }, read, read);
