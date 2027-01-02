import { useRole } from '../lib/role.js';
import { useEffect, useRef, useState } from 'react';
import Icon from '../components/Icon.jsx';
import Sheet, { ConfirmSheet } from '../components/Sheet.jsx';
import { Badge, Empty, ErrorBox, Field, Hero, Seg, Skeleton, Switch, useToast } from '../components/ui.jsx';
import { errText, rpc } from '../lib/api.js';
import { deptName, useCatalog } from '../lib/catalog.js';
import { setHandoff } from '../lib/handoff.js';
import { fmtDateTime, toMs, useLoad } from '../lib/util.js';

const VIA = { device: 'عبر رقم الجهاز', email: 'عبر البريد' };

export default function Students({ go }) {
  const cat = useCatalog();
  const [q, setQ] = useState('');
  const [dept, setDept] = useState('');
  const [res, setRes] = useState({ state: 'idle', data: [] });
  const [sel, setSel] = useState(null);
  const seq = useRef(0);
  // «الطلاب»: كل الطلاب بالبحث. «المستخدمون»: من ربط جهازاً بالتطبيق فقط.
  const [mode, setMode] = useState('all');
  const [showAll, setShowAll] = useState(false);
  const [users, setUsers] = useState({ state: 'loading', items: [], total: 0 });
  const useq = useRef(0);
  const loadUsers = (append = false) => {
    const n = ++useq.current;
    const limit = showAll ? 100 : 30;
    const offset = append ? users.items.length : 0;
    setUsers((u) => ({ ...u, state: 'loading', items: append ? u.items : [] }));
    rpc('admin_app_users', { p_q: q.trim() || null, p_dept: dept ? Number(dept) : null, p_limit: limit, p_offset: offset }).then(
      (r) => n === useq.current && setUsers((u) => ({ state: 'ok', total: r?.total ?? 0, items: append ? [...u.items, ...(r?.items || [])] : r?.items || [] })),
      (e) => n === useq.current && setUsers({ state: 'error', items: [], total: 0, text: e.missing ? 'الدالة admin_app_users غير مثبّتة بعد.' : errText(e) })
    );
  };
  useEffect(() => {
    if (mode !== 'users') return undefined;
    const h = setTimeout(() => loadUsers(false), q.trim() ? 400 : 0);
    return () => clearTimeout(h);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode, q, dept, showAll]);

  // بحث تلقائي بعد توقف الكتابة
  useEffect(() => {
    if (mode !== 'all') return undefined;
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
  }, [q, dept, mode]);

  const card = (s) => (
    <button key={`${s.dept}:${s.uid}`} className="msg" onClick={() => setSel(s)}>
      <h3>{s.name}</h3>
      <div className="meta">
        <span><bdi dir="ltr">{s.uid}</bdi></span>
        <span>{deptName(cat.list, s.dept)}</span>
        {VIA[s.via] && <span>{VIA[s.via]}</span>}
      </div>
      <div className="msg-top" style={{ justifyContent: 'flex-start', gap: 6, flexWrap: 'wrap' }}>
        <Badge cls={s.devices ? 't-ok' : 'gray'}><Icon name="phone" size={13} />{s.devices} جهاز</Badge>
        {s.banned && <Badge cls="t-fail"><Icon name="trash" size={13} />محظور</Badge>}
        {s.push > 0 && <Badge cls="t-ex"><Icon name="bell" size={13} />{s.push} إشعار</Badge>}
        {s.last_seen && <Badge cls="gray">آخر ظهور <bdi>{fmtDateTime(toMs(s.last_seen))}</bdi></Badge>}
      </div>
    </button>
  );

  const usersMode = mode === 'users';
  const list = usersMode ? users.items : res.data;

  return (
    <div className="page">
      <Hero title="الطلاب" sub="الطلاب ومستخدمو التطبيق" />
      <Seg label="العرض" value={mode} onChange={(m) => { setMode(m); setShowAll(false); }} options={[['all', 'الطلاب'], ['users', 'المستخدمون']]} />
      <section className="card form">
        <Field label="بحث" hint="الاسم، أو الرقم الجامعي، أو بريد حساب الطالب، أو رقم الجهاز (المعرّف الظاهر في اللوحة أو المعرّف الكامل).">
          <input className="inp" value={q} onChange={(e) => setQ(e.target.value)} placeholder="اسم / رقم جامعي / بريد / رقم جهاز" inputMode="search" autoComplete="off" />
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

      {usersMode && users.state === 'error' && <ErrorBox text={users.text} />}
      {usersMode && users.state === 'loading' && !users.items.length && <Skeleton rows={2} h={84} />}
      {usersMode && users.state === 'ok' && (
        <p className="field-h">{showAll ? `كل المستخدمين: ${users.total}` : `آخر المستخدمين نشاطاً (${Math.min(users.items.length, users.total)} من ${users.total})`}</p>
      )}
      {usersMode && users.state === 'ok' && users.items.length === 0 && <Empty icon="users" title="لا مستخدمون">لا يوجد مستخدم مطابق.</Empty>}
      {!usersMode && res.state === 'idle' && <Empty icon="users" title="ابحث عن طالب">ستظهر هنا النتائج مع عدد أجهزته وآخر ظهور.</Empty>}
      {!usersMode && res.state === 'loading' && !res.data.length && <Skeleton rows={2} h={84} />}
      {!usersMode && res.state === 'error' && <ErrorBox text={res.text} />}
      {!usersMode && res.state === 'ok' && res.data.length === 0 && <Empty icon="users" title="لا نتائج">لا يوجد طالب بهذه المواصفات.</Empty>}
      {list.map(card)}
      {!usersMode && res.data.length >= 30 && <p className="field-h">تظهر أول 30 نتيجة فقط، ضيّق البحث لنتائج أدق.</p>}
      {usersMode && users.state === 'ok' && !showAll && users.total > users.items.length && (
        <button className="ghost" onClick={() => setShowAll(true)}>عرض الكل ({users.total})</button>
      )}
      {usersMode && users.state === 'ok' && showAll && users.total > users.items.length && (
        <button className="ghost" onClick={() => loadUsers(true)}>تحميل المزيد</button>
      )}

      <Detail s={sel} cat={cat.list} onClose={() => setSel(null)} go={go} onChanged={() => { setQ((x) => x + ' '); if (mode === 'users') loadUsers(false); }} onMoved={(n) => setSel((o) => ({ ...o, ...n }))} />
    </div>
  );
}

