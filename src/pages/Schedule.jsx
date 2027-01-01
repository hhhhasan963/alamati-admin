import { useMemo, useState } from 'react';
import Icon from '../components/Icon.jsx';
import { ConfirmSheet } from '../components/Sheet.jsx';
import { Badge, Empty, ErrorBox, Field, Hero, HeroBtn, Skeleton, Switch, useToast } from '../components/ui.jsx';
import { errText, rpc } from '../lib/api.js';
import { deptName, useCatalog } from '../lib/catalog.js';
import { useRole } from '../lib/role.js';
import { fmtDate, fmtNum, toMs, useLoad } from '../lib/util.js';

const MODES = { exam: 'امتحانات', classes: 'دوام', off: 'مغلق' };
const ERR = {
  bad_item: 'عنصر غير صالح',
  bad_date: 'تاريخ غير صحيح (الصيغة YYYY-MM-DD)',
  bad_time: 'وقت غير صحيح (الصيغة HH:MM)',
  bad_room: 'القاعة أطول من 40 حرفاً',
  course_not_found: 'المادة غير موجودة في هذا القسم',
  bad_course: 'حدّد department_id واسم المادة (course) أو subject_id',
  ambiguous_course: 'اسم المادة مكرر في القسم: أضف year أو استعمل subject_id',
  invalid_value: 'قيمة غير صالحة (مثل تاريخ غير موجود)',
};
const STATUS = { bad_format: 'الملف يجب أن يكون كائناً فيه مصفوفة «exams».', bad_size: 'العدد يجب أن يكون بين 1 و2000 موعد.' };
const EXAMPLE = `{
  "exams": [
    { "department_id": 2, "course": "اسم المادة كما في العلامات", "year": 3, "date": "2027-01-10", "time": "09:00", "room": "A1" },
    { "subject_id": 327, "date": "2027-01-12", "time": "10:30" }
  ]
}`;

function ModeSelect({ value, onChange, inherit, disabled }) {
  return (
    <select className="inp" style={{ width: 'auto', minWidth: 120 }} value={value || ''} disabled={disabled} onChange={(e) => onChange(e.target.value || null)}>
      {inherit && <option value="">يرث</option>}
      {!inherit && <option value="off">مغلق</option>}
      <option value="exam">امتحانات</option>
      <option value="classes" disabled>دوام (قريباً)</option>
      {inherit && <option value="off">مغلق</option>}
    </select>
  );
}

