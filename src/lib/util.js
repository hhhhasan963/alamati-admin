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
