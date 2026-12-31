import { useMemo, useState } from 'react';
import { ConfirmSheet } from '../components/Sheet.jsx';
import { Empty, ErrorBox, Field, Hero, Skeleton, useToast } from '../components/ui.jsx';
import { errText, rpc } from '../lib/api.js';
import { useCatalog } from '../lib/catalog.js';
import { useRole } from '../lib/role.js';
import { useLoad } from '../lib/util.js';

export default function BulkMarks({ go }) {
  const cat = useCatalog();
  const toast = useToast();
  const { isOwner } = useRole();
  const [dept, setDept] = useState('');
  const [q, setQ] = useState('');
  const [file, setFile] = useState(null);
  const [delta, setDelta] = useState('');
  const [prev, setPrev] = useState(null);
  const [ask, setAsk] = useState(false);
  const [busy, setBusy] = useState(false);
  const files = useLoad(() => (dept ? rpc('admin_bulk_files', { p_dept: Number(dept) }) : Promise.resolve([])), [dept]);
  const shown = useMemo(() => (files.data || []).filter((f) => f.marks > 0 && (!q.trim() || f.subject.includes(q.trim()))).slice(0, 30), [files.data, q]);
  const d = Number(delta);
  const okDelta = Number.isFinite(d) && d !== 0 && Math.abs(d) <= 50;

  const preview = async () => {
    setBusy(true);
    try { setPrev(await rpc('admin_bulk_marks', { p_file_id: file.file_id, p_delta: d, p_apply: false })); }
    catch (e) { toast(errText(e), 'err'); }
    finally { setBusy(false); }
  };
  const apply = async () => {
    setBusy(true);
    try {
      const r = await rpc('admin_bulk_marks', { p_file_id: file.file_id, p_delta: d, p_apply: true, p_expect: prev.changed });
      toast(`عُدّلت ${r.changed} علامة.`);
      setAsk(false); setPrev(null); setFile(null); setDelta('');
      files.reload();
    } catch (e) { toast(errText(e), 'err'); setAsk(false); }
    finally { setBusy(false); }
  };

  if (!isOwner) return <div className="page"><Hero title="تعديل جماعي" sub="للمالك فقط" back={() => go('/more')} /><Empty icon="user" title="غير متاح لدورك" /></div>;
  return (
    <div className="page">
      <Hero title="تعديل جماعي" sub="إضافة أو خصم درجات من مادة كاملة" back={() => go('/more')} />
      <p className="field-h">يُطبَّق على «المجموع» الرقمي فقط ضمن 0–100. تُرسَل للطلاب إشعارات «تم تعديل علامة» عن الفصل الحالي. يمكن التراجع عنها من «سجل التدقيق» (للمالك) ما دامت العلامات لم تتغير بعدها.</p>
      <Field label="القسم">
        <select className="inp" value={dept} onChange={(e) => { setDept(e.target.value); setFile(null); setPrev(null); }}>
          <option value="">اختر القسم…</option>
          {cat.list.flatMap((f) => f.departments.map((x) => <option key={x.id} value={x.id}>{f.name} — {x.name}</option>))}
        </select>
      </Field>
      {dept && <Field label="ابحث عن المادة"><input className="inp" value={q} onChange={(e) => setQ(e.target.value)} placeholder="اسم المادة" /></Field>}
      {files.loading && dept && !files.data && <Skeleton rows={2} h={60} />}
      {files.error && <ErrorBox text={errText(files.error)} onRetry={files.reload} />}
      {shown.map((f) => (
        <button key={f.file_id} className={`vrow${file?.file_id === f.file_id ? ' on' : ''}`} onClick={() => { setFile(f); setPrev(null); }} style={file?.file_id === f.file_id ? { outline: '2px solid var(--primary, #2a5ea8)' } : undefined}>
          <div className="grow"><div className="vn">{f.subject}</div><div className="sub">{f.academic_year} · فصل {f.semester} · {f.marks} علامة</div></div>
        </button>
      ))}
      {file && (
        <div className="card" style={{ display: 'grid', gap: 10 }}>
          <b>{file.subject}</b>
          <Field label="الدرجات المضافة (سالب للخصم، حتى 50)">
            <input className="inp" dir="ltr" inputMode="decimal" value={delta} onChange={(e) => { setDelta(e.target.value); setPrev(null); }} placeholder="5" />
          </Field>
          <button className="primary" disabled={!okDelta || busy} onClick={preview}>{busy && !ask ? 'جارٍ الحساب…' : 'معاينة'}</button>
          {prev && (
            <div style={{ display: 'grid', gap: 6 }}>
              <p>سيتغيّر مجموع <b>{prev.changed}</b> علامة من {prev.numeric} رقمية (إجمالي {prev.total}).</p>
              {prev.sample.map((s) => <div className="field-h" key={s.mark_id}>{s.before} ← {s.after}</div>)}
              {prev.changed > 0 && <button className="primary danger" onClick={() => setAsk(true)}>تنفيذ التعديل</button>}
            </div>
          )}
        </div>
      )}
      <ConfirmSheet open={ask} title="تأكيد التعديل الجماعي" confirmLabel="تنفيذ" danger busy={busy} onConfirm={apply} onClose={() => setAsk(false)}>
        سيُغيَّر مجموع {prev?.changed} علامة في «{file?.subject}» بمقدار {delta}. لا يمكن التراجع تلقائياً.
      </ConfirmSheet>
    </div>
  );
}