function Detail({ s, cat, onClose, go, onChanged, onMoved }) {
  const toast = useToast();
  const dev = useLoad(() => (s ? rpc('admin_student_devices', { p_dept: s.dept, p_uid: s.uid }) : Promise.resolve([])), [s?.dept, s?.uid]);
  const info = useLoad(() => (s ? rpc('admin_student_get', { p_dept: s.dept, p_uid: s.uid }) : Promise.resolve(null)), [s?.dept, s?.uid]);
  const [unbind, setUnbind] = useState(null);
  const [busy, setBusy] = useState(false);
  const { isOwner, canMessage } = useRole();
  const [editStu, setEditStu] = useState(false);
  const [editMark, setEditMark] = useState(null);
  const [ban, setBan] = useState(false);
  const [testMark, setTestMark] = useState(false);
  const [diag, setDiag] = useState(false);
  const [reset, setReset] = useState(false);
  const i = info.data;

  const run = async (fn, ok, after) => {
    setBusy(true);
    try {
      const r = await fn();
      if (ok) toast(typeof ok === 'function' ? ok(r) : ok);
      after?.(r);
      return true;
    } catch (e) {
      toast(errText(e), 'err');
      return false;
    } finally {
      setBusy(false);
    }
  };

  const doUnbind = async () => {
    await run(() => rpc('admin_unbind', { p_device: unbind.id }), 'أُلغي ربط الجهاز.', () => { setUnbind(null); dev.reload(); onChanged(); });
  };

  const message = () => {
    setHandoff(`${s.dept}:${s.uid}`);
    onClose();
    go('/messages');
  };

  const pushDevices = (dev.data || []).filter((d) => d.push).length;
  const groups = [];
  (i?.marks || []).forEach((m) => {
    const key = `${m.academic_year} · الفصل ${m.semester}`;
    let g = groups.find((x) => x.key === key);
    if (!g) groups.push((g = { key, rows: [] }));
    g.rows.push(m);
  });

  return (
    <>
      <Sheet open={!!s} onClose={onClose} title={i?.name || s?.name || ''} tall>
        {s && (
          <>
            <div className="sum">
              <div><span>الرقم الجامعي</span><b className="num" dir="ltr">{s.uid}</b></div>
              <div><span>القسم</span><b>{deptName(cat, s.dept)}</b></div>
              {(i?.accounts || []).map((a) => <div key={a.email}><span>حساب مرتبط</span><b dir="ltr">{a.email}</b></div>)}
              {i?.banned && <div><span>الحالة</span><b style={{ color: 'var(--danger, #c0392b)' }}>محظور{i.ban_reason ? ` · ${i.ban_reason}` : ''}</b></div>}
            </div>

            <div className="tpl-row">
              <button className="ghost" onClick={() => setEditStu(true)} disabled={!i || !isOwner}><Icon name="edit" size={20} />تعديل البيانات</button>
              <button className="ghost" onClick={message} disabled={!canMessage}><Icon name="send" size={20} />إرسال رسالة</button>
              <button className="ghost" onClick={() => setDiag(true)} disabled={!i}><Icon name="eye" size={20} />تشخيص الإشعارات</button>
              <button className="ghost" onClick={() => setTestMark(true)} disabled={!i || !isOwner}><Icon name="bell" size={20} />إشعار علامة تجريبي</button>
              <button className="ghost danger" onClick={() => setReset(true)} disabled={!i || !isOwner}><Icon name="refresh" size={20} />إعادة ضبط كاملة</button>
              <button className={`ghost${i?.banned ? '' : ' danger'}`} onClick={() => setBan(true)} disabled={!i || !isOwner}><Icon name="trash" size={20} />{i?.banned ? 'رفع الحظر' : 'حظر الحساب'}</button>
            </div>

            <h2 style={{ fontSize: '1rem', fontWeight: 900 }}>العلامات</h2>
            {info.loading && !i && <Skeleton rows={2} h={56} />}
            {info.error && !i && <ErrorBox text={errText(info.error)} onRetry={info.reload} />}
            {i && !i.marks.length && <p className="field-h">لا توجد علامات لهذا الطالب.</p>}
            {groups.map((g) => (
              <section className="card" key={g.key}>
                <h2 style={{ fontSize: '.95rem' }}>{g.key}</h2>
                {g.rows.map((m) => (
                  <button key={m.mark_id} className="mrow" onClick={() => isOwner && setEditMark(m)}>
                    <span className="ellip">{m.subject}</span>
                    <b className="num" dir="ltr">{m.total || m.status || '—'}</b>
                    <Icon name="edit" size={16} />
                  </button>
                ))}
              </section>
            ))}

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
          </>
        )}
      </Sheet>

      <ConfirmSheet open={!!unbind} title="إلغاء ربط الجهاز؟" confirmLabel="إلغاء الربط" danger busy={busy} onConfirm={doUnbind} onClose={() => setUnbind(null)}>
        سيُفصل هذا الجهاز عن الطالب وتُحذف تفعيلات إشعاراته. لا تُحذف أي علامات.
      </ConfirmSheet>

      <EditStudent open={editStu} onClose={() => setEditStu(false)} s={s} info={i} cat={cat} busy={busy}
        onSave={(v) => run(() => rpc('admin_student_update', { p_dept: s.dept, p_uid: s.uid, p_name: v.name, p_new_dept: v.dept, p_new_uid: v.uid }), 'حُفظت بيانات الطالب.', (r) => {
          setEditStu(false);
          onMoved({ dept: r.dept, uid: r.uid, name: v.name });
          onChanged();
          setTimeout(() => { info.reload(); dev.reload(); }, 50);
        })} />

      <EditMark m={editMark} onClose={() => setEditMark(null)} busy={busy}
        onSave={(v) => run(() => rpc('admin_mark_update', { p_mark_id: editMark.mark_id, p_theory: v.theory, p_practical: v.practical, p_total: v.total, p_status: v.status }), 'حُفظت العلامة.', () => { setEditMark(null); info.reload(); })} />

      <BanSheet open={ban} onClose={() => setBan(false)} banned={!!i?.banned} devices={dev.data?.length || 0} busy={busy}
        onConfirm={(reason) => run(() => rpc('admin_student_ban', { p_dept: s.dept, p_uid: s.uid, p_banned: !i?.banned, p_reason: reason }), i?.banned ? 'رُفع الحظر.' : 'حُظر الحساب وفُصلت أجهزته.', () => { setBan(false); info.reload(); dev.reload(); onChanged(); })} />

      <ResetSheet open={reset && !!s} onClose={() => setReset(false)} s={s} name={i?.name} busy={busy}
        onDone={() => { setReset(false); onClose(); onChanged(); }} />
      <Diag open={diag && !!s} onClose={() => setDiag(false)} dept={s?.dept} uid={s?.uid} />
      <TestMark open={testMark} onClose={() => setTestMark(false)} busy={busy} pushDevices={pushDevices} name={i?.name}
        onSend={(v) => run(() => rpc('admin_send_test_mark', { p_dept: s.dept, p_uid: s.uid, p_subject: v.subject, p_total: v.total, p_label: v.label }), (r) => `أُرسل إشعار تجريبي إلى ${r?.devices ?? 1} جهاز.`, () => setTestMark(false))} />
    </>
  );
}

