import { useEffect, useRef, useState } from 'react';
import Icon from '../components/Icon.jsx';
import Sheet, { ConfirmSheet } from '../components/Sheet.jsx';
import { Badge, Empty, ErrorBox, Field, Hero, Skeleton, useToast } from '../components/ui.jsx';
import { errText, rpc } from '../lib/api.js';
import { deptName, useCatalog } from '../lib/catalog.js';
import { setHandoff } from '../lib/handoff.js';
import { fmtDateTime, toMs, useLoad } from '../lib/util.js';

export default function Students({ go }) {
  const cat = useCatalog();
  const [q, setQ] = useState('');
  const [dept, setDept] = useState('');
  const [res, setRes] = useState({ state: 'idle', data: [] });
  const [sel, setSel] = useState(null);
  const seq = useRef(0);

  // بحث تلقائي بعد توقف الكتابة
  useEffect(() => {
    const t = q.trim();
    const ok = /^\d+$/.test(t) ? t.length >= 4 : t.length >= 3;
    if (!ok) { setRes({ state: 'idle', data: [] }); return undefined; }
    const n = ++seq.current;
    setRes((r) => ({ ...r, state: 'loading' }));
    const h = setTimeout(() => {
      rpc('admin_students', { p_q: t, p_dept: dept ? Number(dept) : null }).then(
        (data) => n === seq.current && setRes({ state: 'ok', data: data || [] }),
        (e) => n === seq.current && setRes({ state: 'error', data: [], text: e.missing ? 'الدالة admin_students غير مثبّتة بعد.' : errText(e) })
      );
    }, 400);
    return () => clearTimeout(h);
  }, [q, dept]);

  return (
    <div className="page">
      <Hero title="الطلاب" sub="بحث وإدارة الأجهزة المرتبطة" />
      <section className="card form">
        <Field label="بحث" hint="اسم الطالب (3 أحرف فأكثر) أو الرقم الجامعي (4 أرقام فأكثر).">
          <input className="inp" value={q} onChange={(e) => setQ(e.target.value)} placeholder="الاسم أو الرقم الجامعي" inputMode="search" autoComplete="off" />
        </Field>
        <Field label="القسم (اختياري)">
          <select className="inp" value={dept} onChange={(e) => setDept(e.target.value)}>
            <option value="">كل الأقسام</option>
            {cat.list.map((f) => (
              <optgroup key={f.id} label={f.name}>{f.departments.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}</optgroup>
            ))}
          </select>
        </Field>
      </section>

      {res.state === 'idle' && <Empty icon="users" title="ابحث عن طالب">ستظهر هنا النتائج مع عدد أجهزته وآخر ظهور.</Empty>}
      {res.state === 'loading' && !res.data.length && <Skeleton rows={2} h={84} />}
      {res.state === 'error' && <ErrorBox text={res.text} />}
      {res.state === 'ok' && res.data.length === 0 && <Empty icon="users" title="لا نتائج">لا يوجد طالب بهذه المواصفات.</Empty>}
      {res.data.map((s) => (
        <button key={`${s.dept}:${s.uid}`} className="msg" onClick={() => setSel(s)}>
          <h3>{s.name}</h3>
          <div className="meta">
            <span><bdi dir="ltr">{s.uid}</bdi></span>
            <span>{deptName(cat.list, s.dept)}</span>
          </div>
          <div className="msg-top" style={{ justifyContent: 'flex-start', gap: 6, flexWrap: 'wrap' }}>
            <Badge cls={s.devices ? 't-ok' : 'gray'}><Icon name="phone" size={13} />{s.devices} جهاز</Badge>
            {s.push > 0 && <Badge cls="t-ex"><Icon name="bell" size={13} />{s.push} إشعار</Badge>}
            {s.last_seen && <Badge cls="gray">آخر ظهور <bdi>{fmtDateTime(toMs(s.last_seen))}</bdi></Badge>}
          </div>
        </button>
      ))}
      {res.data.length >= 30 && <p className="field-h">تظهر أول 30 نتيجة فقط، ضيّق البحث لنتائج أدق.</p>}

      <Detail s={sel} cat={cat.list} onClose={() => setSel(null)} go={go} onChanged={() => setQ((x) => x + ' ')} />
    </div>
  );
}

function Detail({ s, cat, onClose, go, onChanged }) {
  const toast = useToast();
  const dev = useLoad(() => (s ? rpc('admin_student_devices', { p_dept: s.dept, p_uid: s.uid }) : Promise.resolve([])), [s?.dept, s?.uid]);
  const [unbind, setUnbind] = useState(null);
  const [busy, setBusy] = useState(false);

  const doUnbind = async () => {
    setBusy(true);
    try {
      await rpc('admin_unbind', { p_device: unbind.id });
      toast('أُلغي ربط الجهاز.');
      setUnbind(null);
      dev.reload();
      onChanged();
    } catch (e) {
      toast(errText(e), 'err');
    } finally {
      setBusy(false);
    }
  };

  const message = () => {
    setHandoff(`${s.dept}:${s.uid}`);
    onClose();
    go('/messages');
  };

  return (
    <>
      <Sheet open={!!s} onClose={onClose} title={s?.name || ''} tall>
        {s && (
          <>
            <div className="sum">
              <div><span>الرقم الجامعي</span><b className="num" dir="ltr">{s.uid}</b></div>
              <div><span>القسم</span><b>{deptName(cat, s.dept)}</b></div>
            </div>
            <h2 style={{ fontSize: '1rem', fontWeight: 900 }}>الأجهزة المرتبطة</h2>
            {dev.loading && !dev.data && <Skeleton rows={1} h={72} />}
            {dev.error && !dev.data && <ErrorBox text={errText(dev.error)} onRetry={dev.reload} />}
            {dev.data?.length === 0 && <p className="field-h">لا توجد أجهزة مرتبطة بهذا الطالب.</p>}
            {(dev.data || []).map((d) => (
              <div className="card" key={d.id} style={{ display: 'grid', gap: 8 }}>
                <div className="sum" style={{ border: 0, padding: 0, background: 'none' }}>
                  <div><span>المعرّف</span><b className="num" dir="ltr">{d.short}…</b></div>
                  <div><span>الإصدار</span><b dir="ltr">{d.version}</b></div>
                  <div><span>أول ربط</span><b><bdi>{fmtDateTime(toMs(d.created_at))}</bdi></b></div>
                  <div><span>آخر ظهور</span><b><bdi>{fmtDateTime(toMs(d.last_seen))}</bdi></b></div>
                  <div><span>الإشعارات</span><b>{d.push ? 'مفعّلة' : 'غير مفعّلة'}</b></div>
                </div>
                <button className="ghost danger" onClick={() => setUnbind(d)}><Icon name="trash" size={20} />إلغاء ربط هذا الجهاز</button>
              </div>
            ))}
            <p className="field-h">إلغاء الربط يفيد إذا بدّل الطالب هاتفه أو ربط رقماً بالخطأ. سيحتاج للدخول من جديد في التطبيق.</p>
            <button className="primary" onClick={message}><Icon name="send" size={20} />إرسال رسالة لهذا الطالب</button>
          </>
        )}
      </Sheet>
      <ConfirmSheet open={!!unbind} title="إلغاء ربط الجهاز؟" confirmLabel="إلغاء الربط" danger busy={busy} onConfirm={doUnbind} onClose={() => setUnbind(null)}>
        سيُفصل هذا الجهاز عن الطالب وتُحذف تفعيلات إشعاراته. لا تُحذف أي علامات.
      </ConfirmSheet>
    </>
  );
}
