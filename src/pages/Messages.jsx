import { useRole } from '../lib/role.js';
import { useEffect, useMemo, useState } from 'react';
import Icon from '../components/Icon.jsx';
import Sheet, { ConfirmSheet } from '../components/Sheet.jsx';
import { Badge, Chip, Empty, ErrorBox, Field, Hero, HeroBtn, Seg, Skeleton, Switch, useToast } from '../components/ui.jsx';
import { errText, rpc } from '../lib/api.js';
import { deptName, useCatalog } from '../lib/catalog.js';
import { takeHandoff } from '../lib/handoff.js';
import { fmtDateTime, fmtNum, saveCsv, toMs, TYPES, useLoad, YEARS } from '../lib/util.js';

const TITLE_MAX = 60;
const BODY_MAX = 400;

function audienceText(m, cat) {
  if (m.students?.length) return m.students.length === 1 ? 'طالب محدد' : `${m.students.length} طلاب محددون`;
  const parts = [];
  if (m.dept_ids?.length) parts.push(m.dept_ids.length === 1 ? deptName(cat, m.dept_ids[0]) : `${m.dept_ids.length} أقسام`);
  if (m.years?.length) parts.push('سنة ' + m.years.map((y) => YEARS[y - 1] || y).join('، '));
  return parts.length ? parts.join(' · ') : 'كل المستخدمين';
}

