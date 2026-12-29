import { Empty, ErrorBox, Hero, HeroBtn, Skeleton } from '../components/ui.jsx';
import { errText, rpc } from '../lib/api.js';
import { fmtNum, saveCsv, useLoad } from '../lib/util.js';
import { useToast } from '../components/ui.jsx';

const pct = (a, b) => (b > 0 ? Math.round((a / b) * 100) : 0);

export default function Departments({ go }) {
  const toast = useToast();
  const st = useLoad(() => rpc('admin_departments'), []);
  const rows = (st.data || []).slice().sort((a, b) => b.devices - a.devices || b.students - a.students);
  const total = rows.reduce((t, r) => ({ students: t.students + r.students, devices: t.devices + r.devices, push: t.push + r.push }), { students: 0, devices: 0, push: 0 });

  const exportCsv = async () => {
    try {
      await saveCsv('departments.csv', ['الكلية', 'القسم', 'الطلاب', 'الأجهزة المرتبطة', 'أجهزة الإشعارات', 'نشطة آخر 7 أيام'], rows.map((r) => [r.faculty, r.name, r.students, r.devices, r.push, r.active_7d]));
    } catch (e) { if (e?.name !== 'AbortError') toast(String(e?.message || e), 'err'); }
  };

  return (
    <div className="page">
      <Hero title="الأقسام" sub="مدى استخدام التطبيق في كل قسم" back={() => go('/more')} actions={<><HeroBtn icon="download" label="تصدير CSV" onClick={exportCsv} disabled={!rows.length} /><HeroBtn icon="refresh" label="تحديث" onClick={st.reload} disabled={st.loading} spin={st.loading} /></>} />
      {st.loading && !st.data && <Skeleton rows={3} h={110} />}
      {st.error && !st.data && <ErrorBox text={errText(st.error)} onRetry={st.reload} />}
      {st.data && !rows.length && <Empty icon="users" title="لا توجد أقسام" />}
      {rows.length > 0 && (
        <div className="sum">
          <div><span>إجمالي الطلاب المسجّلين</span><b className="num">{fmtNum(total.students)}</b></div>
          <div><span>أجهزة مرتبطة ({pct(total.devices, total.students)}%)</span><b className="num">{fmtNum(total.devices)}</b></div>
          <div><span>أجهزة الإشعارات</span><b className="num">{fmtNum(total.push)}</b></div>
        </div>
      )}
      {rows.map((r) => (
        <div className="card dept" key={r.id}>
          <div className="msg-top"><b>{r.name}</b><span className="field-h">{r.faculty}</span></div>
          <div className="dbars">
            <div className="drow"><div className="drow-h"><span>مرتبطة</span><span className="num"><bdi dir="ltr">{fmtNum(r.devices)} / {fmtNum(r.students)}</bdi></span></div><span className="track"><span className="fill" style={{ width: `${Math.max(r.devices ? 3 : 0, pct(r.devices, r.students))}%` }} /></span></div>
            <div className="drow"><div className="drow-h"><span>إشعارات</span><span className="num"><bdi dir="ltr">{fmtNum(r.push)} / {fmtNum(r.devices)}</bdi></span></div><span className="track"><span className="fill" style={{ width: `${Math.max(r.push ? 3 : 0, pct(r.push, r.devices))}%` }} /></span></div>
            <div className="drow"><div className="drow-h"><span>نشطة 7 أيام</span><span className="num"><bdi dir="ltr">{fmtNum(r.active_7d)} / {fmtNum(r.devices)}</bdi></span></div><span className="track"><span className="fill" style={{ width: `${Math.max(r.active_7d ? 3 : 0, pct(r.active_7d, r.devices))}%` }} /></span></div>
          </div>
        </div>
      ))}
    </div>
  );
}
