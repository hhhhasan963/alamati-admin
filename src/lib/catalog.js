// الكليات والأقسام (للاستهداف). تُجلب من الدالة api (action=catalog) كما يفعل التطبيق، وتُحفظ نسخة محلية.
import { useEffect, useState } from 'react';
import { CATALOG_VER, DEMO, SUPABASE_KEY, SUPABASE_URL } from '../config.js';
import * as demo from './demo.js';

const KEY = 'alamati-admin.catalog.v1';

const norm = (rows) =>
  rows.map((f) => ({
    id: f.code,
    name: String(f.name || '').replace(/^كلية\s+/, ''),
    departments: (f.departments || []).map((d) => ({ id: d.id, name: d.name })),
  }));

let cache = null;
try {
  cache = JSON.parse(localStorage.getItem(KEY) || 'null');
} catch {}

let pending = null;
export function loadCatalog() {
  pending ??= (async () => {
    if (DEMO) return norm(demo.catalog());
    const res = await fetch(`${SUPABASE_URL}/functions/v1/api`, {
      method: 'POST',
      headers: { apikey: SUPABASE_KEY, 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'catalog', ver: CATALOG_VER }),
    });
    if (!res.ok) throw new Error('catalog ' + res.status);
    const rows = norm(await res.json());
    try {
      localStorage.setItem(KEY, JSON.stringify(rows));
    } catch {}
    return rows;
  })()
    .then((r) => (cache = r))
    .finally(() => {
      pending = null;
    });
  return pending;
}

// { list, status: 'loading' | 'ready' | 'error' }
export function useCatalog() {
  const [state, setState] = useState(cache?.length ? { list: cache, status: 'ready' } : { list: [], status: 'loading' });
  useEffect(() => {
    let dead = false;
    loadCatalog()
      .then((list) => !dead && setState({ list, status: 'ready' }))
      .catch(() => !dead && setState((s) => (s.list.length ? s : { list: [], status: 'error' })));
    return () => {
      dead = true;
    };
  }, []);
  return state;
}

export const deptName = (list, id) => {
  for (const f of list) {
    const d = f.departments.find((x) => x.id === id);
    if (d) return d.name;
  }
  return `قسم ${id}`;
};
