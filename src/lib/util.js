import { useCallback, useEffect, useRef, useState } from 'react';
import { errText } from './api.js';

// أنواع الرسائل (تطابق التصنيفات في ملف تعليمات الإشعارات)
export const TYPES = {
  announcement: { label: 'إعلان', cls: 't-vg' },
  exam: { label: 'امتحانات', cls: 't-ok' },
  update: { label: 'تحديث', cls: 't-ex' },
};

const dtf = new Intl.DateTimeFormat('ar-u-nu-latn', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });
const df = new Intl.DateTimeFormat('ar-u-nu-latn', { day: 'numeric', month: 'short', year: 'numeric' });
export const fmtDateTime = (t) => (t ? dtf.format(new Date(t)) : '—');
export const fmtDate = (t) => (t ? df.format(new Date(t)) : '—');
export const fmtNum = (n) => (typeof n === 'number' && Number.isFinite(n) ? n.toLocaleString('en-US') : '—');

// تحويل التاريخ القادم من الخادم (نص ISO أو رقم) إلى milliseconds
export const toMs = (v) => (v == null ? null : typeof v === 'number' ? v : Date.parse(v));

export const YEARS = ['الأولى', 'الثانية', 'الثالثة', 'الرابعة', 'الخامسة', 'السادسة'];

// تحميل بيانات مع حالة {data, error, loading, reload}
export function useLoad(fn, deps = []) {
  const [state, setState] = useState({ data: null, error: null, loading: true });
  const fnRef = useRef(fn);
  fnRef.current = fn;
  const seq = useRef(0);
  const reload = useCallback(() => {
    const n = ++seq.current;
    setState((s) => ({ ...s, loading: true, error: null }));
    fnRef.current().then(
      (data) => n === seq.current && setState({ data, error: null, loading: false }),
      (e) => n === seq.current && setState((s) => ({ data: s.data, error: e, loading: false, text: errText(e) }))
    );
  }, []);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(reload, deps);
  return { ...state, reload };
}

// تصدير CSV (BOM ليفتح العربي صحيحاً في Excel). داخل تغليف أندرويد لا تعمل روابط التنزيل، فنستعمل المشاركة.
export async function saveCsv(name, header, rows) {
  const esc = (v) => {
    let t = v == null ? '' : String(v);
    if (/^[=+\-@\t\r]/.test(t)) t = "'" + t; // يمنع تفسير الخلية كمعادلة
    return /[",\n\r]/.test(t) ? '"' + t.replace(/"/g, '""') + '"' : t;
  };
  const text = '\ufeff' + [header, ...rows].map((r) => r.map(esc).join(',')).join('\r\n');
  const file = new File([text], name, { type: 'text/csv' });
  if (window.Capacitor?.isNativePlatform?.() && navigator.canShare?.({ files: [file] })) {
    await navigator.share({ files: [file], title: name });
    return;
  }
  const a = document.createElement('a');
  a.href = URL.createObjectURL(file);
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 4000);
}