function EditStudent({ open, onClose, s, info, cat, busy, onSave }) {
  const [name, setName] = useState('');
  const [uid, setUid] = useState('');
  const [dept, setDept] = useState('');
  const [err, setErr] = useState('');
  const [armed, setArmed] = useState(false);
  useEffect(() => {
    if (open && s) { setName(info?.name || s.name || ''); setUid(String(s.uid)); setDept(String(s.dept)); setErr(''); setArmed(false); }
  }, [open]); // eslint-disable-line
  const moved = s && (String(s.uid) !== uid || String(s.dept) !== dept);
  const save = () => {
    if (name.trim().length < 3) return setErr('الاسم قصير جداً.');
    if (!/^\d{1,11}$/.test(uid) || Number(uid) < 1) return setErr('الرقم الجامعي غير صالح.');
    if (moved && !armed) { setArmed(true); return undefined; }
    setErr('');
    return onSave({ name: name.trim(), uid: Number(uid), dept: Number(dept) });
  };
  return (
    <Sheet open={open} onClose={onClose} title="تعديل بيانات الطالب" tall footer={
      <button type="button" className={armed ? 'primary danger' : 'primary'} onClick={save} disabled={busy}>{armed ? 'تأكيد النقل والحفظ' : 'حفظ'}</button>
    }>
      <div className="form">
        <Field label="الاسم" error={err && !armed ? err : undefined}><input className="inp" value={name} maxLength={120} onChange={(e) => setName(e.target.value)} /></Field>
        <Field label="الرقم الجامعي"><input className="inp" dir="ltr" inputMode="numeric" value={uid} onChange={(e) => { setUid(e.target.value.replace(/\D/g, '')); setArmed(false); }} /></Field>
        <Field label="القسم">
          <select className="inp" value={dept} onChange={(e) => { setDept(e.target.value); setArmed(false); }}>
            {cat.map((f) => <optgroup key={f.id} label={f.name}>{f.departments.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}</optgroup>)}
          </select>
        </Field>
        {moved && (
          <p className="field-h" role="alert">
            تغيير الرقم أو القسم ينقل معه الأجهزة المرتبطة والحسابات المرتبطة. العلامات تبقى كما هي مرتبطة بالطالب ولا تنتقل إلى مواد القسم الجديد. تأكد أن الطالب غير مسجّل أصلاً بالرقم الجديد.
          </p>
        )}
        {err && armed && <p className="field-h">{err}</p>}
      </div>
    </Sheet>
  );
}