// ===================== الصفحة =====================
export default function Messages() {
  const { canMessage } = useRole();
  const list = useLoad(() => rpc('admin_list', { p_limit: 100 }), []);
  const cat = useCatalog();
  const toast = useToast();
  const exportCsv = async () => {
    try {
      const rows = (list.data || []).map((m) => {
        const aud = m.students?.length ? `${m.students.length} طالب` : [m.dept_ids?.length ? `${m.dept_ids.length} قسم` : '', m.years?.length ? `سنوات: ${m.years.join('،')}` : ''].filter(Boolean).join(' · ') || 'الجميع';
        const st = m.stats || {};
        return [new Date(toMs(m.released_at || m.scheduled_at || m.created_at)).toISOString(), (TYPES[m.type] || { label: m.type }).label, m.title, m.body, aud, m.push ? 'نعم' : 'لا', m.recipients ?? '', st.ok ?? '', st.invalid ?? '', st.failed ?? '', m.released_at ? '' : 'مجدولة'];
      });
      await saveCsv('messages.csv', ['التاريخ', 'النوع', 'العنوان', 'النص', 'الجمهور', 'إشعار', 'المستلمون', 'وصلت', 'رمز غير صالح', 'فشلت', 'الحالة'], rows);
      toast(`صُدّرت ${rows.length} رسالة.`);
    } catch (e) { if (e?.name !== 'AbortError') toast(String(e?.message || e), 'err'); }
  };
  const [filter, setFilter] = useState('all');
  const [compose, setCompose] = useState(false);
  const [view, setView] = useState(null); // رسالة معروضة
  const [recall, setRecall] = useState(null); // رسالة قيد السحب
  const [busy, setBusy] = useState(false);
  const [preset, setPreset] = useState(null); // طالب محدد قادم من صفحة الطلاب
  const [edit, setEdit] = useState(null); // رسالة مجدولة قيد التعديل

  useEffect(() => {
    const h = takeHandoff();
    if (h) { setPreset(h); setCompose(true); }
  }, []);

  const items = list.data || [];
  const isSched = (m) => !!m.scheduled_at && !m.released_at;
  const shown = useMemo(
    () => (filter === 'all' ? items : filter === 'sched' ? items.filter(isSched) : items.filter((m) => m.type === filter)),
    [items, filter]
  );

  const doRecall = async () => {
    setBusy(true);
    try {
      await rpc('admin_recall', { p_id: recall.id });
      toast(isSched(recall) ? 'أُلغيت الرسالة المجدولة.' : 'تم سحب الرسالة من صندوق الرسائل.');
      setRecall(null);
      setView(null);
      list.reload();
    } catch (e) {
      toast(errText(e), 'err');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="page has-fab">
      <Hero title="الرسائل" sub="إعلانات وإشعارات للمستخدمين" actions={<><HeroBtn icon="download" label="تصدير CSV" onClick={exportCsv} disabled={!list.data?.length} /><HeroBtn icon="refresh" label="تحديث" onClick={list.reload} disabled={list.loading} spin={list.loading} /></>} />

      <div className="chips" role="group" aria-label="تصفية حسب النوع">
        <Chip on={filter === 'all'} onClick={() => setFilter('all')} count={items.length}>الكل</Chip>
        {items.some(isSched) && <Chip on={filter === 'sched'} onClick={() => setFilter('sched')} count={items.filter(isSched).length}>مجدولة</Chip>}
        {Object.entries(TYPES).map(([k, t]) => (
          <Chip key={k} on={filter === k} onClick={() => setFilter(k)} count={items.filter((m) => m.type === k).length}>{t.label}</Chip>
        ))}
      </div>

      {list.loading && !list.data && <Skeleton rows={3} />}
      {list.error && !list.data && <ErrorBox text={list.error.missing ? 'الدالة admin_list غير مثبّتة على الخادم بعد. نفّذ server/admin.sql.' : errText(list.error)} onRetry={list.reload} />}
      {list.data && shown.length === 0 && <Empty icon="mail" title="لا توجد رسائل">اضغط «رسالة جديدة» لإرسال أول إعلان.</Empty>}

      {shown.map((m) => {
        const t = TYPES[m.type] || { label: m.type, cls: '' };
        return (
          <button key={m.id} className="msg" onClick={() => setView(m)}>
            <div className="msg-top">
              <span className="msg-badges"><Badge cls={t.cls}>{t.label}</Badge>{isSched(m) && <Badge cls="t-ex"><Icon name="send" size={13} />مجدولة</Badge>}</span>
              <span className="meta"><span><bdi>{fmtDateTime(toMs(isSched(m) ? m.scheduled_at : m.created_at))}</bdi></span></span>
            </div>
            <h3>{m.title}</h3>
            <p>{m.body}</p>
            <div className="meta">
              <span><Icon name="users" size={15} />{audienceText(m, cat.list)}</span>
              <span><Icon name={m.push ? 'bell' : 'mail'} size={15} />{m.push ? `إشعار${m.recipients ? ` · ${fmtNum(m.recipients)} جهاز` : ''}` : 'في الصندوق فقط'}</span>
            </div>
          </button>
        );
      })}

      {canMessage && <button className="fab" onClick={() => setCompose(true)}><Icon name="plus" size={22} />رسالة جديدة</button>}

      <Compose open={compose} preset={preset} edit={edit} onClose={() => { setCompose(false); setPreset(null); setEdit(null); }} onSent={() => { setCompose(false); setPreset(null); setEdit(null); list.reload(); }} cat={cat} />

      <Sheet open={!!view} onClose={() => setView(null)} title="تفاصيل الرسالة">
        {view && (
          <>
            <div className="msg-top"><Badge cls={(TYPES[view.type] || {}).cls}>{(TYPES[view.type] || { label: view.type }).label}</Badge></div>
            <h3 style={{ fontSize: '1.15rem', fontWeight: 900, lineHeight: 1.5 }}>{view.title}</h3>
            <p style={{ whiteSpace: 'pre-line', lineHeight: 1.8, fontWeight: 600 }}>{view.body}</p>
            <div className="sum">
              <div><span>الجمهور</span><b>{audienceText(view, cat.list)}</b></div>
              {isSched(view)
                ? <div><span>موعد الإرسال</span><b><bdi>{fmtDateTime(toMs(view.scheduled_at))}</bdi></b></div>
                : <div><span>أُرسلت</span><b><bdi>{fmtDateTime(toMs(view.released_at || view.created_at))}</bdi></b></div>}
              <div><span>إشعار</span><b>{view.push ? `نعم${view.recipients ? ` (${fmtNum(view.recipients)} جهاز)` : ''}` : 'لا، في الصندوق فقط'}</b></div>
              <div><span>تنتهي</span><b>{view.expires_at ? <bdi>{fmtDateTime(toMs(view.expires_at))}</bdi> : 'لا تنتهي'}</b></div>
            </div>
            {view.url && <div className="sum"><div><span>الرابط</span><b dir="ltr" style={{ overflowWrap: 'anywhere' }}>{view.url}</b></div></div>}
            {!isSched(view) && view.push && view.stats && <SendStats s={view.stats} />}
            {!isSched(view) && view.reads != null && <div className="sum"><div><span>قرأها من الطلاب</span><b className="num">{fmtNum(view.reads)}</b></div></div>}
            {view.urgent && <p className="field-h">⚠️ رسالة عاجلة: تجاوزت إيقاف الأنواع.</p>}
            <p className="field-h">{isSched(view) ? 'الرسالة لم تُرسل بعد. إلغاؤها يمنع إرسالها نهائياً.' : 'سحب الرسالة يخفيها من صندوق الرسائل في التطبيق، لكنه لا يسحب إشعاراً وصل فعلاً إلى الجهاز.'}</p>
            {canMessage && isSched(view) && <button className="ghost" onClick={() => { setEdit(view); setView(null); setCompose(true); }}><Icon name="edit" size={20} />تعديل الرسالة</button>}
            {canMessage && <button className="ghost danger" onClick={() => setRecall(view)}><Icon name="trash" size={20} />{isSched(view) ? 'إلغاء الجدولة' : 'سحب الرسالة'}</button>}
          </>
        )}
      </Sheet>

      <ConfirmSheet open={!!recall} title={recall && isSched(recall) ? 'إلغاء الجدولة؟' : 'سحب الرسالة؟'} confirmLabel={recall && isSched(recall) ? 'إلغاء الجدولة' : 'سحب'} danger busy={busy} onConfirm={doRecall} onClose={() => setRecall(null)}>
        {recall && isSched(recall) ? `لن تُرسل «${recall.title}» في موعدها.` : `سيتم إخفاء «${recall?.title}» من صندوق الرسائل لدى المستخدمين.`}
      </ConfirmSheet>
    </div>
  );
}

function SendStats({ s }) {
  const rows = [['وصلت إلى FCM', s.ok, ''], ['رمز غير صالح (جهاز لم يعد يستقبل)', s.invalid, 'warn'], ['فشلت', s.failed, 'warn'], ['قيد الإرسال', s.pending, '']].filter(([, n]) => n > 0);
  if (!rows.length) return null;
  return (
    <div className="sum" aria-label="نتيجة الإرسال">
      <div><span><b>نتيجة الإرسال</b></span><b /></div>
      {rows.map(([l, n]) => <div key={l}><span>{l}</span><b className="num">{fmtNum(n)}</b></div>)}
    </div>
  );
}

// ===================== إنشاء رسالة =====================
const EXPIRES = [['none', 'بلا انتهاء'], ['1', 'يوم'], ['7', 'أسبوع'], ['30', 'شهر']];

function Templates({ open, onClose, onPick }) {
  const toast = useToast();
  const [items, setItems] = useState(null);
  const [err, setErr] = useState('');
  const load = () => rpc('admin_templates').then((r) => { setItems(r || []); setErr(''); }).catch((e) => setErr(errText(e)));
  useEffect(() => { if (open) { setItems(null); load(); } }, [open]); // eslint-disable-line
  const del = async (t) => {
    try { await rpc('admin_template_delete', { p_id: t.id }); toast('حُذف القالب.'); load(); } catch (e) { toast(errText(e), 'err'); }
  };
  return (
    <Sheet open={open} onClose={onClose} title="القوالب" tall>
      {err && <ErrorBox text={err} onRetry={load} />}
      {!err && !items && <Skeleton rows={2} h={72} />}
      {items && !items.length && <Empty icon="mail" title="لا توجد قوالب">اكتب رسالة ثم اضغط «حفظ كقالب».</Empty>}
      {(items || []).map((t) => (
        <div className="msg tpl" key={t.id}>
          <button type="button" className="tpl-pick" onClick={() => onPick(t)}>
            <div className="msg-top"><Badge cls={(TYPES[t.type] || {}).cls}>{(TYPES[t.type] || { label: t.type }).label}</Badge></div>
            <h3>{t.name}</h3>
            <p>{t.title}</p>
          </button>
          <button type="button" className="ghost danger" onClick={() => del(t)} aria-label="حذف القالب"><Icon name="trash" size={18} /></button>
        </div>
      ))}
    </Sheet>
  );
}

function Compose({ open, onClose, onSent, cat, preset, edit }) {
  const { isOwner } = useRole();
  const toast = useToast();
  const [type, setType] = useState('announcement');
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [mode, setMode] = useState('all'); // all | groups | students
  const [depts, setDepts] = useState([]);
  const [years, setYears] = useState([]);
  const [students, setStudents] = useState([]); // ['deptId:uid']
  const [sDept, setSDept] = useState('');
  const [sNums, setSNums] = useState('');
  const [push, setPush] = useState(true);
  const [expires, setExpires] = useState('none');
  const [when, setWhen] = useState('now'); // now | later
  const [at, setAt] = useState(''); // قيمة datetime-local
  const [openF, setOpenF] = useState(null);
  const [errs, setErrs] = useState({});
  const [pv, setPv] = useState(null); // {count} | {error}
  const [pvBusy, setPvBusy] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const [word, setWord] = useState('');
  const [busy, setBusy] = useState(false);
  const [tplOpen, setTplOpen] = useState(false);
  const [tplName, setTplName] = useState(null); // null = مغلق
  const [testBusy, setTestBusy] = useState(false);
  const [url, setUrl] = useState('');
  const [urgent, setUrgent] = useState(false);
  const [keepExp, setKeepExp] = useState(null); // موعد انتهاء محفوظ لا يطابق الخيارات

  useEffect(() => {
    if (!open) return;
    setType('announcement'); setTitle(''); setBody(''); setMode('all'); setDepts([]); setYears([]); setStudents([]);
    setSDept(''); setSNums(''); setPush(true); setExpires('none'); setWhen('now'); setAt(''); setErrs({}); setPv(null); setConfirm(false); setWord('');
    setOpenF(cat.list[0]?.id ?? null);
    setKeepExp(null); setUrl(''); setUrgent(false);
    if (preset) { setMode('students'); setStudents([preset]); }
    if (edit) {
      setType(edit.type); setTitle(edit.title); setBody(edit.body); setPush(!!edit.push);
      setMode(edit.students?.length ? 'students' : edit.dept_ids?.length || edit.years?.length ? 'groups' : 'all');
      setUrl(edit.url || ''); setUrgent(!!edit.urgent); setDepts(edit.dept_ids || []); setYears(edit.years || []); setStudents(edit.students || []);
      setWhen('later');
      const d = new Date(toMs(edit.scheduled_at));
      const z = (n) => String(n).padStart(2, '0');
      setAt(`${d.getFullYear()}-${z(d.getMonth() + 1)}-${z(d.getDate())}T${z(d.getHours())}:${z(d.getMinutes())}`);
      if (edit.expires_at) {
        const days = Math.round((toMs(edit.expires_at) - toMs(edit.scheduled_at)) / 86400000);
        if (['1', '7', '30'].includes(String(days))) setExpires(String(days));
        else { setKeepExp(toMs(edit.expires_at)); setExpires('keep'); }
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  // أي تغيير في الجمهور يُبطل المعاينة
  useEffect(() => setPv(null), [mode, depts, years, students]);

  const later = when === 'later';
  const schedMs = later && at ? new Date(at).getTime() : NaN;
  const toggle = (arr, set, v) => set(arr.includes(v) ? arr.filter((x) => x !== v) : [...arr, v]);
  const payload = () => ({
    p_type: type,
    p_title: title.trim(),
    p_body: body.trim(),
    p_dept_ids: mode === 'groups' && depts.length ? depts : null,
    p_years: mode === 'groups' && years.length ? years : null,
    p_students: mode === 'students' ? students : null,
    p_push: push,
    p_expires: expires === 'none' ? null : expires === 'keep' ? new Date(keepExp).toISOString() : new Date((later ? schedMs : Date.now()) + Number(expires) * 86400000).toISOString(),
    p_scheduled: later ? new Date(schedMs).toISOString() : null,
    p_url: url.trim() || null,
    p_urgent: urgent,
  });

  const addStudents = () => {
    const nums = sNums.match(/\d+/g) || [];
    if (!sDept) return setErrs((e) => ({ ...e, students: 'اختر القسم أولاً.' }));
    if (!nums.length) return setErrs((e) => ({ ...e, students: 'اكتب رقماً جامعياً واحداً على الأقل.' }));
    setStudents((prev) => [...new Set([...prev, ...nums.map((n) => `${sDept}:${n}`)])]);
    setSNums('');
    setErrs((e) => ({ ...e, students: '' }));
  };

  const validate = () => {
    const e = {};
    if (url.trim() && !/^https:\/\/\S{4,}$/.test(url.trim())) e.url = 'الرابط يجب أن يبدأ بـ https:// وبلا مسافات.';
    if (title.trim().length < 3) e.title = 'العنوان قصير جداً.';
    if (!body.trim()) e.body = 'اكتب نص الرسالة.';
    if (mode === 'groups' && !depts.length && !years.length) e.audience = 'اختر قسماً أو سنة واحدة على الأقل، أو غيّر الجمهور إلى «الكل».';
    if (mode === 'students' && !students.length) e.audience = 'أضف طالباً واحداً على الأقل.';
    if (later) {
      if (!Number.isFinite(schedMs)) e.when = 'اختر تاريخ الإرسال ووقته.';
      else if (schedMs < Date.now() + 60000) e.when = 'الموعد يجب أن يكون بعد دقيقة على الأقل من الآن.';
      else if (schedMs > Date.now() + 90 * 86400000) e.when = 'الحد الأقصى للجدولة 90 يوماً.';
    }
    setErrs(e);
    return !Object.keys(e).length;
  };

  const preview = async () => {
    setPvBusy(true);
    try {
      // نرسل المعاملات التي تقبلها الدالة فقط (PostgREST يرفض أي مفتاح غير معرَّف)
      const { p_type, p_dept_ids, p_years, p_students } = payload();
      const r = await rpc('admin_preview', { p_type, p_dept_ids, p_years, p_students });
      setPv({ count: r?.count });
    } catch (e) {
      setPv({ error: e.missing ? 'المعاينة غير متاحة بعد (الدالة admin_preview غير مثبّتة).' : errText(e) });
    } finally {
      setPvBusy(false);
    }
  };

  const goConfirm = () => {
    if (!validate()) return;
    setWord('');
    setConfirm(true);
    if (!pv) preview();
  };

  const send = async () => {
    setBusy(true);
    try {
      if (edit) {
        const { p_type, p_title, p_body, p_dept_ids, p_years, p_students, p_push, p_expires, p_scheduled, p_url, p_urgent } = payload();
        await rpc('admin_update_scheduled', { p_id: edit.id, p_type, p_title, p_body, p_dept_ids, p_years, p_students, p_push, p_expires, p_scheduled, p_url, p_urgent });
        toast('تم حفظ التعديلات.');
        setConfirm(false);
        onSent();
        return;
      }
      await rpc('admin_send', payload());
      toast(later ? 'تمت جدولة الرسالة.' : push ? 'تم الإرسال.' : 'تمت إضافة الرسالة إلى الصندوق.');
      setConfirm(false);
      onSent();
    } catch (e) {
      toast(errText(e), 'err');
    } finally {
      setBusy(false);
    }
  };

  const sendTest = async () => {
    const e = {};
    if (title.trim().length < 3) e.title = 'العنوان قصير جداً.';
    if (!body.trim()) e.body = 'اكتب نص الرسالة.';
    setErrs(e);
    if (Object.keys(e).length) return;
    setTestBusy(true);
    try {
      const r = await rpc('admin_send_test', { p_type: type, p_title: title.trim(), p_body: body.trim() });
      toast(`أُرسلت نسخة تجريبية إلى ${fmtNum(r?.recipients ?? 1)} من أجهزتك.`);
    } catch (er) {
      toast(errText(er), 'err');
    } finally {
      setTestBusy(false);
    }
  };

  const saveTpl = async () => {
    const n = (tplName || '').trim();
    if (n.length < 2) return toast('اكتب اسماً للقالب.', 'err');
    if (title.trim().length < 3 || !body.trim()) return toast('اكتب العنوان والنص أولاً.', 'err');
    try {
      await rpc('admin_template_save', { p_id: null, p_name: n, p_type: type, p_title: title.trim(), p_body: body.trim() });
      toast('حُفظ القالب.');
      setTplName(null);
    } catch (er) {
      toast(errText(er), 'err');
    }
  };

  const needWord = mode === 'all' && push && !edit;
  const audience = audienceText({ dept_ids: mode === 'groups' ? depts : null, years: mode === 'groups' ? years : null, students: mode === 'students' ? students : null }, cat.list);

  return (
    <>
      <Sheet open={open} onClose={onClose} title={edit ? 'تعديل رسالة مجدولة' : 'رسالة جديدة'} tall footer={<>
          {pv && (
            <div className={`pv${pv.error ? ' err' : ''}`} role="status">
              <Icon name={pv.error ? 'alert' : 'users'} size={20} />
              {pv.error ? pv.error : <span>ستصل إلى <b className="num">{fmtNum(pv.count)}</b> جهاز (ممن ثبّتوا التطبيق وفعّلوا الإشعارات)</span>}
            </div>
          )}
          <button type="button" className="ghost" onClick={preview} disabled={pvBusy}><Icon name="eye" size={20} />{pvBusy ? 'جارٍ الحساب…' : 'معاينة العدد'}</button>
          <button type="button" className="primary" onClick={goConfirm}><Icon name="send" size={20} />{edit ? 'حفظ التعديل' : 'متابعة'}</button>
      </>}>
        <div className="form">
          {!edit && (
            <div className="tpl-row">
              <button type="button" className="ghost" onClick={() => setTplOpen(true)}><Icon name="mail" size={20} />القوالب</button>
              <button type="button" className="ghost" onClick={() => setTplName('')}><Icon name="plus" size={20} />حفظ كقالب</button>
            </div>
          )}
          <Field label="النوع">
            <Seg label="نوع الرسالة" value={type} onChange={setType} options={Object.entries(TYPES).map(([k, t]) => [k, t.label])} />
          </Field>
          <Field label="العنوان" error={errs.title} count={`${title.length}/${TITLE_MAX}`}>
            <input className="inp" value={title} maxLength={TITLE_MAX} onChange={(e) => setTitle(e.target.value)} placeholder="مثال: موعد الامتحانات" />
          </Field>
          <Field label="النص" error={errs.body} count={`${body.length}/${BODY_MAX}`}>
            <textarea className="inp" value={body} maxLength={BODY_MAX} onChange={(e) => setBody(e.target.value)} placeholder="اكتب الرسالة هنا. (نص عادي، بلا تنسيق)" />
          </Field>

          <Field label="الجمهور" error={errs.audience}>
            <Seg label="الجمهور" value={mode} onChange={setMode} options={[['all', 'الكل'], ['groups', 'قسم / سنة'], ['students', 'طلاب محددون']]} />
          </Field>

          {mode === 'groups' && (
            <>
              {cat.status === 'loading' && <Skeleton rows={2} h={52} />}
              {cat.status === 'error' && <p className="field-e">تعذّر جلب قائمة الأقسام. تحقق من الاتصال ثم أعد فتح النافذة.</p>}
              {cat.list.map((f) => {
                const n = f.departments.filter((d) => depts.includes(d.id)).length;
                const open2 = openF === f.id;
                return (
                  <div className="fac" key={f.id}>
                    <button type="button" className="fac-h" aria-expanded={open2} onClick={() => setOpenF(open2 ? null : f.id)}>
                      <span>{f.name}</span>
                      <span className="meta">{n > 0 && <Badge>{n} محدد</Badge>}<Icon name="chev" size={18} /></span>
                    </button>
                    {open2 && (
                      <div className="fac-b">
                        <div className="chips wrap">
                          <Chip on={n === f.departments.length} onClick={() => {
                            const ids = f.departments.map((d) => d.id);
                            setDepts((prev) => (n === ids.length ? prev.filter((x) => !ids.includes(x)) : [...new Set([...prev, ...ids])]));
                          }}>كل الأقسام</Chip>
                          {f.departments.map((d) => <Chip key={d.id} on={depts.includes(d.id)} onClick={() => toggle(depts, setDepts, d.id)}>{d.name}</Chip>)}
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
              <Field label="السنة الدراسية" hint="اتركها فارغة لكل السنوات. السنة تقدير من مواد الطالب، وليست مسجَّلة رسمياً.">
                <div className="chips wrap">
                  {YEARS.map((y, i) => <Chip key={y} on={years.includes(i + 1)} onClick={() => toggle(years, setYears, i + 1)}>{y}</Chip>)}
                </div>
              </Field>
            </>
          )}

          {mode === 'students' && (
            <>
              <Field label="القسم" error={errs.students}>
                <select className="inp" value={sDept} onChange={(e) => setSDept(e.target.value)}>
                  <option value="">اختر القسم…</option>
                  {cat.list.map((f) => (
                    <optgroup key={f.id} label={f.name}>
                      {f.departments.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
                    </optgroup>
                  ))}
                </select>
              </Field>
              <Field label="الأرقام الجامعية" hint="رقم أو أكثر، تفصل بينها مسافة أو فاصلة أو سطر جديد.">
                <textarea className="inp" style={{ minHeight: 80 }} dir="ltr" inputMode="numeric" value={sNums} onChange={(e) => setSNums(e.target.value)} placeholder="20231045 20231046" />
              </Field>
              <button type="button" className="ghost" onClick={addStudents}><Icon name="plus" size={20} />إضافة إلى القائمة</button>
              {students.length > 0 && (
                <div className="chips wrap" aria-label="الطلاب المضافون">
                  {students.map((s) => {
                    const [d, n] = s.split(':');
                    return (
                      <Chip key={s} on onClick={() => setStudents(students.filter((x) => x !== s))}>
                        <bdi dir="ltr">{n}</bdi>
                        <span style={{ opacity: 0.8, fontSize: '.78rem' }}>{deptName(cat.list, Number(d))}</span>
                        <span className="x" aria-label="إزالة"><Icon name="x" size={14} /></span>
                      </Chip>
                    );
                  })}
                </div>
              )}
            </>
          )}

          <Field label="رابط (اختياري)" error={errs.url} hint="يجب أن يبدأ بـ https://. يظهر للطالب زر «فتح الرابط» في الصندوق ويُفتح عند الضغط على الإشعار (في نسخ التطبيق التي تدعم ذلك).">
            <input className="inp" dir="ltr" inputMode="url" value={url} maxLength={500} onChange={(e) => setUrl(e.target.value)} placeholder="https://example.com" />
          </Field>
          {isOwner && (
            <div className="setrow">
              <div><b>رسالة عاجلة</b><small>تصل حتى لمن أوقف هذا النوع، وتظهر بعلامة ⚠️. استعملها للحالات الطارئة فقط.</small></div>
              <Switch checked={urgent} onChange={setUrgent} label="رسالة عاجلة" />
            </div>
          )}
          <div className="sep" />
          <div className="setrow">
            <div><b>إرسال إشعار أيضاً</b><small>وإلا تظهر في صندوق الرسائل فقط دون تنبيه.</small></div>
            <Switch checked={push} onChange={setPush} label="إرسال إشعار" />
          </div>
          <Field label="وقت الإرسال" error={errs.when} hint={later ? 'يُحسب المستلمون وقت الإرسال لا الآن. الدقة تقريبية (نحو نصف دقيقة).' : undefined}>
            <Seg label="وقت الإرسال" value={when} onChange={setWhen} options={[['now', 'الآن'], ['later', 'مجدولة']]} />
          </Field>
          {later && (
            <input className="inp" type="datetime-local" dir="ltr" value={at} onChange={(e) => setAt(e.target.value)} aria-label="موعد الإرسال" />
          )}
          <Field label="مدة بقاء الرسالة">
            <Seg label="مدة البقاء" value={expires} onChange={setExpires} options={keepExp ? [...EXPIRES, ['keep', 'كما هو']] : EXPIRES} />
          </Field>

          <div className="sep" />
          {!edit && (
            <>
              <button type="button" className="ghost" onClick={sendTest} disabled={testBusy}><Icon name="bell" size={20} />{testBusy ? 'جارٍ الإرسال…' : 'أرسل لي نسخة تجريبية'}</button>
              <p className="field-h">تصل إلى جهازك أنت فقط (الرقم الجامعي المحدد في الإعدادات) ولا تظهر في القائمة.</p>
            </>
          )}
        </div>
      </Sheet>

      <Templates open={tplOpen} onClose={() => setTplOpen(false)} onPick={(t) => { setType(t.type); setTitle(t.title); setBody(t.body); setTplOpen(false); }} />

      <Sheet open={tplName !== null} onClose={() => setTplName(null)} title="حفظ كقالب">
        <div className="form">
          <Field label="اسم القالب"><input className="inp" value={tplName || ''} maxLength={40} onChange={(e) => setTplName(e.target.value)} placeholder="مثال: تذكير بالامتحانات" /></Field>
          <button type="button" className="primary" onClick={saveTpl}>حفظ</button>
        </div>
      </Sheet>

      <ConfirmSheet open={confirm} title="تأكيد الإرسال" confirmLabel={edit ? 'حفظ' : later ? 'جدولة' : push ? 'إرسال الآن' : 'نشر في الصندوق'} busy={busy} disabled={needWord && word.trim() !== 'تأكيد'} onConfirm={send} onClose={() => setConfirm(false)}>
        <div className="sum">
          <div><span>النوع</span><b>{TYPES[type].label}</b></div>
          <div><span>العنوان</span><b>{title.trim()}</b></div>
          <div><span>الجمهور</span><b>{audience}</b></div>
          <div><span>الإشعار</span><b>{push ? 'نعم' : 'لا'}</b></div>
          <div><span>الوقت</span><b>{later && Number.isFinite(schedMs) ? <bdi>{fmtDateTime(schedMs)}</bdi> : 'الآن'}</b></div>
          <div><span>المستلمون</span><b className="num">{pvBusy ? 'جارٍ الحساب…' : pv?.error ? 'غير معروف' : pv ? fmtNum(pv.count) : '—'}</b></div>
        </div>
        <p style={{ whiteSpace: 'pre-line', color: 'var(--muted)' }}>{body.trim()}</p>
        {needWord ? (
          <Field label="للإرسال إلى الجميع اكتب كلمة: تأكيد">
            <input className="inp" value={word} onChange={(e) => setWord(e.target.value)} placeholder="تأكيد" autoComplete="off" />
          </Field>
        ) : null}
        <p className="field-h">لا يمكن سحب إشعار بعد وصوله إلى الجهاز.</p>
      </ConfirmSheet>
    </>
  );
}
