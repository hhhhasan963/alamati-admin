import { useEffect, useState } from 'react';
import Icon from '../components/Icon.jsx';
import { Badge, Empty, ErrorBox, Hero, HeroBtn, Skeleton } from '../components/ui.jsx';
import { errText, rpc } from '../lib/api.js';
import { fmtDateTime, saveCsv, toMs } from '../lib/util.js';
import { useToast } from '../components/ui.jsx';

const PAGE = 50;
const ACTIONS = {
  'message.send': ['أرسل رسالة', 'send', 't-ok'],
  'message.schedule': ['جدول رسالة', 'send', 't-ex'],
  'message.release': ['نُشرت رسالة مجدولة', 'send', 't-ex'],
  'message.recall': ['سحب رسالة', 'trash', 't-fail'],
  'version.save': ['حفظ إصدار', 'tag', 't-gd'],
  'admin.add': ['أضاف مشرفاً', 'user', 't-vg'],
  'admin.remove': ['أزال مشرفاً', 'user', 't-fail'],
  'device.unbind': ['ألغى ربط جهاز', 'phone', 't-fail'],
  'student.edit': ['عدّل بيانات طالب', 'edit', 't-ex'],
  'student.ban': ['حظر طالباً', 'trash', 't-fail'],
  'student.unban': ['رفع حظر طالب', 'user', 't-ok'],
  'mark.edit': ['عدّل علامة', 'edit', 't-ex'],
  'notify.test_mark': ['إشعار علامة تجريبي', 'bell', 't-gd'],
};

// ملخص مقروء لتفاصيل الإجراء
function detail(a) {
  const d = a.detail || {};
  const parts = [];
  if (d.title) parts.push(`«${d.title}»`);
  if (a.action.startsWith('version')) parts.push(`${d.name || ''}${d.mandatory ? ' · إجباري' : ''}${d.allowed === false ? ' · محظور' : ''}`);
  if (typeof d.recipients === 'number' && d.recipients > 0) parts.push(`${d.recipients} جهاز`);
  if (d.scheduled_at) parts.push(`موعد: ${fmtDateTime(toMs(d.scheduled_at))}`);
  if (a.action === 'device.unbind' || a.action.startsWith('student.') || a.action === 'mark.edit' || a.action === 'notify.test_mark') parts.push(`الطالب ${a.target}`);
  if (a.action === 'mark.edit' && d.before && d.after) parts.push(`المجموع ${d.before.total ?? '—'} ← ${d.after.total ?? '—'}${d.after.status ? ' (حجب)' : ''}`);
  if (a.action === 'student.edit' && d.before && d.after) parts.push(`${d.before.name} ← ${d.after.name}`);
  if (a.action === 'notify.test_mark') parts.push(`${d.subject}: ${d.total}`);
  if (a.action === 'student.ban' && d.reason) parts.push(d.reason);
  if (a.action.startsWith('admin.')) parts.push(a.target);
  return parts.filter(Boolean).join(' · ');
}

export default function Audit({ go }) {
  const toast = useToast();
  const [st, setSt] = useState({ rows: [], loading: true, more: false, error: null });
  const [exp, setExp] = useState(false);
  const exportCsv = async () => {
    setExp(true);
    try {
      let all = [];
      let before = null;
      for (let i = 0; i < 20; i++) { // حتى 1000 سجل
        const r = (await rpc('admin_audit', { p_limit: 50, p_before: before })) || [];
        all = all.concat(r);
        if (r.length < 50) break;
        before = r[r.length - 1].id;
      }
      await saveCsv('audit-log.csv', ['التاريخ', 'المشرف', 'الإجراء', 'الهدف', 'التفاصيل'],
        all.map((a) => [new Date(toMs(a.at)).toISOString(), a.admin_email, (ACTIONS[a.action] || [a.action])[0], a.target, detail(a)]));
      toast(`صُدّر ${all.length} سجلاً.`);
    } catch (e) {
      if (e?.name !== 'AbortError') toast(errText(e), 'err');
    } finally { setExp(false); }
  };

  const load = async (before) => {
    setSt((s) => ({ ...s, loading: true, error: null }));
    try {
      const r = (await rpc('admin_audit', { p_limit: PAGE, p_before: before ?? null })) || [];
      setSt((s) => ({ rows: before ? [...s.rows, ...r] : r, loading: false, more: r.length >= PAGE, error: null }));
    } catch (e) {
      setSt((s) => ({ ...s, loading: false, error: e }));
    }
  };
  useEffect(() => { load(null); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <div className="page">
      <Hero title="سجل التدقيق" sub="من فعل ماذا ومتى" back={() => go('/more')} actions={<><HeroBtn icon="download" label="تصدير CSV" onClick={exportCsv} disabled={exp || !st.rows.length} /><HeroBtn icon="refresh" label="تحديث" onClick={() => load(null)} disabled={st.loading} spin={st.loading} /></>} />
      {st.loading && !st.rows.length && <Skeleton rows={4} h={72} />}
      {st.error && !st.rows.length && <ErrorBox text={st.error.missing ? 'الدالة admin_audit غير مثبّتة بعد.' : errText(st.error)} onRetry={() => load(null)} />}
      {!st.loading && !st.error && st.rows.length === 0 && <Empty icon="eye" title="السجل فارغ">ستظهر هنا الإجراءات الإدارية.</Empty>}
      {st.rows.map((a) => {
        const [label, icon, cls] = ACTIONS[a.action] || [a.action, 'alert', 'gray'];
        const info = detail(a);
        return (
          <div className="card arow" key={a.id}>
            <span className={`ico ${cls}`}><Icon name={icon} size={18} /></span>
            <div className="grow">
              <div className="msg-top" style={{ justifyContent: 'flex-start', gap: 8 }}><b>{label}</b><Badge cls="gray"><bdi>{fmtDateTime(toMs(a.at))}</bdi></Badge></div>
              {info && <div className="field-h" style={{ overflowWrap: 'anywhere' }}>{info}</div>}
              <div className="field-h" dir="ltr" style={{ textAlign: 'start' }}>{a.admin_email}</div>
            </div>
          </div>
        );
      })}
      {st.more && <button className="ghost" disabled={st.loading} onClick={() => load(st.rows[st.rows.length - 1].id)}>{st.loading ? 'جارٍ التحميل…' : 'عرض الأقدم'}</button>}
    </div>
  );
}