function EditMark({ m, onClose, busy, onSave }) {
  const [v, setV] = useState({ theory: '', practical: '', total: '', status: false });
  useEffect(() => {
    if (m) setV({ theory: m.theory || '', practical: m.practical || '', total: m.total || '', status: m.status === 'حجب' });
  }, [m]);
  const set = (k) => (e) => setV((x) => ({ ...x, [k]: e.target.value.slice(0, 20) }));
  return (
    <Sheet open={!!m} onClose={onClose} title={m?.subject || ''} tall footer={
      <button type="button" className="primary" disabled={busy} onClick={() => onSave({ ...v, status: v.status ? 'حجب' : null })}>حفظ العلامة</button>
    }>
      <div className="form">
        <p className="field-h">{m?.academic_year} · الفصل {m?.semester} · السنة {m?.study_year}</p>
        <Field label="النظري"><input className="inp" dir="ltr" inputMode="decimal" value={v.theory} onChange={set('theory')} /></Field>
        <Field label="العملي"><input className="inp" dir="ltr" inputMode="decimal" value={v.practical} onChange={set('practical')} /></Field>
        <Field label="المجموع"><input className="inp" dir="ltr" inputMode="decimal" value={v.total} onChange={set('total')} /></Field>
        <div className="setrow">
          <div><b>محجوبة</b><small>تظهر للطالب كـ «حجب» بدل العلامة.</small></div>
          <Switch checked={v.status} onChange={(x) => setV((o) => ({ ...o, status: x }))} label="محجوبة" />
        </div>
        <p className="field-h">إن كانت العلامة في الفصل الأحدث وللطالب جهاز مفعّل، سيصله إشعار «تم تعديل علامة» تلقائياً. التعديل يُسجَّل في سجل التدقيق بالقيمة قبل وبعد.</p>
      </div>
    </Sheet>
  );
}