export default function Schedule({ go }) {
  const st = useLoad(() => rpc('admin_schedule_overview'), []);
  const cat = useCatalog();
  const toast = useToast();
  const { isOwner } = useRole();
  const [busy, setBusy] = useState(false);
  const [text, setText] = useState('');
  const [notify, setNotify] = useState(false);
  const [report, setReport] = useState(null);
  const [dept, setDept] = useState('');
  const [clear, setClear] = useState(false);

  const settings = st.data?.settings || [];
  const depts = st.data?.depts || [];
  const byDept = useMemo(() => Object.fromEntries(depts.map((d) => [d.department_id, d])), [depts]);
  const get = (scope, key) => settings.find((s) => s.scope === scope && String(s.key ?? '') === String(key ?? ''))?.mode || null;
  const globalMode = get('global', null) || 'off';

  const setMode = async (scope, key, mode) => {
    setBusy(true);
    try {
      const r = await rpc('admin_schedule_set_mode', { p_scope: scope, p_key: key == null ? null : String(key), p_mode: mode });
      if (r?.status !== 'ok') toast('تعذّر الحفظ.', 'err');
      else { toast('حُفظ الوضع.'); st.reload(); }
    } catch (e) { toast(errText(e), 'err'); } finally { setBusy(false); }
  };

  const parse = () => {
    try { return JSON.parse(text); } catch { toast('الملف ليس JSON صالحاً.', 'err'); return null; }
  };
  const doImport = async (dry) => {
    const data = parse();
    if (!data) return;
    setBusy(true);
    try {
      const r = await rpc('admin_schedule_import', { p_data: data, p_dry: dry, p_notify: notify });
      setReport(r);
      if (r?.status === 'ok') { toast(`تم استيراد ${fmtNum(r.count)} موعداً.`); setText(''); st.reload(); list.reload(); }
    } catch (e) { toast(errText(e), 'err'); } finally { setBusy(false); }
  };
  const onFile = async (e) => {
    const f = e.target.files?.[0];
    if (!f) return;
    if (f.size > 2 * 1024 * 1024) { toast('الملف كبير جداً.', 'err'); return; }
    setText(await f.text());
    setReport(null);
    e.target.value = '';
  };

  const list = useLoad(() => (dept ? rpc('admin_schedule_list', { p_dept: Number(dept) }) : Promise.resolve(null)), [dept]);
  const items = list.data?.items || [];
  const del = async (id) => {
    setBusy(true);
    try { await rpc('admin_schedule_delete', { p_id: id }); list.reload(); st.reload(); toast('حُذف الموعد.'); } catch (e) { toast(errText(e), 'err'); } finally { setBusy(false); }
  };
  const doClear = async () => {
    setBusy(true);
    try { const r = await rpc('admin_schedule_clear', { p_dept: Number(dept) }); toast(`حُذف ${fmtNum(r?.deleted ?? 0)} موعداً.`); setClear(false); list.reload(); st.reload(); } catch (e) { toast(errText(e), 'err'); } finally { setBusy(false); }
  };

  return (
    <div className="page">
      <Hero title="برنامج الامتحان" sub="يتحكم بالصفحة في التطبيق" back={() => go('/more')} actions={<HeroBtn icon="refresh" label="تحديث" onClick={() => { st.reload(); list.reload(); }} disabled={st.loading} spin={st.loading} />} />
      {st.loading && !st.data && <Skeleton rows={3} h={80} />}
      {st.error && !st.data && <ErrorBox text={errText(st.error)} onRetry={st.reload} />}
      {st.data && (
        <>
          <div className="card" style={{ display: 'grid', gap: 10 }}>
            <b>الوضع</b>
            <p className="field-h">الأخصّ يغلب: القسم ثم الكلية ثم كل التطبيق. «مغلق» أو عدم وجود مواعيد للقسم يُغلق الصفحة في التطبيق. «دوام» سيُفعَّل لاحقاً.</p>
            <div className="mrow">
              <div className="grow"><b>كل التطبيق</b></div>
              <ModeSelect value={globalMode} onChange={(m) => setMode('global', null, m || 'off')} disabled={!isOwner || busy} />
            </div>
            {(cat.list || []).map((f) => (
              <div key={f.id} style={{ display: 'grid', gap: 8 }}>
                <div className="mrow">
                  <div className="grow"><b>كلية {f.name}</b></div>
                  <ModeSelect inherit value={get('faculty', f.id)} onChange={(m) => setMode('faculty', f.id, m)} disabled={!isOwner || busy} />
                </div>
                {f.departments.map((d) => {
                  const info = byDept[d.id];
                  return (
                    <div className="mrow" key={d.id} style={{ paddingInlineStart: 16 }}>
                      <div className="grow">
                        <span>{d.name}</span>
                        <div className="field-h">
                          الفعلي: <Badge cls={info?.mode === 'exam' && info?.exams > 0 ? 't-ok' : 'gray'}>{info?.mode === 'exam' && info?.exams === 0 ? 'لا بيانات' : MODES[info?.mode] || 'مغلق'}</Badge> · {fmtNum(info?.exams || 0)} موعد
                        </div>
                      </div>
                      <ModeSelect inherit value={get('department', d.id)} onChange={(m) => setMode('department', d.id, m)} disabled={!isOwner || busy} />
                    </div>
                  );
                })}
              </div>
            ))}
          </div>

          {isOwner && (
            <div className="card" style={{ display: 'grid', gap: 10 }}>
              <b>استيراد المواعيد (JSON)</b>
              <p className="field-h">يستبدل مواعيد كل مادة ترد في الملف، ولا يمسّ بقية المواد. افحص الملف أولاً ثم طبّقه.</p>
              <Field label="الملف أو النص">
                <textarea className="inp" dir="ltr" rows={7} value={text} onChange={(e) => { setText(e.target.value); setReport(null); }} placeholder={EXAMPLE} style={{ fontFamily: 'monospace', fontSize: 13 }} />
              </Field>
              <div style={{ display: 'flex', gap: 8 }}>
                <label className="ghost grow" style={{ textAlign: 'center', cursor: 'pointer' }}>
                  <Icon name="download" size={20} /> اختيار ملف
                  <input type="file" accept=".json,application/json" hidden onChange={onFile} />
                </label>
                <button className="ghost grow" type="button" onClick={() => { setText(EXAMPLE); setReport(null); }}>مثال</button>
              </div>
              <div className="setrow">
                <div><b>إشعار الطلاب بالتغييرات</b><small>يُرسل لمن اختار المادة إن تغيّر موعد مادة لها برنامج سابق.</small></div>
                <Switch checked={notify} onChange={setNotify} label="إشعار بالتغييرات" />
              </div>
              <div style={{ display: 'flex', gap: 8 }}>
                <button className="ghost grow" disabled={!text.trim() || busy} onClick={() => doImport(true)}>فحص</button>
                <button className="primary grow" disabled={!text.trim() || busy || report?.status !== 'dry'} onClick={() => doImport(false)}>تطبيق</button>
              </div>
              {report?.status === 'dry' && <p className="field-h">الملف سليم: {fmtNum(report.count)} موعد لـ {fmtNum(report.subjects)} مادة، ويستبدل {fmtNum(report.replaces)} موعداً حالياً.</p>}
              {report?.status === 'ok' && <p className="field-h">طُبّق: {fmtNum(report.count)} موعد · إشعارات لـ {fmtNum(report.notified)} جهاز.</p>}
              {STATUS[report?.status] && <p className="field-h" style={{ color: 'var(--danger, #b3261e)' }}>{STATUS[report.status]}</p>}
              {report?.status === 'invalid' && (
                <div style={{ display: 'grid', gap: 4 }}>
                  <p className="field-h" style={{ color: 'var(--danger, #b3261e)' }}>{fmtNum(report.error_count)} خطأ. لم يُطبَّق شيء.</p>
                  {report.errors.map((e) => <p key={e.i} className="field-h">العنصر {e.i}: {ERR[e.error] || e.error}</p>)}
                </div>
              )}
            </div>
          )}

          <div className="card" style={{ display: 'grid', gap: 10 }}>
            <b>المواعيد الحالية</b>
            <select className="inp" value={dept} onChange={(e) => setDept(e.target.value)}>
              <option value="">اختر القسم</option>
              {depts.map((d) => <option key={d.department_id} value={d.department_id}>{deptName(cat.list, d.department_id)} ({fmtNum(d.exams)})</option>)}
            </select>
            {dept && list.loading && !list.data && <Skeleton rows={2} h={56} />}
            {dept && list.data && !items.length && <Empty icon="tag" title="لا مواعيد">لم تُضَف مواعيد لهذا القسم.</Empty>}
            {items.map((x) => (
              <div className="mrow" key={x.id}>
                <div className="grow">
                  <b>{x.name}</b>
                  <div className="field-h"><bdi>{fmtDate(toMs(x.date))}</bdi> · <bdi dir="ltr">{x.time}</bdi>{x.room ? ` · ${x.room}` : ''} · سنة {x.year}</div>
                </div>
                {isOwner && <button className="ghost danger" disabled={busy} onClick={() => del(x.id)} aria-label="حذف الموعد"><Icon name="trash" size={18} /></button>}
              </div>
            ))}
            {isOwner && dept && items.length > 0 && <button className="ghost danger" onClick={() => setClear(true)}><Icon name="trash" size={20} />مسح برنامج القسم</button>}
          </div>
        </>
      )}
      <ConfirmSheet open={clear} title="مسح برنامج القسم؟" confirmLabel="مسح" danger busy={busy} onConfirm={doClear} onClose={() => setClear(false)}>
        سيُحذف كل مواعيد امتحانات {deptName(cat.list, Number(dept))}، وتُغلق الصفحة لطلابه لحين الاستيراد من جديد.
      </ConfirmSheet>
    </div>
  );
}