function BanSheet({ open, onClose, banned, devices, busy, onConfirm }) {
  const [reason, setReason] = useState('');
  useEffect(() => { if (open) setReason(''); }, [open]);
  return (
    <ConfirmSheet open={open} title={banned ? 'رفع الحظر؟' : 'حظر هذا الحساب؟'} confirmLabel={banned ? 'رفع الحظر' : 'حظر'} danger={!banned} busy={busy} onConfirm={() => onConfirm(reason)} onClose={onClose}>
      {banned ? 'سيستطيع الطالب ربط جهازه من جديد وجلب علاماته.' : (
        <>
          يُفصل {devices ? `${devices} جهاز` : 'أي جهاز'} عن الطالب وتُحذف تفعيلات إشعاراته، ولا يستطيع الربط من جديد أو جلب علاماته (يظهر للتطبيق «غير موجود»). لا تُحذف أي علامات.
          <div className="form" style={{ marginTop: 10 }}>
            <Field label="السبب (اختياري، للتدقيق فقط)"><input className="inp" value={reason} maxLength={200} onChange={(e) => setReason(e.target.value)} /></Field>
          </div>
        </>
      )}
    </ConfirmSheet>
  );
}

function TestMark({ open, onClose, onSend, busy, pushDevices, name }) {
  const [v, setV] = useState({ subject: 'مادة تجريبية', total: '90', label: true });
  useEffect(() => { if (open) setV({ subject: 'مادة تجريبية', total: '90', label: true }); }, [open]);
  return (
    <Sheet open={open} onClose={onClose} title="إشعار علامة جديدة (تجريبي)" footer={
      <button type="button" className="primary" disabled={busy || !v.subject.trim() || !v.total.trim()} onClick={() => onSend({ ...v, subject: v.subject.trim(), total: v.total.trim() })}><Icon name="bell" size={20} />إرسال الإشعار</button>
    }>
      <div className="form">
        <p className="field-h">يصل إلى أجهزة {name || 'الطالب'} المفعّلة للإشعارات ({pushDevices}) بشكل «علامة جديدة» تماماً. لا يُنشأ أي سجل علامة حقيقي ولا يظهر في صندوق الطالب. يحترم كتم الإشعارات وإخفاء العلامة في إعداداته. الحد 10 في الساعة.</p>
        <Field label="اسم المادة"><input className="inp" value={v.subject} maxLength={50} onChange={(e) => setV((x) => ({ ...x, subject: e.target.value }))} /></Field>
        <Field label="العلامة"><input className="inp" dir="ltr" value={v.total} maxLength={20} onChange={(e) => setV((x) => ({ ...x, total: e.target.value }))} /></Field>
        <div className="setrow">
          <div><b>إضافة «[تجربة]» قبل اسم المادة</b><small>يُنصح بها كي لا يظنها الطالب علامة حقيقية.</small></div>
          <Switch checked={v.label} onChange={(x) => setV((o) => ({ ...o, label: x }))} label="إضافة كلمة تجربة" />
        </div>
        {pushDevices === 0 && <p className="field-h" role="alert">لا يوجد جهاز مفعّل للإشعارات لهذا الطالب.</p>}
      </div>
    </Sheet>
  );
}

const MUTE_NAMES = { mark: 'علامات جديدة', changed: 'تعديل علامات', announce: 'الإعلانات', exam: 'الامتحانات', update: 'التحديثات', general: 'عام' };
const RES = { ok: 'وصل إلى FCM', sent: 'وصل إلى FCM', invalid: 'رمز غير صالح', failed: 'فشل', pending: 'قيد الإرسال', sending: 'قيد الإرسال' };

function Diag({ open, onClose, dept, uid }) {
  const [d, setD] = useState(null);
  const [err, setErr] = useState('');
  useEffect(() => {
    if (!open) return undefined;
    let live = true;
    setD(null); setErr('');
    rpc('admin_student_diag', { p_dept: dept, p_uid: uid }).then((r) => live && setD(r)).catch((e) => live && setErr(errText(e)));
    return () => { live = false; };
  }, [open, dept, uid]);
  const devices = d?.devices || [];
  const problems = [];
  if (d?.banned) problems.push('الحساب محظور.');
  if (d && !devices.length) problems.push('لا يوجد جهاز مربوط بهذا الطالب.');
  if (d && devices.length && !devices.some((x) => x.has_token)) problems.push('لا يوجد رمز إشعارات على أي جهاز (لم يسمح بالإشعارات أو لم يفتح التطبيق بعد).');
  return (
    <Sheet open={open} onClose={onClose} title="تشخيص الإشعارات" tall>
      {err && <p className="field-h" style={{ color: 'var(--danger, #b3261e)' }}>{err}</p>}
      {!d && !err && <p className="field-h">جارٍ الفحص…</p>}
      {d && (
        <div className="form">
          {problems.length ? problems.map((x) => <p key={x} className="field-h" style={{ color: 'var(--danger, #b3261e)' }}>• {x}</p>) : <p className="field-h">لا مشكلة ظاهرة على مستوى الحساب.</p>}
          {devices.map((x) => (
            <div className="sum" key={x.hash}>
              <div><span>الجهاز</span><b dir="ltr">{x.hash}</b></div>
              <div><span>رمز الإشعارات</span><b>{x.has_token ? 'موجود' : 'غير موجود'}</b></div>
              <div><span>آخر ظهور</span><b><bdi>{x.last_seen ? fmtDateTime(toMs(x.last_seen)) : '—'}</bdi></b></div>
              <div><span>نسخة التطبيق</span><b>{x.app_ver == null ? 'غير معروفة' : `V${Math.floor(x.app_ver / 1000)}.${String(x.app_ver % 1000).padStart(2, '0')}`}</b></div>
              <div><span>إخفاء العلامة في الإشعار</span><b>{x.hide_mark ? 'نعم' : 'لا'}</b></div>
              <div><span>أنواع موقوفة</span><b>{x.muted?.length ? x.muted.map((k) => MUTE_NAMES[k] || k).join('، ') : 'لا شيء'}</b></div>
              <div><span>رسائل غير مقروءة</span><b className="num">{x.unread}</b></div>
            </div>
          ))}
          {d.marks_push?.length > 0 && (
            <div className="sum"><div><span><b>آخر إشعارات العلامات</b></span><b /></div>
              {d.marks_push.map((m, n) => <div key={n}><span>{m.kind === 'changed' ? 'تعديل علامة' : 'علامة جديدة'} · <bdi>{fmtDateTime(toMs(m.at))}</bdi></span><b>{RES[m.state] || m.state}</b></div>)}
            </div>
          )}
          {d.messages?.length > 0 && (
            <div className="sum"><div><span><b>آخر رسائل اللوحة</b></span><b /></div>
              {d.messages.map((m, n) => <div key={n}><span>{m.title} · <bdi>{fmtDateTime(toMs(m.at))}</bdi></span><b>{RES[m.result] || m.result}</b></div>)}
            </div>
          )}
        </div>
      )}
    </Sheet>
  );
}

function ResetSheet({ open, onClose, s, name, busy: outerBusy, onDone }) {
  const toast = useToast();
  const [pv, setPv] = useState(null);
  const [err, setErr] = useState('');
  const [typed, setTyped] = useState('');
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    if (!open) return undefined;
    let live = true;
    setPv(null); setErr(''); setTyped('');
    rpc('admin_student_reset', { p_dept: s.dept, p_uid: s.uid, p_apply: false }).then((r) => live && setPv(r)).catch((e) => live && setErr(errText(e)));
    return () => { live = false; };
  }, [open, s?.dept, s?.uid]);
  const apply = async () => {
    setBusy(true);
    try {
      const r = await rpc('admin_student_reset', { p_dept: s.dept, p_uid: s.uid, p_apply: true });
      if (r?.status !== 'ok') { toast('تعذّر التنفيذ.', 'err'); return; }
      toast('تمت إعادة الضبط. سيبدأ المستخدم كأنه أول مرة.');
      onDone();
    } catch (e) { toast(errText(e), 'err'); } finally { setBusy(false); }
  };
  const ok = typed.trim() === String(s?.uid);
  return (
    <ConfirmSheet open={open} title="إعادة ضبط كاملة؟" confirmLabel="حذف نهائي" danger busy={busy || outerBusy} disabled={!pv || pv.status !== 'preview' || !ok} onConfirm={apply} onClose={onClose}>
      {err && <p className="field-h" style={{ color: 'var(--danger, #b3261e)' }}>{err}</p>}
      {!pv && !err && <p className="field-h">جارٍ الفحص…</p>}
      {pv?.status === 'preview' && (
        <div style={{ display: 'grid', gap: 8 }}>
          <p>سيُحذف كل ما يربط <b>{name}</b> بالتطبيق، ليفتحه المستخدم كأنه أول مرة:</p>
          <div className="sum">
            <div><span>الأجهزة المربوطة</span><b className="num">{pv.devices}</b></div>
            <div><span>حسابات البريد</span><b className="num">{pv.accounts}</b></div>
            <div><span>اشتراكات تُحذف معها</span><b className="num">{pv.subscriptions}</b></div>
          </div>
          {pv.emails?.length > 0 && <p className="field-h" dir="ltr">{pv.emails.join(' · ')}</p>}
          {pv.admin_accounts > 0 && <p className="field-h">حساب مشرف مرتبط بهذا الطالب: يُفصل الربط فقط ولا يُحذف الحساب.</p>}
          <p className="field-h">يشمل أيضاً رموز الإشعارات وحالة قراءة الرسائل والتفضيلات واختيارات البرنامج. علامات الطالب وحالة الحظر لا تُمس. لا يمكن التراجع.</p>
          <Field label={`اكتب الرقم الجامعي ${s?.uid} للتأكيد`}><input className="inp" dir="ltr" inputMode="numeric" value={typed} onChange={(e) => setTyped(e.target.value)} /></Field>
        </div>
      )}
    </ConfirmSheet>
  );
}
